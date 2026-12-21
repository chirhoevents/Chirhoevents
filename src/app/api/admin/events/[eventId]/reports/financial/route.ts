import { NextRequest, NextResponse } from 'next/server'
import { prisma, prismaIncludingCancelled } from '@/lib/prisma'
import { verifyEventAccess } from '@/lib/api-auth'
import { hasPermission } from '@/lib/permissions'
import { refundReasonLabel } from '@/lib/payment-balance-status'
import { summarizeEdit } from '@/lib/reports/financial-adjustments'
import { netCollected, roundMoney } from '@/lib/pizza'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params

    // Auth check - verify user is admin and has access to this event
    const { error, user, event, effectiveOrgId } = await verifyEventAccess(request, eventId, {
      requireAdmin: true,
      logPrefix: '[GET Financial Report]',
    })
    if (error) return error

    // Permission check - only users with reports.view_financial can access
    if (!hasPermission(user!.role, 'reports.view_financial')) {
      console.error(`[GET Financial Report] ❌ User ${user!.email} (role: ${user!.role}) lacks reports.view_financial permission`)
      return NextResponse.json(
        { error: 'Forbidden - Financial report access requires finance_manager, org_admin, or master_admin role' },
        { status: 403 }
      )
    }
    const isPreview = request.nextUrl.searchParams.get('preview') === 'true'

    // Handle "all" events - filter by organization unless master_admin
    let eventFilter: { eventId?: string; organizationId?: string } = {}
    if (eventId === 'all') {
      // For "all" events, filter by organization (unless master_admin viewing all)
      if (user!.role !== 'master_admin' && effectiveOrgId) {
        eventFilter = { organizationId: effectiveOrgId }
      }
      // master_admin with no effective org sees all
    } else {
      eventFilter = { eventId }
    }

    // Get payment balances
    const paymentBalances = await prisma.paymentBalance.findMany({
      where: eventFilter,
    })

    // Get registrations separately (PaymentBalance has no direct relations).
    // Unfiltered: money taken from a since-cancelled registration still
    // belongs in the financial report, under its own name.
    const registrationIds = paymentBalances.map((pb: any) => pb.registrationId)

    const groupRegistrations = await prismaIncludingCancelled.groupRegistration.findMany({
      where: {
        id: { in: registrationIds },
      },
      include: {
        participants: true,
      },
    })

    const individualRegistrations = await prismaIncludingCancelled.individualRegistration.findMany({
      where: {
        id: { in: registrationIds },
      },
    })

    // Create lookup maps
    const groupRegMap = new Map<string, any>(groupRegistrations.map((gr: any) => [gr.id, gr]))
    const individualRegMap = new Map<string, any>(individualRegistrations.map((ir: any) => [ir.id, ir]))

    // Get payments
    const payments = await prisma.payment.findMany({
      where: eventFilter,
    })

    // Get refunds
    const refunds = await prisma.refund.findMany({
      where:
        eventId === 'all'
          ? eventFilter.organizationId
            ? { organizationId: eventFilter.organizationId }
            : {}
          : { registrationId: { in: registrationIds } },
    })
    const totalRefunded = refunds.reduce((sum: number, r: any) => sum + Number(r.refundAmount || 0), 0)

    // Calculate totals
    const totalRevenue = paymentBalances.reduce(
      (sum: number, pb: any) => sum + Number(pb.totalAmountDue || 0),
      0
    )
    const amountPaid = paymentBalances.reduce(
      (sum: number, pb: any) => sum + Number(pb.amountPaid || 0),
      0
    )
    const balanceDue = paymentBalances.reduce(
      (sum: number, pb: any) => sum + Number(pb.amountRemaining || 0),
      0
    )

    // Calculate overdue (unpaid balances - no explicit overdue status in schema)
    const overdueBalance = paymentBalances
      .filter((pb: any) => pb.paymentStatus === 'unpaid')
      .reduce((sum: number, pb: any) => sum + Number(pb.amountRemaining || 0), 0)

    // Pizza fundraiser: tracked on its own, never part of registration revenue,
    // late fees or balances. Reported as a separate line so the org can see it.
    const pizzaOrders = await prisma.pizzaOrder.findMany({
      where:
        eventId === 'all'
          ? effectiveOrgId && user!.role !== 'master_admin'
            ? { event: { organizationId: effectiveOrgId } }
            : {}
          : { eventId },
      select: {
        totalAmount: true,
        paymentMethod: true,
        paymentStatus: true,
        refundedAmount: true,
        totalPizzas: true,
        groupRegistration: { select: { cancelledAt: true } },
      },
    })
    const pizzaLive = pizzaOrders.filter((o) => !o.groupRegistration?.cancelledAt)
    const pizzaByMethod: Record<string, number> = { card: 0, external: 0, pay_later: 0 }
    let pizzaCollected = 0
    let pizzaOutstanding = 0
    let pizzaRefunded = 0
    for (const o of pizzaLive) {
      const kept = netCollected(o)
      pizzaCollected += kept
      pizzaRefunded += Number(o.refundedAmount || 0)
      if (kept > 0) pizzaByMethod[o.paymentMethod ?? 'pay_later'] = (pizzaByMethod[o.paymentMethod ?? 'pay_later'] || 0) + kept
      if (o.paymentStatus === 'unpaid') pizzaOutstanding += Number(o.totalAmount)
    }
    const pizza = {
      orders: pizzaLive.length,
      pizzas: pizzaLive.reduce((t, o) => t + o.totalPizzas, 0),
      collected: roundMoney(pizzaCollected),
      outstanding: roundMoney(pizzaOutstanding),
      refunded: roundMoney(pizzaRefunded),
      byMethod: {
        card: roundMoney(pizzaByMethod.card),
        external: roundMoney(pizzaByMethod.external),
        payLater: roundMoney(pizzaByMethod.pay_later),
      },
    }

    // If preview, return summary stats only
    if (isPreview) {
      return NextResponse.json({
        totalRevenue,
        amountPaid,
        balanceDue,
        overdueBalance,
      })
    }

    // Only count payments that actually settled. Pending rows (e.g. a group
    // leader who chose "pay later by check", or an unfinished card checkout)
    // are not money received — that amount is already reflected in each
    // registration's balance due, so it is not reported separately.
    const isSettled = (p: any) =>
      p.paymentStatus === 'succeeded' || p.paymentStatus === 'processing'
    const settledPayments = payments.filter(isSettled)

    // Payment methods breakdown
    const stripePayments = settledPayments
      .filter((p: any) => p.paymentMethod === 'card')
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)
    const checkPayments = settledPayments
      .filter((p: any) => p.paymentMethod === 'check')
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)
    const cashPayments = settledPayments
      .filter((p: any) => p.paymentMethod === 'cash')
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)
    const otherPayments = settledPayments
      .filter(
        (p: any) =>
          p.paymentMethod !== 'card' &&
          p.paymentMethod !== 'check' &&
          p.paymentMethod !== 'cash'
      )
      .reduce((sum: number, p: any) => sum + Number(p.amount || 0), 0)

    // Reconciliation: actualAmountPaid is the sum of settled Payment rows.
    // This can drift from PaymentBalance.amountPaid if balances weren't
    // updated when a Payment was recorded — surface the mismatch so admins
    // can investigate rather than silently trusting the cached value.
    // Refunds lower PaymentBalance.amountPaid but leave the original Payment
    // rows untouched, so compare net of refunds or every refund reads as drift.
    const actualAmountPaid = stripePayments + checkPayments + cashPayments + otherPayments
    const paymentMismatch = Math.abs(actualAmountPaid - totalRefunded - amountPaid) > 0.01

    // Revenue by participant type
    const participantTypeStats = {
      youthU18: { revenue: 0, count: 0, avg: 0 },
      youthO18: { revenue: 0, count: 0, avg: 0 },
      chaperones: { revenue: 0, count: 0, avg: 0 },
      clergy: { revenue: 0, count: 0, avg: 0 },
    }

    // Count participants from group registrations
    for (const pb of paymentBalances) {
      const groupReg = groupRegMap.get(pb.registrationId)
      const individualReg = individualRegMap.get(pb.registrationId)

      if (groupReg && pb.registrationType === 'group') {
        const participants = groupReg.participants
        const totalAmount = Number(pb.totalAmountDue || 0)
        const perPerson = participants.length > 0 ? totalAmount / participants.length : 0

        for (const participant of participants) {
          const type = participant.participantType
          if (type === 'youth_u18') {
            participantTypeStats.youthU18.revenue += perPerson
            participantTypeStats.youthU18.count++
          } else if (type === 'youth_o18') {
            participantTypeStats.youthO18.revenue += perPerson
            participantTypeStats.youthO18.count++
          } else if (type === 'chaperone') {
            participantTypeStats.chaperones.revenue += perPerson
            participantTypeStats.chaperones.count++
          } else if (type === 'priest') {
            participantTypeStats.clergy.revenue += perPerson
            participantTypeStats.clergy.count++
          }
        }
      } else if (individualReg && pb.registrationType === 'individual') {
        // Individual registrations - assume youth based on age
        const totalAmount = Number(pb.totalAmountDue || 0)
        const age = individualReg.age
        if (age && age < 18) {
          participantTypeStats.youthU18.revenue += totalAmount
          participantTypeStats.youthU18.count++
        } else if (age) {
          participantTypeStats.youthO18.revenue += totalAmount
          participantTypeStats.youthO18.count++
        }
      }
    }

    // Calculate averages
    participantTypeStats.youthU18.avg =
      participantTypeStats.youthU18.count > 0
        ? participantTypeStats.youthU18.revenue / participantTypeStats.youthU18.count
        : 0
    participantTypeStats.youthO18.avg =
      participantTypeStats.youthO18.count > 0
        ? participantTypeStats.youthO18.revenue / participantTypeStats.youthO18.count
        : 0
    participantTypeStats.chaperones.avg =
      participantTypeStats.chaperones.count > 0
        ? participantTypeStats.chaperones.revenue / participantTypeStats.chaperones.count
        : 0
    participantTypeStats.clergy.avg =
      participantTypeStats.clergy.count > 0
        ? participantTypeStats.clergy.revenue / participantTypeStats.clergy.count
        : 0

    // Revenue by housing type
    const housingTypeStats = {
      onCampus: { revenue: 0, count: 0 },
      offCampus: { revenue: 0, count: 0 },
      dayPass: { revenue: 0, count: 0 },
    }

    for (const pb of paymentBalances) {
      const totalAmount = Number(pb.totalAmountDue || 0)
      let housingType = 'on_campus'
      let participantCount = 1

      const groupReg = groupRegMap.get(pb.registrationId)
      const individualReg = individualRegMap.get(pb.registrationId)

      if (groupReg && pb.registrationType === 'group') {
        housingType = groupReg.housingType
        // Registered spots, not just the participant records filled in so far.
        participantCount = groupReg.totalParticipants ?? groupReg.participants.length
      } else if (individualReg && pb.registrationType === 'individual') {
        housingType = individualReg.housingType || 'on_campus'
      }

      if (housingType === 'on_campus') {
        housingTypeStats.onCampus.revenue += totalAmount
        housingTypeStats.onCampus.count += participantCount
      } else if (housingType === 'off_campus') {
        housingTypeStats.offCampus.revenue += totalAmount
        housingTypeStats.offCampus.count += participantCount
      } else if (housingType === 'day_pass') {
        housingTypeStats.dayPass.revenue += totalAmount
        housingTypeStats.dayPass.count += participantCount
      }
    }

    // Revenue by registration type
    const groupRevenue = paymentBalances
      .filter((pb: any) => pb.registrationType === 'group')
      .reduce((sum: number, pb: any) => sum + Number(pb.totalAmountDue || 0), 0)
    const individualRevenue = paymentBalances
      .filter((pb: any) => pb.registrationType === 'individual')
      .reduce((sum: number, pb: any) => sum + Number(pb.totalAmountDue || 0), 0)

    // Payment timeline (group by month, settled payments only)
    const paymentsByMonth: Record<string, number> = {}
    for (const payment of settledPayments) {
      if (payment.processedAt) {
        const month = new Date(payment.processedAt).toLocaleDateString('en-US', {
          month: 'short',
        })
        paymentsByMonth[month] = (paymentsByMonth[month] || 0) + Number(payment.amount)
      }
    }

    const paymentTimeline = Object.entries(paymentsByMonth).map(([month, amount]) => ({
      month,
      amount,
    }))

    // Refunds summary
    const refundReasons: Record<string, number> = {}
    for (const refund of refunds) {
      refundReasons[refund.refundReason] = (refundReasons[refund.refundReason] || 0) + 1
    }

    // Helper to derive a human label for a registration
    const labelForRegistration = (pb: any): { payer: string; type: string } => {
      const groupReg = groupRegMap.get(pb.registrationId)
      const indReg = individualRegMap.get(pb.registrationId)
      if (groupReg) {
        return {
          payer: groupReg.groupName || groupReg.parishName || 'Group',
          type: 'Group',
        }
      }
      if (indReg) {
        return {
          payer: `${indReg.firstName || ''} ${indReg.lastName || ''}`.trim() || 'Individual',
          type: 'Individual',
        }
      }
      return { payer: 'Unknown', type: pb.registrationType || '—' }
    }

    // Per-transaction detail for the financial statement.
    // We deliberately exclude Stripe IDs (PaymentIntent / Charge) — they're
    // sensitive and not useful for accounting reports.
    const transactions = settledPayments
      .slice()
      .sort((a: any, b: any) => {
        const da = a.processedAt ? new Date(a.processedAt).getTime() : 0
        const db = b.processedAt ? new Date(b.processedAt).getTime() : 0
        return db - da
      })
      .map((p: any) => {
        const { payer, type: regType } = labelForRegistration({
          registrationId: p.registrationId,
          registrationType: p.registrationType,
        })
        return {
          processedAt: p.processedAt ? new Date(p.processedAt).toISOString() : null,
          amount: Number(p.amount || 0),
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentStatus: p.paymentStatus,
          payer,
          registrationType: regType,
          checkNumber: p.checkNumber || null,
          cardLast4: p.cardLast4 || null,
          cardBrand: p.cardBrand || null,
          notes: p.notes || null,
        }
      })

    // ── Adjustments: admin edits that changed what a registration owes ──
    // Pulled from the audit trail so the report explains every invoiced
    // amount that no longer matches sign-up (dropped spots, deposits kept or
    // waived, manual price changes).
    const priceEdits = registrationIds.length
      ? await prisma.registrationEdit.findMany({
          where: {
            registrationId: { in: registrationIds },
            editType: 'payment_updated',
            difference: { not: null },
          },
          include: { editedBy: { select: { firstName: true, lastName: true } } },
          orderBy: { editedAt: 'desc' },
        })
      : []

    const notesByRegistration = new Map<string, string[]>()
    let depositsForfeited = 0
    let depositsWaived = 0
    let depositsReversed = 0
    const adjustments = priceEdits
      .filter((e: any) => Math.abs(Number(e.difference || 0)) > 0.005)
      .map((e: any) => {
        const difference = Number(e.difference || 0)
        const summary = summarizeEdit(e.changesMade, difference, e.adminNotes)
        depositsForfeited += summary.depositForfeited
        depositsWaived += summary.depositWaived
        depositsReversed += summary.depositReversed
        const date = new Date(e.editedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        const list = notesByRegistration.get(e.registrationId) || []
        list.push(`${date}: ${summary.note} (${difference > 0 ? '+' : '-'}$${Math.abs(difference).toFixed(2)})`)
        notesByRegistration.set(e.registrationId, list)
        const { payer, type: regType } = labelForRegistration({
          registrationId: e.registrationId,
          registrationType: e.registrationType,
        })
        return {
          editedAt: new Date(e.editedAt).toISOString(),
          payer,
          registrationType: regType,
          oldTotal: Number(e.oldTotal || 0),
          newTotal: Number(e.newTotal || 0),
          difference,
          note: summary.note,
          editedBy: e.editedBy ? `${e.editedBy.firstName} ${e.editedBy.lastName}`.trim() : null,
        }
      })
    // Deposits kept stay in revenue; a later correction takes them back out.
    const netDepositsForfeited = Math.max(0, depositsForfeited - depositsReversed)
    const netAdjustments = adjustments.reduce((sum: number, a: any) => sum + a.difference, 0)

    // Money received beyond what a registration now owes (e.g. after spots
    // were dropped) — owed back to the payer as a refund or credit.
    const creditsOwed = paymentBalances.reduce((sum: number, pb: any) => {
      const over = Number(pb.amountPaid || 0) - Number(pb.totalAmountDue || 0)
      return sum + (over > 0.005 ? over : 0)
    }, 0)

    // Per-registration balance breakdown — gives accounting a row per invoice
    const balancesByRegistration = paymentBalances
      .map((pb: any) => {
        const { payer, type: regType } = labelForRegistration(pb)
        const groupReg = groupRegMap.get(pb.registrationId)
        const paid = Number(pb.amountPaid || 0)
        const due = Number(pb.totalAmountDue || 0)
        const notes = [...(notesByRegistration.get(pb.registrationId) || [])].reverse()
        if (paid - due > 0.005) {
          notes.push(`Overpaid by $${(paid - due).toFixed(2)} — refund or credit owed`)
        }
        if (groupReg?.cancelledAt || individualRegMap.get(pb.registrationId)?.cancelledAt) {
          notes.push('Registration cancelled')
        }
        return {
          payer,
          registrationType: regType,
          spots: groupReg ? (groupReg.totalParticipants ?? null) : 1,
          notes: notes.join(' | '),
          totalAmountDue: Number(pb.totalAmountDue || 0),
          amountPaid: Number(pb.amountPaid || 0),
          amountRemaining: Number(pb.amountRemaining || 0),
          paymentStatus: pb.paymentStatus,
          lastPaymentDate: pb.lastPaymentDate
            ? new Date(pb.lastPaymentDate).toISOString()
            : null,
        }
      })
      .sort((a: any, b: any) => b.totalAmountDue - a.totalAmountDue)

    // Refund detail rows
    const refundDetails = refunds
      .map((r: any) => {
        const { payer, type: regType } = labelForRegistration({
          registrationId: r.registrationId,
          registrationType: r.registrationType,
        })
        return {
          payer,
          registrationType: regType,
          refundAmount: Number(r.refundAmount || 0),
          refundReason: refundReasonLabel(r.refundReason),
          refundMethod: r.refundMethod || null,
          refundStatus: r.refundStatus || null,
          processedAt: r.processedAt ? new Date(r.processedAt).toISOString() : null,
        }
      })
      .sort((a: any, b: any) => b.refundAmount - a.refundAmount)

    // Plain-English notes printed at the top of the report so readers know
    // what each number means and why totals may differ from sign-up.
    const fmt = (n: number) => `$${n.toFixed(2)}`
    const reportNotes: string[] = [
      'Total Revenue is what registrations currently owe (invoiced), after any admin changes — not money received. Money received is under Settled Payments.',
      'Balance Due is invoiced minus paid for each registration. Groups that pay by check or later stay in Balance Due until their payment is recorded.',
    ]
    if (adjustments.length > 0) {
      reportNotes.push(
        `${adjustments.length} admin price change${adjustments.length === 1 ? '' : 's'} (net ${netAdjustments >= 0 ? '+' : '-'}${fmt(Math.abs(netAdjustments))}) — usually spots added or dropped after sign-up. Each one is listed under Adjustments with the reason.`
      )
    }
    if (netDepositsForfeited > 0) {
      reportNotes.push(
        `${fmt(netDepositsForfeited)} is non-refundable deposit already paid on spots that were later dropped. It stays in revenue; it is not an extra charge.`
      )
    }
    if (depositsWaived > 0) {
      reportNotes.push(
        `${fmt(depositsWaived)} of deposit on dropped spots was waived by an admin (e.g. grace period) and is not included in revenue.`
      )
    }
    if (creditsOwed > 0) {
      reportNotes.push(
        `${fmt(creditsOwed)} has been paid beyond what some registrations now owe — that money is owed back as a refund or credit (see "overpaid" rows).`
      )
    }
    if (totalRefunded > 0) {
      reportNotes.push(`${fmt(totalRefunded)} has been refunded; Net Revenue subtracts it from Settled Payments.`)
    }

    return NextResponse.json({
      pizza,
      reportNotes,
      adjustments,
      adjustmentSummary: {
        count: adjustments.length,
        netChange: netAdjustments,
        depositsForfeited: netDepositsForfeited,
        depositsWaived,
      },
      creditsOwed,
      totalRevenue,
      amountPaid,
      actualAmountPaid,
      paymentMismatch,
      balanceDue,
      overdueBalance,
      paymentMethods: {
        stripe: stripePayments,
        check: checkPayments,
        cash: cashPayments,
        other: otherPayments,
        // Kept for backward compatibility with existing consumers.
        // This is the outstanding balance, NOT a payment method, and the UI
        // should display it separately.
        pending: balanceDue,
      },
      byParticipantType: participantTypeStats,
      byHousingType: housingTypeStats,
      byRegistrationType: {
        group: groupRevenue,
        individual: individualRevenue,
      },
      paymentTimeline,
      transactions,
      balancesByRegistration,
      refunds: {
        totalRefunded,
        count: refunds.length,
        reasons: refundReasons,
        details: refundDetails,
      },
    })
  } catch (error) {
    console.error('Error generating financial report:', error)
    return NextResponse.json(
      { error: 'Failed to generate financial report' },
      { status: 500 }
    )
  }
}

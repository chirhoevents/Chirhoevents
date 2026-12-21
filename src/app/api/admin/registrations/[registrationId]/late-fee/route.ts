import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser, isAdmin, canAccessOrganization } from '@/lib/auth-utils'
import { prisma } from '@/lib/prisma'
import { getClerkUserIdFromHeader } from '@/lib/jwt-auth-helper'
import { deriveBalance } from '@/lib/payment-balance-status'
import { Resend } from '@/lib/resend'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { wrapEmail, emailInfoBox } from '@/lib/email-templates'

// Late fees are always applied/removed manually by an admin; nothing here runs automatically.
// Emailing the group leader is optional and only happens when the admin asks for it.

type RegType = 'group' | 'individual'

const round2 = (n: number) => Math.round(n * 100) / 100

async function loadContext(registrationId: string, type: RegType) {
  const registration =
    type === 'group'
      ? await prisma.groupRegistration.findUnique({
          where: { id: registrationId },
          select: {
            id: true,
            organizationId: true,
            groupName: true,
            groupLeaderName: true,
            groupLeaderEmail: true,
            event: {
              select: {
                name: true,
                pricing: { select: { lateFeePercentage: true } },
                settings: { select: { contactEmail: true } },
                organization: { select: { name: true, contactEmail: true } },
              },
            },
          },
        })
      : await prisma.individualRegistration.findUnique({
          where: { id: registrationId },
          select: {
            id: true,
            organizationId: true,
            firstName: true,
            lastName: true,
            email: true,
            event: {
              select: {
                name: true,
                pricing: { select: { lateFeePercentage: true } },
                settings: { select: { contactEmail: true } },
                organization: { select: { name: true, contactEmail: true } },
              },
            },
          },
        })
  if (!registration) return null
  const paymentBalance = await prisma.paymentBalance.findUnique({ where: { registrationId } })
  const name =
    type === 'group'
      ? (registration as any).groupName
      : `${(registration as any).firstName} ${(registration as any).lastName}`
  const reg = registration as any
  const recipientEmail: string | null = type === 'group' ? reg.groupLeaderEmail : reg.email
  const recipientName: string =
    type === 'group' ? reg.groupLeaderName : `${reg.firstName} ${reg.lastName}`
  const pct = registration.event?.pricing?.lateFeePercentage
  return {
    registration,
    paymentBalance,
    name: name as string,
    recipientEmail,
    recipientName,
    eventName: registration.event?.name as string,
    lateFeePercentage: pct != null ? Number(pct) : null,
  }
}

const escapeHtml = (v: string) =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Optional notification to the group leader / individual. Never throws.
async function sendLateFeeEmail(
  ctx: NonNullable<Awaited<ReturnType<typeof loadContext>>>,
  kind: 'applied' | 'removed',
  amount: number,
  newTotal: number,
  newRemaining: number,
  notes?: string
): Promise<boolean> {
  try {
    if (!ctx.recipientEmail) return false
    const event = (ctx.registration as any).event
    const supportEmail = resolveReplyTo(event?.settings, event?.organization)
    const orgName = event?.organization?.name || 'ChiRho Events'
    const resend = new Resend(process.env.RESEND_API_KEY!)
    const applied = kind === 'applied'
    const body = `
      <h1>${applied ? 'Late Fee Applied' : 'Late Fee Removed'}</h1>
      <p>Dear ${escapeHtml(ctx.recipientName)},</p>
      <p>${
        applied
          ? 'A late fee has been applied to your registration'
          : 'A late fee has been removed from your registration'
      } for <strong>${escapeHtml(ctx.name)}</strong> to <strong>${escapeHtml(ctx.eventName)}</strong>.</p>
      ${emailInfoBox(
        `
        <strong>${applied ? 'Late Fee Details' : 'Adjustment Details'}</strong>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top: 8px;">
          <tr><td style="padding: 4px 0;">Late fee ${applied ? 'added' : 'removed'}:</td><td style="text-align: right; font-weight: 600;">$${amount.toFixed(2)}</td></tr>
          <tr><td style="padding: 4px 0;">New total due:</td><td style="text-align: right;">$${newTotal.toFixed(2)}</td></tr>
          <tr><td style="padding: 4px 0;">Balance remaining:</td><td style="text-align: right; font-weight: 600;">$${newRemaining.toFixed(2)}</td></tr>
          <tr><td style="padding: 4px 0;">Date:</td><td style="text-align: right;">${new Date().toLocaleDateString()}</td></tr>
        </table>
        `,
        applied ? 'warning' : 'success'
      )}
      ${notes ? emailInfoBox(`<strong>Note:</strong> ${escapeHtml(notes)}`, 'info') : ''}
      <p>If you have any questions, please reply to this email and the event organizer will be in touch.</p>
    `
    await resend.emails.send({
      from: `ChiRho Events <${process.env.RESEND_FROM_EMAIL || 'notifications@chirhoevents.com'}>`,
      reply_to: supportEmail,
      to: ctx.recipientEmail,
      subject: `${applied ? 'Late Fee Applied' : 'Late Fee Removed'} - ${ctx.eventName}`,
      html: wrapEmail(body, {
        organizationName: orgName,
        preheader: `${applied ? 'A late fee' : 'A late fee adjustment'} of $${amount.toFixed(2)} for ${ctx.eventName}`,
        supportEmail,
      }),
    })
    return true
  } catch (err) {
    console.error('Failed to send late fee email:', err)
    return false
  }
}

async function authorize(request: NextRequest) {
  const overrideUserId = await getClerkUserIdFromHeader(request)
  const user = await getCurrentUser(overrideUserId)
  if (!user || !isAdmin(user)) return null
  return user
}

// Preview: event late-fee percentage + suggested amount for this registration
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ registrationId: string }> }
) {
  try {
    const user = await authorize(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized - Admin access required' }, { status: 403 })
    }
    const { registrationId } = await params
    const type = new URL(request.url).searchParams.get('type') as RegType
    if (type !== 'group' && type !== 'individual') {
      return NextResponse.json({ error: 'Invalid registration type' }, { status: 400 })
    }

    const ctx = await loadContext(registrationId, type)
    if (!ctx) return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    if (!canAccessOrganization(user, ctx.registration.organizationId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (!ctx.paymentBalance) {
      return NextResponse.json({ error: 'No payment balance found for this registration' }, { status: 404 })
    }

    const amountRemaining = Number(ctx.paymentBalance.amountRemaining)
    return NextResponse.json({
      name: ctx.name,
      eventName: ctx.eventName,
      lateFeePercentage: ctx.lateFeePercentage,
      totalAmountDue: Number(ctx.paymentBalance.totalAmountDue),
      amountPaid: Number(ctx.paymentBalance.amountPaid),
      amountRemaining,
      lateFeesApplied: Number(ctx.paymentBalance.lateFeesApplied),
      suggestedAmount:
        ctx.lateFeePercentage != null ? round2((amountRemaining * ctx.lateFeePercentage) / 100) : null,
    })
  } catch (error) {
    console.error('Error loading late fee preview:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Apply a late fee: adds to total due and late fees applied, recomputes balance
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ registrationId: string }> }
) {
  try {
    const user = await authorize(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized - Admin access required' }, { status: 403 })
    }
    const { registrationId } = await params
    const body = await request.json()
    const type = body.registrationType as RegType
    if (type !== 'group' && type !== 'individual') {
      return NextResponse.json({ error: 'Invalid registration type' }, { status: 400 })
    }

    const ctx = await loadContext(registrationId, type)
    if (!ctx) return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    if (!canAccessOrganization(user, ctx.registration.organizationId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const balance = ctx.paymentBalance
    if (!balance) {
      return NextResponse.json({ error: 'No payment balance found for this registration' }, { status: 404 })
    }

    const amountRemaining = Number(balance.amountRemaining)
    let fee: number
    if (body.usePercentage) {
      if (ctx.lateFeePercentage == null || ctx.lateFeePercentage <= 0) {
        return NextResponse.json(
          { error: 'This event has no late fee percentage configured' },
          { status: 400 }
        )
      }
      fee = round2((amountRemaining * ctx.lateFeePercentage) / 100)
    } else {
      fee = round2(parseFloat(body.amount))
    }
    if (!Number.isFinite(fee) || fee <= 0) {
      return NextResponse.json(
        { error: amountRemaining <= 0 ? 'No balance remaining to charge a late fee on' : 'Invalid late fee amount' },
        { status: 400 }
      )
    }

    const oldTotal = Number(balance.totalAmountDue)
    const newTotal = round2(oldTotal + fee)
    const newLateFees = round2(Number(balance.lateFeesApplied) + fee)
    const { amountRemaining: newRemaining, paymentStatus } = deriveBalance(
      newTotal,
      Number(balance.amountPaid),
      balance.paymentStatus as any
    )

    const [updated] = await prisma.$transaction([
      prisma.paymentBalance.update({
        where: { id: balance.id },
        data: {
          totalAmountDue: newTotal,
          lateFeesApplied: newLateFees,
          amountRemaining: newRemaining,
          paymentStatus,
        },
      }),
      prisma.registrationEdit.create({
        data: {
          registrationId,
          registrationType: type,
          organizationId: ctx.registration.organizationId,
          editedByUserId: user.id,
          editType: 'payment_updated',
          oldTotal,
          newTotal,
          difference: fee,
          changesMade: {
            lateFee: { amount: fee, totalLateFeesApplied: newLateFees },
            totalAmountDue: { old: oldTotal, new: newTotal },
            amountRemaining: { old: amountRemaining, new: newRemaining },
          } as any,
          adminNotes: `Late fee of $${fee.toFixed(2)} applied.${body.notes ? ` ${body.notes}` : ''}`,
        },
      }),
    ])

    const emailSent = body.notify
      ? await sendLateFeeEmail(ctx, 'applied', fee, newTotal, newRemaining, body.notes)
      : false

    return NextResponse.json({
      success: true,
      emailSent,
      lateFeeApplied: fee,
      totalAmountDue: Number(updated.totalAmountDue),
      amountRemaining: Number(updated.amountRemaining),
      lateFeesApplied: Number(updated.lateFeesApplied),
    })
  } catch (error) {
    console.error('Error applying late fee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Revoke (waive) all or part of the late fees previously applied.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ registrationId: string }> }
) {
  try {
    const user = await authorize(request)
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized - Admin access required' }, { status: 403 })
    }
    const { registrationId } = await params
    const body = await request.json()
    const type = body.registrationType as RegType
    if (type !== 'group' && type !== 'individual') {
      return NextResponse.json({ error: 'Invalid registration type' }, { status: 400 })
    }

    const ctx = await loadContext(registrationId, type)
    if (!ctx) return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    if (!canAccessOrganization(user, ctx.registration.organizationId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    const balance = ctx.paymentBalance
    if (!balance) {
      return NextResponse.json({ error: 'No payment balance found for this registration' }, { status: 404 })
    }

    const currentLateFees = Number(balance.lateFeesApplied)
    if (currentLateFees <= 0) {
      return NextResponse.json(
        { error: 'No late fees have been applied to this registration' },
        { status: 400 }
      )
    }

    // Amount omitted = revoke everything that was applied
    const requested =
      body.amount === undefined || body.amount === null || body.amount === ''
        ? currentLateFees
        : round2(parseFloat(body.amount))
    if (!Number.isFinite(requested) || requested <= 0) {
      return NextResponse.json({ error: 'Invalid amount' }, { status: 400 })
    }
    if (requested > currentLateFees + 0.005) {
      return NextResponse.json(
        { error: `Cannot remove more than the late fees applied ($${currentLateFees.toFixed(2)})` },
        { status: 400 }
      )
    }
    const removed = Math.min(requested, currentLateFees)

    const oldTotal = Number(balance.totalAmountDue)
    const oldRemaining = Number(balance.amountRemaining)
    const newTotal = round2(Math.max(0, oldTotal - removed))
    const newLateFees = round2(Math.max(0, currentLateFees - removed))
    const { amountRemaining: newRemaining, paymentStatus } = deriveBalance(
      newTotal,
      Number(balance.amountPaid),
      balance.paymentStatus as any
    )

    const [updated] = await prisma.$transaction([
      prisma.paymentBalance.update({
        where: { id: balance.id },
        data: {
          totalAmountDue: newTotal,
          lateFeesApplied: newLateFees,
          amountRemaining: newRemaining,
          paymentStatus,
        },
      }),
      prisma.registrationEdit.create({
        data: {
          registrationId,
          registrationType: type,
          organizationId: ctx.registration.organizationId,
          editedByUserId: user.id,
          editType: 'payment_updated',
          oldTotal,
          newTotal,
          difference: -removed,
          changesMade: {
            lateFeeRemoved: { amount: removed, totalLateFeesApplied: newLateFees },
            totalAmountDue: { old: oldTotal, new: newTotal },
            amountRemaining: { old: oldRemaining, new: newRemaining },
          } as any,
          adminNotes: `Late fee of $${removed.toFixed(2)} removed.${body.notes ? ` ${body.notes}` : ''}`,
        },
      }),
    ])

    const emailSent = body.notify
      ? await sendLateFeeEmail(ctx, 'removed', removed, newTotal, newRemaining, body.notes)
      : false

    return NextResponse.json({
      success: true,
      emailSent,
      lateFeeRemoved: removed,
      totalAmountDue: Number(updated.totalAmountDue),
      amountRemaining: Number(updated.amountRemaining),
      lateFeesApplied: Number(updated.lateFeesApplied),
    })
  } catch (error) {
    console.error('Error removing late fee:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

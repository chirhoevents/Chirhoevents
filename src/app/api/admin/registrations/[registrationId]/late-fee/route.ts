import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser, isAdmin, canAccessOrganization } from '@/lib/auth-utils'
import { prisma } from '@/lib/prisma'
import { getClerkUserIdFromHeader } from '@/lib/jwt-auth-helper'
import { deriveBalance } from '@/lib/payment-balance-status'

// Late fees are always applied manually by an admin; nothing here runs automatically.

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
            event: { select: { name: true, pricing: { select: { lateFeePercentage: true } } } },
          },
        })
      : await prisma.individualRegistration.findUnique({
          where: { id: registrationId },
          select: {
            id: true,
            organizationId: true,
            firstName: true,
            lastName: true,
            event: { select: { name: true, pricing: { select: { lateFeePercentage: true } } } },
          },
        })
  if (!registration) return null
  const paymentBalance = await prisma.paymentBalance.findUnique({ where: { registrationId } })
  const name =
    type === 'group'
      ? (registration as any).groupName
      : `${(registration as any).firstName} ${(registration as any).lastName}`
  const pct = registration.event?.pricing?.lateFeePercentage
  return {
    registration,
    paymentBalance,
    name: name as string,
    eventName: registration.event?.name as string,
    lateFeePercentage: pct != null ? Number(pct) : null,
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

    return NextResponse.json({
      success: true,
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

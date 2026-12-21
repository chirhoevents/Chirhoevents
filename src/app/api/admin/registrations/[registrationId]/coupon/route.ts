import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser, isAdmin, canAccessOrganization, userHasPermission } from '@/lib/auth-utils'
import { prisma } from '@/lib/prisma'
import { getClerkUserIdFromHeader } from '@/lib/jwt-auth-helper'
import { deriveBalance } from '@/lib/payment-balance-status'

// Coupons are applied to an existing registration manually by an admin.
// The discount lowers the registration's total due; payments already made are
// untouched (a registration that has paid more than the new total shows as
// overpaid so a refund can be processed).

type RegType = 'group' | 'individual'

const round2 = (n: number) => Math.round(n * 100) / 100

async function authorize(request: NextRequest) {
  const overrideUserId = await getClerkUserIdFromHeader(request)
  const user = await getCurrentUser(overrideUserId)
  if (!user || !isAdmin(user)) return null
  if (!userHasPermission(user, 'payments.process')) return null
  return user
}

async function loadContext(registrationId: string, type: RegType) {
  const registration =
    type === 'group'
      ? await prisma.groupRegistration.findUnique({
          where: { id: registrationId },
          select: { id: true, organizationId: true, eventId: true, groupName: true, groupLeaderEmail: true },
        })
      : await prisma.individualRegistration.findUnique({
          where: { id: registrationId },
          select: { id: true, organizationId: true, eventId: true, firstName: true, lastName: true, email: true },
        })
  if (!registration) return null
  const [paymentBalance, redemptions, event] = await Promise.all([
    prisma.paymentBalance.findUnique({ where: { registrationId } }),
    prisma.couponRedemption.findMany({
      where: { registrationId, registrationType: type },
      include: { coupon: { select: { id: true, code: true, name: true, discountType: true, discountValue: true } } },
      orderBy: { redeemedAt: 'asc' },
    }),
    prisma.event.findUnique({ where: { id: registration.eventId }, select: { name: true } }),
  ])
  const r = registration as any
  return {
    registration,
    paymentBalance,
    redemptions,
    name: (type === 'group' ? r.groupName : `${r.firstName} ${r.lastName}`) as string,
    email: (type === 'group' ? r.groupLeaderEmail : r.email) as string,
    eventName: (event?.name ?? '') as string,
  }
}

// What a coupon would take off right now. Late fees are never discounted.
function discountFor(
  coupon: { discountType: string; discountValue: unknown },
  balance: { totalAmountDue: unknown; lateFeesApplied: unknown }
) {
  const discountable = Math.max(0, Number(balance.totalAmountDue) - Number(balance.lateFeesApplied))
  const value = Number(coupon.discountValue)
  const raw = coupon.discountType === 'percentage' ? (discountable * value) / 100 : value
  return round2(Math.min(Math.max(raw, 0), discountable))
}

function couponProblem(coupon: {
  active: boolean
  expirationDate: Date | null
  usageLimitType: string
  usageCount: number
  maxUses: number | null
}): string | null {
  if (!coupon.active) return 'This coupon is not active'
  if (coupon.expirationDate && new Date(coupon.expirationDate) < new Date()) return 'This coupon has expired'
  if (coupon.usageLimitType === 'single_use' && coupon.usageCount >= 1) return 'This coupon has already been used'
  if (coupon.usageLimitType === 'limited' && coupon.maxUses && coupon.usageCount >= coupon.maxUses) {
    return 'This coupon has reached its usage limit'
  }
  return null
}

function serializeBalance(b: { totalAmountDue: unknown; amountPaid: unknown; amountRemaining: unknown; lateFeesApplied: unknown }) {
  return {
    totalAmountDue: Number(b.totalAmountDue),
    amountPaid: Number(b.amountPaid),
    amountRemaining: Number(b.amountRemaining),
    lateFeesApplied: Number(b.lateFeesApplied),
  }
}

// Preview: coupons already on this registration + coupons that can be applied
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

    const coupons = await prisma.coupon.findMany({
      where: { eventId: ctx.registration.eventId, active: true },
      orderBy: { createdAt: 'desc' },
    })
    const appliedIds = new Set(ctx.redemptions.map((r) => r.couponId))
    const hasCoupon = ctx.redemptions.length > 0

    return NextResponse.json({
      name: ctx.name,
      eventName: ctx.eventName,
      ...serializeBalance(ctx.paymentBalance),
      applied: ctx.redemptions.map((r) => ({
        redemptionId: r.id,
        couponId: r.couponId,
        code: r.coupon.code,
        name: r.coupon.name,
        discountApplied: Number(r.discountApplied),
        redeemedAt: r.redeemedAt,
      })),
      coupons: coupons
        .filter((c) => !appliedIds.has(c.id))
        .map((c) => {
          const problem = couponProblem(c)
          const stackBlocked = hasCoupon && !c.isStackable
          return {
            id: c.id,
            code: c.code,
            name: c.name,
            discountType: c.discountType,
            discountValue: Number(c.discountValue),
            isStackable: c.isStackable,
            restrictToEmail: c.restrictToEmail,
            expirationDate: c.expirationDate,
            discount: discountFor(c, ctx.paymentBalance!),
            unavailableReason: problem ?? (stackBlocked ? 'Registration already has a coupon and this one cannot be combined' : null),
          }
        }),
    })
  } catch (error) {
    console.error('Error loading coupon preview:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Apply a coupon: lowers total due, claims one use, records the redemption + edit history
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
    const couponId = typeof body.couponId === 'string' ? body.couponId : ''
    const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : ''
    if (!couponId && !code) {
      return NextResponse.json({ error: 'Choose a coupon or enter a coupon code' }, { status: 400 })
    }

    const ctx = await loadContext(registrationId, type)
    if (!ctx) return NextResponse.json({ error: 'Registration not found' }, { status: 404 })
    if (!canAccessOrganization(user, ctx.registration.organizationId)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }
    if (!ctx.paymentBalance) {
      return NextResponse.json({ error: 'No payment balance found for this registration' }, { status: 404 })
    }

    // The coupon must belong to this registration's own event
    const coupon = await prisma.coupon.findFirst({
      where: couponId
        ? { id: couponId, eventId: ctx.registration.eventId }
        : { code, eventId: ctx.registration.eventId },
    })
    if (!coupon) {
      return NextResponse.json({ error: 'Coupon not found for this event' }, { status: 404 })
    }
    if (ctx.redemptions.some((r) => r.couponId === coupon.id)) {
      return NextResponse.json({ error: 'This coupon is already applied to this registration' }, { status: 400 })
    }
    if (ctx.redemptions.length > 0 && !coupon.isStackable) {
      return NextResponse.json(
        { error: 'This registration already has a coupon, and this one cannot be combined. Remove the existing coupon first.' },
        { status: 400 }
      )
    }
    const problem = couponProblem(coupon)
    if (problem) return NextResponse.json({ error: problem }, { status: 400 })

    const balance = ctx.paymentBalance
    const discount = discountFor(coupon, balance)
    if (discount <= 0) {
      return NextResponse.json({ error: 'This coupon would not lower the amount due' }, { status: 400 })
    }

    const oldTotal = Number(balance.totalAmountDue)
    const newTotal = round2(oldTotal - discount)
    const oldRemaining = Number(balance.amountRemaining)
    const { amountRemaining: newRemaining, paymentStatus } = deriveBalance(
      newTotal,
      Number(balance.amountPaid),
      balance.paymentStatus as any
    )

    const result = await prisma.$transaction(async (tx) => {
      // Claim a use atomically so two admins can't both take the last one
      const claimed = await tx.$executeRaw`
        UPDATE coupons SET usage_count = usage_count + 1
        WHERE id = ${coupon.id}::uuid AND active = true AND (
          usage_limit_type = 'unlimited'
          OR (usage_limit_type = 'single_use' AND usage_count < 1)
          OR (usage_limit_type = 'limited' AND (max_uses IS NULL OR usage_count < max_uses))
        )
      `
      if (claimed === 0) return { error: 'That coupon has just been used up' as const }

      const updated = await tx.paymentBalance.update({
        where: { id: balance.id },
        data: { totalAmountDue: newTotal, amountRemaining: newRemaining, paymentStatus },
      })
      await tx.couponRedemption.create({
        data: { couponId: coupon.id, registrationId, registrationType: type, discountApplied: discount },
      })
      await tx.registrationEdit.create({
        data: {
          registrationId,
          registrationType: type,
          organizationId: ctx.registration.organizationId,
          editedByUserId: user.id,
          editType: 'payment_updated',
          oldTotal,
          newTotal,
          difference: -discount,
          changesMade: {
            couponApplied: { code: coupon.code, name: coupon.name, discount },
            totalAmountDue: { old: oldTotal, new: newTotal },
            amountRemaining: { old: oldRemaining, new: newRemaining },
          } as any,
          adminNotes: `Coupon ${coupon.code} applied (-$${discount.toFixed(2)}).${body.notes ? ` ${body.notes}` : ''}`,
        },
      })
      return { updated }
    })

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: 400 })
    }
    return NextResponse.json({
      success: true,
      couponCode: coupon.code,
      discountApplied: discount,
      ...serializeBalance(result.updated),
      paymentStatus: result.updated.paymentStatus,
    })
  } catch (error) {
    console.error('Error applying coupon:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// Remove a coupon: puts the discount back on the total and gives the use back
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
    if (typeof body.redemptionId !== 'string') {
      return NextResponse.json({ error: 'redemptionId is required' }, { status: 400 })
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
    const redemption = ctx.redemptions.find((r) => r.id === body.redemptionId)
    if (!redemption) {
      return NextResponse.json({ error: 'That coupon is not applied to this registration' }, { status: 404 })
    }

    const discount = Number(redemption.discountApplied)
    const oldTotal = Number(balance.totalAmountDue)
    const newTotal = round2(oldTotal + discount)
    const oldRemaining = Number(balance.amountRemaining)
    const { amountRemaining: newRemaining, paymentStatus } = deriveBalance(
      newTotal,
      Number(balance.amountPaid),
      balance.paymentStatus as any
    )

    const [updated] = await prisma.$transaction([
      prisma.paymentBalance.update({
        where: { id: balance.id },
        data: { totalAmountDue: newTotal, amountRemaining: newRemaining, paymentStatus },
      }),
      prisma.couponRedemption.delete({ where: { id: redemption.id } }),
      prisma.$executeRaw`UPDATE coupons SET usage_count = GREATEST(0, usage_count - 1) WHERE id = ${redemption.couponId}::uuid`,
      prisma.registrationEdit.create({
        data: {
          registrationId,
          registrationType: type,
          organizationId: ctx.registration.organizationId,
          editedByUserId: user.id,
          editType: 'payment_updated',
          oldTotal,
          newTotal,
          difference: discount,
          changesMade: {
            couponRemoved: { code: redemption.coupon.code, discount },
            totalAmountDue: { old: oldTotal, new: newTotal },
            amountRemaining: { old: oldRemaining, new: newRemaining },
          } as any,
          adminNotes: `Coupon ${redemption.coupon.code} removed (+$${discount.toFixed(2)}).${body.notes ? ` ${body.notes}` : ''}`,
        },
      }),
    ])

    return NextResponse.json({
      success: true,
      ...serializeBalance(updated),
      paymentStatus: updated.paymentStatus,
    })
  } catch (error) {
    console.error('Error removing coupon:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

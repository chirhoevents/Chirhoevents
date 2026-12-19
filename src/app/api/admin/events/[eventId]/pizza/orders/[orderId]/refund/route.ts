import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { verifyEventAccessWithPermission } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { roundMoney } from '@/lib/pizza'

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null

// POST { amount?: number } - refund a card-paid pizza order, in full (default) or in part.
// Cash, check and outside-link payments are refunded by hand: mark those unpaid instead.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; orderId: string }> }
) {
  try {
    const { eventId, orderId } = await params
    const { error, user } = await verifyEventAccessWithPermission(request, eventId, 'payments.refund', {
      friendlyName: 'Refunds',
      logPrefix: '[POST Pizza Refund]',
    })
    if (error) return error

    if (!stripe) return NextResponse.json({ error: 'Stripe is not configured.' }, { status: 500 })

    const order = await prisma.pizzaOrder.findFirst({ where: { id: orderId, eventId } })
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })
    if (order.paymentStatus !== 'paid' || order.paymentMethod !== 'card' || !order.stripePaymentIntentId) {
      return NextResponse.json({ error: 'Only orders paid by card can be refunded here.' }, { status: 400 })
    }

    const body = await request.json().catch(() => ({}))
    const remaining = roundMoney(Number(order.totalAmount) - Number(order.refundedAmount))
    const amount = body?.amount === undefined || body?.amount === null || body?.amount === '' ? remaining : roundMoney(Number(body.amount))
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      return NextResponse.json({ error: `Enter a refund amount between $0.01 and $${remaining.toFixed(2)}.` }, { status: 400 })
    }

    // Same Stripe options as registration refunds: pull the money back from the
    // org's connected account and return the matching platform fee.
    const refund = await stripe.refunds.create({
      payment_intent: order.stripePaymentIntentId,
      amount: Math.round(amount * 100),
      reason: 'requested_by_customer',
      reverse_transfer: true,
      refund_application_fee: true,
      metadata: { pizzaOrderId: order.id, eventId, processedBy: user?.email ?? '' },
    })

    const refundedTotal = roundMoney(Number(order.refundedAmount) + amount)
    const fullyRefunded = refundedTotal >= Number(order.totalAmount)
    const updated = await prisma.pizzaOrder.update({
      where: { id: order.id },
      data: {
        refundedAmount: refundedTotal,
        refundedAt: new Date(),
        paymentStatus: fullyRefunded ? 'refunded' : 'paid',
      },
    })

    return NextResponse.json({
      success: true,
      stripeRefundId: refund.id,
      order: { id: updated.id, paymentStatus: updated.paymentStatus, refundedAmount: Number(updated.refundedAmount) },
    })
  } catch (err) {
    console.error('Error refunding pizza order:', err)
    const message = err instanceof Error ? err.message : 'Unknown error'
    return NextResponse.json({ error: `The refund could not be processed: ${message}` }, { status: 500 })
  }
}

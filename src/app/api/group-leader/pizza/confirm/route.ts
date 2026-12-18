import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { getClerkUserIdFromRequest } from '@/lib/jwt-auth-helper'
import { markPizzaOrderPaidFromStripe } from '@/lib/pizza'
import { sendPizzaEmail } from '@/lib/pizza-email'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' })

// POST { paymentIntentId } - called after Stripe sends the leader back, so the
// order shows as paid right away without waiting for the webhook.
export async function POST(request: NextRequest) {
  try {
    const userId = await getClerkUserIdFromRequest(request)
    if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { paymentIntentId } = await request.json()
    if (typeof paymentIntentId !== 'string' || !paymentIntentId) {
      return NextResponse.json({ error: 'Missing paymentIntentId' }, { status: 400 })
    }

    const intent = await stripe.paymentIntents.retrieve(paymentIntentId, { expand: ['latest_charge'] })
    if (intent.metadata?.registrationType !== 'pizza_order' || !intent.metadata.pizzaOrderId) {
      return NextResponse.json({ error: 'Not a pizza payment' }, { status: 400 })
    }

    // The order must belong to this signed-in group leader
    const order = await prisma.pizzaOrder.findFirst({
      where: { id: intent.metadata.pizzaOrderId, groupRegistration: { clerkUserId: userId } },
      select: { id: true },
    })
    if (!order) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

    if (intent.status !== 'succeeded') return NextResponse.json({ status: intent.status })

    const charge = intent.latest_charge as Stripe.Charge | null
    const result = await markPizzaOrderPaidFromStripe({
      orderId: order.id,
      paymentIntentId: intent.id,
      amountReceivedCents: intent.amount_received,
      receiptUrl: charge?.receipt_url ?? null,
    })
    if (result.ok && !result.alreadyPaid && result.groupRegistrationId) {
      await sendPizzaEmail('payment_received', result.groupRegistrationId)
    }
    return NextResponse.json({ status: 'succeeded', recorded: result.ok })
  } catch (err) {
    console.error('Error confirming pizza payment:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

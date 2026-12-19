import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { loadGroupLeaderPizza } from '@/lib/pizza-group-leader'
import { availablePaymentMethods, isOrderingOpen } from '@/lib/pizza'
import { calculatePlatformFeeCents } from '@/lib/stripe-fees'

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' })

// POST { eventId, method: 'card' | 'external' | 'pay_later' }
// pay_later / external just record the group leader's choice (the org marks the
// order paid once the money arrives). card starts a Stripe checkout.
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const ctx = await loadGroupLeaderPizza(request, typeof body?.eventId === 'string' ? body.eventId : null)
    if ('error' in ctx) return ctx.error
    const { registration, fundraiser, order } = ctx

    if (!order || order.totalPizzas === 0) {
      return NextResponse.json({ error: 'Add some pizzas to your order first.' }, { status: 400 })
    }
    if (order.paymentStatus !== 'unpaid') {
      return NextResponse.json({ error: 'This order has already been paid.' }, { status: 400 })
    }

    const method = body?.method
    if (!availablePaymentMethods(fundraiser).includes(method)) {
      return NextResponse.json({ error: 'That payment option is not available.' }, { status: 400 })
    }

    if (method === 'pay_later' || method === 'external') {
      // Changing your mind away from a started card checkout cancels it
      if (order.stripePaymentIntentId) {
        try {
          await stripe.paymentIntents.cancel(order.stripePaymentIntentId)
        } catch {
          // already canceled or completed
        }
      }
      await prisma.pizzaOrder.update({
        where: { id: order.id },
        data: { paymentMethod: method, stripePaymentIntentId: null },
      })
      return NextResponse.json({ success: true, method })
    }

    // Card: a deadline that has passed can't start a new checkout
    if (!isOrderingOpen(fundraiser)) {
      return NextResponse.json({ error: 'Pizza ordering is closed.' }, { status: 400 })
    }

    const org = await prisma.organization.findUnique({
      where: { id: registration.organizationId },
      select: { id: true, status: true, stripeAccountId: true, stripeChargesEnabled: true, platformFeePercentage: true },
    })
    if (!org || org.status !== 'active') {
      return NextResponse.json({ error: 'This organization is not currently accepting payments.' }, { status: 400 })
    }
    if (!org.stripeAccountId || !org.stripeChargesEnabled) {
      return NextResponse.json(
        { error: 'Card payments are not set up yet. Please choose another option or contact the event organizer.' },
        { status: 400 }
      )
    }

    // Reuse a still-open checkout for the same amount instead of piling up intents
    const amountInCents = Math.round(Number(order.totalAmount) * 100)
    if (order.stripePaymentIntentId) {
      try {
        const existing = await stripe.paymentIntents.retrieve(order.stripePaymentIntentId)
        if (existing.amount === amountInCents && ['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(existing.status)) {
          return NextResponse.json({ clientSecret: existing.client_secret, paymentIntentId: existing.id, amount: Number(order.totalAmount) })
        }
        if (existing.status !== 'succeeded' && existing.status !== 'canceled') {
          await stripe.paymentIntents.cancel(existing.id)
        }
      } catch {
        // fall through and create a new one
      }
    }

    const platformFeeAmount = calculatePlatformFeeCents(amountInCents, Number(org.platformFeePercentage) || 1)
    const intent = await stripe.paymentIntents.create({
      amount: amountInCents,
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      description: `${fundraiser.title} - ${registration.groupName}`,
      metadata: {
        registrationType: 'pizza_order',
        registrationId: order.id, // the pizza order id
        pizzaOrderId: order.id,
        groupRegistrationId: registration.id,
        groupName: registration.groupName,
        eventId: registration.eventId,
        eventName: registration.event.name,
        organizationId: registration.organizationId,
      },
      application_fee_amount: platformFeeAmount,
      on_behalf_of: org.stripeAccountId,
      transfer_data: { destination: org.stripeAccountId },
    })

    await prisma.pizzaOrder.update({
      where: { id: order.id },
      data: { paymentMethod: 'card', stripePaymentIntentId: intent.id },
    })

    return NextResponse.json({
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      amount: Number(order.totalAmount),
    })
  } catch (err) {
    console.error('Error starting pizza payment:', err)
    return NextResponse.json({ error: 'Could not start the payment. Please try again.' }, { status: 500 })
  }
}

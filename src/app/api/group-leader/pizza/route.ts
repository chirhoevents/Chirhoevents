import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { prisma } from '@/lib/prisma'
import { loadGroupLeaderPizza } from '@/lib/pizza-group-leader'
import {
  availablePaymentMethods,
  flavorUnitPrice,
  isOrderingOpen,
  priceOrder,
  savePricedOrder,
} from '@/lib/pizza'
import { sendPizzaEmail } from '@/lib/pizza-email'

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null

function serialize(ctx: Exclude<Awaited<ReturnType<typeof loadGroupLeaderPizza>>, { error: NextResponse }>) {
  const { fundraiser, order } = ctx
  const open = isOrderingOpen(fundraiser)
  const locked = !!order && order.paymentStatus !== 'unpaid'
  return {
    eventName: ctx.registration.event.name,
    groupName: ctx.registration.groupName,
    organizationName: ctx.registration.event.organization.name,
    title: fundraiser.title,
    note: fundraiser.note,
    pickupInfo: fundraiser.pickupInfo,
    orderDeadline: fundraiser.orderDeadline,
    orderingOpen: open,
    // Editable until the deadline, and until it's been paid for
    canEdit: open && !locked,
    changeRequestedAt: order?.changeRequestedAt ?? null,
    flavors: fundraiser.flavors.map((f) => ({
      id: f.id,
      name: f.name,
      price: flavorUnitPrice(f, fundraiser),
    })),
    payment: {
      methods: availablePaymentMethods(fundraiser),
      externalPayUrl: fundraiser.externalPayUrl,
      externalPayNote: fundraiser.externalPayNote,
      payLaterNote: fundraiser.payLaterNote,
    },
    order: order
      ? {
          id: order.id,
          items: order.items.map((i) => ({
            flavorId: i.flavorId,
            flavorName: i.flavorName,
            quantity: i.quantity,
            unitPrice: Number(i.unitPrice),
          })),
          totalPizzas: order.totalPizzas,
          totalAmount: Number(order.totalAmount),
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          paidAt: order.paidAt,
          refundedAmount: Number(order.refundedAmount),
          receiptUrl: order.receiptUrl,
          notes: order.notes,
        }
      : null,
  }
}

// GET - the pizza form for the signed-in group leader (404 when the event has no pizza fundraiser)
export async function GET(request: NextRequest) {
  try {
    const ctx = await loadGroupLeaderPizza(request, request.nextUrl.searchParams.get('eventId'))
    if ('error' in ctx) return ctx.error
    return NextResponse.json(serialize(ctx))
  } catch (err) {
    console.error('Error loading pizza order:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - create or replace the group's order. Sending no pizzas removes the order.
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const ctx = await loadGroupLeaderPizza(request, typeof body?.eventId === 'string' ? body.eventId : null)
    if ('error' in ctx) return ctx.error
    const { registration, fundraiser, order } = ctx

    if (!isOrderingOpen(fundraiser)) {
      return NextResponse.json({ error: 'Pizza ordering is closed.' }, { status: 400 })
    }
    if (order && order.paymentStatus !== 'unpaid') {
      return NextResponse.json(
        { error: 'This order has been paid, so it can no longer be changed here. Use "Request a change" and the organizer will update it.' },
        { status: 400 }
      )
    }

    const priced = priceOrder(body?.items, fundraiser, fundraiser.flavors)
    if (!priced.ok) return NextResponse.json({ error: priced.error }, { status: 400 })

    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 2000) || null : null

    // Any card checkout already started is for the old total: cancel it so it
    // can't be paid, and let the leader start a fresh one.
    if (order?.stripePaymentIntentId && stripe) {
      try {
        await stripe.paymentIntents.cancel(order.stripePaymentIntentId)
      } catch {
        // already canceled or completed; the amount check on confirm protects us
      }
    }

    if (priced.totalPizzas === 0) {
      if (order) await prisma.pizzaOrder.delete({ where: { id: order.id } })
      return NextResponse.json({ success: true, order: null })
    }

    await savePricedOrder({
      fundraiserId: fundraiser.id,
      eventId: registration.eventId,
      organizationId: registration.organizationId,
      groupRegistrationId: registration.id,
      existingPaymentMethod: order?.paymentMethod ?? null,
      lines: priced.lines,
      totalPizzas: priced.totalPizzas,
      totalAmount: priced.totalAmount,
      notes,
    })

    // Confirmation email with the order summary (best-effort, never fails the save)
    await sendPizzaEmail('order_confirmation', registration.id)

    const fresh = await loadGroupLeaderPizza(request, registration.eventId)
    if ('error' in fresh) return fresh.error
    return NextResponse.json({ success: true, ...serialize(fresh) })
  } catch (err) {
    console.error('Error saving pizza order:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

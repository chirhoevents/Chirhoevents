import { NextRequest, NextResponse } from 'next/server'
import Stripe from 'stripe'
import { verifyPizzaAccess } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { sendPizzaEmail } from '@/lib/pizza-email'

const stripe = process.env.STRIPE_SECRET_KEY
  ? new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2024-06-20' })
  : null

// PATCH - mark an order paid / unpaid (cash, check or outside-link payments
// are confirmed by the org by hand) and keep a private note.
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; orderId: string }> }
) {
  try {
    const { eventId, orderId } = await params
    const { error } = await verifyPizzaAccess(request, eventId, '[PATCH Pizza Order]')
    if (error) return error

    const order = await prisma.pizzaOrder.findFirst({ where: { id: orderId, eventId } })
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

    const body = await request.json()
    const data: Record<string, unknown> = {}

    if (body.paymentStatus === 'unpaid' && order.paymentStatus === 'paid' && order.paymentMethod === 'card') {
      return NextResponse.json(
        { error: 'This order was paid by card, so it cannot be marked unpaid here. Refund it in Stripe instead.' },
        { status: 400 }
      )
    }

    if (body.paymentStatus === 'paid' || body.paymentStatus === 'unpaid') {
      data.paymentStatus = body.paymentStatus
      if (body.paymentStatus === 'paid') {
        data.paidAt = order.paidAt ?? new Date()
        // Keep how it was paid if the group leader chose; default to pay_later (cash/check)
        if (!order.paymentMethod) data.paymentMethod = 'pay_later'
      } else {
        data.paidAt = null
      }
    }
    // Fulfilment: packed, then picked up. Picking up implies packed.
    if (typeof body.packed === 'boolean') {
      data.packedAt = body.packed ? order.packedAt ?? new Date() : null
      if (!body.packed) data.pickedUpAt = null
    }
    if (typeof body.pickedUp === 'boolean') {
      data.pickedUpAt = body.pickedUp ? order.pickedUpAt ?? new Date() : null
      if (body.pickedUp && !order.packedAt) data.packedAt = new Date()
    }
    if (body.clearChangeRequest === true) {
      data.changeRequestedAt = null
      data.changeRequestNote = null
    }
    if (typeof body.adminNotes === 'string') {
      data.adminNotes = body.adminNotes.trim().slice(0, 2000) || null
    }
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: 'Nothing to update' }, { status: 400 })
    }

    const updated = await prisma.pizzaOrder.update({ where: { id: orderId }, data })
    // Tell the group leader when the org confirms their payment
    if (order.paymentStatus !== 'paid' && updated.paymentStatus === 'paid' && body.notify !== false) {
      await sendPizzaEmail('payment_received', order.groupRegistrationId)
    }
    return NextResponse.json({
      success: true,
      order: {
        id: updated.id,
        paymentStatus: updated.paymentStatus,
        paidAt: updated.paidAt,
        adminNotes: updated.adminNotes,
        packedAt: updated.packedAt,
        pickedUpAt: updated.pickedUpAt,
      },
    })
  } catch (err) {
    console.error('Error updating pizza order:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// DELETE - remove an order (for example a group asked to cancel)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; orderId: string }> }
) {
  try {
    const { eventId, orderId } = await params
    const { error } = await verifyPizzaAccess(request, eventId, '[DELETE Pizza Order]')
    if (error) return error

    const order = await prisma.pizzaOrder.findFirst({ where: { id: orderId, eventId } })
    if (!order) return NextResponse.json({ error: 'Order not found' }, { status: 404 })

    // A card payment that already went through has to be refunded in Stripe first,
    // otherwise the group would lose money with no record of it.
    if (order.paymentStatus === 'paid' && order.paymentMethod === 'card') {
      return NextResponse.json(
        { error: 'This order was paid by card. Use Refund on the order first, then you can delete it.' },
        { status: 400 }
      )
    }

    if (order.stripePaymentIntentId && stripe) {
      try {
        await stripe.paymentIntents.cancel(order.stripePaymentIntentId)
      } catch {
        // already canceled / completed: nothing to do
      }
    }

    await prisma.pizzaOrder.delete({ where: { id: orderId } })
    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Error deleting pizza order:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

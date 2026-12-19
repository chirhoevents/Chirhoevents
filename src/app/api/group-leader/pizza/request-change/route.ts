import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { loadGroupLeaderPizza } from '@/lib/pizza-group-leader'
import { isOrderingOpen } from '@/lib/pizza'
import { sendPizzaChangeRequestEmail } from '@/lib/pizza-email'

// POST { eventId, message } - ask the organizer to change an order the group
// leader can no longer edit (it is paid, refunded, or past the deadline).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const ctx = await loadGroupLeaderPizza(request, typeof body?.eventId === 'string' ? body.eventId : null)
    if ('error' in ctx) return ctx.error
    const { registration, fundraiser, order } = ctx

    if (!order) {
      return NextResponse.json({ error: 'You have not placed an order yet.' }, { status: 400 })
    }
    if (isOrderingOpen(fundraiser) && order.paymentStatus === 'unpaid') {
      return NextResponse.json({ error: 'You can change this order yourself.' }, { status: 400 })
    }

    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1500) : ''
    if (!message) {
      return NextResponse.json({ error: 'Tell the organizer what you would like to change.' }, { status: 400 })
    }

    await prisma.pizzaOrder.update({
      where: { id: order.id },
      data: { changeRequestedAt: new Date(), changeRequestNote: message },
    })
    await sendPizzaChangeRequestEmail(registration.id, message)

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('Error requesting pizza order change:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

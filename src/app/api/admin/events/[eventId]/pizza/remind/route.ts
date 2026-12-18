import { NextRequest, NextResponse } from 'next/server'
import { verifyEventAccess } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { sendPizzaEmail } from '@/lib/pizza-email'

const MAX_RECIPIENTS = 300

// POST { audience: 'unpaid' | 'not_ordered', message?: string, dryRun?: boolean }
// Emails the group leaders who still owe payment, or who have not ordered yet.
// dryRun just returns how many people it would email.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { error } = await verifyEventAccess(request, eventId, {
      requireAdmin: true,
      logPrefix: '[POST Pizza Remind]',
    })
    if (error) return error

    const body = await request.json()
    const audience = body?.audience
    if (audience !== 'unpaid' && audience !== 'not_ordered') {
      return NextResponse.json({ error: 'Choose who to remind.' }, { status: 400 })
    }
    const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 1500) : ''

    const fundraiser = await prisma.pizzaFundraiser.findUnique({ where: { eventId } })
    if (!fundraiser || !fundraiser.enabled) {
      return NextResponse.json({ error: 'Turn pizza ordering on before sending reminders.' }, { status: 400 })
    }

    let groupIds: string[]
    if (audience === 'unpaid') {
      const orders = await prisma.pizzaOrder.findMany({
        where: { fundraiserId: fundraiser.id, paymentStatus: { not: 'paid' }, groupRegistration: { cancelledAt: null } },
        select: { groupRegistrationId: true },
      })
      groupIds = orders.map((o) => o.groupRegistrationId)
    } else {
      const groups = await prisma.groupRegistration.findMany({
        where: { eventId, cancelledAt: null, pizzaOrder: null },
        select: { id: true },
      })
      groupIds = groups.map((g) => g.id)
    }

    if (body?.dryRun) return NextResponse.json({ recipients: groupIds.length })
    if (groupIds.length === 0) return NextResponse.json({ sent: 0, failed: 0 })
    if (groupIds.length > MAX_RECIPIENTS) {
      return NextResponse.json({ error: `Too many recipients at once (max ${MAX_RECIPIENTS}).` }, { status: 400 })
    }

    const kind = audience === 'unpaid' ? 'reminder_unpaid' : 'reminder_no_order'
    let sent = 0
    let failed = 0
    // A few at a time so a big event doesn't hit email rate limits or request timeouts
    for (let i = 0; i < groupIds.length; i += 5) {
      const results = await Promise.all(
        groupIds.slice(i, i + 5).map((id) => sendPizzaEmail(kind, id, { customMessage: message || undefined }))
      )
      for (const ok of results) ok ? sent++ : failed++
    }
    return NextResponse.json({ sent, failed })
  } catch (err) {
    console.error('Error sending pizza reminders:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

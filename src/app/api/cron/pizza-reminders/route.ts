import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { sendPizzaEmail } from '@/lib/pizza-email'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

const DAY_MS = 24 * 60 * 60 * 1000
const MAX_RECIPIENTS = 300

/**
 * GET /api/cron/pizza-reminders
 * Hourly (Vercel Cron). For every pizza fundraiser with an automatic reminder
 * set, once the deadline is within the chosen number of days, email the group
 * leaders who have not ordered and those with an unpaid order. Runs once per
 * fundraiser: it is claimed before sending, so overlapping runs cannot send
 * twice. Changing the deadline or timing re-arms it (see the settings route).
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  const authorized = cronSecret
    ? request.headers.get('authorization') === `Bearer ${cronSecret}`
    : process.env.NODE_ENV !== 'production'
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const now = new Date()
    const due = await prisma.pizzaFundraiser.findMany({
      where: {
        enabled: true,
        autoRemindDaysBefore: { not: null },
        autoReminderSentAt: null,
        orderDeadline: { gt: now },
        event: { archivedAt: null },
      },
      select: { id: true, eventId: true, orderDeadline: true, autoRemindDaysBefore: true },
    })

    let fundraisersRun = 0
    let sent = 0
    let failed = 0

    for (const f of due) {
      const remindAt = new Date(f.orderDeadline!.getTime() - f.autoRemindDaysBefore! * DAY_MS)
      if (now < remindAt) continue

      // Claim it first so a second run (or a retry) cannot send these again
      const claimed = await prisma.pizzaFundraiser.updateMany({
        where: { id: f.id, autoReminderSentAt: null },
        data: { autoReminderSentAt: now },
      })
      if (claimed.count !== 1) continue
      fundraisersRun++

      const [noOrder, unpaid] = await Promise.all([
        prisma.groupRegistration.findMany({
          where: { eventId: f.eventId, cancelledAt: null, pizzaOrder: null },
          select: { id: true },
        }),
        prisma.pizzaOrder.findMany({
          where: { fundraiserId: f.id, paymentStatus: 'unpaid', groupRegistration: { cancelledAt: null } },
          select: { groupRegistrationId: true },
        }),
      ])

      const jobs: Array<['reminder_no_order' | 'reminder_unpaid', string]> = [
        ...noOrder.map((g) => ['reminder_no_order', g.id] as ['reminder_no_order', string]),
        ...unpaid.map((o) => ['reminder_unpaid', o.groupRegistrationId] as ['reminder_unpaid', string]),
      ].slice(0, MAX_RECIPIENTS)

      for (let i = 0; i < jobs.length; i += 5) {
        const results = await Promise.all(jobs.slice(i, i + 5).map(([kind, id]) => sendPizzaEmail(kind, id)))
        for (const ok of results) ok ? sent++ : failed++
      }
    }

    return NextResponse.json({ success: true, fundraisersRun, sent, failed, timestamp: now.toISOString() })
  } catch (error) {
    console.error('[Pizza reminders] Failed:', error)
    return NextResponse.json({ error: 'Failed to send pizza reminders' }, { status: 500 })
  }
}

import { NextRequest, NextResponse } from 'next/server'
import { sendDueCertReminders } from '@/lib/safe-env-reminders'

export const dynamic = 'force-dynamic'
export const maxDuration = 300

/**
 * GET /api/cron/safe-env-reminders
 * Daily (Vercel Cron). Does nothing for events where an admin has not turned
 * the reminder on.
 */
export async function GET(request: NextRequest) {
  const cronSecret = process.env.CRON_SECRET
  const authorized = cronSecret
    ? request.headers.get('authorization') === `Bearer ${cronSecret}`
    : process.env.NODE_ENV !== 'production'
  if (!authorized) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  try {
    const result = await sendDueCertReminders()
    return NextResponse.json({ success: true, ...result })
  } catch (error) {
    console.error('[Safe env reminders] Failed:', error)
    return NextResponse.json({ error: 'Failed to send certificate reminders' }, { status: 500 })
  }
}

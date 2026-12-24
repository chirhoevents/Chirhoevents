import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyEventAccess } from '@/lib/api-auth'
import { findMissingCertificates, REMINDER_DAY_OPTIONS } from '@/lib/safe-env-reminders'

type Params = { params: Promise<{ eventId: string }> }

async function state(eventId: string) {
  const [settings, missing] = await Promise.all([
    prisma.eventSettings.findUnique({
      where: { eventId },
      select: { safeEnvReminderDaysBefore: true, safeEnvReminderSentAt: true },
    }),
    findMissingCertificates(eventId),
  ])
  return {
    daysBefore: settings?.safeEnvReminderDaysBefore ?? null,
    sentAt: settings?.safeEnvReminderSentAt ?? null,
    missingCount: missing.length,
  }
}

export async function GET(request: NextRequest, { params }: Params) {
  const { eventId } = await params
  const { error } = await verifyEventAccess(request, eventId, {
    requireAdmin: true,
    logPrefix: '[Safe env reminder]',
  })
  if (error) return error
  return NextResponse.json(await state(eventId))
}

/** PUT { daysBefore: number | null }. null turns the reminder off. */
export async function PUT(request: NextRequest, { params }: Params) {
  const { eventId } = await params
  const { error } = await verifyEventAccess(request, eventId, {
    requireAdmin: true,
    logPrefix: '[Safe env reminder]',
  })
  if (error) return error

  const body = await request.json().catch(() => null)
  const daysBefore = body?.daysBefore
  if (daysBefore !== null && !REMINDER_DAY_OPTIONS.includes(daysBefore)) {
    return NextResponse.json({ error: 'Invalid reminder timing' }, { status: 400 })
  }

  const before = await prisma.eventSettings.findUnique({
    where: { eventId },
    select: { safeEnvReminderDaysBefore: true },
  })
  if (!before) return NextResponse.json({ error: 'Event settings not found' }, { status: 404 })

  // A new timing arms the reminder again; saving the same one does not
  if (before.safeEnvReminderDaysBefore !== daysBefore) {
    await prisma.eventSettings.update({
      where: { eventId },
      data: { safeEnvReminderDaysBefore: daysBefore, safeEnvReminderSentAt: null },
    })
  }
  return NextResponse.json(await state(eventId))
}

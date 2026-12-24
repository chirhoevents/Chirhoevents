/**
 * Automatic reminder to staff and vendor contacts with no Safe Environment
 * certificate on file. Off unless an admin picks a timing for the event
 * (EventSettings.safeEnvReminderDaysBefore). Works like the pizza reminder:
 * one send per event, claimed before sending.
 */

import { prisma } from '@/lib/prisma'
import { Resend } from '@/lib/resend'
import { POROS_FROM } from '@/lib/poros-email'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { wrapEmail, emailButton } from '@/lib/email-templates'
import { certUploadUrl } from '@/lib/safe-env-cert-link'
import { hasEventEnded } from '@/lib/event-ended'

export const REMINDER_DAY_OPTIONS = [3, 7, 14, 30]

const DAY_MS = 24 * 60 * 60 * 1000
const SEND_GAP_MS = 600 // Resend allows 2 requests a second

export interface CertReminderRecipient {
  firstName: string
  email: string
  porosAccessCode: string
}

export async function findMissingCertificates(eventId: string): Promise<CertReminderRecipient[]> {
  const [staff, vendors] = await Promise.all([
    prisma.staffRegistration.findMany({
      where: {
        eventId,
        porosAccessCode: { not: null },
        safeEnvironmentCertUrl: null,
        paymentStatus: { not: 'pending' }, // unfinished checkouts
      },
      select: { firstName: true, email: true, porosAccessCode: true },
    }),
    prisma.vendorRegistration.findMany({
      where: { eventId, status: 'approved', porosAccessCode: { not: null }, safeEnvironmentCertUrl: null },
      select: { contactFirstName: true, email: true, porosAccessCode: true },
    }),
  ])

  return [
    ...staff.map((s) => ({ firstName: s.firstName, email: s.email, porosAccessCode: s.porosAccessCode! })),
    ...vendors.map((v) => ({ firstName: v.contactFirstName, email: v.email, porosAccessCode: v.porosAccessCode! })),
  ]
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export async function sendDueCertReminders(now: Date = new Date()) {
  const due = await prisma.eventSettings.findMany({
    where: {
      safeEnvReminderDaysBefore: { not: null },
      safeEnvReminderSentAt: null,
      event: { archivedAt: null },
    },
    include: { event: { include: { organization: { select: { name: true, contactEmail: true } } } } },
  })

  let eventsRun = 0
  let sent = 0
  let failed = 0
  if (due.length === 0) return { eventsRun, sent, failed }

  const resend = new Resend(process.env.RESEND_API_KEY!)

  for (const settings of due) {
    const { event } = settings
    const remindAt = new Date(event.startDate.getTime() - settings.safeEnvReminderDaysBefore! * DAY_MS)
    if (now < remindAt || hasEventEnded(event, now)) continue

    // Claim it first so a second run (or a retry) cannot send these again
    const claimed = await prisma.eventSettings.updateMany({
      where: { id: settings.id, safeEnvReminderSentAt: null },
      data: { safeEnvReminderSentAt: now },
    })
    if (claimed.count !== 1) continue
    eventsRun++

    const replyTo = resolveReplyTo(settings, event.organization)
    for (const person of await findMissingCertificates(event.id)) {
      try {
        const { error } = await resend.emails.send({
          from: POROS_FROM,
          reply_to: replyTo,
          to: person.email,
          subject: `Reminder: your Safe Environment certificate - ${event.name}`,
          html: wrapEmail(
            `
              <h1>Safe Environment Certificate Needed</h1>
              <p>Hi ${escapeHtml(person.firstName)},</p>
              <p>We don't have a Safe Environment certificate on file for you for
              <strong>${escapeHtml(event.name)}</strong>. Please upload it before the event.</p>
              ${emailButton('Upload My Certificate', certUploadUrl(person.porosAccessCode), 'primary')}
              <p style="font-size:13px;color:#666;">This link is personal to you, so please don't forward it.</p>
            `,
            { organizationName: event.organization.name, supportEmail: replyTo }
          ),
        })
        if (error) throw error
        sent++
      } catch (e) {
        failed++
        console.error(`[Safe env reminders] Failed for event ${event.id}:`, e)
      }
      await new Promise((r) => setTimeout(r, SEND_GAP_MS))
    }
  }

  return { eventsRun, sent, failed }
}

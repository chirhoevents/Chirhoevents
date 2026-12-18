/**
 * Emails for the pizza fundraiser: order confirmation, payment received, and
 * organizer-triggered reminders. All sends are best-effort: a failed email
 * never fails the order or payment that triggered it.
 */

import { prisma } from '@/lib/prisma'
import { Resend } from '@/lib/resend'
import { logEmail, logEmailFailure } from '@/lib/email-logger'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { wrapEmail, emailButton, emailInfoBox } from '@/lib/email-templates'

const resend = new Resend(process.env.RESEND_API_KEY)

export type PizzaEmailKind = 'order_confirmation' | 'payment_received' | 'reminder_unpaid' | 'reminder_no_order'

const esc = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

const money = (n: number) => `$${n.toFixed(2)}`
const portalUrl = () => `${process.env.NEXT_PUBLIC_APP_URL || 'https://chirhoevents.com'}/dashboard/group-leader/pizza`

export interface Ctx {
  groupRegistrationId: string
  groupName: string
  leaderName: string
  leaderEmail: string
  organizationId: string
  organizationName: string
  eventId: string
  eventName: string
  timezone: string
  replyTo: string
  fundraiser: {
    id: string
    title: string
    pickupInfo: string | null
    orderDeadline: Date | null
    payLaterNote: string | null
    externalPayUrl: string | null
    externalPayNote: string | null
  }
  order: {
    id: string
    totalPizzas: number
    totalAmount: number
    paymentMethod: string | null
    paymentStatus: string
    items: { flavorName: string; quantity: number; unitPrice: number }[]
  } | null
}

export async function loadPizzaEmailContext(groupRegistrationId: string): Promise<Ctx | null> {
  const reg = await prisma.groupRegistration.findUnique({
    where: { id: groupRegistrationId },
    include: {
      event: {
        select: {
          id: true,
          name: true,
          timezone: true,
          settings: { select: { contactEmail: true } },
          organization: { select: { name: true, contactEmail: true } },
          pizzaFundraiser: true,
        },
      },
      pizzaOrder: { include: { items: true } },
    },
  })
  const fundraiser = reg?.event.pizzaFundraiser
  if (!reg || !fundraiser) return null
  return {
    groupRegistrationId: reg.id,
    groupName: reg.groupName,
    leaderName: reg.groupLeaderName,
    leaderEmail: reg.groupLeaderEmail,
    organizationId: reg.organizationId,
    organizationName: reg.event.organization.name,
    eventId: reg.event.id,
    eventName: reg.event.name,
    timezone: reg.event.timezone || 'America/New_York',
    replyTo: resolveReplyTo(reg.event.settings, reg.event.organization),
    fundraiser: {
      id: fundraiser.id,
      title: fundraiser.title,
      pickupInfo: fundraiser.pickupInfo,
      orderDeadline: fundraiser.orderDeadline,
      payLaterNote: fundraiser.payLaterNote,
      externalPayUrl: fundraiser.externalPayUrl,
      externalPayNote: fundraiser.externalPayNote,
    },
    order: reg.pizzaOrder
      ? {
          id: reg.pizzaOrder.id,
          totalPizzas: reg.pizzaOrder.totalPizzas,
          totalAmount: Number(reg.pizzaOrder.totalAmount),
          paymentMethod: reg.pizzaOrder.paymentMethod,
          paymentStatus: reg.pizzaOrder.paymentStatus,
          items: reg.pizzaOrder.items.map((i) => ({
            flavorName: i.flavorName,
            quantity: i.quantity,
            unitPrice: Number(i.unitPrice),
          })),
        }
      : null,
  }
}

function orderTable(order: NonNullable<Ctx['order']>): string {
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0;">${i.quantity} &times; ${esc(i.flavorName)}</td><td style="padding:6px 0;text-align:right;">${money(i.quantity * i.unitPrice)}</td></tr>`
    )
    .join('')
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F5F5;border-radius:8px;padding:12px 16px;margin:16px 0;">
      ${rows}
      <tr><td style="padding-top:10px;border-top:1px solid #D1D5DB;"><strong>${order.totalPizzas} pizza${order.totalPizzas === 1 ? '' : 's'}</strong></td>
      <td style="padding-top:10px;border-top:1px solid #D1D5DB;text-align:right;"><strong>${money(order.totalAmount)}</strong></td></tr>
    </table>`
}

function paymentHint(ctx: Ctx): string {
  const o = ctx.order
  if (!o || o.paymentStatus === 'paid') return ''
  if (o.paymentMethod === 'pay_later') {
    return emailInfoBox(`<strong>Pay later:</strong> ${esc(ctx.fundraiser.payLaterNote || 'Pay the organizer in person.')}`, 'info')
  }
  if (o.paymentMethod === 'external') {
    return emailInfoBox(
      `<strong>Pay on another site:</strong> ${esc(ctx.fundraiser.externalPayNote || '')} ${
        ctx.fundraiser.externalPayUrl ? `<a href="${esc(ctx.fundraiser.externalPayUrl)}">Open payment page</a>` : ''
      }`,
      'info'
    )
  }
  return emailInfoBox('You have not chosen how to pay yet. Open your portal to pay by card or pick another option.', 'warning')
}

export function buildPizzaEmail(kind: PizzaEmailKind, ctx: Ctx, customMessage?: string): { subject: string; html: string } {
  const greet = `<p>Hi ${esc(ctx.leaderName)},</p>`
  const deadline = ctx.fundraiser.orderDeadline
    ? `<p><strong>Order deadline:</strong> ${esc(
        ctx.fundraiser.orderDeadline.toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short', timeZone: ctx.timezone, timeZoneName: 'short' })
      )}</p>`
    : ''
  const pickup = ctx.fundraiser.pickupInfo
    ? `<p><strong>Pickup / delivery:</strong><br>${esc(ctx.fundraiser.pickupInfo).replace(/\n/g, '<br>')}</p>`
    : ''
  const custom = customMessage ? `<p>${esc(customMessage).replace(/\n/g, '<br>')}</p>` : ''
  const button = emailButton('Open pizza orders', portalUrl())
  const title = esc(ctx.fundraiser.title)

  let subject = ''
  let body = ''
  switch (kind) {
    case 'order_confirmation':
      subject = `Your ${ctx.fundraiser.title} order for ${ctx.groupName}`
      body = `<h1 style="color:#1E3A5F;margin-top:0;">Order saved</h1>${greet}
        <p>Here is your group's ${title} order for <strong>${esc(ctx.eventName)}</strong>:</p>
        ${ctx.order ? orderTable(ctx.order) : ''}${paymentHint(ctx)}${deadline}${pickup}
        <p>You can change your order from your portal until the deadline or until it is paid.</p>${button}`
      break
    case 'payment_received':
      subject = `Payment received: ${ctx.fundraiser.title}`
      body = `<h1 style="color:#1E3A5F;margin-top:0;">Payment received</h1>${greet}
        <p>Thank you! We received payment for your group's ${title} order.</p>
        ${ctx.order ? orderTable(ctx.order) : ''}${pickup}`
      break
    case 'reminder_unpaid':
      subject = `Reminder: payment due for your ${ctx.fundraiser.title} order`
      body = `<h1 style="color:#1E3A5F;margin-top:0;">Payment reminder</h1>${greet}
        <p>Your group's ${title} order still has a balance of <strong>${money(ctx.order?.totalAmount ?? 0)}</strong>.</p>
        ${custom}${ctx.order ? orderTable(ctx.order) : ''}${paymentHint(ctx)}${pickup}${button}`
      break
    case 'reminder_no_order':
      subject = `${ctx.fundraiser.title}: order pizza for ${ctx.groupName}`
      body = `<h1 style="color:#1E3A5F;margin-top:0;">${title}</h1>${greet}
        <p>Your group hasn't placed a pizza order yet for <strong>${esc(ctx.eventName)}</strong>.</p>
        ${custom}${deadline}${pickup}${button}`
      break
  }

  return {
    subject,
    html: wrapEmail(body, { organizationName: ctx.organizationName, supportEmail: ctx.replyTo }),
  }
}

/** Send one pizza email to a group's leader. Never throws. Returns true if sent. */
export async function sendPizzaEmail(
  kind: PizzaEmailKind,
  groupRegistrationId: string,
  options: { customMessage?: string } = {}
): Promise<boolean> {
  try {
    const ctx = await loadPizzaEmailContext(groupRegistrationId)
    if (!ctx || !ctx.leaderEmail) return false
    if (kind !== 'reminder_no_order' && !ctx.order) return false

    const { subject, html } = buildPizzaEmail(kind, ctx, options.customMessage)
    const { error } = await resend.emails.send({
      from: `${ctx.organizationName} via ChiRho Events <${process.env.RESEND_FROM_EMAIL || 'notifications@chirhoevents.com'}>`,
      reply_to: ctx.replyTo,
      to: ctx.leaderEmail,
      subject,
      html,
    })
    const log = {
      organizationId: ctx.organizationId,
      eventId: ctx.eventId,
      registrationId: ctx.groupRegistrationId,
      registrationType: 'group' as const,
      recipientEmail: ctx.leaderEmail,
      recipientName: ctx.leaderName,
      emailType: `pizza_${kind}`,
      subject,
      htmlContent: html,
    }
    if (error) {
      await logEmailFailure(log, error.message || 'Send failed')
      return false
    }
    await logEmail(log)
    return true
  } catch (err) {
    console.error('[Pizza email] failed:', err)
    return false
  }
}

/**
 * Tell the organizer that a group leader wants their (locked) order changed.
 * Goes to the event's contact address. Never throws. Returns true if sent.
 */
export async function sendPizzaChangeRequestEmail(
  groupRegistrationId: string,
  requestMessage: string
): Promise<boolean> {
  try {
    const ctx = await loadPizzaEmailContext(groupRegistrationId)
    if (!ctx || !ctx.order) return false

    const subject = `Pizza order change requested: ${ctx.groupName}`
    const html = wrapEmail(
      `<h1 style="color:#1E3A5F;margin-top:0;">Change requested</h1>
       <p><strong>${esc(ctx.groupName)}</strong> (${esc(ctx.leaderName)}, ${esc(ctx.leaderEmail)}) asked to change their ${esc(ctx.fundraiser.title)} order for <strong>${esc(ctx.eventName)}</strong>:</p>
       ${emailInfoBox(esc(requestMessage).replace(/\n/g, '<br>') || '(no message)', 'warning')}
       <p>Their current order:</p>
       ${orderTable(ctx.order)}
       <p>Open the pizza orders for this event and use the pencil on their row to change it. Saving the change clears the request.</p>`,
      { organizationName: ctx.organizationName, supportEmail: ctx.replyTo }
    )

    const { error } = await resend.emails.send({
      from: `ChiRho Events <${process.env.RESEND_FROM_EMAIL || 'notifications@chirhoevents.com'}>`,
      reply_to: ctx.leaderEmail,
      to: ctx.replyTo,
      subject,
      html,
    })
    const log = {
      organizationId: ctx.organizationId,
      eventId: ctx.eventId,
      registrationId: ctx.groupRegistrationId,
      registrationType: 'group' as const,
      recipientEmail: ctx.replyTo,
      emailType: 'pizza_change_request',
      subject,
      htmlContent: html,
    }
    if (error) {
      await logEmailFailure(log, error.message || 'Send failed')
      return false
    }
    await logEmail(log)
    return true
  } catch (err) {
    console.error('[Pizza email] change request failed:', err)
    return false
  }
}

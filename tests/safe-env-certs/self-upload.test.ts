/**
 * Staff and vendor contacts uploading their own Safe Environment certificate,
 * and the reminder for those who have none. Runs the real route handlers
 * against a real database. Storage and email are intercepted in-process, so
 * nothing leaves the machine.
 *
 * Run: DATABASE_URL=<test db> npx tsx tests/safe-env-certs/self-upload.test.ts
 */

import { randomUUID } from 'crypto'
import { S3Client } from '@aws-sdk/client-s3'
import { NextRequest } from 'next/server'

process.env.RESEND_API_KEY = 're_fake_test_key'
process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
process.env.R2_ACCOUNT_ID = 'test'
process.env.R2_ACCESS_KEY_ID = 'test'
process.env.R2_SECRET_ACCESS_KEY = 'test'
process.env.R2_PRIVATE_BUCKET_NAME = 'private-test'
delete process.env.CRON_SECRET

const stored: { Key: string; ContentType: string }[] = []
;(S3Client.prototype as any).send = async (command: any) => {
  stored.push(command.input)
  return {}
}
const mail: any[] = []
globalThis.fetch = (async (url: any, init: any) => {
  if (!String(url).includes('api.resend.com')) throw new Error(`Unexpected network call: ${url}`)
  mail.push(JSON.parse(init.body))
  return new Response(JSON.stringify({ id: randomUUID() }), { status: 200 })
}) as typeof fetch

const PDF = Buffer.from('%PDF-1.4 test certificate')
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
const code = (prefix: string) => `${prefix}-2027-${randomUUID().slice(0, 6).toUpperCase()}`

async function main() {
  const { check, section, finish, createOrg, futureDay } = await import('../lux/helpers')
  const { prisma } = await import('../../src/lib/prisma')
  const route = await import('../../src/app/api/poros/safe-env-cert/route')
  const cron = await import('../../src/app/api/cron/safe-env-reminders/route')

  const get = async (c: string) => {
    const res = await route.GET(new NextRequest(`http://localhost/api/poros/safe-env-cert?code=${encodeURIComponent(c)}`))
    return { status: res.status, body: await res.json() }
  }
  const post = async (c: string, bytes: Buffer | null, filename = 'cert.pdf') => {
    const form = new FormData()
    form.append('code', c)
    if (bytes) form.append('file', new File([new Uint8Array(bytes)], filename, { type: 'application/pdf' }))
    const res = await route.POST(new NextRequest('http://localhost/api/poros/safe-env-cert', { method: 'POST', body: form }))
    return { status: res.status, body: await res.json() }
  }

  const { org, user } = await createOrg(prisma)
  const makeEvent = (days: number) =>
    prisma.event.create({
      data: {
        organizationId: org.id,
        name: `Cert Test <${days}>`,
        slug: `cert-test-${randomUUID().slice(0, 8)}`,
        startDate: new Date(futureDay(days)),
        endDate: new Date(futureDay(days + 1)),
        timezone: 'America/New_York',
        createdBy: user.id,
        settings: { create: {} },
      },
    })
  const event = await makeEvent(10)
  const ended = await makeEvent(-10)
  const staff = (eventId: string, extra: Record<string, unknown> = {}) =>
    prisma.staffRegistration.create({
      data: {
        eventId,
        organizationId: org.id,
        firstName: 'Sam',
        lastName: 'Staff',
        email: `sam-${randomUUID()}@example.com`,
        phone: '5555550100',
        role: 'Setup',
        tshirtSize: 'M',
        pricePaid: 0,
        porosAccessCode: code('STF'),
        ...extra,
      },
    })
  const vendor = (status: 'approved' | 'pending') =>
    prisma.vendorRegistration.create({
      data: {
        eventId: event.id,
        organizationId: org.id,
        businessName: 'Test Books',
        contactFirstName: 'Val',
        contactLastName: 'Vendor',
        email: `val-${randomUUID()}@example.com`,
        phone: '5555550101',
        boothDescription: 'Books',
        selectedTier: 'basic',
        tierPrice: 0,
        status,
        vendorCode: code('VND'),
        accessCode: code('VNDACC'),
        porosAccessCode: code('VNDPOR'),
      },
    })

  const sam = await staff(event.id)
  const other = await staff(event.id)
  const unpaid = await staff(event.id, { paymentStatus: 'pending' })
  const late = await staff(ended.id)
  const val = await vendor('approved')
  const waiting = await vendor('pending')
  const staffRow = (id: string) => prisma.staffRegistration.findUniqueOrThrow({ where: { id } })
  const vendorRow = () => prisma.vendorRegistration.findUniqueOrThrow({ where: { id: val.id } })

  try {
    section('Staff: upload, then replace')
    let r = await get(sam.porosAccessCode!)
    check('lookup shows own name, no certificate', r.status === 200 && r.body.name === 'Sam Staff' && !r.body.hasCertificate, r)
    r = await post(sam.porosAccessCode!.toLowerCase(), PDF)
    check('upload succeeds (code is case-insensitive)', r.status === 200 && r.body.hasCertificate, r)
    const first = (await staffRow(sam.id)).safeEnvironmentCertUrl!
    check('saved privately under own record', first.startsWith(`r2-private://${org.id}/safe-env-certs/staff/${sam.id}/`), first)
    check('response never includes the file location', !JSON.stringify(r.body).includes('r2-private'))
    check('other staff and the vendor are untouched',
      !(await staffRow(other.id)).safeEnvironmentCertUrl && !(await vendorRow()).safeEnvironmentCertUrl)
    await prisma.staffRegistration.update({ where: { id: sam.id }, data: { safeEnvironmentCertUploadedById: user.id } })
    r = await post(sam.porosAccessCode!, PNG, 'photo.pdf')
    const second = await staffRow(sam.id)
    check('replace points at the new file', r.status === 200 && second.safeEnvironmentCertUrl !== first, r)
    check('type comes from the bytes, not the name', stored.at(-1)!.ContentType === 'image/png' && stored.at(-1)!.Key.endsWith('photo.png'))
    check('no longer marked as admin-uploaded', second.safeEnvironmentCertUploadedById === null)

    section('Vendor contact: upload, then replace')
    r = await get(val.porosAccessCode!)
    check('lookup shows own name', r.status === 200 && r.body.name === 'Val Vendor' && !r.body.hasCertificate, r)
    r = await post(val.porosAccessCode!, PDF)
    const v1 = (await vendorRow()).safeEnvironmentCertUrl
    check('upload saved under own record', r.status === 200 && !!v1?.includes(`/vendor/${val.id}/`), r)
    r = await post(val.porosAccessCode!, PDF, 'newer.pdf')
    check('replace succeeds', r.status === 200 && (await vendorRow()).safeEnvironmentCertUrl !== v1, r)

    section('Refused')
    const before = stored.length
    for (const [label, bad] of [
      ['unknown code', code('STF')],
      ['vendor portal code', val.accessCode],
      ['booth staff code', val.vendorCode],
      ['record id', sam.id],
      ['empty code', ''],
    ]) {
      check(`${label} → 404`, (await get(bad)).status === 404 && (await post(bad, PDF)).status === 404)
    }
    check('unapproved vendor → 400', (await post(waiting.porosAccessCode!, PDF)).status === 400)
    check('ended event → 410', (await post(late.porosAccessCode!, PDF)).status === 410)
    check('no file → 400', (await post(sam.porosAccessCode!, null)).status === 400)
    check('not a PDF or image → 400', (await post(sam.porosAccessCode!, Buffer.from('<html>'), 'x.pdf')).status === 400)
    check('over 4MB → 400',
      (await post(sam.porosAccessCode!, Buffer.concat([PDF, Buffer.alloc(4 * 1024 * 1024)]))).status === 400)
    check('nothing was stored', stored.length === before)

    section('Reminder')
    const run = async () => (await cron.GET(new NextRequest('http://localhost/api/cron/safe-env-reminders'))).json()
    const setDays = (days: number | null) =>
      prisma.eventSettings.updateMany({
        where: { eventId: { in: [event.id, ended.id] } },
        data: { safeEnvReminderDaysBefore: days, safeEnvReminderSentAt: null },
      })
    // other (staff) and missingVendor are the only two without a certificate
    const missingVendor = await vendor('approved')
    mail.length = 0
    let result = await run()
    check('off by default: nothing sent', result.sent === 0 && mail.length === 0, result)
    await setDays(3)
    await run()
    check('not due yet: nothing sent', mail.length === 0)
    await setDays(14)
    result = await run()
    const to = mail.map((m) => m.to).sort()
    check('sent only to those with no certificate',
      JSON.stringify(to) === JSON.stringify([other.email, missingVendor.email].sort()), { to, unpaid: unpaid.email })
    const toOther = mail.find((m) => m.to === other.email)
    check('each email carries only that person’s link',
      toOther.html.includes(`/poros/${other.porosAccessCode}/certificate`) && !toOther.html.includes(missingVendor.porosAccessCode!))
    check('event name is escaped', toOther.html.includes('Cert Test &lt;10&gt;'))
    await run()
    check('second run sends nothing', mail.length === 2)
  } finally {
    await prisma.staffRegistration.deleteMany({ where: { organizationId: org.id } })
    await prisma.vendorRegistration.deleteMany({ where: { organizationId: org.id } })
    await prisma.event.deleteMany({ where: { organizationId: org.id } })
    await prisma.user.deleteMany({ where: { organizationId: org.id } })
    await prisma.organization.delete({ where: { id: org.id } })
  }
  finish()
}

main()

/**
 * Safe Environment certificate review for chaperones, staff and vendors,
 * driving the real route handlers against a real database. Login, email and
 * R2 are stubbed. Creates its own throwaway org and removes it afterwards.
 *
 * Run: DATABASE_URL=<test db> npx tsx tests/safe-env/certificate-review-db.test.ts
 */

import * as path from 'path'
import { randomUUID } from 'crypto'
import { S3Client } from '@aws-sdk/client-s3'
import { check, section, finish, createOrg, deleteOrg, jsonRequest } from '../lux/helpers'

process.env.R2_ACCOUNT_ID = 'acct'
process.env.R2_ACCESS_KEY_ID = 'key'
process.env.R2_SECRET_ACCESS_KEY = 'secret'
process.env.R2_BUCKET_NAME = 'public-bucket'
process.env.R2_PRIVATE_BUCKET_NAME = 'private-bucket'
process.env.R2_PUBLIC_URL = 'https://files.example.com'
S3Client.prototype.send = (async () => ({})) as any

// Who is "logged in" for the stubbed auth helpers
const session: { user: any; orgId: string; event: any } = { user: null, orgId: '', event: null }

function stub(specifier: string, exports: Record<string, unknown>) {
  const file = require.resolve(specifier)
  require.cache[file] = { id: file, filename: file, loaded: true, exports } as any
}
const SRC = path.resolve(__dirname, '../../src')
const allow = async () => ({ error: null, user: session.user, event: session.event, effectiveOrgId: session.orgId })
stub(`${SRC}/lib/api-auth`, {
  verifyEventAccess: allow,
  verifyFormsViewAccess: allow,
  verifyFormsEditAccess: allow,
  verifyReportAccess: allow,
})
stub(`${SRC}/lib/auth-utils`, { canAccessOrganization: (_u: unknown, orgId: string) => orgId === session.orgId })
stub(`${SRC}/lib/jwt-auth-helper`, { getClerkUserIdFromRequest: async () => null })
stub(`${SRC}/lib/resend`, { Resend: class { emails = { send: async () => ({}) } } })

const route = (rel: string) => require(`${SRC}/app/api/${rel}/route`)
const EVENT = 'admin/events/[eventId]'
const DATA_URL = `data:application/pdf;base64,${Buffer.from('%PDF-1.4 test').toString('base64')}`

const get = (url = 'http://localhost/x') => {
  const { NextRequest } = require('next/server')
  return new NextRequest(url)
}
const ctx = (params: Record<string, string>) => ({ params: Promise.resolve(params) })

function fileRequest(fields: Record<string, string> = {}) {
  const { NextRequest } = require('next/server')
  const form = new FormData()
  form.set('file', new File(['%PDF-1.4 test'], 'cert.pdf', { type: 'application/pdf' }))
  for (const [k, v] of Object.entries(fields)) form.set(k, v)
  return new NextRequest('http://localhost/upload', { method: 'POST', body: form })
}

function liabilityBody(accessCode: string, first: string, extra: Record<string, unknown> = {}) {
  return {
    access_code: accessCode,
    first_name: first,
    last_name: 'Tester',
    date_of_birth: '1990-01-01',
    age: 36,
    gender: 'female',
    email: `${first.toLowerCase()}@example.com`,
    phone: '5555550100',
    participant_type: 'chaperone',
    t_shirt_size: 'M',
    emergency_contact_1_name: 'E',
    emergency_contact_1_phone: '5555550101',
    emergency_contact_1_relation: 'friend',
    insurance_provider: 'I',
    insurance_policy_number: '1',
    signature_full_name: `${first} Tester`,
    signature_initials: 'T',
    signature_date: '2026-01-01',
    certify_accurate: true,
    safe_env_cert_file: DATA_URL,
    safe_env_cert_filename: 'cert.pdf',
    safe_env_cert_program: 'VIRTUS',
    safe_env_cert_completion_date: '2025-01-01',
    safe_env_cert_expiration_date: '2099-01-01',
    ...extra,
  }
}

async function main() {
  const { prisma } = require(`${SRC}/lib/prisma`)
  const { org, user } = await createOrg(prisma)
  session.user = user
  session.orgId = org.id
  try {
    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Cert Test Event',
        slug: `cert-test-${randomUUID().slice(0, 8)}`,
        startDate: new Date(Date.now() + 10 * 86400000),
        endDate: new Date(Date.now() + 11 * 86400000),
        timezone: 'America/New_York',
        createdBy: user.id,
      },
    })
    session.event = event
    const eventId = event.id

    const group = await prisma.groupRegistration.create({
      data: {
        eventId, organizationId: org.id, groupName: 'St. Test Youth', groupLeaderName: 'Lee',
        groupLeaderEmail: 'lee@example.com', groupLeaderPhone: '5555550100',
        accessCode: `GR-${randomUUID().slice(0, 8)}`, totalParticipants: 10,
      },
    })
    const staff = (first: string) =>
      prisma.staffRegistration.create({
        data: {
          eventId, organizationId: org.id, firstName: first, lastName: 'Tester', email: `${first}@example.com`,
          phone: '1', role: 'Volunteer', tshirtSize: 'M', pricePaid: 0,
          porosAccessCode: `STF-${randomUUID().slice(0, 8).toUpperCase()}`,
        },
      })
    const selfStaff = await staff('Sam')
    const emailedStaff = await staff('Erin')
    await staff('Missing')
    const vendor = await prisma.vendorRegistration.create({
      data: {
        eventId, organizationId: org.id, businessName: 'Candle Co', contactFirstName: 'Val',
        contactLastName: 'Vendor', email: 'val@example.com', phone: '1', boothDescription: 'd',
        selectedTier: 't', tierPrice: 0, status: 'approved',
        vendorCode: `V-${randomUUID().slice(0, 8)}`, accessCode: `VA-${randomUUID().slice(0, 8)}`,
        porosAccessCode: `VNDPOR-${randomUUID().slice(0, 8)}`,
      },
    })

    section('Uploads create a certificate waiting for review')
    const submit = route('liability/youth-o18-chaperone/submit').POST
    for (const [code, first] of [[group.accessCode, 'Chris'], [selfStaff.porosAccessCode!, 'Sam'], [vendor.porosAccessCode!, 'Val']]) {
      const res = await submit(jsonRequest('http://localhost/submit', liabilityBody(code, first)))
      check(`${first}'s liability form submits`, res.status === 200, await res.clone().text())
    }
    let res = await route(`${EVENT}/staff/[staffId]/safe-env-cert`).POST(fileRequest(), ctx({ eventId, staffId: emailedStaff.id }))
    check('admin upload for a staff member', res.status === 200)

    const listRoute = route(`${EVENT}/poros-liability/certificates`).GET
    const list = async (query = '') => (await listRoute(get(`http://localhost/x${query}`), ctx({ eventId }))).json()
    let certs = await list()
    const by = (name: string) => certs.find((c: any) => c.certificateHolderName === `${name} Tester` || c.certificateHolderName.startsWith(name))
    check('review list has chaperone, both staff and vendor contact', certs.length === 4, certs.map((c: any) => c.certificateHolderName))
    check('holder types', by('Chris')?.holderType === 'participant' && by('Sam')?.holderType === 'staff' && by('Val')?.holderType === 'vendor')
    check('self-upload keeps program and expiry', by('Sam')?.programName === 'VIRTUS' && by('Sam')?.expirationDate?.startsWith('2099-01-01'))
    check('vendor group label', by('Val')?.groupName === 'Vendor - Candle Co')

    const members = async () => (await route(`${EVENT}/poros-liability/staff`).GET(get(), ctx({ eventId }))).json()
    let staffList = await members()
    const val = staffList.members.find((m: any) => m.id === vendor.id)
    check('vendor contact is in the liability review list with their certificate', val?.formStatus === 'pending' && val.certificates.length === 1)
    check('vendor contact is counted', staffList.stats.totalCount === 4 && staffList.stats.submittedCount === 2)

    section('Verify and reject')
    const verify = route(`${EVENT}/poros-liability/certificates/[certificateId]/verify`).POST
    const reject = route(`${EVENT}/poros-liability/certificates/[certificateId]/reject`).POST
    const act = (handler: any, certificateId: string, body: unknown) =>
      handler(jsonRequest('http://localhost/a', body), ctx({ eventId, certificateId }))

    res = await act(verify, by('Chris').id, { notes: null })
    check('chaperone verify still works', res.status === 200)
    res = await act(verify, by('Sam').id, { notes: null })
    check('staff verify', res.status === 200)
    res = await act(verify, by('Erin').id, { expirationDate: 'soon' })
    check('a malformed expiration date is refused', res.status === 400)
    res = await act(verify, by('Erin').id, { expirationDate: '2020-01-01' })
    check('reviewer can record an expiration while verifying', res.status === 200)
    res = await act(reject, by('Val').id, { reason: 'blurry' })
    check('vendor reject', res.status === 200)

    certs = await list()
    check('statuses', by('Chris').verificationStatus === 'verified' && by('Sam').verificationStatus === 'verified' && by('Val').verificationStatus === 'rejected')
    check('a past expiration reads as expired', by('Erin').verificationStatus === 'expired')
    check('expired filter', (await list('?status=expired')).length === 1)

    section('Report, counts and exports')
    const report = await (await route(`${EVENT}/reports/certificates`).GET(get(), ctx({ eventId }))).json()
    check('required covers chaperone, 3 staff, vendor', report.required === 5, report)
    check('uploaded, verified, missing', report.uploaded === 4 && report.verified === 2 && report.missing === 1, report)
    check('expired and rejected are listed', report.needsNewList.map((p: any) => p.reason).sort().join() === 'Expired,Rejected')
    const { generateCertificatesCSV } = require(`${SRC}/lib/reports/generate-csv`)
    const { generateCertificatesReportPDF } = require(`${SRC}/lib/reports/report-export-pdfs`)
    check('report CSV names the missing staff member', generateCertificatesCSV(report).includes('Missing Tester'))
    check('report PDF renders', (await generateCertificatesReportPDF(report, 'Cert Test Event')).length > 500)

    const stats = await (await route(`${EVENT}/poros-liability/stats`).GET(get(), ctx({ eventId }))).json()
    check('dashboard counts include staff and vendors', stats.totalCertificates === 4 && stats.verifiedCertificates === 3 && stats.pendingCertificates === 0, stats)

    const csv = await (await route(`${EVENT}/poros-liability/export`).GET(get('http://localhost/x?type=certificates'), ctx({ eventId }))).text()
    check('certificate export has every holder', ['Chris Tester', 'Sam Tester', 'Erin Tester', 'Val Vendor'].every((n) => csv.includes(n)), csv)

    res = await route('secure-files/[kind]/[id]').GET(get(), ctx({ kind: 'safe-env-cert', id: by('Val').id }))
    check('an admin can open a vendor certificate', res.status === 302, res.status)

    section('Later uploads go to review')
    const laterForm = new FormData()
    laterForm.set('code', emailedStaff.porosAccessCode!)
    laterForm.set('file', new File(['%PDF-1.4 test'], 'later.pdf', { type: 'application/pdf' }))
    const { NextRequest } = require('next/server')
    res = await route('poros/safe-env-cert').POST(new NextRequest('http://localhost/c', { method: 'POST', body: laterForm }))
    check('upload-later page accepts a staff file', res.status === 200, await res.clone().text())
    check('and queues it for review', (await prisma.safeEnvironmentCertificate.count({ where: { staffRegistrationId: emailedStaff.id, status: 'pending' } })) === 1)

    const clergyStaff = await staff('Cleo')
    res = await route('liability/clergy/submit').POST(
      jsonRequest('http://localhost/c', liabilityBody(clergyStaff.porosAccessCode!, 'Cleo', { clergy_title: 'deacon', diocese_of_incardination: 'D' }))
    )
    check('staff clergy form submits', res.status === 200, await res.clone().text())
    check('and queues its certificate for review', (await prisma.safeEnvironmentCertificate.count({ where: { staffRegistrationId: clergyStaff.id, status: 'pending', programName: 'VIRTUS' } })) === 1)
    await prisma.staffRegistration.delete({ where: { id: clergyStaff.id } })
    await prisma.safeEnvironmentCertificate.deleteMany({ where: { staffRegistrationId: emailedStaff.id, originalFilename: 'later.pdf' } })

    section('Re-uploading and removing')
    await route(`${EVENT}/vendors/[vendorId]/safe-env-cert`).POST(fileRequest(), ctx({ eventId, vendorId: vendor.id }))
    const again = await (await route(`${EVENT}/reports/certificates`).GET(get(), ctx({ eventId }))).json()
    check('a re-upload replaces "rejected" with "pending" without counting twice', again.uploaded === 4 && again.pending.length === 1 && again.needsNewList.length === 1, again)
    await prisma.vendorRegistration.delete({ where: { id: vendor.id } })
    check('deleting a vendor removes their certificates', (await prisma.safeEnvironmentCertificate.count({ where: { vendorRegistrationId: vendor.id } })) === 0)
  } finally {
    await prisma.safeEnvironmentCertificate.deleteMany({ where: { organizationId: org.id } })
    await prisma.liabilityForm.deleteMany({ where: { organizationId: org.id } })
    await prisma.participant.deleteMany({ where: { organizationId: org.id } })
    await prisma.groupRegistration.deleteMany({ where: { organizationId: org.id } })
    await deleteOrg(prisma, org.id)
    await prisma.$disconnect()
  }
  finish()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})

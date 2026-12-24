import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyReportAccess } from '@/lib/api-auth'
import { format } from 'date-fns'
import {
  effectiveCertificateStatus,
  holderCertificateStatus,
} from '@/lib/safe-env-certificates'

interface CertificateData {
  id: string
  status: string
  programName: string | null
  expirationDate: Date | null
  uploadedAt: Date | null
  participantId: string | null
  staffRegistrationId: string | null
  vendorRegistrationId: string | null
}

/** Someone who has to have a certificate on file. */
interface Holder {
  key: string
  name: string
  group: string
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params

    // Verify report access (requires reports.view permission)
    const { error } = await verifyReportAccess(
      request,
      eventId,
      '[Certificates Report]'
    )
    if (error) return error

    const isPreview = request.nextUrl.searchParams.get('preview') === 'true'

    // Required: every chaperone, every staff registration, and the contact
    // person of each approved vendor who was asked for a liability form
    const [chaperones, staff, vendors, certificates] = await Promise.all([
      prisma.participant.findMany({
        where: { participantType: 'chaperone', groupRegistration: { eventId } },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          groupRegistration: { select: { groupName: true, parishName: true } },
        },
      }),
      prisma.staffRegistration.findMany({
        where: { eventId },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          isVendorStaff: true,
          vendorRegistration: { select: { businessName: true } },
        },
      }),
      prisma.vendorRegistration.findMany({
        where: {
          eventId,
          OR: [
            { status: 'approved', porosAccessCode: { not: null } },
            { safeEnvironmentCertificates: { some: {} } },
          ],
        },
        select: { id: true, contactFirstName: true, contactLastName: true, businessName: true },
      }),
      prisma.safeEnvironmentCertificate.findMany({
        where: {
          OR: [
            { participant: { participantType: 'chaperone', groupRegistration: { eventId } } },
            { staffRegistration: { eventId } },
            { vendorRegistration: { eventId } },
          ],
        },
        orderBy: { uploadedAt: 'desc' },
      }),
    ])

    type ChaperoneRow = typeof chaperones[number]
    type StaffRow = typeof staff[number]
    type VendorRow = typeof vendors[number]

    const holders: Holder[] = [
      ...chaperones.map((c: ChaperoneRow) => ({
        key: c.id,
        name: `${c.firstName} ${c.lastName}`,
        group: c.groupRegistration?.groupName || c.groupRegistration?.parishName || 'Unknown',
      })),
      ...staff.map((s: StaffRow) => ({
        key: s.id,
        name: `${s.firstName} ${s.lastName}`,
        group: s.isVendorStaff
          ? `Vendor Staff${s.vendorRegistration ? ` - ${s.vendorRegistration.businessName}` : ''}`
          : 'Staff',
      })),
      ...vendors.map((v: VendorRow) => ({
        key: v.id,
        name: `${v.contactFirstName} ${v.contactLastName}`,
        group: `Vendor - ${v.businessName}`,
      })),
    ]

    // Newest first, so certsByHolder.get(key)[0] is the latest upload
    const certsByHolder = new Map<string, CertificateData[]>()
    for (const cert of certificates as CertificateData[]) {
      const key = cert.participantId || cert.staffRegistrationId || cert.vendorRegistrationId
      if (!key) continue
      certsByHolder.set(key, [...(certsByHolder.get(key) || []), cert])
    }

    // Counts are per person, so a re-upload doesn't count twice
    const now = new Date()
    const withStatus = holders.map((holder) => {
      const certs = certsByHolder.get(holder.key) || []
      return { ...holder, certs, status: holderCertificateStatus(certs, now) }
    })

    const required = withStatus.length
    const uploaded = withStatus.filter((h) => h.certs.length > 0).length
    const verified = withStatus.filter((h) => h.status === 'verified').length
    const missing = required - uploaded
    const uploadRate = required > 0 ? Math.round((uploaded / required) * 100) : 0
    const verifyRate = required > 0 ? Math.round((verified / required) * 100) : 0

    if (isPreview) {
      return NextResponse.json({ required, uploaded, verified, uploadRate, verifyRate })
    }

    // Programs
    const programs: Record<string, number> = {}
    for (const h of withStatus) {
      if (h.certs.length === 0) continue
      const program = h.certs[0].programName || 'Unknown'
      programs[program] = (programs[program] || 0) + 1
    }

    // Pending verification
    const pending = withStatus
      .filter((h) => h.status === 'pending')
      .map((h) => {
        const cert = h.certs.find((c) => effectiveCertificateStatus(c, now) === 'pending')
        return {
          name: h.name,
          group: h.group,
          uploadedDate: cert?.uploadedAt ? format(new Date(cert.uploadedAt), 'M/d') : 'Unknown',
        }
      })

    // Uploaded something, but nothing on file is still good
    const needsNewList = withStatus
      .filter((h) => h.status === 'expired' || h.status === 'rejected')
      .map((h) => ({
        name: h.name,
        group: h.group,
        reason: h.status === 'expired' ? 'Expired' : 'Rejected',
      }))

    const missingList = withStatus
      .filter((h) => h.certs.length === 0)
      .map((h) => ({ name: h.name, group: h.group }))

    return NextResponse.json({
      required,
      uploaded,
      verified,
      missing,
      uploadRate,
      verifyRate,
      programs,
      pending,
      needsNewList,
      missingList,
    })
  } catch (error) {
    console.error('Error:', error)
    return NextResponse.json({ error: 'Failed' }, { status: 500 })
  }
}

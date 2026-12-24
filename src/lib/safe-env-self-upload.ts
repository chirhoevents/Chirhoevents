/**
 * Staff and vendor contacts uploading their own Safe Environment certificate,
 * before or after their liability form. Chaperones do this through their group
 * leader; staff and vendors have no login, so their personal liability form
 * code is the key. A code only ever resolves to the one record it was issued to.
 */

import { prisma } from '@/lib/prisma'
import { hasEventEnded } from '@/lib/event-ended'

export const MAX_CERT_BYTES = 4 * 1024 * 1024 // Vercel rejects bodies over ~4.5MB

export const CERT_EVENT_ENDED_MESSAGE =
  'This event has ended, so certificates can no longer be uploaded online. Please contact the event organizer.'

export interface CertOwner {
  type: 'staff' | 'vendor'
  id: string
  organizationId: string
  liabilityFormId: string | null
  name: string
  eventName: string
  hasCertificate: boolean
  uploadedAt: Date | null
}

export type CertLookup = { ok: true; owner: CertOwner } | { ok: false; status: number; error: string }

const EVENT_FIELDS = { name: true, endDate: true, timezone: true, status: true, archivedAt: true } as const

const NOT_FOUND: CertLookup = {
  ok: false,
  status: 404,
  error: 'We could not find that code. Use your personal liability form code, which starts with STF- or VNDPOR-.',
}

export async function findCertOwner(rawCode: string): Promise<CertLookup> {
  const code = rawCode.trim().toUpperCase()

  if (code.startsWith('STF-')) {
    const staff = await prisma.staffRegistration.findUnique({
      where: { porosAccessCode: code },
      include: { event: { select: EVENT_FIELDS } },
    })
    if (!staff) return NOT_FOUND
    if (hasEventEnded(staff.event)) return { ok: false, status: 410, error: CERT_EVENT_ENDED_MESSAGE }
    return {
      ok: true,
      owner: {
        type: 'staff',
        id: staff.id,
        organizationId: staff.organizationId,
        liabilityFormId: staff.liabilityFormId,
        name: `${staff.firstName} ${staff.lastName}`,
        eventName: staff.event.name,
        hasCertificate: !!staff.safeEnvironmentCertUrl,
        uploadedAt: staff.safeEnvironmentCertUploadedAt,
      },
    }
  }

  if (code.startsWith('VNDPOR-')) {
    const vendor = await prisma.vendorRegistration.findUnique({
      where: { porosAccessCode: code },
      include: { event: { select: EVENT_FIELDS } },
    })
    if (!vendor) return NOT_FOUND
    if (vendor.status !== 'approved') {
      return { ok: false, status: 400, error: 'This vendor registration is not approved.' }
    }
    if (hasEventEnded(vendor.event)) return { ok: false, status: 410, error: CERT_EVENT_ENDED_MESSAGE }
    return {
      ok: true,
      owner: {
        type: 'vendor',
        id: vendor.id,
        organizationId: vendor.organizationId,
        liabilityFormId: vendor.liabilityFormId,
        name: `${vendor.contactFirstName} ${vendor.contactLastName}`,
        eventName: vendor.event.name,
        hasCertificate: !!vendor.safeEnvironmentCertUrl,
        uploadedAt: vendor.safeEnvironmentCertUploadedAt,
      },
    }
  }

  return NOT_FOUND
}

/** The file type by its first bytes; the browser's claim is not trusted. */
export function sniffCertExtension(buf: Buffer): 'pdf' | 'jpg' | 'png' | 'gif' | 'webp' | null {
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf'
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (/^GIF8[79]a$/.test(buf.subarray(0, 6).toString('latin1'))) return 'gif'
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP') return 'webp'
  return null
}

/** Stores the latest file on the record and queues it for review. */
export async function saveCertificateUrl(
  owner: CertOwner,
  url: string,
  file: { name: string; size: number }
): Promise<Date> {
  const uploadedAt = new Date()
  const data = {
    safeEnvironmentCertUrl: url,
    safeEnvironmentCertUploadedAt: uploadedAt,
    safeEnvironmentCertUploadedById: null, // uploaded by the person, not an admin
  }
  await prisma.$transaction([
    owner.type === 'staff'
      ? prisma.staffRegistration.update({ where: { id: owner.id }, data })
      : prisma.vendorRegistration.update({ where: { id: owner.id }, data }),
    prisma.safeEnvironmentCertificate.create({
      data: {
        ...(owner.type === 'staff' ? { staffRegistrationId: owner.id } : { vendorRegistrationId: owner.id }),
        liabilityFormId: owner.liabilityFormId,
        organizationId: owner.organizationId,
        fileUrl: url,
        originalFilename: file.name.slice(0, 255),
        fileSizeBytes: BigInt(file.size),
        uploadedAt,
        status: 'pending',
      },
    }),
  ])
  return uploadedAt
}

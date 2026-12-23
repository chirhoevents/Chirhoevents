/**
 * Safe Environment certificates have one of three holders: a group participant
 * (chaperone), a staff registration, or a vendor registration (the vendor's
 * contact person). These helpers keep every list, report and count treating
 * them the same way.
 */

/** Certificates belonging to an event, whoever holds them. */
export function eventCertificateWhere(eventId: string) {
  return {
    OR: [
      { participant: { groupRegistration: { eventId } } },
      { staffRegistration: { eventId } },
      { vendorRegistration: { eventId } },
    ],
  }
}

/** Include clause with what certificateHolder() needs. */
export const certificateHolderInclude = {
  participant: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      groupRegistration: { select: { groupName: true, parishName: true } },
    },
  },
  staffRegistration: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      role: true,
      isVendorStaff: true,
      vendorRegistration: { select: { businessName: true } },
    },
  },
  vendorRegistration: {
    select: { id: true, contactFirstName: true, contactLastName: true, businessName: true },
  },
} as const

export type HolderType = 'participant' | 'staff' | 'vendor'

interface CertificateWithHolder {
  participant?: {
    firstName: string | null
    lastName: string | null
    groupRegistration?: { groupName: string | null; parishName: string | null } | null
  } | null
  staffRegistration?: {
    firstName: string
    lastName: string
    isVendorStaff: boolean
    vendorRegistration?: { businessName: string } | null
  } | null
  vendorRegistration?: {
    contactFirstName: string
    contactLastName: string
    businessName: string
  } | null
}

export function certificateHolder(cert: CertificateWithHolder): {
  type: HolderType
  name: string
  group: string
  parish: string | null
} {
  if (cert.staffRegistration) {
    const s = cert.staffRegistration
    const business = s.vendorRegistration?.businessName
    return {
      type: 'staff',
      name: `${s.firstName} ${s.lastName}`,
      group: s.isVendorStaff ? `Vendor Staff${business ? ` - ${business}` : ''}` : 'Staff',
      parish: null,
    }
  }
  if (cert.vendorRegistration) {
    const v = cert.vendorRegistration
    return {
      type: 'vendor',
      name: `${v.contactFirstName} ${v.contactLastName}`,
      group: `Vendor - ${v.businessName}`,
      parish: null,
    }
  }
  const p = cert.participant
  return {
    type: 'participant',
    name: p ? `${p.firstName} ${p.lastName}` : 'Unknown',
    group: p?.groupRegistration?.groupName || 'Unknown Group',
    parish: p?.groupRegistration?.parishName || null,
  }
}

/** True once the expiration date (a date-only value, UTC midnight) has passed. */
export function isCertificateExpired(expirationDate: Date | null, now: Date = new Date()): boolean {
  if (!expirationDate) return false
  return expirationDate.toISOString().slice(0, 10) < now.toISOString().slice(0, 10)
}

/** The stored status, except that a certificate past its date reads as expired. */
export function effectiveCertificateStatus(
  cert: { status: string; expirationDate: Date | null },
  now: Date = new Date()
): string {
  if (cert.status === 'rejected') return 'rejected'
  return isCertificateExpired(cert.expirationDate, now) ? 'expired' : cert.status
}

/**
 * One status per person when they have uploaded several times: any current
 * verified certificate wins, then one waiting for review.
 */
export function holderCertificateStatus(
  certs: Array<{ status: string; expirationDate: Date | null }>,
  now: Date = new Date()
): 'verified' | 'pending' | 'expired' | 'rejected' | 'missing' {
  const statuses = certs.map((c) => effectiveCertificateStatus(c, now))
  for (const status of ['verified', 'pending', 'expired', 'rejected'] as const) {
    if (statuses.includes(status)) return status
  }
  return 'missing'
}

/** Parses a YYYY-MM-DD input. Returns null for empty or unusable values. */
export function parseCertificateDate(value: unknown): Date | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

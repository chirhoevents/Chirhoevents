import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyFormsViewAccess } from '@/lib/api-auth'
import { liabilityFormNeedsApproval } from '@/lib/liability-form-approval'
import { eventCertificateWhere } from '@/lib/safe-env-certificates'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params

    // Verify user has forms.view permission and event access
    const { error, effectiveOrgId } = await verifyFormsViewAccess(
      request,
      eventId,
      '[Poros Liability Stats]'
    )
    if (error) return error

    // Get liability forms stats - from completed liability forms
    const totalForms = await prisma.liabilityForm.count({
      where: {
        eventId,
        completed: true,
      },
    })

    const approvedForms = await prisma.liabilityForm.count({
      where: {
        eventId,
        completed: true,
        formStatus: 'approved',
      },
    })

    // Youth-under-18 forms sit at formStatus 'pending' forever since they never
    // go through admin approval — exclude them so this only reflects forms
    // actually waiting on an admin (chaperones, clergy, religious, adult youth).
    const pendingFormsRaw = await prisma.liabilityForm.findMany({
      where: {
        eventId,
        completed: true,
        formStatus: 'pending',
      },
      select: { participantType: true, participantAge: true },
    })
    const pendingForms = pendingFormsRaw.filter((f) =>
      liabilityFormNeedsApproval(f.participantType, f.participantAge)
    ).length

    const deniedForms = await prisma.liabilityForm.count({
      where: {
        eventId,
        completed: true,
        formStatus: 'denied',
      },
    })

    // Youth-under-18 forms where step 1 is done but the parent hasn't finished
    // step 2 yet — spans both group participants and individual registrations.
    const pendingParentForms = await prisma.liabilityForm.count({
      where: {
        eventId,
        completed: false,
        formType: 'youth_u18',
        parentToken: { not: null },
      },
    })

    // Safe environment certificate stats - chaperones, staff and vendors
    const certWhere = {
      organizationId: effectiveOrgId!,
      ...eventCertificateWhere(eventId),
    }
    const totalCerts = await prisma.safeEnvironmentCertificate.count({ where: certWhere })
    const verifiedCerts = await prisma.safeEnvironmentCertificate.count({
      where: { ...certWhere, status: 'verified' },
    })
    const pendingCerts = await prisma.safeEnvironmentCertificate.count({
      where: { ...certWhere, status: 'pending' },
    })

    // ── Letter of Good Standing stats ─────────────────────────────────────────
    const logsAll = await prisma.letterOfGoodStanding.findMany({
      where: { eventId },
      select: { status: true },
    })
    const letterOfGoodStandingStats = {
      total: logsAll.length,
      pending: logsAll.filter((l) => l.status === 'pending').length,
      submittedExternally: logsAll.filter((l) => l.status === 'submitted_externally').length,
      uploaded: logsAll.filter((l) => l.status === 'uploaded').length,
      verified: logsAll.filter((l) => l.status === 'verified').length,
      rejected: logsAll.filter((l) => l.status === 'rejected').length,
    }

    // ── Breakdown by participant type ─────────────────────────────────────────
    // Counts completed forms grouped by participantType, including approval status.
    const formsByType = await prisma.liabilityForm.findMany({
      where: { eventId, completed: true },
      select: { participantType: true, formStatus: true },
    })

    type TypeBucket = { total: number; completed: number; pending: number; approved: number }
    const typeMap: Record<string, TypeBucket> = {}
    for (const f of formsByType) {
      const key = f.participantType ?? 'unknown'
      if (!typeMap[key]) typeMap[key] = { total: 0, completed: 0, pending: 0, approved: 0 }
      typeMap[key].total++
      typeMap[key].completed++
      if (f.formStatus === 'pending') typeMap[key].pending++
      if (f.formStatus === 'approved') typeMap[key].approved++
    }
    const breakdownByParticipantType = Object.entries(typeMap).map(([participantType, counts]) => ({
      participantType,
      ...counts,
    }))

    return NextResponse.json({
      totalForms,
      approvedForms,
      pendingForms,
      deniedForms,
      pendingParentForms,
      totalCertificates: totalCerts,
      verifiedCertificates: verifiedCerts,
      pendingCertificates: pendingCerts,
      letterOfGoodStandingStats,
      breakdownByParticipantType,
    })
  } catch (error) {
    console.error('Stats fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch stats' },
      { status: 500 }
    )
  }
}

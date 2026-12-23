import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyFormsViewAccess } from '@/lib/api-auth'
import { secureFileLink } from '@/lib/r2/private-files'
import {
  certificateHolder,
  certificateHolderInclude,
  effectiveCertificateStatus,
  eventCertificateWhere,
} from '@/lib/safe-env-certificates'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status') || 'all'
    const certificateType = searchParams.get('type') || 'all'

    // Verify user has forms.view permission and event access
    const { error, effectiveOrgId } = await verifyFormsViewAccess(
      request,
      eventId,
      '[Poros Liability Certificates]'
    )
    if (error) return error

    // Every certificate for this event: chaperones, staff and vendors
    const whereClause: any = {
      organizationId: effectiveOrgId,
      ...eventCertificateWhere(eventId),
    }

    if (certificateType !== 'all') {
      whereClause.programName = {
        contains: certificateType === 'virtus_training' ? 'virtus' : certificateType,
        mode: 'insensitive',
      }
    }

    // Get certificates
    const certificates = await prisma.safeEnvironmentCertificate.findMany({
      where: whereClause,
      include: {
        verifiedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
        uploadedBy: {
          select: {
            firstName: true,
            lastName: true,
          },
        },
        ...certificateHolderInclude,
      },
      orderBy: [{ status: 'asc' }, { uploadedAt: 'desc' }],
    })

    // Format response
    type CertificateResult = typeof certificates[number]
    const formattedCertificates = certificates.map((cert: CertificateResult) => {
      const holder = certificateHolder(cert)
      return {
        id: cert.id,
        holderType: holder.type,
        certificateHolderName: holder.name,
        participantName: holder.name,
        groupName: holder.group,
        parishName: holder.parish,
        certificateType: cert.programName?.toLowerCase().includes('virtus')
          ? 'virtus_training'
          : cert.programName?.toLowerCase().includes('background')
          ? 'background_check'
          : 'other',
        programName: cert.programName,
        issueDate: cert.completionDate?.toISOString() || null,
        expirationDate: cert.expirationDate?.toISOString() || null,
        certificateNumber: null,
        issuingOrganization: null,
        fileUrl: secureFileLink('safe-env-cert', cert.id, cert.fileUrl),
        originalFilename: cert.originalFilename,
        verificationStatus: effectiveCertificateStatus(cert),
        verifiedAt: cert.verifiedAt?.toISOString() || null,
        verifiedByName: cert.verifiedBy
          ? `${cert.verifiedBy.firstName} ${cert.verifiedBy.lastName}`
          : null,
        verificationNotes: null,
        uploadedAt: cert.uploadedAt.toISOString(),
        uploadedByName: cert.uploadedBy
          ? `${cert.uploadedBy.firstName} ${cert.uploadedBy.lastName}`
          : null,
      }
    }).filter((cert) => status === 'all' || cert.verificationStatus === status)

    return NextResponse.json(formattedCertificates)
  } catch (error) {
    console.error('Certificates fetch error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch certificates' },
      { status: 500 }
    )
  }
}

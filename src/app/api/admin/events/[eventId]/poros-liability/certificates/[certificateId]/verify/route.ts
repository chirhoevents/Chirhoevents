import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyFormsEditAccess } from '@/lib/api-auth'
import { canAccessOrganization } from '@/lib/auth-utils'
import { parseCertificateDate } from '@/lib/safe-env-certificates'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; certificateId: string }> }
) {
  try {
    const { eventId, certificateId } = await params

    // Verify user has forms.edit permission and event access
    const { error, user } = await verifyFormsEditAccess(
      request,
      eventId,
      '[Poros Liability Certificate Verify]'
    )
    if (error) return error

    // Parse body safely - notes is optional
    let notes: string | null = null
    let expirationInput: unknown = null
    try {
      const body = await request.json()
      notes = body?.notes || null
      expirationInput = body?.expirationDate || null
    } catch {
      // Body might be empty or invalid, that's ok
    }

    // Verify certificate exists and belongs to user's organization
    const certificate = await prisma.safeEnvironmentCertificate.findUnique({
      where: { id: certificateId },
    })

    if (!certificate) {
      return NextResponse.json(
        { error: 'Certificate not found' },
        { status: 404 }
      )
    }

    if (!canAccessOrganization(user, certificate.organizationId)) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }

    // Staff and vendor uploads by an admin carry no dates, so the reviewer can
    // record the expiration while verifying
    const expirationDate = parseCertificateDate(expirationInput)
    if (expirationInput && !expirationDate) {
      return NextResponse.json(
        { error: 'Expiration date must be in YYYY-MM-DD format' },
        { status: 400 }
      )
    }

    // Update to verified
    const updated = await prisma.safeEnvironmentCertificate.update({
      where: { id: certificateId },
      data: {
        status: 'verified',
        verifiedByUserId: user!.id,
        verifiedAt: new Date(),
        ...(expirationDate ? { expirationDate } : {}),
      },
    })

    // fileSizeBytes is a BigInt, which JSON cannot serialize
    return NextResponse.json({
      success: true,
      certificate: {
        ...updated,
        fileSizeBytes:
          updated.fileSizeBytes === null ? null : Number(updated.fileSizeBytes),
      },
    })
  } catch (error) {
    console.error('Verification error:', error)
    return NextResponse.json(
      { error: 'Failed to verify certificate' },
      { status: 500 }
    )
  }
}

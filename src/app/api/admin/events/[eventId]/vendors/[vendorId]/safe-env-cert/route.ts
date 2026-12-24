import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { Resend } from '@/lib/resend'
import { verifyEventAccess } from '@/lib/api-auth'
import { uploadSafeEnvCert } from '@/lib/r2/upload-safe-env-cert'
import { resolveReplyTo } from '@/lib/email-reply-to'
import { wrapEmail, emailInfoBox } from '@/lib/email-templates'
import { secureFileLink } from '@/lib/r2/private-files'
import { incrementOrgStorage } from '@/lib/storage/track-storage'

const resend = new Resend(process.env.RESEND_API_KEY!)

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; vendorId: string }> }
) {
  const { eventId, vendorId } = await params

  const { error, user, effectiveOrgId } = await verifyEventAccess(request, eventId, {
    requireAdmin: true,
    logPrefix: '[Admin Upload Safe Env Cert - Vendor]',
  })
  if (error) return error
  if (!user || !effectiveOrgId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const formData = await request.formData()
  const file = formData.get('file') as File | null

  if (!file) {
    return NextResponse.json({ error: 'No file provided' }, { status: 400 })
  }

  const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/gif', 'image/webp']
  if (!validTypes.includes(file.type)) {
    return NextResponse.json(
      { error: 'Invalid file type. Please upload a PDF or image.' },
      { status: 400 }
    )
  }

  if (file.size > 10 * 1024 * 1024) {
    return NextResponse.json({ error: 'File too large. Maximum size is 10MB.' }, { status: 400 })
  }

  const vendor = await prisma.vendorRegistration.findFirst({
    where: { id: vendorId, eventId, organizationId: effectiveOrgId },
    include: {
      event: {
        include: {
          settings: { select: { contactEmail: true } },
          organization: { select: { name: true, contactEmail: true } },
        },
      },
    },
  })

  if (!vendor) {
    return NextResponse.json({ error: 'Vendor registration not found' }, { status: 404 })
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const url = await uploadSafeEnvCert(buffer, file.name, 'vendor', vendor.id, effectiveOrgId)

  // The record keeps the latest file; the certificate row is what gets reviewed
  await prisma.$transaction([
    prisma.vendorRegistration.update({
      where: { id: vendor.id },
      data: {
        safeEnvironmentCertUrl: url,
        safeEnvironmentCertUploadedAt: new Date(),
        safeEnvironmentCertUploadedById: user.id,
      },
    }),
    prisma.safeEnvironmentCertificate.create({
      data: {
        vendorRegistrationId: vendor.id,
        liabilityFormId: vendor.liabilityFormId,
        organizationId: effectiveOrgId,
        fileUrl: url,
        originalFilename: file.name,
        fileSizeBytes: BigInt(file.size),
        uploadedByUserId: user.id,
        status: 'pending',
      },
    }),
  ])
  await incrementOrgStorage(effectiveOrgId, file.size)

  try {
    const emailContent = wrapEmail(
      `
        <h1>Safe Environment Certificate Uploaded</h1>
        <p>Hi ${vendor.contactFirstName},</p>
        <p>
          The team at <strong>${vendor.event.organization.name}</strong> received the
          Safe Environment certificate for <strong>${vendor.businessName}</strong> at
          <strong>${vendor.event.name}</strong> and uploaded it to your record on your behalf.
        </p>
        ${emailInfoBox(
          '<strong>Nothing more to do.</strong> Your Safe Environment requirement is now recorded.',
          'success'
        )}
        <p>See you at the event!</p>
      `,
      {
        organizationName: vendor.event.organization.name,
        preheader: `Safe Environment certificate uploaded for ${vendor.event.name}`,
        supportEmail: resolveReplyTo(vendor.event.settings, vendor.event.organization),
      }
    )

    await resend.emails.send({
      from: `ChiRho Events <${process.env.RESEND_FROM_EMAIL || 'notifications@chirhoevents.com'}>`,
      reply_to: resolveReplyTo(vendor.event.settings, vendor.event.organization),
      to: vendor.email,
      subject: `Safe Environment Certificate Uploaded - ${vendor.event.name}`,
      html: emailContent,
    })
  } catch (emailErr) {
    console.error('[Admin Upload Safe Env Cert - Vendor] Failed to send confirmation email:', emailErr)
  }

  return NextResponse.json({ success: true, url: secureFileLink('vendor-cert', vendor.id, url) })
}

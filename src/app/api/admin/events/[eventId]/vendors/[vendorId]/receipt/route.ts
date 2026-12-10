import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { verifyEventAccess } from '@/lib/api-auth'
import {
  buildVendorReceipt,
  findVendorForAdmin,
  logVendorActivity,
  sendVendorEmail,
  wrapVendorReceiptForPrint,
} from '@/lib/vendor-admin'
import { wrapEmail } from '@/lib/email-templates'
import { resolveReplyTo } from '@/lib/email-reply-to'

async function load(request: NextRequest, eventId: string, vendorId: string, paymentId: string | null) {
  const { error, user, effectiveOrgId } = await verifyEventAccess(request, eventId, {
    requireAdmin: true,
    logPrefix: '[Vendor Receipt]',
  })
  if (error) return { error }
  if (!user || !effectiveOrgId) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) }
  }
  const vendor = await findVendorForAdmin(eventId, vendorId, effectiveOrgId)
  if (!vendor) {
    return { error: NextResponse.json({ error: 'Vendor not found' }, { status: 404 }) }
  }
  let payment = null
  if (paymentId) {
    const p = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        registrationId: vendor.id,
        registrationType: 'vendor',
        organizationId: effectiveOrgId,
        paymentStatus: 'succeeded',
      },
    })
    if (!p) {
      return { error: NextResponse.json({ error: 'Payment not found' }, { status: 404 }) }
    }
    payment = {
      amount: Number(p.amount),
      method: p.paymentMethod as string,
      checkNumber: p.checkNumber,
      date: p.processedAt || p.createdAt,
      reference: p.id,
    }
  }
  return { vendor, user, orgId: effectiveOrgId, payment }
}

/** Printable receipt (JSON { subject, html }) for one payment, or the account summary. */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; vendorId: string }> }
) {
  const { eventId, vendorId } = await params
  const r = await load(request, eventId, vendorId, request.nextUrl.searchParams.get('paymentId'))
  if ('error' in r) return r.error
  const receipt = buildVendorReceipt(r.vendor, r.payment)
  return NextResponse.json({
    subject: receipt.subject,
    html: wrapVendorReceiptForPrint(receipt.title, receipt.bodyHtml),
  })
}

/** Email the receipt to the vendor contact. */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string; vendorId: string }> }
) {
  const { eventId, vendorId } = await params
  const body = await request.json().catch(() => ({}))
  const r = await load(request, eventId, vendorId, body.paymentId || null)
  if ('error' in r) return r.error
  if (Number(r.vendor.amountPaid || 0) <= 0 && !r.payment) {
    return NextResponse.json({ error: 'No payments to receipt yet.' }, { status: 400 })
  }
  const receipt = buildVendorReceipt(r.vendor, r.payment)
  const html = wrapEmail(receipt.bodyHtml, {
    organizationName: r.vendor.event.organization?.name || 'ChiRho Events',
    preheader: receipt.subject,
    supportEmail: resolveReplyTo(r.vendor.event.settings, r.vendor.event.organization),
  })
  const sent = await sendVendorEmail({
    vendor: r.vendor,
    subject: receipt.subject,
    html,
    emailType: 'vendor_receipt',
  })
  if (!sent) {
    return NextResponse.json({ error: 'Failed to send receipt email.' }, { status: 502 })
  }
  await logVendorActivity({
    vendorId: r.vendor.id,
    organizationId: r.orgId,
    userId: r.user.id,
    editType: 'payment_processed',
    action: 'receipt_sent',
    details: { paymentId: body.paymentId || null },
  })
  return NextResponse.json({ success: true })
}

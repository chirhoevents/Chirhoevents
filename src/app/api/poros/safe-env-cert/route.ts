import { NextRequest, NextResponse } from 'next/server'
import { uploadSafeEnvCert } from '@/lib/r2/upload-safe-env-cert'
import { incrementOrgStorage } from '@/lib/storage/track-storage'
import {
  findCertOwner,
  saveCertificateUrl,
  sniffCertExtension,
  MAX_CERT_BYTES,
  type CertOwner,
} from '@/lib/safe-env-self-upload'

export const dynamic = 'force-dynamic'

// Never send the file or its location back: the code is for adding a
// certificate, not for reading one
function summary(owner: CertOwner) {
  return {
    name: owner.name,
    eventName: owner.eventName,
    hasCertificate: owner.hasCertificate,
    uploadedAt: owner.uploadedAt,
  }
}

/** GET /api/poros/safe-env-cert?code=... */
export async function GET(request: NextRequest) {
  try {
    const found = await findCertOwner(request.nextUrl.searchParams.get('code') || '')
    if (!found.ok) return NextResponse.json({ error: found.error }, { status: found.status })
    return NextResponse.json(summary(found.owner), { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('[Safe env self-upload] Lookup failed:', error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}

/** POST /api/poros/safe-env-cert  (form data: code, file) */
export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const found = await findCertOwner(String(formData.get('code') || ''))
    if (!found.ok) return NextResponse.json({ error: found.error }, { status: found.status })
    const { owner } = found

    const file = formData.get('file')
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: 'Choose a file to upload.' }, { status: 400 })
    }
    if (file.size > MAX_CERT_BYTES) {
      return NextResponse.json({ error: 'File must be 4MB or smaller.' }, { status: 400 })
    }
    const buffer = Buffer.from(await file.arrayBuffer())
    const extension = sniffCertExtension(buffer)
    if (!extension) {
      return NextResponse.json(
        { error: 'Please upload a PDF or a photo (JPG, PNG, GIF or WEBP).' },
        { status: 400 }
      )
    }

    const baseName = file.name.replace(/\.[^.]*$/, '').slice(0, 80) || 'certificate'
    const url = await uploadSafeEnvCert(buffer, `${baseName}.${extension}`, owner.type, owner.id, owner.organizationId)
    await incrementOrgStorage(owner.organizationId, buffer.length)
    const uploadedAt = await saveCertificateUrl(owner, url, { name: file.name, size: buffer.length })

    return NextResponse.json(summary({ ...owner, hasCertificate: true, uploadedAt }))
  } catch (error) {
    console.error('[Safe env self-upload] Upload failed:', error)
    return NextResponse.json({ error: 'Upload failed. Please try again.' }, { status: 500 })
  }
}

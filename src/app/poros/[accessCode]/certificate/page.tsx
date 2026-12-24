'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Image from 'next/image'

interface CertStatus {
  name: string
  eventName: string
  hasCertificate: boolean
  uploadedAt: string | null
}

export default function SafeEnvCertificateUploadPage() {
  const params = useParams()
  const accessCode = decodeURIComponent(params.accessCode as string)

  const [status, setStatus] = useState<CertStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    async function load() {
      try {
        const response = await fetch(`/api/poros/safe-env-cert?code=${encodeURIComponent(accessCode)}`)
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setStatus(data)
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [accessCode])

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!file) return
    const form = e.currentTarget
    setUploading(true)
    setError(null)
    setSaved(false)
    try {
      const body = new FormData()
      body.append('code', accessCode)
      body.append('file', file)
      const response = await fetch('/api/poros/safe-env-cert', { method: 'POST', body })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setStatus(data)
      setSaved(true)
      setFile(null)
      form.reset()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="bg-navy py-6 shadow-md">
        <div className="flex justify-center">
          <Image src="/Poros logo.png" alt="Poros - ChiRho Events" width={350} height={105} className="h-16 w-auto" />
        </div>
      </div>

      <div className="max-w-md mx-auto px-4 py-10">
        <div className="bg-white rounded-xl shadow-lg p-8">
          <h1 className="text-2xl font-bold text-navy mb-1">Safe Environment Certificate</h1>

          {loading && <p className="text-gray-600 mt-4">Loading...</p>}

          {status && (
            <>
              <p className="text-gray-600 mb-6">
                {status.name}, {status.eventName}
              </p>

              {status.hasCertificate ? (
                <div role="status" className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-4 mb-6 text-sm">
                  {saved ? 'Thank you, your certificate was uploaded.' : 'A certificate is on file'}
                  {!saved && status.uploadedAt && ` (added ${new Date(status.uploadedAt).toLocaleDateString('en-US')})`}
                  {!saved && '. You can replace it below.'}
                </div>
              ) : (
                <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-lg p-4 mb-6 text-sm">
                  We don&apos;t have your certificate yet.
                </div>
              )}

              <form onSubmit={handleSubmit}>
                <label htmlFor="cert" className="block text-sm font-medium text-gray-700 mb-2">
                  {status.hasCertificate ? 'Replacement file' : 'Your certificate'} (PDF or photo, 4MB or smaller)
                </label>
                <input
                  id="cert"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/gif,image/webp"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-sm text-gray-700 mb-4"
                />
                <button
                  type="submit"
                  disabled={!file || uploading}
                  className="w-full bg-navy text-white px-6 py-3 rounded-lg font-semibold hover:bg-navy/90 disabled:opacity-50"
                >
                  {uploading ? 'Uploading...' : status.hasCertificate ? 'Replace certificate' : 'Upload certificate'}
                </button>
              </form>
            </>
          )}

          {error && (
            <p role="alert" className="mt-4 text-sm text-red-600">
              {error}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

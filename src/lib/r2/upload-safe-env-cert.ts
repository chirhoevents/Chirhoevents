/**
 * Upload a Safe Environment certificate for a registrant with no Participant
 * row: staff, vendors and individual registrants. Used by the liability form
 * submit routes and by org admins uploading on someone's behalf.
 *
 * R2 path structure: /{orgId}/safe-env-certs/{registrationType}/{registrationId}/{timestamp}_{filename}
 *
 * Returns the value to store on the record: a private reference that staff
 * open through /api/secure-files (see src/lib/r2/private-files.ts).
 */

import { contentTypeForFilename, uploadSensitiveFile } from '@/lib/r2/private-files'

export async function uploadSafeEnvCert(
  fileBuffer: Buffer,
  filename: string,
  registrationType: 'staff' | 'vendor' | 'individual',
  registrationId: string,
  orgId: string
): Promise<string> {
  const timestamp = Date.now()
  const sanitized = filename.replace(/[^a-zA-Z0-9.-]/g, '_')
  const key = `${orgId}/safe-env-certs/${registrationType}/${registrationId}/${timestamp}_${sanitized}`

  return uploadSensitiveFile(fileBuffer, key, contentTypeForFilename(filename))
}

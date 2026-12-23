/**
 * The page where a staff member or vendor contact uploads or replaces their own
 * Safe Environment certificate. Their personal liability form code (STF- or
 * VNDPOR-) is what identifies them, the same as on the liability form.
 */
export function certUploadPath(porosAccessCode: string): string {
  return `/poros/${encodeURIComponent(porosAccessCode)}/certificate`
}

export function certUploadUrl(porosAccessCode: string): string {
  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL || process.env.NEXT_PUBLIC_BASE_URL || 'https://chirhoevents.com'
  return `${appUrl}${certUploadPath(porosAccessCode)}`
}

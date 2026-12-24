'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@clerk/nextjs'

interface ReminderState {
  daysBefore: number | null
  sentAt: string | null
  missingCount: number
}

const OPTIONS = [30, 14, 7, 3]

export function SafeEnvReminderControl({ eventId }: { eventId: string }) {
  const { getToken } = useAuth()
  const [state, setState] = useState<ReminderState | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const request = useCallback(
    async (init?: RequestInit) => {
      const token = await getToken()
      const response = await fetch(`/api/admin/events/${eventId}/safe-env-reminder`, {
        ...init,
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      })
      // Roles without access to this setting simply don't see it
      if (!response.ok) throw new Error('Could not save the reminder setting.')
      setState(await response.json())
    },
    [eventId, getToken]
  )

  useEffect(() => {
    request().catch(() => {})
  }, [request])

  if (!state) return null

  async function change(value: string) {
    setSaving(true)
    setError(null)
    try {
      await request({ method: 'PUT', body: JSON.stringify({ daysBefore: value ? Number(value) : null }) })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the reminder setting.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg border border-[#D1D5DB] bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <label htmlFor="safe-env-reminder" className="font-medium text-[#1E3A5F]">
            Certificate reminder for staff and vendors
          </label>
          <p className="text-gray-600">
            {state.missingCount} with no Safe Environment certificate on file.
            {state.sentAt && ` Reminder sent ${new Date(state.sentAt).toLocaleDateString('en-US')}.`}
          </p>
        </div>
        <select
          id="safe-env-reminder"
          value={state.daysBefore ?? ''}
          disabled={saving}
          onChange={(e) => change(e.target.value)}
          className="rounded-md border border-[#D1D5DB] px-3 py-2"
        >
          <option value="">Off</option>
          {OPTIONS.map((days) => (
            <option key={days} value={days}>
              Email once, {days} days before the event
            </option>
          ))}
        </select>
      </div>
      {error && <p role="alert" className="mt-2 text-red-600">{error}</p>}
    </div>
  )
}

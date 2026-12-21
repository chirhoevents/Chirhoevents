'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { Loader2, DollarSign, AlertCircle } from 'lucide-react'

export interface LateFeeTarget {
  id: string
  type: 'group' | 'individual'
  name: string
}

interface ApplyLateFeeModalProps {
  isOpen: boolean
  onClose: () => void
  targets: LateFeeTarget[]
  onApplied?: () => void
}

interface Preview {
  eventName: string
  lateFeePercentage: number | null
  totalAmountDue: number
  amountPaid: number
  amountRemaining: number
  lateFeesApplied: number
  suggestedAmount: number | null
}

/**
 * Manually apply a late fee. Never automatic: an admin must confirm each time.
 * One target -> editable dollar amount (prefilled from the event's late fee %).
 * Several targets -> the event's late fee % is applied to each one's remaining balance.
 */
export default function ApplyLateFeeModal({
  isOpen,
  onClose,
  targets,
  onApplied,
}: ApplyLateFeeModalProps) {
  const { getToken } = useAuth()
  const single = targets.length === 1 ? targets[0] : null
  const [preview, setPreview] = useState<Preview | null>(null)
  const [loading, setLoading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  // Email to the group leader is opt-in, never automatic
  const [notify, setNotify] = useState(false)
  const [mode, setMode] = useState<'apply' | 'remove'>('apply')
  const [removeAmount, setRemoveAmount] = useState('')

  const authHeaders = async () => {
    const token = await getToken()
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }

  useEffect(() => {
    if (!isOpen || !single) return
    let cancelled = false
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(
          `/api/admin/registrations/${single.id}/late-fee?type=${single.type}`,
          { headers: await authHeaders() }
        )
        const data = await res.json()
        if (!res.ok) throw new Error(data.error || 'Failed to load late fee info')
        if (cancelled) return
        setPreview(data)
        setAmount(data.suggestedAmount != null ? data.suggestedAmount.toFixed(2) : '')
        setRemoveAmount(data.lateFeesApplied > 0 ? data.lateFeesApplied.toFixed(2) : '')
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load late fee info')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, single?.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (single && mode === 'remove') {
      const amt = parseFloat(removeAmount)
      if (!amt || amt <= 0) {
        setError('Please enter a valid amount to remove')
        return
      }
      if (preview && amt > preview.lateFeesApplied + 0.005) {
        setError(`Cannot remove more than the late fees applied ($${preview.lateFeesApplied.toFixed(2)})`)
        return
      }
      setProcessing(true)
      try {
        const res = await fetch(`/api/admin/registrations/${single.id}/late-fee`, {
          method: 'DELETE',
          headers: await authHeaders(),
          body: JSON.stringify({
            registrationType: single.type,
            amount: amt,
            notes,
            notify,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(data.error || 'Failed to remove late fee')
        if (notify && !data.emailSent) alert('Late fee removed, but the email could not be sent.')
        onApplied?.()
        onClose()
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to remove late fee')
      } finally {
        setProcessing(false)
      }
      return
    }

    if (single) {
      const fee = parseFloat(amount)
      if (!fee || fee <= 0) {
        setError('Please enter a valid late fee amount')
        return
      }
    }

    setProcessing(true)
    try {
      const headers = await authHeaders()
      const failures: string[] = []
      const emailFailures: string[] = []
      for (const t of targets) {
        const res = await fetch(`/api/admin/registrations/${t.id}/late-fee`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            registrationType: t.type,
            ...(single ? { amount: parseFloat(amount) } : { usePercentage: true }),
            notes,
            notify,
          }),
        })
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          failures.push(`${t.name}: ${data.error || 'failed'}`)
        } else if (notify && !data.emailSent) {
          emailFailures.push(t.name)
        }
      }
      if (failures.length === targets.length) {
        setError(failures.join('\n'))
        return
      }
      const notes_: string[] = []
      if (failures.length > 0) {
        notes_.push(
          `Late fee applied to ${targets.length - failures.length} of ${targets.length}.\n\nSkipped:\n${failures.join('\n')}`
        )
      }
      if (emailFailures.length > 0) {
        notes_.push(`The late fee was applied, but the email could not be sent to:\n${emailFailures.join('\n')}`)
      }
      if (notes_.length > 0) alert(notes_.join('\n\n'))
      onApplied?.()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to apply late fee')
    } finally {
      setProcessing(false)
    }
  }

  const fee = parseFloat(amount) || 0

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#1E3A5F]">
            {mode === 'remove' ? 'Remove Late Fee' : 'Apply Late Fee'}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {single ? (
            loading ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
              </div>
            ) : preview ? (
              <>
                <Card className="p-4 bg-gray-50">
                  <div className="space-y-2 text-sm">
                    <div className="font-medium">{single.name}</div>
                    <div className="text-gray-500">{preview.eventName}</div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Total Due:</span>
                      <span className="font-medium">${preview.totalAmountDue.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Amount Paid:</span>
                      <span className="font-medium">${preview.amountPaid.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Balance Remaining:</span>
                      <span className="font-medium">${preview.amountRemaining.toFixed(2)}</span>
                    </div>
                    {preview.lateFeesApplied > 0 && (
                      <div className="flex justify-between">
                        <span className="text-gray-600">Late Fees Already Applied:</span>
                        <span className="font-medium">${preview.lateFeesApplied.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                </Card>

                {preview.lateFeesApplied > 0 && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={mode === 'apply' ? 'default' : 'outline'}
                      onClick={() => setMode('apply')}
                    >
                      Add late fee
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={mode === 'remove' ? 'default' : 'outline'}
                      onClick={() => setMode('remove')}
                    >
                      Remove late fee
                    </Button>
                  </div>
                )}

                {mode === 'remove' ? (
                  <div>
                    <Label htmlFor="removeAmount">
                      Amount to Remove <span className="text-red-500">*</span>
                    </Label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
                      <Input
                        id="removeAmount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={preview.lateFeesApplied}
                        value={removeAmount}
                        onChange={(e) => setRemoveAmount(e.target.value)}
                        className="pl-10"
                        placeholder="0.00"
                        required
                      />
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Defaults to the full ${preview.lateFeesApplied.toFixed(2)} applied. Enter less to
                      waive only part of it.
                    </p>
                  </div>
                ) : (
                <div>
                  <Label htmlFor="lateFeeAmount">
                    Late Fee Amount <span className="text-red-500">*</span>
                  </Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input
                      id="lateFeeAmount"
                      type="number"
                      step="0.01"
                      min="0.01"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="pl-10"
                      placeholder="0.00"
                      required
                    />
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {preview.lateFeePercentage != null
                      ? `Prefilled from the event's ${preview.lateFeePercentage}% late fee applied to the remaining balance. You can change it.`
                      : 'No late fee percentage is set for this event. Enter an amount.'}
                  </p>
                </div>
                )}
              </>
            ) : null
          ) : (
            <Card className="p-4 bg-gray-50 text-sm space-y-2">
              <div className="font-medium">{targets.length} registrations selected</div>
              <p className="text-gray-600">
                Each registration&apos;s event late fee percentage will be applied to its remaining
                balance. Registrations with nothing owed, or whose event has no late fee, are
                skipped.
              </p>
            </Card>
          )}

          <div>
            <Label htmlFor="lateFeeNotes">Notes</Label>
            <Textarea
              id="lateFeeNotes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note (saved in the registration's edit history)"
              rows={2}
            />
          </div>

          <label className="flex items-start gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={notify}
              onChange={(e) => setNotify(e.target.checked)}
              className="mt-1"
            />
            <span>
              Email the {single ? 'group leader' : 'group leaders'} about this{' '}
              {mode === 'remove' ? 'change' : 'late fee'}
              <span className="block text-xs text-gray-500">
                Off by default. Nothing is sent unless you check this.
              </span>
            </span>
          </label>

          {single && mode === 'apply' && fee > 0 && preview && (
            <Card className="p-4 bg-blue-50 border-blue-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-900">
                  Balance will go from ${preview.amountRemaining.toFixed(2)} to{' '}
                  <strong>${(preview.amountRemaining + fee).toFixed(2)}</strong>
                </div>
              </div>
            </Card>
          )}

          {single && mode === 'remove' && preview && (parseFloat(removeAmount) || 0) > 0 && (
            <Card className="p-4 bg-blue-50 border-blue-200">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-900">
                  Balance will go from ${preview.amountRemaining.toFixed(2)} to{' '}
                  <strong>
                    ${Math.max(0, preview.amountRemaining - (parseFloat(removeAmount) || 0)).toFixed(2)}
                  </strong>
                </div>
              </div>
            </Card>
          )}

          {error && <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>}

          <div className="flex justify-end gap-2 pt-4 border-t">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={processing || (!!single && (loading || !preview))}
              className="bg-red-600 hover:bg-red-700"
            >
              {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === 'remove' ? 'Remove Late Fee' : 'Apply Late Fee'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

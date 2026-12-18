'use client'

import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card } from '@/components/ui/card'
import { Loader2, Tag, AlertCircle, X } from 'lucide-react'

export interface CouponTarget {
  id: string
  type: 'group' | 'individual'
  name: string
}

interface ApplyCouponModalProps {
  isOpen: boolean
  onClose: () => void
  target: CouponTarget
  onChanged?: () => void
}

interface AppliedCoupon {
  redemptionId: string
  code: string
  name: string
  discountApplied: number
}

interface AvailableCoupon {
  id: string
  code: string
  name: string
  discountType: 'percentage' | 'fixed_amount'
  discountValue: number
  discount: number
  unavailableReason: string | null
}

interface Preview {
  eventName: string
  totalAmountDue: number
  amountPaid: number
  amountRemaining: number
  lateFeesApplied: number
  applied: AppliedCoupon[]
  coupons: AvailableCoupon[]
}

const money = (n: number) => `$${n.toFixed(2)}`

/**
 * Manually put a coupon on an existing registration (or take one off).
 * The discount lowers the total due; payments already made are left alone.
 */
export default function ApplyCouponModal({ isOpen, onClose, target, onChanged }: ApplyCouponModalProps) {
  const { getToken } = useAuth()
  const [preview, setPreview] = useState<Preview | null>(null)
  const [loading, setLoading] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [code, setCode] = useState('')
  const [notes, setNotes] = useState('')

  const authHeaders = useCallback(async () => {
    const token = await getToken()
    return {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    }
  }, [getToken])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/registrations/${target.id}/coupon?type=${target.type}`, {
        headers: await authHeaders(),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to load coupons')
      setPreview(data)
      setSelectedId('')
      setCode('')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load coupons')
    } finally {
      setLoading(false)
    }
  }, [target.id, target.type, authHeaders])

  useEffect(() => {
    if (isOpen) load()
  }, [isOpen, load])

  const typedCode = code.trim().toUpperCase()
  const chosen = preview?.coupons.find((c) => c.id === selectedId)
  const typedMatch = typedCode ? preview?.coupons.find((c) => c.code.toUpperCase() === typedCode) : undefined
  const selected = typedCode ? typedMatch : chosen
  const discount = selected && !selected.unavailableReason ? selected.discount : 0

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!selectedId && !typedCode) {
      setError('Choose a coupon or enter a coupon code')
      return
    }
    setProcessing(true)
    try {
      const res = await fetch(`/api/admin/registrations/${target.id}/coupon`, {
        method: 'POST',
        headers: await authHeaders(),
        body: JSON.stringify({
          registrationType: target.type,
          ...(typedCode ? { code: typedCode } : { couponId: selectedId }),
          notes,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to apply coupon')
      onChanged?.()
      setNotes('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply coupon')
    } finally {
      setProcessing(false)
    }
  }

  const handleRemove = async (a: AppliedCoupon) => {
    if (!confirm(`Remove coupon ${a.code}? ${money(a.discountApplied)} will be added back to this registration's total.`)) return
    setError(null)
    setProcessing(true)
    try {
      const res = await fetch(`/api/admin/registrations/${target.id}/coupon`, {
        method: 'DELETE',
        headers: await authHeaders(),
        body: JSON.stringify({ registrationType: target.type, redemptionId: a.redemptionId, notes }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Failed to remove coupon')
      onChanged?.()
      setNotes('')
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove coupon')
    } finally {
      setProcessing(false)
    }
  }

  const newTotal = preview ? preview.totalAmountDue - discount : 0
  const overpaid = preview ? Math.max(0, preview.amountPaid - newTotal) : 0

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#1E3A5F]">Apply Coupon</DialogTitle>
        </DialogHeader>

        {loading && !preview ? (
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-gray-500" />
          </div>
        ) : preview ? (
          <form onSubmit={handleApply} className="space-y-4">
            <Card className="p-4 bg-gray-50">
              <div className="space-y-2 text-sm">
                <div className="font-medium">{target.name}</div>
                <div className="text-gray-500">{preview.eventName}</div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Due:</span>
                  <span className="font-medium">{money(preview.totalAmountDue)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Amount Paid:</span>
                  <span className="font-medium">{money(preview.amountPaid)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Balance Remaining:</span>
                  <span className="font-medium">{money(preview.amountRemaining)}</span>
                </div>
              </div>
            </Card>

            {preview.applied.length > 0 && (
              <div>
                <Label>Coupons on this registration</Label>
                <div className="mt-1 space-y-2">
                  {preview.applied.map((a) => (
                    <div key={a.redemptionId} className="flex items-center justify-between rounded border border-green-200 bg-green-50 px-3 py-2 text-sm">
                      <div>
                        <span className="font-mono font-semibold">{a.code}</span>
                        <span className="ml-2 text-gray-600">{a.name}</span>
                        <div className="text-green-700">-{money(a.discountApplied)}</div>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        title="Remove coupon"
                        disabled={processing}
                        onClick={() => handleRemove(a)}
                      >
                        <X className="h-4 w-4 text-red-600" />
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="couponSelect">Choose a coupon</Label>
              <select
                id="couponSelect"
                value={selectedId}
                onChange={(e) => {
                  setSelectedId(e.target.value)
                  setCode('')
                }}
                className="mt-1 w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">Select a coupon…</option>
                {preview.coupons.map((c) => (
                  <option key={c.id} value={c.id} disabled={!!c.unavailableReason}>
                    {c.code} – {c.name} (
                    {c.discountType === 'percentage' ? `${c.discountValue}%` : money(c.discountValue)} off)
                    {c.unavailableReason ? ` – unavailable` : ''}
                  </option>
                ))}
              </select>
              {preview.coupons.length === 0 && (
                <p className="text-xs text-gray-500 mt-1">
                  No active coupons for this event. Create one on the event&apos;s Coupons page.
                </p>
              )}
            </div>

            <div>
              <Label htmlFor="couponCode">Or enter a coupon code</Label>
              <div className="relative mt-1">
                <Tag className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-500" />
                <Input
                  id="couponCode"
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value.toUpperCase())
                    setSelectedId('')
                  }}
                  className="pl-10 font-mono"
                  placeholder="SUMMER25"
                />
              </div>
              {typedCode && !typedMatch && (
                <p className="text-xs text-gray-500 mt-1">Code will be checked when you apply it.</p>
              )}
            </div>

            {selected?.unavailableReason && (
              <p className="text-sm text-red-600">{selected.unavailableReason}</p>
            )}

            <div>
              <Label htmlFor="couponNotes">Notes</Label>
              <Textarea
                id="couponNotes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note (saved in the registration's edit history)"
                rows={2}
              />
            </div>

            {discount > 0 && (
              <Card className="p-4 bg-blue-50 border-blue-200">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-900 space-y-1">
                    <div>
                      Takes <strong>{money(discount)}</strong> off. Total due goes from {money(preview.totalAmountDue)} to{' '}
                      <strong>{money(newTotal)}</strong>.
                    </div>
                    {overpaid > 0 && (
                      <div className="text-amber-800">
                        They have already paid {money(preview.amountPaid)}, so they&apos;ll be overpaid by {money(overpaid)}.
                        You can refund it afterwards.
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {error && <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>}

            <div className="flex justify-end gap-2 pt-4 border-t">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button
                type="submit"
                disabled={processing || (!selectedId && !typedCode) || !!selected?.unavailableReason}
                className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90"
              >
                {processing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Apply Coupon
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

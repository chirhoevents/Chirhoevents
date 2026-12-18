'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { loadStripe } from '@stripe/stripe-js'
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { useEvent } from '@/contexts/EventContext'
import {
  AlertCircle,
  Banknote,
  CheckCircle,
  Clock,
  CreditCard,
  ExternalLink,
  Minus,
  Pizza,
  Plus,
  Receipt,
} from 'lucide-react'

const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = stripeKey ? loadStripe(stripeKey) : null

type Method = 'card' | 'external' | 'pay_later'

interface PizzaData {
  title: string
  note: string | null
  pickupInfo: string | null
  orderDeadline: string | null
  orderingOpen: boolean
  canEdit: boolean
  changeRequestedAt: string | null
  flavors: { id: string; name: string; price: number }[]
  payment: {
    methods: Method[]
    externalPayUrl: string | null
    externalPayNote: string | null
    payLaterNote: string | null
  }
  order: {
    id: string
    items: { flavorId: string | null; flavorName: string; quantity: number; unitPrice: number }[]
    totalPizzas: number
    totalAmount: number
    paymentMethod: Method | null
    paymentStatus: 'unpaid' | 'paid' | 'refunded'
    paidAt: string | null
    refundedAmount: number
    receiptUrl: string | null
    notes: string | null
  } | null
}

const money = (n: number) => `$${n.toFixed(2)}`

function CardCheckout({ amount, onCancel }: { amount: number; onCancel: () => void }) {
  const stripe = useStripe()
  const elements = useElements()
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stripe || !elements) return
    setProcessing(true)
    setError(null)
    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: { return_url: `${window.location.origin}/dashboard/group-leader/pizza?payment=success` },
    })
    if (stripeError) {
      setError(stripeError.message || 'The payment did not go through.')
      setProcessing(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="bg-[#F9FAFB] p-4 rounded-lg border border-[#E5E7EB]">
        <p className="text-sm text-[#6B7280]">Amount</p>
        <p className="text-2xl font-bold text-[#1E3A5F]">{money(amount)}</p>
      </div>
      <PaymentElement />
      {error && <p className="text-sm text-red-700">{error}</p>}
      <div className="flex gap-3">
        <Button type="button" variant="outline" onClick={onCancel} disabled={processing}>
          Back
        </Button>
        <Button
          type="submit"
          disabled={!stripe || processing}
          className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
        >
          {processing ? 'Processing...' : `Pay ${money(amount)}`}
        </Button>
      </div>
    </form>
  )
}

export default function GroupLeaderPizzaPage() {
  const { selectedEventId } = useEvent()
  const { getToken } = useAuth()

  const [data, setData] = useState<PizzaData | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [notes, setNotes] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [paying, setPaying] = useState<Method | null>(null)
  const [checkout, setCheckout] = useState<{ clientSecret: string; amount: number } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [changeText, setChangeText] = useState('')
  const [requesting, setRequesting] = useState(false)

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const token = await getToken()
      return fetch(url, {
        ...init,
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(init.headers || {}),
        },
      })
    },
    [getToken]
  )

  const applyData = useCallback((d: PizzaData) => {
    setData(d)
    const q: Record<string, number> = {}
    for (const item of d.order?.items ?? []) {
      if (item.flavorId) q[item.flavorId] = item.quantity
    }
    setQuantities(q)
    setNotes(d.order?.notes ?? '')
    setDirty(false)
  }, [])

  const load = useCallback(async () => {
    if (!selectedEventId) {
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError(null)
    try {
      const res = await authFetch(`/api/group-leader/pizza?eventId=${selectedEventId}`)
      if (res.ok) {
        applyData(await res.json())
      } else if (res.status === 404) {
        setData(null)
        setLoadError('Pizza ordering is not available for this event.')
      } else {
        setLoadError('Could not load pizza ordering. Please refresh and try again.')
      }
    } catch {
      setLoadError('Network error. Please check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [selectedEventId, authFetch, applyData])

  useEffect(() => {
    load()
  }, [load])

  // Coming back from Stripe: confirm the payment right away
  useEffect(() => {
    if (typeof window === 'undefined') return
    const params = new URLSearchParams(window.location.search)
    const paymentIntentId = params.get('payment_intent')
    if (!paymentIntentId) return
    ;(async () => {
      try {
        const res = await authFetch('/api/group-leader/pizza/confirm', {
          method: 'POST',
          body: JSON.stringify({ paymentIntentId }),
        })
        const body = await res.json().catch(() => ({}))
        if (res.ok && body.status === 'succeeded') {
          setMessage({ type: 'ok', text: 'Payment received. Thank you!' })
        } else if (res.ok) {
          setMessage({ type: 'error', text: 'Your payment has not completed yet. If you were charged, it will show here shortly.' })
        }
        await load()
      } finally {
        window.history.replaceState({}, '', window.location.pathname)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const totals = useMemo(() => {
    if (!data) return { pizzas: 0, amount: 0 }
    let pizzas = 0
    let amount = 0
    for (const f of data.flavors) {
      const q = quantities[f.id] || 0
      pizzas += q
      amount += q * f.price
    }
    return { pizzas, amount: Math.round(amount * 100) / 100 }
  }, [data, quantities])

  const setQty = (flavorId: string, qty: number) => {
    const clamped = Math.max(0, Math.min(500, Number.isFinite(qty) ? Math.floor(qty) : 0))
    setQuantities((prev) => ({ ...prev, [flavorId]: clamped }))
    setDirty(true)
    setMessage(null)
  }

  const saveOrder = async () => {
    if (!data || !selectedEventId) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await authFetch('/api/group-leader/pizza', {
        method: 'PUT',
        body: JSON.stringify({
          eventId: selectedEventId,
          notes,
          items: data.flavors.map((f) => ({ flavorId: f.id, quantity: quantities[f.id] || 0 })),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not save your order.' })
        return
      }
      if (body.order === null) {
        await load()
        setMessage({ type: 'ok', text: 'Your pizza order was cleared.' })
      } else {
        applyData(body)
        setMessage({ type: 'ok', text: 'Order saved. Now choose how you would like to pay.' })
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const requestChange = async () => {
    if (!selectedEventId) return
    setRequesting(true)
    setMessage(null)
    try {
      const res = await authFetch('/api/group-leader/pizza/request-change', {
        method: 'POST',
        body: JSON.stringify({ eventId: selectedEventId, message: changeText }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not send your request.' })
        return
      }
      setChangeText('')
      await load()
      setMessage({ type: 'ok', text: 'Request sent. The organizer will update your order and let you know.' })
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setRequesting(false)
    }
  }

  const choosePayment = async (method: Method) => {
    if (!selectedEventId) return
    setPaying(method)
    setMessage(null)
    try {
      const res = await authFetch('/api/group-leader/pizza/pay', {
        method: 'POST',
        body: JSON.stringify({ eventId: selectedEventId, method }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not start that payment option.' })
        return
      }
      if (method === 'card') {
        setCheckout({ clientSecret: body.clientSecret, amount: body.amount })
      } else {
        await load()
        setMessage({
          type: 'ok',
          text: method === 'pay_later' ? 'Got it. You can pay later as described below.' : 'Got it. Use the link below to pay.',
        })
      }
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setPaying(null)
    }
  }

  if (loading) {
    return <div className="p-8 text-[#1E3A5F]">Loading...</div>
  }

  if (loadError || !data) {
    return (
      <div className="max-w-2xl">
        <Card className="p-6 bg-white border-[#D1D5DB] flex gap-3">
          <AlertCircle className="h-5 w-5 text-[#9C8466] mt-0.5" />
          <p className="text-[#374151]">{loadError || 'Pizza ordering is not available.'}</p>
        </Card>
      </div>
    )
  }

  const order = data.order
  const paid = order?.paymentStatus === 'paid'
  const refunded = order?.paymentStatus === 'refunded'
  const savedMatchesForm = !dirty && !!order
  const deadlineText = data.orderDeadline
    ? new Date(data.orderDeadline).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })
    : null

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
          <Pizza className="h-8 w-8 text-[#9C8466]" />
          {data.title}
        </h1>
        {deadlineText && (
          <p className="text-sm text-[#6B7280] mt-2 flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            {data.orderingOpen ? `Orders close ${deadlineText}` : `Orders closed ${deadlineText}`}
          </p>
        )}
      </div>

      {message && (
        <div
          className={`rounded-lg border p-3 text-sm ${
            message.type === 'ok' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {message.text}
        </div>
      )}

      {(data.note || data.pickupInfo) && (
        <Card className="p-5 bg-white border-[#D1D5DB] space-y-3">
          {data.note && <p className="text-[#374151] whitespace-pre-wrap">{data.note}</p>}
          {data.pickupInfo && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-[#9C8466]">Pickup / delivery</p>
              <p className="text-[#374151] whitespace-pre-wrap">{data.pickupInfo}</p>
            </div>
          )}
        </Card>
      )}

      {!data.orderingOpen && !order && (
        <Card className="p-5 bg-white border-[#D1D5DB]">
          <p className="text-[#374151]">Pizza ordering is closed.</p>
        </Card>
      )}

      {/* Order form */}
      {(data.orderingOpen || order) && (
        <Card className="p-6 bg-white border-[#D1D5DB]">
          <h2 className="text-lg font-semibold text-[#1E3A5F] mb-4">Your group&apos;s order</h2>
          <div className="divide-y divide-[#E5E7EB]">
            {data.flavors.map((f) => {
              const qty = quantities[f.id] || 0
              return (
                <div key={f.id} className="flex items-center justify-between py-3 gap-4">
                  <div>
                    <p className="font-medium text-[#111827]">{f.name}</p>
                    <p className="text-sm text-[#6B7280]">{money(f.price)} each</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Fewer ${f.name}`}
                      disabled={!data.canEdit || qty <= 0}
                      onClick={() => setQty(f.id, qty - 1)}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={500}
                      value={qty}
                      aria-label={`${f.name} quantity`}
                      disabled={!data.canEdit}
                      onChange={(e) => setQty(f.id, parseInt(e.target.value, 10))}
                      className="w-16 h-10 text-center border border-[#D1D5DB] rounded-md disabled:bg-gray-50"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`More ${f.name}`}
                      disabled={!data.canEdit || qty >= 500}
                      onClick={() => setQty(f.id, qty + 1)}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="mt-4">
            <label className="text-sm font-medium text-[#374151]" htmlFor="pizza-notes">
              Note for the organizer (optional)
            </label>
            <Textarea
              id="pizza-notes"
              value={notes}
              disabled={!data.canEdit}
              maxLength={2000}
              onChange={(e) => {
                setNotes(e.target.value)
                setDirty(true)
              }}
              className="mt-1"
            />
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4">
            <div>
              <p className="text-sm text-[#6B7280]">
                {totals.pizzas} pizza{totals.pizzas === 1 ? '' : 's'}
              </p>
              <p className="text-2xl font-bold text-[#1E3A5F]">{money(totals.amount)}</p>
            </div>
            {data.canEdit && (
              <Button
                onClick={saveOrder}
                disabled={saving || (!dirty && !!order) || (totals.pizzas === 0 && !order)}
                className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
              >
                {saving ? 'Saving...' : order ? 'Update order' : 'Save order'}
              </Button>
            )}
          </div>
          {data.canEdit && order && totals.pizzas === 0 && dirty && (
            <p className="text-xs text-[#6B7280] mt-2">Saving with no pizzas removes your order.</p>
          )}
        </Card>
      )}

      {/* Locked order: ask the organizer for a change */}
      {order && !data.canEdit && (
        <Card className="p-6 bg-white border-[#D1D5DB]">
          <h2 className="text-lg font-semibold text-[#1E3A5F] mb-1">Need to change your order?</h2>
          {data.changeRequestedAt ? (
            <p className="text-sm text-[#374151]">
              You asked for a change on {new Date(data.changeRequestedAt).toLocaleDateString()}. The organizer has been
              told and will update your order. You can send another note below if something else changed.
            </p>
          ) : (
            <p className="text-sm text-[#6B7280]">
              {paid
                ? 'This order is paid, so the organizer makes any changes. '
                : 'Ordering is closed, so the organizer makes any changes. '}
              Tell them what you need and they will update it for you.
            </p>
          )}
          <Textarea
            value={changeText}
            onChange={(e) => setChangeText(e.target.value)}
            maxLength={1500}
            placeholder="e.g. Please change 2 cheese to 2 pepperoni."
            className="mt-3"
          />
          <Button
            onClick={requestChange}
            disabled={requesting || !changeText.trim()}
            className="mt-3 bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
          >
            {requesting ? 'Sending...' : 'Send request'}
          </Button>
        </Card>
      )}

      {/* Payment */}
      {order && (
        <Card className="p-6 bg-white border-[#D1D5DB]">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold text-[#1E3A5F] mb-1">Payment</h2>
            <Link href="/dashboard/group-leader/pizza/receipt" className="inline-flex items-center gap-1.5 text-sm text-[#1E3A5F] underline">
              <Receipt className="h-4 w-4" /> {paid ? 'Print receipt' : 'Print order summary'}
            </Link>
          </div>

          {refunded ? (
            <div className="flex items-start gap-3 mt-3 bg-gray-50 border border-gray-200 rounded-lg p-4">
              <AlertCircle className="h-5 w-5 text-gray-500 mt-0.5" />
              <div>
                <p className="font-medium text-gray-800">Refunded, {money(order.refundedAmount)}</p>
                <p className="text-sm text-gray-600">This order was refunded to your card.</p>
              </div>
            </div>
          ) : paid ? (
            <div className="flex items-start gap-3 mt-3 bg-green-50 border border-green-200 rounded-lg p-4">
              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <p className="font-medium text-green-800">Paid, {money(order.totalAmount)}</p>
                {order.paidAt && (
                  <p className="text-sm text-green-700">on {new Date(order.paidAt).toLocaleDateString()}</p>
                )}
                {order.receiptUrl && (
                  <a href={order.receiptUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-green-800 underline">
                    Card receipt
                  </a>
                )}
              </div>
            </div>
          ) : checkout ? (
            !stripePromise ? (
              <p className="text-sm text-red-700 mt-3">Card payments are not configured. Please contact the organizer.</p>
            ) : (
              <div className="mt-4">
                <Elements
                  stripe={stripePromise}
                  options={{ clientSecret: checkout.clientSecret, appearance: { theme: 'stripe', variables: { colorPrimary: '#9C8466' } } }}
                >
                  <CardCheckout amount={checkout.amount} onCancel={() => setCheckout(null)} />
                </Elements>
              </div>
            )
          ) : (
            <>
              <p className="text-sm text-[#6B7280] mb-4">
                Amount due: <span className="font-semibold text-[#1E3A5F]">{money(order.totalAmount)}</span>
                {!savedMatchesForm && ' (save your changes first)'}
              </p>
              <div className="space-y-3">
                {data.payment.methods.includes('card') && (
                  <button
                    type="button"
                    disabled={!savedMatchesForm || paying !== null || !data.orderingOpen}
                    onClick={() => choosePayment('card')}
                    className="w-full text-left flex items-start gap-3 p-4 rounded-lg border border-[#D1D5DB] hover:border-[#9C8466] disabled:opacity-50"
                  >
                    <CreditCard className="h-5 w-5 text-[#1E3A5F] mt-0.5" />
                    <div>
                      <p className="font-medium text-[#111827]">Pay now by card</p>
                      <p className="text-sm text-[#6B7280]">Secure checkout, paid right away.</p>
                    </div>
                  </button>
                )}

                {data.payment.methods.includes('external') && (
                  <div
                    className={`p-4 rounded-lg border ${order.paymentMethod === 'external' ? 'border-[#9C8466] bg-[#FBF8F3]' : 'border-[#D1D5DB]'}`}
                  >
                    <div className="flex items-start gap-3">
                      <ExternalLink className="h-5 w-5 text-[#1E3A5F] mt-0.5" />
                      <div className="flex-1">
                        <p className="font-medium text-[#111827]">Pay on another site</p>
                        {data.payment.externalPayNote && (
                          <p className="text-sm text-[#6B7280] whitespace-pre-wrap">{data.payment.externalPayNote}</p>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <a
                            href={data.payment.externalPayUrl || '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (order.paymentMethod !== 'external') choosePayment('external')
                            }}
                            className="inline-flex items-center gap-1.5 text-sm font-medium bg-[#1E3A5F] text-white rounded-md px-3 py-2 hover:bg-[#1E3A5F]/90"
                          >
                            Open payment page <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                        {order.paymentMethod === 'external' && (
                          <p className="text-xs text-[#6B7280] mt-2">
                            The organizer will mark your order paid once they see your payment.
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {data.payment.methods.includes('pay_later') && (
                  <button
                    type="button"
                    disabled={!savedMatchesForm || paying !== null}
                    onClick={() => choosePayment('pay_later')}
                    className={`w-full text-left flex items-start gap-3 p-4 rounded-lg border disabled:opacity-50 ${
                      order.paymentMethod === 'pay_later' ? 'border-[#9C8466] bg-[#FBF8F3]' : 'border-[#D1D5DB] hover:border-[#9C8466]'
                    }`}
                  >
                    <Banknote className="h-5 w-5 text-[#1E3A5F] mt-0.5" />
                    <div>
                      <p className="font-medium text-[#111827]">
                        Pay later (cash or check){order.paymentMethod === 'pay_later' ? ' — selected' : ''}
                      </p>
                      <p className="text-sm text-[#6B7280] whitespace-pre-wrap">
                        {data.payment.payLaterNote || 'Pay the organizer in person.'}
                      </p>
                    </div>
                  </button>
                )}
              </div>
            </>
          )}
        </Card>
      )}
    </div>
  )
}

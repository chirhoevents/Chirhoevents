'use client'

import { useState } from 'react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { CheckCircle, Clock, CreditCard, ExternalLink, Minus, Pizza, Plus, Receipt, Wallet } from 'lucide-react'

// DEMO: everything here is sample data kept in this page's state. Nothing is
// saved, charged or emailed.

const FLAVORS = [
  { id: 'cheese', name: 'Cheese', price: 10 },
  { id: 'pepperoni', name: 'Pepperoni', price: 12 },
  { id: 'sausage', name: 'Sausage & Peppers', price: 13 },
]

const money = (n: number) => `$${n.toFixed(2)}`

type PayMethod = 'card' | 'external' | 'pay_later'
type Status = 'unpaid' | 'paid'

export default function DemoPizzaPage() {
  const [quantities, setQuantities] = useState<Record<string, number>>({ cheese: 0, pepperoni: 0, sausage: 0 })
  const [notes, setNotes] = useState('')
  const [saved, setSaved] = useState<{ quantities: Record<string, number>; notes: string } | null>(null)
  const [method, setMethod] = useState<PayMethod | null>(null)
  const [status, setStatus] = useState<Status>('unpaid')
  const [showCard, setShowCard] = useState(false)
  const [cardNumber, setCardNumber] = useState('4242 4242 4242 4242')
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [changeText, setChangeText] = useState('')
  const [changeSent, setChangeSent] = useState(false)
  const [showReceipt, setShowReceipt] = useState(false)

  const totalPizzas = FLAVORS.reduce((t, f) => t + (quantities[f.id] || 0), 0)
  const totalAmount = FLAVORS.reduce((t, f) => t + (quantities[f.id] || 0) * f.price, 0)
  const savedPizzas = saved ? FLAVORS.reduce((t, f) => t + (saved.quantities[f.id] || 0), 0) : 0
  const savedAmount = saved ? FLAVORS.reduce((t, f) => t + (saved.quantities[f.id] || 0) * f.price, 0) : 0
  const dirty = saved
    ? JSON.stringify(saved.quantities) !== JSON.stringify(quantities) || saved.notes !== notes
    : totalPizzas > 0
  const canEdit = status === 'unpaid'

  const setQty = (id: string, v: number) =>
    setQuantities((q) => ({ ...q, [id]: Math.max(0, Math.min(500, Number.isFinite(v) ? v : 0)) }))

  const save = () => {
    if (totalPizzas === 0) {
      setSaved(null)
      setMethod(null)
      setMessage('Your order was removed.')
      return
    }
    setSaved({ quantities: { ...quantities }, notes })
    // Like the real thing, changing an order clears a card choice so the amount always matches
    if (method === 'card') setMethod(null)
    setShowCard(false)
    setMessage('Order saved. We emailed you a confirmation. (Demo: no email is sent.)')
  }

  const choose = (m: PayMethod) => {
    setMessage(null)
    if (m === 'card') {
      setShowCard(true)
      return
    }
    setMethod(m)
    setMessage(
      m === 'pay_later'
        ? 'Got it. You can pay later as described below.'
        : 'Got it. Use the link below to pay.'
    )
  }

  const payByCard = () => {
    setProcessing(true)
    setTimeout(() => {
      setProcessing(false)
      setShowCard(false)
      setMethod('card')
      setStatus('paid')
      setMessage('Payment received. Thank you! (Demo: nothing was charged.)')
    }, 900)
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
          <Pizza className="h-8 w-8 text-[#9C8466]" />
          Pizza Fundraiser
        </h1>
        <p className="text-sm text-[#6B7280] mt-2 flex items-center gap-1.5">
          <Clock className="h-4 w-4" />
          Orders close Jul 1, 2026, 11:59 PM
        </p>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
        <strong>Demo:</strong> this is how a group leader orders pizza. Try it: add pizzas, save, then pick a payment
        option. Nothing is saved or charged.
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">{message}</div>
      )}

      <Card className="p-5 bg-white border-[#D1D5DB] space-y-3">
        <p className="text-[#374151]">
          Pizza night supports St. Joseph School&apos;s mission trip fund. Order one box of pizzas for your whole group.
          Thank you for helping!
        </p>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#9C8466]">Pickup / delivery</p>
          <p className="text-[#374151]">Pick up Friday at 5:30 PM at the Main Hall kitchen door.</p>
        </div>
      </Card>

      {/* Order form */}
      <Card className="p-6 bg-white border-[#D1D5DB]">
        <h2 className="text-lg font-semibold text-[#1E3A5F] mb-4">Your group&apos;s order</h2>
        <div className="divide-y divide-[#E5E7EB]">
          {FLAVORS.map((f) => {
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
                    disabled={!canEdit || qty <= 0}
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
                    disabled={!canEdit}
                    onChange={(e) => setQty(f.id, parseInt(e.target.value, 10))}
                    className="w-16 h-10 text-center border border-[#D1D5DB] rounded-md disabled:bg-gray-50"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={`More ${f.name}`}
                    disabled={!canEdit || qty >= 500}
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
          <label className="text-sm font-medium text-[#374151]" htmlFor="demo-pizza-notes">
            Note for the organizer (optional)
          </label>
          <Textarea
            id="demo-pizza-notes"
            value={notes}
            disabled={!canEdit}
            placeholder="e.g. One of our chaperones needs a gluten-free option."
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1"
          />
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-4">
          <div>
            <p className="text-sm text-[#6B7280]">
              {totalPizzas} pizza{totalPizzas === 1 ? '' : 's'}
            </p>
            <p className="text-2xl font-bold text-[#1E3A5F]">{money(totalAmount)}</p>
          </div>
          {canEdit && (
            <Button
              onClick={save}
              disabled={!dirty}
              className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
            >
              {saved ? 'Update order' : 'Save order'}
            </Button>
          )}
        </div>
      </Card>

      {/* Payment */}
      {saved && !dirty && (
        <Card className="p-6 bg-white border-[#D1D5DB] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold text-[#1E3A5F]">Payment</h2>
            {status === 'paid' ? (
              <Badge className="bg-green-100 text-green-800 gap-1">
                <CheckCircle className="h-3.5 w-3.5" /> Paid
              </Badge>
            ) : (
              <Badge className="bg-amber-100 text-amber-800">Unpaid · {money(savedAmount)}</Badge>
            )}
          </div>

          {status === 'unpaid' && !showCard && (
            <div className="grid gap-3 sm:grid-cols-3">
              <button
                onClick={() => choose('card')}
                className="text-left rounded-lg border border-[#D1D5DB] p-4 hover:border-[#1E3A5F] transition-colors"
              >
                <CreditCard className="h-5 w-5 text-[#9C8466] mb-2" />
                <p className="font-medium text-[#1E3A5F]">Pay now by card</p>
                <p className="text-xs text-[#6B7280] mt-1">Secure checkout. Marked paid right away.</p>
              </button>
              <button
                onClick={() => choose('external')}
                className={`text-left rounded-lg border p-4 hover:border-[#1E3A5F] transition-colors ${
                  method === 'external' ? 'border-[#1E3A5F] bg-[#F9FAFB]' : 'border-[#D1D5DB]'
                }`}
              >
                <ExternalLink className="h-5 w-5 text-[#9C8466] mb-2" />
                <p className="font-medium text-[#1E3A5F]">Pay through a link</p>
                <p className="text-xs text-[#6B7280] mt-1">The school&apos;s own payment page.</p>
              </button>
              <button
                onClick={() => choose('pay_later')}
                className={`text-left rounded-lg border p-4 hover:border-[#1E3A5F] transition-colors ${
                  method === 'pay_later' ? 'border-[#1E3A5F] bg-[#F9FAFB]' : 'border-[#D1D5DB]'
                }`}
              >
                <Wallet className="h-5 w-5 text-[#9C8466] mb-2" />
                <p className="font-medium text-[#1E3A5F]">Pay later</p>
                <p className="text-xs text-[#6B7280] mt-1">Cash or check at pickup.</p>
              </button>
            </div>
          )}

          {status === 'unpaid' && showCard && (
            <div className="rounded-lg border border-[#E5E7EB] bg-[#F9FAFB] p-4 space-y-3 max-w-md">
              <p className="text-sm text-[#374151]">
                Pay <strong>{money(savedAmount)}</strong> by card
              </p>
              <Input value={cardNumber} onChange={(e) => setCardNumber(e.target.value)} aria-label="Card number" />
              <div className="flex gap-2">
                <Button
                  onClick={payByCard}
                  disabled={processing}
                  className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
                >
                  {processing ? 'Processing...' : `Pay ${money(savedAmount)}`}
                </Button>
                <Button variant="outline" onClick={() => setShowCard(false)} disabled={processing}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {status === 'unpaid' && method === 'external' && (
            <div className="rounded-lg border border-[#E5E7EB] p-4 text-sm text-[#374151] space-y-2">
              <p>Pay using the link below, then the organizer will mark your order paid.</p>
              <Button variant="outline" onClick={() => alert('Demo: this would open the school’s payment page.')}>
                <ExternalLink className="h-4 w-4 mr-2" /> Open payment page
              </Button>
              <p className="text-xs text-[#6B7280]">Note from the organizer: include your group name in the memo.</p>
            </div>
          )}

          {status === 'unpaid' && method === 'pay_later' && (
            <div className="rounded-lg border border-[#E5E7EB] p-4 text-sm text-[#374151] space-y-3">
              <p>Bring cash or a check made out to St. Joseph School when you pick up your pizzas.</p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setStatus('paid')
                  setMessage('Demo: this is what you see after the organizer marks your cash or check as received.')
                }}
              >
                Demo: organizer marked it paid
              </Button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <button
              onClick={() => setShowReceipt((v) => !v)}
              className="inline-flex items-center gap-1.5 text-sm text-[#1E3A5F] underline"
            >
              <Receipt className="h-4 w-4" /> {status === 'paid' ? 'Print receipt' : 'Print order summary'}
            </button>
          </div>

          {showReceipt && (
            <div className="rounded-lg border border-dashed border-[#9C8466] bg-white p-5 text-sm text-[#374151]">
              <p className="font-semibold text-[#1E3A5F] text-base">Pizza Fundraiser {status === 'paid' ? 'Receipt' : 'Order Summary'}</p>
              <p className="text-[#6B7280]">St. Mary&apos;s Youth Group · Summer Youth Retreat 2026</p>
              <table className="w-full mt-3">
                <tbody>
                  {FLAVORS.filter((f) => (saved.quantities[f.id] || 0) > 0).map((f) => (
                    <tr key={f.id} className="border-b border-[#F3F4F6]">
                      <td className="py-1">{f.name}</td>
                      <td className="py-1 text-right">
                        {saved.quantities[f.id]} × {money(f.price)}
                      </td>
                      <td className="py-1 text-right font-medium">{money(saved.quantities[f.id] * f.price)}</td>
                    </tr>
                  ))}
                  <tr>
                    <td className="pt-2 font-semibold" colSpan={2}>
                      Total ({savedPizzas} pizzas)
                    </td>
                    <td className="pt-2 text-right font-bold">{money(savedAmount)}</td>
                  </tr>
                </tbody>
              </table>
              <p className="mt-3">
                Status: <strong>{status === 'paid' ? 'PAID' : 'Unpaid'}</strong>
              </p>
              <p className="mt-2 text-xs text-[#6B7280]">
                Pizza is separate from your registration balance.
              </p>
            </div>
          )}
        </Card>
      )}

      {/* Locked order: ask the organizer for a change */}
      {saved && status === 'paid' && (
        <Card className="p-6 bg-white border-[#D1D5DB]">
          <h2 className="text-lg font-semibold text-[#1E3A5F] mb-1">Need to change your order?</h2>
          {changeSent ? (
            <p className="text-sm text-[#374151]">
              Request sent. The organizer will update your order and let you know. (Demo: no email is sent.)
            </p>
          ) : (
            <>
              <p className="text-sm text-[#6B7280] mb-3">
                Your order is paid, so changes go through the organizer. Tell them what you need.
              </p>
              <Textarea
                value={changeText}
                onChange={(e) => setChangeText(e.target.value)}
                placeholder="e.g. Please change 2 cheese to 2 pepperoni."
              />
              <Button
                onClick={() => setChangeSent(true)}
                disabled={!changeText.trim()}
                className="mt-3 bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
              >
                Send request
              </Button>
            </>
          )}
        </Card>
      )}

      {saved && (
        <button
          className="text-xs text-[#6B7280] underline"
          onClick={() => {
            setQuantities({ cheese: 0, pepperoni: 0, sausage: 0 })
            setNotes('')
            setSaved(null)
            setMethod(null)
            setStatus('unpaid')
            setShowCard(false)
            setMessage(null)
            setChangeSent(false)
            setChangeText('')
            setShowReceipt(false)
          }}
        >
          Reset demo
        </button>
      )}
    </div>
  )
}

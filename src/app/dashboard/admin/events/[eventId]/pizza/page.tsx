'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ArrowLeft, Loader2, Pizza, Plus, Trash2 } from 'lucide-react'
import PizzaOrdersPanel from '@/components/pizza/PizzaOrdersPanel'

interface Flavor {
  id?: string
  name: string
  price: string // '' = use the standard price
  isActive: boolean
}

interface Settings {
  enabled: boolean
  title: string
  note: string
  pickupInfo: string
  pricePerPizza: string
  orderDeadline: string // datetime-local value
  autoRemindDaysBefore: string // '' = off
  autoReminderSentAt: string | null
  cardEnabled: boolean
  externalPayEnabled: boolean
  externalPayUrl: string
  externalPayNote: string
  payLaterEnabled: boolean
  payLaterNote: string
  flavors: Flavor[]
}

const money = (n: number) => `$${n.toFixed(2)}`

function toLocalInput(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromApi(s: any): Settings {
  return {
    enabled: !!s.enabled,
    title: s.title || 'Pizza Fundraiser',
    note: s.note || '',
    pickupInfo: s.pickupInfo || '',
    pricePerPizza: s.pricePerPizza ? String(s.pricePerPizza) : '',
    orderDeadline: toLocalInput(s.orderDeadline),
    autoRemindDaysBefore: s.autoRemindDaysBefore ? String(s.autoRemindDaysBefore) : '',
    autoReminderSentAt: s.autoReminderSentAt ?? null,
    cardEnabled: !!s.cardEnabled,
    externalPayEnabled: !!s.externalPayEnabled,
    externalPayUrl: s.externalPayUrl || '',
    externalPayNote: s.externalPayNote || '',
    payLaterEnabled: s.payLaterEnabled !== false,
    payLaterNote: s.payLaterNote || '',
    flavors: (s.flavors || []).map((f: any) => ({
      id: f.id,
      name: f.name,
      price: f.price === null || f.price === undefined ? '' : String(f.price),
      isActive: f.isActive !== false,
    })),
  }
}

function Toggle({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}) {
  return (
    <label className="flex items-start gap-3 cursor-pointer">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-1 h-4 w-4 accent-[#1E3A5F]"
      />
      <span>
        <span className="font-medium text-[#111827]">{label}</span>
        {hint && <span className="block text-sm text-[#6B7280]">{hint}</span>}
      </span>
    </label>
  )
}

export default function PizzaFundraiserAdminPage() {
  const params = useParams()
  const eventId = params.eventId as string
  const { getToken } = useAuth()

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [eventName, setEventName] = useState('')
  const [stripeReady, setStripeReady] = useState(false)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [ordersRefresh, setOrdersRefresh] = useState(0)

  const authFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const token = await getToken()
      return fetch(url, {
        ...init,
        headers: {
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
    },
    [getToken]
  )

  useEffect(() => {
    ;(async () => {
      try {
        const res = await authFetch(`/api/admin/events/${eventId}/pizza`)
        if (res.ok) {
          const body = await res.json()
          setEventName(body.eventName)
          setStripeReady(!!body.stripeReady)
          setSettings(fromApi(body.settings))
        } else {
          setMessage({ type: 'error', text: 'Could not load the pizza fundraiser.' })
        }
      } finally {
        setLoading(false)
      }
    })()
  }, [authFetch, eventId])

  const update = (patch: Partial<Settings>) => setSettings((s) => (s ? { ...s, ...patch } : s))

  const updateFlavor = (index: number, patch: Partial<Flavor>) =>
    setSettings((s) => (s ? { ...s, flavors: s.flavors.map((f, i) => (i === index ? { ...f, ...patch } : f)) } : s))

  const save = async () => {
    if (!settings) return
    setSaving(true)
    setMessage(null)
    try {
      const res = await authFetch(`/api/admin/events/${eventId}/pizza`, {
        method: 'PUT',
        body: JSON.stringify({
          ...settings,
          pricePerPizza: settings.pricePerPizza === '' ? 0 : Number(settings.pricePerPizza),
          orderDeadline: settings.orderDeadline ? new Date(settings.orderDeadline).toISOString() : null,
          autoRemindDaysBefore: settings.autoRemindDaysBefore === '' ? null : Number(settings.autoRemindDaysBefore),
          flavors: settings.flavors.map((f) => ({
            id: f.id,
            name: f.name,
            price: f.price === '' ? null : Number(f.price),
            isActive: f.isActive,
          })),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not save.' })
        return
      }
      setSettings(fromApi(body.settings))
      setMessage({ type: 'ok', text: settings.enabled ? 'Saved. Group leaders can see the pizza form.' : 'Saved. Pizza ordering is off.' })
      setOrdersRefresh((n) => n + 1)
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-[#1E3A5F]" />
      </div>
    )
  }
  if (!settings) {
    return <div className="p-8 text-red-700">{message?.text || 'Something went wrong.'}</div>
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link
          href={`/dashboard/admin/events/${eventId}`}
          className="inline-flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#1E3A5F] mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Back to {eventName || 'event'}
        </Link>
        <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
          <Pizza className="h-8 w-8 text-[#9C8466]" /> Pizza Fundraiser
        </h1>
        <p className="text-[#6B7280] mt-1">
          Let group leaders order pizzas for their group from their portal. This is separate from registration fees, so
          it never changes a group&apos;s registration balance.
        </p>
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

      {/* Settings */}
      <Card>
        <CardHeader>
          <CardTitle>Order form</CardTitle>
          <CardDescription>What group leaders see when they order.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Toggle
            checked={settings.enabled}
            onChange={(v) => update({ enabled: v })}
            label="Pizza ordering is on"
            hint="When on, group leaders for this event see a Pizza Orders page and a card on their dashboard."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="pz-title">Title</Label>
              <Input id="pz-title" value={settings.title} onChange={(e) => update({ title: e.target.value })} maxLength={150} />
            </div>
            <div>
              <Label htmlFor="pz-price">Price per pizza ($)</Label>
              <Input
                id="pz-price"
                type="number"
                min="0"
                step="0.01"
                value={settings.pricePerPizza}
                onChange={(e) => update({ pricePerPizza: e.target.value })}
              />
            </div>
            <div>
              <Label htmlFor="pz-deadline">Order deadline (optional)</Label>
              <Input
                id="pz-deadline"
                type="datetime-local"
                value={settings.orderDeadline}
                onChange={(e) => update({ orderDeadline: e.target.value })}
              />
              <p className="text-xs text-[#6B7280] mt-1">Orders and changes close at this time, in your browser&apos;s time zone.</p>
            </div>
            <div>
              <Label htmlFor="pz-auto">Automatic reminder</Label>
              <select
                id="pz-auto"
                value={settings.autoRemindDaysBefore}
                disabled={!settings.orderDeadline}
                onChange={(e) => update({ autoRemindDaysBefore: e.target.value })}
                className="h-10 w-full rounded-md border border-[#D1D5DB] bg-white px-2 text-sm disabled:bg-gray-50"
              >
                <option value="">Off</option>
                {[1, 2, 3, 5, 7].map((d) => (
                  <option key={d} value={d}>
                    {d} day{d === 1 ? '' : 's'} before the deadline
                  </option>
                ))}
              </select>
              <p className="text-xs text-[#6B7280] mt-1">
                {!settings.orderDeadline
                  ? 'Set a deadline to turn this on.'
                  : settings.autoReminderSentAt
                    ? `Sent on ${new Date(settings.autoReminderSentAt).toLocaleString()}. Changing the deadline or timing sets it up to send again.`
                    : 'Emails groups that haven\'t ordered and groups with an unpaid order, once.'}
              </p>
            </div>
          </div>

          <div>
            <Label htmlFor="pz-note">Note to group leaders</Label>
            <Textarea
              id="pz-note"
              rows={3}
              value={settings.note}
              onChange={(e) => update({ note: e.target.value })}
              placeholder="e.g. All proceeds support St. Mary's School."
            />
          </div>
          <div>
            <Label htmlFor="pz-pickup">Pickup / delivery info</Label>
            <Textarea
              id="pz-pickup"
              rows={2}
              value={settings.pickupInfo}
              onChange={(e) => update({ pickupInfo: e.target.value })}
              placeholder="e.g. Pick up Saturday at 12:00 in the cafeteria."
            />
          </div>
        </CardContent>
      </Card>

      {/* Flavors */}
      <Card>
        <CardHeader>
          <CardTitle>Flavors</CardTitle>
          <CardDescription>
            Leave a flavor&apos;s price blank to use the standard price above. Uncheck &quot;Available&quot; to hide a
            flavor without losing past orders.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {settings.flavors.length === 0 && <p className="text-sm text-[#6B7280]">No flavors yet. Add Cheese, Pepperoni, and so on.</p>}
          {settings.flavors.map((f, i) => (
            <div key={f.id ?? `new-${i}`} className="flex flex-wrap items-center gap-3">
              <Input
                aria-label="Flavor name"
                className="flex-1 min-w-[160px]"
                placeholder="Flavor (e.g. Pepperoni)"
                value={f.name}
                maxLength={100}
                onChange={(e) => updateFlavor(i, { name: e.target.value })}
              />
              <Input
                aria-label="Flavor price"
                className="w-32"
                type="number"
                min="0"
                step="0.01"
                placeholder="Standard"
                value={f.price}
                onChange={(e) => updateFlavor(i, { price: e.target.value })}
              />
              <label className="flex items-center gap-2 text-sm text-[#374151]">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#1E3A5F]"
                  checked={f.isActive}
                  onChange={(e) => updateFlavor(i, { isActive: e.target.checked })}
                />
                Available
              </label>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remove flavor"
                onClick={() => update({ flavors: settings.flavors.filter((_, idx) => idx !== i) })}
              >
                <Trash2 className="h-4 w-4 text-red-600" />
              </Button>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            onClick={() => update({ flavors: [...settings.flavors, { name: '', price: '', isActive: true }] })}
          >
            <Plus className="h-4 w-4 mr-1" /> Add flavor
          </Button>
        </CardContent>
      </Card>

      {/* Payment options */}
      <Card>
        <CardHeader>
          <CardTitle>How groups can pay</CardTitle>
          <CardDescription>Turn on any mix. Group leaders pick one for their order.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Toggle
              checked={settings.cardEnabled}
              onChange={(v) => update({ cardEnabled: v })}
              label="Pay now by card"
              hint="Charged through your connected Stripe account, the same one used for registrations. The order is marked paid automatically."
            />
            {settings.cardEnabled && !stripeReady && (
              <p className="text-sm text-amber-700 ml-7">
                Stripe is not fully connected yet, so card payments cannot be turned on. Connect it in Settings first.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Toggle
              checked={settings.externalPayEnabled}
              onChange={(v) => update({ externalPayEnabled: v })}
              label="Pay on another site"
              hint="Send groups to a payment page you choose, such as the school's own checkout. You mark orders paid once you see the money."
            />
            {settings.externalPayEnabled && (
              <div className="ml-7 space-y-3">
                <div>
                  <Label htmlFor="pz-ext-url">Payment link</Label>
                  <Input
                    id="pz-ext-url"
                    type="url"
                    placeholder="https://"
                    value={settings.externalPayUrl}
                    onChange={(e) => update({ externalPayUrl: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="pz-ext-note">Instructions (optional)</Label>
                  <Textarea
                    id="pz-ext-note"
                    rows={2}
                    value={settings.externalPayNote}
                    onChange={(e) => update({ externalPayNote: e.target.value })}
                    placeholder="e.g. Enter your group name in the memo field."
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <Toggle
              checked={settings.payLaterEnabled}
              onChange={(v) => update({ payLaterEnabled: v })}
              label="Pay later (cash or check)"
              hint="Groups reserve their order now and pay you in person. You mark orders paid once you collect."
            />
            {settings.payLaterEnabled && (
              <div className="ml-7">
                <Label htmlFor="pz-later-note">Instructions (optional)</Label>
                <Textarea
                  id="pz-later-note"
                  rows={2}
                  value={settings.payLaterNote}
                  onChange={(e) => update({ payLaterNote: e.target.value })}
                  placeholder="e.g. Bring cash or a check payable to St. Mary's School when you pick up."
                />
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button onClick={save} disabled={saving} className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white">
          {saving ? 'Saving...' : 'Save pizza settings'}
        </Button>
      </div>

      {/* Orders, reports, reminders and refunds (shared with the Pizza Coordinator portal) */}
      <PizzaOrdersPanel
        eventId={eventId}
        printBase={`/coordinator/pizza/${eventId}`}
        canRefund
        refreshKey={ordersRefresh}
      />
    </div>
  )
}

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
import { Badge } from '@/components/ui/badge'
import { ArrowLeft, Download, Loader2, Mail, Pencil, Pizza, Plus, Printer, Trash2 } from 'lucide-react'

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
  cardEnabled: boolean
  externalPayEnabled: boolean
  externalPayUrl: string
  externalPayNote: string
  payLaterEnabled: boolean
  payLaterNote: string
  flavors: Flavor[]
}

interface OrderRow {
  id: string
  groupRegistrationId: string
  groupName: string
  parishName: string | null
  leaderName: string
  leaderEmail: string
  leaderPhone: string
  groupCancelled: boolean
  totalPizzas: number
  totalAmount: number
  paymentMethod: 'card' | 'external' | 'pay_later' | null
  paymentStatus: 'unpaid' | 'paid'
  paidAt: string | null
  notes: string | null
  adminNotes: string | null
  items: { flavorId: string | null; flavorName: string; quantity: number; unitPrice: number }[]
}

interface GroupRow {
  id: string
  groupName: string
  parishName: string | null
  leaderName: string
  leaderEmail: string
  leaderPhone: string
}

interface OrdersData {
  activeFlavors: { id: string; name: string; price: number }[]
  orders: OrderRow[]
  notOrdered: GroupRow[]
  totals: { orders: number; pizzas: number; amount: number; paid: number; outstanding: number }
  byFlavor: { flavorName: string; quantity: number; revenue: number }[]
  byMethod: { method: 'card' | 'external' | 'pay_later' | 'none'; orders: number; paid: number; unpaid: number }[]
}

type OrderFilter = 'all' | 'unpaid' | 'paid'

const METHOD_LABEL: Record<string, string> = {
  card: 'Card',
  external: 'Paying via link',
  pay_later: 'Pay later',
  none: 'No method chosen',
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
  const [orders, setOrders] = useState<OrdersData | null>(null)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [filter, setFilter] = useState<OrderFilter>('all')
  const [search, setSearch] = useState('')
  const [report, setReport] = useState('orders')
  const [reminderMessage, setReminderMessage] = useState('')
  const [reminding, setReminding] = useState<string | null>(null)
  // Add / edit an order for a group
  const [editor, setEditor] = useState<{ groupId: string; quantities: Record<string, number>; notes: string; notify: boolean } | null>(null)
  const [editorSaving, setEditorSaving] = useState(false)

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

  const loadOrders = useCallback(async () => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders`)
    if (res.ok) setOrders(await res.json())
  }, [authFetch, eventId])

  useEffect(() => {
    ;(async () => {
      try {
        const res = await authFetch(`/api/admin/events/${eventId}/pizza`)
        if (res.ok) {
          const body = await res.json()
          setEventName(body.eventName)
          setStripeReady(!!body.stripeReady)
          setSettings(fromApi(body.settings))
          await loadOrders()
        } else {
          setMessage({ type: 'error', text: 'Could not load the pizza fundraiser.' })
        }
      } finally {
        setLoading(false)
      }
    })()
  }, [authFetch, eventId, loadOrders])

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
      await loadOrders()
    } catch {
      setMessage({ type: 'error', text: 'Network error. Please try again.' })
    } finally {
      setSaving(false)
    }
  }

  const patchOrder = async (orderId: string, body: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      setMessage({ type: 'error', text: err.error || 'Could not update the order.' })
      return
    }
    await loadOrders()
  }

  const deleteOrder = async (order: OrderRow) => {
    if (!window.confirm(`Delete ${order.groupName}'s order of ${order.totalPizzas} pizza(s)?`)) return
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${order.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      setMessage({ type: 'error', text: err.error || 'Could not delete the order.' })
      return
    }
    await loadOrders()
  }

  const downloadCsv = async () => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders?format=csv&report=${report}`)
    if (!res.ok) {
      setMessage({ type: 'error', text: 'Could not export the report.' })
      return
    }
    const url = URL.createObjectURL(await res.blob())
    const a = document.createElement('a')
    a.href = url
    a.download = `pizza-${report.replace('_', '-')}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const sendReminders = async (audience: 'unpaid' | 'not_ordered') => {
    setReminding(audience)
    setMessage(null)
    try {
      const count = await authFetch(`/api/admin/events/${eventId}/pizza/remind`, {
        method: 'POST',
        body: JSON.stringify({ audience, dryRun: true }),
      })
      const countBody = await count.json().catch(() => ({}))
      if (!count.ok) {
        setMessage({ type: 'error', text: countBody.error || 'Could not send reminders.' })
        return
      }
      if (!countBody.recipients) {
        setMessage({ type: 'ok', text: audience === 'unpaid' ? 'Nobody has an unpaid order.' : 'Every group has already ordered.' })
        return
      }
      const who = audience === 'unpaid' ? 'group leaders with an unpaid order' : 'group leaders who have not ordered'
      if (!window.confirm(`Email ${countBody.recipients} ${who}?`)) return
      const res = await authFetch(`/api/admin/events/${eventId}/pizza/remind`, {
        method: 'POST',
        body: JSON.stringify({ audience, message: reminderMessage }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not send reminders.' })
        return
      }
      setMessage({
        type: body.failed ? 'error' : 'ok',
        text: `Sent ${body.sent} reminder${body.sent === 1 ? '' : 's'}${body.failed ? `; ${body.failed} could not be sent` : ''}.`,
      })
    } finally {
      setReminding(null)
    }
  }

  const openEditor = (groupId: string, existing?: OrderRow) => {
    const quantities: Record<string, number> = {}
    for (const i of existing?.items ?? []) if (i.flavorId) quantities[i.flavorId] = i.quantity
    setEditor({ groupId, quantities, notes: existing?.notes ?? '', notify: false })
    setTimeout(() => document.getElementById('pz-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }

  const saveEditor = async () => {
    if (!editor || !orders) return
    setEditorSaving(true)
    setMessage(null)
    try {
      const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders`, {
        method: 'POST',
        body: JSON.stringify({
          groupRegistrationId: editor.groupId,
          notes: editor.notes,
          notify: editor.notify,
          items: orders.activeFlavors.map((f) => ({ flavorId: f.id, quantity: editor.quantities[f.id] || 0 })),
        }),
      })
      const body = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMessage({ type: 'error', text: body.error || 'Could not save the order.' })
        return
      }
      setEditor(null)
      setMessage({ type: 'ok', text: 'Order saved.' })
      await loadOrders()
    } finally {
      setEditorSaving(false)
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

      {/* Orders */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Orders &amp; reports</CardTitle>
              <CardDescription>One order per group. Totals leave out cancelled registrations.</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/dashboard/admin/events/${eventId}/pizza/print`} target="_blank">
                <Button variant="outline">
                  <Printer className="h-4 w-4 mr-2" /> Print sheets
                </Button>
              </Link>
              <select
                aria-label="Report"
                value={report}
                onChange={(e) => setReport(e.target.value)}
                className="h-10 rounded-md border border-[#D1D5DB] bg-white px-2 text-sm"
              >
                <option value="orders">All orders (CSV)</option>
                <option value="unpaid">Unpaid orders (CSV)</option>
                <option value="not_ordered">Groups not ordered (CSV)</option>
                <option value="flavors">Pizzas by flavor (CSV)</option>
              </select>
              <Button variant="outline" onClick={downloadCsv}>
                <Download className="h-4 w-4 mr-2" /> Download
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          {orders && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                ['Orders', String(orders.totals.orders)],
                ['Pizzas', String(orders.totals.pizzas)],
                ['Collected', money(orders.totals.paid)],
                ['Still owed', money(orders.totals.outstanding)],
              ].map(([label, value]) => (
                <div key={label} className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-3">
                  <p className="text-xs text-[#6B7280]">{label}</p>
                  <p className="text-xl font-bold text-[#1E3A5F]">{value}</p>
                </div>
              ))}
            </div>
          )}

          {orders && orders.byFlavor.length > 0 && (
            <div>
              <p className="text-sm font-medium text-[#374151] mb-2">Pizzas to order, by flavor</p>
              <div className="flex flex-wrap gap-2">
                {orders.byFlavor.map((b) => (
                  <Badge key={b.flavorName} variant="outline" className="text-sm">
                    {b.flavorName}: {b.quantity}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {orders && orders.byMethod.length > 0 && (
            <div>
              <p className="text-sm font-medium text-[#374151] mb-2">Where the money is</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {orders.byMethod.map((m) => (
                  <div key={m.method} className="flex items-center justify-between rounded-lg border border-[#E5E7EB] px-3 py-2 text-sm">
                    <span>
                      {METHOD_LABEL[m.method]} <span className="text-[#6B7280]">({m.orders})</span>
                    </span>
                    <span>
                      <span className="text-green-700">{money(m.paid)} paid</span>
                      {m.unpaid > 0 && <span className="text-amber-700"> · {money(m.unpaid)} due</span>}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reminders */}
          <div className="rounded-lg border border-[#E5E7EB] p-4 space-y-3">
            <p className="text-sm font-medium text-[#374151]">Send a reminder email</p>
            <Textarea
              rows={2}
              value={reminderMessage}
              onChange={(e) => setReminderMessage(e.target.value)}
              maxLength={1500}
              placeholder="Optional message to include, e.g. Orders close Friday at noon."
            />
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={reminding !== null || !settings.enabled}
                onClick={() => sendReminders('not_ordered')}
              >
                <Mail className="h-4 w-4 mr-2" />
                {reminding === 'not_ordered' ? 'Working...' : `Groups that haven't ordered${orders ? ` (${orders.notOrdered.length})` : ''}`}
              </Button>
              <Button variant="outline" disabled={reminding !== null || !settings.enabled} onClick={() => sendReminders('unpaid')}>
                <Mail className="h-4 w-4 mr-2" />
                {reminding === 'unpaid' ? 'Working...' : 'Unpaid orders'}
              </Button>
            </div>
            <p className="text-xs text-[#6B7280]">You will be asked to confirm how many people will be emailed before anything is sent.</p>
          </div>

          {/* Add / edit an order for a group */}
          {orders && (
            <div id="pz-editor" className="rounded-lg border border-[#E5E7EB] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-[#374151]">Add or change an order for a group</p>
                {!editor && (
                  <select
                    aria-label="Choose a group"
                    value=""
                    onChange={(e) => {
                      const id = e.target.value
                      if (!id) return
                      openEditor(id, orders.orders.find((o) => o.groupRegistrationId === id))
                    }}
                    className="h-10 rounded-md border border-[#D1D5DB] bg-white px-2 text-sm max-w-xs"
                  >
                    <option value="">Choose a group...</option>
                    {orders.notOrdered.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.groupName} (no order)
                      </option>
                    ))}
                    {orders.orders
                      .filter((o) => !o.groupCancelled)
                      .map((o) => (
                        <option key={o.id} value={o.groupRegistrationId}>
                          {o.groupName} (edit order)
                        </option>
                      ))}
                  </select>
                )}
              </div>
              {editor && (
                <div className="space-y-3">
                  <p className="font-medium text-[#1E3A5F]">
                    {[...orders.notOrdered, ...orders.orders.map((o) => ({ id: o.groupRegistrationId, groupName: o.groupName }))].find(
                      (g) => g.id === editor.groupId
                    )?.groupName}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {orders.activeFlavors.map((f) => (
                      <label key={f.id} className="flex items-center justify-between gap-3 rounded-md border border-[#E5E7EB] px-3 py-2 text-sm">
                        <span>
                          {f.name} <span className="text-[#6B7280]">{money(f.price)}</span>
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={editor.quantities[f.id] || 0}
                          onChange={(e) =>
                            setEditor({
                              ...editor,
                              quantities: { ...editor.quantities, [f.id]: Math.max(0, parseInt(e.target.value, 10) || 0) },
                            })
                          }
                          className="w-20 h-9 text-center border border-[#D1D5DB] rounded-md"
                        />
                      </label>
                    ))}
                  </div>
                  <Textarea
                    rows={2}
                    value={editor.notes}
                    onChange={(e) => setEditor({ ...editor, notes: e.target.value })}
                    placeholder="Note on the order (optional)"
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[#1E3A5F]"
                      checked={editor.notify}
                      onChange={(e) => setEditor({ ...editor, notify: e.target.checked })}
                    />
                    Email the group leader a confirmation
                  </label>
                  <div className="flex gap-2">
                    <Button onClick={saveEditor} disabled={editorSaving} className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white">
                      {editorSaving ? 'Saving...' : 'Save order'}
                    </Button>
                    <Button variant="outline" onClick={() => setEditor(null)} disabled={editorSaving}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Orders table */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'unpaid', 'paid'] as OrderFilter[]).map((f) => (
                <Button
                  key={f}
                  size="sm"
                  variant={filter === f ? 'default' : 'outline'}
                  className={filter === f ? 'bg-[#1E3A5F] text-white hover:bg-[#1E3A5F]/90' : ''}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all' ? 'All' : f === 'unpaid' ? 'Unpaid' : 'Paid'}
                </Button>
              ))}
              <Input
                aria-label="Search orders"
                className="max-w-xs h-9"
                placeholder="Search group or leader"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            {(() => {
              const q = search.trim().toLowerCase()
              const shown = (orders?.orders ?? []).filter(
                (o) =>
                  (filter === 'all' || (filter === 'paid' ? o.paymentStatus === 'paid' : o.paymentStatus !== 'paid')) &&
                  (!q || `${o.groupName} ${o.leaderName} ${o.leaderEmail}`.toLowerCase().includes(q))
              )
              if (shown.length === 0) {
                return <p className="text-sm text-[#6B7280]">{orders && orders.orders.length > 0 ? 'No orders match.' : 'No orders yet.'}</p>
              }
              return (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-[#6B7280] border-b border-[#E5E7EB]">
                        <th className="py-2 pr-3 font-medium">Group</th>
                        <th className="py-2 pr-3 font-medium">Order</th>
                        <th className="py-2 pr-3 font-medium">Total</th>
                        <th className="py-2 pr-3 font-medium">Payment</th>
                        <th className="py-2 font-medium" />
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((o) => (
                        <tr key={o.id} className="border-b border-[#F3F4F6] align-top">
                          <td className="py-3 pr-3">
                            <p className="font-medium text-[#111827]">
                              {o.groupName}
                              {o.groupCancelled && <span className="ml-2 text-xs text-red-600">(registration cancelled)</span>}
                            </p>
                            <p className="text-xs text-[#6B7280]">
                              {o.leaderName} · {o.leaderEmail}
                            </p>
                            {o.notes && <p className="text-xs text-[#374151] mt-1 italic">&ldquo;{o.notes}&rdquo;</p>}
                          </td>
                          <td className="py-3 pr-3">
                            {o.items.map((i) => (
                              <p key={i.flavorName}>
                                {i.quantity} × {i.flavorName}
                              </p>
                            ))}
                          </td>
                          <td className="py-3 pr-3 whitespace-nowrap">
                            {money(o.totalAmount)}
                            <p className="text-xs text-[#6B7280]">{o.totalPizzas} pizzas</p>
                          </td>
                          <td className="py-3 pr-3">
                            <Badge className={o.paymentStatus === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}>
                              {o.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                            </Badge>
                            <p className="text-xs text-[#6B7280] mt-1">{METHOD_LABEL[o.paymentMethod ?? 'none']}</p>
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            {!o.groupCancelled && (
                              <Button size="sm" variant="ghost" aria-label="Edit order" onClick={() => openEditor(o.groupRegistrationId, o)}>
                                <Pencil className="h-4 w-4" />
                              </Button>
                            )}
                            {o.paymentStatus === 'paid' ? (
                              o.paymentMethod !== 'card' && (
                                <Button size="sm" variant="outline" onClick={() => patchOrder(o.id, { paymentStatus: 'unpaid' })}>
                                  Mark unpaid
                                </Button>
                              )
                            ) : (
                              <Button size="sm" variant="outline" onClick={() => patchOrder(o.id, { paymentStatus: 'paid' })}>
                                Mark paid
                              </Button>
                            )}
                            <Button size="sm" variant="ghost" aria-label="Delete order" onClick={() => deleteOrder(o)}>
                              <Trash2 className="h-4 w-4 text-red-600" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            })()}
          </div>

          {/* Groups with no order */}
          {orders && orders.notOrdered.length > 0 && (
            <div>
              <p className="text-sm font-medium text-[#374151] mb-2">Haven&apos;t ordered yet ({orders.notOrdered.length})</p>
              <div className="divide-y divide-[#F3F4F6] rounded-lg border border-[#E5E7EB]">
                {orders.notOrdered.map((g) => (
                  <div key={g.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span>
                      <span className="font-medium text-[#111827]">{g.groupName}</span>
                      <span className="text-[#6B7280]"> · {g.leaderName} · {g.leaderEmail}</span>
                    </span>
                    <Button size="sm" variant="outline" onClick={() => openEditor(g.id)}>
                      Enter order
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

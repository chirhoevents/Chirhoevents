'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { AlertCircle, Download, Mail, PackageCheck, Pencil, Printer, RotateCcw, Trash2 } from 'lucide-react'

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
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  paidAt: string | null
  refundedAmount: number
  changeRequestedAt: string | null
  changeRequestNote: string | null
  packedAt?: string | null
  pickedUpAt?: string | null
  collected: number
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
  enabled: boolean
  eventName: string
  activeFlavors: { id: string; name: string; price: number }[]
  orders: OrderRow[]
  notOrdered: GroupRow[]
  totals: {
    orders: number
    pizzas: number
    amount: number
    paid: number
    refunded: number
    outstanding: number
    changeRequests: number
    packed?: number
    pickedUp?: number
  }
  byFlavor: { flavorName: string; quantity: number; revenue: number }[]
  byMethod: { method: 'card' | 'external' | 'pay_later' | 'none'; orders: number; paid: number; unpaid: number }[]
}

type OrderFilter = 'all' | 'unpaid' | 'paid' | 'changes'

const METHOD_LABEL: Record<string, string> = {
  card: 'Card',
  external: 'Paying via link',
  pay_later: 'Pay later',
  none: 'No method chosen',
}

const money = (n: number) => `$${n.toFixed(2)}`

/**
 * The pizza orders screen: totals, reports, reminders, entering or changing an
 * order for a group, marking paid, and refunds. Used by the org admin page and
 * by the Pizza Coordinator portal. Server routes enforce who may do what; the
 * flags here only hide buttons people can't use.
 */
export default function PizzaOrdersPanel({
  eventId,
  printBase,
  canRefund = false,
  refreshKey = 0,
  onLoaded,
}: {
  eventId: string
  printBase: string
  canRefund?: boolean
  refreshKey?: number
  onLoaded?: (info: { eventName: string; enabled: boolean }) => void
}) {
  const { getToken } = useAuth()
  const [orders, setOrders] = useState<OrdersData | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null)
  const [filter, setFilter] = useState<OrderFilter>('all')
  const [search, setSearch] = useState('')
  const [report, setReport] = useState('orders')
  const [reminderMessage, setReminderMessage] = useState('')
  const [reminding, setReminding] = useState<string | null>(null)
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

  const load = useCallback(async () => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders`)
    if (res.ok) {
      const body: OrdersData = await res.json()
      setOrders(body)
      onLoaded?.({ eventName: body.eventName, enabled: body.enabled })
    } else if (res.status === 403) {
      setMessage({ type: 'error', text: 'You do not have access to the pizza orders for this event.' })
    } else {
      setMessage({ type: 'error', text: 'Could not load the pizza orders.' })
    }
    setLoading(false)
  }, [authFetch, eventId, onLoaded])

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventId, refreshKey])

  const apiError = async (res: Response, fallback: string) => {
    const body = await res.json().catch(() => ({}))
    setMessage({ type: 'error', text: body.error || fallback })
  }

  const patchOrder = async (orderId: string, body: Record<string, unknown>) => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    if (!res.ok) return apiError(res, 'Could not update the order.')
    await load()
  }

  const deleteOrder = async (order: OrderRow) => {
    if (!window.confirm(`Delete ${order.groupName}'s order of ${order.totalPizzas} pizza(s)?`)) return
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${order.id}`, { method: 'DELETE' })
    if (!res.ok) return apiError(res, 'Could not delete the order.')
    await load()
  }

  const refundOrder = async (order: OrderRow) => {
    const remaining = Math.round((order.totalAmount - order.refundedAmount) * 100) / 100
    const answer = window.prompt(
      `Refund how much to ${order.groupName}'s card? (up to ${money(remaining)}, leave as is for a full refund)`,
      remaining.toFixed(2)
    )
    if (answer === null) return
    const amount = Number(answer)
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      setMessage({ type: 'error', text: `Enter an amount between $0.01 and ${money(remaining)}.` })
      return
    }
    if (!window.confirm(`Refund ${money(amount)} to ${order.groupName}'s card? This cannot be undone.`)) return
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${order.id}/refund`, {
      method: 'POST',
      body: JSON.stringify({ amount }),
    })
    if (!res.ok) return apiError(res, 'The refund did not go through.')
    setMessage({ type: 'ok', text: `Refunded ${money(amount)}.` })
    await load()
  }

  const downloadCsv = async () => {
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders?format=csv&report=${report}`)
    if (!res.ok) return apiError(res, 'Could not export the report.')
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
      if (!res.ok) return apiError(res, 'Could not save the order.')
      setEditor(null)
      setMessage({ type: 'ok', text: 'Order saved.' })
      await load()
    } finally {
      setEditorSaving(false)
    }
  }

  if (loading) return <p className="text-sm text-[#6B7280]">Loading orders...</p>

  const q = search.trim().toLowerCase()
  const shown = (orders?.orders ?? []).filter((o) => {
    const matchesFilter =
      filter === 'all' ||
      (filter === 'unpaid' && o.paymentStatus === 'unpaid') ||
      (filter === 'paid' && o.paymentStatus !== 'unpaid') ||
      (filter === 'changes' && !!o.changeRequestedAt)
    return matchesFilter && (!q || `${o.groupName} ${o.leaderName} ${o.leaderEmail}`.toLowerCase().includes(q))
  })
  const editorGroupName = editor
    ? [...(orders?.notOrdered ?? []), ...(orders?.orders ?? []).map((o) => ({ id: o.groupRegistrationId, groupName: o.groupName }))].find(
        (g) => g.id === editor.groupId
      )?.groupName
    : ''

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle>Orders &amp; reports</CardTitle>
            <CardDescription>One order per group. Totals leave out cancelled registrations.</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`${printBase}/pickup`}>
              <Button>
                <PackageCheck className="h-4 w-4 mr-2" /> Pack &amp; pickup
              </Button>
            </Link>
            <Link href={`${printBase}/print`} target="_blank">
              <Button variant="outline">
                <Printer className="h-4 w-4 mr-2" /> Pack list &amp; slips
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
        {message && (
          <div
            className={`rounded-lg border p-3 text-sm ${
              message.type === 'ok' ? 'bg-green-50 border-green-200 text-green-800' : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {message.text}
          </div>
        )}

        {orders && orders.totals.changeRequests > 0 && (
          <button
            type="button"
            onClick={() => setFilter('changes')}
            className="w-full flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-left text-sm text-amber-900"
          >
            <AlertCircle className="h-4 w-4" />
            {orders.totals.changeRequests} group{orders.totals.changeRequests === 1 ? '' : 's'} asked for a change to their order. Click to review.
          </button>
        )}

        {orders && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              ['Orders', String(orders.totals.orders)],
              ['Pizzas', String(orders.totals.pizzas)],
              ['Collected', money(orders.totals.paid)],
              ['Still owed', money(orders.totals.outstanding)],
              ['Picked up', `${orders.totals.pickedUp ?? 0} of ${orders.totals.orders}`],
            ].map(([label, value]) => (
              <div key={label} className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-lg p-3">
                <p className="text-xs text-[#6B7280]">{label}</p>
                <p className="text-xl font-bold text-[#1E3A5F]">{value}</p>
              </div>
            ))}
          </div>
        )}
        {orders && orders.totals.refunded > 0 && (
          <p className="text-sm text-[#6B7280]">{money(orders.totals.refunded)} has been refunded (already taken out of Collected).</p>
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
        {orders?.enabled && (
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
              <Button variant="outline" disabled={reminding !== null} onClick={() => sendReminders('not_ordered')}>
                <Mail className="h-4 w-4 mr-2" />
                {reminding === 'not_ordered' ? 'Working...' : `Groups that haven't ordered (${orders.notOrdered.length})`}
              </Button>
              <Button variant="outline" disabled={reminding !== null} onClick={() => sendReminders('unpaid')}>
                <Mail className="h-4 w-4 mr-2" />
                {reminding === 'unpaid' ? 'Working...' : 'Unpaid orders'}
              </Button>
            </div>
            <p className="text-xs text-[#6B7280]">You will be asked to confirm how many people will be emailed before anything is sent.</p>
          </div>
        )}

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
                <p className="font-medium text-[#1E3A5F]">{editorGroupName}</p>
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
            {(['all', 'unpaid', 'paid', 'changes'] as OrderFilter[]).map((f) => (
              <Button
                key={f}
                size="sm"
                variant={filter === f ? 'default' : 'outline'}
                className={filter === f ? 'bg-[#1E3A5F] text-white hover:bg-[#1E3A5F]/90' : ''}
                onClick={() => setFilter(f)}
              >
                {f === 'all' ? 'All' : f === 'unpaid' ? 'Unpaid' : f === 'paid' ? 'Paid' : 'Change requested'}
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

          {shown.length === 0 ? (
            <p className="text-sm text-[#6B7280]">{orders && orders.orders.length > 0 ? 'No orders match.' : 'No orders yet.'}</p>
          ) : (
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
                    <tr key={o.id} className={`border-b border-[#F3F4F6] align-top ${o.changeRequestedAt ? 'bg-amber-50' : ''}`}>
                      <td className="py-3 pr-3">
                        <p className="font-medium text-[#111827]">
                          {o.groupName}
                          {o.groupCancelled && <span className="ml-2 text-xs text-red-600">(registration cancelled)</span>}
                        </p>
                        <p className="text-xs text-[#6B7280]">
                          {o.leaderName} · {o.leaderEmail}
                        </p>
                        {(o.pickedUpAt || o.packedAt) && (
                          <p className="text-xs mt-1 text-green-700">{o.pickedUpAt ? 'Picked up' : 'Packed'}</p>
                        )}
                        {o.notes && <p className="text-xs text-[#374151] mt-1 italic">&ldquo;{o.notes}&rdquo;</p>}
                        {o.changeRequestedAt && (
                          <div className="mt-2 text-xs text-amber-900">
                            <p className="font-semibold">Asked for a change:</p>
                            <p className="whitespace-pre-wrap">{o.changeRequestNote || '(no message)'}</p>
                            <button
                              type="button"
                              className="mt-1 underline"
                              onClick={() => patchOrder(o.id, { clearChangeRequest: true })}
                            >
                              Mark handled
                            </button>
                          </div>
                        )}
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
                        {o.refundedAmount > 0 && <p className="text-xs text-red-700">{money(o.refundedAmount)} refunded</p>}
                      </td>
                      <td className="py-3 pr-3">
                        <Badge
                          className={
                            o.paymentStatus === 'paid'
                              ? 'bg-green-100 text-green-800'
                              : o.paymentStatus === 'refunded'
                                ? 'bg-gray-200 text-gray-700'
                                : 'bg-amber-100 text-amber-800'
                          }
                        >
                          {o.paymentStatus === 'paid' ? 'Paid' : o.paymentStatus === 'refunded' ? 'Refunded' : 'Unpaid'}
                        </Badge>
                        <p className="text-xs text-[#6B7280] mt-1">{METHOD_LABEL[o.paymentMethod ?? 'none']}</p>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <Link href={`${printBase}/print?order=${o.id}`} target="_blank" aria-label="Print slip">
                          <Button size="sm" variant="ghost" aria-label="Print this group's slip">
                            <Printer className="h-4 w-4" />
                          </Button>
                        </Link>
                        {!o.groupCancelled && (
                          <Button size="sm" variant="ghost" aria-label="Edit order" onClick={() => openEditor(o.groupRegistrationId, o)}>
                            <Pencil className="h-4 w-4" />
                          </Button>
                        )}
                        {o.paymentStatus === 'unpaid' && (
                          <Button size="sm" variant="outline" onClick={() => patchOrder(o.id, { paymentStatus: 'paid' })}>
                            Mark paid
                          </Button>
                        )}
                        {o.paymentStatus === 'paid' && o.paymentMethod !== 'card' && (
                          <Button size="sm" variant="outline" onClick={() => patchOrder(o.id, { paymentStatus: 'unpaid' })}>
                            Mark unpaid
                          </Button>
                        )}
                        {canRefund && o.paymentStatus === 'paid' && o.paymentMethod === 'card' && (
                          <Button size="sm" variant="outline" onClick={() => refundOrder(o)}>
                            <RotateCcw className="h-3.5 w-3.5 mr-1" /> Refund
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
          )}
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
                    <span className="text-[#6B7280]">
                      {' '}
                      · {g.leaderName} · {g.leaderEmail}
                    </span>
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
  )
}

'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { ArrowLeft, Check, Loader2, PackageCheck, Pizza, Printer, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

interface Order {
  id: string
  groupName: string
  parishName: string | null
  leaderName: string
  leaderPhone: string
  groupCancelled: boolean
  totalPizzas: number
  totalAmount: number
  paymentMethod: 'card' | 'external' | 'pay_later' | null
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  packedAt: string | null
  pickedUpAt: string | null
  notes: string | null
  adminNotes: string | null
  items: { flavorName: string; quantity: number }[]
}

type Tab = 'pack' | 'ready' | 'done' | 'all'

const money = (n: number) => `$${n.toFixed(2)}`

/**
 * Hands-on pickup screen for the Pizza Coordinator: no printing needed.
 * Tap Packed while filling boxes, tap Picked up at hand-over, and collect
 * cash/check with Mark paid for groups that chose to pay later.
 */
export default function PizzaPickupPage() {
  const { eventId } = useParams() as { eventId: string }
  const { getToken } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [eventName, setEventName] = useState('')
  const [pickupInfo, setPickupInfo] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('pack')
  const [search, setSearch] = useState('')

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
    if (!res.ok) {
      setError(res.status === 403 ? 'You do not have access to the pizza orders for this event.' : 'Could not load the orders.')
      setLoading(false)
      return
    }
    const body = await res.json()
    setOrders(body.orders as Order[])
    setEventName(body.eventName || '')
    setPickupInfo(body.pickupInfo || null)
    setError(null)
    setLoading(false)
  }, [authFetch, eventId])

  useEffect(() => {
    load()
  }, [load])

  const update = async (orderId: string, patch: Record<string, unknown>) => {
    setBusy(orderId)
    const res = await authFetch(`/api/admin/events/${eventId}/pizza/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    })
    if (!res.ok) {
      const b = await res.json().catch(() => ({}))
      setError(b.error || 'That did not save. Please try again.')
    } else {
      setError(null)
      await load()
    }
    setBusy(null)
  }

  // Orders that still need handling: refunded orders and cancelled groups are left out
  const live = useMemo(
    () => orders.filter((o) => !o.groupCancelled && o.paymentStatus !== 'refunded'),
    [orders]
  )

  const counts = useMemo(
    () => ({
      pack: live.filter((o) => !o.packedAt).length,
      ready: live.filter((o) => o.packedAt && !o.pickedUpAt).length,
      done: live.filter((o) => o.pickedUpAt).length,
      all: live.length,
    }),
    [live]
  )

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    return live
      .filter((o) => {
        if (tab === 'pack') return !o.packedAt
        if (tab === 'ready') return !!o.packedAt && !o.pickedUpAt
        if (tab === 'done') return !!o.pickedUpAt
        return true
      })
      .filter(
        (o) =>
          !q ||
          o.groupName.toLowerCase().includes(q) ||
          (o.parishName || '').toLowerCase().includes(q) ||
          o.leaderName.toLowerCase().includes(q)
      )
      .sort((a, b) => a.groupName.localeCompare(b.groupName))
  }, [live, tab, search])

  const tabs: { key: Tab; label: string }[] = [
    { key: 'pack', label: 'To pack' },
    { key: 'ready', label: 'Ready for pickup' },
    { key: 'done', label: 'Picked up' },
    { key: 'all', label: 'All' },
  ]

  return (
    <div className="max-w-3xl space-y-5">
      <div>
        <Link
          href={`/coordinator/pizza/${eventId}`}
          className="inline-flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#1E3A5F] mb-2"
        >
          <ArrowLeft className="h-4 w-4" /> Orders &amp; reports
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
              <Pizza className="h-8 w-8 text-[#9C8466]" /> Pack &amp; pickup
            </h1>
            {eventName && <p className="text-[#6B7280] mt-1">{eventName}</p>}
          </div>
          <Link href={`/coordinator/pizza/${eventId}/print`} target="_blank">
            <Button variant="outline" size="sm">
              <Printer className="h-4 w-4 mr-2" /> Print pack list (optional)
            </Button>
          </Link>
        </div>
        {pickupInfo && <p className="mt-2 text-sm text-[#6B7280]">Pickup: {pickupInfo}</p>}
      </div>

      {error && <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}

      {loading ? (
        <div className="flex items-center gap-2 text-[#6B7280]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading…
        </div>
      ) : (
        <>
          <div className="rounded-lg bg-white border border-[#E5E7EB] p-4">
            <div className="flex justify-between text-sm mb-2">
              <span className="font-medium text-[#1E3A5F]">
                {counts.done} of {counts.all} picked up
              </span>
              <span className="text-[#6B7280]">{counts.ready} packed and waiting</span>
            </div>
            <div className="h-2 rounded bg-[#E5E7EB] overflow-hidden">
              <div
                className="h-full bg-green-600"
                style={{ width: counts.all ? `${Math.round((counts.done / counts.all) * 100)}%` : '0%' }}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`rounded-full px-4 py-2 text-sm font-medium border ${
                  tab === t.key
                    ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]'
                    : 'bg-white text-[#1E3A5F] border-[#D1D5DB]'
                }`}
              >
                {t.label} ({counts[t.key]})
              </button>
            ))}
          </div>

          <Input
            placeholder="Search group, parish or leader"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search orders"
          />

          {shown.length === 0 ? (
            <p className="text-center text-[#6B7280] py-10">
              {live.length === 0 ? 'No orders yet.' : 'Nothing here.'}
            </p>
          ) : (
            <ul className="space-y-3">
              {shown.map((o) => {
                const owes = o.paymentStatus === 'paid' ? 0 : o.totalAmount
                const working = busy === o.id
                return (
                  <li key={o.id} className="rounded-lg border border-[#E5E7EB] bg-white p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-[#1E3A5F] text-lg">{o.groupName}</p>
                        <p className="text-sm text-[#6B7280]">
                          {[o.parishName, o.leaderName, o.leaderPhone].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-2xl font-bold text-[#1E3A5F]">{o.totalPizzas} pizzas</p>
                        {owes > 0 ? (
                          <Badge className="bg-amber-100 text-amber-900">Owes {money(owes)}</Badge>
                        ) : (
                          <Badge className="bg-green-100 text-green-800">Paid</Badge>
                        )}
                      </div>
                    </div>

                    <ul className="text-sm text-gray-800 grid grid-cols-1 sm:grid-cols-2 gap-x-6">
                      {o.items.map((i) => (
                        <li key={i.flavorName} className="flex justify-between border-b border-[#F3F4F6] py-1">
                          <span>{i.flavorName}</span>
                          <span className="font-semibold">{i.quantity}</span>
                        </li>
                      ))}
                    </ul>
                    {(o.notes || o.adminNotes) && (
                      <p className="text-sm text-gray-600">{[o.notes, o.adminNotes].filter(Boolean).join(' · ')}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      {o.pickedUpAt ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-sm text-green-700 font-medium">
                            <Check className="h-4 w-4" /> Picked up {new Date(o.pickedUpAt).toLocaleString()}
                          </span>
                          <Button size="sm" variant="ghost" disabled={working} onClick={() => update(o.id, { pickedUp: false })}>
                            <Undo2 className="h-4 w-4 mr-1" /> Undo
                          </Button>
                        </>
                      ) : (
                        <>
                          {owes > 0 && o.paymentMethod !== 'card' && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={working}
                              onClick={() => update(o.id, { paymentStatus: 'paid' })}
                            >
                              Mark {money(owes)} paid
                            </Button>
                          )}
                          {o.packedAt ? (
                            <>
                              <Button size="lg" disabled={working} onClick={() => update(o.id, { pickedUp: true })}>
                                <Check className="h-4 w-4 mr-2" /> Picked up
                              </Button>
                              <Button size="sm" variant="ghost" disabled={working} onClick={() => update(o.id, { packed: false })}>
                                <Undo2 className="h-4 w-4 mr-1" /> Not packed
                              </Button>
                            </>
                          ) : (
                            <>
                              <Button size="lg" disabled={working} onClick={() => update(o.id, { packed: true })}>
                                <PackageCheck className="h-4 w-4 mr-2" /> Packed
                              </Button>
                              <Button size="sm" variant="outline" disabled={working} onClick={() => update(o.id, { pickedUp: true })}>
                                Skip to picked up
                              </Button>
                            </>
                          )}
                          {working && <Loader2 className="h-4 w-4 animate-spin text-[#6B7280]" />}
                        </>
                      )}
                    </div>
                    {o.pickedUpAt === null && owes > 0 && o.packedAt && (
                      <p className="text-xs text-amber-800">Still owes {money(owes)}: collect it before handing over.</p>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </div>
  )
}

'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Pizza } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

interface OrderRow {
  id: string
  groupRegistrationId: string
  totalPizzas: number
  totalAmount: number
  paymentMethod: string
  paymentStatus: string
  refundedAmount: number
  collected: number
  paidAt: string | null
  notes: string | null
  adminNotes: string | null
  changeRequestedAt: string | null
  changeRequestNote: string | null
  items: { flavorName: string; quantity: number; unitPrice: number }[]
}

const money = (n: number) => `$${n.toFixed(2)}`
const METHOD: Record<string, string> = {
  card: 'Card',
  external: 'Paid via link',
  pay_later: 'Pay later (cash/check)',
}

/**
 * One group's pizza fundraiser order, shown on the group registration page so
 * everything pizza-related for the group sits in one section. Pizza money is
 * separate from the registration balance. Renders nothing when the event has
 * no pizza fundraiser or the viewer has no pizza access.
 */
export default function GroupPizzaCard({
  eventId,
  groupRegistrationId,
}: {
  eventId: string
  groupRegistrationId: string
}) {
  const [state, setState] = useState<
    { status: 'loading' } | { status: 'hidden' } | { status: 'ready'; order: OrderRow | null }
  >({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`/api/admin/events/${eventId}/pizza/orders`)
        if (!res.ok) throw new Error('no access')
        const data = await res.json()
        if (cancelled) return
        if (!data.enabled) {
          setState({ status: 'hidden' })
          return
        }
        const order =
          (data.orders as OrderRow[]).find((o) => o.groupRegistrationId === groupRegistrationId) ?? null
        setState({ status: 'ready', order })
      } catch {
        if (!cancelled) setState({ status: 'hidden' })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [eventId, groupRegistrationId])

  if (state.status !== 'ready') return null
  const { order } = state

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Pizza className="h-5 w-5" /> Pizza Fundraiser
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {!order ? (
          <p className="text-sm text-gray-600">This group has not placed a pizza order.</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{order.totalPizzas} pizzas</Badge>
              <span className="font-semibold">{money(order.totalAmount)}</span>
              <Badge
                className={
                  order.paymentStatus === 'paid'
                    ? 'bg-green-100 text-green-800'
                    : order.paymentStatus === 'refunded'
                      ? 'bg-gray-200 text-gray-700'
                      : 'bg-amber-100 text-amber-800'
                }
              >
                {order.paymentStatus === 'paid'
                  ? 'Paid'
                  : order.paymentStatus === 'refunded'
                    ? 'Refunded'
                    : 'Unpaid'}
              </Badge>
              <span className="text-sm text-gray-500">{METHOD[order.paymentMethod] ?? order.paymentMethod}</span>
            </div>
            <ul className="text-sm text-gray-800 divide-y rounded border">
              {order.items.map((i) => (
                <li key={i.flavorName} className="flex justify-between px-3 py-1.5">
                  <span>
                    {i.quantity} × {i.flavorName}
                  </span>
                  <span className="text-gray-500">{money(i.quantity * i.unitPrice)}</span>
                </li>
              ))}
            </ul>
            {order.refundedAmount > 0 && (
              <p className="text-sm text-gray-600">
                Refunded {money(order.refundedAmount)} · kept {money(order.collected)}
              </p>
            )}
            {order.changeRequestedAt && (
              <p className="text-sm rounded bg-amber-50 border border-amber-200 p-2 text-amber-900">
                Change requested{order.changeRequestNote ? `: ${order.changeRequestNote}` : ''}
              </p>
            )}
            {order.notes && <p className="text-sm text-gray-600">Group note: {order.notes}</p>}
            {order.adminNotes && <p className="text-sm text-gray-600">Org note: {order.adminNotes}</p>}
            <div className="flex flex-wrap gap-3 text-sm">
              <Link
                className="text-navy underline"
                href={`/coordinator/pizza/${eventId}/print?order=${order.id}`}
                target="_blank"
              >
                Print this group&apos;s slip
              </Link>
              <Link className="text-navy underline" href={`/dashboard/admin/events/${eventId}/pizza`}>
                Manage pizza orders
              </Link>
            </div>
          </>
        )}
        <p className="text-xs text-gray-500">
          Pizza is tracked separately from the registration balance.
        </p>
      </CardContent>
    </Card>
  )
}

'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { Pizza } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface Summary {
  title: string
  orderingOpen: boolean
  orderDeadline: string | null
  order: { totalPizzas: number; totalAmount: number; paymentStatus: 'unpaid' | 'paid'; paymentMethod: string | null } | null
}

const METHOD_TEXT: Record<string, string> = {
  card: 'Card',
  external: 'Paying on another site',
  pay_later: 'Pay later (cash/check)',
}

/** Dashboard card for the pizza fundraiser. Renders nothing if the event has none. */
export default function PizzaDashboardCard({ eventId }: { eventId: string }) {
  const { getToken } = useAuth()
  const [summary, setSummary] = useState<Summary | null>(null)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const token = await getToken()
        const res = await fetch(`/api/group-leader/pizza?eventId=${eventId}`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (res.ok && !cancelled) setSummary(await res.json())
        else if (!cancelled) setSummary(null)
      } catch {
        if (!cancelled) setSummary(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [eventId, getToken])

  if (!summary) return null
  const order = summary.order

  return (
    <Card className="p-6 bg-white border-[#D1D5DB]">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-[#1E3A5F]">{summary.title}</h3>
        <Pizza className="h-6 w-6 text-[#9C8466]" />
      </div>

      {order ? (
        <div className="space-y-2">
          <p className="text-sm text-[#6B7280]">Your order</p>
          <p className="font-medium text-[#1F2937]">
            {order.totalPizzas} pizza{order.totalPizzas === 1 ? '' : 's'} · ${order.totalAmount.toFixed(2)}
          </p>
          <p className={`text-sm font-medium ${order.paymentStatus === 'paid' ? 'text-green-700' : 'text-amber-700'}`}>
            {order.paymentStatus === 'paid'
              ? 'Paid'
              : order.paymentMethod
                ? `Unpaid · ${METHOD_TEXT[order.paymentMethod] || order.paymentMethod}`
                : 'Unpaid · choose how to pay'}
          </p>
        </div>
      ) : (
        <p className="text-sm text-[#6B7280]">
          {summary.orderingOpen ? 'Order pizzas for your group.' : 'Pizza ordering is closed.'}
        </p>
      )}

      {summary.orderDeadline && summary.orderingOpen && (
        <p className="text-xs text-[#6B7280] mt-2">
          Orders close {new Date(summary.orderDeadline).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
        </p>
      )}

      <Link href="/dashboard/group-leader/pizza" className="block mt-4">
        <Button className="w-full bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white">
          {order ? 'View / change order' : summary.orderingOpen ? 'Order pizza' : 'View'}
        </Button>
      </Link>
    </Card>
  )
}

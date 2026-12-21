'use client'

import { useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Pizza } from 'lucide-react'
import PizzaOrdersPanel from '@/components/pizza/PizzaOrdersPanel'

/**
 * One event's pizza orders for the Pizza Coordinator: totals, pack list and
 * slips, marking orders paid, entering orders. Prices, flavors, payment options
 * and refunds stay with the organization's admins.
 */
export default function PizzaCoordinatorEventPage() {
  const params = useParams()
  const eventId = params.eventId as string
  const [eventName, setEventName] = useState('')

  return (
    <div className="max-w-5xl space-y-6">
      <div>
        <Link href="/coordinator/pizza" className="inline-flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#1E3A5F] mb-2">
          <ArrowLeft className="h-4 w-4" /> All events
        </Link>
        <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
          <Pizza className="h-8 w-8 text-[#9C8466]" /> Pizza orders
        </h1>
        {eventName && <p className="text-[#6B7280] mt-1">{eventName}</p>}
      </div>
      <PizzaOrdersPanel
        eventId={eventId}
        printBase={`/coordinator/pizza/${eventId}`}
        onLoaded={(info) => setEventName(info.eventName)}
      />
    </div>
  )
}

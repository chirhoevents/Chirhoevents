'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertCircle, ArrowRight, Calendar, Loader2, Pizza } from 'lucide-react'
import { format } from 'date-fns'
import { parseDateOnly } from '@/lib/utils'

interface PizzaEvent {
  id: string
  name: string
  title: string
  startDate: string
  endDate: string | null
  orderDeadline: string | null
  orderCount: number
}

/**
 * Pizza Coordinator home: pick the event whose pizza orders you are running.
 */
export default function PizzaCoordinatorPage() {
  const { getToken } = useAuth()
  const [events, setEvents] = useState<PizzaEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      try {
        const token = await getToken()
        const res = await fetch('/api/admin/pizza/events', { headers: token ? { Authorization: `Bearer ${token}` } : {} })
        if (res.ok) setEvents((await res.json()).events || [])
        else if (res.status === 403) setError('You do not have permission to access pizza orders. Please contact your administrator.')
        else setError('Unable to load events. Please try again.')
      } catch {
        setError('Unable to load events. Please check your connection and try again.')
      } finally {
        setLoading(false)
      }
    })()
  }, [getToken])

  if (loading) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-8 w-8 animate-spin text-[#1E3A5F]" />
      </div>
    )
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#1E3A5F] flex items-center gap-3">
          <Pizza className="h-8 w-8 text-[#9C8466]" /> Pizza orders
        </h1>
        <p className="text-[#6B7280] mt-1">Choose an event to pack and hand out orders, see all orders, or print a pack list if you want paper.</p>
      </div>

      {error ? (
        <Card>
          <CardContent className="flex items-center gap-3 p-6 text-red-700">
            <AlertCircle className="h-5 w-5" /> {error}
          </CardContent>
        </Card>
      ) : events.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-[#6B7280]">No events have pizza ordering turned on right now.</CardContent>
        </Card>
      ) : (
        events.map((e) => (
          <Card key={e.id} className="border-l-4 border-l-[#9C8466]">
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{e.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-2 text-sm text-[#6B7280]">
                <Calendar className="h-4 w-4" />
                {format(parseDateOnly(e.startDate), 'MMM d, yyyy')}
                {e.endDate && ` - ${format(parseDateOnly(e.endDate), 'MMM d, yyyy')}`}
              </div>
              <p className="text-sm text-[#374151]">
                {e.title}: {e.orderCount} order{e.orderCount === 1 ? '' : 's'}
                {e.orderDeadline && ` · orders close ${new Date(e.orderDeadline).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`}
              </p>
              <Link
                href={`/coordinator/pizza/${e.id}/pickup`}
                className="flex items-center justify-between w-full px-4 py-3 bg-[#1E3A5F] text-white rounded-lg hover:bg-[#1E3A5F]/90 transition-colors font-medium group"
              >
                Pack &amp; pickup
                <ArrowRight className="h-5 w-5 group-hover:translate-x-1 transition-transform" />
              </Link>
              <Link
                href={`/coordinator/pizza/${e.id}`}
                className="flex items-center justify-between w-full px-4 py-3 border border-[#1E3A5F] text-[#1E3A5F] rounded-lg hover:bg-[#1E3A5F]/5 transition-colors font-medium"
              >
                All orders &amp; reports
              </Link>
            </CardContent>
          </Card>
        ))
      )}
    </div>
  )
}

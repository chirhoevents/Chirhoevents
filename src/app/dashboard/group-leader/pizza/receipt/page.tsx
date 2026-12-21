'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@clerk/nextjs'
import { ArrowLeft, Printer } from 'lucide-react'
import { useEvent } from '@/contexts/EventContext'

interface ReceiptData {
  eventName: string
  groupName: string
  organizationName: string
  title: string
  pickupInfo: string | null
  order: {
    id: string
    items: { flavorName: string; quantity: number; unitPrice: number }[]
    totalPizzas: number
    totalAmount: number
    paymentMethod: 'card' | 'external' | 'pay_later' | null
    paymentStatus: 'unpaid' | 'paid' | 'refunded'
    paidAt: string | null
    refundedAmount: number
  } | null
}

const money = (n: number) => `$${n.toFixed(2)}`
const METHOD: Record<string, string> = { card: 'Card', external: 'Paid on another site', pay_later: 'Cash / check' }

/** Printable receipt (or order summary, while unpaid) for the group's pizza order. */
export default function PizzaReceiptPage() {
  const { selectedEventId } = useEvent()
  const { getToken } = useAuth()
  const [data, setData] = useState<ReceiptData | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!selectedEventId) return
    ;(async () => {
      const token = await getToken()
      const res = await fetch(`/api/group-leader/pizza?eventId=${selectedEventId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (res.ok) setData(await res.json())
      else setError(true)
    })()
  }, [selectedEventId, getToken])

  if (error) return <p className="text-red-700">Could not load your receipt.</p>
  if (!data) return <p className="text-[#6B7280]">Loading...</p>
  if (!data.order) return <p className="text-[#6B7280]">You have not placed a pizza order yet.</p>

  const o = data.order
  const paid = o.paymentStatus === 'paid'
  const heading = paid ? 'Receipt' : o.paymentStatus === 'refunded' ? 'Refunded order' : 'Order summary'
  const net = o.totalAmount - o.refundedAmount

  return (
    <div className="max-w-2xl">
      <style>{`
        @media print {
          aside, header, nav { display: none !important; }
          .lg\\:pl-64 { padding-left: 0 !important; }
          body { background: white !important; }
        }
      `}</style>
      <div className="print:hidden mb-4 flex items-center justify-between">
        <Link href="/dashboard/group-leader/pizza" className="inline-flex items-center gap-1 text-sm text-[#6B7280] hover:text-[#1E3A5F]">
          <ArrowLeft className="h-4 w-4" /> Back to pizza orders
        </Link>
        <button onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2 text-white text-sm">
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>

      <div className="bg-white border border-[#D1D5DB] rounded-lg p-8 print:border-0 print:p-0">
        <p className="text-sm text-[#6B7280]">{data.organizationName}</p>
        <h1 className="text-3xl font-bold text-[#1E3A5F]">
          {data.title}: {heading}
        </h1>
        <p className="mt-1 text-[#374151]">
          {data.groupName} · {data.eventName}
        </p>
        <p className="text-xs text-[#6B7280] mt-1">Order #{o.id.slice(0, 8).toUpperCase()}</p>

        <table className="w-full mt-6 text-base">
          <thead>
            <tr className="text-left border-b-2 border-[#1E3A5F]">
              <th className="py-2">Pizza</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Price</th>
              <th className="py-2 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((i) => (
              <tr key={i.flavorName} className="border-b border-[#E5E7EB]">
                <td className="py-2">{i.flavorName}</td>
                <td className="py-2 text-right">{i.quantity}</td>
                <td className="py-2 text-right">{money(i.unitPrice)}</td>
                <td className="py-2 text-right">{money(i.quantity * i.unitPrice)}</td>
              </tr>
            ))}
            <tr className="font-bold">
              <td className="py-2">
                Total ({o.totalPizzas} pizza{o.totalPizzas === 1 ? '' : 's'})
              </td>
              <td />
              <td />
              <td className="py-2 text-right">{money(o.totalAmount)}</td>
            </tr>
            {o.refundedAmount > 0 && (
              <>
                <tr>
                  <td className="py-1 text-red-700" colSpan={3}>
                    Refunded
                  </td>
                  <td className="py-1 text-right text-red-700">-{money(o.refundedAmount)}</td>
                </tr>
                <tr className="font-bold">
                  <td className="py-1" colSpan={3}>
                    Net paid
                  </td>
                  <td className="py-1 text-right">{money(net)}</td>
                </tr>
              </>
            )}
          </tbody>
        </table>

        <div className="mt-6 text-sm text-[#374151] space-y-1">
          <p>
            <strong>Status:</strong>{' '}
            {paid ? 'Paid' : o.paymentStatus === 'refunded' ? 'Refunded' : `Balance due ${money(o.totalAmount)}`}
          </p>
          {o.paymentMethod && (
            <p>
              <strong>Payment method:</strong> {METHOD[o.paymentMethod]}
            </p>
          )}
          {paid && o.paidAt && (
            <p>
              <strong>Paid on:</strong> {new Date(o.paidAt).toLocaleDateString('en-US', { dateStyle: 'long' })}
            </p>
          )}
          {data.pickupInfo && (
            <p className="whitespace-pre-wrap">
              <strong>Pickup / delivery:</strong> {data.pickupInfo}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}

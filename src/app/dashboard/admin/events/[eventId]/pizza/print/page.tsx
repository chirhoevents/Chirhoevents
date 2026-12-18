'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { Printer } from 'lucide-react'

interface PrintData {
  title: string
  pickupInfo: string | null
  orders: {
    id: string
    groupName: string
    leaderName: string
    leaderPhone: string
    groupCancelled: boolean
    totalPizzas: number
    totalAmount: number
    paymentMethod: string | null
    paymentStatus: 'unpaid' | 'paid'
    notes: string | null
    items: { flavorName: string; quantity: number; unitPrice: number }[]
  }[]
  totals: { orders: number; pizzas: number; amount: number; paid: number; outstanding: number }
  byFlavor: { flavorName: string; quantity: number; revenue: number }[]
}

const money = (n: number) => `$${n.toFixed(2)}`
const METHOD: Record<string, string> = { card: 'Card', external: 'Paid via link', pay_later: 'Pay later (cash/check)' }

/**
 * Printable sheets: a page for the pizzeria (totals by flavor) followed by one
 * slip per group for handing out pizzas and collecting what's still owed.
 */
export default function PizzaPrintPage() {
  const params = useParams()
  const eventId = params.eventId as string
  const { getToken } = useAuth()
  const [data, setData] = useState<PrintData | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    ;(async () => {
      const token = await getToken()
      const res = await fetch(`/api/admin/events/${eventId}/pizza/orders`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (res.ok) setData(await res.json())
      else setError(true)
    })()
  }, [eventId, getToken])

  if (error) return <p className="p-8 text-red-700">Could not load the orders.</p>
  if (!data) return <p className="p-8 text-[#6B7280]">Loading...</p>

  const orders = data.orders.filter((o) => !o.groupCancelled).sort((a, b) => a.groupName.localeCompare(b.groupName))

  return (
    <div className="pizza-print">
      {/* Hide the admin sidebar/header when printing; show only these sheets */}
      <style>{`
        @media print {
          aside, header, nav { display: none !important; }
          .lg\\:pl-64 { padding-left: 0 !important; }
          main { padding: 0 !important; }
          .pz-break { break-after: page; page-break-after: always; }
          .pz-break:last-child { break-after: auto; page-break-after: auto; }
        }
      `}</style>

      <div className="print:hidden mb-6 flex items-center justify-between max-w-3xl">
        <p className="text-sm text-[#6B7280]">
          {orders.length} group slip{orders.length === 1 ? '' : 's'} plus a totals page for the pizzeria.
        </p>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2 text-white text-sm"
        >
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>

      {/* Page 1: totals for the pizzeria */}
      <section className="pz-break max-w-3xl bg-white p-8 border border-[#E5E7EB] print:border-0 mb-6 print:mb-0">
        <h1 className="text-2xl font-bold text-[#1E3A5F]">{data.title}: totals</h1>
        <p className="text-sm text-[#6B7280] mb-6">Printed {new Date().toLocaleString()}</p>
        <table className="w-full text-base mb-6">
          <thead>
            <tr className="text-left border-b-2 border-[#1E3A5F]">
              <th className="py-2">Flavor</th>
              <th className="py-2 text-right">Pizzas</th>
            </tr>
          </thead>
          <tbody>
            {data.byFlavor.map((b) => (
              <tr key={b.flavorName} className="border-b border-[#E5E7EB]">
                <td className="py-2">{b.flavorName}</td>
                <td className="py-2 text-right font-semibold">{b.quantity}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-[#1E3A5F] font-bold">
              <td className="py-2">Total</td>
              <td className="py-2 text-right">{data.totals.pizzas}</td>
            </tr>
          </tbody>
        </table>
        <p>
          {data.totals.orders} order{data.totals.orders === 1 ? '' : 's'} · {money(data.totals.amount)} total ·{' '}
          {money(data.totals.paid)} collected · <strong>{money(data.totals.outstanding)} still owed</strong>
        </p>
        {data.pickupInfo && <p className="mt-4 whitespace-pre-wrap">Pickup / delivery: {data.pickupInfo}</p>}
      </section>

      {/* One slip per group */}
      {orders.map((o) => (
        <section key={o.id} className="pz-break max-w-3xl bg-white p-8 border border-[#E5E7EB] print:border-0 mb-6 print:mb-0">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-[#6B7280]">{data.title}</p>
              <h2 className="text-3xl font-bold text-[#1E3A5F]">{o.groupName}</h2>
              <p className="text-[#374151]">
                {o.leaderName}
                {o.leaderPhone ? ` · ${o.leaderPhone}` : ''}
              </p>
            </div>
            <div
              className={`rounded-lg border-2 px-4 py-2 text-center ${
                o.paymentStatus === 'paid' ? 'border-green-600 text-green-700' : 'border-amber-600 text-amber-700'
              }`}
            >
              <p className="text-xl font-bold">{o.paymentStatus === 'paid' ? 'PAID' : 'COLLECT'}</p>
              {o.paymentStatus !== 'paid' && <p className="font-semibold">{money(o.totalAmount)}</p>}
            </div>
          </div>

          <table className="w-full text-lg mt-6">
            <tbody>
              {o.items.map((i) => (
                <tr key={i.flavorName} className="border-b border-[#E5E7EB]">
                  <td className="py-2 w-20 font-bold">{i.quantity}</td>
                  <td className="py-2">{i.flavorName}</td>
                  <td className="py-2 text-right text-[#6B7280]">{money(i.quantity * i.unitPrice)}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-2">{o.totalPizzas}</td>
                <td className="py-2">pizza{o.totalPizzas === 1 ? '' : 's'} total</td>
                <td className="py-2 text-right">{money(o.totalAmount)}</td>
              </tr>
            </tbody>
          </table>

          <p className="mt-4 text-sm text-[#6B7280]">
            Payment: {o.paymentMethod ? METHOD[o.paymentMethod] : 'No method chosen'}
          </p>
          {o.notes && <p className="mt-2 italic">Note: {o.notes}</p>}
          <p className="mt-10 text-sm">
            Picked up by: ______________________ &nbsp;&nbsp; Date/time: ______________
          </p>
        </section>
      ))}
    </div>
  )
}

'use client'

import { Suspense, useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'next/navigation'
import { useAuth } from '@clerk/nextjs'
import { Printer } from 'lucide-react'

interface PrintOrder {
  id: string
  groupName: string
  leaderName: string
  leaderPhone: string
  groupCancelled: boolean
  totalPizzas: number
  totalAmount: number
  paymentMethod: string | null
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  notes: string | null
  items: { flavorName: string; quantity: number; unitPrice: number }[]
}

interface PrintData {
  title: string
  eventName: string
  pickupInfo: string | null
  activeFlavors: { id: string; name: string }[]
  orders: PrintOrder[]
  totals: { orders: number; pizzas: number; amount: number; paid: number; outstanding: number }
  byFlavor: { flavorName: string; quantity: number; revenue: number }[]
}

type View = 'pack' | 'slips' | 'totals'

const money = (n: number) => `$${n.toFixed(2)}`
const METHOD: Record<string, string> = { card: 'Card', external: 'Paid via link', pay_later: 'Pay later (cash/check)' }

/**
 * Printable sheets for whoever runs the pizza sale:
 *  - Pack list: one table, every group's pizzas by flavor and what they owe,
 *    with a box to tick when the order is packed.
 *  - Group slips: one page per group to hand over with the order.
 *  - Totals: what to order from the pizzeria.
 * ?order=<id> prints just that group's slip.
 */
function PrintSheets() {
  const params = useParams()
  const eventId = params.eventId as string
  const search = useSearchParams()
  const singleOrderId = search.get('order')
  const { getToken } = useAuth()
  const [data, setData] = useState<PrintData | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<View>('pack')

  useEffect(() => {
    ;(async () => {
      const token = await getToken()
      const res = await fetch(`/api/admin/events/${eventId}/pizza/orders`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      if (res.ok) setData(await res.json())
      else setError(res.status === 403 ? 'You do not have access to these orders.' : 'Could not load the orders.')
    })()
  }, [eventId, getToken])

  if (error) return <p className="p-8 text-red-700">{error}</p>
  if (!data) return <p className="p-8 text-[#6B7280]">Loading...</p>

  // Cancelled registrations and fully refunded orders have nothing to pack
  const orders = data.orders
    .filter((o) => !o.groupCancelled && o.paymentStatus !== 'refunded')
    .filter((o) => !singleOrderId || o.id === singleOrderId)
    .sort((a, b) => a.groupName.localeCompare(b.groupName))
  const effectiveView: View = singleOrderId ? 'slips' : view

  // Flavor columns: the live flavors, plus any retired flavor that is still on an order
  const flavorNames = Array.from(
    new Set([...data.activeFlavors.map((f) => f.name), ...orders.flatMap((o) => o.items.map((i) => i.flavorName))])
  )
  const qty = (o: PrintOrder, name: string) => o.items.find((i) => i.flavorName === name)?.quantity || 0
  const owedTotal = orders.filter((o) => o.paymentStatus === 'unpaid').reduce((s, o) => s + o.totalAmount, 0)

  return (
    <div>
      {/* Print only the sheets: hide the site header when printing */}
      <style>{`
        @media print {
          header, nav, aside { display: none !important; }
          main { padding: 0 !important; max-width: none !important; }
          body { background: white !important; }
          .pz-break { break-after: page; page-break-after: always; }
          .pz-break:last-child { break-after: auto; page-break-after: auto; }
        }
      `}</style>

      <div className="print:hidden mb-6 flex flex-wrap items-center justify-between gap-3 max-w-5xl">
        {singleOrderId ? (
          <p className="text-sm text-[#6B7280]">Slip for one group.</p>
        ) : (
          <div className="flex gap-2">
            {(
              [
                ['pack', 'Pack list'],
                ['slips', 'Group slips'],
                ['totals', 'Totals for pizzeria'],
              ] as [View, string][]
            ).map(([v, label]) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`rounded-md px-3 py-2 text-sm border ${
                  view === v ? 'bg-[#1E3A5F] text-white border-[#1E3A5F]' : 'bg-white text-[#1E3A5F] border-[#D1D5DB]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 rounded-md bg-[#1E3A5F] px-4 py-2 text-white text-sm"
        >
          <Printer className="h-4 w-4" /> Print
        </button>
      </div>

      {/* PACK LIST: one table */}
      {effectiveView === 'pack' && (
        <section className="max-w-5xl bg-white p-6 border border-[#E5E7EB] print:border-0 print:p-0">
          <h1 className="text-2xl font-bold text-[#1E3A5F]">{data.title}: pack list</h1>
          <p className="text-sm text-[#6B7280] mb-4">
            {data.eventName} · printed {new Date().toLocaleString()}
          </p>
          {orders.length === 0 ? (
            <p className="text-[#6B7280]">No orders to pack yet.</p>
          ) : (
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b-2 border-[#1E3A5F] text-left">
                  <th className="py-2 pr-2 w-8">Packed</th>
                  <th className="py-2 pr-2">Group</th>
                  {flavorNames.map((n) => (
                    <th key={n} className="py-2 px-2 text-center">
                      {n}
                    </th>
                  ))}
                  <th className="py-2 px-2 text-center">Total</th>
                  <th className="py-2 pl-2 text-right">Owes</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-[#E5E7EB]">
                    <td className="py-2 pr-2">
                      <span className="inline-block h-4 w-4 border-2 border-[#374151]" />
                    </td>
                    <td className="py-2 pr-2">
                      <p className="font-semibold">{o.groupName}</p>
                      <p className="text-xs text-[#6B7280]">{o.leaderName}</p>
                    </td>
                    {flavorNames.map((n) => (
                      <td key={n} className="py-2 px-2 text-center text-base">
                        {qty(o, n) || ''}
                      </td>
                    ))}
                    <td className="py-2 px-2 text-center font-semibold">{o.totalPizzas}</td>
                    <td className="py-2 pl-2 text-right font-bold whitespace-nowrap">
                      {o.paymentStatus === 'paid' ? (
                        <span className="text-green-700">PAID</span>
                      ) : (
                        <span className="text-amber-700">{money(o.totalAmount)}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-[#1E3A5F] font-bold">
                  <td />
                  <td className="py-2 pr-2">All groups ({orders.length})</td>
                  {flavorNames.map((n) => (
                    <td key={n} className="py-2 px-2 text-center">
                      {orders.reduce((s, o) => s + qty(o, n), 0)}
                    </td>
                  ))}
                  <td className="py-2 px-2 text-center">{orders.reduce((s, o) => s + o.totalPizzas, 0)}</td>
                  <td className="py-2 pl-2 text-right whitespace-nowrap">{money(owedTotal)} to collect</td>
                </tr>
              </tfoot>
            </table>
          )}
          {data.pickupInfo && <p className="mt-4 text-sm whitespace-pre-wrap">Pickup / delivery: {data.pickupInfo}</p>}
        </section>
      )}

      {/* TOTALS for the pizzeria */}
      {effectiveView === 'totals' && (
        <section className="max-w-3xl bg-white p-8 border border-[#E5E7EB] print:border-0">
          <h1 className="text-2xl font-bold text-[#1E3A5F]">{data.title}: totals</h1>
          <p className="text-sm text-[#6B7280] mb-6">
            {data.eventName} · printed {new Date().toLocaleString()}
          </p>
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
        </section>
      )}

      {/* GROUP SLIPS: one page each */}
      {effectiveView === 'slips' &&
        (orders.length === 0 ? (
          <p className="text-[#6B7280]">No orders to print.</p>
        ) : (
          orders.map((o) => (
            <section
              key={o.id}
              className="pz-break max-w-3xl bg-white p-8 border border-[#E5E7EB] print:border-0 mb-6 print:mb-0"
            >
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
          ))
        ))}
    </div>
  )
}

export default function PizzaPrintPage() {
  // useSearchParams needs a Suspense boundary in the app router
  return (
    <Suspense fallback={<p className="p-8 text-[#6B7280]">Loading...</p>}>
      <PrintSheets />
    </Suspense>
  )
}

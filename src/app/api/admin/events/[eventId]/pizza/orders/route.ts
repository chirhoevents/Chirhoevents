import { NextRequest, NextResponse } from 'next/server'
import { verifyPizzaAccess } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { netCollected, priceOrder, roundMoney, savePricedOrder } from '@/lib/pizza'
import { sendPizzaEmail } from '@/lib/pizza-email'

const METHOD_LABELS: Record<string, string> = {
  card: 'Card (online)',
  external: 'Paying via link',
  pay_later: 'Pay later (cash/check)',
}

function csvCell(value: unknown): string {
  let s = value === null || value === undefined ? '' : String(value)
  // Guard against spreadsheet formula injection from group-leader-entered text
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

const csvLine = (cells: unknown[]) => cells.map(csvCell).join(',')

const REPORTS = ['orders', 'unpaid', 'not_ordered', 'flavors'] as const
type Report = (typeof REPORTS)[number]

// GET - all pizza orders for an event, with totals and the groups that have not
// ordered. ?format=csv&report=orders|unpaid|not_ordered|flavors downloads a report.
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { error, event } = await verifyPizzaAccess(request, eventId, '[GET Pizza Orders]')
    if (error) return error

    const fundraiser = await prisma.pizzaFundraiser.findUnique({
      where: { eventId },
      include: { flavors: { orderBy: { displayOrder: 'asc' } } },
    })
    const emptyTotals = { orders: 0, pizzas: 0, amount: 0, paid: 0, refunded: 0, outstanding: 0, changeRequests: 0, packed: 0, pickedUp: 0 }
    if (!fundraiser) {
      return NextResponse.json({
        enabled: false,
        eventName: event?.name ?? '',
        title: 'Pizza Fundraiser',
        pickupInfo: null,
        activeFlavors: [],
        orders: [],
        notOrdered: [],
        totals: emptyTotals,
        byFlavor: [],
        byMethod: [],
      })
    }

    const [orders, activeGroups] = await Promise.all([
      prisma.pizzaOrder.findMany({
        where: { fundraiserId: fundraiser.id },
        include: {
          items: true,
          groupRegistration: {
            select: {
              id: true,
              groupName: true,
              parishName: true,
              groupLeaderName: true,
              groupLeaderEmail: true,
              groupLeaderPhone: true,
              cancelledAt: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.groupRegistration.findMany({
        where: { eventId, cancelledAt: null },
        select: {
          id: true,
          groupName: true,
          parishName: true,
          groupLeaderName: true,
          groupLeaderEmail: true,
          groupLeaderPhone: true,
        },
        orderBy: { groupName: 'asc' },
      }),
    ])

    const rows = orders.map((o) => ({
      id: o.id,
      groupRegistrationId: o.groupRegistration.id,
      groupName: o.groupRegistration.groupName,
      parishName: o.groupRegistration.parishName,
      leaderName: o.groupRegistration.groupLeaderName,
      leaderEmail: o.groupRegistration.groupLeaderEmail,
      leaderPhone: o.groupRegistration.groupLeaderPhone,
      groupCancelled: !!o.groupRegistration.cancelledAt,
      totalPizzas: o.totalPizzas,
      totalAmount: Number(o.totalAmount),
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
      paidAt: o.paidAt,
      refundedAmount: Number(o.refundedAmount),
      refundedAt: o.refundedAt,
      changeRequestedAt: o.changeRequestedAt,
      changeRequestNote: o.changeRequestNote,
      packedAt: o.packedAt,
      pickedUpAt: o.pickedUpAt,
      collected: netCollected(o),
      notes: o.notes,
      adminNotes: o.adminNotes,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({
        flavorId: i.flavorId,
        flavorName: i.flavorName,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
      })),
    }))

    // Totals ignore orders from cancelled group registrations. "amount" is what
    // groups owe in total (fully refunded orders no longer count), "paid" is
    // what the org has actually kept (net of refunds), "outstanding" is unpaid.
    const live = rows.filter((r) => !r.groupCancelled)
    const sum = (list: typeof rows, pick: (r: (typeof rows)[number]) => number) =>
      roundMoney(list.reduce((t, r) => t + pick(r), 0))
    const active = live.filter((r) => r.paymentStatus !== 'refunded')
    const totals = {
      orders: active.length,
      pizzas: active.reduce((t, r) => t + r.totalPizzas, 0),
      amount: sum(active, (r) => r.totalAmount),
      paid: sum(live, (r) => r.collected),
      refunded: sum(live, (r) => r.refundedAmount),
      outstanding: sum(live.filter((r) => r.paymentStatus === 'unpaid'), (r) => r.totalAmount),
      changeRequests: live.filter((r) => r.changeRequestedAt).length,
      packed: active.filter((r) => r.packedAt).length,
      pickedUp: active.filter((r) => r.pickedUpAt).length,
    }

    const flavorTotals = new Map<string, { quantity: number; revenue: number }>()
    for (const r of active) {
      for (const i of r.items) {
        const cur = flavorTotals.get(i.flavorName) || { quantity: 0, revenue: 0 }
        cur.quantity += i.quantity
        cur.revenue += i.quantity * i.unitPrice
        flavorTotals.set(i.flavorName, cur)
      }
    }
    const byFlavor = Array.from(flavorTotals, ([flavorName, v]) => ({
      flavorName,
      quantity: v.quantity,
      revenue: Math.round(v.revenue * 100) / 100,
    })).sort((a, b) => b.quantity - a.quantity)

    // Money by how it was / will be paid, so the org knows what to collect where
    const methodKeys = ['card', 'external', 'pay_later', 'none'] as const
    const byMethod = methodKeys
      .map((key) => {
        const subset = live.filter((r) => (r.paymentMethod ?? 'none') === key && r.paymentStatus !== 'refunded')
        return {
          method: key,
          orders: subset.length,
          paid: sum(subset, (r) => r.collected),
          unpaid: sum(subset.filter((r) => r.paymentStatus === 'unpaid'), (r) => r.totalAmount),
        }
      })
      .filter((m) => m.orders > 0)

    const orderedGroupIds = new Set(rows.map((r) => r.groupRegistrationId))
    const notOrdered = activeGroups
      .filter((g) => !orderedGroupIds.has(g.id))
      .map((g) => ({
        id: g.id,
        groupName: g.groupName,
        parishName: g.parishName,
        leaderName: g.groupLeaderName,
        leaderEmail: g.groupLeaderEmail,
        leaderPhone: g.groupLeaderPhone,
      }))

    if (request.nextUrl.searchParams.get('format') === 'csv') {
      const reportParam = request.nextUrl.searchParams.get('report') as Report | null
      const report: Report = reportParam && REPORTS.includes(reportParam) ? reportParam : 'orders'
      const flavorNames = Array.from(
        new Set([...fundraiser.flavors.map((f) => f.name), ...byFlavor.map((b) => b.flavorName)])
      )
      const lines: string[] = []

      if (report === 'orders' || report === 'unpaid') {
        const subset = report === 'unpaid' ? live.filter((r) => r.paymentStatus === 'unpaid') : active
        lines.push(
          csvLine([
            'Group', 'Parish', 'Group Leader', 'Email', 'Phone',
            ...flavorNames,
            'Total Pizzas', 'Total Due', 'Payment Method', 'Status', 'Paid On', 'Refunded', 'Group Note', 'Org Note',
          ])
        )
        for (const r of subset) {
          const qty = new Map(r.items.map((i) => [i.flavorName, i.quantity]))
          lines.push(
            csvLine([
              r.groupName, r.parishName, r.leaderName, r.leaderEmail, r.leaderPhone,
              ...flavorNames.map((n) => qty.get(n) || 0),
              r.totalPizzas,
              r.totalAmount.toFixed(2),
              r.paymentMethod ? METHOD_LABELS[r.paymentMethod] || r.paymentMethod : 'Not chosen yet',
              r.paymentStatus === 'paid' ? 'Paid' : r.paymentStatus === 'refunded' ? 'Refunded' : 'Unpaid',
              r.paidAt ? new Date(r.paidAt).toISOString().slice(0, 10) : '',
              r.refundedAmount > 0 ? r.refundedAmount.toFixed(2) : '',
              r.notes,
              r.adminNotes,
            ])
          )
        }
        const tPizzas = subset.reduce((s, r) => s + r.totalPizzas, 0)
        const tAmount = subset.reduce((s, r) => s + r.totalAmount, 0)
        lines.push(
          csvLine([
            'TOTAL', '', '', '', '',
            ...flavorNames.map((n) => subset.reduce((s, r) => s + (r.items.find((i) => i.flavorName === n)?.quantity || 0), 0)),
            tPizzas,
            tAmount.toFixed(2),
          ])
        )
      } else if (report === 'not_ordered') {
        lines.push(csvLine(['Group', 'Parish', 'Group Leader', 'Email', 'Phone']))
        for (const g of notOrdered) lines.push(csvLine([g.groupName, g.parishName, g.leaderName, g.leaderEmail, g.leaderPhone]))
      } else {
        // flavors: what to order from the pizzeria, and what each flavor brings in
        lines.push(csvLine(['Flavor', 'Pizzas', 'Value']))
        for (const b of byFlavor) lines.push(csvLine([b.flavorName, b.quantity, b.revenue.toFixed(2)]))
        lines.push(csvLine(['TOTAL', totals.pizzas, totals.amount.toFixed(2)]))
      }

      return new NextResponse(lines.join('\r\n'), {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="pizza-${report.replace('_', '-')}.csv"`,
        },
      })
    }

    return NextResponse.json({
      enabled: fundraiser.enabled,
      eventName: event?.name ?? '',
      title: fundraiser.title,
      pickupInfo: fundraiser.pickupInfo,
      activeFlavors: fundraiser.flavors.filter((f) => f.isActive).map((f) => ({
        id: f.id,
        name: f.name,
        price: Number(f.price ?? fundraiser.pricePerPizza),
      })),
      orders: rows,
      notOrdered,
      totals,
      byFlavor,
      byMethod,
    })
  } catch (err) {
    console.error('Error fetching pizza orders:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// POST - the org enters or replaces an order for a group (e.g. they phoned it in).
// Works after the deadline; refuses only when the order was already paid by card.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { error } = await verifyPizzaAccess(request, eventId, '[POST Pizza Order]')
    if (error) return error

    const body = await request.json()
    const fundraiser = await prisma.pizzaFundraiser.findUnique({
      where: { eventId },
      include: { flavors: { where: { isActive: true } } },
    })
    if (!fundraiser) return NextResponse.json({ error: 'Set up the pizza fundraiser first.' }, { status: 400 })

    const group = await prisma.groupRegistration.findFirst({
      where: { id: String(body?.groupRegistrationId || ''), eventId, cancelledAt: null },
      select: { id: true, organizationId: true },
    })
    if (!group) return NextResponse.json({ error: 'Group not found.' }, { status: 404 })

    const existing = await prisma.pizzaOrder.findUnique({ where: { groupRegistrationId: group.id } })
    if ((existing?.paymentStatus === 'paid' || existing?.paymentStatus === 'refunded') && existing.paymentMethod === 'card') {
      return NextResponse.json(
        { error: 'This order was paid by card, so it cannot be changed here. Refund it in Stripe first.' },
        { status: 400 }
      )
    }

    const priced = priceOrder(body?.items, fundraiser, fundraiser.flavors)
    if (!priced.ok) return NextResponse.json({ error: priced.error }, { status: 400 })
    if (priced.totalPizzas === 0) {
      return NextResponse.json({ error: 'Add at least one pizza, or delete the order instead.' }, { status: 400 })
    }

    const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 2000) || null : null
    const orderId = await savePricedOrder({
      fundraiserId: fundraiser.id,
      eventId,
      organizationId: group.organizationId,
      groupRegistrationId: group.id,
      existingPaymentMethod: existing?.paymentMethod ?? null,
      lines: priced.lines,
      totalPizzas: priced.totalPizzas,
      totalAmount: priced.totalAmount,
      notes,
    })

    // A paid order whose total changed is no longer fully paid: put it back to unpaid
    // so the org sees there is a difference to settle.
    if (existing?.paymentStatus === 'paid' && Number(existing.totalAmount) !== priced.totalAmount) {
      await prisma.pizzaOrder.update({ where: { id: orderId }, data: { paymentStatus: 'unpaid', paidAt: null } })
    }

    if (body?.notify === true) await sendPizzaEmail('order_confirmation', group.id)
    return NextResponse.json({ success: true, orderId })
  } catch (err) {
    console.error('Error saving pizza order for group:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

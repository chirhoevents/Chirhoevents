/**
 * Pizza fundraiser against a real database: saving and re-saving a group's
 * order, the paid-by-card amount check, and cleanup (cascades). Creates its
 * own throwaway org and removes it afterwards.
 *
 * Run: DATABASE_URL=<test db> npx tsx tests/pizza/pizza-db.test.ts
 */

import { randomUUID } from 'crypto'
import { check, section, finish, createOrg, deleteOrg, futureDay } from '../lux/helpers'
import { prisma } from '../../src/lib/prisma'
import { priceOrder, savePricedOrder, markPizzaOrderPaidFromStripe } from '../../src/lib/pizza'
import { loadPizzaEmailContext, buildPizzaEmail } from '../../src/lib/pizza-email'

async function main() {
  const { org, user } = await createOrg(prisma)
  try {
    const event = await prisma.event.create({
      data: {
        organizationId: org.id,
        name: 'Pizza Test Event',
        slug: `pizza-test-${randomUUID().slice(0, 8)}`,
        startDate: new Date(futureDay(10)),
        endDate: new Date(futureDay(11)),
        timezone: 'America/New_York',
        createdBy: user.id,
      },
    })
    const group = await prisma.groupRegistration.create({
      data: {
        eventId: event.id,
        organizationId: org.id,
        groupName: 'St. Test Youth',
        groupLeaderName: 'Lee Leader',
        groupLeaderEmail: 'lee@example.com',
        groupLeaderPhone: '5555550100',
        accessCode: `PZ-${randomUUID().slice(0, 8)}`,
        totalParticipants: 10,
      },
    })
    const fundraiser = await prisma.pizzaFundraiser.create({
      data: {
        eventId: event.id,
        organizationId: org.id,
        enabled: true,
        pricePerPizza: 10,
        payLaterEnabled: true,
        flavors: { create: [{ name: 'Cheese', displayOrder: 0 }, { name: 'Pepperoni', price: 12, displayOrder: 1 }] },
      },
      include: { flavors: true },
    })
    const cheese = fundraiser.flavors.find((f) => f.name === 'Cheese')!
    const pep = fundraiser.flavors.find((f) => f.name === 'Pepperoni')!

    const base = {
      fundraiserId: fundraiser.id,
      eventId: event.id,
      organizationId: org.id,
      groupRegistrationId: group.id,
    }
    const price = (items: any[]) => {
      const r = priceOrder(items, fundraiser, fundraiser.flavors)
      if (!r.ok) throw new Error(r.error)
      return r
    }

    section('Saving an order')
    const p1 = price([{ flavorId: cheese.id, quantity: 4 }, { flavorId: pep.id, quantity: 2 }])
    const orderId = await savePricedOrder({ ...base, existingPaymentMethod: null, ...p1, notes: 'extra napkins' })
    let order = await prisma.pizzaOrder.findUnique({ where: { id: orderId }, include: { items: true } })
    check('order saved with server-computed total ($40 + $24)', Number(order!.totalAmount) === 64 && order!.totalPizzas === 6)
    check('two item rows', order!.items.length === 2)
    check('unit price snapshot kept on the item', order!.items.some((i) => i.flavorName === 'Pepperoni' && Number(i.unitPrice) === 12))

    section('Editing replaces the order and resets a card choice')
    await prisma.pizzaOrder.update({ where: { id: orderId }, data: { paymentMethod: 'card', stripePaymentIntentId: 'pi_old' } })
    const p2 = price([{ flavorId: cheese.id, quantity: 1 }])
    const sameId = await savePricedOrder({ ...base, existingPaymentMethod: 'card', ...p2, notes: null })
    order = await prisma.pizzaOrder.findUnique({ where: { id: orderId }, include: { items: true } })
    check('same order row is updated (one order per group)', sameId === orderId && (await prisma.pizzaOrder.count({ where: { groupRegistrationId: group.id } })) === 1)
    check('old items replaced', order!.items.length === 1 && Number(order!.totalAmount) === 10)
    check('card choice and old payment intent cleared', order!.paymentMethod === null && order!.stripePaymentIntentId === null)

    await prisma.pizzaOrder.update({ where: { id: orderId }, data: { paymentMethod: 'pay_later' } })
    await savePricedOrder({ ...base, existingPaymentMethod: 'pay_later', ...price([{ flavorId: pep.id, quantity: 1 }]), notes: null })
    order = (await prisma.pizzaOrder.findUnique({ where: { id: orderId } })) as typeof order
    check('a pay-later choice survives an edit', order!.paymentMethod === 'pay_later')

    section('Card payment must match the order total')
    const bad = await markPizzaOrderPaidFromStripe({ orderId, paymentIntentId: 'pi_wrong', amountReceivedCents: 1000 })
    order = (await prisma.pizzaOrder.findUnique({ where: { id: orderId } })) as typeof order
    check('wrong amount is not marked paid', !bad.ok && bad.reason === 'amount_mismatch' && order!.paymentStatus === 'unpaid')

    const good = await markPizzaOrderPaidFromStripe({ orderId, paymentIntentId: 'pi_ok', amountReceivedCents: 1200, receiptUrl: 'https://r.test/1' })
    order = (await prisma.pizzaOrder.findUnique({ where: { id: orderId } })) as typeof order
    check('matching amount marks it paid by card', good.ok && order!.paymentStatus === 'paid' && order!.paymentMethod === 'card' && !!order!.paidAt)
    check('receipt and intent id stored', order!.receiptUrl === 'https://r.test/1' && order!.stripePaymentIntentId === 'pi_ok')
    const again = await markPizzaOrderPaidFromStripe({ orderId, paymentIntentId: 'pi_ok', amountReceivedCents: 1200 })
    check('replaying the webhook is harmless', again.ok)
    check('unknown order is reported, not thrown', (await markPizzaOrderPaidFromStripe({ orderId: randomUUID(), paymentIntentId: 'x', amountReceivedCents: 1 })).reason === 'order_not_found')

    section('Emails')
    await prisma.groupRegistration.update({ where: { id: group.id }, data: { groupName: 'Evil <script>alert(1)</script> Youth', groupLeaderName: 'Lee "L" <b>' } })
    const ctx = await loadPizzaEmailContext(group.id)
    check('email context loads the order, group and org', !!ctx && ctx.order?.totalPizzas === 1 && ctx.leaderEmail === 'lee@example.com')
    const conf = buildPizzaEmail('order_confirmation', ctx!)
    check('confirmation lists the order and total', conf.html.includes('Pepperoni') && conf.html.includes('$12.00'))
    check('group-entered text is HTML-escaped in the body', !conf.html.includes('<script>alert(1)</script>') && !conf.html.includes('Lee "L" <b>'))
    const rem = buildPizzaEmail('reminder_unpaid', { ...ctx!, order: { ...ctx!.order!, paymentStatus: 'unpaid' } }, 'Bring <i>cash</i>')
    check('reminder includes the org message, escaped', rem.html.includes('Bring &lt;i&gt;cash&lt;/i&gt;') && rem.html.includes('$12.00'))
    check('no-order reminder works without an order', buildPizzaEmail('reminder_no_order', { ...ctx!, order: null }).subject.includes('order pizza'))

    section('Retiring a flavor keeps past orders')
    await prisma.pizzaFlavor.update({ where: { id: pep.id }, data: { isActive: false } })
    const items = await prisma.pizzaOrderItem.findMany({ where: { orderId } })
    check('order items still show the flavor name', items.some((i) => i.flavorName === 'Pepperoni'))

    section('Cleanup cascades')
    await prisma.groupRegistration.delete({ where: { id: group.id } })
    check('deleting a group registration removes its pizza order and items',
      (await prisma.pizzaOrder.count({ where: { id: orderId } })) === 0 &&
      (await prisma.pizzaOrderItem.count({ where: { orderId } })) === 0)
    await prisma.event.delete({ where: { id: event.id } })
    check('deleting the event removes the fundraiser and flavors',
      (await prisma.pizzaFundraiser.count({ where: { eventId: event.id } })) === 0 &&
      (await prisma.pizzaFlavor.count({ where: { fundraiserId: fundraiser.id } })) === 0)
  } finally {
    await prisma.groupRegistration.deleteMany({ where: { organizationId: org.id } })
    await deleteOrg(prisma, org.id)
    await prisma.$disconnect()
  }
  finish()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})

/**
 * Pizza fundraiser rules: pricing a group's order on the server, when ordering
 * is open, which payment options show, and admin settings validation.
 *
 * Run: npx tsx tests/pizza/pizza.test.ts
 */

import { check, section, finish } from '../lux/helpers'
import {
  priceOrder,
  isOrderingOpen,
  availablePaymentMethods,
  validatePizzaSettings,
  flavorUnitPrice,
  netCollected,
} from '../../src/lib/pizza'
import { hasPermission, PORTAL_ONLY_ROLES, PORTAL_ONLY_HOME } from '../../src/lib/permissions'

const flavors = [
  { id: 'cheese', name: 'Cheese', price: null, isActive: true },
  { id: 'pep', name: 'Pepperoni', price: 12.5, isActive: true },
  { id: 'old', name: 'Retired', price: null, isActive: false },
]
const fundraiser = { pricePerPizza: 10 }

section('Pricing an order')
{
  const r = priceOrder([{ flavorId: 'cheese', quantity: 3 }, { flavorId: 'pep', quantity: 2 }], fundraiser, flavors)
  check('flat price used when a flavor has none, override used otherwise',
    r.ok && r.totalPizzas === 5 && r.totalAmount === 55)
  check('flavor names and unit prices are snapshotted on the lines',
    r.ok && r.lines.find((l) => l.flavorId === 'pep')?.unitPrice === 12.5 && r.lines[0].flavorName === 'Cheese')
}
{
  const r = priceOrder([{ flavorId: 'cheese', quantity: 0 }, { flavorId: 'pep', quantity: 1 }], fundraiser, flavors)
  check('zero-quantity lines are dropped', r.ok && r.lines.length === 1)
}
{
  const r = priceOrder([{ flavorId: 'cheese', quantity: 1 }, { flavorId: 'cheese', quantity: 2 }], fundraiser, flavors)
  check('duplicate flavor lines are merged', r.ok && r.lines.length === 1 && r.totalPizzas === 3)
}
{
  const r = priceOrder([{ flavorId: 'cheese', quantity: 3 }], { pricePerPizza: 8.333 }, flavors)
  check('unit price rounds to cents first, so total matches what the group sees ($8.33 x 3)', r.ok && r.totalAmount === 24.99)
}
check('rejects an unknown flavor', !priceOrder([{ flavorId: 'nope', quantity: 1 }], fundraiser, flavors).ok)
check('rejects a retired flavor', !priceOrder([{ flavorId: 'old', quantity: 1 }], fundraiser, flavors).ok)
check('rejects negative quantities', !priceOrder([{ flavorId: 'cheese', quantity: -1 }], fundraiser, flavors).ok)
check('rejects fractional quantities', !priceOrder([{ flavorId: 'cheese', quantity: 1.5 }], fundraiser, flavors).ok)
check('rejects absurd quantities', !priceOrder([{ flavorId: 'cheese', quantity: 100000 }], fundraiser, flavors).ok)
check('rejects non-array input', !priceOrder('lots', fundraiser, flavors).ok)
check('flavorUnitPrice falls back to the standard price', flavorUnitPrice({ price: null }, fundraiser) === 10)

section('Ordering window')
{
  const now = new Date('2026-12-18T12:00:00Z')
  check('open with no deadline', isOrderingOpen({ enabled: true, orderDeadline: null }, now))
  check('open before the deadline', isOrderingOpen({ enabled: true, orderDeadline: new Date('2026-12-19T00:00:00Z') }, now))
  check('closed after the deadline', !isOrderingOpen({ enabled: true, orderDeadline: new Date('2026-12-18T11:00:00Z') }, now))
  check('closed when switched off', !isOrderingOpen({ enabled: false, orderDeadline: null }, now))
}

section('Payment options')
{
  const base = { enabled: true, orderDeadline: null, pricePerPizza: 10, cardEnabled: false, externalPayEnabled: false, externalPayUrl: null, payLaterEnabled: false }
  check('nothing on = no options', availablePaymentMethods(base).length === 0)
  check('all three can be on together',
    availablePaymentMethods({ ...base, cardEnabled: true, externalPayEnabled: true, externalPayUrl: 'https://x.test', payLaterEnabled: true }).join() === 'card,external,pay_later')
  check('outside link without a URL is not offered',
    !availablePaymentMethods({ ...base, externalPayEnabled: true, externalPayUrl: null }).includes('external'))
}

section('Admin settings validation')
{
  const good = {
    enabled: true, title: 'Fundraiser', pricePerPizza: 10,
    flavors: [{ name: 'Cheese' }, { name: 'Pepperoni', price: 12 }],
    payLaterEnabled: true,
  }
  check('valid settings pass', validatePizzaSettings(good).ok)
  check('cannot open with no flavors', !validatePizzaSettings({ ...good, flavors: [] }).ok)
  check('cannot open with no way to pay', !validatePizzaSettings({ ...good, payLaterEnabled: false }).ok)
  check('cannot open with no price anywhere', !validatePizzaSettings({ ...good, pricePerPizza: 0 }).ok)
  check('per-flavor prices can replace the standard price',
    validatePizzaSettings({ ...good, pricePerPizza: 0, flavors: [{ name: 'A', price: 9 }, { name: 'B', price: 11 }] }).ok)
  check('outside link must be http(s)', !validatePizzaSettings({ ...good, externalPayEnabled: true, externalPayUrl: 'javascript:alert(1)' }).ok)
  check('outside link required when that option is on', !validatePizzaSettings({ ...good, externalPayEnabled: true, externalPayUrl: '' }).ok)
  check('duplicate flavor names are rejected', !validatePizzaSettings({ ...good, flavors: [{ name: 'Cheese' }, { name: 'cheese' }] }).ok)
  check('negative price is rejected', !validatePizzaSettings({ ...good, pricePerPizza: -1 }).ok)
  check('a draft (off) can be saved incomplete', validatePizzaSettings({ enabled: false, flavors: [] }).ok)
}

section('Money kept (net of refunds)')
{
  check('unpaid counts as zero', netCollected({ paymentStatus: 'unpaid', totalAmount: 50 }) === 0)
  check('paid counts in full', netCollected({ paymentStatus: 'paid', totalAmount: 50 }) === 50)
  check('partial refund is subtracted', netCollected({ paymentStatus: 'paid', totalAmount: 50, refundedAmount: 12.5 }) === 37.5)
  check('fully refunded counts as zero', netCollected({ paymentStatus: 'refunded', totalAmount: 50, refundedAmount: 50 }) === 0)
}

section('Automatic reminder setting')
{
  const base = {
    enabled: true, title: 'Fundraiser', pricePerPizza: 10,
    flavors: [{ name: 'Cheese' }], payLaterEnabled: true,
  }
  const deadline = new Date(Date.now() + 10 * 86400000).toISOString()
  check('reminder days with a deadline pass', validatePizzaSettings({ ...base, orderDeadline: deadline, autoRemindDaysBefore: 3 }).ok)
  check('reminder days need a deadline', !validatePizzaSettings({ ...base, autoRemindDaysBefore: 3 }).ok)
  check('reminder days above 14 are rejected', !validatePizzaSettings({ ...base, orderDeadline: deadline, autoRemindDaysBefore: 30 }).ok)
  check('reminder days of zero are rejected', !validatePizzaSettings({ ...base, orderDeadline: deadline, autoRemindDaysBefore: 0 }).ok)
}

section('Pizza coordinator role')
{
  check('can open the pizza section', hasPermission('pizza_coordinator', 'pizza.access'))
  check('cannot edit event settings', !hasPermission('pizza_coordinator', 'events.edit'))
  check('cannot refund payments', !hasPermission('pizza_coordinator', 'payments.refund'))
  check('cannot view the financial report', !hasPermission('pizza_coordinator', 'reports.view_financial'))
  check('is portal-only and lands on the pizza page',
    PORTAL_ONLY_ROLES.includes('pizza_coordinator') && PORTAL_ONLY_HOME['pizza_coordinator'] === '/coordinator/pizza')
  check('org admin has pizza access', hasPermission('org_admin', 'pizza.access'))
}

finish()

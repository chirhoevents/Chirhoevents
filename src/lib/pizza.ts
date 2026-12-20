/**
 * Pizza fundraiser: shared rules for the org admin and group leader sides.
 *
 * An org switches this on per event. Group leaders then place one order for
 * their group (quantity per flavor). Prices are always recomputed on the
 * server from the org's current settings; the browser's totals are never
 * trusted.
 */

import { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'

export const PIZZA_PAYMENT_METHODS = ['card', 'external', 'pay_later'] as const
export type PizzaPaymentMethod = (typeof PIZZA_PAYMENT_METHODS)[number]

export const PIZZA_MAX_PER_FLAVOR = 500
export const PIZZA_MAX_FLAVORS = 30

export interface PizzaFundraiserLike {
  enabled: boolean
  orderDeadline: Date | null
  pricePerPizza: Prisma.Decimal | number | string
  cardEnabled: boolean
  externalPayEnabled: boolean
  externalPayUrl: string | null
  payLaterEnabled: boolean
}

export interface PizzaFlavorLike {
  price: Prisma.Decimal | number | string | null
}

/**
 * Money actually kept from an order: what was paid minus any refund. Unpaid
 * and fully refunded orders count as zero.
 */
export function netCollected(order: {
  paymentStatus: string
  totalAmount: Prisma.Decimal | number | string
  refundedAmount?: Prisma.Decimal | number | string | null
}): number {
  if (order.paymentStatus !== 'paid') return 0
  return roundMoney(Number(order.totalAmount) - Number(order.refundedAmount ?? 0))
}

/** Dollars, rounded to cents. */
export function roundMoney(n: number): number {
  return Math.round(n * 100) / 100
}

export function flavorUnitPrice(
  flavor: PizzaFlavorLike,
  fundraiser: Pick<PizzaFundraiserLike, 'pricePerPizza'>
): number {
  const raw = flavor.price ?? fundraiser.pricePerPizza
  return roundMoney(Number(raw))
}

export function isOrderingOpen(
  fundraiser: Pick<PizzaFundraiserLike, 'enabled' | 'orderDeadline'>,
  now: Date = new Date()
): boolean {
  if (!fundraiser.enabled) return false
  if (fundraiser.orderDeadline && now.getTime() >= new Date(fundraiser.orderDeadline).getTime()) {
    return false
  }
  return true
}

/** Which payment choices the org currently offers. */
export function availablePaymentMethods(fundraiser: PizzaFundraiserLike): PizzaPaymentMethod[] {
  const methods: PizzaPaymentMethod[] = []
  if (fundraiser.cardEnabled) methods.push('card')
  if (fundraiser.externalPayEnabled && fundraiser.externalPayUrl) methods.push('external')
  if (fundraiser.payLaterEnabled) methods.push('pay_later')
  return methods
}

export interface OrderLineInput {
  flavorId: string
  quantity: number
}

export interface PricedLine {
  flavorId: string
  flavorName: string
  unitPrice: number
  quantity: number
}

/**
 * Validate the group leader's requested quantities against the org's active
 * flavors and price them. Lines with quantity 0 are dropped.
 */
export function priceOrder(
  rawItems: unknown,
  fundraiser: Pick<PizzaFundraiserLike, 'pricePerPizza'>,
  flavors: Array<{ id: string; name: string; price: Prisma.Decimal | number | string | null; isActive: boolean }>
): { ok: true; lines: PricedLine[]; totalPizzas: number; totalAmount: number } | { ok: false; error: string } {
  if (!Array.isArray(rawItems)) return { ok: false, error: 'Invalid order.' }

  const byId = new Map(flavors.map((f) => [f.id, f]))
  const merged = new Map<string, number>()

  for (const raw of rawItems) {
    const flavorId = typeof raw?.flavorId === 'string' ? raw.flavorId : ''
    const quantity = Number(raw?.quantity)
    if (!flavorId || !byId.has(flavorId)) {
      return { ok: false, error: 'One of the flavors is no longer available. Please refresh and try again.' }
    }
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > PIZZA_MAX_PER_FLAVOR) {
      return { ok: false, error: `Quantities must be whole numbers from 0 to ${PIZZA_MAX_PER_FLAVOR}.` }
    }
    if (quantity === 0) continue
    merged.set(flavorId, (merged.get(flavorId) || 0) + quantity)
  }

  const lines: PricedLine[] = []
  for (const [flavorId, quantity] of merged) {
    const flavor = byId.get(flavorId)!
    if (!flavor.isActive) {
      return { ok: false, error: `"${flavor.name}" is no longer available. Please refresh and try again.` }
    }
    if (quantity > PIZZA_MAX_PER_FLAVOR) {
      return { ok: false, error: `Quantities must be whole numbers from 0 to ${PIZZA_MAX_PER_FLAVOR}.` }
    }
    lines.push({
      flavorId,
      flavorName: flavor.name,
      unitPrice: flavorUnitPrice(flavor, fundraiser),
      quantity,
    })
  }

  const totalPizzas = lines.reduce((sum, l) => sum + l.quantity, 0)
  const totalAmount = roundMoney(lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0))
  return { ok: true, lines, totalPizzas, totalAmount }
}

// ---------------------------------------------------------------------------
// Admin settings validation
// ---------------------------------------------------------------------------

export interface PizzaSettingsInput {
  autoRemindDaysBefore: number | null
  enabled: boolean
  title: string
  note: string | null
  pickupInfo: string | null
  pricePerPizza: number
  orderDeadline: Date | null
  cardEnabled: boolean
  externalPayEnabled: boolean
  externalPayUrl: string | null
  externalPayNote: string | null
  payLaterEnabled: boolean
  payLaterNote: string | null
  flavors: Array<{ id?: string; name: string; price: number | null; isActive: boolean }>
}

const text = (v: unknown, max: number): string | null => {
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t ? t.slice(0, max) : null
}

function parsePrice(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  if (!Number.isFinite(n) || n < 0 || n > 100000) return NaN
  return roundMoney(n)
}

export function validatePizzaSettings(
  raw: any
): { ok: true; value: PizzaSettingsInput } | { ok: false; error: string } {
  const enabled = !!raw?.enabled
  const title = text(raw?.title, 150) || 'Pizza Fundraiser'

  const price = parsePrice(raw?.pricePerPizza)
  if (price !== null && Number.isNaN(price)) return { ok: false, error: 'Enter a valid price per pizza.' }

  let orderDeadline: Date | null = null
  if (raw?.orderDeadline) {
    const d = new Date(raw.orderDeadline)
    if (Number.isNaN(d.getTime())) return { ok: false, error: 'The order deadline is not a valid date.' }
    orderDeadline = d
  }

  const externalPayEnabled = !!raw?.externalPayEnabled
  const externalPayUrl = text(raw?.externalPayUrl, 2000)
  if (externalPayUrl && !/^https?:\/\//i.test(externalPayUrl)) {
    return { ok: false, error: 'The payment link must start with http:// or https://' }
  }
  if (externalPayEnabled && !externalPayUrl) {
    return { ok: false, error: 'Add the payment link, or turn off "Pay elsewhere".' }
  }

  let autoRemindDaysBefore: number | null = null
  if (raw?.autoRemindDaysBefore !== null && raw?.autoRemindDaysBefore !== undefined && raw?.autoRemindDaysBefore !== '') {
    const days = Number(raw.autoRemindDaysBefore)
    if (!Number.isInteger(days) || days < 1 || days > 14) {
      return { ok: false, error: 'Automatic reminders can go out 1 to 14 days before the deadline.' }
    }
    if (!orderDeadline) {
      return { ok: false, error: 'Set an order deadline to use automatic reminders.' }
    }
    autoRemindDaysBefore = days
  }

  const flavorsRaw: any[] = Array.isArray(raw?.flavors) ? raw.flavors : []
  if (flavorsRaw.length > PIZZA_MAX_FLAVORS) {
    return { ok: false, error: `You can have at most ${PIZZA_MAX_FLAVORS} flavors.` }
  }
  const flavors: PizzaSettingsInput['flavors'] = []
  const seen = new Set<string>()
  for (const f of flavorsRaw) {
    const name = text(f?.name, 100)
    if (!name) return { ok: false, error: 'Every flavor needs a name.' }
    if (seen.has(name.toLowerCase())) return { ok: false, error: `"${name}" is listed twice.` }
    seen.add(name.toLowerCase())
    const flavorPrice = parsePrice(f?.price)
    if (flavorPrice !== null && Number.isNaN(flavorPrice)) {
      return { ok: false, error: `Enter a valid price for "${name}", or leave it blank to use the standard price.` }
    }
    flavors.push({
      id: typeof f?.id === 'string' && f.id ? f.id : undefined,
      name,
      price: flavorPrice,
      isActive: f?.isActive !== false,
    })
  }

  const activeFlavors = flavors.filter((f) => f.isActive)
  if (enabled) {
    if (activeFlavors.length === 0) {
      return { ok: false, error: 'Add at least one flavor before opening orders.' }
    }
    // Every active flavor needs a price from somewhere
    if ((price === null || price <= 0) && activeFlavors.some((f) => f.price === null || f.price <= 0)) {
      return { ok: false, error: 'Set a price per pizza (or a price on every flavor).' }
    }
    const payLaterEnabled = !!raw?.payLaterEnabled
    if (!raw?.cardEnabled && !externalPayEnabled && !payLaterEnabled) {
      return { ok: false, error: 'Turn on at least one way for groups to pay.' }
    }
  }

  return {
    ok: true,
    value: {
      autoRemindDaysBefore,
      enabled,
      title,
      note: text(raw?.note, 5000),
      pickupInfo: text(raw?.pickupInfo, 5000),
      pricePerPizza: price ?? 0,
      orderDeadline,
      cardEnabled: !!raw?.cardEnabled,
      externalPayEnabled,
      externalPayUrl,
      externalPayNote: text(raw?.externalPayNote, 2000),
      payLaterEnabled: !!raw?.payLaterEnabled,
      payLaterNote: text(raw?.payLaterNote, 2000),
      flavors,
    },
  }
}

// ---------------------------------------------------------------------------
// Marking an order paid (shared by the Stripe webhook and the confirm route)
// ---------------------------------------------------------------------------

/**
 * Mark a pizza order paid after a successful Stripe payment. Idempotent, and
 * refuses to mark it paid if the amount Stripe collected doesn't match the
 * order's current total (e.g. the order was edited mid-checkout).
 */
export async function markPizzaOrderPaidFromStripe(args: {
  orderId: string
  paymentIntentId: string
  amountReceivedCents: number
  receiptUrl?: string | null
}): Promise<{ ok: boolean; reason?: string; alreadyPaid?: boolean; groupRegistrationId?: string }> {
  const order = await prisma.pizzaOrder.findUnique({ where: { id: args.orderId } })
  if (!order) return { ok: false, reason: 'order_not_found' }
  if (order.paymentStatus === 'paid') {
    return { ok: true, alreadyPaid: true, groupRegistrationId: order.groupRegistrationId }
  }

  const expectedCents = Math.round(Number(order.totalAmount) * 100)
  if (expectedCents !== args.amountReceivedCents) {
    console.error(
      `[Pizza] Payment ${args.paymentIntentId} for order ${order.id} was ${args.amountReceivedCents}c but the order total is ${expectedCents}c. Not marking paid; needs manual review.`
    )
    return { ok: false, reason: 'amount_mismatch' }
  }

  await prisma.pizzaOrder.update({
    where: { id: order.id },
    data: {
      paymentStatus: 'paid',
      paymentMethod: 'card',
      paidAt: new Date(),
      stripePaymentIntentId: args.paymentIntentId,
      receiptUrl: args.receiptUrl ?? order.receiptUrl,
    },
  })
  return { ok: true, groupRegistrationId: order.groupRegistrationId }
}

// ---------------------------------------------------------------------------
// Saving a group's order
// ---------------------------------------------------------------------------

/**
 * Create or replace a group's order from already-priced lines. Replacing an
 * order clears any started card checkout and the "pay by card" choice, since
 * both were for the old total. Returns the id of the saved order.
 */
export async function savePricedOrder(args: {
  fundraiserId: string
  eventId: string
  organizationId: string
  groupRegistrationId: string
  existingPaymentMethod: string | null
  lines: PricedLine[]
  totalPizzas: number
  totalAmount: number
  notes: string | null
}): Promise<string> {
  return prisma.$transaction(async (tx) => {
    const saved = await tx.pizzaOrder.upsert({
      where: { groupRegistrationId: args.groupRegistrationId },
      create: {
        fundraiserId: args.fundraiserId,
        eventId: args.eventId,
        organizationId: args.organizationId,
        groupRegistrationId: args.groupRegistrationId,
        totalPizzas: args.totalPizzas,
        totalAmount: args.totalAmount,
        notes: args.notes,
      },
      update: {
        totalPizzas: args.totalPizzas,
        totalAmount: args.totalAmount,
        notes: args.notes,
        stripePaymentIntentId: null,
        paymentMethod: args.existingPaymentMethod === 'card' ? null : args.existingPaymentMethod,
        // Saving a change answers any pending "please change my order" request
        changeRequestedAt: null,
        changeRequestNote: null,
        // The contents changed, so what was packed no longer matches
        packedAt: null,
        pickedUpAt: null,
      },
    })
    await tx.pizzaOrderItem.deleteMany({ where: { orderId: saved.id } })
    await tx.pizzaOrderItem.createMany({
      data: args.lines.map((l) => ({
        orderId: saved.id,
        flavorId: l.flavorId,
        flavorName: l.flavorName,
        unitPrice: l.unitPrice,
        quantity: l.quantity,
      })),
    })
    return saved.id
  })
}

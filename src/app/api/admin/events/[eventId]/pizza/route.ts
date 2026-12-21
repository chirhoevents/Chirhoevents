import { NextRequest, NextResponse } from 'next/server'
import { verifyEventAccessWithPermission, verifyPizzaAccess } from '@/lib/api-auth'
import { prisma } from '@/lib/prisma'
import { validatePizzaSettings } from '@/lib/pizza'

function serialize(
  fundraiser: any | null,
  flavors: any[]
) {
  return {
    configured: !!fundraiser,
    enabled: fundraiser?.enabled ?? false,
    title: fundraiser?.title ?? 'Pizza Fundraiser',
    note: fundraiser?.note ?? '',
    pickupInfo: fundraiser?.pickupInfo ?? '',
    pricePerPizza: fundraiser ? Number(fundraiser.pricePerPizza) : 0,
    orderDeadline: fundraiser?.orderDeadline ?? null,
    cardEnabled: fundraiser?.cardEnabled ?? false,
    externalPayEnabled: fundraiser?.externalPayEnabled ?? false,
    externalPayUrl: fundraiser?.externalPayUrl ?? '',
    externalPayNote: fundraiser?.externalPayNote ?? '',
    payLaterEnabled: fundraiser?.payLaterEnabled ?? true,
    payLaterNote: fundraiser?.payLaterNote ?? '',
    autoRemindDaysBefore: fundraiser?.autoRemindDaysBefore ?? null,
    autoReminderSentAt: fundraiser?.autoReminderSentAt ?? null,
    flavors: flavors.map((f) => ({
      id: f.id,
      name: f.name,
      price: f.price === null ? null : Number(f.price),
      isActive: f.isActive,
    })),
  }
}

// GET - pizza fundraiser settings for an event
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    const { error, event } = await verifyPizzaAccess(request, eventId, '[GET Pizza]')
    if (error) return error

    const fundraiser = await prisma.pizzaFundraiser.findUnique({
      where: { eventId },
      include: { flavors: { orderBy: { displayOrder: 'asc' } } },
    })

    const org = await prisma.organization.findUnique({
      where: { id: event!.organizationId },
      select: { stripeAccountId: true, stripeChargesEnabled: true },
    })

    return NextResponse.json({
      eventName: event!.name,
      stripeReady: !!(org?.stripeAccountId && org.stripeChargesEnabled),
      settings: serialize(fundraiser, fundraiser?.flavors ?? []),
    })
  } catch (err) {
    console.error('Error fetching pizza settings:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

// PUT - save pizza fundraiser settings and flavors
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params
    // Changing prices, flavors and payment options takes event-edit rights; the
    // Pizza Coordinator can run orders but not change the fundraiser itself.
    const { error, event, effectiveOrgId } = await verifyEventAccessWithPermission(request, eventId, 'events.edit', {
      friendlyName: 'Editing events',
      logPrefix: '[PUT Pizza]',
    })
    if (error) return error

    const parsed = validatePizzaSettings(await request.json())
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    const v = parsed.value

    if (v.enabled && v.cardEnabled) {
      const org = await prisma.organization.findUnique({
        where: { id: event!.organizationId },
        select: { stripeAccountId: true, stripeChargesEnabled: true },
      })
      if (!org?.stripeAccountId || !org.stripeChargesEnabled) {
        return NextResponse.json(
          { error: 'Card payments need Stripe to be connected first (Settings → Payments). Turn off "Pay by card" or finish connecting Stripe.' },
          { status: 400 }
        )
      }
    }

    const orgId = effectiveOrgId || event!.organizationId

    await prisma.$transaction(async (tx) => {
      const data = {
        enabled: v.enabled,
        title: v.title,
        note: v.note,
        pickupInfo: v.pickupInfo,
        pricePerPizza: v.pricePerPizza,
        orderDeadline: v.orderDeadline,
        cardEnabled: v.cardEnabled,
        externalPayEnabled: v.externalPayEnabled,
        externalPayUrl: v.externalPayUrl,
        externalPayNote: v.externalPayNote,
        payLaterEnabled: v.payLaterEnabled,
        payLaterNote: v.payLaterNote,
      }
      const before = await tx.pizzaFundraiser.findUnique({ where: { eventId } })
      const reminderData = {
        autoRemindDaysBefore: v.autoRemindDaysBefore,
        // A new deadline or new timing earns a fresh automatic reminder
        autoReminderSentAt:
          before &&
          before.autoRemindDaysBefore === v.autoRemindDaysBefore &&
          before.orderDeadline?.getTime() === v.orderDeadline?.getTime()
            ? before.autoReminderSentAt
            : null,
      }
      const fundraiser = await tx.pizzaFundraiser.upsert({
        where: { eventId },
        create: { eventId, organizationId: orgId, ...data, ...reminderData },
        update: { ...data, ...reminderData },
      })

      // Flavors: update existing, create new, and retire (not delete) ones the
      // admin removed so past orders still point at them.
      const existing = await tx.pizzaFlavor.findMany({ where: { fundraiserId: fundraiser.id } })
      const existingIds = new Set(existing.map((f) => f.id))
      const keptIds = new Set<string>()

      for (let i = 0; i < v.flavors.length; i++) {
        const f = v.flavors[i]
        if (f.id && existingIds.has(f.id)) {
          keptIds.add(f.id)
          await tx.pizzaFlavor.update({
            where: { id: f.id },
            data: { name: f.name, price: f.price, isActive: f.isActive, displayOrder: i },
          })
        } else {
          await tx.pizzaFlavor.create({
            data: {
              fundraiserId: fundraiser.id,
              name: f.name,
              price: f.price,
              isActive: f.isActive,
              displayOrder: i,
            },
          })
        }
      }

      for (const old of existing) {
        if (keptIds.has(old.id)) continue
        const used = await tx.pizzaOrderItem.count({ where: { flavorId: old.id } })
        if (used > 0) {
          await tx.pizzaFlavor.update({ where: { id: old.id }, data: { isActive: false } })
        } else {
          await tx.pizzaFlavor.delete({ where: { id: old.id } })
        }
      }
    })

    const fundraiser = await prisma.pizzaFundraiser.findUnique({
      where: { eventId },
      include: { flavors: { orderBy: { displayOrder: 'asc' } } },
    })
    return NextResponse.json({ success: true, settings: serialize(fundraiser, fundraiser?.flavors ?? []) })
  } catch (err) {
    console.error('Error saving pizza settings:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

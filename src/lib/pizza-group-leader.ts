import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { getClerkUserIdFromRequest } from '@/lib/jwt-auth-helper'

/**
 * Shared lookup for the group leader pizza routes: the signed-in leader's
 * (non-cancelled) registration for the event, plus that event's fundraiser
 * and the leader's existing order.
 */
export async function loadGroupLeaderPizza(request: NextRequest, eventId: string | null) {
  const userId = await getClerkUserIdFromRequest(request)
  if (!userId) {
    return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) } as const
  }
  if (!eventId) {
    return { error: NextResponse.json({ error: 'Missing eventId' }, { status: 400 }) } as const
  }

  const registration = await prisma.groupRegistration.findFirst({
    where: { clerkUserId: userId, eventId, cancelledAt: null },
    select: {
      id: true,
      groupName: true,
      eventId: true,
      organizationId: true,
      groupLeaderEmail: true,
      event: { select: { id: true, name: true, organization: { select: { name: true } } } },
    },
  })
  if (!registration) {
    return { error: NextResponse.json({ error: 'No registration found for this event' }, { status: 404 }) } as const
  }

  const fundraiser = await prisma.pizzaFundraiser.findUnique({
    where: { eventId },
    include: { flavors: { where: { isActive: true }, orderBy: { displayOrder: 'asc' } } },
  })
  if (!fundraiser || !fundraiser.enabled) {
    return { error: NextResponse.json({ error: 'Pizza ordering is not available for this event' }, { status: 404 }) } as const
  }

  const order = await prisma.pizzaOrder.findUnique({
    where: { groupRegistrationId: registration.id },
    include: { items: true },
  })

  return { registration, fundraiser, order } as const
}

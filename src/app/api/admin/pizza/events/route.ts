import { NextRequest, NextResponse } from 'next/server'
import { getCurrentUser } from '@/lib/auth-utils'
import { getEffectiveOrgId } from '@/lib/get-effective-org'
import { getClerkUserIdFromHeader } from '@/lib/jwt-auth-helper'
import { hasPermission } from '@/lib/permissions'
import { prisma } from '@/lib/prisma'

// GET - events in the user's organization that have a pizza fundraiser turned on.
// For anyone with pizza.access (admins and the Pizza Coordinator).
export async function GET(request: NextRequest) {
  try {
    const overrideUserId = await getClerkUserIdFromHeader(request)
    const user = await getCurrentUser(overrideUserId)
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const allowed = hasPermission(user.role, 'pizza.access') || user.permissions?.['pizza.access'] === true
    if (!allowed) {
      return NextResponse.json({ error: 'Access denied - pizza access required' }, { status: 403 })
    }

    const organizationId = await getEffectiveOrgId(user)
    const fundraisers = await prisma.pizzaFundraiser.findMany({
      where: { organizationId, enabled: true, event: { archivedAt: null } },
      select: {
        title: true,
        orderDeadline: true,
        event: { select: { id: true, name: true, startDate: true, endDate: true, status: true } },
        _count: { select: { orders: true } },
      },
      orderBy: { event: { startDate: 'desc' } },
    })

    return NextResponse.json({
      events: fundraisers.map((f) => ({
        id: f.event.id,
        name: f.event.name,
        title: f.title,
        startDate: f.event.startDate,
        endDate: f.event.endDate,
        status: f.event.status,
        orderDeadline: f.orderDeadline,
        orderCount: f._count.orders,
      })),
    })
  } catch (err) {
    console.error('Error listing pizza events:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

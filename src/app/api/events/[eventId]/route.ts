import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

const optionalPrice = (value: unknown) => (value == null ? null : Number(value))

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ eventId: string }> }
) {
  try {
    const { eventId } = await params

    // Check if eventId is a UUID or a slug
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(eventId)

    const event = await prisma.event.findUnique({
      where: isUuid ? { id: eventId } : { slug: eventId },
      include: {
        pricing: true,
        settings: true,
        dayPassOptions: true,
      },
    })

    if (!event) {
      return NextResponse.json(
        { error: 'Event not found' },
        { status: 404 }
      )
    }

    // Determine registration status (don't block access, let frontend handle display)
    const now = new Date()
    const registrationOpen = event.registrationOpenDate && now >= new Date(event.registrationOpenDate)
    const registrationClosed = event.registrationCloseDate && now >= new Date(event.registrationCloseDate)
    const isRegistrationOpen = registrationOpen && !registrationClosed

    // Fetch depositPerPerson directly via raw query (Prisma client may not have this field)
    const depositPerPersonResult = await prisma.$queryRaw<Array<{ deposit_per_person: boolean | null }>>`
      SELECT deposit_per_person FROM event_pricing WHERE event_id = ${event.id}::uuid LIMIT 1
    `
    const depositPerPerson = depositPerPersonResult[0]?.deposit_per_person ?? true

    const startDateStr = event.startDate instanceof Date
      ? event.startDate.toISOString().split('T')[0]
      : String(event.startDate).split('T')[0]
    const endDateStr = event.endDate instanceof Date
      ? event.endDate.toISOString().split('T')[0]
      : String(event.endDate).split('T')[0]

    return NextResponse.json({
      id: event.id,
      name: event.name,
      slug: event.slug,
      description: event.description,
      startDate: event.startDate,
      endDate: event.endDate,
      isOneDayEvent: startDateStr === endDateStr,
      locationName: event.locationName,
      capacityRemaining: event.capacityRemaining,
      registrationOpenDate: event.registrationOpenDate,
      registrationCloseDate: event.registrationCloseDate,
      isRegistrationOpen,
      // Same either-toggle rule as the waitlist API and landing page
      waitlistEnabled: event.settings?.waitlistEnabled ?? event.enableWaitlist,
      pricing: {
        youthRegularPrice: Number(event.pricing?.youthRegularPrice || 0),
        youthEarlyBirdPrice: event.pricing?.youthEarlyBirdPrice ? Number(event.pricing.youthEarlyBirdPrice) : null,
        chaperoneRegularPrice: Number(event.pricing?.chaperoneRegularPrice || 0),
        chaperoneEarlyBirdPrice: event.pricing?.chaperoneEarlyBirdPrice ? Number(event.pricing.chaperoneEarlyBirdPrice) : null,
        priestPrice: Number(event.pricing?.priestPrice || 0),
        youthLatePrice: event.pricing?.youthLatePrice ? Number(event.pricing.youthLatePrice) : null,
        chaperoneLatePrice: event.pricing?.chaperoneLatePrice ? Number(event.pricing.chaperoneLatePrice) : null,
        earlyBirdDeadline: event.pricing?.earlyBirdDeadline || null,
        regularDeadline: event.pricing?.regularDeadline || null,
        fullPaymentDeadline: event.pricing?.fullPaymentDeadline || null,
        depositAmount: event.pricing?.depositAmount ? Number(event.pricing.depositAmount) : null,
        depositPercentage: event.pricing?.depositPercentage ? Number(event.pricing.depositPercentage) : null,
        depositPerPerson: depositPerPerson,
        requireFullPayment: event.pricing?.requireFullPayment || false,
        onCampusYouthPrice: event.pricing?.onCampusYouthPrice ? Number(event.pricing.onCampusYouthPrice) : undefined,
        offCampusYouthPrice: event.pricing?.offCampusYouthPrice ? Number(event.pricing.offCampusYouthPrice) : undefined,
        dayPassYouthPrice: event.pricing?.dayPassYouthPrice ? Number(event.pricing.dayPassYouthPrice) : undefined,
        onCampusChaperonePrice: event.pricing?.onCampusChaperonePrice ? Number(event.pricing.onCampusChaperonePrice) : undefined,
        offCampusChaperonePrice: event.pricing?.offCampusChaperonePrice ? Number(event.pricing.offCampusChaperonePrice) : undefined,
        dayPassChaperonePrice: event.pricing?.dayPassChaperonePrice ? Number(event.pricing.dayPassChaperonePrice) : undefined,
        // Individual registration prices: null = not set, 0 = free. The
        // individual form and review page price with these, the same way the
        // registration API does, so what people see is what they're charged.
        individualBasePrice: optionalPrice(event.pricing?.individualBasePrice),
        individualEarlyBirdPrice: optionalPrice(event.pricing?.individualEarlyBirdPrice),
        individualOffCampusPrice: optionalPrice(event.pricing?.individualOffCampusPrice),
        individualDayPassPrice: optionalPrice(event.pricing?.individualDayPassPrice),
        singleRoomPrice: optionalPrice(event.pricing?.singleRoomPrice),
        doubleRoomPrice: optionalPrice(event.pricing?.doubleRoomPrice),
        tripleRoomPrice: optionalPrice(event.pricing?.tripleRoomPrice),
        quadRoomPrice: optionalPrice(event.pricing?.quadRoomPrice),
        individualMealPackagePrice: optionalPrice(event.pricing?.individualMealPackagePrice),
      },
      settings: event.settings,
      dayPassOptions: event.dayPassOptions?.map(opt => ({
        id: opt.id,
        date: opt.date,
        name: opt.name,
        capacity: opt.capacity,
        remaining: opt.remaining,
        price: Number(opt.price || 0),
        youthPrice: opt.youthPrice ? Number(opt.youthPrice) : null,
        chaperonePrice: opt.chaperonePrice ? Number(opt.chaperonePrice) : null,
        isActive: opt.isActive,
      })) || [],
    })
  } catch (error) {
    console.error('Error fetching event:', error)
    return NextResponse.json(
      { error: 'Failed to fetch event' },
      { status: 500 }
    )
  }
}

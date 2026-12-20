import { requireAdmin } from '@/lib/auth-utils'
import { getEffectiveOrgId } from '@/lib/get-effective-org'
import { prisma } from '@/lib/prisma'
import { notFound, redirect } from 'next/navigation'
import RegistrationDetailClient from './RegistrationDetailClient'

interface PageProps {
  params: Promise<{
    eventId: string
    registrationId: string
  }>
}

export default async function RegistrationDetailPage({ params }: PageProps) {
  const user = await requireAdmin()
  const organizationId = await getEffectiveOrgId(user)
  const { eventId, registrationId } = await params

  // Verify event exists and belongs to user's organization
  const event = await prisma.event.findUnique({
    where: {
      id: eventId,
      organizationId: organizationId,
    },
    select: {
      id: true,
      name: true,
      startDate: true,
      endDate: true,
      pricing: {
        select: {
          youthRegularPrice: true,
          chaperoneRegularPrice: true,
          onCampusYouthPrice: true,
          offCampusYouthPrice: true,
          dayPassYouthPrice: true,
          onCampusChaperonePrice: true,
          offCampusChaperonePrice: true,
          dayPassChaperonePrice: true,
          individualBasePrice: true,
          individualEarlyBirdPrice: true,
          individualOffCampusPrice: true,
          individualDayPassPrice: true,
          singleRoomPrice: true,
          doubleRoomPrice: true,
          tripleRoomPrice: true,
          quadRoomPrice: true,
          earlyBirdDeadline: true,
        },
      },
    },
  })

  if (!event) {
    notFound()
  }

  // Try to find individual registration first
  const individualRegistration = await prisma.individualRegistration.findUnique({
    where: { id: registrationId },
  })

  if (individualRegistration) {
    // Verify it belongs to this event and organization
    if (
      individualRegistration.eventId !== eventId ||
      individualRegistration.organizationId !== organizationId
    ) {
      notFound()
    }

    // Fetch payment balance
    const paymentBalance = await prisma.paymentBalance.findUnique({
      where: {
        registrationId: registrationId,
      },
    })

    // Coupons this registration used (shown next to the payment summary)
    const couponRedemptions = await prisma.couponRedemption.findMany({
      where: { registrationId, registrationType: 'individual' },
      include: { coupon: { select: { code: true, name: true } } },
      orderBy: { redeemedAt: 'asc' },
    })

    // Fetch payment history
    const payments = await prisma.payment.findMany({
      where: {
        registrationId: registrationId,
        registrationType: 'individual',
        // Hide "pay later" placeholders — shown as balance remaining instead
        paymentStatus: { not: 'pending' },
      },
      orderBy: {
        processedAt: 'desc',
      },
    })

    // Exclude non-serializable Date fields
    const { createdAt, updatedAt, ...registrationData } = individualRegistration

    // Day pass price, so a housing change can be previewed with the same
    // pricing rules the save uses
    const dayPassOption = individualRegistration.dayPassOptionId
      ? await prisma.dayPassOption.findUnique({
          where: { id: individualRegistration.dayPassOptionId },
          select: { price: true },
        })
      : null
    const optionalPrice = (value: unknown) => (value == null ? null : Number(value))

    return (
      <RegistrationDetailClient
        event={{
          ...event,
          startDate: event.startDate.toISOString(),
          endDate: event.endDate.toISOString(),
          pricing: event.pricing ? {
            youthRegularPrice: Number(event.pricing.youthRegularPrice),
            chaperoneRegularPrice: Number(event.pricing.chaperoneRegularPrice),
            onCampusYouthPrice: event.pricing.onCampusYouthPrice ? Number(event.pricing.onCampusYouthPrice) : null,
            offCampusYouthPrice: event.pricing.offCampusYouthPrice ? Number(event.pricing.offCampusYouthPrice) : null,
            dayPassYouthPrice: event.pricing.dayPassYouthPrice ? Number(event.pricing.dayPassYouthPrice) : null,
            onCampusChaperonePrice: event.pricing.onCampusChaperonePrice ? Number(event.pricing.onCampusChaperonePrice) : null,
            offCampusChaperonePrice: event.pricing.offCampusChaperonePrice ? Number(event.pricing.offCampusChaperonePrice) : null,
            dayPassChaperonePrice: event.pricing.dayPassChaperonePrice ? Number(event.pricing.dayPassChaperonePrice) : null,
            individualBasePrice: optionalPrice(event.pricing.individualBasePrice),
            individualEarlyBirdPrice: optionalPrice(event.pricing.individualEarlyBirdPrice),
            individualOffCampusPrice: optionalPrice(event.pricing.individualOffCampusPrice),
            individualDayPassPrice: optionalPrice(event.pricing.individualDayPassPrice),
            singleRoomPrice: optionalPrice(event.pricing.singleRoomPrice),
            doubleRoomPrice: optionalPrice(event.pricing.doubleRoomPrice),
            tripleRoomPrice: optionalPrice(event.pricing.tripleRoomPrice),
            quadRoomPrice: optionalPrice(event.pricing.quadRoomPrice),
            earlyBirdDeadline: event.pricing.earlyBirdDeadline?.toISOString() ?? null,
          } : null,
        }}
        registration={{
          ...registrationData,
          dayPassOptionPrice: dayPassOption ? Number(dayPassOption.price) : null,
          type: 'individual' as const,
        }}
        coupons={couponRedemptions.map((r: any) => ({
          id: r.id,
          code: r.coupon.code,
          name: r.coupon.name,
          discountApplied: Number(r.discountApplied),
        }))}
        paymentBalance={paymentBalance ? {
          id: paymentBalance.id,
          totalAmountDue: Number(paymentBalance.totalAmountDue),
          amountPaid: Number(paymentBalance.amountPaid),
          amountRemaining: Number(paymentBalance.amountRemaining),
          lateFeesApplied: Number(paymentBalance.lateFeesApplied),
          paymentStatus: paymentBalance.paymentStatus,
        } : null}
        payments={payments.map((p: any) => ({
          id: p.id,
          amount: Number(p.amount),
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentStatus: p.paymentStatus,
          processedAt: p.processedAt ? p.processedAt.toISOString() : null,
          checkNumber: p.checkNumber,
          notes: p.notes,
        }))}
      />
    )
  }

  // Try group registration
  const groupRegistration = await prisma.groupRegistration.findUnique({
    where: { id: registrationId },
    include: {
      participants: true,
    },
  })

  if (groupRegistration) {
    // Verify it belongs to this event and organization
    if (
      groupRegistration.eventId !== eventId ||
      groupRegistration.organizationId !== organizationId
    ) {
      notFound()
    }

    // Fetch payment balance
    const paymentBalance = await prisma.paymentBalance.findUnique({
      where: {
        registrationId: registrationId,
      },
    })

    // Coupons this registration used (shown next to the payment summary)
    const couponRedemptions = await prisma.couponRedemption.findMany({
      where: { registrationId, registrationType: 'group' },
      include: { coupon: { select: { code: true, name: true } } },
      orderBy: { redeemedAt: 'asc' },
    })

    // Fetch payment history
    const payments = await prisma.payment.findMany({
      where: {
        registrationId: registrationId,
        registrationType: 'group',
        // Hide "pay later" placeholders — shown as balance remaining instead
        paymentStatus: { not: 'pending' },
      },
      orderBy: {
        processedAt: 'desc',
      },
    })

    // Exclude non-serializable Date fields from group registration and participants
    const { createdAt, updatedAt, participants, ...groupRegistrationData } = groupRegistration
    const serializedParticipants = participants.map((p: any) => {
      const { createdAt, updatedAt, ...participantData } = p
      return participantData
    })

    return (
      <RegistrationDetailClient
        event={{
          ...event,
          startDate: event.startDate.toISOString(),
          endDate: event.endDate.toISOString(),
          pricing: event.pricing ? {
            youthRegularPrice: Number(event.pricing.youthRegularPrice),
            chaperoneRegularPrice: Number(event.pricing.chaperoneRegularPrice),
            onCampusYouthPrice: event.pricing.onCampusYouthPrice ? Number(event.pricing.onCampusYouthPrice) : null,
            offCampusYouthPrice: event.pricing.offCampusYouthPrice ? Number(event.pricing.offCampusYouthPrice) : null,
            dayPassYouthPrice: event.pricing.dayPassYouthPrice ? Number(event.pricing.dayPassYouthPrice) : null,
            onCampusChaperonePrice: event.pricing.onCampusChaperonePrice ? Number(event.pricing.onCampusChaperonePrice) : null,
            offCampusChaperonePrice: event.pricing.offCampusChaperonePrice ? Number(event.pricing.offCampusChaperonePrice) : null,
            dayPassChaperonePrice: event.pricing.dayPassChaperonePrice ? Number(event.pricing.dayPassChaperonePrice) : null,
          } : null,
        }}
        registration={{
          ...groupRegistrationData,
          participants: serializedParticipants,
          type: 'group' as const,
        }}
        coupons={couponRedemptions.map((r: any) => ({
          id: r.id,
          code: r.coupon.code,
          name: r.coupon.name,
          discountApplied: Number(r.discountApplied),
        }))}
        paymentBalance={paymentBalance ? {
          id: paymentBalance.id,
          totalAmountDue: Number(paymentBalance.totalAmountDue),
          amountPaid: Number(paymentBalance.amountPaid),
          amountRemaining: Number(paymentBalance.amountRemaining),
          lateFeesApplied: Number(paymentBalance.lateFeesApplied),
          paymentStatus: paymentBalance.paymentStatus,
        } : null}
        payments={payments.map((p: any) => ({
          id: p.id,
          amount: Number(p.amount),
          paymentMethod: p.paymentMethod,
          paymentType: p.paymentType,
          paymentStatus: p.paymentStatus,
          processedAt: p.processedAt ? p.processedAt.toISOString() : null,
          checkNumber: p.checkNumber,
          notes: p.notes,
        }))}
      />
    )
  }

  // Registration not found
  notFound()
}

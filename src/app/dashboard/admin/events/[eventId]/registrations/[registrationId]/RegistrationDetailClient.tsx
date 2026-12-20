'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  ArrowLeft,
  Save,
  DollarSign,
  AlertCircle,
  Calendar,
  User,
  Home,
  Shield,
  XCircle,
  AlertTriangle,
  Tag,
} from 'lucide-react'
import Link from 'next/link'
import { format } from 'date-fns'
import GroupPizzaCard from '@/components/pizza/GroupPizzaCard'
import RecordAdditionalPaymentModal from '@/components/admin/RecordAdditionalPaymentModal'
import RefundModal from '@/components/admin/RefundModal'
import ApplyCouponModal from '@/components/admin/registrations/ApplyCouponModal'
import { usePermissions } from '@/hooks/usePermissions'
import { calculateIndividualPrice, type IndividualPricing } from '@/lib/individual-registration'
import { getClergyRoleLabel } from '@/lib/clergy-roles'

interface Event {
  id: string
  name: string
  startDate: string
  endDate: string
  pricing: {
    youthRegularPrice: number
    chaperoneRegularPrice: number
    onCampusYouthPrice?: number | null
    offCampusYouthPrice?: number | null
    dayPassYouthPrice?: number | null
    onCampusChaperonePrice?: number | null
    offCampusChaperonePrice?: number | null
    dayPassChaperonePrice?: number | null
  } & IndividualPricing | null
}

interface IndividualRegistration {
  id: string
  type: 'individual'
  firstName: string
  lastName: string
  preferredName?: string | null
  email: string
  phone: string
  age: number | null
  gender?: string | null
  street?: string | null
  city?: string | null
  state?: string | null
  zip?: string | null
  housingType: string | null
  roomType?: string | null
  tShirtSize?: string | null
  preferredRoommate?: string | null
  dietaryRestrictions?: string | null
  adaAccommodations?: string | null
  emergencyContact1Name: string
  emergencyContact1Phone: string
  emergencyContact1Relation?: string | null
  emergencyContact2Name?: string | null
  emergencyContact2Phone?: string | null
  emergencyContact2Relation?: string | null
  registeredAt: Date
  [key: string]: any
}

interface GroupRegistration {
  id: string
  type: 'group'
  groupName: string
  parishName?: string | null
  groupLeaderName: string
  groupLeaderEmail: string
  groupLeaderPhone: string
  totalParticipants: number
  housingType: string | null
  registeredAt: Date
  participants?: any[]
  [key: string]: any
}

interface PaymentBalance {
  id: string
  totalAmountDue: number
  amountPaid: number
  amountRemaining: number
  lateFeesApplied: number
  paymentStatus: string
}

interface Payment {
  id: string
  amount: number
  paymentMethod: string
  paymentType: string
  paymentStatus: string
  processedAt: string | null
  checkNumber?: string | null
  notes?: string | null
}

interface AppliedCouponInfo {
  id: string
  code: string
  name: string
  discountApplied: number
}

interface RegistrationDetailClientProps {
  event: Event
  registration: IndividualRegistration | GroupRegistration
  coupons?: AppliedCouponInfo[]
  paymentBalance: PaymentBalance | null
  payments: Payment[]
}

export default function RegistrationDetailClient({
  event,
  registration,
  coupons = [],
  paymentBalance: initialPaymentBalance,
  payments: initialPayments,
}: RegistrationDetailClientProps) {
  const router = useRouter()

  // Permission checks
  const { can, canViewPayments } = usePermissions()
  const canViewPaymentInfo = canViewPayments()
  const canEditRegistration = can('registrations.edit')
  const canProcessPayments = can('payments.process')

  const [saving, setSaving] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showCouponModal, setShowCouponModal] = useState(false)
  const [couponChanged, setCouponChanged] = useState(false)
  const [paymentBalance, setPaymentBalance] = useState(initialPaymentBalance)
  const [payments, setPayments] = useState(initialPayments)
  const [showCancelModal, setShowCancelModal] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [cancelReason, setCancelReason] = useState('')
  const [waiveDepositForfeit, setWaiveDepositForfeit] = useState(false)
  const [showRefundModal, setShowRefundModal] = useState(false)
  const [suggestedRefund, setSuggestedRefund] = useState(0)

  // Deposits already paid are kept (non-refundable) on cancellation unless the
  // admin waives the forfeit. Everything paid beyond the deposit is refundable.
  const amountPaidTotal = paymentBalance ? Number(paymentBalance.amountPaid) : 0
  const depositPaid = Math.min(
    amountPaidTotal,
    payments
      .filter(p => p.paymentType === 'deposit' && p.paymentStatus === 'succeeded')
      .reduce((sum, p) => sum + Number(p.amount), 0)
  )
  const depositKept = waiveDepositForfeit ? 0 : depositPaid
  const refundableAmount = Math.max(0, Math.round((amountPaidTotal - depositKept) * 100) / 100)

  // Form data for individual registration
  const [formData, setFormData] = useState(() => {
    if (registration.type === 'individual') {
      return {
        firstName: registration.firstName,
        lastName: registration.lastName,
        preferredName: registration.preferredName || '',
        email: registration.email,
        phone: registration.phone,
        age: registration.age || 0,
        gender: registration.gender || 'male',
        street: registration.street || '',
        city: registration.city || '',
        state: registration.state || '',
        zip: registration.zip || '',
        housingType: registration.housingType || 'on_campus',
        roomType: registration.roomType || 'double',
        tShirtSize: registration.tShirtSize || '',
        preferredRoommate: registration.preferredRoommate || '',
        dietaryRestrictions: registration.dietaryRestrictions || '',
        adaAccommodations: registration.adaAccommodations || '',
        emergencyContact1Name: registration.emergencyContact1Name,
        emergencyContact1Phone: registration.emergencyContact1Phone,
        emergencyContact1Relation: registration.emergencyContact1Relation || '',
        emergencyContact2Name: registration.emergencyContact2Name || '',
        emergencyContact2Phone: registration.emergencyContact2Phone || '',
        emergencyContact2Relation: registration.emergencyContact2Relation || '',
      }
    }
    return {}
  })

  // Preview of the new total after a housing/room change. Same rule the save
  // uses: add the difference between the old and new option (individual
  // prices as of when they registered), so coupons and add-ons are kept.
  const originalPrice = paymentBalance?.totalAmountDue || 0
  const calculatePrice = () => {
    if (registration.type !== 'individual' || !event.pricing) return originalPrice

    const roomFor = (housing: string | null | undefined, room: string | null | undefined) =>
      housing === 'on_campus' ? room || null : null
    const oldHousing = registration.housingType
    const oldRoom = roomFor(oldHousing, registration.roomType)
    const newHousing = formData.housingType || oldHousing
    const newRoom = roomFor(newHousing, formData.roomType)
    if (newHousing === oldHousing && newRoom === oldRoom) return originalPrice

    const priceFor = (housing: string | null, room: string | null) =>
      calculateIndividualPrice(
        event.pricing as IndividualPricing,
        {
          housingType: housing || 'off_campus',
          roomType: room,
          dayPassOptionPrice: registration.dayPassOptionPrice ?? null,
        },
        new Date(registration.registeredAt)
      )
    const difference = priceFor(newHousing, newRoom) - priceFor(oldHousing, oldRoom)
    return Math.max(0, Math.round((originalPrice + difference) * 100) / 100)
  }

  const currentPrice = calculatePrice()
  const priceDifference = currentPrice - originalPrice

  const handleInputChange = (field: string, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      const response = await fetch(
        `/api/admin/registrations/individual/${registration.id}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...formData,
            adminNotes: `Updated via full registration edit. ${priceDifference !== 0 ? `Price changed from $${originalPrice} to $${currentPrice}.` : ''}`,
          }),
        }
      )

      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data.error || 'Failed to update registration. Please try again.')
      }

      // The save also updates the balance when housing or room changed (and
      // moves the room spot), so there's no separate balance update here

      alert('Registration updated successfully!')
      router.refresh()
    } catch (error) {
      console.error('Error updating registration:', error)
      alert(error instanceof Error ? error.message : 'Failed to update registration. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  const handleCancelRegistration = async () => {
    if (cancelling) return

    setCancelling(true)
    try {
      const response = await fetch(
        `/api/admin/registrations/${registration.id}/cancel`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            type: registration.type,
            reason:
              (cancelReason || 'Cancelled by admin') +
              (depositKept > 0 ? ` (deposit of $${depositKept.toFixed(2)} forfeited)` : ''),
            // Soft cancel: mark the row as cancelled, restore capacity, keep
            // payments / liability forms / participants intact. The row still
            // shows up in the "Cancelled" tab but is excluded from bulk email
            // and the default Active list. Set hardDelete: true only when the
            // admin explicitly wants to wipe every trace — currently not
            // exposed in the UI.
            hardDelete: false,
          }),
        }
      )

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to cancel registration')
      }

      const result = await response.json()

      // Close modal and show success message
      setShowCancelModal(false)

      if (refundableAmount > 0) {
        // Open the refund form pre-filled with what is actually refundable
        // (amount paid minus any forfeited deposit).
        setSuggestedRefund(refundableAmount)
        setShowRefundModal(true)
        alert(`Registration cancelled successfully!\n\n${result.capacityRestored} spot(s) restored to event capacity.${depositKept > 0 ? `\n\n$${depositKept.toFixed(2)} deposit kept (non-refundable).` : ''}\n\nA refund of $${refundableAmount.toFixed(2)} is suggested. You can adjust or close the refund form.`)
      } else {
        alert(`Registration cancelled successfully!\n\n${result.capacityRestored} spot(s) restored to event capacity.${depositKept > 0 ? `\n\n$${depositKept.toFixed(2)} deposit kept (non-refundable); no refund due.` : ''}`)
        router.push(`/dashboard/admin/events/${event.id}/registrations`)
      }
    } catch (error) {
      console.error('Error cancelling registration:', error)
      alert(`Failed to cancel registration: ${error instanceof Error ? error.message : 'Please try again.'}`)
    } finally {
      setCancelling(false)
    }
  }

  // Cancel confirmation modal component
  const CancelConfirmationModal = () => {
    if (!showCancelModal) return null

    const participantCount = registration.type === 'group'
      ? (registration as GroupRegistration).totalParticipants
      : 1
    const registrationName = registration.type === 'group'
      ? (registration as GroupRegistration).groupName
      : `${(registration as IndividualRegistration).firstName} ${(registration as IndividualRegistration).lastName}`

    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-red-100 rounded-full">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-900">Cancel Registration</h2>
          </div>

          <div className="mb-4">
            <p className="text-gray-600 mb-3">
              Are you sure you want to cancel this registration?
            </p>
            <div className="bg-gray-50 p-3 rounded-md space-y-1 text-sm">
              <p><strong>Registration:</strong> {registrationName}</p>
              <p><strong>Type:</strong> {registration.type === 'group' ? 'Group' : 'Individual'}</p>
              <p><strong>Spots to restore:</strong> {participantCount}</p>
              {amountPaidTotal > 0 && (
                <>
                  <p><strong>Amount paid:</strong> ${amountPaidTotal.toFixed(2)}</p>
                  {depositPaid > 0 && (
                    <p className={waiveDepositForfeit ? 'text-gray-400 line-through' : 'text-red-600'}>
                      <strong>Deposit kept (non-refundable):</strong> ${depositPaid.toFixed(2)}
                    </p>
                  )}
                  <p className="text-orange-600 font-medium">
                    <strong>Suggested refund:</strong> ${refundableAmount.toFixed(2)}
                  </p>
                </>
              )}
            </div>
            {depositPaid > 0 && (
              <label className="flex items-center gap-2 mt-3 text-sm text-gray-700">
                <input
                  type="checkbox"
                  checked={waiveDepositForfeit}
                  onChange={(e) => setWaiveDepositForfeit(e.target.checked)}
                />
                Waive deposit forfeit (refund the deposit too)
              </label>
            )}
          </div>

          <div className="mb-4">
            <Label htmlFor="cancelReason">Reason for cancellation (optional)</Label>
            <Textarea
              id="cancelReason"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="Enter reason for cancellation..."
              className="mt-1"
            />
          </div>

          <div className="flex gap-3 justify-end">
            <Button
              variant="outline"
              onClick={() => {
                setShowCancelModal(false)
                setCancelReason('')
              }}
              disabled={cancelling}
            >
              Keep Registration
            </Button>
            <Button
              variant="destructive"
              onClick={handleCancelRegistration}
              disabled={cancelling}
              className="bg-red-600 hover:bg-red-700"
            >
              {cancelling ? (
                'Cancelling...'
              ) : (
                <>
                  <XCircle className="h-4 w-4 mr-2" />
                  Cancel Registration
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (registration.type === 'group') {
    return (
      <div className="min-h-screen bg-gray-50 py-8">
        <div className="container mx-auto px-4">
          <div className="max-w-6xl mx-auto">
            {/* Header */}
            <div className="mb-6">
              <Link
                href={`/dashboard/admin/events/${event.id}/registrations`}
                className="inline-flex items-center text-sm text-[#9C8466] hover:underline mb-4"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Registrations
              </Link>
              <h1 className="text-3xl font-bold text-gray-900">
                Group Registration Details
              </h1>
              <p className="text-gray-600 mt-2">
                {registration.groupName} - {event.name}
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main Content - Left Side */}
              <div className="lg:col-span-2 space-y-6">
                {/* Group Information */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <User className="h-5 w-5" />
                      Group Information
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Group Name</Label>
                        <p className="text-gray-900 mt-1">{registration.groupName}</p>
                      </div>
                      {registration.parishName && (
                        <div>
                          <Label className="text-sm font-medium text-gray-700">Parish Name</Label>
                          <p className="text-gray-900 mt-1">{registration.parishName}</p>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Group Leader</Label>
                        <p className="text-gray-900 mt-1">{registration.groupLeaderName}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Total Participants</Label>
                        <p className="text-gray-900 mt-1">{registration.totalParticipants}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Email</Label>
                        <p className="text-gray-900 mt-1">{registration.groupLeaderEmail}</p>
                      </div>
                      <div>
                        <Label className="text-sm font-medium text-gray-700">Phone</Label>
                        <p className="text-gray-900 mt-1">{registration.groupLeaderPhone}</p>
                      </div>
                    </div>
                    <div>
                      <Label className="text-sm font-medium text-gray-700">Housing Type</Label>
                      <p className="text-gray-900 mt-1 capitalize">{registration.housingType?.replace(/_/g, ' ')}</p>
                    </div>
                  </CardContent>
                </Card>

                <GroupPizzaCard eventId={event.id} groupRegistrationId={registration.id} />

                {/* Participants List */}
                {registration.participants && registration.participants.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Participants ({registration.participants.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-3">
                        {registration.participants.map((participant: any, index: number) => (
                          <div
                            key={participant.id}
                            className="p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <p className="font-medium text-gray-900">
                                  {participant.firstName} {participant.lastName}
                                </p>
                                <div className="flex gap-4 mt-1 text-sm text-gray-600">
                                  <span>Age: {participant.age}</span>
                                  <span className="capitalize">
                                    {getClergyRoleLabel(participant.participantType, participant.clergyTitle) ||
                                      participant.participantType?.replace(/_/g, ' ')}
                                  </span>
                                  {participant.gender && (
                                    <span className="capitalize">{participant.gender}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Payment History - only visible for users with payment permissions */}
                {canViewPaymentInfo && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="h-5 w-5" />
                        Payment History
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {payments.length > 0 ? (
                        <div className="space-y-3">
                          {payments.map((payment) => (
                            <div
                              key={payment.id}
                              className="p-4 border border-gray-200 rounded-lg"
                            >
                              <div className="flex items-center justify-between">
                                <div>
                                  <p className="font-medium text-gray-900">
                                    ${payment.amount.toFixed(2)}
                                  </p>
                                  <p className="text-sm text-gray-600 mt-1">
                                    {payment.processedAt ? format(new Date(payment.processedAt), 'MMM d, yyyy') : 'Pending'}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <Badge variant="outline" className="capitalize">
                                    {payment.paymentMethod.replace(/_/g, ' ')}
                                  </Badge>
                                  {payment.checkNumber && (
                                    <p className="text-sm text-gray-600 mt-1">
                                      Check #{payment.checkNumber}
                                    </p>
                                  )}
                                </div>
                              </div>
                              {payment.notes && (
                                <p className="text-sm text-gray-600 mt-2 pt-2 border-t border-gray-100">
                                  {payment.notes}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500 text-center py-4">No payments recorded yet</p>
                      )}
                    </CardContent>
                  </Card>
                )}
              </div>

              {/* Sidebar - Right Side */}
              <div className="space-y-6">
                {/* Payment Summary - only visible for users with payment permissions */}
                {canViewPaymentInfo && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <DollarSign className="h-5 w-5" />
                        Payment Summary
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      {paymentBalance ? (
                        <>
                          <div className="space-y-2">
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">Total Amount Due</span>
                              <span className="font-medium text-gray-900">
                                ${paymentBalance.totalAmountDue.toFixed(2)}
                              </span>
                            </div>
                            <div className="flex justify-between text-sm">
                              <span className="text-gray-600">Amount Paid</span>
                              <span className="font-medium text-green-600">
                                ${paymentBalance.amountPaid.toFixed(2)}
                              </span>
                            </div>
                            {coupons.map((c) => (
                              <div key={c.id} className="flex justify-between text-sm">
                                <span className="text-gray-600 flex items-center gap-1">
                                  <Tag className="h-3 w-3" />
                                  Coupon <span className="font-mono">{c.code}</span>
                                </span>
                                <span className="font-medium text-green-600">
                                  -${c.discountApplied.toFixed(2)}
                                </span>
                              </div>
                            ))}
                            {paymentBalance.lateFeesApplied > 0 && (
                              <div className="flex justify-between text-sm">
                                <span className="text-gray-600">Late Fees</span>
                                <span className="font-medium text-red-600">
                                  ${paymentBalance.lateFeesApplied.toFixed(2)}
                                </span>
                              </div>
                            )}
                            <div className="pt-2 border-t border-gray-200">
                              <div className="flex justify-between">
                                <span className="font-medium text-gray-900">Amount Remaining</span>
                                <span className="font-bold text-lg text-gray-900">
                                  ${paymentBalance.amountRemaining.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div>
                            <Badge
                              variant={
                                paymentBalance.paymentStatus === 'paid_full'
                                  ? 'default'
                                  : paymentBalance.paymentStatus === 'partial'
                                  ? 'secondary'
                                  : 'destructive'
                              }
                              className="w-full justify-center py-1"
                            >
                              {paymentBalance.paymentStatus.replace(/_/g, ' ').toUpperCase()}
                            </Badge>
                          </div>

                          {canProcessPayments && (
                            <Button
                              variant="outline"
                              onClick={() => setShowCouponModal(true)}
                              className="w-full"
                            >
                              <Tag className="h-4 w-4 mr-2" />
                              Apply Coupon
                            </Button>
                          )}

                          {canProcessPayments && (
                            <Button
                              onClick={() => setShowPaymentModal(true)}
                              className="w-full bg-[#9C8466] hover:bg-[#8a7559]"
                            >
                              <DollarSign className="h-4 w-4 mr-2" />
                              Record Payment
                            </Button>
                          )}
                        </>
                      ) : (
                        <p className="text-gray-500 text-sm">No payment balance found</p>
                      )}
                    </CardContent>
                  </Card>
                )}

                {/* Cancel Registration Card */}
                {canEditRegistration && (
                  <Card className="border-red-200">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2 text-red-600">
                        <XCircle className="h-5 w-5" />
                        Cancel Registration
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-gray-600">
                        Cancel this group registration and restore {registration.totalParticipants} spot(s) to event capacity.
                      </p>
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => setShowCancelModal(true)}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Cancel Registration
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Coupon Modal - only for users with payment permissions */}
        {canProcessPayments && showCouponModal && paymentBalance && (
          <ApplyCouponModal
            isOpen={showCouponModal}
            onClose={() => {
              setShowCouponModal(false)
              // Totals live in component state, so reload to show the new ones
              if (couponChanged) window.location.reload()
            }}
            target={{ id: registration.id, type: 'group', name: registration.groupName }}
            onChanged={() => setCouponChanged(true)}
          />
        )}

        {/* Payment Modal - only for users with payment permissions */}
        {canProcessPayments && (
          <RecordAdditionalPaymentModal
            isOpen={showPaymentModal}
            registrationId={registration.id}
            registrationType="group"
            registrationName={registration.groupName}
            balanceRemaining={paymentBalance?.amountRemaining || 0}
            onClose={() => setShowPaymentModal(false)}
            onSuccess={() => {
              setShowPaymentModal(false)
              window.location.reload()
            }}
          />
        )}

        {/* Cancel Confirmation Modal */}
        <CancelConfirmationModal />
        <RefundModal
          isOpen={showRefundModal}
          onClose={() => {
            setShowRefundModal(false)
            router.push(`/dashboard/admin/events/${event.id}/registrations`)
          }}
          registrationId={registration.id}
          registrationType={registration.type}
          currentBalance={paymentBalance ? Number(paymentBalance.amountRemaining) : 0}
          amountPaid={amountPaidTotal}
          suggestedAmount={suggestedRefund}
          onRefundProcessed={() => setShowRefundModal(false)}
        />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <div className="container mx-auto px-4">
        <div className="max-w-6xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <Link
              href={`/dashboard/admin/events/${event.id}/registrations`}
              className="inline-flex items-center text-sm text-[#9C8466] hover:underline mb-4"
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Registrations
            </Link>
            <div className="flex items-start justify-between">
              <div>
                <h1 className="text-3xl font-bold text-[#1E3A5F] mb-2">
                  {registration.firstName} {registration.lastName}
                </h1>
                <p className="text-gray-600">
                  Individual Registration for {event.name}
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Registered on {format(new Date(registration.registeredAt), 'MMMM d, yyyy')}
                </p>
              </div>
              {canViewPaymentInfo && (
                <Badge variant={paymentBalance?.paymentStatus === 'paid_full' ? 'default' : 'secondary'}>
                  {paymentBalance?.paymentStatus === 'paid_full' ? 'Paid in Full' :
                   paymentBalance?.paymentStatus === 'partial' ? 'Partial Payment' : 'Unpaid'}
                </Badge>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Form */}
            <div className="lg:col-span-2 space-y-6">
              {/* Personal Information */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <User className="h-5 w-5" />
                    Personal Information
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firstName">First Name *</Label>
                      <Input
                        id="firstName"
                        value={formData.firstName}
                        onChange={(e) => handleInputChange('firstName', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="lastName">Last Name *</Label>
                      <Input
                        id="lastName"
                        value={formData.lastName}
                        onChange={(e) => handleInputChange('lastName', e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="preferredName">Preferred Name (Optional)</Label>
                    <Input
                      id="preferredName"
                      value={formData.preferredName}
                      onChange={(e) => handleInputChange('preferredName', e.target.value)}
                      placeholder="Johnny"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="email">Email *</Label>
                      <Input
                        id="email"
                        type="email"
                        value={formData.email}
                        onChange={(e) => handleInputChange('email', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="phone">Phone *</Label>
                      <Input
                        id="phone"
                        type="tel"
                        value={formData.phone}
                        onChange={(e) => handleInputChange('phone', e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <Label htmlFor="street">Street Address *</Label>
                    <Input
                      id="street"
                      value={formData.street}
                      onChange={(e) => handleInputChange('street', e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="city">City *</Label>
                      <Input
                        id="city"
                        value={formData.city}
                        onChange={(e) => handleInputChange('city', e.target.value)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="state">State *</Label>
                      <Input
                        id="state"
                        value={formData.state}
                        onChange={(e) => handleInputChange('state', e.target.value)}
                        placeholder="CA"
                        maxLength={2}
                      />
                    </div>
                    <div>
                      <Label htmlFor="zip">ZIP Code *</Label>
                      <Input
                        id="zip"
                        value={formData.zip}
                        onChange={(e) => handleInputChange('zip', e.target.value)}
                        placeholder="12345"
                        maxLength={5}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <Label htmlFor="age">Age *</Label>
                      <Input
                        id="age"
                        type="number"
                        value={formData.age}
                        onChange={(e) => handleInputChange('age', parseInt(e.target.value) || 0)}
                      />
                    </div>
                    <div>
                      <Label htmlFor="gender">Gender *</Label>
                      <select
                        id="gender"
                        value={formData.gender}
                        onChange={(e) => handleInputChange('gender', e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="male">Male</option>
                        <option value="female">Female</option>
                      </select>
                    </div>
                    <div>
                      <Label htmlFor="tShirtSize">T-Shirt Size *</Label>
                      <select
                        id="tShirtSize"
                        value={formData.tShirtSize}
                        onChange={(e) => handleInputChange('tShirtSize', e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="">Select size</option>
                        <option value="XS">XS</option>
                        <option value="S">S</option>
                        <option value="M">M</option>
                        <option value="L">L</option>
                        <option value="XL">XL</option>
                        <option value="2XL">2XL</option>
                        <option value="3XL">3XL</option>
                      </select>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Housing & Room Preferences */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Home className="h-5 w-5" />
                    Housing & Room Preferences
                  </CardTitle>
                  <CardDescription>
                    Changes to housing type will update the registration price
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="housingType">Housing Type *</Label>
                      <select
                        id="housingType"
                        value={formData.housingType}
                        onChange={(e) => handleInputChange('housingType', e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="on_campus">On-Campus Housing</option>
                        <option value="off_campus">Off-Campus (Self-Arranged)</option>
                        <option value="day_pass">Day Pass (No Housing)</option>
                      </select>
                    </div>

                    {formData.housingType === 'on_campus' && (
                      <div>
                        <Label htmlFor="roomType">Room Type *</Label>
                        <select
                          id="roomType"
                          value={formData.roomType}
                          onChange={(e) => handleInputChange('roomType', e.target.value)}
                          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <option value="single">Single Room</option>
                          <option value="double">Double Room</option>
                          <option value="triple">Triple Room</option>
                          <option value="quad">Quad Room</option>
                        </select>
                      </div>
                    )}
                  </div>

                  {formData.housingType === 'on_campus' && (
                    <div>
                      <Label htmlFor="preferredRoommate">Preferred Roommate (Optional)</Label>
                      <Input
                        id="preferredRoommate"
                        value={formData.preferredRoommate}
                        onChange={(e) => handleInputChange('preferredRoommate', e.target.value)}
                        placeholder="Jane Smith"
                      />
                    </div>
                  )}

                  {registration.includesMealPackage && (
                    <p className="text-sm text-gray-700">
                      <strong>Meal package:</strong> Included
                    </p>
                  )}
                </CardContent>
              </Card>

              {/* Dietary & Accommodations */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Dietary Restrictions & Accommodations
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div>
                    <Label htmlFor="dietaryRestrictions">Dietary Restrictions (Optional)</Label>
                    <Textarea
                      id="dietaryRestrictions"
                      value={formData.dietaryRestrictions}
                      onChange={(e) => handleInputChange('dietaryRestrictions', e.target.value)}
                      rows={3}
                      placeholder="Vegetarian, gluten-free, peanut allergy, etc."
                    />
                  </div>

                  <div>
                    <Label htmlFor="adaAccommodations">ADA Accommodations (Optional)</Label>
                    <Textarea
                      id="adaAccommodations"
                      value={formData.adaAccommodations}
                      onChange={(e) => handleInputChange('adaAccommodations', e.target.value)}
                      rows={3}
                      placeholder="Wheelchair accessible room, hearing assistance, etc."
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Emergency Contacts */}
              <Card>
                <CardHeader>
                  <CardTitle>Emergency Contacts</CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Primary Contact */}
                  <div className="space-y-4 bg-gray-50 p-4 rounded-md">
                    <h3 className="font-semibold text-[#1E3A5F]">Primary Contact *</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="emergencyContact1Name">Name *</Label>
                        <Input
                          id="emergencyContact1Name"
                          value={formData.emergencyContact1Name}
                          onChange={(e) => handleInputChange('emergencyContact1Name', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emergencyContact1Phone">Phone *</Label>
                        <Input
                          id="emergencyContact1Phone"
                          type="tel"
                          value={formData.emergencyContact1Phone}
                          onChange={(e) => handleInputChange('emergencyContact1Phone', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emergencyContact1Relation">Relationship</Label>
                        <Input
                          id="emergencyContact1Relation"
                          value={formData.emergencyContact1Relation}
                          onChange={(e) => handleInputChange('emergencyContact1Relation', e.target.value)}
                          placeholder="Mother"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Secondary Contact */}
                  <div className="space-y-4 bg-gray-50 p-4 rounded-md">
                    <h3 className="font-semibold text-[#1E3A5F]">Secondary Contact (Optional)</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <Label htmlFor="emergencyContact2Name">Name</Label>
                        <Input
                          id="emergencyContact2Name"
                          value={formData.emergencyContact2Name}
                          onChange={(e) => handleInputChange('emergencyContact2Name', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emergencyContact2Phone">Phone</Label>
                        <Input
                          id="emergencyContact2Phone"
                          type="tel"
                          value={formData.emergencyContact2Phone}
                          onChange={(e) => handleInputChange('emergencyContact2Phone', e.target.value)}
                        />
                      </div>
                      <div>
                        <Label htmlFor="emergencyContact2Relation">Relationship</Label>
                        <Input
                          id="emergencyContact2Relation"
                          value={formData.emergencyContact2Relation}
                          onChange={(e) => handleInputChange('emergencyContact2Relation', e.target.value)}
                          placeholder="Father"
                        />
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Save Button - only visible for users with edit permissions */}
              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => router.back()}
                >
                  {canEditRegistration ? 'Cancel' : 'Back'}
                </Button>
                {canEditRegistration && (
                  <Button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
                  >
                    {saving ? (
                      <>Saving...</>
                    ) : (
                      <>
                        <Save className="h-4 w-4 mr-2" />
                        Save Changes
                      </>
                    )}
                  </Button>
                )}
              </div>
            </div>

            {/* Sidebar - Pricing & Payment (only visible for users with payment permissions) */}
            {canViewPaymentInfo && (
              <div className="lg:col-span-1 space-y-6">
                {/* Pricing Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg flex items-center gap-2">
                      <DollarSign className="h-5 w-5" />
                      Pricing Summary
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Current Price:</span>
                        <span className="font-mono font-semibold">
                          ${currentPrice.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Original Price:</span>
                        <span className="font-mono">
                          ${originalPrice.toFixed(2)}
                        </span>
                      </div>
                      {priceDifference !== 0 && (
                        <div className={`flex justify-between text-sm font-semibold ${priceDifference > 0 ? 'text-red-600' : 'text-green-600'}`}>
                          <span>Price Difference:</span>
                          <span className="font-mono">
                            {priceDifference > 0 ? '+' : ''}${priceDifference.toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>

                    {priceDifference !== 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-md p-3">
                        <div className="flex gap-2">
                          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                          <div className="text-sm">
                            <p className="font-semibold text-amber-900">Price Change</p>
                            <p className="text-amber-700 mt-1">
                              {priceDifference > 0
                                ? `This participant owes an additional $${priceDifference.toFixed(2)} due to housing change.`
                                : `This participant is entitled to a $${Math.abs(priceDifference).toFixed(2)} refund.`
                              }
                            </p>
                          </div>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Payment Status */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Payment Status</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-3">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Total Due:</span>
                        <span className="font-mono font-semibold">
                          ${paymentBalance?.totalAmountDue.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Amount Paid:</span>
                        <span className="font-mono text-green-600 font-semibold">
                          ${paymentBalance?.amountPaid.toFixed(2)}
                        </span>
                      </div>
                      {coupons.map((c) => (
                        <div key={c.id} className="flex justify-between">
                          <span className="text-gray-600 flex items-center gap-1">
                            <Tag className="h-3 w-3" />
                            Coupon <span className="font-mono">{c.code}</span>:
                          </span>
                          <span className="font-mono text-green-600 font-semibold">
                            -${c.discountApplied.toFixed(2)}
                          </span>
                        </div>
                      ))}
                      <div className="flex justify-between border-t pt-3">
                        <span className="font-semibold">Balance Remaining:</span>
                        <span className="font-mono text-orange-600 font-semibold">
                          ${paymentBalance?.amountRemaining.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {canProcessPayments && paymentBalance && (
                      <Button
                        variant="outline"
                        onClick={() => setShowCouponModal(true)}
                        className="w-full"
                      >
                        <Tag className="h-4 w-4 mr-2" />
                        Apply Coupon
                      </Button>
                    )}

                    {canProcessPayments && (
                      <Button
                        onClick={() => setShowPaymentModal(true)}
                        className="w-full bg-[#10B981] hover:bg-[#059669]"
                      >
                        <DollarSign className="h-4 w-4 mr-2" />
                        Record Payment
                      </Button>
                    )}
                  </CardContent>
                </Card>

                {/* Payment History */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Payment History</CardTitle>
                  </CardHeader>
                  <CardContent>
                    {payments.length === 0 ? (
                      <p className="text-sm text-gray-500 text-center py-4">
                        No payments recorded yet
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {payments.map((payment) => (
                          <div key={payment.id} className="border-b border-gray-200 pb-3 last:border-0">
                            <div className="flex justify-between items-start">
                              <div>
                                <p className="font-semibold text-sm">
                                  ${payment.amount.toFixed(2)}
                                </p>
                                <p className="text-xs text-gray-500">
                                  {payment.paymentMethod} • {payment.paymentType}
                                </p>
                                <p className="text-xs text-gray-400">
                                  {payment.processedAt ? format(new Date(payment.processedAt), 'MMM d, yyyy') : 'Pending'}
                                </p>
                              </div>
                              <Badge variant="outline" className="text-xs">
                                {payment.paymentStatus}
                              </Badge>
                            </div>
                            {payment.checkNumber && (
                              <p className="text-xs text-gray-500 mt-1">
                                Check #{payment.checkNumber}
                              </p>
                            )}
                            {payment.notes && (
                              <p className="text-xs text-gray-600 mt-1">
                                {payment.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Cancel Registration Card */}
                {canEditRegistration && (
                  <Card className="border-red-200">
                    <CardHeader>
                      <CardTitle className="text-lg flex items-center gap-2 text-red-600">
                        <XCircle className="h-5 w-5" />
                        Cancel Registration
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <p className="text-sm text-gray-600">
                        Cancel this registration and restore 1 spot to event capacity.
                      </p>
                      <Button
                        variant="destructive"
                        className="w-full"
                        onClick={() => setShowCancelModal(true)}
                      >
                        <XCircle className="h-4 w-4 mr-2" />
                        Cancel Registration
                      </Button>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Modal - only for users with payment permissions */}
      {canProcessPayments && showPaymentModal && paymentBalance && (
        <RecordAdditionalPaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          registrationId={registration.id}
          registrationType="individual"
          registrationName={`${registration.firstName} ${registration.lastName}`}
          balanceRemaining={paymentBalance.amountRemaining}
          onSuccess={() => {
            setShowPaymentModal(false)
            router.refresh()
          }}
        />
      )}

      {/* Coupon Modal - only for users with payment permissions */}
      {canProcessPayments && showCouponModal && paymentBalance && (
        <ApplyCouponModal
          isOpen={showCouponModal}
          onClose={() => {
            setShowCouponModal(false)
            // Totals live in component state, so reload to show the new ones
            if (couponChanged) window.location.reload()
          }}
          target={{
            id: registration.id,
            type: 'individual',
            name: `${registration.firstName} ${registration.lastName}`,
          }}
          onChanged={() => setCouponChanged(true)}
        />
      )}

      {/* Cancel Confirmation Modal */}
      <CancelConfirmationModal />
      <RefundModal
        isOpen={showRefundModal}
        onClose={() => {
          setShowRefundModal(false)
          router.push(`/dashboard/admin/events/${event.id}/registrations`)
        }}
        registrationId={registration.id}
        registrationType={registration.type}
        currentBalance={paymentBalance ? Number(paymentBalance.amountRemaining) : 0}
        amountPaid={amountPaidTotal}
        suggestedAmount={suggestedRefund}
        onRefundProcessed={() => setShowRefundModal(false)}
      />
    </div>
  )
}

'use client'

import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import { Download, Save, Loader2, Play, Trash2, ChevronUp, ChevronDown, GripVertical, Filter, Columns, Settings2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'

interface ReportTemplate {
  id: string
  name: string
  description: string | null
  reportType: string
  configuration: any
  isPublic: boolean
  createdBy: {
    firstName: string
    lastName: string
  }
}

interface FieldOption {
  value: string
  label: string
  category?: string
  description?: string
}

interface CustomReportBuilderProps {
  eventId: string
  eventName: string
  groupRegistrationEnabled?: boolean
  individualRegistrationEnabled?: boolean
  open: boolean
  onClose: () => void
  initialDataSource?: string
}

// Data source definitions with their available fields
// registrationType: 'group' = only for group registrations, 'individual' = only for individual, 'both' = works with either
const DATA_SOURCES: Record<string, { label: string; description: string; registrationType: 'group' | 'individual' | 'both'; fields: FieldOption[] }> = {
  registrations: {
    label: 'Group Registrations',
    description: 'All group registration records with leader info and participant counts',
    registrationType: 'group',
    fields: [
      { value: 'accessCode', label: 'Registration Code', category: 'Basic' },
      { value: 'groupName', label: 'Group Name', category: 'Basic' },
      { value: 'parishName', label: 'Parish Name', category: 'Basic' },
      { value: 'dioceseName', label: 'Diocese Name', category: 'Basic' },
      { value: 'groupLeaderName', label: 'Group Leader Name', category: 'Contact' },
      { value: 'groupLeaderEmail', label: 'Group Leader Email', category: 'Contact' },
      { value: 'groupLeaderPhone', label: 'Group Leader Phone', category: 'Contact' },
      { value: 'secondaryContactName', label: 'Secondary Contact Name', category: 'Contact' },
      { value: 'secondaryContactEmail', label: 'Secondary Contact Email', category: 'Contact' },
      { value: 'secondaryContactPhone', label: 'Secondary Contact Phone', category: 'Contact' },
      { value: 'youthCount', label: 'Youth Registered', category: 'Counts' },
      { value: 'chaperoneCount', label: 'Chaperones Registered', category: 'Counts' },
      { value: 'priestCount', label: 'Priests Registered', category: 'Counts' },
      { value: 'totalParticipants', label: 'Total Registered', category: 'Counts' },
      { value: 'purchasedYouthCount', label: 'Youth Spots Purchased', category: 'Purchased Spots' },
      { value: 'purchasedChaperoneCount', label: 'Chaperone Spots Purchased', category: 'Purchased Spots' },
      { value: 'purchasedClergyCount', label: 'Clergy Spots Purchased', category: 'Purchased Spots' },
      { value: 'purchasedTotalCount', label: 'Total Spots Purchased', category: 'Purchased Spots' },
      { value: 'unfilledSpots', label: 'Unfilled Spots', category: 'Purchased Spots' },
      { value: 'housingType', label: 'Housing Type', category: 'Housing' },
      { value: 'smallGroupRoom.buildingName', label: 'Small Group Building', category: 'Housing' },
      { value: 'smallGroupRoom.roomNumber', label: 'Small Group Room', category: 'Housing' },
      { value: 'smallGroupRoom.capacity', label: 'Small Group Room Capacity', category: 'Housing' },
      { value: 'allocatedRoomsSummary', label: 'Allocated Housing Rooms', category: 'Housing' },
      { value: 'registrationStatus', label: 'Registration Status', category: 'Status' },
      { value: 'paymentStatus', label: 'Payment Status', category: 'Financial' },
      { value: 'totalAmountDue', label: 'Total Amount Due', category: 'Financial' },
      { value: 'amountPaid', label: 'Amount Paid', category: 'Financial' },
      { value: 'amountRemaining', label: 'Balance Remaining', category: 'Financial' },
      { value: 'couponCode', label: 'Coupon Code', category: 'Financial' },
      { value: 'couponDiscount', label: 'Coupon Discount', category: 'Financial' },
      { value: 'createdAt', label: 'Registration Date', category: 'Dates' },
      { value: 'updatedAt', label: 'Last Updated', category: 'Dates' },
    ],
  },
  participants: {
    label: 'Participant Roster',
    description: 'Individual participant details from group registrations',
    registrationType: 'group',
    fields: [
      { value: 'firstName', label: 'First Name', category: 'Basic' },
      { value: 'lastName', label: 'Last Name', category: 'Basic' },
      { value: 'preferredName', label: 'Preferred Name', category: 'Basic' },
      { value: 'age', label: 'Age', category: 'Basic' },
      { value: 'dateOfBirth', label: 'Date of Birth', category: 'Basic' },
      { value: 'gender', label: 'Gender', category: 'Basic' },
      { value: 'participantType', label: 'Participant Type', category: 'Type' },
      { value: 'tShirtSize', label: 'T-Shirt Size', category: 'Preferences' },
      { value: 'checkedIn', label: 'Checked In', category: 'Status' },
      { value: 'checkedInAt', label: 'Check-in Time', category: 'Status' },
      { value: 'groupRegistration.accessCode', label: 'Registration Code', category: 'Group' },
      { value: 'groupRegistration.groupName', label: 'Group Name', category: 'Group' },
      { value: 'groupRegistration.parishName', label: 'Parish Name', category: 'Group' },
      { value: 'groupRegistration.dioceseName', label: 'Diocese Name', category: 'Group' },
      { value: 'groupRegistration.groupLeaderName', label: 'Group Leader Name', category: 'Group' },
      { value: 'groupRegistration.groupLeaderEmail', label: 'Group Leader Email', category: 'Group' },
      { value: 'groupRegistration.groupLeaderPhone', label: 'Group Leader Phone', category: 'Group' },
      { value: 'groupRegistration.housingType', label: 'Housing Type', category: 'Group' },
      { value: 'liabilityForm.allergies', label: 'Allergies', category: 'Medical' },
      { value: 'liabilityForm.medications', label: 'Medications', category: 'Medical' },
      { value: 'liabilityForm.medicalConditions', label: 'Medical Conditions', category: 'Medical' },
      { value: 'liabilityForm.dietaryRestrictions', label: 'Dietary Restrictions', category: 'Medical' },
      { value: 'liabilityForm.adaAccommodations', label: 'ADA Accommodations', category: 'Medical' },
      { value: 'liabilityForm.emergencyContact1Name', label: 'Emergency Contact Name', category: 'Emergency' },
      { value: 'liabilityForm.emergencyContact1Phone', label: 'Emergency Contact Phone', category: 'Emergency' },
      { value: 'liabilityForm.emergencyContact1Relation', label: 'Emergency Contact Relation', category: 'Emergency' },
      { value: 'roomAssignment.buildingName', label: 'Housing Building', category: 'Housing' },
      { value: 'roomAssignment.roomNumber', label: 'Housing Room', category: 'Housing' },
      { value: 'roomAssignment.floor', label: 'Housing Floor', category: 'Housing' },
      { value: 'roomAssignment.bedNumber', label: 'Bed Number', category: 'Housing' },
    ],
  },
  individuals: {
    label: 'Individual Registrations',
    description: 'Individual (non-group) registration records',
    registrationType: 'individual',
    fields: [
      { value: 'firstName', label: 'First Name', category: 'Basic' },
      { value: 'lastName', label: 'Last Name', category: 'Basic' },
      { value: 'preferredName', label: 'Preferred Name', category: 'Basic' },
      { value: 'email', label: 'Email', category: 'Contact' },
      { value: 'phone', label: 'Phone', category: 'Contact' },
      { value: 'age', label: 'Age', category: 'Basic' },
      { value: 'gender', label: 'Gender', category: 'Basic' },
      { value: 'tShirtSize', label: 'T-Shirt Size', category: 'Preferences' },
      { value: 'housingType', label: 'Housing Type', category: 'Housing' },
      { value: 'registrationStatus', label: 'Registration Status', category: 'Status' },
      { value: 'checkedIn', label: 'Checked In', category: 'Status' },
      { value: 'checkedInAt', label: 'Check-in Time', category: 'Status' },
      { value: 'paymentStatus', label: 'Payment Status', category: 'Financial' },
      { value: 'totalAmountDue', label: 'Total Amount Due', category: 'Financial' },
      { value: 'amountPaid', label: 'Amount Paid', category: 'Financial' },
      { value: 'couponCode', label: 'Coupon Code', category: 'Financial' },
      { value: 'couponDiscount', label: 'Coupon Discount', category: 'Financial' },
      { value: 'emergencyContact1Name', label: 'Emergency Contact Name', category: 'Emergency' },
      { value: 'emergencyContact1Phone', label: 'Emergency Contact Phone', category: 'Emergency' },
      { value: 'emergencyContact1Relation', label: 'Emergency Contact Relation', category: 'Emergency' },
      { value: 'liabilityForm.allergies', label: 'Allergies', category: 'Medical' },
      { value: 'liabilityForm.medications', label: 'Medications', category: 'Medical' },
      { value: 'liabilityForm.dietaryRestrictions', label: 'Dietary Restrictions', category: 'Medical' },
      { value: 'createdAt', label: 'Registration Date', category: 'Dates' },
    ],
  },
  vendors: {
    label: 'Vendor Registrations',
    description: 'Vendor booth registrations with business info and payment status',
    registrationType: 'both',
    fields: [
      { value: 'vendorCode', label: 'Vendor Code', category: 'Basic' },
      { value: 'businessName', label: 'Business Name', category: 'Basic' },
      { value: 'boothDescription', label: 'Booth Description', category: 'Basic' },
      { value: 'contactFirstName', label: 'Contact First Name', category: 'Contact' },
      { value: 'contactLastName', label: 'Contact Last Name', category: 'Contact' },
      { value: 'email', label: 'Email', category: 'Contact' },
      { value: 'phone', label: 'Phone', category: 'Contact' },
      { value: 'selectedTier', label: 'Booth Tier', category: 'Booth' },
      { value: 'tierPrice', label: 'Tier Price', category: 'Financial' },
      { value: 'additionalNeeds', label: 'Additional Needs', category: 'Booth' },
      { value: 'status', label: 'Approval Status', category: 'Status' },
      { value: 'rejectionReason', label: 'Rejection Reason', category: 'Status' },
      { value: 'approvedAt', label: 'Approval Date', category: 'Dates' },
      { value: 'paymentStatus', label: 'Payment Status', category: 'Financial' },
      { value: 'invoiceTotal', label: 'Invoice Total', category: 'Financial' },
      { value: 'amountPaid', label: 'Amount Paid', category: 'Financial' },
      { value: 'paidAt', label: 'Payment Date', category: 'Dates' },
      { value: 'staffCount', label: 'Booth Staff Count', category: 'Staff' },
      { value: 'createdAt', label: 'Registration Date', category: 'Dates' },
    ],
  },
  staff: {
    label: 'Staff & Volunteers',
    description: 'Event staff and vendor booth workers',
    registrationType: 'both',
    fields: [
      { value: 'firstName', label: 'First Name', category: 'Basic' },
      { value: 'lastName', label: 'Last Name', category: 'Basic' },
      { value: 'email', label: 'Email', category: 'Contact' },
      { value: 'phone', label: 'Phone', category: 'Contact' },
      { value: 'role', label: 'Role', category: 'Assignment' },
      { value: 'isVendorStaff', label: 'Is Vendor Staff', category: 'Type' },
      { value: 'vendorCode', label: 'Vendor Code', category: 'Vendor' },
      { value: 'vendorRegistration.businessName', label: 'Vendor Business Name', category: 'Vendor' },
      { value: 'tshirtSize', label: 'T-Shirt Size', category: 'Preferences' },
      { value: 'dietaryRestrictions', label: 'Dietary Restrictions', category: 'Preferences' },
      { value: 'pricePaid', label: 'Price Paid', category: 'Financial' },
      { value: 'paymentStatus', label: 'Payment Status', category: 'Financial' },
      { value: 'checkedIn', label: 'Checked In', category: 'Status' },
      { value: 'checkedInAt', label: 'Check-in Time', category: 'Status' },
      { value: 'porosAccessCode', label: 'Poros Access Code', category: 'System' },
      { value: 'createdAt', label: 'Registration Date', category: 'Dates' },
    ],
  },
  financial: {
    label: 'Financial & Payments',
    description: 'Payment transactions, balances, and refunds',
    registrationType: 'both',
    fields: [
      { value: 'registrationType', label: 'Registration Type', category: 'Basic' },
      { value: 'registrationName', label: 'Registration Name', category: 'Basic' },
      { value: 'contactEmail', label: 'Contact Email', category: 'Contact' },
      { value: 'amount', label: 'Payment Amount', category: 'Payment' },
      { value: 'paymentMethod', label: 'Payment Method', category: 'Payment' },
      { value: 'paymentType', label: 'Payment Type', category: 'Payment' },
      { value: 'paymentStatus', label: 'Payment Status', category: 'Payment' },
      { value: 'stripePaymentIntentId', label: 'Stripe Payment ID', category: 'Payment' },
      { value: 'checkNumber', label: 'Check Number', category: 'Payment' },
      { value: 'totalAmountDue', label: 'Total Amount Due', category: 'Balance' },
      { value: 'amountPaid', label: 'Total Paid', category: 'Balance' },
      { value: 'amountRemaining', label: 'Balance Remaining', category: 'Balance' },
      { value: 'couponCode', label: 'Coupon Code', category: 'Balance' },
      { value: 'couponDiscount', label: 'Coupon Discount', category: 'Balance' },
      { value: 'lastPaymentDate', label: 'Last Payment Date', category: 'Dates' },
      { value: 'refundAmount', label: 'Refund Amount', category: 'Refunds' },
      { value: 'refundReason', label: 'Refund Reason', category: 'Refunds' },
      { value: 'refundDate', label: 'Refund Date', category: 'Dates' },
      { value: 'createdAt', label: 'Transaction Date', category: 'Dates' },
    ],
  },
  checkins: {
    label: 'Check-in Activity',
    description: 'Check-in/check-out logs and attendance tracking',
    registrationType: 'both',
    fields: [
      { value: 'personType', label: 'Person Type', category: 'Basic' },
      { value: 'personName', label: 'Person Name', category: 'Basic' },
      { value: 'groupName', label: 'Group Name', category: 'Group' },
      { value: 'action', label: 'Action', category: 'Activity' },
      { value: 'station', label: 'Station', category: 'Activity' },
      { value: 'notes', label: 'Notes', category: 'Activity' },
      { value: 'performedBy', label: 'Performed By', category: 'Activity' },
      { value: 'createdAt', label: 'Timestamp', category: 'Dates' },
    ],
  },
  medical: {
    label: 'Medical & Dietary',
    description: 'Participant medical info, allergies, and dietary restrictions (from group registrations)',
    registrationType: 'group',
    fields: [
      { value: 'participant.firstName', label: 'First Name', category: 'Basic' },
      { value: 'participant.lastName', label: 'Last Name', category: 'Basic' },
      { value: 'participant.age', label: 'Age', category: 'Basic' },
      { value: 'participant.participantType', label: 'Participant Type', category: 'Basic' },
      { value: 'participant.groupRegistration.groupName', label: 'Group Name', category: 'Group' },
      { value: 'participant.groupRegistration.groupLeaderName', label: 'Group Leader', category: 'Group' },
      { value: 'participant.groupRegistration.groupLeaderPhone', label: 'Leader Phone', category: 'Group' },
      { value: 'allergies', label: 'Allergies', category: 'Medical' },
      { value: 'allergiesPeanuts', label: 'Peanut Allergy', category: 'Allergies' },
      { value: 'allergiesTreeNuts', label: 'Tree Nut Allergy', category: 'Allergies' },
      { value: 'allergiesShellfish', label: 'Shellfish Allergy', category: 'Allergies' },
      { value: 'allergiesDairy', label: 'Dairy Allergy', category: 'Allergies' },
      { value: 'allergiesEggs', label: 'Egg Allergy', category: 'Allergies' },
      { value: 'allergiesWheat', label: 'Wheat/Gluten Allergy', category: 'Allergies' },
      { value: 'allergiesSoy', label: 'Soy Allergy', category: 'Allergies' },
      { value: 'medications', label: 'Medications', category: 'Medical' },
      { value: 'medicalConditions', label: 'Medical Conditions', category: 'Medical' },
      { value: 'dietaryRestrictions', label: 'Dietary Restrictions', category: 'Dietary' },
      { value: 'adaAccommodations', label: 'ADA Accommodations', category: 'Medical' },
      { value: 'emergencyContact1Name', label: 'Emergency Contact', category: 'Emergency' },
      { value: 'emergencyContact1Phone', label: 'Emergency Phone', category: 'Emergency' },
      { value: 'emergencyContact1Relation', label: 'Contact Relation', category: 'Emergency' },
    ],
  },
  incidents: {
    label: 'Medical Incidents (Rapha)',
    description: 'Medical incidents and first aid records from the event',
    registrationType: 'both',
    fields: [
      { value: 'participantName', label: 'Participant Name', category: 'Basic' },
      { value: 'participantAge', label: 'Participant Age', category: 'Basic' },
      { value: 'groupName', label: 'Group Name', category: 'Group' },
      { value: 'incidentType', label: 'Incident Type', category: 'Incident' },
      { value: 'severity', label: 'Severity', category: 'Incident' },
      { value: 'incidentDate', label: 'Incident Date', category: 'Incident' },
      { value: 'incidentTime', label: 'Incident Time', category: 'Incident' },
      { value: 'location', label: 'Location', category: 'Incident' },
      { value: 'description', label: 'Description', category: 'Incident' },
      { value: 'treatmentProvided', label: 'Treatment Provided', category: 'Treatment' },
      { value: 'staffMemberName', label: 'Staff Member', category: 'Treatment' },
      { value: 'parentContacted', label: 'Parent Contacted', category: 'Parent' },
      { value: 'parentContactTime', label: 'Parent Contact Time', category: 'Parent' },
      { value: 'parentContactNotes', label: 'Parent Contact Notes', category: 'Parent' },
      { value: 'sentToHospital', label: 'Sent to Hospital', category: 'Outcome' },
      { value: 'hospitalName', label: 'Hospital Name', category: 'Outcome' },
      { value: 'ambulanceCalled', label: 'Ambulance Called', category: 'Outcome' },
      { value: 'status', label: 'Status', category: 'Status' },
      { value: 'followUpRequired', label: 'Follow-up Required', category: 'Status' },
      { value: 'resolvedAt', label: 'Resolved At', category: 'Dates' },
      { value: 'resolutionNotes', label: 'Resolution Notes', category: 'Status' },
    ],
  },
  housing: {
    label: 'Housing Assignments',
    description: 'Room and building assignments',
    registrationType: 'both',
    fields: [
      { value: 'building.name', label: 'Building Name', category: 'Building' },
      { value: 'room.roomNumber', label: 'Room Number', category: 'Room' },
      { value: 'room.floor', label: 'Floor', category: 'Room' },
      { value: 'room.capacity', label: 'Room Capacity', category: 'Room' },
      { value: 'room.currentOccupancy', label: 'Current Occupancy', category: 'Room' },
      { value: 'room.roomType', label: 'Room Type', category: 'Room' },
      { value: 'room.gender', label: 'Room Gender', category: 'Room' },
      { value: 'room.isAdaAccessible', label: 'ADA Accessible', category: 'Room' },
      { value: 'participant.firstName', label: 'Participant First Name', category: 'Occupant' },
      { value: 'participant.lastName', label: 'Participant Last Name', category: 'Occupant' },
      { value: 'participant.participantType', label: 'Participant Type', category: 'Occupant' },
      { value: 'participant.groupRegistration.groupName', label: 'Group Name', category: 'Occupant' },
      { value: 'assignedAt', label: 'Assigned Date', category: 'Dates' },
    ],
  },
  tshirts: {
    label: 'T-Shirt Orders',
    description: 'T-shirt size breakdown for ordering',
    registrationType: 'both',
    fields: [
      { value: 'firstName', label: 'First Name', category: 'Basic' },
      { value: 'lastName', label: 'Last Name', category: 'Basic' },
      { value: 'tShirtSize', label: 'T-Shirt Size', category: 'Order' },
      { value: 'participantType', label: 'Person Type', category: 'Type' },
      { value: 'groupName', label: 'Group Name', category: 'Group' },
      { value: 'parishName', label: 'Parish Name', category: 'Group' },
      { value: 'registrationType', label: 'Registration Type', category: 'Type' },
    ],
  },
  'group-detail': {
    label: 'Group Detail / Runner Report',
    description: 'Comprehensive group report with every participant, meal colors, housing, small groups, locations, and allergies — perfect for runner sheets',
    registrationType: 'group',
    fields: [
      { value: 'fullName', label: 'Full Name', category: 'Participant' },
      { value: 'firstName', label: 'First Name', category: 'Participant' },
      { value: 'lastName', label: 'Last Name', category: 'Participant' },
      { value: 'preferredName', label: 'Preferred Name', category: 'Participant' },
      { value: 'age', label: 'Age', category: 'Participant' },
      { value: 'gender', label: 'Gender', category: 'Participant' },
      { value: 'participantType', label: 'Participant Type', category: 'Participant' },
      { value: 'participantCategory', label: 'Youth / Chaperone', category: 'Participant' },
      { value: 'tShirtSize', label: 'T-Shirt Size', category: 'Participant' },
      { value: 'checkedIn', label: 'Checked In', category: 'Participant' },
      { value: 'groupName', label: 'Group Name', category: 'Group' },
      { value: 'parishName', label: 'Parish Name', category: 'Group' },
      { value: 'dioceseName', label: 'Diocese Name', category: 'Group' },
      { value: 'groupLeaderName', label: 'Group Leader Name', category: 'Group' },
      { value: 'groupLeaderEmail', label: 'Group Leader Email', category: 'Group' },
      { value: 'groupLeaderPhone', label: 'Group Leader Phone', category: 'Group' },
      { value: 'housingType', label: 'Housing Type', category: 'Group' },
      { value: 'registrationStatus', label: 'Registration Status', category: 'Group' },
      { value: 'accessCode', label: 'Registration Code', category: 'Group' },
      { value: 'mealColor', label: 'Meal Color', category: 'Meal' },
      { value: 'mealGroupName', label: 'Meal Group Name', category: 'Meal' },
      { value: 'mealBreakfastTime', label: 'Breakfast Time', category: 'Meal' },
      { value: 'mealLunchTime', label: 'Lunch Time', category: 'Meal' },
      { value: 'mealDinnerTime', label: 'Dinner Time', category: 'Meal' },
      { value: 'smallGroupName', label: 'Small Group Name', category: 'Small Group' },
      { value: 'smallGroupNumber', label: 'Small Group Number', category: 'Small Group' },
      { value: 'smallGroupMeetingPlace', label: 'Small Group Meeting Place', category: 'Small Group' },
      { value: 'smallGroupMeetingTime', label: 'Small Group Meeting Time', category: 'Small Group' },
      { value: 'smallGroupMeetingRoom', label: 'Small Group Meeting Room', category: 'Small Group' },
      { value: 'housingBuilding', label: 'Housing Building', category: 'Housing' },
      { value: 'housingRoom', label: 'Housing Room Number', category: 'Housing' },
      { value: 'housingFloor', label: 'Housing Floor', category: 'Housing' },
      { value: 'housingBed', label: 'Bed Number', category: 'Housing' },
      { value: 'housingFull', label: 'Housing (Full)', category: 'Housing' },
      { value: 'groupSmallGroupRoom', label: 'Group Small Group Room', category: 'Housing' },
      { value: 'allergies', label: 'Allergies', category: 'Medical / Dietary' },
      { value: 'dietaryRestrictions', label: 'Dietary Restrictions', category: 'Medical / Dietary' },
      { value: 'medications', label: 'Medications', category: 'Medical / Dietary' },
      { value: 'medicalConditions', label: 'Medical Conditions', category: 'Medical / Dietary' },
      { value: 'adaAccommodations', label: 'ADA Accommodations', category: 'Medical / Dietary' },
      { value: 'hasMedicalNeeds', label: 'Has Medical Needs', category: 'Medical / Dietary' },
      { value: 'hasDietaryRestrictions', label: 'Has Dietary Restrictions', category: 'Medical / Dietary' },
    ],
  },
  coupons: {
    label: 'Coupon Usage',
    description: 'Discount code redemptions and usage',
    registrationType: 'both',
    fields: [
      { value: 'coupon.code', label: 'Coupon Code', category: 'Coupon' },
      { value: 'coupon.name', label: 'Coupon Name', category: 'Coupon' },
      { value: 'coupon.discountType', label: 'Discount Type', category: 'Coupon' },
      { value: 'coupon.discountValue', label: 'Discount Value', category: 'Coupon' },
      { value: 'registrationType', label: 'Registration Type', category: 'Redemption' },
      { value: 'registrationName', label: 'Registration Name', category: 'Redemption' },
      { value: 'discountApplied', label: 'Discount Applied', category: 'Redemption' },
      { value: 'redeemedAt', label: 'Redeemed At', category: 'Dates' },
    ],
  },
}

// Filter options for each data source
const FILTER_OPTIONS: Record<string, { value: string; label: string; type: 'select' | 'multiselect' | 'text' | 'date' | 'daterange' | 'boolean'; options?: { value: string; label: string }[] }[]> = {
  registrations: [
    { value: 'registrationStatus', label: 'Registration Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'confirmed', label: 'Confirmed' },
      { value: 'cancelled', label: 'Cancelled' },
    ]},
    { value: 'housingType', label: 'Housing Type', type: 'multiselect', options: [
      { value: 'on_campus', label: 'On Campus' },
      { value: 'off_campus', label: 'Off Campus' },
      { value: 'day_pass', label: 'Day Pass' },
    ]},
    { value: 'paymentStatus', label: 'Payment Status', type: 'multiselect', options: [
      { value: 'unpaid', label: 'Unpaid' },
      { value: 'partial', label: 'Partial' },
      { value: 'paid_full', label: 'Paid in Full' },
    ]},
    { value: 'search', label: 'Search (name, parish, email)', type: 'text' },
  ],
  participants: [
    { value: 'participantType', label: 'Participant Type', type: 'multiselect', options: [
      { value: 'youth_u18', label: 'Youth (Under 18)' },
      { value: 'youth_o18', label: 'Youth (18+)' },
      { value: 'chaperone', label: 'Chaperone' },
      { value: 'priest', label: 'Clergy & Religious (priests, deacons, seminarians, sisters, brothers)' },
    ]},
    { value: 'gender', label: 'Gender', type: 'multiselect', options: [
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
    ]},
    { value: 'checkedIn', label: 'Check-in Status', type: 'select', options: [
      { value: 'all', label: 'All' },
      { value: 'true', label: 'Checked In' },
      { value: 'false', label: 'Not Checked In' },
    ]},
    { value: 'liabilityFormStatus', label: 'Liability Form', type: 'select', options: [
      { value: 'all', label: 'All' },
      { value: 'completed', label: 'Has Form' },
      { value: 'pending', label: 'Missing Form' },
    ]},
    { value: 'hasMedicalNeeds', label: 'Has Medical Needs', type: 'boolean' },
    { value: 'minAge', label: 'Minimum Age', type: 'text' },
    { value: 'maxAge', label: 'Maximum Age', type: 'text' },
    { value: 'search', label: 'Search (name)', type: 'text' },
  ],
  individuals: [
    { value: 'registrationStatus', label: 'Registration Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'confirmed', label: 'Confirmed' },
      { value: 'cancelled', label: 'Cancelled' },
    ]},
    { value: 'checkedIn', label: 'Check-in Status', type: 'select', options: [
      { value: 'all', label: 'All' },
      { value: 'true', label: 'Checked In' },
      { value: 'false', label: 'Not Checked In' },
    ]},
    { value: 'search', label: 'Search (name, email)', type: 'text' },
  ],
  vendors: [
    { value: 'status', label: 'Approval Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'approved', label: 'Approved' },
      { value: 'rejected', label: 'Rejected' },
    ]},
    { value: 'paymentStatus', label: 'Payment Status', type: 'multiselect', options: [
      { value: 'unpaid', label: 'Unpaid' },
      { value: 'partial', label: 'Partial' },
      { value: 'paid', label: 'Paid' },
    ]},
    { value: 'search', label: 'Search (business name, contact)', type: 'text' },
  ],
  staff: [
    { value: 'isVendorStaff', label: 'Staff Type', type: 'select', options: [
      { value: 'all', label: 'All Staff' },
      { value: 'true', label: 'Vendor Staff Only' },
      { value: 'false', label: 'Event Volunteers Only' },
    ]},
    { value: 'checkedIn', label: 'Check-in Status', type: 'select', options: [
      { value: 'all', label: 'All' },
      { value: 'true', label: 'Checked In' },
      { value: 'false', label: 'Not Checked In' },
    ]},
    { value: 'paymentStatus', label: 'Payment Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'paid', label: 'Paid' },
      { value: 'waived', label: 'Waived' },
    ]},
    { value: 'role', label: 'Role', type: 'text' },
    { value: 'search', label: 'Search (name, email)', type: 'text' },
  ],
  financial: [
    { value: 'registrationType', label: 'Registration Type', type: 'multiselect', options: [
      { value: 'group', label: 'Group Registration' },
      { value: 'individual', label: 'Individual Registration' },
      { value: 'vendor', label: 'Vendor' },
      { value: 'staff', label: 'Staff' },
    ]},
    { value: 'paymentMethod', label: 'Payment Method', type: 'multiselect', options: [
      { value: 'stripe', label: 'Credit Card (Stripe)' },
      { value: 'check', label: 'Check' },
      { value: 'cash', label: 'Cash' },
      { value: 'other', label: 'Other' },
    ]},
    { value: 'paymentStatus', label: 'Payment Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'processing', label: 'Processing' },
      { value: 'succeeded', label: 'Succeeded' },
      { value: 'failed', label: 'Failed' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'refunded', label: 'Refunded' },
      { value: 'expired', label: 'Expired' },
    ]},
    { value: 'dateRange', label: 'Date Range', type: 'daterange' },
  ],
  checkins: [
    { value: 'action', label: 'Action Type', type: 'multiselect', options: [
      { value: 'check_in', label: 'Check In' },
      { value: 'check_out', label: 'Check Out' },
      { value: 'print_packet', label: 'Print Packet' },
      { value: 'print_name_tag', label: 'Print Name Tag' },
    ]},
    { value: 'dateRange', label: 'Date Range', type: 'daterange' },
    { value: 'station', label: 'Station', type: 'text' },
  ],
  medical: [
    { value: 'hasAllergies', label: 'Has Allergies', type: 'boolean' },
    { value: 'hasMedications', label: 'Has Medications', type: 'boolean' },
    { value: 'hasMedicalConditions', label: 'Has Medical Conditions', type: 'boolean' },
    { value: 'hasDietaryRestrictions', label: 'Has Dietary Restrictions', type: 'boolean' },
    { value: 'participantType', label: 'Participant Type', type: 'multiselect', options: [
      { value: 'youth_u18', label: 'Youth (Under 18)' },
      { value: 'youth_o18', label: 'Youth (18+)' },
      { value: 'chaperone', label: 'Chaperone' },
      { value: 'priest', label: 'Clergy & Religious (priests, deacons, seminarians, sisters, brothers)' },
    ]},
  ],
  incidents: [
    { value: 'incidentType', label: 'Incident Type', type: 'multiselect', options: [
      { value: 'injury', label: 'Injury' },
      { value: 'illness', label: 'Illness' },
      { value: 'allergic_reaction', label: 'Allergic Reaction' },
      { value: 'medication_administration', label: 'Medication Administration' },
      { value: 'other', label: 'Other' },
    ]},
    { value: 'severity', label: 'Severity', type: 'multiselect', options: [
      { value: 'minor', label: 'Minor' },
      { value: 'moderate', label: 'Moderate' },
      { value: 'severe', label: 'Severe' },
    ]},
    { value: 'status', label: 'Status', type: 'multiselect', options: [
      { value: 'active', label: 'Active' },
      { value: 'monitoring', label: 'Monitoring' },
      { value: 'resolved', label: 'Resolved' },
    ]},
    { value: 'dateRange', label: 'Date Range', type: 'daterange' },
  ],
  housing: [
    { value: 'building', label: 'Building', type: 'text' },
    { value: 'roomType', label: 'Room Type', type: 'text' },
    { value: 'gender', label: 'Gender', type: 'select', options: [
      { value: 'all', label: 'All' },
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
    ]},
  ],
  tshirts: [
    { value: 'sizes', label: 'T-Shirt Sizes', type: 'multiselect', options: [
      { value: 'YXS', label: 'Youth XS' },
      { value: 'YS', label: 'Youth S' },
      { value: 'YM', label: 'Youth M' },
      { value: 'YL', label: 'Youth L' },
      { value: 'YXL', label: 'Youth XL' },
      { value: 'AS', label: 'Adult S' },
      { value: 'AM', label: 'Adult M' },
      { value: 'AL', label: 'Adult L' },
      { value: 'AXL', label: 'Adult XL' },
      { value: 'A2XL', label: 'Adult 2XL' },
      { value: 'A3XL', label: 'Adult 3XL' },
    ]},
    { value: 'personType', label: 'Person Type', type: 'multiselect', options: [
      { value: 'participant', label: 'Participant' },
      { value: 'individual', label: 'Individual Registration' },
      { value: 'staff', label: 'Staff' },
    ]},
  ],
  'group-detail': [
    { value: 'search', label: 'Search (name, group, parish)', type: 'text' },
    { value: 'participantCategory', label: 'Youth / Chaperone', type: 'multiselect', options: [
      { value: 'Youth', label: 'Youth' },
      { value: 'Chaperone/Adult', label: 'Chaperone / Adult' },
    ]},
    { value: 'participantType', label: 'Participant Type', type: 'multiselect', options: [
      { value: 'youth_u18', label: 'Youth (Under 18)' },
      { value: 'youth_o18', label: 'Youth (18+)' },
      { value: 'chaperone', label: 'Chaperone' },
      { value: 'priest', label: 'Clergy & Religious (priests, deacons, seminarians, sisters, brothers)' },
    ]},
    { value: 'gender', label: 'Gender', type: 'multiselect', options: [
      { value: 'male', label: 'Male' },
      { value: 'female', label: 'Female' },
    ]},
    { value: 'housingType', label: 'Housing Type', type: 'multiselect', options: [
      { value: 'on_campus', label: 'On Campus' },
      { value: 'off_campus', label: 'Off Campus' },
      { value: 'day_pass', label: 'Day Pass' },
    ]},
    { value: 'registrationStatus', label: 'Registration Status', type: 'multiselect', options: [
      { value: 'pending', label: 'Pending' },
      { value: 'confirmed', label: 'Confirmed' },
      { value: 'cancelled', label: 'Cancelled' },
    ]},
    { value: 'hasMedicalNeeds', label: 'Has Medical Needs', type: 'boolean' },
    { value: 'hasDietaryRestrictions', label: 'Has Dietary Restrictions', type: 'boolean' },
  ],
  coupons: [
    { value: 'registrationType', label: 'Registration Type', type: 'multiselect', options: [
      { value: 'group', label: 'Group' },
      { value: 'individual', label: 'Individual' },
      { value: 'staff', label: 'Staff' },
      { value: 'vendor', label: 'Vendor' },
    ]},
    { value: 'dateRange', label: 'Date Range', type: 'daterange' },
  ],
}

// Grouping options for each data source
const GROUPING_OPTIONS: Record<string, { value: string; label: string }[]> = {
  registrations: [
    { value: 'none', label: 'No Grouping' },
    { value: 'diocese', label: 'By Diocese' },
    { value: 'housingType', label: 'By Housing Type' },
    { value: 'paymentStatus', label: 'By Payment Status' },
  ],
  participants: [
    { value: 'none', label: 'No Grouping' },
    { value: 'group', label: 'By Group/Parish' },
    { value: 'participantType', label: 'By Participant Type' },
    { value: 'gender', label: 'By Gender' },
    { value: 'housingType', label: 'By Housing Type' },
  ],
  individuals: [
    { value: 'none', label: 'No Grouping' },
    { value: 'housingType', label: 'By Housing Type' },
    { value: 'paymentStatus', label: 'By Payment Status' },
  ],
  vendors: [
    { value: 'none', label: 'No Grouping' },
    { value: 'status', label: 'By Approval Status' },
    { value: 'paymentStatus', label: 'By Payment Status' },
    { value: 'tier', label: 'By Booth Tier' },
  ],
  staff: [
    { value: 'none', label: 'No Grouping' },
    { value: 'role', label: 'By Role' },
    { value: 'type', label: 'By Staff Type (Vendor/Event)' },
    { value: 'vendor', label: 'By Vendor' },
  ],
  financial: [
    { value: 'none', label: 'No Grouping' },
    { value: 'registrationType', label: 'By Registration Type' },
    { value: 'paymentMethod', label: 'By Payment Method' },
    { value: 'paymentStatus', label: 'By Status' },
  ],
  checkins: [
    { value: 'none', label: 'No Grouping' },
    { value: 'action', label: 'By Action Type' },
    { value: 'station', label: 'By Station' },
    { value: 'date', label: 'By Date' },
  ],
  medical: [
    { value: 'none', label: 'No Grouping' },
    { value: 'group', label: 'By Group' },
    { value: 'participantType', label: 'By Participant Type' },
    { value: 'allergyType', label: 'By Allergy Type' },
  ],
  incidents: [
    { value: 'none', label: 'No Grouping' },
    { value: 'incidentType', label: 'By Incident Type' },
    { value: 'severity', label: 'By Severity' },
    { value: 'status', label: 'By Status' },
    { value: 'date', label: 'By Date' },
  ],
  housing: [
    { value: 'none', label: 'No Grouping' },
    { value: 'building', label: 'By Building' },
    { value: 'floor', label: 'By Floor' },
    { value: 'gender', label: 'By Gender' },
  ],
  tshirts: [
    { value: 'none', label: 'No Grouping' },
    { value: 'size', label: 'By Size' },
    { value: 'personType', label: 'By Person Type' },
    { value: 'group', label: 'By Group' },
  ],
  'group-detail': [
    { value: 'none', label: 'No Grouping' },
    { value: 'group', label: 'By Group (Runner Report)' },
    { value: 'mealColor', label: 'By Meal Color' },
    { value: 'smallGroup', label: 'By Small Group' },
    { value: 'participantCategory', label: 'By Youth / Chaperone' },
    { value: 'participantType', label: 'By Participant Type' },
    { value: 'housingType', label: 'By Housing Type' },
    { value: 'housingBuilding', label: 'By Housing Building' },
  ],
  coupons: [
    { value: 'none', label: 'No Grouping' },
    { value: 'coupon', label: 'By Coupon' },
    { value: 'registrationType', label: 'By Registration Type' },
  ],
}

export function CustomReportBuilder({
  eventId,
  eventName,
  groupRegistrationEnabled = true,
  individualRegistrationEnabled = true,
  open,
  onClose,
  initialDataSource,
}: CustomReportBuilderProps) {
  const { getToken } = useAuth()
  const [templates, setTemplates] = useState<ReportTemplate[]>([])
  const [selectedTemplate, setSelectedTemplate] = useState<string>('')
  // Set when a template load changes dataSource, so the reset effect doesn't wipe the loaded settings
  const skipDataSourceReset = useRef(false)
  const [dataSource, setDataSource] = useState<string>('participants')
  const [catalogQuestions, setCatalogQuestions] = useState<Array<{
    id: string
    questionText: string
    questionType: string
    appliesTo: string
  }>>([])
  // Older saved templates stored catalog columns under the shared template
  // question's id rather than this event's copy; map them across.
  const [legacyQuestionIds, setLegacyQuestionIds] = useState<Record<string, string>>({})

  const [selectedFields, setSelectedFields] = useState<string[]>([])
  const [filters, setFilters] = useState<Record<string, any>>({})
  const [groupBy, setGroupBy] = useState<string>('none')
  const [sortBy, setSortBy] = useState<string>('')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [templateName, setTemplateName] = useState('')
  const [templateDescription, setTemplateDescription] = useState('')
  const [isPublic, setIsPublic] = useState(false)
  const [loading, setLoading] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [reportData, setReportData] = useState<any>(null)
  const [activeTab, setActiveTab] = useState('fields')
  const [availableGroups, setAvailableGroups] = useState<{ id: string; groupName: string; parishName: string }[]>([])
  const [groupFilterSearch, setGroupFilterSearch] = useState('')

  // Get current data source config
  const currentSource = DATA_SOURCES[dataSource]
  const currentFilters = FILTER_OPTIONS[dataSource] || []
  const currentGroupings = GROUPING_OPTIONS[dataSource] || []

  // Filter data sources based on enabled registration types
  const availableDataSources = Object.entries(DATA_SOURCES).filter(([_, source]) => {
    if (source.registrationType === 'both') return true
    if (source.registrationType === 'group' && groupRegistrationEnabled) return true
    if (source.registrationType === 'individual' && individualRegistrationEnabled) return true
    return false
  })

  // Helper to get registration type badge
  const getRegistrationTypeBadge = (type: 'group' | 'individual' | 'both') => {
    if (type === 'group') return '(Groups)'
    if (type === 'individual') return '(Individuals)'
    return ''
  }

  // Catalog question fields for the current data source
  const catalogFieldsForSource = useMemo((): FieldOption[] => {
    if (!['registrations', 'participants', 'individuals'].includes(dataSource)) return []
    const isGroup = dataSource === 'registrations' || dataSource === 'participants'
    const isIndividual = dataSource === 'individuals'
    return catalogQuestions
      .filter(q => {
        if (isGroup) return ['group', 'both', 'all'].includes(q.appliesTo)
        if (isIndividual) return ['individual', 'both', 'all'].includes(q.appliesTo)
        return false
      })
      .map(q => ({
        value: `cq_${q.id}`,
        label: q.questionText,
        category: 'Custom Questions',
      }))
  }, [catalogQuestions, dataSource])

  // All fields = static + catalog
  const allFields = useMemo(
    () => [...(currentSource?.fields || []), ...catalogFieldsForSource],
    [currentSource, catalogFieldsForSource]
  )

  // Group fields by category
  const fieldsByCategory = allFields.reduce((acc, field) => {
    const category = field.category || 'Other'
    if (!acc[category]) acc[category] = []
    acc[category].push(field)
    return acc
  }, {} as Record<string, FieldOption[]>)

  // Load catalog questions for this event
  useEffect(() => {
    if (!open) return
    const fetchCatalogQuestions = async () => {
      try {
        const token = await getToken()
        const headers: Record<string, string> = {}
        if (token) headers['Authorization'] = `Bearer ${token}`
        // Answers are saved against this event's own question rows, so the
        // columns must use those ids (not the shared catalog template ids).
        const [eventRes, catalogRes] = await Promise.all([
          fetch(`/api/admin/events/${eventId}/custom-questions`, { headers }),
          fetch(`/api/admin/events/${eventId}/catalog-questions`, { headers }),
        ])
        if (eventRes.ok) {
          const data = await eventRes.json()
          setCatalogQuestions((data.questions || []).filter((q: any) => !q.isTemplate))
        }
        if (catalogRes.ok) {
          const data = await catalogRes.json()
          const map: Record<string, string> = {}
          for (const q of data.questions || []) {
            if (q.eventCopyId) map[q.id] = q.eventCopyId
          }
          setLegacyQuestionIds(map)
        }
      } catch {
        // Non-critical — catalog questions simply won't show as dynamic columns
      }
    }
    fetchCatalogQuestions()
  }, [open, eventId])

  const remapLegacyField = (field: string) => {
    const id = field.startsWith('cq_') ? legacyQuestionIds[field.slice(3)] : undefined
    return id ? `cq_${id}` : field
  }

  // Fix up a loaded template once the legacy id map arrives
  useEffect(() => {
    if (Object.keys(legacyQuestionIds).length === 0) return
    setSelectedFields(prev => prev.map(remapLegacyField))
    setFilters(prev => {
      const qid = prev.catalogAnswerFilter?.questionId
      if (!qid || !legacyQuestionIds[qid]) return prev
      return { ...prev, catalogAnswerFilter: { ...prev.catalogAnswerFilter, questionId: legacyQuestionIds[qid] } }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remapLegacyField only reads legacyQuestionIds
  }, [legacyQuestionIds])

  // Load templates on mount and set default data source
  useEffect(() => {
    if (open) {
      loadTemplates()
      // Use initialDataSource if provided, otherwise set based on enabled registration types
      if (initialDataSource && DATA_SOURCES[initialDataSource]) {
        setDataSource(initialDataSource)
      } else if (groupRegistrationEnabled && !individualRegistrationEnabled) {
        setDataSource('participants')
      } else if (individualRegistrationEnabled && !groupRegistrationEnabled) {
        setDataSource('individuals')
      }
    }
  }, [open, groupRegistrationEnabled, individualRegistrationEnabled, initialDataSource])

  // Clear report data when data source changes
  useEffect(() => {
    setReportData(null)
    if (skipDataSourceReset.current) {
      skipDataSourceReset.current = false
    } else {
      setSelectedFields([])
      setFilters({})
      setGroupBy('none')
      setSortBy('')
      setGroupFilterSearch('')
    }
    // Load groups when group-detail is selected
    if (dataSource === 'group-detail') {
      loadAvailableGroups()
    }
  }, [dataSource])

  const loadAvailableGroups = async () => {
    try {
      const token = await getToken()
      const headers: Record<string, string> = {}
      if (token) headers['Authorization'] = `Bearer ${token}`
      const response = await fetch(`/api/admin/events/${eventId}/reports/custom`, {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          configuration: {
            dataSource: 'registrations',
            fields: ['id', 'groupName', 'parishName'],
          },
        }),
      })
      if (response.ok) {
        const data = await response.json()
        const groups = (Array.isArray(data.data) ? data.data : []).map((g: any) => ({
          id: g.id,
          groupName: g.groupName || 'Unnamed Group',
          parishName: g.parishName || '',
        }))
        setAvailableGroups(groups.sort((a: any, b: any) => a.groupName.localeCompare(b.groupName)))
      }
    } catch (error) {
      console.error('Error loading groups for filter:', error)
    }
  }

  const loadTemplates = async () => {
    try {
      const token = await getToken()
      // Organization is resolved server-side from the auth context
      const response = await fetch('/api/admin/report-templates', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })
      if (response.ok) {
        const data = await response.json()
        setTemplates(Array.isArray(data) ? data : [])
      }
    } catch (error) {
      console.error('Error loading templates:', error)
      setTemplates([])
    }
  }

  const handleLoadTemplate = (templateId: string) => {
    const template = templates.find(t => t.id === templateId)
    if (template) {
      setSelectedTemplate(templateId)
      const newSource = template.configuration.dataSource || template.reportType
      if (newSource !== dataSource) skipDataSourceReset.current = true
      setDataSource(newSource)
      setSelectedFields((template.configuration.fields || []).map(remapLegacyField))
      const loadedFilters = template.configuration.filters || {}
      const legacyFilterId = loadedFilters.catalogAnswerFilter?.questionId
      setFilters(
        legacyFilterId && legacyQuestionIds[legacyFilterId]
          ? { ...loadedFilters, catalogAnswerFilter: { ...loadedFilters.catalogAnswerFilter, questionId: legacyQuestionIds[legacyFilterId] } }
          : loadedFilters
      )
      setGroupBy(template.configuration.groupBy || 'none')
      setSortBy(template.configuration.sortBy || '')
      setSortDirection(template.configuration.sortDirection || 'asc')
      setTemplateName(template.name)
      setTemplateDescription(template.description || '')
      setIsPublic(template.isPublic)
      setReportData(null)
    }
  }

  const handleSaveTemplate = async () => {
    if (!templateName) {
      alert('Please enter a template name')
      return
    }

    setLoading(true)
    try {
      const configuration = {
        dataSource,
        fields: selectedFields,
        filters,
        groupBy,
        sortBy,
        sortDirection,
        reportType: dataSource, // For backwards compatibility
      }

      const url = selectedTemplate
        ? `/api/admin/report-templates/${selectedTemplate}`
        : '/api/admin/report-templates'

      const token = await getToken()
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch(url, {
        method: selectedTemplate ? 'PUT' : 'POST',
        headers,
        body: JSON.stringify({
          name: templateName,
          description: templateDescription,
          reportType: dataSource,
          configuration,
          isPublic,
        }),
      })

      if (response.ok) {
        const savedTemplate = await response.json()
        alert('Template saved successfully!')
        await loadTemplates()
        if (savedTemplate?.id) {
          setSelectedTemplate(savedTemplate.id)
        }
      } else {
        const errorData = await response.json().catch(() => ({ error: 'Unknown error' }))
        alert(`Failed to save template: ${errorData.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Error saving template:', error)
      alert('Error saving template')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteTemplate = async () => {
    if (!selectedTemplate) return
    if (!confirm('Are you sure you want to delete this template?')) return

    setLoading(true)
    try {
      const token = await getToken()
      const response = await fetch(`/api/admin/report-templates/${selectedTemplate}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })

      if (response.ok) {
        alert('Template deleted successfully!')
        setSelectedTemplate('')
        setTemplateName('')
        setTemplateDescription('')
        loadTemplates()
      } else {
        alert('Failed to delete template')
      }
    } catch (error) {
      console.error('Error deleting template:', error)
      alert('Error deleting template')
    } finally {
      setLoading(false)
    }
  }

  const handleExecuteReport = async () => {
    if (selectedFields.length === 0) {
      alert('Please select at least one field to include in the report')
      return
    }

    setExecuting(true)
    try {
      const url = `/api/admin/events/${eventId}/reports/custom`

      const token = await getToken()
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (token) headers['Authorization'] = `Bearer ${token}`

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          eventId,
          configuration: {
            dataSource,
            fields: selectedFields,
            filters,
            groupBy: groupBy !== 'none' ? groupBy : undefined,
            sortBy,
            sortDirection,
            reportType: dataSource,
          },
        }),
      })

      if (response.ok) {
        const data = await response.json()
        setReportData(data)
      } else {
        const errorText = await response.text()
        console.error('Report failed:', errorText)
        alert(`Failed to execute report: ${errorText}`)
      }
    } catch (error) {
      console.error('Error executing report:', error)
      alert(`Error executing report: ${error}`)
    } finally {
      setExecuting(false)
    }
  }

  const handleExport = (format: 'csv' | 'pdf') => {
    if (!reportData) return

    if (format === 'csv') {
      const csv = convertToCSV(reportData)
      downloadFile(csv, `${templateName || dataSource}-report.csv`, 'text/csv')
    } else if (format === 'pdf') {
      const printWindow = window.open('', '_blank')
      if (!printWindow) {
        alert('Please allow popups to print reports')
        return
      }

      const reportHtml = generatePrintHTML()
      printWindow.document.write(reportHtml)
      printWindow.document.close()

      printWindow.onload = () => {
        printWindow.focus()
        printWindow.print()
      }
    }
  }

  const convertToCSV = (data: any): string => {
    let csvData: any[] = []

    if (data.grouped && Array.isArray(data.data)) {
      // Flatten grouped data
      csvData = data.data.flatMap((group: any) =>
        (group.items || group.participants || []).map((item: any) => ({
          _groupKey: group.groupKey || group.groupName || '',
          ...flattenObject(item),
        }))
      )
    } else if (Array.isArray(data.data)) {
      csvData = data.data.map((item: any) => flattenObject(item))
    } else if (data.data?.items) {
      csvData = data.data.items.map((item: any) => flattenObject(item))
    } else {
      csvData = [flattenObject(data.data)]
    }

    if (!csvData || csvData.length === 0) return 'No data available'

    const headers = Object.keys(csvData[0])
    const rows = csvData.map(row =>
      headers.map(header => {
        const value = row[header]
        if (value === null || value === undefined) return ''
        const strValue = String(value)
        if (strValue.includes(',') || strValue.includes('"') || strValue.includes('\n')) {
          return `"${strValue.replace(/"/g, '""')}"`
        }
        return strValue
      }).join(',')
    )

    // Show question text / field labels instead of raw keys like cq_<uuid>
    const headerRow = headers
      .map(header => {
        const label = allFields.find(f => f.value === header)?.label || header
        return /[",\n]/.test(label) ? `"${label.replace(/"/g, '""')}"` : label
      })
      .join(',')

    return [headerRow, ...rows].join('\n')
  }

  const flattenObject = (obj: any, prefix = ''): any => {
    let flattened: any = {}

    for (const key in obj) {
      if (obj[key] === null || obj[key] === undefined) {
        flattened[prefix + key] = ''
      } else if (typeof obj[key] === 'object' && !Array.isArray(obj[key]) && !(obj[key] instanceof Date)) {
        Object.assign(flattened, flattenObject(obj[key], prefix + key + '.'))
      } else if (Array.isArray(obj[key])) {
        flattened[prefix + key] = obj[key].join('; ')
      } else {
        flattened[prefix + key] = obj[key]
      }
    }

    return flattened
  }

  const downloadFile = (content: string, filename: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    window.URL.revokeObjectURL(url)
  }

  const generatePrintHTML = (): string => {
    const reportTitle = templateName || DATA_SOURCES[dataSource]?.label || 'Custom Report'
    let tableHTML = ''

    // Get visible field labels
    const fieldLabels = selectedFields.map(f => {
      const field = allFields.find(ff => ff.value === f)
      return field?.label || f
    })

    // Auto-scale font by column count so wide reports (medical / roster with
    // 20+ columns) don't blow out horizontally when printed. Landscape letter
    // fits ~10 columns comfortably at 10pt.
    const columnCount = selectedFields.length
    const bodyFontSize = columnCount > 18 ? 6 : columnCount > 14 ? 7 : columnCount > 10 ? 8 : 10
    const cellPad = columnCount > 14 ? '3px 4px' : '4px 6px'

    if (reportData?.grouped && Array.isArray(reportData.data)) {
      // Grouped data
      tableHTML = reportData.data.map((group: any) => {
        const items = group.items || group.participants || []
        // Build group header with meal color badge for group-detail reports
        let groupHeaderExtra = ''
        if (dataSource === 'group-detail' && group.mealColorHex && group.mealColor) {
          groupHeaderExtra = `<span style="display:inline-block;padding:2px 10px;border-radius:12px;background-color:${group.mealColorHex};color:#fff;font-size:12px;font-weight:bold;margin-left:10px;text-shadow:0 1px 1px rgba(0,0,0,0.3);">${group.mealColor}</span>`
        }
        if (dataSource === 'group-detail' && group.parishName) {
          groupHeaderExtra += `<span style="font-weight: normal; color: #888; font-size: 13px; margin-left: 8px;">${group.parishName}</span>`
        }
        return `
          <div class="report-group">
            <h3>
              ${group.groupKey || group.groupName || 'Group'}
              ${groupHeaderExtra}
              <span class="record-count">(${items.length} records)</span>
            </h3>
            <table>
              <thead>
                <tr>
                  ${fieldLabels.map(label => `<th>${label}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${items.map((item: any, i: number) => `
                  <tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
                    ${selectedFields.map(field => `<td>${getCellHTML(item, field)}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        `
      }).join('')
    } else {
      // Flat data
      const items = Array.isArray(reportData?.data) ? reportData.data : (reportData?.data?.items || [])
      tableHTML = `
        <table>
          <thead>
            <tr>
              ${fieldLabels.map(label => `<th>${label}</th>`).join('')}
            </tr>
          </thead>
          <tbody>
            ${items.map((item: any, i: number) => `
              <tr class="${i % 2 === 0 ? 'row-even' : 'row-odd'}">
                ${selectedFields.map(field => `<td>${getCellHTML(item, field)}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      `
    }

    // Print stylesheet: table-header-group repeats headers on each page,
    // page-break-inside:avoid keeps rows intact, table-layout:fixed + word-wrap
    // makes wide tables fit page width instead of overflowing the paper.
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${reportTitle} - ${eventName}</title>
        <style>
          @page { size: landscape; margin: 0.4in; }
          * { box-sizing: border-box; }
          body {
            font-family: Arial, sans-serif;
            margin: 0;
            padding: 16px;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          h1 { font-size: 20px; margin: 0 0 4px; }
          .subtitle { color: #666; margin-bottom: 16px; font-size: 12px; }
          .report-group { margin-bottom: 24px; page-break-inside: auto; }
          .report-group h3 {
            border-bottom: 2px solid #333;
            padding-bottom: 6px;
            margin: 16px 0 8px;
            font-size: 13px;
            page-break-after: avoid;
          }
          .record-count { font-weight: normal; color: #666; font-size: 12px; margin-left: 10px; }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: ${bodyFontSize}pt;
            table-layout: fixed;
            page-break-inside: auto;
          }
          thead { display: table-header-group; }
          tfoot { display: table-footer-group; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          th, td {
            border: 1px solid #999;
            padding: ${cellPad};
            text-align: left;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            word-break: break-word;
          }
          th { background-color: #e5e7eb; font-weight: bold; }
          .row-odd { background-color: #f9fafb; }
          @media print {
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <h1>${reportTitle}</h1>
        <div class="subtitle">${eventName} • Generated ${new Date().toLocaleString()}</div>
        ${tableHTML}
      </body>
      </html>
    `
  }

  // Field name suffixes that mean the value is money and should render as USD.
  // Kept as a whole-suffix regex so `totalParticipants` / `youthCount` / `age` /
  // `roomNumber` / `checkNumber` don't get formatted as currency.
  const CURRENCY_SUFFIX = /(amount|paid|due|remaining|revenue|price|fee|total|refunded|discountApplied)$/i
  // Enum-ish lowercase values we want to display in Title Case with spaces
  // instead of raw `snake_case` (paymentStatus, paymentMethod, paymentType, etc).
  const ENUMISH_FIELD_SUFFIX = /(status|method|type|reason|gender)$/i
  const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}|$)/

  const humanizeEnum = (value: string): string =>
    value
      .split(/[_\s]+/)
      .filter(Boolean)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')

  const getNestedValue = (obj: any, path: string): string => {
    const value = path.split('.').reduce((acc, part) => acc?.[part], obj)
    if (value === null || value === undefined || value === '') return '-'
    if (typeof value === 'boolean') return value ? 'Yes' : 'No'

    const lastKey = path.split('.').pop() || ''

    // Currency: money-suffixed numeric fields render as USD
    if (typeof value === 'number' && CURRENCY_SUFFIX.test(lastKey)) {
      return value.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
    }

    // Dates: real Date objects and ISO date strings render as short local datetime.
    // Values that fall on UTC midnight (typically date-only columns like dateOfBirth
    // that Prisma still returns as DateTime) render as date-only instead of
    // "12:00 AM" noise.
    const renderDate = (d: Date): string => {
      const isMidnightUtc =
        d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0
      if (isMidnightUtc) return d.toLocaleDateString('en-US', { timeZone: 'UTC' })
      return d.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' })
    }
    if (value instanceof Date) return renderDate(value)
    if (typeof value === 'string' && ISO_DATE_PATTERN.test(value)) {
      const d = new Date(value)
      if (!isNaN(d.getTime())) return renderDate(d)
    }

    // Enum-ish strings: `paid_full` → `Paid Full`, `bank_transfer` → `Bank Transfer`
    if (typeof value === 'string' && ENUMISH_FIELD_SUFFIX.test(lastKey) && /^[a-z0-9_]+$/.test(value)) {
      return humanizeEnum(value)
    }

    if (typeof value === 'object') return JSON.stringify(value)
    return String(value)
  }

  // Get HTML for a cell value, with special rendering for meal colors
  const getCellHTML = (item: any, field: string): string => {
    const value = getNestedValue(item, field)
    if (field === 'mealColor' && item.mealColorHex && value !== '-') {
      return `<span style="display:inline-block;width:12px;height:12px;border-radius:50%;background-color:${item.mealColorHex};margin-right:4px;vertical-align:middle;border:1px solid #999;"></span>${value}`
    }
    return value
  }

  const toggleField = (field: string) => {
    setSelectedFields(prev =>
      prev.includes(field)
        ? prev.filter(f => f !== field)
        : [...prev, field]
    )
  }

  const selectAllFields = () => {
    setSelectedFields(allFields.map(f => f.value))
  }

  const clearAllFields = () => {
    setSelectedFields([])
  }

  const moveField = (index: number, direction: 'up' | 'down') => {
    const newFields = [...selectedFields]
    const newIndex = direction === 'up' ? index - 1 : index + 1
    if (newIndex < 0 || newIndex >= newFields.length) return
    [newFields[index], newFields[newIndex]] = [newFields[newIndex], newFields[index]]
    setSelectedFields(newFields)
  }

  const updateFilter = (key: string, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value,
    }))
  }

  const renderFilterInput = (filter: typeof currentFilters[0]) => {
    const value = filters[filter.value]

    switch (filter.type) {
      case 'select':
        return (
          <Select value={value || 'all'} onValueChange={(v) => updateFilter(filter.value, v)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {filter.options?.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )

      case 'multiselect':
        return (
          <div className="flex flex-wrap gap-1">
            {filter.options?.map(opt => (
              <Badge
                key={opt.value}
                variant={(value || []).includes(opt.value) ? 'default' : 'outline'}
                className="cursor-pointer"
                onClick={() => {
                  const current = value || []
                  const newValue = current.includes(opt.value)
                    ? current.filter((v: string) => v !== opt.value)
                    : [...current, opt.value]
                  updateFilter(filter.value, newValue.length > 0 ? newValue : undefined)
                }}
              >
                {opt.label}
              </Badge>
            ))}
          </div>
        )

      case 'text':
        return (
          <Input
            type="text"
            value={value || ''}
            onChange={(e) => updateFilter(filter.value, e.target.value || undefined)}
            placeholder={`Enter ${filter.label.toLowerCase()}...`}
          />
        )

      case 'boolean':
        return (
          <div className="flex items-center gap-2">
            <Switch
              checked={value || false}
              onCheckedChange={(checked) => updateFilter(filter.value, checked || undefined)}
            />
            <span className="text-sm">{value ? 'Yes' : 'No'}</span>
          </div>
        )

      case 'daterange':
        return (
          <div className="flex gap-2">
            <Input
              type="date"
              value={value?.start || ''}
              onChange={(e) => updateFilter(filter.value, { ...value, start: e.target.value })}
              className="flex-1"
            />
            <span className="self-center">to</span>
            <Input
              type="date"
              value={value?.end || ''}
              onChange={(e) => updateFilter(filter.value, { ...value, end: e.target.value })}
              className="flex-1"
            />
          </div>
        )

      default:
        return null
    }
  }

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5" />
            Custom Report Builder - {eventName}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col gap-4">
          {/* Template Selection */}
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label className="text-xs text-gray-500">Load Saved Template</Label>
              <div className="flex gap-2">
                <Select value={selectedTemplate} onValueChange={handleLoadTemplate}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select a template..." />
                  </SelectTrigger>
                  <SelectContent>
                    {templates.map(template => (
                      <SelectItem key={template.id} value={template.id}>
                        {template.name} ({DATA_SOURCES[template.reportType]?.label || template.reportType})
                        {template.isPublic && ' 🌐'}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedTemplate && (
                  <Button variant="destructive" size="icon" onClick={handleDeleteTemplate} disabled={loading}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>
            </div>

            <div className="w-72">
              <Label className="text-xs text-gray-500">Data Source</Label>
              <Select value={dataSource} onValueChange={setDataSource}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {availableDataSources.map(([key, source]) => (
                    <SelectItem key={key} value={key}>
                      {source.label} {getRegistrationTypeBadge(source.registrationType)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Data source description and registration type note */}
          <div className="-mt-2 space-y-1">
            <p className="text-sm text-gray-500">{currentSource?.description}</p>
            {currentSource?.registrationType !== 'both' && (
              <p className="text-xs text-amber-600">
                Note: This data source only contains data from {currentSource?.registrationType === 'group' ? 'group' : 'individual'} registrations.
              </p>
            )}
          </div>

          {/* Main Configuration Tabs */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 overflow-hidden flex flex-col">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="fields" className="flex items-center gap-2">
                <Columns className="h-4 w-4" />
                Columns ({selectedFields.length})
              </TabsTrigger>
              <TabsTrigger value="filters" className="flex items-center gap-2">
                <Filter className="h-4 w-4" />
                Filters
              </TabsTrigger>
              <TabsTrigger value="options" className="flex items-center gap-2">
                <Settings2 className="h-4 w-4" />
                Options
              </TabsTrigger>
            </TabsList>

            {/* Fields Tab */}
            <TabsContent value="fields" className="flex-1 overflow-hidden flex flex-col mt-4">
              <div className="flex justify-between items-center mb-2">
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={selectAllFields}>Select All</Button>
                  <Button size="sm" variant="outline" onClick={clearAllFields}>Clear All</Button>
                </div>
                <span className="text-sm text-gray-500">{selectedFields.length} fields selected</span>
              </div>

              <div className="flex-1 overflow-hidden flex gap-4">
                {/* Available Fields */}
                <div className="flex-1 border rounded-lg overflow-hidden flex flex-col">
                  <div className="bg-gray-100 px-3 py-2 border-b font-medium text-sm">Available Fields</div>
                  <ScrollArea className="flex-1">
                    <div className="p-3 space-y-4">
                      {Object.entries(fieldsByCategory).map(([category, fields]) => (
                        <div key={category}>
                          <h4 className="text-xs font-semibold text-gray-500 uppercase mb-2">{category}</h4>
                          <div className="grid grid-cols-2 gap-1">
                            {fields.map(field => (
                              <label key={field.value} className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 p-1 rounded text-sm">
                                <input
                                  type="checkbox"
                                  checked={selectedFields.includes(field.value)}
                                  onChange={() => toggleField(field.value)}
                                  className="rounded"
                                />
                                <span className={selectedFields.includes(field.value) ? 'font-medium' : ''}>{field.label}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                </div>

                {/* Selected Fields (Ordered) */}
                <div className="w-64 border rounded-lg overflow-hidden flex flex-col">
                  <div className="bg-gray-100 px-3 py-2 border-b font-medium text-sm">Column Order</div>
                  <ScrollArea className="flex-1">
                    <div className="p-2 space-y-1">
                      {selectedFields.map((fieldValue, index) => {
                        const field = allFields.find(f => f.value === fieldValue)
                        return (
                          <div key={fieldValue} className="flex items-center gap-1 bg-gray-50 rounded p-1.5 text-sm">
                            <GripVertical className="h-3 w-3 text-gray-400" />
                            <span className="flex-1 truncate">{field?.label || fieldValue}</span>
                            <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => moveField(index, 'up')} disabled={index === 0}>
                              <ChevronUp className="h-3 w-3" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => moveField(index, 'down')} disabled={index === selectedFields.length - 1}>
                              <ChevronDown className="h-3 w-3" />
                            </Button>
                          </div>
                        )
                      })}
                      {selectedFields.length === 0 && (
                        <p className="text-sm text-gray-400 text-center py-4">No fields selected</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </div>
            </TabsContent>

            {/* Filters Tab */}
            <TabsContent value="filters" className="flex-1 overflow-auto mt-4">
              <div className="space-y-4">
                {/* Group filter for group-detail data source */}
                {dataSource === 'group-detail' && availableGroups.length > 0 && (
                  <div className="space-y-2 border rounded-lg p-3 bg-gray-50">
                    <Label className="text-sm font-semibold">Filter by Groups</Label>
                    <p className="text-xs text-gray-500">Select specific groups to include, or leave empty to include all groups</p>
                    <Input
                      type="text"
                      value={groupFilterSearch}
                      onChange={(e) => setGroupFilterSearch(e.target.value)}
                      placeholder="Search groups..."
                      className="mb-2"
                    />
                    <div className="flex gap-2 mb-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateFilter('groupIds', availableGroups.map(g => g.id))}
                      >
                        Select All
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateFilter('groupIds', undefined)}
                      >
                        Clear All
                      </Button>
                      {filters.groupIds?.length > 0 && (
                        <span className="text-xs text-gray-500 self-center">
                          {filters.groupIds.length} of {availableGroups.length} groups selected
                        </span>
                      )}
                    </div>
                    <ScrollArea className="max-h-48">
                      <div className="space-y-1">
                        {availableGroups
                          .filter(g =>
                            !groupFilterSearch ||
                            g.groupName.toLowerCase().includes(groupFilterSearch.toLowerCase()) ||
                            g.parishName.toLowerCase().includes(groupFilterSearch.toLowerCase())
                          )
                          .map(group => (
                            <label key={group.id} className="flex items-center gap-2 cursor-pointer hover:bg-white p-1.5 rounded text-sm">
                              <input
                                type="checkbox"
                                checked={(filters.groupIds || []).includes(group.id)}
                                onChange={() => {
                                  const current = filters.groupIds || []
                                  const newValue = current.includes(group.id)
                                    ? current.filter((id: string) => id !== group.id)
                                    : [...current, group.id]
                                  updateFilter('groupIds', newValue.length > 0 ? newValue : undefined)
                                }}
                                className="rounded"
                              />
                              <span className={(filters.groupIds || []).includes(group.id) ? 'font-medium' : ''}>
                                {group.groupName}
                                {group.parishName && <span className="text-gray-400 ml-1">({group.parishName})</span>}
                              </span>
                            </label>
                          ))}
                      </div>
                    </ScrollArea>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-4">
                  {currentFilters.map(filter => (
                    <div key={filter.value} className="space-y-1">
                      <Label className="text-sm">{filter.label}</Label>
                      {renderFilterInput(filter)}
                    </div>
                  ))}
                  {currentFilters.length === 0 && dataSource !== 'group-detail' && catalogFieldsForSource.length === 0 && (
                    <p className="col-span-2 text-center text-gray-500 py-8">No filters available for this data source</p>
                  )}
                </div>

                {/* Catalog answer filter */}
                {catalogFieldsForSource.length > 0 && (
                  <div className="space-y-2 border rounded-lg p-3 bg-gray-50">
                    <Label className="text-sm font-semibold">Filter by Custom Question Answer</Label>
                    <p className="text-xs text-gray-500">Show only rows where a catalog question answer contains the specified text</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs text-gray-500">Question</Label>
                        <Select
                          value={filters.catalogAnswerFilter?.questionId || ''}
                          onValueChange={(v) => updateFilter('catalogAnswerFilter', {
                            ...filters.catalogAnswerFilter,
                            questionId: v || undefined,
                          })}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Select question..." />
                          </SelectTrigger>
                          <SelectContent>
                            {catalogFieldsForSource.map(f => (
                              <SelectItem key={f.value} value={f.value.replace('cq_', '')}>
                                {f.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs text-gray-500">Answer contains</Label>
                        <div className="flex gap-1">
                          <Input
                            type="text"
                            value={filters.catalogAnswerFilter?.value || ''}
                            onChange={(e) => updateFilter('catalogAnswerFilter', {
                              ...filters.catalogAnswerFilter,
                              value: e.target.value || undefined,
                            })}
                            placeholder="Enter value..."
                            disabled={!filters.catalogAnswerFilter?.questionId}
                          />
                          {filters.catalogAnswerFilter?.questionId && (
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => updateFilter('catalogAnswerFilter', undefined)}
                              title="Clear filter"
                            >
                              ×
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </TabsContent>

            {/* Options Tab */}
            <TabsContent value="options" className="flex-1 overflow-auto mt-4">
              <div className="space-y-6">
                {/* Grouping */}
                <div className="space-y-2">
                  <Label>Group Results By</Label>
                  <Select value={groupBy} onValueChange={setGroupBy}>
                    <SelectTrigger className="w-full max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {currentGroupings.map(opt => (
                        <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Sorting */}
                <div className="space-y-2">
                  <Label>Sort By</Label>
                  <div className="flex gap-2 max-w-md">
                    <Select value={sortBy || 'none'} onValueChange={(v) => setSortBy(v === 'none' ? '' : v)}>
                      <SelectTrigger className="flex-1">
                        <SelectValue placeholder="Select field..." />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">Default Order</SelectItem>
                        {selectedFields.map(fieldValue => {
                          const field = allFields.find(f => f.value === fieldValue)
                          return (
                            <SelectItem key={fieldValue} value={fieldValue}>{field?.label || fieldValue}</SelectItem>
                          )
                        })}
                      </SelectContent>
                    </Select>
                    {sortBy && (
                      <Select value={sortDirection} onValueChange={(v) => setSortDirection(v as 'asc' | 'desc')}>
                        <SelectTrigger className="w-32">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="asc">Ascending</SelectItem>
                          <SelectItem value="desc">Descending</SelectItem>
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                {/* Save Template */}
                <div className="border-t pt-6 space-y-4">
                  <h3 className="font-semibold">Save as Template</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Template Name</Label>
                      <Input
                        value={templateName}
                        onChange={(e) => setTemplateName(e.target.value)}
                        placeholder="e.g., Youth Roster with Medical Info"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Description (optional)</Label>
                      <Input
                        value={templateDescription}
                        onChange={(e) => setTemplateDescription(e.target.value)}
                        placeholder="What this report shows..."
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2">
                    <Switch checked={isPublic} onCheckedChange={setIsPublic} />
                    <span className="text-sm">Share with other users in my organization</span>
                  </label>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          {/* Action Buttons */}
          <div className="flex gap-2 border-t pt-4">
            <Button onClick={handleSaveTemplate} disabled={loading || !templateName} variant="outline" className="flex-1">
              {loading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Save className="h-4 w-4 mr-2" />}
              Save Template
            </Button>
            <Button onClick={handleExecuteReport} disabled={executing || selectedFields.length === 0} className="flex-1 bg-[#1E3A5F] hover:bg-[#2A4A6F] text-white">
              {executing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Play className="h-4 w-4 mr-2" />}
              Run Report
            </Button>
          </div>

          {/* Report Results */}
          {reportData && (
            <div className="border-t pt-4 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-lg">
                    {templateName || DATA_SOURCES[dataSource]?.label || 'Custom'} Report
                  </h3>
                  <p className="text-sm text-gray-600">
                    {eventName} • {reportData.totalCount || (Array.isArray(reportData.data) ? reportData.data.length : 0)} records • Generated {new Date(reportData.generatedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => handleExport('pdf')}>
                    <Download className="h-4 w-4 mr-2" />
                    Print/PDF
                  </Button>
                  <Button size="sm" className="bg-[#1E3A5F] hover:bg-[#2A4A6F] text-white" onClick={() => handleExport('csv')}>
                    <Download className="h-4 w-4 mr-2" />
                    Export CSV
                  </Button>
                </div>
              </div>

              {/* Results Preview */}
              <div className="border rounded-lg overflow-hidden max-h-80">
                <div className="overflow-auto max-h-80">
                  <table className="min-w-full border-collapse text-sm">
                    <thead className="sticky top-0 bg-gray-100">
                      <tr>
                        {selectedFields.map(fieldValue => {
                          const field = allFields.find(f => f.value === fieldValue)
                          return (
                            <th key={fieldValue} className="border-b border-gray-300 px-3 py-2 text-left font-medium">
                              {field?.label || fieldValue}
                            </th>
                          )
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {(reportData.grouped ? reportData.data.flatMap((g: any) => g.items || g.participants || []) : (Array.isArray(reportData.data) ? reportData.data : [])).slice(0, 100).map((item: any, i: number) => (
                        <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                          {selectedFields.map(fieldValue => (
                            <td key={fieldValue} className="border-b border-gray-200 px-3 py-2">
                              {fieldValue === 'mealColor' && item.mealColorHex ? (
                                <span className="flex items-center gap-1.5">
                                  <span
                                    className="inline-block w-3 h-3 rounded-full border border-gray-300 flex-shrink-0"
                                    style={{ backgroundColor: item.mealColorHex }}
                                  />
                                  {getNestedValue(item, fieldValue)}
                                </span>
                              ) : (
                                getNestedValue(item, fieldValue)
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              {(reportData.totalCount || 0) > 100 && (
                <p className="text-sm text-gray-500 text-center">Showing first 100 of {reportData.totalCount} records. Export to see all.</p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

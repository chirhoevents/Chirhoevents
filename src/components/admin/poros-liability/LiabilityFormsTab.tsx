'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem
} from '@/components/ui/select'
import {
  ChevronDown,
  ChevronRight,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  Download,
  FileText,
  Loader2,
  AlertTriangle,
  Printer,
  Mail,
  Trash2,
  RefreshCw,
  Send,
  Shield
} from 'lucide-react'
import { hasAnyMedicalInfo, hasRealMedicalText } from '@/lib/medical-info'
import { liabilityFormNeedsApproval } from '@/lib/liability-form-approval'
import { SafeEnvReminderControl } from './SafeEnvReminderControl'

interface LiabilityFormsTabProps {
  eventId: string
  onUpdate: () => void
}

interface Participant {
  id: string
  firstName: string
  lastName: string
  age: number | null
  gender: string | null
  participantType: string | null
  clergyRoleLabel?: string | null
  formStatus: string
  formId: string | null
  parentEmail: string | null
  pdfUrl: string | null
  allergies: string | null
  medications: string | null
  medicalConditions: string | null
  dietaryRestrictions: string | null
  tShirtSize: string | null
  emergencyContact1Name: string | null
  emergencyContact1Phone: string | null
  emergencyContact1Relation?: string | null
  emergencyContact2Name?: string | null
  emergencyContact2Phone?: string | null
  emergencyContact2Relation?: string | null
  participantEmail?: string | null
  participantPhone?: string | null
  dateOfBirth?: string | null
  adaAccommodations?: string | null
  insuranceProvider?: string | null
  insurancePolicyNumber?: string | null
  insuranceGroupNumber?: string | null
  dioceseOfIncardination?: string | null
  currentAssignment?: string | null
  completedByEmail?: string | null
  certificates?: ParticipantCertificate[]
  completedAt: string | null
  approvedAt: string | null
  approvedByName: string | null
  deniedReason: string | null
}

interface ParticipantCertificate {
  id: string
  status: 'pending' | 'verified' | 'rejected' | 'expired'
  programName: string | null
  completionDate: string | null
  expirationDate: string | null
  fileUrl: string | null
  originalFilename: string | null
  uploadedAt: string
}

const CERT_STATUS_STYLES: Record<ParticipantCertificate['status'], { label: string; className: string }> = {
  verified: { label: 'Cert Verified', className: 'bg-green-50 border-green-200 text-green-700' },
  pending: { label: 'Cert Needs Review', className: 'bg-yellow-50 border-yellow-200 text-yellow-700' },
  rejected: { label: 'Cert Rejected', className: 'bg-red-50 border-red-200 text-red-700' },
  expired: { label: 'Cert Expired', className: 'bg-red-50 border-red-200 text-red-700' },
}

interface Group {
  id: string
  groupName: string
  parishName: string | null
  totalSpots: number
  submittedCount: number
  approvedCount: number
  pendingCount: number
  deniedCount: number
  pendingParentCount: number
  participantMatch?: boolean
  isAtCapacity: boolean
  isOverCapacity: boolean
  willExceedCapacity: boolean
  youthCount: number
  youthSubmittedCount: number
  chaperoneCount: number
  chaperoneSubmittedCount: number
  maleYouthCount: number
  femaleYouthCount: number
  maleChaperoneCount: number
  femaleChaperoneCount: number
  chaperoneRatio: number
  participants: Participant[]
}

interface StaffMember {
  id: string
  firstName: string
  lastName: string
  email: string
  phone: string
  role: string
  isVendorStaff: boolean
  tShirtSize: string | null
  dietaryRestrictions: string | null
  porosAccessCode: string | null
  formStatus: string
  formId: string | null
  formCompleted: boolean
  completedAt: string | null
  approvedAt: string | null
  approvedByName: string | null
  deniedReason: string | null
  allergies: string | null
  medications: string | null
  medicalConditions: string | null
  emergencyContact1Name: string | null
  emergencyContact1Phone: string | null
  certificates?: ParticipantCertificate[]
}

interface StaffStats {
  totalCount: number
  submittedCount: number
  pendingCount: number
  approvedCount: number
}

const BLANK_FORM_TYPES = [
  { value: 'youth_u18', label: 'Youth (Under 18)' },
  { value: 'youth_o18_chaperone', label: 'Adults & Chaperones' },
  { value: 'clergy', label: 'Clergy & Seminarians' },
  { value: 'religious', label: 'Religious (Sisters & Brothers)' },
] as const

export function LiabilityFormsTab({ eventId, onUpdate }: LiabilityFormsTabProps) {
  const { getToken } = useAuth()
  const [groups, setGroups] = useState<Group[]>([])
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [staffStats, setStaffStats] = useState<StaffStats | null>(null)
  const [staffExpanded, setStaffExpanded] = useState(false)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [printingGroups, setPrintingGroups] = useState<Set<string>>(new Set())
  const [remindingGroups, setRemindingGroups] = useState<Set<string>>(new Set())
  const [downloadingBlank, setDownloadingBlank] = useState<string | null>(null)
  const [backfillingYouthType, setBackfillingYouthType] = useState(false)
  const [backfillMessage, setBackfillMessage] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    status: 'all',
    searchTerm: ''
  })
  // Debounced copy of the search box so typing doesn't refetch on every keystroke
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [hasLoaded, setHasLoaded] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setSearchQuery(filters.searchTerm.trim()), 300)
    return () => clearTimeout(timer)
  }, [filters.searchTerm])

  useEffect(() => {
    fetchGroups()
    fetchStaff()
  }, [eventId, filters.status, searchQuery])

  async function fetchGroups() {
    setLoading(true)
    try {
      const token = await getToken()
      const params = new URLSearchParams({
        status: filters.status,
        search: searchQuery
      })

      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/groups?${params}`,
        { headers: token ? { 'Authorization': `Bearer ${token}` } : {} }
      )
      if (response.ok) {
        const data: Group[] = await response.json()
        setGroups(data)
        // Expand groups that matched on a participant name so the person is visible
        const matched = data.filter((g) => g.participantMatch).map((g) => g.id)
        if (matched.length > 0) {
          setExpandedGroups((prev) => new Set([...prev, ...matched]))
        }
      }
    } catch (error) {
      console.error('Failed to fetch groups:', error)
    } finally {
      setLoading(false)
      setHasLoaded(true)
    }
  }

  async function handleBackfillYouthType() {
    setBackfillingYouthType(true)
    setBackfillMessage(null)
    try {
      const token = await getToken()
      const response = await fetch('/api/admin/backfill-liability-form-youth-type', {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })
      const data = await response.json()
      if (response.ok) {
        setBackfillMessage(data.message || 'Done.')
        await fetchGroups()
      } else {
        setBackfillMessage(data.error || 'Failed to fix youth counts.')
      }
    } catch (error) {
      console.error('Failed to backfill youth participant type:', error)
      setBackfillMessage('Failed to fix youth counts. Please try again.')
    } finally {
      setBackfillingYouthType(false)
    }
  }

  async function fetchStaff() {
    try {
      const token = await getToken()
      const params = new URLSearchParams({
        status: filters.status,
        search: searchQuery,
      })
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/staff?${params}`,
        { headers: token ? { 'Authorization': `Bearer ${token}` } : {} }
      )
      if (response.ok) {
        const data = await response.json()
        setStaffMembers(data.members || [])
        setStaffStats(data.stats || null)
      }
    } catch (error) {
      console.error('Failed to fetch staff forms:', error)
    }
  }

  async function handlePrintAll(e: React.MouseEvent, group: Group) {
    e.stopPropagation()
    if (group.submittedCount === 0) return
    setPrintingGroups(prev => new Set(prev).add(group.id))
    try {
      const token = await getToken()
      const res = await fetch(
        `/api/admin/events/${eventId}/poros-liability/groups/${group.id}/print-all`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      if (!res.ok) {
        const err = await res.json()
        alert(err.error || 'Failed to generate PDF packet')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `liability-forms-${group.groupName.replace(/[^a-z0-9]/gi, '-').toLowerCase()}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Failed to generate PDF packet')
    } finally {
      setPrintingGroups(prev => { const s = new Set(prev); s.delete(group.id); return s })
    }
  }

  async function handleRemindLeader(e: React.MouseEvent, group: Group) {
    e.stopPropagation()
    if (group.pendingParentCount === 0) return
    if (!confirm(
      `Email ${group.groupName}'s group leader listing the ${group.pendingParentCount} teen${group.pendingParentCount === 1 ? '' : 's'} still waiting on a parent?`
    )) {
      return
    }
    setRemindingGroups(prev => new Set(prev).add(group.id))
    try {
      const token = await getToken()
      const res = await fetch(
        `/api/admin/events/${eventId}/poros-liability/groups/${group.id}/remind-leader`,
        {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      )
      const data = await res.json().catch(() => ({}))
      if (res.ok) {
        alert(data.message || 'Reminder sent!')
      } else {
        alert(`Failed to send reminder: ${data.error || 'Unknown error'}`)
      }
    } catch {
      alert('Failed to send reminder')
    } finally {
      setRemindingGroups(prev => { const s = new Set(prev); s.delete(group.id); return s })
    }
  }

  async function handleDownloadBlank(formType: string) {
    setDownloadingBlank(formType)
    try {
      const token = await getToken()
      const res = await fetch(
        `/api/admin/events/${eventId}/poros-liability/blank-forms?formType=${formType}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      if (!res.ok) {
        const err = await res.json()
        alert(err.error || 'Failed to generate blank form')
        return
      }
      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `blank-form-${formType}.pdf`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      alert('Failed to generate blank form')
    } finally {
      setDownloadingBlank(null)
    }
  }

  function toggleGroup(groupId: string) {
    const newExpanded = new Set(expandedGroups)
    if (newExpanded.has(groupId)) {
      newExpanded.delete(groupId)
    } else {
      newExpanded.add(groupId)
    }
    setExpandedGroups(newExpanded)
  }

  // Only replace the whole tab with a spinner on first load — unmounting the
  // filters on every refetch would drop focus from the search box mid-typing.
  if (!hasLoaded) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#1E3A5F]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card className="p-4 bg-white border-[#D1D5DB]">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="text-sm text-gray-600 mb-1 block">Status</label>
            <Select
              value={filters.status}
              onValueChange={(value) => setFilters({ ...filters, status: value })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Forms</SelectItem>
                <SelectItem value="pending">Pending Review</SelectItem>
                <SelectItem value="pending_parent">Waiting on Parent</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="denied">Denied</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="md:col-span-2">
            <label className="text-sm text-gray-600 mb-1 block">Search</label>
            <Input
              placeholder="Search by group name, parish, or participant name..."
              value={filters.searchTerm}
              onChange={(e) => setFilters({ ...filters, searchTerm: e.target.value })}
            />
          </div>
        </div>
      </Card>

      {/* Blank Form Downloads */}
      <Card className="p-4 bg-white border-[#D1D5DB]">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
            <FileText className="w-4 h-4" />
            Print Blank Forms:
          </div>
          {BLANK_FORM_TYPES.map(({ value, label }) => (
            <Button
              key={value}
              size="sm"
              variant="outline"
              onClick={() => handleDownloadBlank(value)}
              disabled={downloadingBlank === value}
              className="text-xs"
            >
              {downloadingBlank === value ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5 mr-1.5" />
              )}
              {label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-gray-500 mt-2">
          Download a pre-filled event header form for participants who prefer to complete a paper copy in person.
        </p>
      </Card>

      {/* Staff & Vendors Section */}
      {staffStats !== null && (
        <div className="space-y-3">
          <SafeEnvReminderControl eventId={eventId} />
          <Card className="overflow-hidden bg-white border-[#D1D5DB]">
            <div
              className="p-4 bg-gray-50 cursor-pointer hover:bg-gray-100 transition"
              onClick={() => setStaffExpanded(!staffExpanded)}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  {staffExpanded ? (
                    <ChevronDown className="w-5 h-5 text-gray-600" />
                  ) : (
                    <ChevronRight className="w-5 h-5 text-gray-600" />
                  )}
                  <div>
                    <h3 className="font-semibold text-[#1E3A5F]">Staff, Volunteers &amp; Vendors</h3>
                    <p className="text-sm text-gray-600">
                      {staffStats?.submittedCount ?? 0} of {staffStats?.totalCount ?? 0} forms submitted
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-sm">
                    <span className="font-medium">{staffStats?.submittedCount ?? 0}</span>
                    <span className="text-gray-600"> / {staffStats?.totalCount ?? 0} forms</span>
                  </div>
                  <div className="flex gap-2">
                    {(staffStats?.approvedCount ?? 0) > 0 && (
                      <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        {staffStats!.approvedCount}
                      </span>
                    )}
                    {(staffStats?.pendingCount ?? 0) > 0 && (
                      <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {staffStats!.pendingCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {staffExpanded && (
              <div className="p-4 border-t">
                {staffMembers.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4">
                    No matching forms found
                  </p>
                ) : (
                  <div className="space-y-2">
                    {staffMembers.map((member) => (
                      <StaffMemberRow
                        key={member.id}
                        member={member}
                        eventId={eventId}
                        onUpdate={() => {
                          fetchStaff()
                          onUpdate()
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* One-time fix for Youth counts submitted before participantType was set
          on youth-u18 forms. Safe to click more than once — it only touches
          rows still missing the field, so once everything's fixed it's a no-op. */}
      <Card className="p-4 bg-amber-50 border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-amber-900">Youth counts look off for groups registered before this fix?</p>
          <p className="text-xs text-amber-700 mt-0.5">
            Forms submitted earlier were saved without a youth/chaperone tag, so their Youth badge can show 0. This one-time fix corrects existing forms — new submissions are already fixed.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={handleBackfillYouthType}
          disabled={backfillingYouthType}
          className="border-amber-400 text-amber-800 hover:bg-amber-100 whitespace-nowrap"
        >
          {backfillingYouthType ? (
            <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
          ) : (
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          )}
          {backfillingYouthType ? 'Fixing…' : 'Fix Youth Counts'}
        </Button>
      </Card>
      {backfillMessage && (
        <p className="text-sm text-gray-700 -mt-1">{backfillMessage}</p>
      )}

      {/* Groups List */}
      <div className="space-y-3">
        {loading && (
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            Loading…
          </div>
        )}
        {groups.length === 0 && !loading ? (
          <Card className="p-8 text-center text-gray-500 bg-white border-[#D1D5DB]">
            <FileText className="w-12 h-12 mx-auto mb-3 text-gray-400" />
            <p>No liability forms found</p>
          </Card>
        ) : (
          groups.map((group) => (
            <Card key={group.id} className="overflow-hidden bg-white border-[#D1D5DB]">
              {/* Group Header */}
              <div
                className="p-4 bg-gray-50 cursor-pointer hover:bg-gray-100 transition"
                onClick={() => toggleGroup(group.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    {expandedGroups.has(group.id) ? (
                      <ChevronDown className="w-5 h-5 text-gray-600" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-600" />
                    )}

                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-[#1E3A5F]">{group.groupName}</h3>
                        {group.isOverCapacity ? (
                          <span
                            className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-medium rounded-full flex items-center gap-1"
                            title={`${group.submittedCount} completed forms vs. ${group.totalSpots} spots reserved at signup`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            {group.submittedCount - group.totalSpots} over capacity
                          </span>
                        ) : group.isAtCapacity ? (
                          <span
                            className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs font-medium rounded-full flex items-center gap-1"
                            title={`${group.submittedCount} of ${group.totalSpots} spots filled — tell the group leader before more teens finish Step 2`}
                          >
                            <AlertTriangle className="w-3 h-3" />
                            At capacity
                          </span>
                        ) : group.willExceedCapacity ? (
                          <span
                            className="px-2 py-0.5 bg-yellow-50 text-yellow-700 text-xs font-medium rounded-full flex items-center gap-1"
                            title={`${group.submittedCount} completed + ${group.pendingParentCount} waiting on parent would exceed the ${group.totalSpots} spots reserved`}
                          >
                            <Clock className="w-3 h-3" />
                            May exceed capacity
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-gray-600">{group.parishName}</p>
                    </div>

                    {/* Youth & Chaperone Breakdown */}
                    <div className="hidden lg:flex items-center gap-3 text-xs">
                      <div className="px-2 py-1 bg-blue-50 border border-blue-200 rounded">
                        <span className="text-blue-700 font-medium">Youth:</span>
                        <span className="ml-1 font-bold text-blue-600">
                          {group.youthSubmittedCount}
                        </span>
                      </div>
                      <div className="px-2 py-1 bg-purple-50 border border-purple-200 rounded">
                        <span className="text-purple-700 font-medium">Chaperones:</span>
                        <span className="ml-1 font-bold text-purple-600">
                          {group.chaperoneSubmittedCount}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {/* Progress */}
                    <div className="text-sm">
                      <span className="font-medium">{group.submittedCount}</span>
                      <span className="text-gray-600"> / {group.totalSpots} forms</span>
                    </div>

                    {/* Status Badges */}
                    <div className="flex gap-2">
                      {group.approvedCount > 0 && (
                        <span className="px-2 py-1 bg-green-100 text-green-700 text-xs rounded-full flex items-center gap-1">
                          <CheckCircle className="w-3 h-3" />
                          {group.approvedCount}
                        </span>
                      )}
                      {group.pendingCount > 0 && (
                        <span className="px-2 py-1 bg-yellow-100 text-yellow-700 text-xs rounded-full flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {group.pendingCount}
                        </span>
                      )}
                      {group.deniedCount > 0 && (
                        <span className="px-2 py-1 bg-red-100 text-red-700 text-xs rounded-full flex items-center gap-1">
                          <XCircle className="w-3 h-3" />
                          {group.deniedCount}
                        </span>
                      )}
                      {group.pendingParentCount > 0 && (
                        <span className="px-2 py-1 bg-orange-100 text-orange-700 text-xs rounded-full flex items-center gap-1" title="Waiting on Parent">
                          <Clock className="w-3 h-3" />
                          {group.pendingParentCount}
                        </span>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="w-32 hidden md:block">
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500 transition-all"
                          style={{
                            width: `${group.totalSpots > 0 ? (group.submittedCount / group.totalSpots) * 100 : 0}%`
                          }}
                        />
                      </div>
                      <div className="text-xs text-gray-500 text-center mt-1">
                        {group.totalSpots > 0 ? Math.round((group.submittedCount / group.totalSpots) * 100) : 0}%
                      </div>
                    </div>

                    {/* Remind Group Leader */}
                    {group.pendingParentCount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => handleRemindLeader(e, group)}
                        disabled={remindingGroups.has(group.id)}
                        title={`Email the group leader listing the ${group.pendingParentCount} teen(s) waiting on a parent`}
                        className="hidden sm:flex items-center gap-1.5 text-xs border-orange-300 text-orange-700 hover:bg-orange-50"
                      >
                        {remindingGroups.has(group.id) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        {remindingGroups.has(group.id) ? 'Sending…' : `Remind Leader (${group.pendingParentCount})`}
                      </Button>
                    )}

                    {/* Print All Forms */}
                    {group.submittedCount > 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={(e) => handlePrintAll(e, group)}
                        disabled={printingGroups.has(group.id)}
                        title="Download all forms as a single PDF"
                        className="hidden sm:flex items-center gap-1.5 text-xs"
                      >
                        {printingGroups.has(group.id) ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Printer className="w-3.5 h-3.5" />
                        )}
                        {printingGroups.has(group.id) ? 'Building…' : 'Print All'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              {/* Expanded - Participants List */}
              {expandedGroups.has(group.id) && (
                <div className="p-4 border-t">
                  {/* Mobile Youth/Chaperone Breakdown */}
                  <div className="lg:hidden flex flex-wrap gap-2 mb-4 pb-4 border-b">
                    <div className="px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg flex-1 min-w-[100px]">
                      <div className="text-xs text-blue-700 font-medium">Youth Forms</div>
                      <div className="text-lg font-bold text-blue-600">
                        {group.youthSubmittedCount}
                      </div>
                    </div>
                    <div className="px-3 py-2 bg-purple-50 border border-purple-200 rounded-lg flex-1 min-w-[100px]">
                      <div className="text-xs text-purple-700 font-medium">Chaperone Forms</div>
                      <div className="text-lg font-bold text-purple-600">
                        {group.chaperoneSubmittedCount}
                      </div>
                    </div>
                  </div>

                  {/* Safe Environment Gender Ratio — chaperones present relative to
                      youth of the same gender, based on actual submitted forms,
                      checked against this event's ratio (informational only) */}
                  <div className="flex flex-wrap gap-2 mb-4 pb-4 border-b">
                    {([
                      { label: 'Male', youth: group.maleYouthCount, chaperones: group.maleChaperoneCount },
                      { label: 'Female', youth: group.femaleYouthCount, chaperones: group.femaleChaperoneCount },
                    ] as const).map(({ label, youth, chaperones }) => {
                      const noSameGenderChaperone = youth > 0 && chaperones === 0
                      const ratio = group.chaperoneRatio
                      const chaperonesNeeded = Math.ceil(youth / ratio)
                      const overRatio = !noSameGenderChaperone && chaperones < chaperonesNeeded
                      return (
                        <div
                          key={label}
                          className={`px-3 py-2 rounded-lg flex-1 min-w-[160px] border ${
                            noSameGenderChaperone
                              ? 'bg-red-50 border-red-300'
                              : overRatio
                                ? 'bg-amber-50 border-amber-300'
                                : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          <div className="text-xs text-gray-700 font-medium">
                            {label} Chaperones / Youth
                          </div>
                          <div className="text-lg font-bold text-gray-800">
                            {chaperones} / {youth}
                            {chaperones > 0 && youth > 0 && (
                              <span className="text-xs font-normal text-gray-500 ml-1">
                                (1:{(youth / chaperones).toFixed(1)})
                              </span>
                            )}
                          </div>
                          {noSameGenderChaperone && (
                            <div className="text-xs text-red-600 font-medium mt-1">
                              No {label.toLowerCase()} chaperone on file
                            </div>
                          )}
                          {overRatio && (
                            <div className="text-xs text-amber-700 font-medium mt-1">
                              Over {ratio}:1 — needs {chaperonesNeeded - chaperones} more {label.toLowerCase()}{' '}
                              chaperone{chaperonesNeeded - chaperones === 1 ? '' : 's'}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {group.participants.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">
                      No forms submitted yet
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {group.participants.map((participant, index) => (
                        <ParticipantRow
                          key={participant.formId || participant.id}
                          participant={participant}
                          possibleDuplicate={isPossibleDuplicate(group.participants, index)}
                          eventId={eventId}
                          onUpdate={() => {
                            fetchGroups()
                            onUpdate()
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  )
}

// Staff Member Row Component
function StaffMemberRow({
  member,
  eventId,
  onUpdate,
}: {
  member: StaffMember
  eventId: string
  onUpdate: () => void
}) {
  const { getToken } = useAuth()
  const [showDetails, setShowDetails] = useState(false)
  const [processing, setProcessing] = useState(false)

  async function handleApprove() {
    if (!member.formId) return
    if (!confirm(`Approve liability form for ${member.firstName} ${member.lastName}?`)) return

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${member.formId}/approve`,
        { method: 'POST', headers: token ? { Authorization: `Bearer ${token}` } : {} }
      )
      if (response.ok) {
        onUpdate()
      } else {
        const err = await response.json()
        alert(`Failed to approve: ${err.error}`)
      }
    } catch {
      alert('Failed to approve form')
    } finally {
      setProcessing(false)
    }
  }

  async function handleDeny() {
    if (!member.formId) return
    const reason = prompt(`Enter reason for denying ${member.firstName} ${member.lastName}'s form:`)
    if (!reason) return

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${member.formId}/deny`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ reason }),
        }
      )
      if (response.ok) {
        onUpdate()
      } else {
        const err = await response.json()
        alert(`Failed to deny: ${err.error}`)
      }
    } catch {
      alert('Failed to deny form')
    } finally {
      setProcessing(false)
    }
  }

  async function handleCertificateDecision(cert: ParticipantCertificate, action: 'verify' | 'reject') {
    const name = `${member.firstName} ${member.lastName}`
    let body: Record<string, string | null>
    if (action === 'reject') {
      const reason = prompt(`Enter reason for rejecting ${name}'s certificate:`)
      if (!reason) return
      body = { reason }
    } else {
      if (cert.expirationDate) {
        if (!confirm(`Mark ${name}'s Safe Environment certificate as verified?`)) return
        body = { notes: null }
      } else {
        const expirationDate = prompt(
          `Verify ${name}'s certificate.\nExpiration date (YYYY-MM-DD), or leave blank if it has none:`,
          ''
        )
        if (expirationDate === null) return
        body = { notes: null, expirationDate: expirationDate.trim() || null }
      }
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/certificates/${cert.id}/${action}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(body),
        }
      )
      if (response.ok) {
        onUpdate()
      } else {
        const error = await response.json().catch(() => ({}))
        alert(`Failed to ${action} certificate: ${error.error || 'Unknown error'}`)
      }
    } catch {
      alert(`Failed to ${action} certificate`)
    } finally {
      setProcessing(false)
    }
  }

  const certificates = member.certificates || []
  const latestCert = certificates[0]
  const hasMedicalInfo = hasAnyMedicalInfo(member)
  const statusLabel =
    member.formStatus === 'not_submitted' ? 'Not Submitted' :
    member.formStatus === 'pending' ? 'Pending Review' :
    member.formStatus === 'approved' ? 'Approved' :
    member.formStatus === 'denied' ? 'Denied' : member.formStatus

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="p-3 flex items-center justify-between bg-white hover:bg-gray-50">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            {member.formStatus === 'approved' ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : member.formStatus === 'pending' ? (
              <Clock className="w-5 h-5 text-yellow-600" />
            ) : member.formStatus === 'denied' ? (
              <XCircle className="w-5 h-5 text-red-600" />
            ) : (
              <Clock className="w-5 h-5 text-gray-400" />
            )}

            <div className="flex-1">
              <div className="font-medium text-[#1E3A5F]">
                {member.firstName} {member.lastName}
                {member.isVendorStaff && (
                  <span className="ml-2 text-xs px-1.5 py-0.5 bg-purple-100 text-purple-700 rounded">
                    Vendor
                  </span>
                )}
              </div>
              <div className="text-sm text-gray-600">
                {member.role} · {statusLabel}
              </div>
            </div>

            {hasMedicalInfo && (
              <div className="px-3 py-1 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Medical Info
              </div>
            )}

            <div
              className={`px-2 py-1 border rounded text-xs flex items-center gap-1 ${
                latestCert ? CERT_STATUS_STYLES[latestCert.status].className : 'bg-gray-50 border-gray-200 text-gray-600'
              }`}
              title="Safe Environment certificate status"
            >
              <Shield className="w-3 h-3" />
              {latestCert ? CERT_STATUS_STYLES[latestCert.status].label : 'No Cert'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowDetails(!showDetails)} title="View Details">
            <Eye className="w-4 h-4" />
          </Button>

          {member.formId && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => window.open(`/api/liability/forms/${member.formId}/pdf`, '_blank')}
              title="Download PDF"
            >
              <Download className="w-4 h-4" />
            </Button>
          )}

          {member.formId && member.formStatus === 'pending' && (
            <>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleApprove}
                disabled={processing}
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-300 text-red-600 hover:bg-red-50"
                onClick={handleDeny}
                disabled={processing}
              >
                <XCircle className="w-4 h-4 mr-1" />
                Deny
              </Button>
            </>
          )}

          {!member.formCompleted && (
            <span className="text-xs text-gray-400 px-2">No form yet</span>
          )}
        </div>
      </div>

      {showDetails && (
        <div className="p-4 bg-gray-50 border-t">
          <div className="mb-4">
            <h4 className="font-semibold text-[#1E3A5F] mb-2 flex items-center gap-2 text-sm">
              <Shield className="w-4 h-4" />
              Safe Environment Certificate
            </h4>
            {certificates.length === 0 ? (
              <p className="text-sm text-gray-500">No certificate submitted yet.</p>
            ) : (
              <div className="space-y-2">
                {certificates.map((cert) => (
                  <div
                    key={cert.id}
                    className="flex flex-wrap items-center justify-between gap-2 p-2 bg-white border rounded"
                  >
                    <div className="text-sm">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 border rounded text-xs font-medium ${CERT_STATUS_STYLES[cert.status].className}`}>
                          {cert.status.toUpperCase()}
                        </span>
                        <span className="font-medium">{cert.programName || cert.originalFilename || 'Certificate'}</span>
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Uploaded {new Date(cert.uploadedAt).toLocaleDateString()}
                        {cert.completionDate && <> | Completed {new Date(cert.completionDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}</>}
                        {cert.expirationDate && <> | Expires {new Date(cert.expirationDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}</>}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {cert.fileUrl && (
                        <Button
                          size="sm"
                          className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
                          onClick={() => window.open(cert.fileUrl!, '_blank')}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          View
                        </Button>
                      )}
                      {cert.status !== 'verified' && cert.status !== 'expired' && (
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700 text-white"
                          onClick={() => handleCertificateDecision(cert, 'verify')}
                          disabled={processing}
                        >
                          <CheckCircle className="w-4 h-4 mr-1" />
                          Verify
                        </Button>
                      )}
                      {cert.status !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-300 text-red-600 hover:bg-red-50"
                          onClick={() => handleCertificateDecision(cert, 'reject')}
                          disabled={processing}
                        >
                          <XCircle className="w-4 h-4 mr-1" />
                          Reject
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {hasMedicalInfo && (
              <div className="col-span-full">
                <h4 className="font-semibold text-red-700 mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Medical Information
                </h4>
                <Card className="p-3 bg-red-50 border-red-200">
                  {hasRealMedicalText(member.allergies) && (
                    <div className="mb-2">
                      <span className="font-medium">Allergies:</span>
                      <p className="text-red-700">{member.allergies}</p>
                    </div>
                  )}
                  {hasRealMedicalText(member.medications) && (
                    <div className="mb-2">
                      <span className="font-medium">Medications:</span>
                      <p className="text-red-700">{member.medications}</p>
                    </div>
                  )}
                  {hasRealMedicalText(member.medicalConditions) && (
                    <div>
                      <span className="font-medium">Conditions:</span>
                      <p className="text-red-700">{member.medicalConditions}</p>
                    </div>
                  )}
                </Card>
              </div>
            )}

            <div>
              <span className="text-gray-600">Email:</span>
              <p className="font-medium">{member.email}</p>
            </div>
            <div>
              <span className="text-gray-600">Phone:</span>
              <p className="font-medium">{member.phone}</p>
            </div>
            {member.tShirtSize && (
              <div>
                <span className="text-gray-600">Shirt Size:</span>
                <p className="font-medium">{member.tShirtSize}</p>
              </div>
            )}
            {member.emergencyContact1Name && (
              <div>
                <span className="text-gray-600">Emergency Contact:</span>
                <p className="font-medium">{member.emergencyContact1Name}</p>
                <p className="text-xs text-gray-500">{member.emergencyContact1Phone}</p>
              </div>
            )}
            {member.completedAt && (
              <div>
                <span className="text-gray-600">Submitted:</span>
                <p className="font-medium">{new Date(member.completedAt).toLocaleDateString()}</p>
              </div>
            )}

            {member.formStatus === 'approved' && member.approvedAt && (
              <div className="col-span-full pt-3 border-t">
                <span className="text-green-600 font-medium">Approved</span>
                {member.approvedByName && (
                  <p className="text-xs text-gray-500 mt-1">
                    by {member.approvedByName} on {new Date(member.approvedAt).toLocaleString()}
                  </p>
                )}
              </div>
            )}
            {member.formStatus === 'denied' && member.deniedReason && (
              <div className="col-span-full pt-3 border-t">
                <div className="p-2 bg-red-50 border border-red-200 rounded text-xs">
                  <span className="font-medium">Denied — Reason:</span> {member.deniedReason}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

// A pending-parent row is a likely duplicate when the same name also appears
// elsewhere in the group — either already completed (any form type, e.g. a
// teen who restarted on the 18+ form) or as an earlier pending row. The most
// recent pending row for a name is left unflagged so one entry stays "real".
function isPossibleDuplicate(participants: Participant[], index: number): boolean {
  const participant = participants[index]
  if (participant.formStatus !== 'pending_parent') return false
  const key = `${participant.firstName} ${participant.lastName}`.trim().toLowerCase()
  const sameName = participants.filter(
    (p) => `${p.firstName} ${p.lastName}`.trim().toLowerCase() === key
  )
  if (sameName.length < 2) return false
  if (sameName.some((p) => p.formStatus !== 'pending_parent')) return true
  // All pending: flag every one except the last in list order.
  return sameName[sameName.length - 1] !== participant
}

// Participant Row Component
function ParticipantRow({
  participant,
  possibleDuplicate = false,
  eventId,
  onUpdate
}: {
  participant: Participant
  possibleDuplicate?: boolean
  eventId: string
  onUpdate: () => void
}) {
  const { getToken } = useAuth()
  const [showDetails, setShowDetails] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [editingEmail, setEditingEmail] = useState(false)
  const [draftParentEmail, setDraftParentEmail] = useState(participant.parentEmail || '')
  const [showCertUpload, setShowCertUpload] = useState(false)
  const [certFile, setCertFile] = useState<File | null>(null)
  const [certProgram, setCertProgram] = useState('')
  const [certCompletionDate, setCertCompletionDate] = useState('')
  const [certExpirationDate, setCertExpirationDate] = useState('')
  const [certMarkVerified, setCertMarkVerified] = useState(true)

  async function handleUploadCertificate() {
    if (!participant.formId || !certFile) return

    setProcessing(true)
    try {
      const token = await getToken()
      const body = new FormData()
      body.append('file', certFile)
      if (certProgram.trim()) body.append('programName', certProgram.trim())
      if (certCompletionDate) body.append('completionDate', certCompletionDate)
      if (certExpirationDate) body.append('expirationDate', certExpirationDate)
      body.append('markVerified', certMarkVerified ? 'true' : 'false')

      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}/certificate`,
        {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body,
        }
      )

      const data = await response.json().catch(() => ({}))
      if (response.ok) {
        alert(`Safe Environment certificate uploaded for ${participant.firstName} ${participant.lastName}.`)
        setShowCertUpload(false)
        setCertFile(null)
        setCertProgram('')
        setCertCompletionDate('')
        setCertExpirationDate('')
        setCertMarkVerified(true)
        onUpdate()
      } else {
        alert(`Failed to upload: ${data.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Certificate upload error:', error)
      alert('Failed to upload certificate')
    } finally {
      setProcessing(false)
    }
  }

  async function handleResendToParent(overrideParentEmail?: string) {
    if (!participant.formId) return
    if (!overrideParentEmail && !confirm(`Resend liability form email to ${participant.firstName} ${participant.lastName}'s parent?`)) {
      return
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}/resend`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(overrideParentEmail ? { parentEmail: overrideParentEmail } : {}),
        }
      )

      const data = await response.json().catch(() => ({}))
      if (response.ok) {
        alert(data.message || 'Email sent successfully!')
        setEditingEmail(false)
        onUpdate()
      } else {
        alert(`Failed to send email: ${data.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Resend error:', error)
      alert('Failed to send email')
    } finally {
      setProcessing(false)
    }
  }

  async function handleDeleteForm() {
    if (!participant.formId) return
    if (!confirm(`Delete the in-progress liability form for ${participant.firstName} ${participant.lastName}? This will let them start over from scratch.`)) {
      return
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}`,
        {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      )

      const data = await response.json().catch(() => ({}))
      if (response.ok) {
        alert(data.message || 'Form deleted successfully!')
        onUpdate()
      } else {
        alert(`Failed to delete: ${data.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Delete error:', error)
      alert('Failed to delete form')
    } finally {
      setProcessing(false)
    }
  }

  async function handleRemoveParticipant() {
    if (!participant.formId) return
    if (!confirm(`Remove ${participant.firstName} ${participant.lastName} from this group? This permanently deletes their signed liability form${isYouth ? '' : ' and any safe environment certificate'} and frees their spot. This cannot be undone.`)) {
      return
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}?removeParticipant=true`,
        {
          method: 'DELETE',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      )

      const data = await response.json().catch(() => ({}))
      if (response.ok) {
        alert(data.message || 'Participant removed.')
        onUpdate()
      } else {
        alert(`Failed to remove: ${data.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error('Remove participant error:', error)
      alert('Failed to remove participant')
    } finally {
      setProcessing(false)
    }
  }

  async function handleApprove() {
    if (!confirm(`Approve liability form for ${participant.firstName} ${participant.lastName}?`)) {
      return
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}/approve`,
        {
          method: 'POST',
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        }
      )

      if (response.ok) {
        alert('Form approved successfully!')
        onUpdate()
      } else {
        const error = await response.json()
        alert(`Failed to approve: ${error.error}`)
      }
    } catch (error) {
      console.error('Approval error:', error)
      alert('Failed to approve form')
    } finally {
      setProcessing(false)
    }
  }

  async function handleDeny() {
    const reason = prompt(`Enter reason for denying ${participant.firstName} ${participant.lastName}'s form:`)
    if (!reason) return

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/forms/${participant.formId}/deny`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ reason })
        }
      )

      if (response.ok) {
        alert('Form denied. Participant will be notified.')
        onUpdate()
      } else {
        const error = await response.json()
        alert(`Failed to deny: ${error.error}`)
      }
    } catch (error) {
      console.error('Deny error:', error)
      alert('Failed to deny form')
    } finally {
      setProcessing(false)
    }
  }

  async function handleCertificateDecision(cert: ParticipantCertificate, action: 'verify' | 'reject') {
    let body: Record<string, string | null>
    if (action === 'reject') {
      const reason = prompt(`Enter reason for rejecting ${participant.firstName} ${participant.lastName}'s certificate:`)
      if (!reason) return
      body = { reason }
    } else {
      if (!confirm(`Mark ${participant.firstName} ${participant.lastName}'s Safe Environment certificate as verified?`)) return
      body = { notes: null }
    }

    setProcessing(true)
    try {
      const token = await getToken()
      const response = await fetch(
        `/api/admin/events/${eventId}/poros-liability/certificates/${cert.id}/${action}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(body),
        }
      )

      if (response.ok) {
        onUpdate()
      } else {
        const error = await response.json().catch(() => ({}))
        alert(`Failed to ${action} certificate: ${error.error || 'Unknown error'}`)
      }
    } catch (error) {
      console.error(`Certificate ${action} error:`, error)
      alert(`Failed to ${action} certificate`)
    } finally {
      setProcessing(false)
    }
  }

  const hasMedicalInfo = hasAnyMedicalInfo(participant)

  // Youth (under 18) forms don't require admin approval
  const isYouth = !liabilityFormNeedsApproval(participant.participantType, participant.age)

  const certificates = participant.certificates || []
  const latestCert = certificates[0]
  const formSubmitted = participant.formStatus !== 'pending_parent' && !!participant.completedAt
  const showCertInfo = !isYouth && participant.formStatus !== 'pending_parent'

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="p-3 flex items-center justify-between bg-white hover:bg-gray-50">
        <div className="flex-1">
          <div className="flex items-center gap-3">
            {/* Status Icon */}
            {participant.formStatus === 'pending_parent' ? (
              <span title="Waiting on Parent">
                <Clock className="w-5 h-5 text-orange-500" />
              </span>
            ) : isYouth ? (
              <span title="Youth - No approval required">
                <CheckCircle className="w-5 h-5 text-green-600" />
              </span>
            ) : participant.formStatus === 'approved' ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : participant.formStatus === 'pending' ? (
              <Clock className="w-5 h-5 text-yellow-600" />
            ) : participant.formStatus === 'denied' ? (
              <XCircle className="w-5 h-5 text-red-600" />
            ) : null}

            {/* Name & Info */}
            <div className="flex-1">
              <div className="font-medium text-[#1E3A5F]">
                {participant.firstName} {participant.lastName}
              </div>
              <div className="text-sm text-gray-600">
                Age: {participant.age || 'N/A'} |{' '}
                {participant.gender || 'N/A'} |{' '}
                {participant.clergyRoleLabel || participant.participantType?.replace('_', ' ')}
                {participant.formStatus === 'pending_parent' && (
                  <span className="ml-2 text-orange-600 font-medium">Waiting on Parent</span>
                )}
                {possibleDuplicate && (
                  <span
                    className="ml-2 px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full font-medium"
                    title="Another form with this name exists in this group — this pending entry is likely a leftover from a restarted registration"
                  >
                    Possible Duplicate
                  </span>
                )}
              </div>
              {participant.formStatus === 'pending_parent' && participant.parentEmail && (
                <div className="text-xs text-gray-500 mt-0.5">
                  Parent: {participant.parentEmail}
                </div>
              )}
            </div>

            {/* Medical Alerts */}
            {hasMedicalInfo && (
              <div className="px-3 py-1 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3" />
                Medical Info
              </div>
            )}

            {/* Safe Environment certificate status (adults only) */}
            {showCertInfo && (
              latestCert ? (
                <div
                  className={`px-2 py-1 border rounded text-xs flex items-center gap-1 ${CERT_STATUS_STYLES[latestCert.status].className}`}
                  title="Safe Environment certificate status"
                >
                  <Shield className="w-3 h-3" />
                  {CERT_STATUS_STYLES[latestCert.status].label}
                </div>
              ) : (
                <div
                  className="px-2 py-1 border rounded text-xs flex items-center gap-1 bg-gray-50 border-gray-200 text-gray-500"
                  title="No Safe Environment certificate has been submitted"
                >
                  <Shield className="w-3 h-3" />
                  No Cert
                </div>
              )
            )}

            {/* Shirt Size */}
            {participant.tShirtSize && (
              <div className="text-xs text-gray-500">
                Shirt: {participant.tShirtSize}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowDetails(!showDetails)}
            title="View submitted form & certificate"
          >
            <Eye className="w-4 h-4" />
          </Button>

          {participant.formId && participant.formStatus !== 'pending_parent' && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => window.open(`/api/liability/forms/${participant.formId}/pdf`, '_blank')}
              title="Download PDF"
            >
              <Download className="w-4 h-4" />
            </Button>
          )}

          {/* Only show approve/deny for adults (chaperones, priests) - youth forms don't require approval */}
          {!isYouth && participant.formStatus === 'pending' && (
            <>
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleApprove}
                disabled={processing}
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-300 text-red-600 hover:bg-red-50"
                onClick={handleDeny}
                disabled={processing}
              >
                <XCircle className="w-4 h-4 mr-1" />
                Deny
              </Button>
            </>
          )}

          {participant.formStatus === 'pending_parent' && (
            editingEmail ? (
              <div className="flex items-center gap-1">
                <Input
                  type="email"
                  value={draftParentEmail}
                  onChange={(e) => setDraftParentEmail(e.target.value)}
                  placeholder="parent@example.com"
                  className="h-8 w-48 text-xs"
                  autoFocus
                />
                <Button
                  size="sm"
                  onClick={() => handleResendToParent(draftParentEmail.trim())}
                  disabled={processing || !draftParentEmail.trim()}
                  title="Send"
                >
                  <Mail className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingEmail(false)
                    setDraftParentEmail(participant.parentEmail || '')
                  }}
                  disabled={processing}
                  title="Cancel"
                >
                  ✕
                </Button>
              </div>
            ) : (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditingEmail(true)}
                  disabled={processing}
                  title={participant.parentEmail ? 'Edit Parent Email & Resend' : 'Send to Parent'}
                >
                  <RefreshCw className="w-4 h-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  onClick={handleDeleteForm}
                  disabled={processing}
                  title="Delete Form (Allow Restart)"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              </>
            )
          )}

          {isYouth && participant.formStatus !== 'pending_parent' && (
            <span className="text-xs text-gray-500 px-2">No approval needed</span>
          )}

          {/* Admin upload of a Safe Environment certificate on the adult's behalf */}
          {!isYouth && participant.formId && participant.formStatus !== 'pending_parent' && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowCertUpload(!showCertUpload)}
              disabled={processing}
              title="Upload a Safe Environment certificate on their behalf"
              className="text-xs border-purple-300 text-purple-700 hover:bg-purple-50"
            >
              <Shield className="w-4 h-4 mr-1" />
              Upload Cert
            </Button>
          )}

          {participant.formId && participant.formStatus !== 'pending_parent' && (
            <Button
              size="sm"
              variant="ghost"
              className="text-red-600 hover:text-red-700 hover:bg-red-50"
              onClick={handleRemoveParticipant}
              disabled={processing}
              title="Remove from group (deletes the signed form)"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          )}
        </div>
      </div>

      {/* Safe Environment Certificate Upload Panel */}
      {showCertUpload && (
        <div className="p-4 bg-purple-50 border-t border-purple-200">
          <h4 className="font-semibold text-purple-900 mb-1 flex items-center gap-2">
            <Shield className="w-4 h-4" />
            Upload Safe Environment Certificate for {participant.firstName} {participant.lastName}
          </h4>
          <p className="text-xs text-purple-700 mb-3">
            Use this when a certificate was sent to you directly (e.g. by email). PDF, PNG, JPG, or WEBP up to 10MB.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            <div className="md:col-span-2">
              <label className="text-gray-700 mb-1 block">Certificate file *</label>
              <Input
                type="file"
                accept="application/pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => setCertFile(e.target.files?.[0] || null)}
              />
            </div>
            <div className="md:col-span-2">
              <label className="text-gray-700 mb-1 block">Program name (optional)</label>
              <Input
                placeholder="e.g. VIRTUS Protecting God's Children"
                value={certProgram}
                onChange={(e) => setCertProgram(e.target.value)}
              />
            </div>
            <div>
              <label className="text-gray-700 mb-1 block">Completion date (optional)</label>
              <Input
                type="date"
                value={certCompletionDate}
                onChange={(e) => setCertCompletionDate(e.target.value)}
              />
            </div>
            <div>
              <label className="text-gray-700 mb-1 block">Expiration date (optional)</label>
              <Input
                type="date"
                value={certExpirationDate}
                onChange={(e) => setCertExpirationDate(e.target.value)}
              />
            </div>
            <label className="md:col-span-2 flex items-center gap-2 text-gray-700">
              <input
                type="checkbox"
                checked={certMarkVerified}
                onChange={(e) => setCertMarkVerified(e.target.checked)}
              />
              Mark as verified (I&apos;ve reviewed this certificate)
            </label>
          </div>
          <div className="flex gap-2 mt-3">
            <Button
              size="sm"
              className="bg-purple-600 hover:bg-purple-700 text-white"
              onClick={handleUploadCertificate}
              disabled={processing || !certFile}
            >
              {processing ? (
                <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              ) : (
                <Shield className="w-4 h-4 mr-1" />
              )}
              {processing ? 'Uploading…' : 'Upload Certificate'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setShowCertUpload(false)}
              disabled={processing}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Details Panel */}
      {showDetails && (
        <div className="p-4 bg-gray-50 border-t">
          {/* Submitted Liability Form */}
          <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="font-medium text-blue-900 flex items-center gap-2">
                <FileText className="w-4 h-4" />
                Liability Form
              </h4>
              <p className="text-sm text-blue-700">
                {formSubmitted
                  ? `Submitted ${new Date(participant.completedAt!).toLocaleString()}${participant.completedByEmail ? ` by ${participant.completedByEmail}` : ''}`
                  : participant.formStatus === 'pending_parent'
                  ? 'Not submitted yet — waiting on parent to complete it'
                  : 'Not submitted yet'}
              </p>
            </div>
            {participant.formId && formSubmitted && (
              <Button
                size="sm"
                className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
                onClick={() => window.open(`/api/liability/forms/${participant.formId}/pdf?inline=1`, '_blank')}
              >
                <Eye className="w-4 h-4 mr-2" />
                View Submitted Form
              </Button>
            )}
          </div>

          {/* Safe Environment Certificate (adults only) */}
          {showCertInfo && (
            <div className="mb-4 p-3 bg-purple-50 border border-purple-200 rounded-lg">
              <h4 className="font-medium text-purple-900 flex items-center gap-2 mb-2">
                <Shield className="w-4 h-4" />
                Safe Environment Certificate
              </h4>
              {certificates.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm text-purple-700">No certificate has been submitted yet.</p>
                  {participant.formId && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="text-xs border-purple-300 text-purple-700 hover:bg-purple-100"
                      onClick={() => setShowCertUpload(true)}
                      disabled={processing}
                    >
                      <Shield className="w-4 h-4 mr-1" />
                      Upload on their behalf
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {certificates.map((cert) => (
                    <div
                      key={cert.id}
                      className="flex flex-wrap items-center justify-between gap-2 p-2 bg-white border border-purple-100 rounded"
                    >
                      <div className="text-sm">
                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 border rounded text-xs font-medium ${CERT_STATUS_STYLES[cert.status].className}`}>
                            {cert.status.toUpperCase()}
                          </span>
                          <span className="font-medium">{cert.programName || cert.originalFilename || 'Certificate'}</span>
                        </div>
                        <p className="text-xs text-gray-500 mt-1">
                          Uploaded {new Date(cert.uploadedAt).toLocaleDateString()}
                          {cert.completionDate && <> | Completed {new Date(cert.completionDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}</>}
                          {cert.expirationDate && <> | Expires {new Date(cert.expirationDate).toLocaleDateString(undefined, { timeZone: 'UTC' })}</>}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {cert.fileUrl && (
                          <Button
                            size="sm"
                            className="bg-[#1E3A5F] hover:bg-[#1E3A5F]/90 text-white"
                            onClick={() => window.open(cert.fileUrl!, '_blank')}
                          >
                            <Eye className="w-4 h-4 mr-1" />
                            View Certificate
                          </Button>
                        )}
                        {cert.status === 'pending' && (
                          <>
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white"
                              onClick={() => handleCertificateDecision(cert, 'verify')}
                              disabled={processing}
                            >
                              <CheckCircle className="w-4 h-4 mr-1" />
                              Verify
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="border-red-300 text-red-600 hover:bg-red-50"
                              onClick={() => handleCertificateDecision(cert, 'reject')}
                              disabled={processing}
                            >
                              <XCircle className="w-4 h-4 mr-1" />
                              Reject
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            {/* Medical Information */}
            {hasMedicalInfo && (
              <div className="col-span-full">
                <h4 className="font-semibold text-red-700 mb-2 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  Medical Information
                </h4>
                <Card className="p-3 bg-red-50 border-red-200">
                  {hasRealMedicalText(participant.allergies) && (
                    <div className="mb-2">
                      <span className="font-medium">Allergies:</span>
                      <p className="text-red-700">{participant.allergies}</p>
                    </div>
                  )}
                  {hasRealMedicalText(participant.medications) && (
                    <div className="mb-2">
                      <span className="font-medium">Medications:</span>
                      <p className="text-red-700">{participant.medications}</p>
                    </div>
                  )}
                  {hasRealMedicalText(participant.medicalConditions) && (
                    <div>
                      <span className="font-medium">Conditions:</span>
                      <p className="text-red-700">{participant.medicalConditions}</p>
                    </div>
                  )}
                </Card>
              </div>
            )}

            {/* Dietary Restrictions */}
            {participant.dietaryRestrictions && (
              <div>
                <span className="text-gray-600">Dietary Restrictions:</span>
                <p className="font-medium">{participant.dietaryRestrictions}</p>
              </div>
            )}

            {/* Other Details */}
            <div>
              <span className="text-gray-600">Shirt Size:</span>
              <p className="font-medium">{participant.tShirtSize || 'Not provided'}</p>
            </div>
            <div>
              <span className="text-gray-600">Emergency Contact:</span>
              <p className="font-medium">
                {participant.emergencyContact1Name || 'Not provided'}
                {participant.emergencyContact1Relation && (
                  <span className="text-gray-500 font-normal"> ({participant.emergencyContact1Relation})</span>
                )}
              </p>
              <p className="text-xs text-gray-500">{participant.emergencyContact1Phone}</p>
            </div>
            {participant.emergencyContact2Name && (
              <div>
                <span className="text-gray-600">Second Emergency Contact:</span>
                <p className="font-medium">
                  {participant.emergencyContact2Name}
                  {participant.emergencyContact2Relation && (
                    <span className="text-gray-500 font-normal"> ({participant.emergencyContact2Relation})</span>
                  )}
                </p>
                <p className="text-xs text-gray-500">{participant.emergencyContact2Phone}</p>
              </div>
            )}
            {(participant.participantEmail || participant.participantPhone) && (
              <div>
                <span className="text-gray-600">Contact:</span>
                {participant.participantEmail && <p className="font-medium">{participant.participantEmail}</p>}
                {participant.participantPhone && <p className="text-xs text-gray-500">{participant.participantPhone}</p>}
              </div>
            )}
            {participant.dateOfBirth && (
              <div>
                <span className="text-gray-600">Date of Birth:</span>
                <p className="font-medium">
                  {new Date(participant.dateOfBirth).toLocaleDateString(undefined, { timeZone: 'UTC' })}
                </p>
              </div>
            )}
            {participant.insuranceProvider && (
              <div>
                <span className="text-gray-600">Insurance:</span>
                <p className="font-medium">{participant.insuranceProvider}</p>
                <p className="text-xs text-gray-500">
                  {participant.insurancePolicyNumber && <>Policy #{participant.insurancePolicyNumber}</>}
                  {participant.insuranceGroupNumber && <> | Group #{participant.insuranceGroupNumber}</>}
                </p>
              </div>
            )}
            {participant.adaAccommodations && (
              <div>
                <span className="text-gray-600">ADA Accommodations:</span>
                <p className="font-medium">{participant.adaAccommodations}</p>
              </div>
            )}
            {(participant.dioceseOfIncardination || participant.currentAssignment) && (
              <div>
                <span className="text-gray-600">Diocese / Assignment:</span>
                {participant.dioceseOfIncardination && <p className="font-medium">{participant.dioceseOfIncardination}</p>}
                {participant.currentAssignment && <p className="text-xs text-gray-500">{participant.currentAssignment}</p>}
              </div>
            )}
            <div>
              <span className="text-gray-600">Submitted:</span>
              <p className="font-medium">
                {participant.completedAt
                  ? new Date(participant.completedAt).toLocaleDateString()
                  : 'Not submitted'}
              </p>
            </div>

            {/* Approval Status */}
            {participant.formStatus !== 'pending' && participant.formStatus !== 'pending_parent' && (
              <div className="col-span-full pt-3 border-t">
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">Status:</span>
                  <span className={`font-medium ${
                    participant.formStatus === 'approved' ? 'text-green-600' :
                    participant.formStatus === 'denied' ? 'text-red-600' :
                    'text-gray-600'
                  }`}>
                    {participant.formStatus?.toUpperCase()}
                  </span>
                </div>
                {participant.approvedAt && (
                  <p className="text-xs text-gray-500 mt-1">
                    by {participant.approvedByName} on {new Date(participant.approvedAt).toLocaleString()}
                  </p>
                )}
                {participant.deniedReason && (
                  <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-xs">
                    <span className="font-medium">Reason:</span> {participant.deniedReason}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Review decision, right where the form and certificate were checked */}
          {!isYouth && participant.formStatus === 'pending' && (
            <div className="mt-4 pt-3 border-t flex flex-wrap items-center justify-end gap-2">
              {!latestCert && (
                <span className="text-xs text-gray-500 mr-auto">
                  Heads up: no Safe Environment certificate submitted yet.
                </span>
              )}
              <Button
                size="sm"
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleApprove}
                disabled={processing}
              >
                <CheckCircle className="w-4 h-4 mr-1" />
                Approve Form
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-300 text-red-600 hover:bg-red-50"
                onClick={handleDeny}
                disabled={processing}
              >
                <XCircle className="w-4 h-4 mr-1" />
                Deny Form
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

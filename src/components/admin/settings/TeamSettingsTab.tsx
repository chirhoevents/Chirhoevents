'use client'

import { useState, useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Users,
  UserPlus,
  Loader2,
  MoreHorizontal,
  Trash2,
  Mail,
  Clock,
  Shield,
  ShieldCheck,
  Calendar,
  DollarSign,
  Home,
  CheckSquare,
  Activity,
  User,
  Pencil,
  Pizza,
} from 'lucide-react'
import { format } from 'date-fns'
import { getRoleName, getRoleDescription, type UserRole, type Permission } from '@/lib/permissions'

interface TeamMember {
  id: string
  email: string
  firstName: string | null
  lastName: string | null
  role: string
  permissions: Permission[] | null
  lastLogin: string | null
  createdAt: string
  clerkUserId?: string | null
}

// Available roles for invitation (excluding master_admin)
const ROLES = [
  { value: 'org_admin', icon: ShieldCheck },
  { value: 'event_manager', icon: Calendar },
  { value: 'finance_manager', icon: DollarSign },
  { value: 'poros_coordinator', icon: Home },
  { value: 'salve_coordinator', icon: CheckSquare },
  { value: 'rapha_coordinator', icon: Activity },
  { value: 'pizza_coordinator', icon: Pizza },
  { value: 'staff', icon: User },
]

// Lux-only parishes keep it to two: someone who runs things, and someone who looks
const LUX_ROLES = [
  { value: 'org_admin', icon: ShieldCheck },
  { value: 'staff', icon: User },
]
const LUX_ROLE_TEXT: Record<string, { name: string; description: string }> = {
  org_admin: { name: 'Admin', description: 'Can do everything: programs, events, families, payments, refunds and settings' },
  staff: { name: 'Staff (view only)', description: 'Can see programs, families and documents, but can’t change anything' },
}

// Portal access options that can be added to any role
const PORTAL_ACCESS_OPTIONS = [
  {
    value: 'portals.poros.view' as Permission,
    label: 'Poros Portal',
    description: 'Housing assignments',
    icon: Home
  },
  {
    value: 'portals.salve.view' as Permission,
    label: 'SALVE Check-In',
    description: 'Event check-in',
    icon: CheckSquare
  },
  {
    value: 'portals.rapha.view' as Permission,
    label: 'Rapha Medical',
    description: 'Medical information',
    icon: Activity
  },
]

export default function TeamSettingsTab({ variant = 'events' }: { variant?: 'events' | 'lux' } = {}) {
  const { getToken } = useAuth()
  const lux = variant === 'lux'
  const roleOptions = lux ? LUX_ROLES : ROLES
  const roleName = (role: string) => (lux && LUX_ROLE_TEXT[role]?.name) || getRoleName(role as UserRole)
  const roleDescription = (role: string) => (lux && LUX_ROLE_TEXT[role]?.description) || getRoleDescription(role as UserRole)
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([])
  const [pendingInvites, setPendingInvites] = useState<TeamMember[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Invite modal state
  const [showInviteModal, setShowInviteModal] = useState(false)
  const [isInviting, setIsInviting] = useState(false)
  const [inviteData, setInviteData] = useState({
    email: '',
    firstName: '',
    lastName: '',
    role: 'staff',
    additionalPermissions: [] as Permission[],
  })
  const [inviteError, setInviteError] = useState<string | null>(null)

  // Edit modal state
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null)
  const [editData, setEditData] = useState({
    role: '',
    additionalPermissions: [] as Permission[],
  })
  const [isUpdating, setIsUpdating] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  // Delete confirmation
  const [deletingMember, setDeletingMember] = useState<TeamMember | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Resend invitation
  const [isResending, setIsResending] = useState<string | null>(null)

  useEffect(() => {
    fetchTeamMembers()
  }, [])

  const fetchTeamMembers = async () => {
    setIsLoading(true)
    try {
      const token = await getToken()
      const response = await fetch('/api/admin/settings/team', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })
      if (!response.ok) throw new Error('Failed to fetch team members')
      const data = await response.json()
      setTeamMembers(data.teamMembers || [])
      setPendingInvites(data.pendingInvites || [])
    } catch (err) {
      console.error('Error fetching team:', err)
      setError('Failed to load team members')
    } finally {
      setIsLoading(false)
    }
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsInviting(true)
    setInviteError(null)

    try {
      const token = await getToken()
      const response = await fetch('/api/admin/settings/team', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          email: inviteData.email,
          firstName: inviteData.firstName,
          lastName: inviteData.lastName,
          role: inviteData.role,
          permissions: inviteData.additionalPermissions.length > 0 ? inviteData.additionalPermissions : undefined,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to send invitation')
      }

      // Reset form and close modal
      setInviteData({ email: '', firstName: '', lastName: '', role: 'staff', additionalPermissions: [] })
      setShowInviteModal(false)
      fetchTeamMembers()
    } catch (err) {
      console.error('Error inviting member:', err)
      setInviteError(err instanceof Error ? err.message : 'Failed to send invitation')
    } finally {
      setIsInviting(false)
    }
  }

  const handleEditMember = (member: TeamMember) => {
    setEditingMember(member)
    setEditData({
      role: member.role,
      additionalPermissions: (member.permissions || []) as Permission[],
    })
    setEditError(null)
  }

  const handleUpdateMember = async () => {
    if (!editingMember) return

    setIsUpdating(true)
    setEditError(null)

    try {
      const token = await getToken()
      const response = await fetch(`/api/admin/settings/team/${editingMember.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          role: editData.role,
          permissions: editData.additionalPermissions.length > 0 ? editData.additionalPermissions : null,
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to update member')
      }

      setEditingMember(null)
      fetchTeamMembers()
    } catch (err) {
      console.error('Error updating member:', err)
      setEditError(err instanceof Error ? err.message : 'Failed to update member')
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDeleteMember = async () => {
    if (!deletingMember) return

    setIsDeleting(true)
    try {
      const token = await getToken()
      const response = await fetch(`/api/admin/settings/team/${deletingMember.id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Failed to remove member')
      }

      setDeletingMember(null)
      fetchTeamMembers()

      if (data.note) {
        alert(data.note)
      }
    } catch (err) {
      console.error('Error removing member:', err)
      alert(err instanceof Error ? err.message : 'Failed to remove member')
      setDeletingMember(null)
    } finally {
      setIsDeleting(false)
    }
  }

  const handleResendInvite = async (inviteId: string) => {
    setIsResending(inviteId)
    try {
      const token = await getToken()
      const response = await fetch(`/api/admin/settings/team/${inviteId}/resend`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || 'Failed to resend invitation')
      }

      alert('Invitation resent successfully!')
    } catch (err) {
      console.error('Error resending invite:', err)
      alert(err instanceof Error ? err.message : 'Failed to resend invitation')
    } finally {
      setIsResending(null)
    }
  }

  const togglePermission = (permission: Permission, isInvite: boolean) => {
    if (isInvite) {
      setInviteData(prev => ({
        ...prev,
        additionalPermissions: prev.additionalPermissions.includes(permission)
          ? prev.additionalPermissions.filter(p => p !== permission)
          : [...prev.additionalPermissions, permission]
      }))
    } else {
      setEditData(prev => ({
        ...prev,
        additionalPermissions: prev.additionalPermissions.includes(permission)
          ? prev.additionalPermissions.filter(p => p !== permission)
          : [...prev.additionalPermissions, permission]
      }))
    }
  }

  const getRoleBadge = (role: string) => {
    const roleConfig = [...ROLES, ...LUX_ROLES].find(r => r.value === role)
    const Icon = roleConfig?.icon || Shield

    if (role === 'master_admin') {
      return (
        <Badge className="bg-[#1E3A5F] text-white">
          <ShieldCheck className="h-3 w-3 mr-1" />
          {roleName(role)}
        </Badge>
      )
    }
    if (role === 'org_admin') {
      return (
        <Badge className="bg-[#9C8466] text-white">
          <Icon className="h-3 w-3 mr-1" />
          {roleName(role)}
        </Badge>
      )
    }
    return (
      <Badge variant="outline" className="border-[#9C8466] text-[#9C8466]">
        <Icon className="h-3 w-3 mr-1" />
        {roleName(role)}
      </Badge>
    )
  }

  const getPermissionBadges = (permissions: Permission[] | null) => {
    if (!permissions || permissions.length === 0) return null

    return (
      <div className="flex flex-wrap gap-1 mt-1">
        {permissions.map(p => {
          const option = PORTAL_ACCESS_OPTIONS.find(opt => opt.value === p)
          if (!option) return null
          const Icon = option.icon
          return (
            <Badge key={p} variant="secondary" className="text-xs py-0">
              <Icon className="h-3 w-3 mr-1" />
              {option.label}
            </Badge>
          )
        })}
      </div>
    )
  }

  const formatLastLogin = (lastLogin: string | null) => {
    if (!lastLogin) return 'Never'
    return format(new Date(lastLogin), 'MMM d, yyyy h:mm a')
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-[#1E3A5F]" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Header with Invite Button */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#1E3A5F]">Team Members</h2>
          <p className="text-sm text-gray-500">
            {lux
              ? 'Who can sign in to your Lux dashboard. Admins can change anything; staff can look but not change.'
              : <>Manage who has access to your organization&apos;s admin dashboard</>}
          </p>
        </div>
        <Button
          onClick={() => setShowInviteModal(true)}
          className="bg-[#9C8466] hover:bg-[#8a7559] text-white"
        >
          <UserPlus className="h-4 w-4 mr-2" />
          Invite Team Member
        </Button>
      </div>

      {/* Active Team Members */}
      <Card className="bg-white border-[#D1D5DB]">
        <CardHeader>
          <CardTitle className="text-[#1E3A5F] flex items-center gap-2 text-base">
            <Users className="h-5 w-5" />
            Active Members ({teamMembers.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {teamMembers.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-12 w-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No team members yet</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Name
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Email
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Role & Access
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Last Login
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {teamMembers.map((member) => (
                    <tr key={member.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#1E3A5F]">
                          {member.firstName} {member.lastName}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-gray-600">{member.email}</span>
                      </td>
                      <td className="py-3 px-4">
                        {getRoleBadge(member.role)}
                        {getPermissionBadges(member.permissions)}
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-sm text-gray-500">
                          {formatLastLogin(member.lastLogin)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {member.role !== 'master_admin' && (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="sm">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => handleEditMember(member)}
                                className="cursor-pointer"
                              >
                                <Pencil className="h-4 w-4 mr-2" />
                                Edit Role & Access
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                onClick={() => setDeletingMember(member)}
                                className="text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Remove from Team
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pending Invites */}
      {pendingInvites.length > 0 && (
        <Card className="bg-white border-[#D1D5DB]">
          <CardHeader>
            <CardTitle className="text-[#1E3A5F] flex items-center gap-2 text-base">
              <Clock className="h-5 w-5" />
              Pending Invitations ({pendingInvites.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Name
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Email
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Role
                    </th>
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-600">
                      Invited
                    </th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-600">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pendingInvites.map((invite) => (
                    <tr key={invite.id} className="border-b border-gray-100 hover:bg-gray-50">
                      <td className="py-3 px-4">
                        <span className="font-medium text-[#1E3A5F]">
                          {invite.firstName} {invite.lastName}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-gray-600">{invite.email}</span>
                      </td>
                      <td className="py-3 px-4">
                        <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
                          <Clock className="h-3 w-3 mr-1" />
                          Pending
                        </Badge>
                      </td>
                      <td className="py-3 px-4">
                        <span className="text-sm text-gray-500">
                          {format(new Date(invite.createdAt), 'MMM d, yyyy')}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => handleResendInvite(invite.id)}
                              disabled={isResending === invite.id}
                              className="cursor-pointer"
                            >
                              {isResending === invite.id ? (
                                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                              ) : (
                                <Mail className="h-4 w-4 mr-2" />
                              )}
                              {isResending === invite.id ? 'Sending...' : 'Resend Invitation'}
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => setDeletingMember(invite)}
                              className="text-red-600 cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4 mr-2" />
                              Cancel Invitation
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Invite Modal */}
      <Dialog open={showInviteModal} onOpenChange={setShowInviteModal}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-[#1E3A5F]">Invite Team Member</DialogTitle>
            <DialogDescription>
              Send an invitation to join your organization. You can customize their access.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleInvite}>
            <div className="space-y-4 py-4">
              {inviteError && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">
                  {inviteError}
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="firstName">First Name *</Label>
                  <Input
                    id="firstName"
                    value={inviteData.firstName}
                    onChange={(e) =>
                      setInviteData({ ...inviteData, firstName: e.target.value })
                    }
                    placeholder="John"
                    className="mt-1"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="lastName">Last Name *</Label>
                  <Input
                    id="lastName"
                    value={inviteData.lastName}
                    onChange={(e) =>
                      setInviteData({ ...inviteData, lastName: e.target.value })
                    }
                    placeholder="Doe"
                    className="mt-1"
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  value={inviteData.email}
                  onChange={(e) =>
                    setInviteData({ ...inviteData, email: e.target.value })
                  }
                  placeholder="john.doe@example.com"
                  className="mt-1"
                  required
                />
              </div>

              <div>
                <Label htmlFor="role">{lux ? 'Access *' : 'Base Role *'}</Label>
                <Select
                  value={inviteData.role}
                  onValueChange={(value) =>
                    setInviteData({ ...inviteData, role: value })
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {roleOptions.map((role) => {
                      const Icon = role.icon
                      return (
                        <SelectItem key={role.value} value={role.value}>
                          <div className="flex items-start gap-2">
                            <Icon className="h-4 w-4 mt-0.5 text-[#9C8466]" />
                            <div className="flex flex-col">
                              <span>{roleName(role.value)}</span>
                              <span className="text-xs text-gray-500">{roleDescription(role.value)}</span>
                            </div>
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              {/* Additional Portal Access */}
              <div className={`border rounded-lg p-4 bg-gray-50 ${lux ? 'hidden' : ''}`}>
                <Label className="text-sm font-medium">Additional Portal Access</Label>
                <p className="text-xs text-gray-500 mb-3">
                  Grant access to additional portals beyond what the base role provides
                </p>
                <div className="space-y-3">
                  {PORTAL_ACCESS_OPTIONS.map((option) => {
                    const Icon = option.icon
                    return (
                      <div key={option.value} className="flex items-start space-x-3">
                        <Checkbox
                          id={`invite-${option.value}`}
                          checked={inviteData.additionalPermissions.includes(option.value)}
                          onCheckedChange={() => togglePermission(option.value, true)}
                        />
                        <div className="flex items-start gap-2">
                          <Icon className="h-4 w-4 mt-0.5 text-[#9C8466]" />
                          <div>
                            <label
                              htmlFor={`invite-${option.value}`}
                              className="text-sm font-medium cursor-pointer"
                            >
                              {option.label}
                            </label>
                            <p className="text-xs text-gray-500">{option.description}</p>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowInviteModal(false)}
                disabled={isInviting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isInviting}
                className="bg-[#9C8466] hover:bg-[#8a7559] text-white"
              >
                {isInviting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4 mr-2" />
                    Send Invitation
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Role Modal */}
      <Dialog open={!!editingMember} onOpenChange={() => setEditingMember(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="text-[#1E3A5F]">Edit Role & Access</DialogTitle>
            <DialogDescription>
              Update role and portal access for{' '}
              <strong>{editingMember?.firstName} {editingMember?.lastName}</strong>
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {editError && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded text-sm">
                {editError}
              </div>
            )}

            <div>
              <Label htmlFor="editRole">{lux ? 'Access *' : 'Base Role *'}</Label>
              <Select
                value={editData.role}
                onValueChange={(value) =>
                  setEditData({ ...editData, role: value })
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue placeholder="Select role" />
                </SelectTrigger>
                <SelectContent>
                  {(lux && editingMember && !roleOptions.some(r => r.value === editingMember.role) && editingMember.role !== 'master_admin'
                    ? [...roleOptions, { value: editingMember.role, icon: Shield }]
                    : roleOptions).map((role) => {
                    const Icon = role.icon
                    return (
                      <SelectItem key={role.value} value={role.value}>
                        <div className="flex items-start gap-2">
                          <Icon className="h-4 w-4 mt-0.5 text-[#9C8466]" />
                          <div className="flex flex-col">
                            <span>{roleName(role.value)}</span>
                            <span className="text-xs text-gray-500">{roleDescription(role.value)}</span>
                          </div>
                        </div>
                      </SelectItem>
                    )
                  })}
                </SelectContent>
              </Select>
            </div>

            {/* Additional Portal Access */}
            <div className={`border rounded-lg p-4 bg-gray-50 ${lux ? 'hidden' : ''}`}>
              <Label className="text-sm font-medium">Additional Portal Access</Label>
              <p className="text-xs text-gray-500 mb-3">
                Grant access to additional portals beyond what the base role provides
              </p>
              <div className="space-y-3">
                {PORTAL_ACCESS_OPTIONS.map((option) => {
                  const Icon = option.icon
                  return (
                    <div key={option.value} className="flex items-start space-x-3">
                      <Checkbox
                        id={`edit-${option.value}`}
                        checked={editData.additionalPermissions.includes(option.value)}
                        onCheckedChange={() => togglePermission(option.value, false)}
                      />
                      <div className="flex items-start gap-2">
                        <Icon className="h-4 w-4 mt-0.5 text-[#9C8466]" />
                        <div>
                          <label
                            htmlFor={`edit-${option.value}`}
                            className="text-sm font-medium cursor-pointer"
                          >
                            {option.label}
                          </label>
                          <p className="text-xs text-gray-500">{option.description}</p>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingMember(null)}
              disabled={isUpdating}
            >
              Cancel
            </Button>
            <Button
              onClick={handleUpdateMember}
              disabled={isUpdating}
              className="bg-[#9C8466] hover:bg-[#8a7559] text-white"
            >
              {isUpdating ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving...
                </>
              ) : (
                'Save Changes'
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Modal */}
      <Dialog open={!!deletingMember} onOpenChange={() => setDeletingMember(null)}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle className="text-red-600">Remove Team Member</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove{' '}
              <strong>
                {deletingMember?.firstName} {deletingMember?.lastName}
              </strong>{' '}
              from your team? They will lose access to the admin dashboard.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeletingMember(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDeleteMember}
              disabled={isDeleting}
            >
              {isDeleting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Removing...
                </>
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" />
                  Remove
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

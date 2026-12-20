'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth, UserButton, useClerk } from '@clerk/nextjs'
import Link from 'next/link'
import Image from 'next/image'
import {
  LayoutDashboard,
  CreditCard,
  FileText,
  Users,
  Shield,
  Settings,
  Menu,
  X,
  LogOut,
  Plus,
  ChevronDown,
  RefreshCw,
  Home,
  ScrollText,
  Pizza,
} from 'lucide-react'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import { EventProvider, useEvent } from '@/contexts/EventContext'

interface GroupInfo {
  groupName: string
  eventName: string
}

interface BrandingInfo {
  organizationName: string
  logoUrl: string | null
  primaryColor: string
  secondaryColor: string
}

function GroupLeaderLayoutContent({
  children,
}: {
  children: React.ReactNode
}) {
  const router = useRouter()
  const { isLoaded, isSignedIn, getToken } = useAuth()
  const { signOut } = useClerk()
  const { selectedEventId, setSelectedEventId, linkedEvents, setLinkedEvents, currentEvent, refreshEvents } = useEvent()
  const [groupInfo, setGroupInfo] = useState<GroupInfo | null>(null)
  const [branding, setBranding] = useState<BrandingInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [showAddCode, setShowAddCode] = useState(false)
  const [newAccessCode, setNewAccessCode] = useState('')
  const [addingCode, setAddingCode] = useState(false)
  const [addCodeError, setAddCodeError] = useState('')
  const [authChecked, setAuthChecked] = useState(false)
  const hasRedirected = useRef(false)

  useEffect(() => {
    // Prevent multiple redirect attempts
    if (hasRedirected.current) return
    // Prevent infinite loop - only check auth once
    if (authChecked) return
    if (!isLoaded) return

    // NOTE: We intentionally do NOT check isSignedIn here early!
    // In production, isSignedIn can be false during hydration even when
    // the user IS signed in. Checking it too early causes infinite redirect loops.
    // Instead, we rely on getToken() with retries which properly waits for
    // the session to be established.

    const checkAccess = async () => {
      try {
        // Get token - may need to wait for it after page reload
        let token = await getToken()
        let attempts = 0
        const maxAttempts = 5

        // Keep trying with increasing delays until we get a token
        while (!token && attempts < maxAttempts) {
          attempts++
          const delay = attempts * 500
          await new Promise(resolve => setTimeout(resolve, delay))
          token = await getToken()
        }

        if (!token) {
          console.log('No token after retries in group-leader layout')
          hasRedirected.current = true
          router.replace('/sign-in')
          return
        }

        const response = await fetch('/api/group-leader/settings', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        })

        if (response.status === 401) {
          // Unauthorized - might be a timing issue, wait and retry once
          console.log('Got 401, waiting and retrying...')
          await new Promise(resolve => setTimeout(resolve, 1000))
          const retryToken = await getToken()
          const retryResponse = await fetch('/api/group-leader/settings', {
            headers: retryToken ? { 'Authorization': `Bearer ${retryToken}` } : {},
          })

          if (retryResponse.status === 404) {
            hasRedirected.current = true
            router.replace('/dashboard/group-leader/link-access-code')
            return
          }

          if (!retryResponse.ok) {
            throw new Error('Failed to load settings after retry')
          }

          const retryData = await retryResponse.json()
          setLinkedEvents(retryData.linkedEvents || [])
          if (retryData.branding) {
            setBranding(retryData.branding)
          }
          const savedEventId = localStorage.getItem('selectedEventId')
          const eventExists = retryData.linkedEvents?.some((e: any) => e.id === savedEventId)
          if (savedEventId && eventExists) {
            setSelectedEventId(savedEventId)
          } else if (retryData.linkedEvents && retryData.linkedEvents.length > 0) {
            setSelectedEventId(retryData.linkedEvents[0].id)
          }
          return
        }

        if (response.status === 404) {
          // No linked registration - redirect to link page
          hasRedirected.current = true
          router.replace('/dashboard/group-leader/link-access-code')
          return
        }

        if (!response.ok) {
          throw new Error('Failed to load settings')
        }

        const data = await response.json()
        setLinkedEvents(data.linkedEvents || [])

        // Set branding from the organization
        if (data.branding) {
          setBranding(data.branding)
        }

        // Validate that the saved event ID still exists
        const savedEventId = localStorage.getItem('selectedEventId')
        const eventExists = data.linkedEvents?.some((e: any) => e.id === savedEventId)

        if (savedEventId && eventExists) {
          // Use the saved event if it still exists
          setSelectedEventId(savedEventId)
        } else if (data.linkedEvents && data.linkedEvents.length > 0) {
          // Otherwise, select the first event
          setSelectedEventId(data.linkedEvents[0].id)
        }
      } catch (error) {
        console.error('Error:', error)
      } finally {
        setLoading(false)
        setAuthChecked(true)  // Mark as checked to prevent infinite loop
      }
    }

    checkAccess()
  }, [isLoaded, authChecked, router])  // Removed getToken to prevent infinite re-renders

  // Update groupInfo when currentEvent changes
  useEffect(() => {
    if (currentEvent) {
      setGroupInfo({
        groupName: currentEvent.groupName,
        eventName: currentEvent.eventName,
      })
    }
  }, [currentEvent])

  const handleGoToEvent = () => {
    // Navigate to dashboard and trigger a refresh
    router.push('/dashboard/group-leader')
    // Trigger event change to force refresh
    window.dispatchEvent(new CustomEvent('eventChanged', { detail: { eventId: selectedEventId } }))
  }

  const handleAddCode = async () => {
    if (!newAccessCode.trim()) {
      setAddCodeError('Please enter an access code')
      return
    }

    setAddingCode(true)
    setAddCodeError('')

    try {
      const token = await getToken()
      const response = await fetch('/api/group-leader/settings/link-code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ accessCode: newAccessCode.trim() }),
      })

      const data = await response.json()

      if (response.ok) {
        // Refresh the linked events using context
        const settingsResponse = await fetch('/api/group-leader/settings', {
          headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        })
        if (settingsResponse.ok) {
          const settingsData = await settingsResponse.json()
          setLinkedEvents(settingsData.linkedEvents || [])

          // Select the newly added event
          if (data.registration) {
            setSelectedEventId(data.registration.eventId)
          }
        }

        setNewAccessCode('')
        setShowAddCode(false)
        alert('Access code linked successfully!')
      } else {
        setAddCodeError(data.error || 'Failed to link access code')
      }
    } catch (error) {
      console.error('Error linking code:', error)
      setAddCodeError('Failed to link access code')
    } finally {
      setAddingCode(false)
    }
  }

  const navigation = [
    { name: 'Dashboard', href: '/dashboard/group-leader', icon: LayoutDashboard },
    { name: 'Payments', href: '/dashboard/group-leader/payments', icon: CreditCard },
    { name: 'Liability Forms', href: '/dashboard/group-leader/forms', icon: FileText },
    { name: 'Participants', href: '/dashboard/group-leader/participants', icon: Users },
    { name: 'Certificates', href: '/dashboard/group-leader/certificates', icon: Shield },
    { name: 'Letters of Good Standing', href: '/dashboard/group-leader/letters', icon: ScrollText },
    { name: 'Housing', href: '/dashboard/group-leader/housing', icon: Home },
    ...(currentEvent?.pizzaEnabled
      ? [{ name: 'Pizza Orders', href: '/dashboard/group-leader/pizza', icon: Pizza }]
      : []),
    { name: 'Settings', href: '/dashboard/group-leader/settings', icon: Settings },
  ]

  // Get brand colors with fallbacks
  const primaryColor = branding?.primaryColor || '#1E3A5F'
  const secondaryColor = branding?.secondaryColor || '#9C8466'

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F5F1E8]">
        <div className="text-[#1E3A5F]">Loading...</div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen bg-[#F5F1E8]"
      style={{
        '--org-primary': primaryColor,
        '--org-secondary': secondaryColor,
      } as React.CSSProperties}
    >
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ backgroundColor: primaryColor }}
      >
        <div className="flex flex-col h-full">
          {/* Logo Header - Side by Side, Centered */}
          <div
            className="flex items-center justify-center h-20 lg:h-24 px-4 border-b relative"
            style={{ borderColor: `${primaryColor}40` }}
          >
            {/* Mobile close button - absolute positioned */}
            <button
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden text-white absolute top-4 right-4"
            >
              <X className="h-6 w-6" />
            </button>

            {/* Logos centered together */}
            <div className="flex items-center gap-4">
              {/* ChiRho Logo */}
              <Link href="/" className="flex items-center hover:opacity-90 transition-opacity">
                <Image
                  src="/light-logo-horizontal.png"
                  alt="ChiRho Events"
                  width={120}
                  height={30}
                  className="h-8 lg:h-9 w-auto object-contain"
                />
              </Link>

              {/* Vertical Divider + Organization Logo */}
              {branding?.logoUrl && (
                <>
                  <div className="w-px h-10 bg-white/30" />
                  <Link href="/dashboard/group-leader">
                    <div className="w-12 h-12 lg:w-14 lg:h-14 bg-white rounded-lg flex items-center justify-center p-1 hover:shadow-lg transition-shadow">
                      <img
                        src={branding.logoUrl}
                        alt={branding.organizationName}
                        className="w-full h-full object-contain rounded"
                      />
                    </div>
                  </Link>
                </>
              )}
            </div>
          </div>

          {/* Event Switcher & Add Code */}
          <div
            className="px-4 py-4 border-b space-y-3"
            style={{ borderColor: `${primaryColor}40` }}
          >
            {linkedEvents.length > 0 && (
              <>
                <div>
                  <p className="text-xs text-[#E8DCC8] mb-2 px-2">Current Event</p>
                  <Select value={selectedEventId} onValueChange={setSelectedEventId}>
                    <SelectTrigger className="w-full bg-[#2A4A6F] border-[#3A5A7F] text-white hover:bg-[#3A5A7F]">
                      <SelectValue>
                        {groupInfo ? (
                          <div className="flex flex-col items-start text-left">
                            <span className="font-medium text-sm truncate w-full">
                              {groupInfo.eventName}
                            </span>
                            <span className="text-xs text-[#E8DCC8] truncate w-full">
                              {groupInfo.groupName}
                            </span>
                          </div>
                        ) : (
                          'Select event'
                        )}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent className="bg-[#2A4A6F] border-[#3A5A7F]">
                      {linkedEvents.map((event) => (
                        <SelectItem
                          key={event.id}
                          value={event.id}
                          className="text-white hover:bg-[#3A5A7F] focus:bg-[#3A5A7F] cursor-pointer"
                        >
                          <div className="flex flex-col">
                            <span className="font-medium">{event.eventName}</span>
                            <span className="text-xs text-[#E8DCC8]">{event.groupName}</span>
                            <span className="text-xs text-[#E8DCC8]">{event.eventDates}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {currentEvent && (
                  <Button
                    onClick={handleGoToEvent}
                    className="w-full bg-[#1E3A5F] hover:bg-[#2A4A6F] text-white text-sm border border-[#3A5A7F]"
                    size="sm"
                    variant="outline"
                  >
                    <RefreshCw className="h-4 w-4 mr-2" />
                    Go to Event Page
                  </Button>
                )}

                <Button
                  onClick={() => setShowAddCode(true)}
                  className="w-full bg-[#9C8466] hover:bg-[#8B7355] text-white text-sm"
                  size="sm"
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add New Code
                </Button>

                {showAddCode && (
                  <div className="bg-[#2A4A6F] rounded-lg p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-medium text-white">Enter Access Code</p>
                      <button
                        onClick={() => {
                          setShowAddCode(false)
                          setNewAccessCode('')
                          setAddCodeError('')
                        }}
                        className="text-[#E8DCC8] hover:text-white"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <Input
                      value={newAccessCode}
                      onChange={(e) => {
                        setNewAccessCode(e.target.value.toUpperCase())
                        setAddCodeError('')
                      }}
                      placeholder="ABC-XYZ-123"
                      className="bg-[#1E3A5F] border-[#3A5A7F] text-white placeholder:text-[#6B7280]"
                      disabled={addingCode}
                    />
                    {addCodeError && (
                      <p className="text-xs text-red-400">{addCodeError}</p>
                    )}
                    <Button
                      onClick={handleAddCode}
                      disabled={addingCode}
                      className="w-full bg-[#9C8466] hover:bg-[#8B7355] text-white text-sm"
                      size="sm"
                    >
                      {addingCode ? 'Linking...' : 'Link Code'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Navigation */}
          <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto">
            {navigation.map((item) => (
              <Link
                key={item.name}
                href={item.href}
                className="flex items-center px-4 py-3 text-white hover:bg-white/10 rounded-lg transition-colors group"
                onClick={() => setSidebarOpen(false)}
              >
                <item.icon
                  className="h-5 w-5 mr-3"
                  style={{ color: secondaryColor }}
                />
                <span>{item.name}</span>
              </Link>
            ))}
          </nav>

          {/* User info */}
          <div
            className="px-6 py-4 border-t"
            style={{ borderColor: `${primaryColor}40` }}
          >
            <div className="flex items-center space-x-3">
              <UserButton afterSignOutUrl="/" />
              <div className="flex-1">
                <p className="text-sm font-medium text-white">Account</p>
                <button
                  onClick={() => signOut()}
                  className="text-xs text-white/70 hover:text-white cursor-pointer"
                >
                  Sign out
                </button>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="bg-white border-b border-[#E5E7EB] sticky top-0 z-30">
          <div className="flex items-center justify-between h-16 px-4 lg:px-8">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden"
              style={{ color: primaryColor }}
            >
              <Menu className="h-6 w-6" />
            </button>

            {groupInfo && (
              <div className="hidden lg:block">
                <h2 className="text-lg font-semibold" style={{ color: primaryColor }}>
                  {groupInfo.eventName}
                </h2>
                <p className="text-sm text-[#6B7280]">{groupInfo.groupName}</p>
              </div>
            )}

            <div className="ml-auto flex items-center gap-4">
              {/* Show org logo in top bar on desktop if they have one */}
              {branding?.logoUrl && (
                <img
                  src={branding.logoUrl}
                  alt={branding.organizationName}
                  className="hidden lg:block h-8 w-8 rounded-lg object-cover"
                />
              )}
              <UserButton afterSignOutUrl="/" />
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="p-4 lg:p-8">
          {currentEvent?.eventEnded && (
            <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-semibold">This event has ended</p>
              <p className="mt-1">
                Your portal is now read-only for {currentEvent.eventName}. You can still view your registration,
                liability forms and payment receipts, and pay any remaining balance. Contact the event organizer
                if anything needs to change.
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  )
}

export default function GroupLeaderLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <EventProvider>
      <GroupLeaderLayoutContent>{children}</GroupLeaderLayoutContent>
    </EventProvider>
  )
}

'use client'

import { useEffect, useState } from "react"
import { PublicNav } from "@/components/PublicNav"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Search, BookOpen, Users, ClipboardCheck, Home, Heart, BarChart3, FileText, HelpCircle } from "lucide-react"
import { luxDocContent, luxDocSections } from "./lux-docs"

const docSections = [
  {
    id: "getting-started",
    title: "Getting Started",
    icon: BookOpen,
    items: [
      { id: "overview", title: "What is ChiRho Events?" },
      { id: "signup", title: "How to Sign Up" },
      { id: "plans", title: "Choosing the Right Plan" },
      { id: "subscription-billing", title: "How Subscription Billing Works" },
      { id: "subscription-upgrade", title: "Upgrading or Changing Your Plan" },
      { id: "setup", title: "Setting Up Your Organization" },
      { id: "stripe-connect", title: "Connecting Stripe to Accept Payments" },
    ]
  },
  ...luxDocSections.slice(0, 1),
  {
    id: "org-admins",
    title: "For Organization Admins",
    icon: Users,
    items: [
      { id: "create-event", title: "Creating Your First Event" },
      { id: "event-visibility", title: "Event Visibility & Registration Status" },
      { id: "access-codes", title: "Managing Access Codes" },
      { id: "waitlist-queue", title: "Waitlist & Queue System" },
      { id: "capacity-management", title: "Managing Capacity" },
      { id: "pricing-setup", title: "Setting Up Pricing & Registration" },
      { id: "housing-daypass", title: "Housing & Day Pass Options" },
      { id: "coupon-codes", title: "Coupon & Discount Codes" },
      { id: "manage-registrations", title: "Managing Registrations & Payments" },
      { id: "email-participants", title: "Emailing Participants" },
      { id: "surveys", title: "Post-Event Surveys" },
      { id: "virtual-terminal", title: "Virtual Terminal (Phone Payments)" },
      { id: "staff-volunteer", title: "Staff & Volunteer Registration" },
      { id: "liability-individual", title: "Liability Forms for Individuals" },
      { id: "landing-page", title: "Customizing Your Landing Page" },
      { id: "poros-enable", title: "Enabling Poros for an Event" },
      { id: "poros-portal", title: "Using Poros Portal for Housing" },
      { id: "poros-public", title: "Public Poros Portal" },
      { id: "poros-liability-wording", title: "Setting Up Liability Form Wording" },
      { id: "salve-checkin", title: "Using SALVE for Check-In" },
      { id: "rapha-medical", title: "Using Rapha for Medical Info" },
      { id: "pizza-fundraiser", title: "Pizza Fundraiser (Order Add-On)" },
      { id: "pizza-coordinator", title: "Pizza Coordinator: Pack & Pickup" },
      { id: "vendor-leads-admin", title: "Vendor Lead Retrieval" },
      { id: "reports", title: "Generating Reports" },
      { id: "custom-reports", title: "Custom Report Builder" },
      { id: "team", title: "Managing Your Team" },
      { id: "notifications", title: "Notifications & Email Digest" },
    ]
  },
  {
    id: "group-leaders",
    title: "For Group Leaders",
    icon: ClipboardCheck,
    items: [
      { id: "register-group", title: "How to Register a Group" },
      { id: "link-access-code", title: "Linking Your Access Code" },
      { id: "portal-overview", title: "Navigating the Leader Portal" },
      { id: "payments", title: "Making Payments" },
      { id: "liability-forms", title: "Completing Liability Forms" },
      { id: "manage-participants", title: "Managing Your Participants" },
      { id: "portal-housing", title: "Housing Assignments" },
      { id: "portal-certificates", title: "Managing Certificates" },
      { id: "portal-settings", title: "Portal Settings & Linked Events" },
      { id: "pizza-order", title: "Ordering Pizza for Your Group" },
      { id: "safe-environment", title: "Safe Environment Requirements" },
      { id: "checkin-process", title: "Check-In Process" },
      { id: "waitlist-group", title: "Joining the Waitlist as a Group" },
    ]
  },
  {
    id: "participants",
    title: "For Participants",
    icon: FileText,
    items: [
      { id: "individual-registration", title: "Individual Registration" },
      { id: "payment-options", title: "Payment Options" },
      { id: "completing-forms", title: "Completing Liability Forms" },
      { id: "event-checkin", title: "What to Expect at Check-In" },
      { id: "waitlist-individual", title: "Joining the Waitlist as an Individual" },
    ]
  },
  {
    id: "vendors",
    title: "For Vendors",
    icon: Home,
    items: [
      { id: "vendor-registration", title: "Vendor Booth Registration" },
      { id: "vendor-portal", title: "Using the Vendor Portal" },
      { id: "vendor-staff", title: "Managing Booth Staff" },
      { id: "vendor-leads", title: "Scanning Badges for Leads" },
      { id: "vendor-future", title: "Upcoming Features" },
    ]
  },
  ...luxDocSections.slice(1),
]

const docContent: Record<string, { title: string; content: React.ReactNode }> = {
  ...luxDocContent,
  "overview": {
    title: "What is ChiRho Events?",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events is a comprehensive registration and event management platform built specifically
          for Catholic ministry. Whether you&apos;re organizing diocesan retreats, parish events, conferences,
          or youth gatherings, ChiRho provides all the tools you need in one place.
        </p>
        <h3 className="text-xl font-semibold text-navy mt-6">Key Features</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Registration Management</strong> - Handle group and individual registrations with customizable pricing tiers</li>
          <li><strong>Liability Forms</strong> - Three-tiered forms for youth, chaperones, and clergy with e-signatures</li>
          <li><strong>Poros Housing</strong> - Drag-and-drop room assignments with smart recommendations</li>
          <li><strong>SALVE Check-In</strong> - QR code scanning, packet printing, and name badges</li>
          <li><strong>Rapha Medical</strong> - Secure access to medical information and allergy alerts</li>
          <li><strong>Reports & Integrations</strong> - Export to Google Sheets, Mailchimp, and QuickBooks</li>
          <li><strong>Lux for Parishes</strong> - Simple event sign-ups plus faith formation and sacrament registration, on the Chapel and Parish plans (<a href="/docs?section=lux-overview" className="text-navy underline">learn more</a>)</li>
        </ul>
        <h3 className="text-xl font-semibold text-navy mt-6">Why ChiRho?</h3>
        <p>
          Unlike generic event platforms, ChiRho understands Catholic ministry. We include features like
          priest tracking, safe environment compliance, and tiered liability forms that other platforms
          simply don&apos;t offer. Plus, our pricing is transparent and fair.
        </p>
      </div>
    )
  },
  "signup": {
    title: "How to Sign Up",
    content: (
      <div className="space-y-4">
        <p>Getting started with ChiRho Events is easy:</p>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Visit the Get Started page</strong>
            <p className="ml-6 mt-1">Click the &quot;Get Started&quot; button on our homepage or navigate directly to /get-started.</p>
          </li>
          <li>
            <strong>Fill out the application form</strong>
            <p className="ml-6 mt-1">Provide your organization details, contact information, and select your subscription plan.</p>
          </li>
          <li>
            <strong>Submit for approval</strong>
            <p className="ml-6 mt-1">Our team will review your application within 24-48 hours.</p>
          </li>
          <li>
            <strong>Complete setup</strong>
            <p className="ml-6 mt-1">Once approved, you&apos;ll receive an invoice for your plan&apos;s setup fee and your first subscription payment.</p>
          </li>
          <li>
            <strong>Start creating events</strong>
            <p className="ml-6 mt-1">Log in to your admin dashboard and create your first event!</p>
          </li>
        </ol>
      </div>
    )
  },
  "plans": {
    title: "Choosing the Right Plan",
    content: (
      <div className="space-y-4">
        <p>ChiRho offers five plans. The two smaller plans are built around <strong>Lux</strong>, our simple parish module. The three larger plans include the full Events portal for retreats, conferences and diocesan gatherings.</p>
        <h3 className="text-xl font-semibold text-navy mt-6">For parishes: Lux plans</h3>
        <p>Simple events and sign-ups, plus faith formation and sacrament registration. See <a href="/docs?section=lux-overview" className="text-navy underline">What is Lux?</a></p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-200 mt-4">
            <thead className="bg-navy text-white">
              <tr>
                <th className="border border-gray-200 p-3 text-left">Plan</th>
                <th className="border border-gray-200 p-3 text-left">Price</th>
                <th className="border border-gray-200 p-3 text-left">Simple events/year</th>
                <th className="border border-gray-200 p-3 text-left">Faith formation programs</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border p-3">Chapel</td><td className="border p-3">$39/mo or $390/yr</td><td className="border p-3">5</td><td className="border p-3">Unlimited</td></tr>
              <tr><td className="border p-3">Parish</td><td className="border p-3">$59/mo or $590/yr</td><td className="border p-3">10</td><td className="border p-3">Unlimited</td></tr>
            </tbody>
          </table>
        </div>
        <h3 className="text-xl font-semibold text-navy mt-6">For larger events: the full Events portal</h3>
        <p>Group registration with leader portals, liability forms, Poros housing, SALVE check-in and Rapha medical. Lux can be added to these plans on request.</p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-gray-200 mt-4">
            <thead className="bg-navy text-white">
              <tr>
                <th className="border border-gray-200 p-3 text-left">Plan</th>
                <th className="border border-gray-200 p-3 text-left">Price</th>
                <th className="border border-gray-200 p-3 text-left">Events/Year</th>
                <th className="border border-gray-200 p-3 text-left">Max People</th>
              </tr>
            </thead>
            <tbody>
              <tr><td className="border p-3">Cathedral</td><td className="border p-3">$150/mo or $1,500/yr</td><td className="border p-3">5</td><td className="border p-3">1,250</td></tr>
              <tr><td className="border p-3">Shrine</td><td className="border p-3">$200/mo or $2,000/yr</td><td className="border p-3">10</td><td className="border p-3">3,000</td></tr>
              <tr><td className="border p-3">Basilica</td><td className="border p-3">Starting at $5,000/yr</td><td className="border p-3">Unlimited</td><td className="border p-3">Custom</td></tr>
            </tbody>
          </table>
        </div>
        <p className="mt-4">
          <strong>Additional fees:</strong> A one-time setup fee that varies by plan
          (Chapel & Parish: $50, Cathedral: $250, Shrine: $400, Basilica: custom),
          Stripe processing (2.9% + $0.30 per transaction), and 1% ChiRho platform fee.
          The setup fee covers us setting up your account and branding, and Cathedral and
          Shrine also include a 1-hour onboarding phone call. Paying yearly gets you 2 months
          free on any plan. Extra help, training, or custom setup work
          is available for any plan at <strong>$90/hour</strong>.
        </p>
      </div>
    )
  },
  "subscription-billing": {
    title: "How Subscription Billing Works",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events uses Stripe for all subscription billing. Here is the full lifecycle
          from the moment you are approved to your recurring monthly charges.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Step 1 — Setup Fee</h3>
        <p>
          After your onboarding request is approved, you will receive an email with a link to pay
          a one-time setup fee. The amount depends on your plan: <strong>$50</strong> for
          Chapel/Parish, <strong>$250</strong> for Cathedral,
          <strong> $400</strong> for Shrine (both include a 1-hour onboarding phone call), and
          custom pricing for Basilica.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Click the <strong>Pay Setup Fee</strong> link in your approval email</li>
          <li>You are taken to a secure Stripe-hosted payment page</li>
          <li>Enter your credit or debit card details</li>
          <li>Once paid, your card is saved on file for future subscription charges</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Step 2 — Subscription Starts Automatically</h3>
        <p>
          As soon as the setup fee is paid, your recurring subscription begins automatically. You do
          not need to do anything else — ChiRho will create your subscription in Stripe using the
          card you just paid with.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Your first subscription charge happens immediately after setup fee payment</li>
          <li>Subsequent charges happen on the same day each month (or year if on annual billing)</li>
          <li>You will receive a payment confirmation email for each charge</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>No card on file?</strong> If for any reason your card was not saved during setup fee
            payment, a ChiRho admin can generate a secure subscription payment link to send to you. Your
            account will remain active while this is resolved.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Recurring Billing</h3>
        <p>Each billing cycle, Stripe automatically charges the card on file:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>You receive an email notification before and after each charge</li>
          <li>Successful payments appear in your organization&apos;s billing history</li>
          <li>If a charge fails, Stripe will retry and you will be notified by email</li>
          <li>Repeated failures may result in your account being suspended until payment is resolved</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Billing Cycle Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Monthly</strong> — charged each month, full flexibility</li>
          <li><strong>Annual</strong> — charged once per year at a discounted rate (where available)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">What Your Subscription Covers</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Full platform access for your organization and all admins</li>
          <li>Your plan&apos;s event and registration limits</li>
          <li>Storage for documents, images, and liability forms</li>
          <li>Email support from the ChiRho team</li>
        </ul>
        <p className="mt-2 text-sm text-gray-500">
          Note: Stripe payment processing fees (2.9% + $0.30 per transaction) and the 1% ChiRho
          platform fee apply separately to each registration payment you collect from attendees.
          These are not part of your subscription charge.
        </p>
      </div>
    )
  },

  "subscription-upgrade": {
    title: "Upgrading or Changing Your Plan",
    content: (
      <div className="space-y-4">
        <p>
          As your organization grows, you can move to a higher plan at any time. Upgrades take
          effect immediately and Stripe automatically handles proration so you are never double-charged.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How to Request an Upgrade</h3>
        <p>
          Contact the ChiRho team at <a href="mailto:support@chirhoevents.com" className="text-navy underline">support@chirhoevents.com</a> or
          reach out through your organization dashboard. A ChiRho admin will process the change on your behalf.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How Proration Works</h3>
        <p>
          When your plan is upgraded mid-billing cycle, Stripe calculates the difference automatically:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>You are credited for the unused days on your current plan</li>
          <li>You are charged for the remaining days at the new plan&apos;s rate</li>
          <li>The net amount appears on your next invoice</li>
          <li>No manual calculations needed — Stripe handles it all</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Example:</strong> You are on the Parish plan ($59/mo) and upgrade to Cathedral ($150/mo)
            halfway through your billing cycle. Stripe credits you ~$29.50 for the unused Parish days and
            charges ~$75 for the remaining Cathedral days. Your next full month will be billed at $150.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">What Happens After an Upgrade</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Your new plan limits (events, registrations, storage) are available immediately</li>
          <li>You receive a confirmation email from ChiRho with the new plan details</li>
          <li>Stripe updates your subscription and the prorated charge is applied automatically</li>
          <li>Your billing date does not change</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Downgrading</h3>
        <p>
          Downgrades are handled on a case-by-case basis. Contact{" "}
          <a href="mailto:support@chirhoevents.com" className="text-navy underline">support@chirhoevents.com</a> to
          discuss your options. Note that downgrading while over the lower plan&apos;s limits (events, registrations,
          or storage) may require cleanup before the change can take effect.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Suspensions &amp; Cancellations</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Suspension</strong> — your account is temporarily paused; data is preserved and access is restored once the issue is resolved</li>
          <li><strong>Cancellation</strong> — your account is closed; you will receive an email confirmation</li>
          <li>In both cases you are notified by email at the time the change is made</li>
        </ul>
      </div>
    )
  },

  "setup": {
    title: "Setting Up Your Organization",
    content: (
      <div className="space-y-4">
        <p>
          Once your organization is approved, you&apos;ll get a welcome email with a link to create your
          login. After that, work through these steps in order. Most organizations finish them in an afternoon.
        </p>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Create your login</strong>
            <p className="ml-6 mt-1">
              Click <strong>Create My Login</strong> in your welcome email and set your password. The link
              connects your login to your organization as its administrator. After that, sign in any time
              at <a href="/sign-in" className="text-navy underline">chirhoevents.com/sign-in</a>.
            </p>
          </li>
          <li>
            <strong>Complete your organization profile</strong>
            <p className="ml-6 mt-1">
              Go to <strong>Settings &rarr; Organization</strong> and check your organization&apos;s name,
              contact details, and address. Then open <strong>Settings &rarr; Branding</strong> to upload your
              logo and choose your colors. They appear on your public registration pages.
            </p>
          </li>
          <li>
            <strong>Connect Stripe</strong>
            <p className="ml-6 mt-1">
              Go to <strong>Settings &rarr; Integrations</strong> and click <strong>Connect Stripe</strong> so
              attendees can pay online. See{" "}
              <a href="/docs?section=stripe-connect" className="text-navy underline">Connecting Stripe to Accept Payments</a>{" "}
              for exactly what Stripe asks for.
            </p>
          </li>
          <li>
            <strong>Build your first event</strong>
            <p className="ml-6 mt-1">
              Click <strong>Events</strong> in the sidebar, then <strong>Create New Event</strong>. See{" "}
              <a href="/docs?section=create-event" className="text-navy underline">Creating Your First Event</a>.
            </p>
          </li>
          <li>
            <strong>Open registration and share your link</strong>
            <p className="ml-6 mt-1">
              Make the event visible, open registration, and share the link. See{" "}
              <a href="/docs?section=event-visibility" className="text-navy underline">Event Visibility &amp; Registration Status</a>.
            </p>
          </li>
          <li>
            <strong>Invite your team (optional)</strong>
            <p className="ml-6 mt-1">
              Go to <strong>Settings &rarr; Team</strong> and click <strong>Invite Team Member</strong>. See{" "}
              <a href="/docs?section=team" className="text-navy underline">Managing Your Team</a>.
            </p>
          </li>
        </ol>
        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>Tip:</strong> Chapel and Parish plans don&apos;t include an onboarding call, so these docs are your guide. If
            something isn&apos;t working the way they describe, email{" "}
            <a href="mailto:support@chirhoevents.com" className="text-navy underline">support@chirhoevents.com</a>.
            Hands-on setup help and training are available on any plan at <strong>$90/hour</strong>.
          </p>
        </div>
      </div>
    )
  },
  "stripe-connect": {
    title: "Connecting Stripe to Accept Payments",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events uses Stripe to take card payments for your events. Payments go straight from your
          attendees to your organization&apos;s bank account. ChiRho Events never holds your money. You need
          to connect Stripe before attendees can pay online.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Before You Start</h3>
        <p>Stripe will ask for the following, so have it ready:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Your organization&apos;s <strong>legal name and address</strong></li>
          <li>Your <strong>EIN</strong> (tax ID number). For churches and non-profits, this is your 501(c)(3) number</li>
          <li>The <strong>routing and account number</strong> of the bank account payouts should go to (use the organization&apos;s account, not a personal one)</li>
          <li>A <strong>government ID</strong> for the person setting it up, plus their date of birth and the last 4 digits of their SSN</li>
          <li>Your <strong>website</strong> and a <strong>support phone number and email</strong> attendees can contact about payments</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Connecting Your Account</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Open your integrations</strong>
            <p className="ml-6 mt-1">From your admin dashboard, go to <strong>Settings &rarr; Integrations</strong>.</p>
          </li>
          <li>
            <strong>Confirm the Stripe account email</strong>
            <p className="ml-6 mt-1">
              The <strong>Stripe Account Email</strong> is used to create or sign in to your Stripe account.
              Change it if the Stripe account should belong to someone else, such as your finance or business manager.
            </p>
          </li>
          <li>
            <strong>Click Connect Stripe</strong>
            <p className="ml-6 mt-1">
              You&apos;re taken to Stripe to enter the information above. If you don&apos;t have a Stripe account
              yet, Stripe creates one for you as part of this process. It takes about 15 minutes.
            </p>
          </li>
          <li>
            <strong>Sync your status</strong>
            <p className="ml-6 mt-1">
              When Stripe sends you back to ChiRho Events, click <strong>Sync Status from Stripe</strong>. Once
              Stripe has approved your account (usually within a few minutes), the status shows as connected and
              you can accept payments.
            </p>
          </li>
        </ol>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Still showing as incomplete?</strong> Stripe sometimes needs one more piece of information.
            On the Integrations page, open the setup help to see each item Stripe may ask for and where to
            enter it in your Stripe Dashboard, then click <strong>Sync Status from Stripe</strong> again.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Fees</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Stripe&apos;s processing fee: <strong>2.9% + $0.30</strong> per card payment</li>
          <li>ChiRho Events platform fee: <strong>1%</strong> per registration payment</li>
          <li>These apply to each payment you collect and are separate from your subscription</li>
          <li>Check and cash payments you record in ChiRho Events don&apos;t go through Stripe</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Changing Who Manages Stripe</h3>
        <p>
          If the wrong person connected Stripe, or the person who set it up has left, email{" "}
          <a href="mailto:support@chirhoevents.com" className="text-navy underline">support@chirhoevents.com</a>.
          We can reset the connection so the right person can connect a different Stripe account.
        </p>
      </div>
    )
  },
  "create-event": {
    title: "Creating Your First Event",
    content: (
      <div className="space-y-4">
        <p>Ready to create your first event? Here&apos;s how:</p>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Navigate to Events</strong>
            <p className="ml-6 mt-1">From your admin dashboard, click &quot;Events&quot; in the sidebar, then &quot;Create New Event&quot;.</p>
          </li>
          <li>
            <strong>Enter basic information</strong>
            <p className="ml-6 mt-1">Provide the event name, dates, location, and description.</p>
          </li>
          <li>
            <strong>Configure registration settings</strong>
            <p className="ml-6 mt-1">Set registration deadlines, participant limits, and age requirements.</p>
          </li>
          <li>
            <strong>Set up pricing tiers</strong>
            <p className="ml-6 mt-1">Create pricing for different participant types (youth, adults, clergy, etc.).</p>
          </li>
          <li>
            <strong>Customize liability forms</strong>
            <p className="ml-6 mt-1">Select which forms are required for each participant type.</p>
          </li>
          <li>
            <strong>Publish your event</strong>
            <p className="ml-6 mt-1">Once everything is configured, publish to make registration available.</p>
          </li>
        </ol>
      </div>
    )
  },
  "link-access-code": {
    title: "Linking Your Access Code",
    content: (
      <div className="space-y-4">
        <p>
          After registering your group, you&apos;ll receive a unique access code. You need to link
          this code to your ChiRho account to access the Group Leader Portal and manage your group.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">What Is an Access Code?</h3>
        <p>
          Your access code is a unique identifier (format: <code className="bg-gray-100 px-1 rounded">ABC-XYZ-123</code>) that connects
          your group registration to your account. It&apos;s included in your registration confirmation email.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How to Link Your Code</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Sign in to your account</strong>
            <p className="ml-6 mt-1">Go to <strong>chirhoevents.com/group-leader-login</strong> and sign in (or create a new account).</p>
          </li>
          <li>
            <strong>Navigate to Link Access Code</strong>
            <p className="ml-6 mt-1">After signing in, you&apos;ll be prompted to link your access code. You can also go to <strong>Dashboard &rarr; Link Access Code</strong>.</p>
          </li>
          <li>
            <strong>Enter your access code</strong>
            <p className="ml-6 mt-1">Type in the code from your confirmation email (e.g., <code className="bg-gray-100 px-1 rounded">ABC-XYZ-123</code>). The code is not case-sensitive.</p>
          </li>
          <li>
            <strong>Confirm linking</strong>
            <p className="ml-6 mt-1">Click &quot;Link Code&quot;. Your group registration will now be associated with your account.</p>
          </li>
          <li>
            <strong>Access the portal</strong>
            <p className="ml-6 mt-1">You&apos;ll be redirected to your Group Leader Dashboard where you can manage your group.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Linking Multiple Events</h3>
        <p>
          If you lead groups for multiple events, you can link additional access codes without creating a new account:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Sign in to your existing account</li>
          <li>In the sidebar, click <strong>&quot;Add New Code&quot;</strong></li>
          <li>Enter the new access code and click &quot;Link Code&quot;</li>
          <li>Switch between events using the event dropdown in the sidebar</li>
        </ol>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Note:</strong> Each access code can only be linked to one account. If you need
            to transfer a code to a different account, contact the event organizer.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Can&apos;t Find Your Access Code?</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li>Check your registration confirmation email (search &quot;ChiRho&quot; or &quot;access code&quot;)</li>
          <li>Check your spam/junk folder</li>
          <li>Contact the event organizer and provide your group name</li>
        </ul>
      </div>
    )
  },
  "portal-overview": {
    title: "Navigating the Leader Portal",
    content: (
      <div className="space-y-4">
        <p>
          The Group Leader Portal is your command center for managing everything related to your group&apos;s
          participation in an event. Once you&apos;ve linked your access code, you&apos;ll have access to a full
          dashboard with all the tools you need.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing the Portal</h3>
        <p>
          Sign in at <strong>chirhoevents.com/group-leader-login</strong> or from the main navigation.
          After signing in with a linked access code, you&apos;ll land on your dashboard automatically.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Sidebar Navigation</h3>
        <p>The sidebar on the left contains all portal sections:</p>
        <div className="space-y-3 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Dashboard</h4>
            <p className="text-sm text-gray-600 mt-1">
              An at-a-glance overview of your group. Shows your event name, group name, access code,
              total participant count, payment status, liability form progress, and safe environment certificates.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Payments</h4>
            <p className="text-sm text-gray-600 mt-1">
              View your full payment balance, make payments online via Stripe, download payment invoices,
              and see your complete transaction history.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Liability Forms</h4>
            <p className="text-sm text-gray-600 mt-1">
              Track form completion for every participant in your group. Resend form emails, download
              individual PDFs, and send bulk reminders to everyone who hasn&apos;t completed their form.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Participants</h4>
            <p className="text-sm text-gray-600 mt-1">
              View detailed information on all your participants. Filter by type (youth, chaperone, priest),
              search by name, and view medical and emergency contact details.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Certificates</h4>
            <p className="text-sm text-gray-600 mt-1">
              Upload and track Safe Environment certificates for your chaperones. See which certificates
              have been verified by the event organizer.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Housing</h4>
            <p className="text-sm text-gray-600 mt-1">
              Assign your participants to rooms and beds. Use auto-assign for quick setup or manually
              assign individuals to specific rooms.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Settings</h4>
            <p className="text-sm text-gray-600 mt-1">
              Manage your account profile, notification preferences, and linked access codes. Also
              includes a Help & Resources section with quick links.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Switching Between Events</h3>
        <p>
          If you manage groups for multiple events, use the event dropdown at the top of the sidebar
          to switch between them. All portal data updates to reflect the selected event.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Dashboard Overview Cards</h3>
        <p>Your main dashboard shows six summary cards:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Registration Overview</strong> — Event info, group name, access code, participant count, and an &quot;Edit Registration&quot; button</li>
          <li><strong>Payment Status</strong> — Total amount, amount paid, balance remaining, progress bar, and due date</li>
          <li><strong>Liability Forms</strong> — Completed vs. pending forms with a progress bar</li>
          <li><strong>Participants</strong> — Total participant count with a link to the full roster</li>
          <li><strong>Certificates</strong> — Uploaded, verified, and pending certificate counts</li>
          <li><strong>Quick Actions</strong> — Copy access code, contact organizers, download a summary</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>Tip:</strong> Bookmark <strong>chirhoevents.com/dashboard/group-leader</strong> for
            quick access to your portal any time.
          </p>
        </div>
      </div>
    )
  },
  "register-group": {
    title: "How to Register a Group",
    content: (
      <div className="space-y-4">
        <p>As a group leader, you&apos;ll register your parish, school, or youth group for events:</p>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Get your access code</strong>
            <p className="ml-6 mt-1">The event organizer will provide you with an access code for registration.</p>
          </li>
          <li>
            <strong>Create or sign in to your account</strong>
            <p className="ml-6 mt-1">Use the &quot;Group Leader&quot; sign-in option from the navigation menu.</p>
          </li>
          <li>
            <strong>Enter your group information</strong>
            <p className="ml-6 mt-1">Provide your group name, parish affiliation, and contact details.</p>
          </li>
          <li>
            <strong>Add participants</strong>
            <p className="ml-6 mt-1">Enter the names and details of youth, chaperones, and any clergy attending. If the event has a per-group participant limit, it will be shown in this section — a warning appears if your total exceeds the limit.</p>
          </li>
          <li>
            <strong>Complete payment</strong>
            <p className="ml-6 mt-1">Pay the required deposit or full amount to secure your registration.</p>
          </li>
          <li>
            <strong>Distribute liability form links</strong>
            <p className="ml-6 mt-1">Send the unique form links to participants and parents to complete before the event.</p>
          </li>
        </ol>
      </div>
    )
  },
  "liability-forms": {
    title: "Completing Liability Forms",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho uses three types of liability forms tailored to different participant roles:
        </p>
        <div className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4">
              <h4 className="font-semibold text-navy">Youth Forms</h4>
              <p className="text-sm text-gray-600 mt-1">
                For minors attending the event. Requires parent/guardian signature,
                medical information, emergency contacts, and photo release consent.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h4 className="font-semibold text-navy">Chaperone Forms</h4>
              <p className="text-sm text-gray-600 mt-1">
                For adult volunteers and chaperones. Includes safe environment certification
                verification, background check confirmation, and liability waiver.
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <h4 className="font-semibold text-navy">Clergy Forms</h4>
              <p className="text-sm text-gray-600 mt-1">
                For priests, deacons, and religious. Includes diocese verification,
                faculties confirmation, and contact information.
              </p>
            </CardContent>
          </Card>
        </div>
        <p className="mt-4">
          <strong>To complete a form:</strong> Click the unique link provided by your group leader
          or access the Poros portal directly. Fill out all required fields and sign electronically.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-8">How the Youth Under 18 Form Works (Two-Part Flow)</h3>
        <p>
          The Youth Under 18 form is split across two people. The youth (or whoever is registering
          them) fills out <strong>Part 1</strong> with basic info, and a parent or guardian fills
          out <strong>Part 2</strong> with medical, emergency, insurance, and signature information.
        </p>

        <div className="mt-4 space-y-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Part 1 — Youth Info + Parent Email</h4>
            <p className="text-sm text-gray-600 mt-1">
              Includes first &amp; last name, preferred name, date of birth, age (12–17), gender,
              t-shirt size, and the parent/guardian email address. As soon as Part 1 is submitted,
              a form record is <strong>saved to the database</strong> (marked incomplete) and an
              email is sent to the parent with a secure link to finish the form.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Part 2 — Parent Portion</h4>
            <p className="text-sm text-gray-600 mt-1">
              Medical conditions, medications, allergies, dietary restrictions, ADA accommodations,
              up to two emergency contacts, insurance details, and the parent&apos;s electronic
              signature. Part 2 is <strong>not saved on the server until the parent hits submit</strong> —
              anything they type into the form only lives in their browser until then. When they
              submit, the same form record is updated to <em>completed</em>, a Participant record is
              created, and confirmation emails go to both the parent and the group leader.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">What Happens If the Parent Never Finishes</h3>
        <p>
          The Part 1 record stays in the database — <strong>nothing is auto-deleted</strong>, even
          after the link expires. That means the youth&apos;s info is not lost if the parent
          doesn&apos;t respond right away, and the form can always be revived.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>
            <strong>Parent link expires after 7 days</strong> from the moment Part 1 was submitted.
            After that, opening the link shows a &quot;This link has expired — please contact your
            group leader to resend the form&quot; message.
          </li>
          <li>
            <strong>Wrong or mistyped email addresses aren&apos;t detected automatically.</strong>{" "}
            If the email address was invalid or landed in someone else&apos;s inbox, nothing in the
            app will surface a bounce — the form simply stays in the incomplete state until someone
            resends it.
          </li>
          <li>
            <strong>Nothing shows up on check-in until Part 2 is done.</strong> The participant
            won&apos;t have a QR code, medical info, or a signed liability form until the parent
            submits Part 2.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Resending the Parent Link</h3>
        <p>
          As a group leader, you can send a fresh email at any time from the{" "}
          <strong>Liability Forms</strong> tab of your leader portal:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Find the participant with the outstanding form</li>
          <li>Click <strong>Resend Email</strong> and enter the correct parent email address</li>
          <li>The parent receives a new link that&apos;s valid for <strong>30 days</strong></li>
        </ol>
        <p className="mt-2 text-sm text-gray-500">
          You can also send bulk reminders from the same tab to everyone whose Youth Under 18
          form is still incomplete.
        </p>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-6">
          <p className="text-sm">
            <strong>Good to know:</strong> Because the form record is preserved, resending after
            fixing a typo in the parent&apos;s email doesn&apos;t create a duplicate — the parent
            just gets a working link to the same form that was already started.
          </p>
        </div>
      </div>
    )
  },
  "pricing-setup": {
    title: "Setting Up Pricing & Registration",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events offers flexible pricing options to accommodate different event structures.
          Here&apos;s how to configure pricing for your event:
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Creating Pricing Tiers</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Navigate to your event settings</strong>
            <p className="ml-6 mt-1">Go to Events → Select your event → Pricing & Registration tab.</p>
          </li>
          <li>
            <strong>Add participant categories</strong>
            <p className="ml-6 mt-1">Create categories for Youth, Chaperones, Clergy, and any custom types you need.</p>
          </li>
          <li>
            <strong>Set base prices</strong>
            <p className="ml-6 mt-1">Enter the registration fee for each category. You can set different prices for on-campus vs. off-campus attendance.</p>
          </li>
          <li>
            <strong>Configure early bird pricing (optional)</strong>
            <p className="ml-6 mt-1">Offer discounted rates for registrations before a specific date to encourage early sign-ups.</p>
          </li>
          <li>
            <strong>Add late fees (optional)</strong>
            <p className="ml-6 mt-1">Set automatic late fees that apply after your registration deadline.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Full payment</strong> - Require full payment at registration</li>
          <li><strong>Deposit + balance</strong> - Collect a deposit now, balance due later</li>
          <li><strong>Pay later</strong> - Allow groups to register and pay by check</li>
          <li><strong>Payment plans</strong> - Split payments into installments</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Group Discounts</h3>
        <p>
          You can configure automatic discounts based on group size:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>10+ participants: 5% discount</li>
          <li>25+ participants: 10% discount</li>
          <li>50+ participants: 15% discount</li>
        </ul>
        <p className="mt-2 text-sm text-gray-500">
          These thresholds are customizable in your event settings.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Enable &quot;Pay Later&quot; for diocesan events where parishes
            typically pay by check. You can manually mark payments as received in the admin dashboard.
          </p>
        </div>
      </div>
    )
  },
  "manage-registrations": {
    title: "Managing Registrations & Payments",
    content: (
      <div className="space-y-4">
        <p>
          Once registrations start coming in, ChiRho provides powerful tools to manage
          participants and track payments.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Viewing Registrations</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Access the registration dashboard</strong>
            <p className="ml-6 mt-1">Go to Events → Select your event → Registrations tab.</p>
          </li>
          <li>
            <strong>Filter and search</strong>
            <p className="ml-6 mt-1">Use filters to view by group, payment status, form completion, or participant type.</p>
          </li>
          <li>
            <strong>View individual details</strong>
            <p className="ml-6 mt-1">Click on any registration to see full details, payment history, and form status.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Processing Payments</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Credit card payments</strong> - Processed automatically via Stripe</li>
          <li><strong>Check payments</strong> - Mark as &quot;Paid by Check&quot; and enter check number</li>
          <li><strong>Cash payments</strong> - Record cash payments with receipt number</li>
          <li><strong>Scholarships</strong> - Apply partial or full scholarships to registrations</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Balances</h3>
        <p>For each registration, you can:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View total amount due vs. amount paid</li>
          <li>Send payment reminder emails</li>
          <li>Apply late fees manually or automatically</li>
          <li>Issue partial or full refunds</li>
          <li>Generate payment receipts</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Email Notifications</h3>
        <p>ChiRho automatically sends emails for:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Registration confirmation</li>
          <li>Payment received</li>
          <li>Payment reminders (configurable)</li>
          <li>Form completion reminders</li>
          <li>Event updates (when you send them)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Exporting Data</h3>
        <p>
          Export registration data to CSV or Excel for external processing. You can export:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Full registration list with all details</li>
          <li>Payment summary report</li>
          <li>Contact list for group leaders</li>
          <li>Participant roster by group</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Set up automatic payment reminders 2 weeks before your
            event to ensure all balances are collected in time.
          </p>
        </div>
      </div>
    )
  },
  "poros-enable": {
    title: "Enabling Poros for an Event",
    content: (
      <div className="space-y-4">
        <p>
          <strong>Poros</strong> (Greek: &quot;Gateway&quot;) is ChiRho&apos;s event coordination portal. It is much
          more than a housing tool — it is where you manage nametag generation, staff assignments,
          seating, small groups, meal colors, confessions scheduling, adoration, the public portal,
          and more. Most events will use Poros even if they have no on-campus housing.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How to Enable Poros on an Event</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Open the event&apos;s edit page</strong>
            <p className="ml-6 mt-1">Go to <strong>Admin Dashboard → Events → [Your Event] → Edit</strong>.</p>
          </li>
          <li>
            <strong>Navigate to Step 3: Features &amp; Modules</strong>
            <p className="ml-6 mt-1">Scroll to the <strong>Poros Portal</strong> section.</p>
          </li>
          <li>
            <strong>Check &quot;Enable Poros Portal&quot;</strong>
            <p className="ml-6 mt-1">This master toggle activates the Poros portal for this event. It will now appear under <strong>Admin → Poros</strong> in the sidebar.</p>
          </li>
          <li>
            <strong>Optionally enable Housing</strong>
            <p className="ml-6 mt-1">If your event includes on-site accommodations, also check <strong>Enable Housing Management</strong>. Then choose whether to allow On-Campus and/or Off-Campus housing and set capacity limits.</p>
          </li>
          <li>
            <strong>Save the event</strong>
            <p className="ml-6 mt-1">Click <strong>Save</strong> at the bottom of the form. Your event is now ready in Poros.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">What Poros Includes (Beyond Housing)</h3>
        <p>Once Poros is enabled, open it from <strong>Admin → Poros → [Your Event]</strong>. Inside the Poros portal you can toggle individual features on or off from the <strong>Settings</strong> tab:</p>
        <div className="space-y-3 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Nametag Generation</h4>
            <p className="text-sm text-gray-600 mt-1">Print or export nametags/badges for all participants. Always available when Poros is enabled — no sub-toggle required.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Staff Management</h4>
            <p className="text-sm text-gray-600 mt-1">View and manage all staff and volunteer registrations. This is available any time Poros is enabled, regardless of housing settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Housing</h4>
            <p className="text-sm text-gray-600 mt-1">Assign participants to rooms and beds. Enable with the <strong>Housing Management</strong> sub-toggle on the edit event page, or from Poros Settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Seating Assignments</h4>
            <p className="text-sm text-gray-600 mt-1">Assign groups or individuals to seating sections. Toggle on from Poros Settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Small Groups</h4>
            <p className="text-sm text-gray-600 mt-1">Organize participants into small faith-sharing groups. Toggle on from Poros Settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Meal Colors</h4>
            <p className="text-sm text-gray-600 mt-1">Assign color-coded meal groups for dining hall flow. Toggle on from Poros Settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Confessions &amp; Adoration</h4>
            <p className="text-sm text-gray-600 mt-1">Coordinate confession schedules and adoration chapel assignments. Toggle on from Poros Settings.</p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Public Poros Portal</h4>
            <p className="text-sm text-gray-600 mt-1">A read-only portal that participants can access to see their housing, small group, seating, and schedule info. Toggle on from Poros Settings.</p>
          </div>
        </div>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-6">
          <p className="text-sm">
            <strong>Important:</strong> You must run the <code>add_poros_enabled.sql</code> migration
            on your database if you created events before this feature was added. The migration
            auto-enables Poros for any event that already had housing, seating, or the public portal
            turned on.
          </p>
        </div>
      </div>
    )
  },
  "poros-portal": {
    title: "Using Poros Portal for Housing",
    content: (
      <div className="space-y-4">
        <p>
          <strong>Poros</strong> (Greek: Πόρος, meaning &quot;Gateway&quot;) is ChiRho&apos;s housing management
          system. It provides an intuitive drag-and-drop interface for assigning participants to rooms.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Setting Up Housing</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Navigate to Poros</strong>
            <p className="ml-6 mt-1">Go to Events → Select your event → Housing (Poros) tab.</p>
          </li>
          <li>
            <strong>Create buildings</strong>
            <p className="ml-6 mt-1">Add your venue&apos;s buildings (e.g., &quot;Dormitory A&quot;, &quot;Conference Center&quot;).</p>
          </li>
          <li>
            <strong>Add floors and rooms</strong>
            <p className="ml-6 mt-1">For each building, add floors and individual rooms with bed counts.</p>
          </li>
          <li>
            <strong>Set room types</strong>
            <p className="ml-6 mt-1">Mark rooms as Male, Female, Clergy, ADA-accessible, or Staff-only.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Assigning Participants</h3>
        <p>Poros offers two ways to assign housing:</p>

        <div className="mt-4 space-y-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Drag-and-Drop</h4>
            <p className="text-sm text-gray-600 mt-1">
              View unassigned participants on the left panel. Drag them to rooms on the right.
              The system will warn you about gender mismatches or capacity issues.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Auto-Assignment</h4>
            <p className="text-sm text-gray-600 mt-1">
              Click &quot;Auto-Assign&quot; to let Poros recommend assignments based on group,
              gender, and special requirements. Review and adjust as needed.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Housing Rules</h3>
        <p>Poros automatically enforces:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Gender separation (youth rooms)</li>
          <li>Clergy in designated rooms only</li>
          <li>Chaperone ratio requirements</li>
          <li>ADA room assignments for flagged participants</li>
          <li>Group members staying together when possible</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Roommate Requests</h3>
        <p>
          Participants can request roommates during registration. Poros highlights these
          requests and makes it easy to accommodate them when assigning rooms.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Printing Housing Lists</h3>
        <p>Generate printable reports including:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Master housing roster (all assignments)</li>
          <li>Building-by-building lists</li>
          <li>Room door signs with occupant names</li>
          <li>Group leader housing summaries</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Complete housing assignments at least 48 hours before
            your event. This gives you time to print materials and handle last-minute changes.
          </p>
        </div>
      </div>
    )
  },
  "salve-checkin": {
    title: "Using SALVE for Check-In",
    content: (
      <div className="space-y-4">
        <p>
          <strong>SALVE</strong> (Latin for &quot;Greetings&quot;) is ChiRho&apos;s check-in system designed
          for fast, efficient event arrivals. It supports QR code scanning, name tag printing,
          and welcome packet distribution.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Where Things Live</h3>
        <div className="space-y-4 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">SALVE page (admin dashboard)</h4>
            <p className="text-sm text-gray-600 mt-1">
              Go to SALVE Check-In in the sidebar (or Events → Select your event → SALVE Check-In tab →
              Open SALVE). This is where you set things up and manage them: edit welcome packets, design
              name tags, reprint badges, view attendance, see the check-in dashboard, and change SALVE
              settings. You can&apos;t check anyone in from here.
            </p>
          </div>
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Check-In Portal</h4>
            <p className="text-sm text-gray-600 mt-1">
              All check-in happens in the dedicated check-in portal. Open it from the SALVE page with
              <strong> Open Check-In Portal</strong> on each check-in station&apos;s device. Staff with the
              SALVE User role can use the portal without access to the rest of the dashboard.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Check-In Modes</h3>
        <p>
          For events with group registration, choose how groups are checked in under
          <strong> SALVE page → SALVE Settings → Check-in mode</strong>. Org admins, event managers and
          SALVE coordinators can change it. Individual registrations are always checked in one person at a time.
        </p>
        <div className="grid md:grid-cols-2 gap-4 mt-4">
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">Group check-in (default)</h4>
            <ul className="list-disc list-inside space-y-1 text-sm text-gray-600 mt-2">
              <li>The group leader checks in the whole group at once</li>
              <li>Scan the group&apos;s QR code or search by group, leader, or access code</li>
              <li>Tick who has arrived and add a note for anyone arriving later</li>
              <li>Print the group welcome packet (with the balance and invoice, if turned on) and everyone&apos;s name tags</li>
            </ul>
          </div>
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">Individual check-in</h4>
            <ul className="list-disc list-inside space-y-1 text-sm text-gray-600 mt-2">
              <li>Each participant checks in on their own</li>
              <li>Scan the participant&apos;s personal QR code or search their name</li>
              <li>Print just that person&apos;s name tag</li>
              <li>The group&apos;s balance, housing summary and welcome packet are not shown at the table</li>
              <li>Scanning a group QR code lists that group&apos;s participants to pick from</li>
            </ul>
          </div>
        </div>
        <div className="bg-beige p-4 rounded-lg mt-4">
          <p className="text-sm">
            <strong>💡 Using individual check-in?</strong> Group welcome packets include the group&apos;s
            finances, so they aren&apos;t printed at the table. Pre-print them from the SALVE page → Edit
            Packets and hand them to group leaders separately.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Before the Event</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Choose a check-in mode</strong>
            <p className="ml-6 mt-1">Open the SALVE page and pick group or individual check-in under SALVE Settings.</p>
          </li>
          <li>
            <strong>Configure name tag templates</strong>
            <p className="ml-6 mt-1">Customize what information appears on name tags (name, group, participant type).</p>
          </li>
          <li>
            <strong>Set up welcome packets</strong>
            <p className="ml-6 mt-1">Choose what goes in each packet (schedule, roster, housing, invoice) and add any inserts.</p>
          </li>
          <li>
            <strong>Set up check-in stations</strong>
            <p className="ml-6 mt-1">Give check-in staff the SALVE User role and open the check-in portal on each station.</p>
          </li>
          <li>
            <strong>Test your equipment</strong>
            <p className="ml-6 mt-1">Ensure cameras or barcode scanners and label printers (4x6 format) are working properly.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">During Check-In</h3>
        <div className="space-y-4 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">QR Code Scanning</h4>
            <p className="text-sm text-gray-600 mt-1">
              The portal scans both group QR codes (the group&apos;s access code) and personal participant
              QR codes. Each participant gets a personal QR code once their liability form is complete,
              and it is printed on their name tag. Scan a code to pull up their information and check
              form and payment status.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Manual Lookup</h4>
            <p className="text-sm text-gray-600 mt-1">
              Search by name, email, group, or access code for anyone without their QR code.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Name Tag Printing</h4>
            <p className="text-sm text-gray-600 mt-1">
              Print name tags on-demand using 4x6 thermal label printers. Tags include the
              participant&apos;s name, group, and any dietary/medical flags. Lost a badge? Use Reprint
              Badge in the portal or on the SALVE page.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Undo a Check-In</h4>
            <p className="text-sm text-gray-600 mt-1">
              Checked in the wrong person? Use Undo Check-in on the success screen right away.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Check-In Verification</h3>
        <p>SALVE automatically verifies:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>✅ Liability form completed and signed</li>
          <li>✅ Payment status (paid in full or approved balance)</li>
          <li>✅ Safe environment certification (for adults)</li>
          <li>✅ Housing assignment</li>
        </ul>
        <p className="mt-2 text-sm text-red-600">
          ⚠️ Incomplete items are highlighted in red. Staff can override with supervisor approval.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Welcome Packets</h3>
        <p>
          Print welcome packets that include:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Event schedule</li>
          <li>Housing assignment and room location</li>
          <li>Meal ticket (if applicable)</li>
          <li>Emergency contact information</li>
          <li>Campus map</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Real-Time Dashboard</h3>
        <p>
          Monitor check-in progress with live statistics:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Total checked in vs. expected</li>
          <li>Check-ins by group</li>
          <li>Missing participants</li>
          <li>Average check-in time</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Set up multiple check-in stations for large events—one
            for groups with complete paperwork, another for those needing to resolve issues.
          </p>
        </div>
      </div>
    )
  },
  "vendor-leads-admin": {
    title: "Vendor Lead Retrieval",
    content: (
      <div className="space-y-4">
        <p>
          Lead retrieval lets approved vendors scan attendees&apos; name badges at their booth, take notes,
          and follow up after the event, all through ChiRho so attendee contact details stay protected.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Turning It On</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to your event&apos;s <strong>Vendors</strong> page and click <strong>Lead Retrieval</strong></li>
          <li>Turn on <strong>Let vendors scan badges for leads</strong></li>
          <li>Optionally share phone numbers and/or parish and group with vendors. Name and email are always shared</li>
        </ol>
        <p>
          Approved vendors then see a Lead Retrieval card in their vendor portal. Badges need QR codes, so make sure
          your name tag template shows them.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How Attendee Info Is Protected</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Scanning a badge at a booth counts as the attendee&apos;s consent to be contacted by that vendor</li>
          <li>Minors&apos; own contact info is never stored or shared. Their lead shows the group leader (or, for an individual registration, the registration contact)</li>
          <li>Vendor emails go to the leader, asking them to pass the message on to the family</li>
          <li>Vendor emails come from a dedicated vendors@chirhoevents.com sender, never your event or Poros addresses, and replies go to the vendor</li>
          <li>Every email has an unsubscribe link, and vendors can only email until 30 days after the event</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Seeing Everything</h3>
        <p>The Lead Retrieval page shows:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Totals and a per-vendor breakdown (leads, minors, messages, emails sent)</li>
          <li>Every message vendors sent, with the full text</li>
          <li>Every lead, with tags and notes, and an <strong>Export All Leads</strong> CSV</li>
        </ul>
        <p>
          The <strong>Master Event Report</strong> PDF also includes Vendor Leads and Vendor Lead Emails sections,
          so it&apos;s all part of your final event record.
        </p>
      </div>
    )
  },

  "rapha-medical": {
    title: "Using Rapha for Medical Info",
    content: (
      <div className="space-y-4">
        <p>
          <strong>Rapha</strong> (Greek: Ραφά, meaning &quot;To Heal&quot;) is ChiRho&apos;s secure medical
          information system. It provides instant access to participant health data for
          authorized staff during emergencies.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Medical Information</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Navigate to Rapha</strong>
            <p className="ml-6 mt-1">Go to Events → Select your event → Medical (Rapha) tab.</p>
          </li>
          <li>
            <strong>Search for a participant</strong>
            <p className="ml-6 mt-1">Enter the participant&apos;s name or scan their QR code for instant lookup.</p>
          </li>
          <li>
            <strong>View medical details</strong>
            <p className="ml-6 mt-1">See allergies, medications, conditions, and emergency contacts.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Medical Information Displayed</h3>
        <p>For each participant, Rapha shows:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Allergies</strong> - Food, medication, environmental (highlighted in red)</li>
          <li><strong>Current medications</strong> - Name, dosage, frequency</li>
          <li><strong>Medical conditions</strong> - Asthma, diabetes, epilepsy, etc.</li>
          <li><strong>Dietary restrictions</strong> - Vegetarian, gluten-free, kosher, etc.</li>
          <li><strong>Emergency contacts</strong> - Primary and secondary with phone numbers</li>
          <li><strong>Insurance information</strong> - Policy number and provider</li>
          <li><strong>Physician contact</strong> - Name and phone number</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Allergy Alerts</h3>
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 mt-2">
          <p className="text-sm text-red-800">
            <strong>🚨 Critical allergies are prominently displayed in red</strong> at the top
            of each participant&apos;s profile. This includes life-threatening allergies like
            peanuts, shellfish, bee stings, and medication allergies.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Medical Incident Tracking</h3>
        <p>
          Document medical incidents during your event:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Click &quot;Log Incident&quot; on any participant&apos;s profile</li>
          <li>Enter the date, time, and description of the incident</li>
          <li>Document any treatment provided</li>
          <li>Note if parents/guardians were contacted</li>
          <li>Mark follow-up actions required</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Quick-Scan for Emergencies</h3>
        <p>
          In an emergency, use the Quick-Scan feature:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Scan participant&apos;s name tag QR code</li>
          <li>Instantly displays critical medical info and emergency contacts</li>
          <li>One-tap to call emergency contact</li>
          <li>Print medical summary for EMTs</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Privacy & Security</h3>
        <p>
          Rapha takes medical data privacy seriously:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Access restricted to authorized medical staff only</li>
          <li>All access is logged and auditable</li>
          <li>Data encrypted at rest and in transit</li>
          <li>HIPAA-compliant data handling practices</li>
          <li>Automatic session timeout after inactivity</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Brief your medical staff on Rapha before the event.
            Run a practice drill to ensure everyone knows how to quickly access participant
            information in an emergency.
          </p>
        </div>
      </div>
    )
  },
  "pizza-fundraiser": {
    title: "Pizza Fundraiser (Order Add-On)",
    content: (
      <div className="space-y-4">
        <p>
          <strong>Pizza Fundraiser</strong> lets registered groups order pizza for their whole group
          from the Group Leader Portal. It is an add-on to an event you already have, so only groups
          registered for that event can order. It works for your own fundraiser or for another
          school or ministry, because you choose how the money is collected.
        </p>

        <div className="bg-beige p-4 rounded-lg">
          <p className="text-sm">
            <strong>Pizza money stays separate.</strong> Pizza payments are never added to a group&apos;s
            registration balance, late fees or registration revenue. They show up as their own
            &quot;Pizza Fundraiser&quot; line in the Financial Report.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Turning It On</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Open the event</strong>
            <p className="ml-6 mt-1">Go to Events → select your event → <strong>Pizza Fundraiser</strong>.</p>
          </li>
          <li>
            <strong>Fill in the basics</strong>
            <p className="ml-6 mt-1">
              Title, a note for groups (for example who the fundraiser supports), pickup or delivery
              information, and the standard price per pizza.
            </p>
          </li>
          <li>
            <strong>Add flavors</strong>
            <p className="ml-6 mt-1">
              Add flavors such as Cheese and Pepperoni. A flavor can have its own price; leave it blank to
              use the standard price. Uncheck &quot;Available&quot; to hide a flavor without losing past orders.
            </p>
          </li>
          <li>
            <strong>Set an order deadline (optional)</strong>
            <p className="ml-6 mt-1">
              After the deadline groups can still see their order but cannot change it. The deadline is
              shown in the event&apos;s time zone.
            </p>
          </li>
          <li>
            <strong>Choose how groups can pay</strong>
            <p className="ml-6 mt-1">You can turn on any mix of the options below.</p>
          </li>
          <li>
            <strong>Switch it on and save</strong>
            <p className="ml-6 mt-1">
              You need at least one flavor, a price, and one payment option before it can be turned on.
              Until then you can save a draft.
            </p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Pay now by card</strong> - the group pays through Stripe on the spot and is marked paid automatically. Your connected Stripe account receives the money.</li>
          <li><strong>Pay elsewhere (link)</strong> - the group is sent to a link you provide, such as another school&apos;s own payment page. You mark the order paid once you have confirmed it.</li>
          <li><strong>Pay later (cash or check)</strong> - the group pays you at pickup or by check. You mark the order paid when you receive it.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Automatic Reminder</h3>
        <p>
          If you set a deadline, you can choose to send <strong>one automatic reminder</strong> 1, 2, 3, 5
          or 7 days before it. Groups that have not ordered are invited to order, and groups with an
          unpaid order are reminded to pay. Changing the deadline resets the reminder. You can also send
          reminders yourself at any time from the orders list.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Orders</h3>
        <p>On the same page, the orders section shows every group&apos;s order with totals for pizzas, money collected, still owed and how many are picked up. You can:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Add or change a group&apos;s order</strong> - for example when a group leader calls to ask for a change. Optionally email them the updated confirmation.</li>
          <li><strong>Mark paid or unpaid</strong> - for cash, check and outside-link payments. Card payments can&apos;t be marked unpaid; refund them instead.</li>
          <li><strong>Answer change requests</strong> - once an order is paid or the deadline has passed, group leaders can send you a change request. These are highlighted; edit the order and the request clears.</li>
          <li><strong>Refund a card payment</strong> - use the Refund button for a full or partial refund. The refund goes back to the card and the pizza total updates.</li>
          <li><strong>Remind groups</strong> - email groups that have not ordered, or have not paid.</li>
          <li><strong>Add private notes</strong> to any order.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Reports</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>CSV downloads</strong> - all orders, unpaid orders, groups that have not ordered, and pizzas by flavor.</li>
          <li><strong>Per group</strong> - each group&apos;s registration page has a Pizza Fundraiser card with its order, payment status and a print link for that group&apos;s slip.</li>
          <li><strong>Financial Report</strong> - a separate Pizza Fundraiser section shows collected (after refunds), by card / link / pay later, outstanding and refunded.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Putting Someone in Charge of Pizza</h3>
        <p>
          You can give one person access to pizza only. Invite them under Settings → Team and choose the
          role <strong>Pizza Coordinator</strong>. They never see registrations, payments or other event
          settings. See <strong>Pizza Coordinator: Pack &amp; Pickup</strong> for what they can do.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Set the deadline a few days before you place your pizzeria order,
            then use the &quot;Pizzas by flavor&quot; totals as your order sheet.
          </p>
        </div>
      </div>
    )
  },
  "pizza-coordinator": {
    title: "Pizza Coordinator: Pack & Pickup",
    content: (
      <div className="space-y-4">
        <p>
          The <strong>Pizza Coordinator</strong> is a limited role for the person in charge of pizza on
          event day. They only see the pizza section: no registrations, payments or event settings.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Setting Up the Person</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>An Organization Admin goes to Settings → Team → Invite Member.</li>
          <li>Enter their email and choose the role <strong>Pizza Coordinator</strong>.</li>
          <li>They accept the invitation and sign in. They land on the pizza page automatically.</li>
        </ol>
        <p className="text-sm text-gray-600">
          Organization Admins, Event Managers and Finance Managers can use the same screens too.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Pack &amp; Pickup (No Printing Needed)</h3>
        <p>
          Choose the event and tap <strong>Pack &amp; pickup</strong>. It works well on a phone or tablet.
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Tabs</strong> - To pack, Ready for pickup, Picked up, and All, each with a count. A progress bar shows how many orders are picked up.</li>
          <li><strong>Each order</strong> shows the group, leader phone, pizzas by flavor, and whether it is <em>Paid</em> or <em>Owes $X</em>.</li>
          <li><strong>Packed</strong> - tap it as you fill each group&apos;s boxes. The order moves to Ready for pickup.</li>
          <li><strong>Picked up</strong> - tap it when the group collects. The time is recorded.</li>
          <li><strong>Mark $X paid</strong> - for a group paying cash or check at pickup. Orders paid by card show Paid already.</li>
          <li><strong>Undo</strong> - every step can be undone if you tap the wrong group.</li>
          <li><strong>Search</strong> - type a group, parish or leader name to find an order fast.</li>
        </ul>
        <p className="text-sm text-gray-600">
          If an order is changed after it was packed, it moves back to &quot;To pack&quot; so the boxes match.
          Cancelled and fully refunded orders are left out of the list.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Printing Is Optional</h3>
        <p>If you prefer paper, use <strong>Print pack list</strong>. You can print:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Pack list</strong> - one table with every group, a checkbox, a column per flavor, the total, and what each group owes (or PAID).</li>
          <li><strong>Group slips</strong> - one slip per group to tape to its boxes.</li>
          <li><strong>Totals</strong> - pizzas per flavor, for the pizzeria.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Other Things the Coordinator Can Do</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>See all orders and totals, and download the CSV reports</li>
          <li>Enter or change a group&apos;s order when a leader asks</li>
          <li>Mark orders paid or unpaid, and send payment reminders</li>
        </ul>
        <p className="text-sm text-gray-600">
          Changing prices, flavors and payment options, and issuing card refunds, stay with your
          organization admins.
        </p>
      </div>
    )
  },
  "reports": {
    title: "Generating Reports",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events provides comprehensive reporting tools to help you track registrations,
          payments, and event logistics. All reports can be exported to Excel or CSV.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Available Reports</h3>

        <div className="space-y-4 mt-4">
          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">📊 Registration Summary</h4>
            <p className="text-sm text-gray-600 mt-1">
              Overview of all registrations by status (confirmed, pending, cancelled).
              Includes participant counts by type and group breakdowns.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">💰 Financial Report</h4>
            <p className="text-sm text-gray-600 mt-1">
              Complete payment tracking including total revenue, outstanding balances,
              refunds issued, and payment method breakdown.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">🏠 Housing Roster</h4>
            <p className="text-sm text-gray-600 mt-1">
              Room assignments by building, floor, and room. Includes occupancy rates
              and unassigned participant lists.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">🍽️ Dietary Restrictions</h4>
            <p className="text-sm text-gray-600 mt-1">
              List of all dietary restrictions and allergies for meal planning.
              Grouped by restriction type with participant counts.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">🏥 Medical Summary</h4>
            <p className="text-sm text-gray-600 mt-1">
              Overview of medical conditions and allergies (names redacted for privacy).
              Useful for medical staff preparation.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">✅ Form Completion Status</h4>
            <p className="text-sm text-gray-600 mt-1">
              Track which participants have completed their liability forms.
              Filter by group to follow up with group leaders.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">🛡️ Safe Environment Compliance</h4>
            <p className="text-sm text-gray-600 mt-1">
              Status of safe environment certifications for all adult participants.
              Highlights expired or missing certifications.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h4 className="font-semibold text-navy">📋 Attendance Report</h4>
            <p className="text-sm text-gray-600 mt-1">
              Check-in status for all participants. Shows who has arrived,
              who is missing, and check-in timestamps.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Generating Reports</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>Go to Events → Select your event → Reports tab</li>
          <li>Choose the report type you need</li>
          <li>Apply any filters (date range, groups, status)</li>
          <li>Click &quot;Generate Report&quot;</li>
          <li>View on screen or export to Excel/CSV</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Scheduled Reports</h3>
        <p>
          Set up automatic reports to be emailed to your team:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Daily registration summary</li>
          <li>Weekly payment status update</li>
          <li>Form completion reminders</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Generate your dietary restrictions report at least
            one week before the event and share it with your catering team.
          </p>
        </div>
      </div>
    )
  },
  "team": {
    title: "Managing Your Team",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho allows you to invite team members to help manage your events. Each team
          member can be assigned specific roles with different permission levels.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Inviting Team Members</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Go to Organization Settings</strong>
            <p className="ml-6 mt-1">Click your organization name → Team Members.</p>
          </li>
          <li>
            <strong>Click &quot;Invite Member&quot;</strong>
            <p className="ml-6 mt-1">Enter their email address and select a role.</p>
          </li>
          <li>
            <strong>They receive an invitation</strong>
            <p className="ml-6 mt-1">The invited person will receive an email to create their account.</p>
          </li>
          <li>
            <strong>Assign to specific events (optional)</strong>
            <p className="ml-6 mt-1">Limit their access to specific events or grant organization-wide access.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Role Types</h3>
        <div className="overflow-x-auto mt-4">
          <table className="w-full border-collapse border border-gray-200">
            <thead className="bg-navy text-white">
              <tr>
                <th className="border border-gray-200 p-3 text-left">Role</th>
                <th className="border border-gray-200 p-3 text-left">Permissions</th>
              </tr>
            </thead>
            <tbody className="text-gray-600">
              <tr>
                <td className="border p-3 font-semibold">Organization Admin</td>
                <td className="border p-3">Full access to everything: billing, team management, all events</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Event Manager</td>
                <td className="border p-3">Create and manage events, view registrations, manage housing</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Registration Staff</td>
                <td className="border p-3">View and edit registrations, process payments, send emails</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Check-In Staff</td>
                <td className="border p-3">Access SALVE check-in, print name tags, view participant info</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Medical Staff</td>
                <td className="border p-3">Access Rapha medical information, log incidents</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Housing Staff</td>
                <td className="border p-3">Manage Poros housing assignments, view rosters</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">Pizza Coordinator</td>
                <td className="border p-3">Pizza fundraiser only: see orders, pack and hand out pizzas, mark orders paid. No access to registrations or other settings</td>
              </tr>
              <tr>
                <td className="border p-3 font-semibold">View Only</td>
                <td className="border p-3">Read-only access to registrations and reports</td>
              </tr>
            </tbody>
          </table>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Existing Members</h3>
        <p>For each team member, you can:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Change their role</li>
          <li>Add or remove event access</li>
          <li>Temporarily disable their account</li>
          <li>Remove them from your organization</li>
          <li>View their activity log</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Best Practices</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li>Follow the principle of least privilege—only grant permissions that are needed</li>
          <li>Have at least two Organization Admins for backup</li>
          <li>Remove access promptly when team members leave</li>
          <li>Use event-specific access for temporary volunteers</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Create a &quot;Check-In Staff&quot; role for event-day
            volunteers. They&apos;ll have just enough access to help with arrivals without
            seeing sensitive financial or medical data.
          </p>
        </div>
      </div>
    )
  },
  "payments": {
    title: "Making Payments",
    content: (
      <div className="space-y-4">
        <p>
          As a group leader, you&apos;re responsible for collecting and submitting payment for your
          group&apos;s registration. Here&apos;s everything you need to know about the payment process.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Options</h3>
        <div className="space-y-4 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Credit/Debit Card</h4>
            <p className="text-sm text-gray-600 mt-1">
              Pay instantly online using Visa, Mastercard, American Express, or Discover.
              Processed securely through Stripe.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Check</h4>
            <p className="text-sm text-gray-600 mt-1">
              Select &quot;Pay by Check&quot; during registration. Mail your check to the address
              provided, referencing your group name and access code.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Bank Transfer (ACH)</h4>
            <p className="text-sm text-gray-600 mt-1">
              For larger payments, ACH bank transfers may be available. Contact the
              event organizer for wire transfer instructions.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Schedule</h3>
        <p>Most events follow this payment structure:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Deposit</strong> - Due at registration (typically 25-50% of total)</li>
          <li><strong>Balance</strong> - Due 2-4 weeks before the event</li>
          <li><strong>Late fees</strong> - May apply after the balance due date</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Viewing Your Balance</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>Sign in to your Group Leader account</li>
          <li>Navigate to your group&apos;s registration</li>
          <li>View the Payment Summary showing:
            <ul className="list-disc list-inside ml-6 mt-1">
              <li>Total registration cost</li>
              <li>Payments received</li>
              <li>Current balance due</li>
              <li>Payment due date</li>
            </ul>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Making Additional Payments</h3>
        <p>
          If you need to make additional payments after your initial deposit:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Sign in to your account</li>
          <li>Go to your group&apos;s registration</li>
          <li>Click &quot;Make Payment&quot;</li>
          <li>Enter the amount (or select &quot;Pay Full Balance&quot;)</li>
          <li>Complete the payment</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Receipts</h3>
        <p>
          Receipts are automatically emailed after each payment. You can also download
          receipts from your account at any time for your parish records.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> If your parish needs to pay by check, register early
            to allow time for check processing. Most events require payment to clear before
            the balance due date.
          </p>
        </div>
      </div>
    )
  },
  "manage-participants": {
    title: "Managing Your Participants",
    content: (
      <div className="space-y-4">
        <p>
          As a group leader, you can add, edit, and manage your group&apos;s participants at any
          time before the registration deadline.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Adding Participants</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Sign in to your Group Leader account</strong>
            <p className="ml-6 mt-1">Use the same email you registered with.</p>
          </li>
          <li>
            <strong>Go to your group&apos;s registration</strong>
            <p className="ml-6 mt-1">Select the event and click on your group.</p>
          </li>
          <li>
            <strong>Click &quot;Add Participant&quot;</strong>
            <p className="ml-6 mt-1">Choose the participant type: Youth, Chaperone, or Clergy.</p>
          </li>
          <li>
            <strong>Enter their information</strong>
            <p className="ml-6 mt-1">First name, last name, email, date of birth, and any required details.</p>
          </li>
          <li>
            <strong>Save and continue</strong>
            <p className="ml-6 mt-1">The participant will receive their liability form link via email.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Editing Participant Information</h3>
        <p>
          Click on any participant&apos;s name to update their information. You can change:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Contact information</li>
          <li>Emergency contacts</li>
          <li>T-shirt size</li>
          <li>Special accommodations</li>
          <li>Roommate requests</li>
        </ul>
        <p className="mt-2 text-sm text-gray-500">
          Note: Some information (like medical details) can only be updated by the participant
          through their liability form.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Removing Participants</h3>
        <p>
          To remove a participant from your group:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Find the participant in your roster</li>
          <li>Click the &quot;Remove&quot; button</li>
          <li>Confirm the removal</li>
        </ol>
        <p className="mt-2 text-sm text-red-600">
          ⚠️ Refund policies vary by event. Contact the event organizer about refunds for
          removed participants.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Tracking Form Completion</h3>
        <p>
          Your participant roster shows the status of each person&apos;s liability form:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>✅ <span className="text-green-600">Complete</span> - Form submitted and signed</li>
          <li>⏳ <span className="text-yellow-600">In Progress</span> - Form started but not finished</li>
          <li>❌ <span className="text-red-600">Not Started</span> - Form link sent but not opened</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Resending Form Links</h3>
        <p>
          If a participant hasn&apos;t received their form link or needs it resent:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Find the participant in your roster</li>
          <li>Click &quot;Resend Form Link&quot;</li>
          <li>Verify their email address is correct</li>
          <li>Click &quot;Send&quot;</li>
        </ol>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Send regular reminders to your group about completing
            their forms. Set a deadline at least one week before the event to allow time for
            any issues.
          </p>
        </div>
      </div>
    )
  },
  "portal-housing": {
    title: "Housing Assignments",
    content: (
      <div className="space-y-4">
        <p>
          The Housing section of the Group Leader Portal lets you assign your participants to rooms
          and beds at the event venue—directly from your account without waiting for the organizer.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Housing</h3>
        <p>
          Click <strong>Housing</strong> in the sidebar of your Group Leader Portal. You&apos;ll see a
          list of available buildings and rooms, along with your unassigned participants.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Assigning Participants Manually</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Browse available rooms</strong>
            <p className="ml-6 mt-1">Rooms are grouped by building. Each room shows its capacity, current occupancy, and available beds.</p>
          </li>
          <li>
            <strong>Select a room</strong>
            <p className="ml-6 mt-1">Click on a room to expand it and see individual beds (labeled A, B, C, etc.).</p>
          </li>
          <li>
            <strong>Assign a participant</strong>
            <p className="ml-6 mt-1">Click an empty bed slot and select the participant you want to assign from the dropdown.</p>
          </li>
          <li>
            <strong>Repeat for all participants</strong>
            <p className="ml-6 mt-1">Continue assigning until all your participants have a room and bed assignment.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Auto-Assign</h3>
        <p>
          Don&apos;t want to assign rooms manually? Use the <strong>Auto-Assign</strong> button to let
          the system place your participants into available rooms automatically. The system respects
          gender separation and room capacity limits.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Submitting Your Assignments</h3>
        <p>
          Once you&apos;re satisfied with your assignments, click <strong>Submit Housing</strong>. This
          finalizes your selections and notifies the event organizer.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">When Housing Is Locked</h3>
        <p>
          After the housing deadline, the organizer may lock housing to prevent further changes.
          If you need to make a change after housing is locked:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Click <strong>Request Unlock</strong> in the Housing section</li>
          <li>Describe why you need to make changes</li>
          <li>The organizer will review and unlock if appropriate</li>
        </ol>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Important:</strong> Housing assignments must be completed before the deadline
            set by the event organizer. Check your event&apos;s details for the specific date.
          </p>
        </div>
      </div>
    )
  },
  "portal-certificates": {
    title: "Managing Certificates",
    content: (
      <div className="space-y-4">
        <p>
          All adult chaperones attending Catholic youth events are typically required to have a current
          Safe Environment certificate. The Certificates section of the portal lets you upload and
          track these for your entire group.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Certificates</h3>
        <p>
          Click <strong>Certificates</strong> in the sidebar. You&apos;ll see a list of all chaperones
          (and any other adults) in your group who require a certificate.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Certificate Statuses</h3>
        <div className="space-y-3 mt-4">
          <div className="border-l-4 border-gray-300 pl-4">
            <h4 className="font-semibold text-navy">Pending</h4>
            <p className="text-sm text-gray-600 mt-1">No certificate has been uploaded yet for this person.</p>
          </div>
          <div className="border-l-4 border-yellow-400 pl-4">
            <h4 className="font-semibold text-navy">Uploaded</h4>
            <p className="text-sm text-gray-600 mt-1">A certificate has been uploaded and is waiting for review by the event organizer.</p>
          </div>
          <div className="border-l-4 border-green-500 pl-4">
            <h4 className="font-semibold text-navy">Verified</h4>
            <p className="text-sm text-gray-600 mt-1">The certificate has been reviewed and approved by the event organizer.</p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Uploading a Certificate</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>Find the chaperone in the certificates list</li>
          <li>Click <strong>Upload Certificate</strong> next to their name</li>
          <li>Select the certificate file (PDF or image formats accepted)</li>
          <li>The status will change to &quot;Uploaded&quot; while the organizer reviews it</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Dashboard Summary</h3>
        <p>
          Your main dashboard shows a certificate summary card with counts of uploaded, verified,
          and pending certificates so you can quickly see what still needs attention.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>Tip:</strong> Upload certificates as early as possible. If a certificate is
            rejected (e.g., expired or wrong program), you&apos;ll have time to upload a valid one
            before the event.
          </p>
        </div>
      </div>
    )
  },
  "portal-settings": {
    title: "Portal Settings & Linked Events",
    content: (
      <div className="space-y-4">
        <p>
          The Settings page in the Group Leader Portal lets you manage your personal profile,
          notification preferences, and linked event registrations.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Profile Tab</h3>
        <p>Update your personal information shown to the event organizer:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Full name and contact phone number</li>
          <li>Profile photo</li>
          <li>Group name, parish, and diocese</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Notification Preferences</h3>
        <p>Choose which emails you want to receive. You can toggle notifications for:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Registration updates</strong> — Confirmations and edits</li>
          <li><strong>Payment reminders</strong> — Received, due, and overdue alerts</li>
          <li><strong>Form notifications</strong> — When forms are completed, edited, or still pending</li>
          <li><strong>Event announcements</strong> — Schedule changes and updates from the organizer</li>
          <li><strong>Participant alerts</strong> — When a new participant is added to your group</li>
          <li><strong>Weekly updates</strong> — A weekly digest of your group&apos;s status</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Linked Events</h3>
        <p>
          The Settings page shows all events currently linked to your account. For each linked event you can:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>See the event name, dates, and your access code</li>
          <li>Copy your access code to share with participants</li>
          <li>Unlink an event if you no longer need to manage it</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Adding a New Event (in Settings)</h3>
        <p>You can also link additional access codes directly from the Settings page:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Scroll to the <strong>Linked Events</strong> section in Settings</li>
          <li>Click <strong>Link Another Event</strong></li>
          <li>Enter the new access code</li>
          <li>Click Link — the event is now accessible from your sidebar</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Help & Resources</h3>
        <p>
          The Settings page includes a Help tab with quick-access links to documentation,
          video tutorials, and a contact form to reach the event organizer or ChiRho support.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>Tip:</strong> Keep your phone number up to date. Event organizers may need
            to reach you quickly in the days leading up to the event.
          </p>
        </div>
      </div>
    )
  },
  "pizza-order": {
    title: "Ordering Pizza for Your Group",
    content: (
      <div className="space-y-4">
        <p>
          If the event organizer has turned on a pizza fundraiser, you&apos;ll see a <strong>Pizza Orders</strong>
          {" "}item in the sidebar and a pizza card on your dashboard. You place one order for your whole group.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Placing Your Order</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Open Pizza Orders</strong>
            <p className="ml-6 mt-1">Read the note, the price, the deadline and the pickup information at the top.</p>
          </li>
          <li>
            <strong>Enter how many of each flavor</strong>
            <p className="ml-6 mt-1">For example, 20 Pepperoni and 10 Cheese. The total updates as you type.</p>
          </li>
          <li>
            <strong>Add a note (optional)</strong>
            <p className="ml-6 mt-1">Anything the organizer should know, such as allergies.</p>
          </li>
          <li>
            <strong>Save your order</strong>
            <p className="ml-6 mt-1">You&apos;ll get a confirmation email.</p>
          </li>
          <li>
            <strong>Choose how to pay</strong>
            <p className="ml-6 mt-1">
              Depending on what the organizer allows: pay now by card, pay through a link, or pay later
              (cash or check at pickup).
            </p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Changing Your Order</h3>
        <p>
          Until the deadline you can come back and change quantities as long as the order is unpaid. If the
          order is already paid or the deadline has passed, use the <strong>Need to change your order?</strong> box to
          describe the change and tap <strong>Send request</strong>, and the organizer will update it for you. If you change an order you had planned to pay by card, you&apos;ll
          choose your payment again, so the amount matches.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Receipts</h3>
        <p>
          Once you&apos;ve ordered, use <strong>Print order summary</strong> (or <strong>Print receipt</strong> once paid) for a printable page with your order, the
          total, and its payment status. Card payments also have a <strong>Card receipt</strong> link, and you&apos;ll
          get an email when the organizer confirms a cash, check or link payment.
        </p>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>Good to know:</strong> pizza is separate from your registration balance. Paying for
            pizza will not change what you owe for the event, and vice versa.
          </p>
        </div>
      </div>
    )
  },
  "safe-environment": {
    title: "Safe Environment Requirements",
    content: (
      <div className="space-y-4">
        <p>
          Safe Environment training is required by Catholic dioceses for all adults who work
          with minors. ChiRho helps you track compliance for your group.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Who Needs Safe Environment Certification?</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li>All chaperones (adults 18+)</li>
          <li>All clergy attending with youth</li>
          <li>Any adult volunteer with access to minors</li>
        </ul>
        <p className="mt-2 text-sm text-gray-500">
          Youth participants (under 18) do not need Safe Environment certification.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How to Get Certified</h3>
        <p>
          Safe Environment training is typically provided by your diocese. Common programs include:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>VIRTUS</strong> - &quot;Protecting God&apos;s Children&quot; program</li>
          <li><strong>Safe Haven</strong> - Used by some dioceses</li>
          <li><strong>Diocesan-specific programs</strong> - Check with your diocese</li>
        </ul>
        <p className="mt-2">
          Contact your parish or diocesan office for training schedules and registration.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Uploading Your Certificate</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Access your liability form</strong>
            <p className="ml-6 mt-1">Use the link provided by your group leader.</p>
          </li>
          <li>
            <strong>Navigate to Safe Environment section</strong>
            <p className="ml-6 mt-1">This section appears for all adult (18+) participants.</p>
          </li>
          <li>
            <strong>Enter your certification details</strong>
            <p className="ml-6 mt-1">Training program name, completion date, expiration date.</p>
          </li>
          <li>
            <strong>Upload your certificate</strong>
            <p className="ml-6 mt-1">Take a photo or scan your certificate and upload it (PDF, JPG, PNG accepted).</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Certificate Expiration</h3>
        <p>
          Most Safe Environment certifications must be renewed periodically:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Initial training: Usually valid for 3-5 years</li>
          <li>Renewal/refresher: Typically required annually or every 2-3 years</li>
          <li>Background checks: May need renewal every 3-5 years</li>
        </ul>
        <p className="mt-2 text-sm text-red-600">
          ⚠️ Your certification must be valid through the event dates. Expired certifications
          will not be accepted.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">For Group Leaders: Tracking Compliance</h3>
        <p>
          You can view Safe Environment status for all adults in your group:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>✅ <span className="text-green-600">Verified</span> - Certificate uploaded and valid</li>
          <li>⏳ <span className="text-yellow-600">Pending Review</span> - Certificate uploaded, awaiting verification</li>
          <li>⚠️ <span className="text-orange-600">Expiring Soon</span> - Certificate expires within 30 days</li>
          <li>❌ <span className="text-red-600">Missing/Expired</span> - No certificate or certificate expired</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Remind your chaperones to check their certification
            expiration dates well before the event. Renewal classes may have limited availability.
          </p>
        </div>
      </div>
    )
  },
  "checkin-process": {
    title: "Check-In Process",
    content: (
      <div className="space-y-4">
        <p>
          Check-in is an exciting time! Here&apos;s what you and your group can expect when
          arriving at the event.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Before You Arrive</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Confirm all forms are complete</strong> - Check your group roster for any incomplete liability forms</li>
          <li><strong>Verify payment is current</strong> - Ensure your balance is paid or payment arrangements are confirmed</li>
          <li><strong>Print or save QR codes</strong> - Each participant should have their QR code ready (email or screenshot)</li>
          <li><strong>Gather your group</strong> - Know how many people are in your group and who&apos;s traveling together</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">At Check-In</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Find the Group Leader line</strong>
            <p className="ml-6 mt-1">Group leaders typically check in first, then their participants.</p>
          </li>
          <li>
            <strong>Present your QR code</strong>
            <p className="ml-6 mt-1">Staff will scan your code to verify your registration.</p>
          </li>
          <li>
            <strong>Verify your information</strong>
            <p className="ml-6 mt-1">Confirm your name, group, and participant count.</p>
          </li>
          <li>
            <strong>Receive your materials</strong>
            <p className="ml-6 mt-1">You&apos;ll get name tags, welcome packets, housing assignments, and any other event materials.</p>
          </li>
          <li>
            <strong>Check in your participants</strong>
            <p className="ml-6 mt-1">Direct your group members to the check-in stations with their QR codes.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">What You&apos;ll Receive</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Name tag</strong> - Wear this throughout the event (contains QR code for meals/sessions)</li>
          <li><strong>Welcome packet</strong> - Event schedule, campus map, emergency info</li>
          <li><strong>Housing assignment</strong> - Building, room number, and roommates</li>
          <li><strong>Meal tickets</strong> - If applicable for your event</li>
          <li><strong>Swag bag</strong> - T-shirt, water bottle, or other event items</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">If Something Is Missing</h3>
        <p>
          Don&apos;t worry! Common issues can be resolved at check-in:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Incomplete form</strong> - A supervisor can help complete it on-site</li>
          <li><strong>Payment issue</strong> - Speak with the registration desk to resolve</li>
          <li><strong>Missing QR code</strong> - Staff can look you up by name and group</li>
          <li><strong>Housing change needed</strong> - Request changes at the housing desk</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">After Check-In</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>Take your group to your housing assignments</li>
          <li>Unpack and get settled</li>
          <li>Review the event schedule together</li>
          <li>Attend the opening session or orientation</li>
          <li>Enjoy the event!</li>
        </ol>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Arrive during the designated check-in window if possible.
            This avoids long lines and gives you time to settle in before the event begins.
          </p>
        </div>
      </div>
    )
  },
  "individual-registration": {
    title: "Individual Registration",
    content: (
      <div className="space-y-4">
        <p>
          Some events allow individuals to register without being part of a group. Here&apos;s
          how to register as an individual participant.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Before You Begin</h3>
        <p>You&apos;ll need:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>The event registration link (from the organizer or event website)</li>
          <li>Your personal information (name, email, phone, address)</li>
          <li>Emergency contact information</li>
          <li>Payment method (credit card or other accepted payment)</li>
          <li>Medical information (allergies, medications, conditions)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Step-by-Step Registration</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Click the registration link</strong>
            <p className="ml-6 mt-1">This takes you to the event&apos;s registration page.</p>
          </li>
          <li>
            <strong>Select &quot;Register as Individual&quot;</strong>
            <p className="ml-6 mt-1">Choose this option if you&apos;re not part of a parish or school group.</p>
          </li>
          <li>
            <strong>Create your account</strong>
            <p className="ml-6 mt-1">Enter your email and create a password. You&apos;ll use this to access your registration later.</p>
          </li>
          <li>
            <strong>Enter your information</strong>
            <p className="ml-6 mt-1">Fill in all required fields: name, contact info, date of birth, etc.</p>
          </li>
          <li>
            <strong>Select your registration type</strong>
            <p className="ml-6 mt-1">Choose the appropriate option (on-campus, off-campus, day pass, etc.).</p>
          </li>
          <li>
            <strong>Add any extras</strong>
            <p className="ml-6 mt-1">Select optional add-ons like t-shirts, meals, or workshop sessions.</p>
          </li>
          <li>
            <strong>Review and pay</strong>
            <p className="ml-6 mt-1">Confirm your information and complete payment.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">After Registration</h3>
        <p>You&apos;ll receive:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Confirmation email with your registration details</li>
          <li>QR code for event check-in</li>
          <li>Link to complete your liability form</li>
          <li>Payment receipt</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Completing Your Liability Form</h3>
        <p>
          After registering, you must complete a liability form before attending:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Click the liability form link in your confirmation email</li>
          <li>Fill in all required medical and emergency information</li>
          <li>Sign electronically</li>
          <li>If you&apos;re under 18, a parent/guardian must also sign</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Your Registration</h3>
        <p>
          Sign in to your account at any time to:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View your registration status</li>
          <li>Update your contact information</li>
          <li>Make additional payments</li>
          <li>Download your QR code</li>
          <li>View your housing assignment (when available)</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Save your confirmation email and QR code to your phone
            for easy access at check-in. You can also take a screenshot of your QR code.
          </p>
        </div>
      </div>
    )
  },
  "payment-options": {
    title: "Payment Options",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events offers flexible payment options to make registration accessible
          for everyone.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accepted Payment Methods</h3>
        <div className="space-y-4 mt-4">
          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Credit & Debit Cards</h4>
            <p className="text-sm text-gray-600 mt-1">
              Visa, Mastercard, American Express, and Discover are accepted.
              Payments are processed securely through Stripe.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Digital Wallets</h4>
            <p className="text-sm text-gray-600 mt-1">
              Apple Pay and Google Pay are supported for quick checkout on
              compatible devices.
            </p>
          </div>

          <div className="border-l-4 border-gold pl-4">
            <h4 className="font-semibold text-navy">Check (Group Registrations)</h4>
            <p className="text-sm text-gray-600 mt-1">
              Groups may be able to pay by check. Select &quot;Pay by Check&quot; at checkout
              and follow the mailing instructions.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Timing</h3>
        <p>Depending on the event, you may have options for when to pay:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Pay in full</strong> - Complete payment at registration</li>
          <li><strong>Deposit + balance</strong> - Pay a deposit now, balance due later</li>
          <li><strong>Payment plan</strong> - Split into multiple installments</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Scholarships & Financial Aid</h3>
        <p>
          Many events offer scholarships or sliding scale pricing. If you need financial
          assistance:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Contact the event organizer before registering</li>
          <li>Ask about scholarship availability</li>
          <li>Complete any required scholarship application</li>
          <li>You may receive a discount code to use during registration</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Refund Policy</h3>
        <p>
          Refund policies vary by event. Typical terms include:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Full refund if cancelled 30+ days before the event</li>
          <li>Partial refund (minus deposit) if cancelled 14-30 days before</li>
          <li>No refund for cancellations within 14 days of the event</li>
          <li>Transfers to another participant may be allowed</li>
        </ul>
        <p className="mt-2 text-sm text-gray-500">
          Check the specific event&apos;s refund policy before registering.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Security</h3>
        <p>
          Your payment information is secure:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Payments processed by Stripe (PCI-compliant)</li>
          <li>Card numbers are never stored on ChiRho servers</li>
          <li>All transactions use HTTPS encryption</li>
          <li>Receipts are emailed immediately after payment</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> If you need to request a refund or have payment questions,
            contact the event organizer directly. Their contact information is in your confirmation email.
          </p>
        </div>
      </div>
    )
  },
  "completing-forms": {
    title: "Completing Liability Forms",
    content: (
      <div className="space-y-4">
        <p>
          Every participant must complete a liability form before attending an event.
          This guide explains the form types and how to complete them.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Form Types</h3>
        <p>
          ChiRho uses different forms based on your role and age:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Youth Under 18</strong> - Requires parent/guardian signature</li>
          <li><strong>Youth 18+ / Chaperone</strong> - Adult liability form with Safe Environment section</li>
          <li><strong>Clergy</strong> - Special form for priests, deacons, and religious</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Your Form</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Check your email</strong>
            <p className="ml-6 mt-1">After registration, you&apos;ll receive an email with your personal form link.</p>
          </li>
          <li>
            <strong>Click the form link</strong>
            <p className="ml-6 mt-1">The link takes you directly to your pre-filled form.</p>
          </li>
          <li>
            <strong>Or use your access code</strong>
            <p className="ml-6 mt-1">Go to the event&apos;s Poros portal and enter your access code.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Information Required</h3>
        <p>Be prepared to provide:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Personal info</strong> - Full legal name, date of birth, address</li>
          <li><strong>Emergency contacts</strong> - Two contacts with phone numbers</li>
          <li><strong>Medical information</strong>
            <ul className="list-disc list-inside ml-6 mt-1">
              <li>Allergies (food, medication, environmental)</li>
              <li>Current medications</li>
              <li>Medical conditions</li>
              <li>Insurance information</li>
            </ul>
          </li>
          <li><strong>Dietary restrictions</strong> - Vegetarian, gluten-free, etc.</li>
          <li><strong>Photo release consent</strong> - Permission to use photos from the event</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">For Youth Under 18</h3>
        <p>
          If you&apos;re under 18, a parent or guardian must also complete parts of your form:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>You fill out your personal information (Part 1) and enter your parent&apos;s email</li>
          <li>Your info is saved right away — an email goes to your parent with a secure link that&apos;s valid for 7 days</li>
          <li>Your parent/guardian opens the link and fills out medical info, emergency contacts, insurance, and consents (Part 2)</li>
          <li>They sign electronically and hit submit — only then is Part 2 saved</li>
          <li>Once both sections are complete, your form is submitted and confirmation emails are sent to your parent and your group leader</li>
        </ol>
        <p className="mt-2 text-sm text-gray-600">
          <strong>If your parent doesn&apos;t get the email or the link expires:</strong> your Part 1
          info is safe — nothing gets deleted. Just contact your group leader and they can send a
          fresh link (valid for 30 days) to the correct email address.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">For Adults (18+)</h3>
        <p>
          Adults complete the form themselves and may also need to:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Upload Safe Environment certification</li>
          <li>Confirm background check completion</li>
          <li>Agree to chaperone responsibilities</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Signing Your Form</h3>
        <p>
          E-signatures are legally binding. You&apos;ll:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Type your full legal name</li>
          <li>Check the agreement box</li>
          <li>Click &quot;Sign and Submit&quot;</li>
          <li>Receive confirmation email</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Troubleshooting</h3>
        <p>Common issues and solutions:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Can&apos;t find form link?</strong> - Check spam folder or contact your group leader</li>
          <li><strong>Form won&apos;t submit?</strong> - Ensure all required fields are filled</li>
          <li><strong>Need to make changes?</strong> - Contact the event organizer</li>
          <li><strong>Parent email not received?</strong> - Check spam first, then ask your group leader to resend to the correct address. Your Part 1 info is already saved, so nothing is lost.</li>
          <li><strong>Parent link expired?</strong> - The link is valid for 7 days after Part 1 is submitted. Your group leader can send a new one (valid for 30 days) from their portal.</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Complete your form well before the deadline. Last-minute
            issues with forms can cause stress on arrival day.
          </p>
        </div>
      </div>
    )
  },
  "event-checkin": {
    title: "What to Expect at Check-In",
    content: (
      <div className="space-y-4">
        <p>
          You&apos;ve registered, completed your forms, and now you&apos;re heading to the event!
          Here&apos;s what to expect when you arrive.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">What to Bring</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600">
          <li><strong>Your QR code</strong> - On your phone or printed out</li>
          <li><strong>Photo ID</strong> - For identity verification (adults)</li>
          <li><strong>Confirmation email</strong> - Just in case</li>
          <li><strong>Any required documents</strong> - Safe Environment certificate, etc.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Arrival & Check-In</h3>
        <ol className="list-decimal list-inside space-y-4 text-gray-600">
          <li>
            <strong>Find the check-in area</strong>
            <p className="ml-6 mt-1">Look for signs directing you to registration/check-in. Staff will be there to help.</p>
          </li>
          <li>
            <strong>Get in the right line</strong>
            <p className="ml-6 mt-1">There may be separate lines for groups, individuals, or those with issues to resolve.</p>
          </li>
          <li>
            <strong>Present your QR code</strong>
            <p className="ml-6 mt-1">Staff will scan your code to pull up your registration.</p>
          </li>
          <li>
            <strong>Verify your information</strong>
            <p className="ml-6 mt-1">Confirm your name and check that all your forms are complete.</p>
          </li>
          <li>
            <strong>Receive your materials</strong>
            <p className="ml-6 mt-1">Get your name tag, welcome packet, and other event materials.</p>
          </li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Your Name Tag</h3>
        <p>
          Your name tag is important—it&apos;s your &quot;passport&quot; for the event:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Shows your name and group/parish</li>
          <li>Contains a QR code for meal access and sessions</li>
          <li>May have color-coding for your participant type</li>
          <li>Displays dietary flags (different colored dot or icon)</li>
          <li>Wear it throughout the event!</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Your Welcome Packet</h3>
        <p>Your packet typically includes:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Event schedule with session times and locations</li>
          <li>Campus/venue map</li>
          <li>Your housing assignment (building, room number)</li>
          <li>Meal schedule and any meal tickets</li>
          <li>Emergency contact numbers</li>
          <li>WiFi information</li>
          <li>Event swag (t-shirt, water bottle, etc.)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Getting to Your Room</h3>
        <p>After check-in:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Find your housing assignment in your packet</li>
          <li>Use the campus map to locate your building</li>
          <li>Look for your room number</li>
          <li>Meet your roommates!</li>
          <li>Unpack and settle in</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">If There&apos;s a Problem</h3>
        <p>Don&apos;t worry—staff are there to help with common issues:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Form incomplete?</strong> - Visit the issues desk to complete it</li>
          <li><strong>Payment problem?</strong> - Registration desk can help resolve it</li>
          <li><strong>Housing issue?</strong> - Housing desk can address concerns</li>
          <li><strong>Lost your QR code?</strong> - Staff can look you up by name</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">First Steps After Check-In</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600">
          <li>Go to your room and unpack</li>
          <li>Review the event schedule</li>
          <li>Note when and where the first session or meal is</li>
          <li>Find the dining hall, chapel, and main session areas</li>
          <li>Connect with your group if applicable</li>
          <li>Enjoy the event!</li>
        </ol>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Take a photo of your housing assignment and the campus map.
            It&apos;s much easier than digging through your packet every time!
          </p>
        </div>
      </div>
    )
  },

  // ===== ORG ADMIN DOCUMENTATION =====

  "event-visibility": {
    title: "Event Visibility & Registration Status",
    content: (
      <div className="space-y-4">
        <p>
          Control how your event appears to the public and manage registration availability using
          the visibility and status toggles in your event settings.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Event Visibility Toggle</h3>
        <p>Found in <strong>Settings &gt; Event Settings</strong>, this controls whether your event is visible:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Visible (Public):</strong> Event appears on your landing page and can be found by anyone with the link</li>
          <li><strong>Hidden (Draft):</strong> Event is only visible to organization admins in the dashboard</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Registration Status Toggle</h3>
        <p>This controls whether people can actively register:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Open:</strong> Registration buttons are active and people can sign up</li>
          <li><strong>Closed:</strong> Event is visible but registration is disabled (shows &quot;Registration Closed&quot;)</li>
          <li><strong>Coming Soon:</strong> Event is visible with a countdown to when registration opens</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">How It Appears on the Landing Page</h3>
        <p>Based on your settings, visitors will see:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Registration Open:</strong> &quot;Register Now&quot; button is clickable</li>
          <li><strong>Registration Closed:</strong> Button shows &quot;Registration Closed&quot; and is disabled</li>
          <li><strong>Coming Soon:</strong> Countdown timer displays time until registration opens</li>
          <li><strong>Event Full + Waitlist:</strong> &quot;Join Waitlist&quot; button appears instead</li>
        </ul>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> You can set registration to open and close automatically by configuring
            the registration start and end dates in your event settings.
          </p>
        </div>
      </div>
    )
  },

  "access-codes": {
    title: "Managing Access Codes",
    content: (
      <div className="space-y-4">
        <p>
          Access codes provide unique identifiers for groups to access their registration portal
          and manage their participants. Each group receives a unique code when they register.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">How Access Codes Work</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Generated automatically when a group registers</li>
          <li>Sent to the group leader via email confirmation</li>
          <li>Used to access the Group Leader Portal</li>
          <li>Required for participants to complete liability forms</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Access Codes</h3>
        <p>As an admin, you can manage access codes from the <strong>Registrations</strong> tab:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Navigate to your event&apos;s <strong>Registrations</strong> section</li>
          <li>Find the group in the list</li>
          <li>Click on the group to view details</li>
          <li>The access code is displayed in the group information</li>
          <li>Use &quot;Resend Code&quot; to email the code to the group leader again</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Access Code Security</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Codes are unique to each registration</li>
          <li>Cannot be reused across different events</li>
          <li>Group leaders should keep codes confidential</li>
          <li>Admins can regenerate codes if compromised</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Note:</strong> Individual registrations also receive confirmation codes that work
            similarly for accessing their personal portal.
          </p>
        </div>
      </div>
    )
  },

  "waitlist-queue": {
    title: "Waitlist & Queue System",
    content: (
      <div className="space-y-4">
        <p>
          The waitlist lets people put their name down when an event (or a specific
          option, like on-campus housing) is sold out. When spots open up, you invite
          people off the waitlist and the system holds their seats until they either
          register or the invitation expires.
        </p>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 my-4">
          <p className="text-sm">
            <strong>Big picture:</strong> the waitlist form mirrors your registration
            form. If you accept group registrations, the waitlist accepts groups
            (with youth/chaperone/priest counts). If you accept individuals, it
            accepts individuals. If your event has housing or day-pass options,
            waitlisters pick which one they want &mdash; and they&apos;ll only be
            invited when a spot in that specific option opens up.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">1. Enabling the Waitlist</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to your event&apos;s <strong>Edit</strong> page</li>
          <li>Navigate to <strong>Step 6: Landing Page</strong></li>
          <li>Find <strong>Waitlist Settings</strong> and toggle <strong>Enable Waitlist</strong> on</li>
          <li>Optionally set a <strong>maximum waitlist capacity</strong> (blank = unlimited)</li>
          <li>Save. That&apos;s it &mdash; the &quot;Join Waitlist&quot; button will appear
            on the public event page as soon as it&apos;s useful (see &quot;When the
            button shows&quot; below).</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">
          2. When the &quot;Join Waitlist&quot; button shows
        </h3>
        <p>The public event page shows the Join Waitlist button in any of these cases:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>The whole event is at capacity (0 spots left)</li>
          <li>Registration has closed by date (past the registration close date)</li>
          <li>Registration was manually closed by an admin</li>
          <li>
            <strong>A specific option is sold out</strong> &mdash; e.g. off-campus
            housing is full even though on-campus still has room. People wanting the
            sold-out option can waitlist for that option specifically.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">
          3. What the join form asks for
        </h3>
        <p>The form only asks what your event actually accepts:</p>

        <h4 className="text-lg font-medium text-navy mt-4">Everyone provides</h4>
        <ul className="list-disc list-inside space-y-1 text-gray-600 mt-2">
          <li>Full name, email, phone (optional)</li>
          <li>Notes (optional &mdash; anything special they want you to know)</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">
          If your event accepts both group and individual
        </h4>
        <p className="text-gray-600 mt-2">
          They pick which one they&apos;re signing up for. If your event only accepts
          one of the two, that&apos;s selected automatically and they don&apos;t see
          a picker.
        </p>

        <h4 className="text-lg font-medium text-navy mt-4">If they pick Group</h4>
        <p className="text-gray-600 mt-2">
          They enter the mix: <strong>youth count + chaperone count + priest count</strong>.
          The party size is calculated from the sum, not typed separately. This matches
          the group registration form exactly.
        </p>

        <h4 className="text-lg font-medium text-navy mt-4">If they pick Individual</h4>
        <p className="text-gray-600 mt-2">
          Party size is fixed at 1 &mdash; that&apos;s what individual registration is.
        </p>

        <h4 className="text-lg font-medium text-navy mt-4">
          If your event has housing / day-pass options
        </h4>
        <ul className="list-disc list-inside space-y-1 text-gray-600 mt-2">
          <li>
            <strong>Multiple housing types</strong> (e.g. on-campus + off-campus): they
            pick one. Groups pick <em>one</em> housing type for the whole group &mdash;
            not a mix.
          </li>
          <li>
            <strong>Multiple day-pass options</strong> (e.g. Friday pass, Saturday pass):
            they pick which one they want.
          </li>
          <li>
            You&apos;ll only invite them when a spot opens up for the option they chose.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">
          4. What happens after they join
        </h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Their entry is created with status <strong>Waiting</strong></li>
          <li>They get a confirmation email with their position in the queue</li>
          <li>Position is first-come, first-served by join time</li>
          <li>Same email address can only be on the waitlist once per event</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">
          5. Managing the waitlist (Admin)
        </h3>
        <p>
          Open <strong>Event Dashboard &gt; Waitlist</strong>. Every entry has a{' '}
          <strong>Manage</strong> button that opens a full detail dialog for that
          person. Every action lives inside that dialog &mdash; there&apos;s no
          hidden menu.
        </p>

        <p>Inside the Manage dialog you&apos;ll see:</p>
        <ul className="list-disc list-inside space-y-1 text-gray-600 mt-2">
          <li>Their name, position in the queue, when they joined</li>
          <li>Current status badge (Waiting / Invited / Registered / Expired)</li>
          <li>Their contact info (email, phone)</li>
          <li>
            Their request in plain English &mdash; e.g. &quot;10 spots (8 youth + 2
            chaperones) &mdash; On-Campus&quot;
          </li>
          <li>
            If invited: when the invite was sent and how much time is left before it
            expires (with red styling under 6 hours)
          </li>
          <li>The action buttons for their current status (below)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">
          6. What each button does
        </h3>

        <div className="rounded-lg border border-gray-200 divide-y divide-gray-200 mt-3">
          <div className="p-4">
            <p className="font-semibold text-navy">Email invite &mdash; as they requested</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Waiting</strong> entries. Sends an email with a
              secure registration link that&apos;s valid for 48 hours, and{' '}
              <strong>reserves the seats they asked for</strong> (both event-level and
              the specific option pool, like on-campus housing). A walk-in registration
              can&apos;t eat those seats during the 48 hours. Flips status to Invited.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy">Email invite &mdash; with a different offer</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Waiting</strong> entries. Opens a form where you
              can change what you&apos;re actually offering &mdash; smaller party size,
              a different housing type, a different day-pass. Sends the invite, reserves
              seats for the offered values, and the invitee sees a &quot;You asked for
              X &mdash; we&apos;re offering Y&quot; comparison on their invite page.
              They can accept and register, or decline and stay on the waitlist.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy">Edit their request</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Waiting</strong> entries only. Changes the
              entry&apos;s details in place: name, phone, party size, group mix,
              option preferences, notes. <strong>No email is sent</strong>. Use this
              to fix a typo or update a request the person changed their mind about.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy">Mark them as registered</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Invited</strong> entries. Use this if they
              registered offline (walk-up, phone-in, etc.) so the waitlist
              conversion analytics stay accurate. The reservation stays consumed
              &mdash; the seat is theirs.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy">Put back on waitlist</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Invited</strong> or <strong>Expired</strong>
              {' '}entries. Flips them back to Waiting and{' '}
              <strong>releases their held seats</strong> back to the event and option
              pools so someone else can be invited. Use if they need more time or
              you want to re-send the invite fresh.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy">Mark invitation as expired</p>
            <p className="text-sm text-gray-600 mt-1">
              Available on <strong>Waiting</strong> or <strong>Invited</strong>
              {' '}entries. Marks their invite as no longer valid and{' '}
              <strong>releases the held seats</strong>. Use if you know they&apos;re
              not going to respond. The system also does this automatically for
              invites that pass their 48-hour expiration &mdash; see &quot;Auto-expire&quot;
              below.
            </p>
          </div>

          <div className="p-4">
            <p className="font-semibold text-navy text-red-600">Delete this entry permanently</p>
            <p className="text-sm text-gray-600 mt-1">
              Removes the entry entirely from the waitlist. If they were holding
              seats, those seats are released back to the pools first. Use for spam,
              duplicates, or when someone explicitly asks to be taken off.
            </p>
          </div>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">
          7. What the invitee sees
        </h3>
        <p>When you send an invite, they receive an email with a link that opens their invitation page:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>A countdown showing how much time is left before the invite expires</li>
          <li>Event details (date, location)</li>
          <li>What&apos;s being offered (party size, options)</li>
          <li>
            If you sent a counter-offer: a side-by-side comparison of what they asked
            for vs what you&apos;re offering
          </li>
          <li>
            Registration buttons (Group and/or Individual, based on what your event
            accepts and what they were invited for)
          </li>
          <li>
            A <strong>&quot;This offer doesn&apos;t work &mdash; decline and stay on
            waitlist&quot;</strong> button that releases the seats and puts them back
            on the queue without registering
          </li>
        </ul>
        <p className="text-gray-600 mt-2">
          At registration time, the system enforces that the invitee registers for
          exactly what was offered &mdash; they can&apos;t use a group-of-10 on-campus
          invite to register 20 people off-campus. If they try, they see an error
          asking them to register for the offered option or contact you to adjust it.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">
          8. Capacity holds & auto-expire
        </h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>
            <strong>Seats are held on invite.</strong> When you click Email invite,
            the seats they need are immediately decremented from the event&apos;s
            remaining capacity (and from the specific option pool). A walk-in
            registration during those 48 hours won&apos;t eat the promised seats.
          </li>
          <li>
            <strong>Seats are released if the invite expires</strong> &mdash; and
            the entry flips to Expired &mdash; the next time an admin loads the
            waitlist page. No manual cleanup needed.
          </li>
          <li>
            <strong>Seats are also released</strong> when you move an entry back to
            Waiting, mark it Expired, delete it, or when the invitee clicks Decline.
          </li>
          <li>
            <strong>Seats stay consumed</strong> when the invitee completes
            registration or you mark them as Registered offline &mdash; that&apos;s
            the whole point of the hold.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">
          9. Overriding capacity
        </h3>
        <p>
          If the event is over capacity but you still want to invite someone off
          the waitlist (or make a special manual add), you can override. The system
          will show a confirmation dialog telling you exactly how many seats short
          you are and require a written reason. The action is recorded on the entry
          for auditing &mdash; who did it, when, and why. The event&apos;s remaining
          capacity is allowed to go negative so your dashboard honestly reflects
          how far over you went (rather than silently clamping to zero).
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">
          10. Group vs Individual &mdash; the rules
        </h3>
        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4">
          <ul className="list-disc list-inside space-y-2 text-sm">
            <li>
              If your event only accepts group registrations, the waitlist{' '}
              <strong>only accepts group entries</strong>. Someone trying to submit
              as individual is blocked.
            </li>
            <li>
              If your event only accepts individual registrations, the waitlist{' '}
              <strong>only accepts individual entries</strong>. Groups are blocked.
            </li>
            <li>
              If both are accepted, the person picks. Their choice determines what
              fields they fill in and what registration flow their invite links to.
            </li>
            <li>
              An entry can&apos;t change registration type after it&apos;s been invited &mdash;
              move it back to Waiting first if you need to change it.
            </li>
          </ul>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">
          11. Analytics
        </h3>
        <p>The waitlist page shows real-time cards at the top:</p>
        <ul className="list-disc list-inside space-y-1 text-gray-600 mt-2">
          <li><strong>Total entries</strong> &mdash; everyone on the queue</li>
          <li><strong>Waiting / Contacted / Registered / Expired</strong> counts by status</li>
          <li><strong>Spots requested</strong> &mdash; total headcount across all waiting entries</li>
          <li>
            <strong>Conversion rate</strong> &mdash; how many invitations actually
            became registrations
          </li>
          <li>
            <strong>Average wait time</strong> &mdash; how long people typically sit
            on the queue before being invited
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Recommendations</h3>
        <div className="bg-green-50 border-l-4 border-green-400 p-4">
          <ul className="list-disc list-inside space-y-2 text-sm">
            <li>Turn the waitlist on <em>before</em> the event fills up so the button is ready</li>
            <li>
              When a group cancels, use &quot;Email invite &mdash; with a different
              offer&quot; to make partial offers to bigger groups on the waitlist
              (e.g. offer 10 spots to a group of 15 &mdash; they can accept the 10
              or decline and wait for more)
            </li>
            <li>
              Check the queue after big cancellations &mdash; the auto-expire sweep
              only runs when you load the page, so a quick visit clears out stale
              invites and frees up their held seats
            </li>
            <li>Use the reason field when overriding capacity &mdash; future you will thank present you</li>
            <li>
              Watch the conversion rate. If it&apos;s low, invitations may be sitting
              too long &mdash; try shorter batches or a follow-up before expiry
            </li>
          </ul>
        </div>
      </div>
    )
  },

  "capacity-management": {
    title: "Managing Capacity",
    content: (
      <div className="space-y-4">
        <p>
          Capacity management helps you control how many participants can register for your event,
          with separate tracking for groups and individuals, housing types, and room configurations.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Setting Event Capacity</h3>
        <p>Configure capacity in <strong>Event Settings &gt; Registration</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Total Event Capacity:</strong> Maximum number of participants overall</li>
          <li><strong>Group Registration Slots:</strong> Maximum number of group registrations allowed</li>
          <li><strong>Individual Registration Slots:</strong> Maximum individual registrations allowed</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Adding & Dropping Slots</h3>

        <h4 className="text-lg font-medium text-navy mt-4">For Group Registration:</h4>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Registrations &gt; Groups</strong></li>
          <li>Find the group you want to modify</li>
          <li>Click to open group details</li>
          <li>Use <strong>Add Participant</strong> to increase group size</li>
          <li>Use <strong>Remove Participant</strong> to decrease (refund may be needed)</li>
          <li>Changes update capacity counters automatically</li>
        </ol>

        <h4 className="text-lg font-medium text-navy mt-4">For Individual Registration:</h4>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Registrations &gt; Individuals</strong></li>
          <li>Find the individual registration</li>
          <li>Use <strong>Cancel Registration</strong> to free up the slot</li>
          <li>Process any necessary refunds</li>
          <li>Slot becomes available for new registrations</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Recalculating Capacities</h3>
        <p>
          If your capacity numbers seem incorrect (due to cancelled registrations, system issues, etc.),
          use the <strong>Recalculate Capacities</strong> feature:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Settings &gt; Advanced</strong></li>
          <li>Find the <strong>Recalculate Capacities</strong> button</li>
          <li>Click to trigger a full recount of all registrations</li>
          <li>System recalculates: total participants, housing counts, room type counts</li>
          <li>Capacity remaining is updated across all categories</li>
        </ol>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>When to Recalculate:</strong> Use this feature if you&apos;ve manually edited registrations
            in the database, imported data, or notice capacity numbers don&apos;t match your actual registrations.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Capacity by Housing Type</h3>
        <p>You can also set capacity limits for specific housing types:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>On-Campus Housing:</strong> Limit based on available dorm rooms</li>
          <li><strong>Off-Campus Housing:</strong> For those staying at nearby hotels</li>
          <li><strong>Day Pass:</strong> For commuters not requiring overnight accommodation</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Per-Group Spot Limit</h3>
        <p>
          You can cap how many total participants a single group is allowed to register. This is useful when
          you want to ensure equitable access across many parishes or groups.
        </p>
        <h4 className="text-lg font-medium text-navy mt-4">Setting the Limit</h4>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Create Event</strong> or <strong>Edit Event</strong></li>
          <li>In Step 3 (Features &amp; Modules), select <strong>Group Registration</strong></li>
          <li>Enter a number in <strong>Max participants per group</strong></li>
          <li>Leave it blank for no limit (unlimited group size)</li>
          <li>Save your event — the limit takes effect immediately for new registrations</li>
        </ol>
        <h4 className="text-lg font-medium text-navy mt-4">How it Works</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>The limit applies to <strong>total participants</strong> (youth + chaperones + priests combined)</li>
          <li>Group leaders see the limit displayed in the registration form and get a live warning if they exceed it</li>
          <li>The registration is blocked server-side if the count exceeds the limit</li>
          <li>The limit is <strong>per group</strong>, not per person type — a group of 20 youth + 5 chaperones counts as 25</li>
          <li>To remove the limit, clear the field in Edit Event and save</li>
        </ul>
        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> The per-group limit works alongside the overall event capacity. Both limits must
            be satisfied — a group cannot exceed the per-group limit even if overall event spots remain.
          </p>
        </div>
      </div>
    )
  },

  "housing-daypass": {
    title: "Housing & Day Pass Options",
    content: (
      <div className="space-y-4">
        <p>
          Configure different housing options for your event participants, from on-campus dormitories
          to day passes for commuters.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Housing Types</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>On-Campus:</strong> Staying in venue dormitories/rooms with room type selection</li>
          <li><strong>Off-Campus:</strong> Staying at nearby hotels (you arrange or they arrange)</li>
          <li><strong>Day Pass:</strong> Attending without overnight accommodation</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Setting Up Housing Capacities</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Edit &gt; Step 2: Registration</strong></li>
          <li>Enable the housing types you want to offer</li>
          <li>Set capacity for each type (total beds/spots available)</li>
          <li>Configure pricing for each housing option</li>
          <li>Save your settings</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Room Types (On-Campus)</h3>
        <p>For on-campus housing, you can offer different room configurations:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Single:</strong> Private room for one person</li>
          <li><strong>Double:</strong> Room shared by two people</li>
          <li><strong>Triple:</strong> Room shared by three people</li>
          <li><strong>Quad:</strong> Room shared by four people</li>
        </ul>
        <p className="mt-2">Each room type can have its own capacity limit and pricing.</p>

        <h3 className="text-xl font-semibold text-navy mt-6">Day Pass Options</h3>
        <p>
          Day passes are now offered as a flexible option for commuters. You can configure:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Full Event Day Pass:</strong> Access to all sessions without housing</li>
          <li><strong>Single Day Pass:</strong> Access for specific days only</li>
          <li><strong>Day Pass with Meals:</strong> Include meal plan for day attendees</li>
          <li><strong>Custom Options:</strong> Create specific day pass tiers with different inclusions</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Configuring Day Pass</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>In event settings, enable <strong>Day Pass</strong> as a housing type</li>
          <li>Set the base price for day passes</li>
          <li>Optionally create multiple day pass tiers with different prices</li>
          <li>Set capacity limits if needed</li>
          <li>Configure what&apos;s included (meals, materials, etc.)</li>
        </ol>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> Day passes are great for local participants, speakers who only attend
            part of the event, or when your housing is full but you have session capacity.
          </p>
        </div>
      </div>
    )
  },

  "coupon-codes": {
    title: "Coupon & Discount Codes",
    content: (
      <div className="space-y-4">
        <p>
          Create promotional codes to offer discounts to specific groups, early registrants,
          or for special circumstances.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Creating Coupon Codes</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Coupons</strong></li>
          <li>Click <strong>Create New Coupon</strong></li>
          <li>Enter a unique code (e.g., &quot;EARLYBIRD2025&quot;)</li>
          <li>Select discount type: percentage or fixed amount</li>
          <li>Set the discount value</li>
          <li>Configure usage limits (optional)</li>
          <li>Set expiration date (optional)</li>
          <li>Save the coupon</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Discount Types</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Percentage Off:</strong> Reduces total by a percentage (e.g., 10% off)</li>
          <li><strong>Fixed Amount:</strong> Reduces total by a dollar amount (e.g., $25 off)</li>
          <li><strong>Per Person:</strong> Applies discount to each participant in a group</li>
          <li><strong>Per Registration:</strong> Applies once to the total registration</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Coupon Settings</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Usage Limit:</strong> Maximum number of times the code can be used</li>
          <li><strong>Expiration Date:</strong> Code becomes invalid after this date</li>
          <li><strong>Minimum Purchase:</strong> Require minimum amount before discount applies</li>
          <li><strong>Applies To:</strong> Restrict to specific registration types (group, individual, etc.)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">How Registrants Use Coupons</h3>
        <p>During registration, participants can:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Enter the coupon code in the &quot;Promo Code&quot; field</li>
          <li>Click &quot;Apply&quot; to validate the code</li>
          <li>See the discount reflected in their total</li>
          <li>Proceed with the discounted payment</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Tracking Coupon Usage</h3>
        <p>Monitor your coupons from the <strong>Coupons</strong> dashboard:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View total uses and remaining uses</li>
          <li>See total discount amount given</li>
          <li>View which registrations used each code</li>
          <li>Disable or delete codes as needed</li>
        </ul>
      </div>
    )
  },

  "email-participants": {
    title: "Emailing Participants",
    content: (
      <div className="space-y-4">
        <p>
          Send emails directly to your event participants from within ChiRho Events.
          This feature allows you to communicate important updates, reminders, and information
          to groups or individuals.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Sending Emails to Groups</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Registrations</strong></li>
          <li>Select the <strong>Groups</strong> tab</li>
          <li>Select one or more groups using the checkboxes</li>
          <li>Click the <strong>Email Selected</strong> button</li>
          <li>Compose your message with subject and body</li>
          <li>Preview and send</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Email Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Email Group Leaders:</strong> Send to the primary contact for each group</li>
          <li><strong>Email All Participants:</strong> Send to everyone in selected groups</li>
          <li><strong>Email by Status:</strong> Filter by payment status, form completion, etc.</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Bulk Email Features</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Send to all registered participants at once</li>
          <li>Filter recipients by registration type (group, individual, staff, vendor)</li>
          <li>Include event details automatically</li>
          <li>Track delivery status</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Common Use Cases</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Reminder about upcoming payment deadlines</li>
          <li>Form completion reminders</li>
          <li>Event schedule or location updates</li>
          <li>Packing list and what to bring</li>
          <li>Last-minute changes or announcements</li>
          <li>Post-event thank you messages</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Announcing a New Event to Past Attendees</h3>
        <p>
          Two templates cover telling last year&apos;s attendees about what&apos;s next, depending on
          whether registration is open yet:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Save the Date</strong> — for before registration opens. Announce the new event&apos;s name, theme, dates, and when registration will open, without needing a working registration link yet</li>
          <li><strong>Registration Open</strong> — for once registration is actually live and you have a link to send</li>
        </ul>
        <p className="mt-2">The simplest way to reach last year&apos;s group:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Open the <em>past</em> event (the one they actually attended) and use its <strong>Send Reminder Email</strong> tool — its own registrants are already the right audience</li>
          <li>Pick <strong>Save the Date</strong> (or <strong>Registration Open</strong>) and enter the <em>new</em> event&apos;s name, theme, and dates — these are separate from the past event you&apos;re sending from</li>
          <li>Send. Recipients are told they attended this past event, and are introduced to the new one</li>
        </ol>
        <p className="mt-2">
          If instead you&apos;re on the <em>new</em> event&apos;s page and want to pull in a past event&apos;s
          audience from there, use <strong>Send To → &quot;Attendees of a Past/Other Event...&quot;</strong> and
          pick the past event — the recipient list comes from there while the email content still
          refers to the event you&apos;re currently on. The past event must belong to your own
          organization.
        </p>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Note:</strong> Emails are sent from your organization&apos;s configured email address
            and include automatic unsubscribe links for compliance.
          </p>
        </div>
      </div>
    )
  },

  "surveys": {
    title: "Post-Event Surveys",
    content: (
      <div className="space-y-4">
        <p>
          Build a post-conference or post-retreat survey right inside ChiRho and send it out
          after the event with a click — no external form tool required. Surveys support
          multiple choice, multi-select, rating scale, yes/no, and short-answer questions, and
          can go to participants, group leaders, and/or your staff/volunteer team. Surveys are
          per event — each event has its own separate set of surveys.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Creating a Survey</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Events → [Your Event] → Surveys</strong></li>
          <li>Click <strong>New Survey</strong> and give it a title</li>
          <li>Add as many questions as you want — there is no limit on question count</li>
          <li>For each question, choose a type and mark it required or optional</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Question Types</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Multiple Choice</strong> — pick one option from a list</li>
          <li><strong>Multi-Select</strong> — pick any number of options</li>
          <li><strong>Rating Scale</strong> — a numeric scale (e.g. 1–5 or 1–10) with optional labels like &quot;Poor&quot; to &quot;Excellent&quot;</li>
          <li><strong>Yes/No</strong></li>
          <li><strong>Short Answer</strong> — a free-text response</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Choosing Your Audience</h3>
        <p>
          Every survey has three independent audience toggles — turn on any combination:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Send to Participants</strong> — anyone with an email on file (participants, or their parent&apos;s email if the participant is a minor without their own)</li>
          <li><strong>Send to Group Leaders</strong> — the primary contact for each group</li>
          <li><strong>Send to Staff/Volunteers</strong> — everyone registered as staff for the event (off by default; turn it on to collect feedback from your own team)</li>
        </ul>
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Events with minors:</strong> Turn off &quot;Send to Participants&quot; and use
            &quot;Send to Group Leaders&quot; only so the group leader answers on behalf of their
            group instead of the survey going directly to a minor.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Anonymous Responses</h3>
        <p>
          Turn on <strong>Anonymous</strong> in a survey&apos;s settings to keep the results view
          from ever showing who submitted which response. Delivery is still tracked behind the
          scenes so reminders keep working, but names and emails are never joined to answers
          once anonymous mode is on.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Sending the Survey</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Add at least one question, then click <strong>Send Survey</strong></li>
          <li>Optionally add a custom note that appears in the email</li>
          <li>ChiRho emails a personal, one-time survey link to everyone in your chosen audience</li>
          <li>Click <strong>Send to New Registrants</strong> any time after that to reach people who registered since the last send — everyone who already has a link is skipped</li>
          <li>Click <strong>Send Reminders</strong> to email only the people who haven&apos;t responded yet</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Scheduling the Send</h3>
        <p>
          You don&apos;t have to be at a computer when the event wraps up. Click{' '}
          <strong>Schedule Send</strong> at the top of the survey&apos;s page (next to Send Survey),
          then pick when it goes out:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Send now</strong> — goes out right away</li>
          <li><strong>When the event ends</strong> — goes out at the event&apos;s end date and time (5:00 PM on the last day if no end time is set). If you change the event&apos;s dates later, the send moves with them</li>
          <li><strong>At a specific date and time</strong> — any time you choose, in the event&apos;s timezone</li>
        </ul>
        <p className="mt-2">
          A scheduled survey shows a <strong>Scheduled</strong> badge and a banner on its page where
          you can change or cancel it. It goes to everyone in the audience who is registered at
          send time, and goes out within about 5 minutes of the time you set. Clicking Send now
          instead cancels the schedule.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Add your questions and turn on the audiences you want (participants, group leaders, staff)</li>
          <li>Click <strong>Schedule Send</strong></li>
          <li>Choose <strong>When the event ends</strong> or <strong>At a specific date and time</strong> — the window shows the exact time it will send</li>
          <li>Optionally add a custom note for the email, then click <strong>Schedule</strong></li>
          <li>To move or stop it, use <strong>Change</strong> or <strong>Cancel</strong> on the blue banner at the top of the survey&apos;s page</li>
        </ol>
        <p className="mt-2">
          Want to see it before it goes out? Use <strong>Send Yourself a Test</strong> further down
          the page — tests never count toward your results and don&apos;t affect the schedule.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Reaching People Outside Registration</h3>
        <p>
          Not every recipient has to come from a registration record. Each survey&apos;s page has a
          &quot;Reach People Outside Registration&quot; section with four tools:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Add a Recipient</strong> — type any name and email (a vendor, anyone) and send them a real tracked link</li>
          <li><strong>Import a List</strong> — paste a batch of names/emails (one per line) for people not tracked in ChiRho at all — e.g. informal volunteers — and send to all of them at once. Accepts a bare email, &quot;Name, email&quot;, or &quot;Name &lt;email&gt;&quot; per line</li>
          <li><strong>Send Yourself a Test</strong> — get a working preview link instantly, even while the survey is still a draft; test submissions never count toward your results</li>
          <li><strong>Public Link</strong> — a shareable link anyone can use to respond, good for flyers or QR codes. Public-link responses are always anonymous and can&apos;t be reminded, since they aren&apos;t tied to a specific person</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Copying a Survey to Another Event</h3>
        <p>
          Running the same survey every year? Click <strong>Copy to Event</strong> on a survey&apos;s
          page, pick the target event from the dropdown, and every question and setting is
          cloned over instantly — no rebuilding by hand. The copy always starts fresh as a draft
          with no recipients or responses, even when copying onto the same event.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Reviewing Results</h3>
        <p>Click <strong>View Results</strong> on any survey to see:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Recipients, sent count, responses, and response rate</li>
          <li>A breakdown for every question — bar charts for multiple choice/multi-select, an average and distribution for rating scales, and the full list of answers for short-answer questions</li>
          <li>A per-respondent view showing who answered what — hidden automatically for anonymous surveys</li>
        </ul>

        <div className="bg-beige p-4 rounded-lg mt-6">
          <p className="text-sm">
            <strong>💡 Pro Tip:</strong> Send yourself a test first to check the questions read
            well on a phone, then send the real survey a day or two after the event while it&apos;s
            still fresh in people&apos;s minds.
          </p>
        </div>
      </div>
    )
  },

  "virtual-terminal": {
    title: "Virtual Terminal (Phone Payments)",
    content: (
      <div className="space-y-4">
        <p>
          The Virtual Terminal allows you to process payments over the phone or in person
          when participants can&apos;t complete online payment themselves.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">When to Use Virtual Terminal</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Participant calls to pay by phone with a credit card</li>
          <li>Processing payment for someone without internet access</li>
          <li>Taking payment at a registration table or event</li>
          <li>Handling special payment situations that require admin assistance</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Virtual Terminal</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Registrations</strong></li>
          <li>Find the registration that needs payment</li>
          <li>Click on the registration to open details</li>
          <li>Click <strong>Process Payment</strong> or <strong>Virtual Terminal</strong></li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Processing a Payment</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Verify the participant&apos;s identity and registration</li>
          <li>Confirm the amount to be charged</li>
          <li>Enter the card details provided by the participant</li>
          <li>Process the payment through Stripe</li>
          <li>Provide confirmation number to the participant</li>
          <li>Receipt is automatically emailed</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Payment Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Full Payment:</strong> Pay the entire remaining balance</li>
          <li><strong>Partial Payment:</strong> Pay a specific amount toward the balance</li>
          <li><strong>Deposit Only:</strong> Pay just the required deposit</li>
        </ul>

        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Security Note:</strong> Never store or write down card numbers. Enter them directly
            into the secure payment form and confirm the transaction is complete before ending the call.
          </p>
        </div>
      </div>
    )
  },

  "staff-volunteer": {
    title: "Staff & Volunteer Registration",
    content: (
      <div className="space-y-4">
        <p>
          ChiRho Events provides a separate registration pathway for staff, volunteers, and vendor
          booth workers. This option appears at the bottom of your event&apos;s registration page.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Enabling Staff/Volunteer Registration</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Edit &gt; Step 2: Registration</strong></li>
          <li>Find the <strong>Staff & Volunteer Settings</strong> section</li>
          <li>Toggle <strong>Enable Staff Registration</strong> on</li>
          <li>Optionally enable <strong>Volunteer Registration</strong></li>
          <li>Set pricing for staff/volunteer registration (can be $0 for free)</li>
          <li>Save your settings</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Where It Appears</h3>
        <p>
          Once enabled, a link appears at the <strong>bottom of your event registration page</strong>:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>&quot;Are you staff or a volunteer? Register here&quot;</li>
          <li>&quot;Vendor booth staff? Click here to register&quot;</li>
        </ul>
        <p className="mt-2">
          This keeps the main registration flow clean while providing easy access for staff.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Staff Registration Types</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Event Staff:</strong> Your organization&apos;s team members</li>
          <li><strong>Volunteers:</strong> People helping at the event</li>
          <li><strong>Vendor Booth Staff:</strong> Workers for registered vendors (use vendor code)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Vendor Booth Staff</h3>
        <p>When vendors are approved, they receive a <strong>Vendor Code</strong>. Their booth workers:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Click the staff registration link</li>
          <li>Select &quot;Vendor Booth Staff&quot;</li>
          <li>Enter the vendor code provided by their employer</li>
          <li>Complete registration with their personal details</li>
          <li>Are linked to the vendor for tracking purposes</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Staff Registration Fields</h3>
        <p>Staff registrations collect:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Name and contact information</li>
          <li>Role/position at event</li>
          <li>T-shirt size</li>
          <li>Dietary restrictions</li>
          <li>Emergency contact</li>
          <li>Housing needs (if applicable)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Managing Staff Registrations</h3>
        <p>View and manage staff from <strong>Event Dashboard &gt; Registrations &gt; Staff</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View all staff and volunteer registrations</li>
          <li>Filter by type (staff, volunteer, vendor booth)</li>
          <li>Track form completion and payment status</li>
          <li>Export staff lists for badges and scheduling</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Capacity Note:</strong> Staff and volunteer registrations are completely separate from
            your event&apos;s attendee capacity. Adding staff does <em>not</em> reduce the spots available
            for regular group or individual registrants. There is no cap on the number of staff you can register.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Liability Forms for Staff</h3>
        <p>
          If liability forms are enabled on your event, staff are included in that requirement.
          After registering, each staff member receives a secure link to complete their form.
          Staff cannot be checked in at the event until their form is complete.
        </p>
      </div>
    )
  },

  "liability-individual": {
    title: "Liability Forms for Individuals",
    content: (
      <div className="space-y-4">
        <p>
          Individual registrations can require liability forms just like group registrations.
          The form type is automatically determined based on the participant&apos;s age.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Enabling Liability Forms</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Edit &gt; Step 3: Features</strong></li>
          <li>Find <strong>Liability Forms</strong> section</li>
          <li>Toggle <strong>Require Forms for Individual Registration</strong> on</li>
          <li>Save your settings</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">How It Works</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Form type is determined by age at time of event</li>
          <li><strong>Under 18:</strong> Youth U18 form (requires parent/guardian completion)</li>
          <li><strong>18 and older:</strong> Adult form (self-completion)</li>
          <li>Form link is included in registration confirmation email</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Under-18 Flow</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Youth registers and provides parent/guardian email</li>
          <li>Parent receives email with secure link</li>
          <li>Link is valid for 7 days</li>
          <li>Parent completes medical info, emergency contacts, and signature</li>
          <li>Form is submitted and PDF generated</li>
          <li>Both youth and parent receive confirmation</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Adult Flow</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Individual registers for the event</li>
          <li>Receives email with form completion link</li>
          <li>Completes form directly (no parent needed)</li>
          <li>Provides medical info, emergency contacts, insurance</li>
          <li>Signs electronically</li>
          <li>PDF is generated and stored</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Information Collected</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Medical conditions and medications</li>
          <li>Allergies (food and medication)</li>
          <li>Dietary restrictions</li>
          <li>ADA accommodations needed</li>
          <li>Two emergency contacts</li>
          <li>Insurance information (provider, policy number)</li>
          <li>Electronic signature with consent acknowledgments</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Admin Management</h3>
        <p>Track individual forms from <strong>Event Dashboard &gt; Poros/Liability &gt; Individuals</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View completion status: Not Started, Pending (waiting on parent), Completed</li>
          <li>Resend form emails</li>
          <li>Download completed PDFs</li>
          <li>View medical alerts and emergency contacts</li>
          <li>Approve or deny forms if review is required</li>
        </ul>
      </div>
    )
  },

  "landing-page": {
    title: "Customizing Your Landing Page",
    content: (
      <div className="space-y-4">
        <p>
          Create a beautiful, branded landing page for your event with customizable colors,
          images, and content sections.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Landing Page Settings</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Edit</strong></li>
          <li>Navigate to <strong>Step 6: Landing Page</strong></li>
          <li>All customization options are on this page</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Theme Customization</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Background Image:</strong> Upload a hero image (recommended 1920x1080px, max 5MB)</li>
          <li><strong>Primary Color:</strong> Main color for buttons and headers (default: navy)</li>
          <li><strong>Secondary Color:</strong> Accent color for highlights (default: gold)</li>
          <li><strong>Overlay Color:</strong> Color overlay on background image</li>
          <li><strong>Overlay Opacity:</strong> 0-100% to control image darkness</li>
        </ul>

        <div className="bg-red-50 border-l-4 border-red-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Important:</strong> When uploading a background image, make sure to <strong>save your
            settings</strong> after the upload completes. The image upload and settings save are separate
            actions—if you don&apos;t save, your image may not appear!
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Content Sections</h3>
        <p>Toggle these sections on or off and customize their content:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Show Price:</strong> Display pricing information</li>
          <li><strong>Show Schedule:</strong> Event agenda/schedule</li>
          <li><strong>Show FAQ:</strong> Frequently asked questions (use Q: and A: format)</li>
          <li><strong>Show What&apos;s Included:</strong> What participants get</li>
          <li><strong>Show What to Bring:</strong> Packing list</li>
          <li><strong>Show Contact Info:</strong> How to reach organizers</li>
          <li><strong>Show Event Capacity:</strong> Total attendee count</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Countdown Timer</h3>
        <p>Display countdown timers before registration opens or closes:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Location:</strong> Hero section, sticky top bar, or registration section</li>
          <li><strong>Before Opening:</strong> Show countdown until registration opens</li>
          <li><strong>Before Closing:</strong> Show countdown until registration closes</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Availability Display</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Show Spots Remaining:</strong> Display available capacity</li>
          <li><strong>Threshold:</strong> Only show when spots drop below this number (default: 20)</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Tips for a Great Landing Page</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Use high-quality images that represent your event</li>
          <li>Keep descriptions concise and scannable</li>
          <li>Include all essential information (dates, location, what to expect)</li>
          <li>Test on mobile—most visitors will view on phones</li>
          <li>Always save after making changes!</li>
        </ul>
      </div>
    )
  },

  "poros-public": {
    title: "Public Poros Portal",
    content: (
      <div className="space-y-4">
        <p>
          The Public Poros Portal allows participants to look up their housing assignments,
          meal schedules, and other information using their access code or QR code.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">What is the Public Portal?</h3>
        <p>
          Poros (Greek: &quot;Gateway&quot;) provides a participant-facing portal where attendees can:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View their housing/room assignment</li>
          <li>See their meal schedule and colors</li>
          <li>Check their small group assignment</li>
          <li>View seating section</li>
          <li>Access event schedule and information</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">How It Works</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Participants receive their access code via registration email</li>
          <li>They visit the public portal URL for your event</li>
          <li>Enter their access code or scan their QR code</li>
          <li>View their personalized event information</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Portal URL Structure</h3>
        <p>The public portal is accessible at:</p>
        <code className="block bg-gray-100 p-2 rounded mt-2">
          yoursite.com/poros/[access-code]
        </code>

        <h3 className="text-xl font-semibold text-navy mt-6">Enabling Features</h3>
        <p>Control what appears in the public portal from <strong>Event Settings &gt; Poros Features</strong>:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Housing assignments</li>
          <li>Meal schedules</li>
          <li>Small group assignments</li>
          <li>Seating sections</li>
          <li>Custom event information</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">QR Code Posters</h3>
        <p>
          Generate QR code posters for your event that participants can scan to quickly access
          their information:
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Poros</strong></li>
          <li>Click <strong>Generate QR Poster</strong></li>
          <li>Download and print for posting around your venue</li>
        </ol>

        <div className="bg-green-50 border-l-4 border-green-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> Post QR codes at check-in, in common areas, and dining halls so
            participants can quickly look up their assignments without asking staff.
          </p>
        </div>
      </div>
    )
  },

  "poros-liability-wording": {
    title: "Setting Up Liability Form Wording",
    content: (
      <div className="space-y-4">
        <p>
          Every piece of text participants see on their liability forms — section headings, help text,
          consent statements, and legal waivers — can be customized per event and per form type.
          There are two tabs that control all of this, both found in the same place.
        </p>

        <div className="bg-beige border border-gold/30 rounded-lg p-4">
          <p className="font-semibold text-navy">Where to find it:</p>
          <p className="text-gray-600 mt-1">
            Admin Dashboard → Events → [Your Event] → <strong>Poros / Liability</strong>
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Tab 1 — Waiver Templates</h3>
        <p>
          This tab controls the <strong>legal consent text</strong> that participants read and agree to
          at the bottom of each form — the actual wording of the waivers.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Select the <strong>form type</strong> at the top: Youth U18, Youth 18+/Chaperone, Clergy, or Religious</li>
          <li>Edit any of the five text fields:
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
              <li><strong>General Waiver & Release</strong> — displayed at the top of the consent section</li>
              <li><strong>Medical Release Authorization</strong> — shown next to the medical consent checkbox</li>
              <li><strong>Photo & Video Consent</strong> — shown next to the photo consent checkbox</li>
              <li><strong>Transportation Consent</strong> — shown next to the transportation checkbox</li>
              <li><strong>Emergency Treatment Authorization</strong> — shown next to that checkbox</li>
            </ul>
          </li>
          <li>Click <strong>Fill Defaults</strong> to load pre-written starter text you can edit from</li>
          <li>Use <strong>Preview Form</strong> to see exactly how it will look before saving</li>
          <li>Repeat for each form type — each type has its own independent template</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Tab 2 — Section Config</h3>
        <p>
          This tab controls the <strong>section headings, help text, and layout</strong> of each part of
          the form — what shows, what&apos;s required, and what it says.
        </p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Select the <strong>participant type</strong> (Youth U18, Chaperone, Priest, Deacon, etc.)</li>
          <li>For each section you can:
            <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
              <li><strong>Custom Label</strong> — rename the section heading (e.g. change &quot;Medical Information&quot; to your preferred wording)</li>
              <li><strong>Custom Help Text</strong> — add a note shown below the heading to guide participants</li>
              <li><strong>Enable / Disable</strong> — hide sections your event doesn&apos;t need</li>
              <li><strong>Required / Optional</strong> — control whether participants must fill it out</li>
              <li><strong>Reorder</strong> — use the up/down arrows to change section order</li>
            </ul>
          </li>
          <li>Save — changes go live immediately for anyone opening a form with your event&apos;s access code</li>
        </ol>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
          <p className="font-semibold text-blue-900">Tip</p>
          <p className="text-blue-800 text-sm mt-1">
            Templates are per form type, but Section Config is per participant type — so you can have
            different section layouts for priests vs. chaperones even though they share the same waiver template.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Available Sections</h3>
        <ul className="list-disc list-inside space-y-1 text-gray-600">
          <li>Basic Information</li>
          <li>Medical Information</li>
          <li>Emergency Contacts</li>
          <li>Insurance Information</li>
          <li>Clergy Information (clergy forms only)</li>
          <li>Housing Preferences</li>
          <li>Safe Environment Certificate</li>
          <li>Letter of Good Standing</li>
          <li>Consent & Signature</li>
        </ul>
      </div>
    )
  },

  "custom-reports": {
    title: "Custom Report Builder",
    content: (
      <div className="space-y-4">
        <p>
          The custom report builder allows you to create tailored reports with exactly the data
          you need, selecting specific fields and filters.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing Custom Reports</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Event Dashboard &gt; Reports</strong></li>
          <li>Click <strong>Custom Report</strong> or <strong>Create New Report</strong></li>
          <li>Configure your report settings</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Building a Custom Report</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Select Data Type:</strong> Groups, Individuals, Staff, Vendors, etc.</li>
          <li><strong>Choose Fields:</strong> Select which columns to include</li>
          <li><strong>Apply Filters:</strong> Narrow down by status, date, housing type, etc.</li>
          <li><strong>Set Sort Order:</strong> Organize results by any field</li>
          <li><strong>Preview:</strong> See a sample of your report</li>
          <li><strong>Export:</strong> Download as CSV or PDF</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Available Fields</h3>
        <p>Common fields you can include:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Registration:</strong> Name, email, phone, registration date, type</li>
          <li><strong>Financial:</strong> Amount due, amount paid, balance, payment status</li>
          <li><strong>Housing:</strong> Housing type, room assignment, building</li>
          <li><strong>Forms:</strong> Liability form status, completion date</li>
          <li><strong>Medical:</strong> Dietary restrictions, allergies, medications</li>
          <li><strong>Check-in:</strong> Check-in status, check-in time</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Filter Options</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Registration date range</li>
          <li>Payment status (paid, partial, unpaid)</li>
          <li>Form completion status</li>
          <li>Housing type</li>
          <li>Registration type (group, individual, staff)</li>
          <li>Check-in status</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Saving Report Templates</h3>
        <p>Save your custom report configuration to reuse later:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Build your report with desired fields and filters</li>
          <li>Click <strong>Save Template</strong></li>
          <li>Give it a descriptive name</li>
          <li>Access saved templates from the Reports dropdown</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Export Formats</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>CSV:</strong> Open in Excel, Google Sheets for further analysis</li>
          <li><strong>PDF:</strong> Formatted document for printing or sharing</li>
        </ul>
      </div>
    )
  },

  "notifications": {
    title: "Notifications & Email Digest",
    content: (
      <div className="space-y-4">
        <p>
          Stay informed about your event activity with automated notifications and
          configurable email digests.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Notification Types</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>New Registration:</strong> When someone registers for your event</li>
          <li><strong>Payment Received:</strong> When a payment is processed</li>
          <li><strong>Form Completed:</strong> When a liability form is submitted</li>
          <li><strong>Waitlist Join:</strong> When someone joins the waitlist</li>
          <li><strong>Capacity Alerts:</strong> When event approaches capacity</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Enabling Email Digest</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Organization Settings &gt; Notifications</strong></li>
          <li>Find the <strong>Email Digest</strong> section</li>
          <li>Toggle <strong>Enable Email Digest</strong> on</li>
          <li>Select frequency: Daily or Weekly</li>
          <li>Choose which events to include</li>
          <li>Save your preferences</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Email Digest Contents</h3>
        <p>Your digest email includes:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Summary of new registrations since last digest</li>
          <li>Total payments received</li>
          <li>Outstanding balances</li>
          <li>Form completion progress</li>
          <li>Capacity status for each event</li>
          <li>Waitlist activity</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Configuring Notifications</h3>
        <p>Choose which notifications you want to receive:</p>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to <strong>Organization Settings &gt; Notifications</strong></li>
          <li>Toggle individual notification types on/off</li>
          <li>Set thresholds for capacity alerts</li>
          <li>Choose delivery method (email, in-app, or both)</li>
          <li>Save your settings</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Team Notifications</h3>
        <p>Different team members can have different notification preferences:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Each team member configures their own preferences</li>
          <li>Admins can set organization-wide defaults</li>
          <li>Event-specific notifications can be customized per event</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> Daily digests are great during busy registration periods,
            while weekly digests work well for events further out.
          </p>
        </div>
      </div>
    )
  },

  // ===== VENDOR DOCUMENTATION =====

  "vendor-registration": {
    title: "Vendor Booth Registration",
    content: (
      <div className="space-y-4">
        <p>
          Vendors can apply to have a booth at events through the vendor registration system.
          This guide explains the application process and what to expect.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Finding Vendor Registration</h3>
        <p>
          Vendor registration is available on event pages where the organizer has enabled it.
          Look for a link at the bottom of the registration page:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>&quot;Interested in being a vendor? Apply here&quot;</li>
          <li>&quot;Vendor booth registration&quot;</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Application Process</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Submit Application:</strong> Provide business information and booth preferences</li>
          <li><strong>Wait for Review:</strong> Event organizers will review your application</li>
          <li><strong>Receive Decision:</strong> You&apos;ll be notified of approval or rejection</li>
          <li><strong>Pay Invoice:</strong> If approved, pay the booth fee</li>
          <li><strong>Access Portal:</strong> Use your vendor code to manage your booth</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Application Requirements</h3>
        <p>Be prepared to provide:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Business name and contact information</li>
          <li>Description of products/services</li>
          <li>Booth size preference (small, medium, large)</li>
          <li>Special requirements (electricity, table setup, etc.)</li>
          <li>Contact email and phone number</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Booth Tiers</h3>
        <p>Events typically offer different booth options:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Small Booth:</strong> Basic space, typically 10x10 feet</li>
          <li><strong>Medium Booth:</strong> Larger space with extras like electricity</li>
          <li><strong>Large/Premium Booth:</strong> Premium location with full amenities</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">After Approval</h3>
        <p>Once approved, you&apos;ll receive:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Approval email with payment instructions</li>
          <li>Invoice for booth fees</li>
          <li><strong>Vendor Code</strong> for booth staff registration</li>
          <li><strong>Access Code</strong> for the vendor portal</li>
          <li>Link to register your booth staff</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Capacity Note:</strong> Vendor registrations and their booth staff do <em>not</em> count
            toward the event&apos;s attendee capacity. They are a completely separate track from group and
            individual registrations. Only regular attendee registrations affect your event&apos;s capacity limits.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Vendor vs. Regular Registration</h3>
        <p>Vendor registration is an <strong>application process</strong>, not an instant confirmation:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li><strong>Regular attendees</strong> register and are confirmed immediately (subject to capacity)</li>
          <li><strong>Vendors</strong> submit an application and must wait for admin approval</li>
          <li>Vendors are notified by email when approved or rejected</li>
          <li>Payment is only collected after approval</li>
        </ul>
      </div>
    )
  },

  "vendor-portal": {
    title: "Using the Vendor Portal",
    content: (
      <div className="space-y-4">
        <p>
          The Vendor Portal is your hub for managing your booth, staff, payments,
          and business information.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Accessing the Portal</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Go to the vendor portal link provided in your approval email</li>
          <li>Enter your <strong>Access Code</strong></li>
          <li>Confirm your business name</li>
          <li>Access your dashboard</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Portal Features</h3>

        <h4 className="text-lg font-medium text-navy mt-4">Business Information</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View your submitted application details</li>
          <li>See your selected booth tier and description</li>
          <li>Check your application status</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">Vendor Code</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Display your unique vendor code</li>
          <li>Copy code to share with your booth staff</li>
          <li>Link to staff registration page</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">Booth Staff Management</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View all registered booth staff</li>
          <li>See staff details: name, email, role, t-shirt size</li>
          <li>Track liability form completion</li>
          <li>Monitor check-in status at event</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">Invoice & Payment</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>View itemized invoice</li>
          <li>See total due, amount paid, and balance</li>
          <li>Pay online with credit card</li>
          <li>Download payment receipts</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">Lead Retrieval</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Scan attendees&apos; name badges at your booth (when the organizer turns it on)</li>
          <li>Add tags and notes to each lead</li>
          <li>Email your leads through ChiRho and download a CSV</li>
          <li>See <strong>Scanning Badges for Leads</strong> for the details</li>
        </ul>

        <h4 className="text-lg font-medium text-navy mt-4">Logo Upload</h4>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Upload your business logo</li>
          <li>Accepted formats: JPEG, PNG, GIF, WebP</li>
          <li>Maximum file size: 5MB</li>
          <li>Logo may be displayed on event materials</li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 mt-4">
          <p className="text-sm">
            <strong>Tip:</strong> Keep your vendor code confidential and only share it with
            people you want to register as your booth staff.
          </p>
        </div>
      </div>
    )
  },

  "vendor-staff": {
    title: "Managing Booth Staff",
    content: (
      <div className="space-y-4">
        <p>
          Register your booth workers so they have access to the event and can help
          run your vendor booth.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Registering Booth Staff</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Get your <strong>Vendor Code</strong> from the vendor portal</li>
          <li>Share the staff registration link with your workers</li>
          <li>Staff visit the link and enter the vendor code</li>
          <li>They complete the registration form</li>
          <li>Staff may need to complete a liability form</li>
          <li>Staff appear in your portal once registered</li>
        </ol>

        <h3 className="text-xl font-semibold text-navy mt-6">Staff Registration Info</h3>
        <p>Each staff member provides:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Name and contact information</li>
          <li>Role at your booth</li>
          <li>T-shirt size</li>
          <li>Dietary restrictions</li>
          <li>Emergency contact</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Staff Pricing</h3>
        <p>
          Booth staff registration may have a fee set by the event organizer. This covers:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Event access badge</li>
          <li>Meals (if included)</li>
          <li>Event materials</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Tracking Your Staff</h3>
        <p>From your vendor portal, you can see:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>List of all registered booth workers</li>
          <li>Their contact information</li>
          <li>Liability form completion status</li>
          <li>Check-in status at the event</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Staff Liability Forms</h3>
        <p>If required by the event, staff must complete liability forms:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Form link is sent via email after registration</li>
          <li>Must be completed before check-in</li>
          <li>Includes medical and emergency contact information</li>
        </ul>
      </div>
    )
  },

  "vendor-leads": {
    title: "Scanning Badges for Leads",
    content: (
      <div className="space-y-4">
        <p>
          When the event organizer turns on lead retrieval, your vendor portal gets a lead scanner.
          Scan the QR code on an attendee&apos;s name badge and they&apos;re added to your lead list.
          It&apos;s an easy way to keep track of who wants more information, whether that&apos;s
          about your religious community, a retreat, or something you sell.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Scanning at Your Booth</h3>
        <ol className="list-decimal list-inside space-y-2 text-gray-600 mt-2">
          <li>Open your vendor portal and click <strong>Open Lead Scanner</strong></li>
          <li>Optionally type your name so you know who scanned whom</li>
          <li>Tap <strong>Scan Badge</strong> and point your phone camera at the badge QR code</li>
          <li>Tap quick tags like <em>Vocations info</em> or <em>Wants more info</em>, add notes, and save</li>
          <li>Tap <strong>Scan next badge</strong> for the next visitor</li>
        </ol>
        <p>
          Scanning the same person twice doesn&apos;t create a duplicate. It just opens their existing lead.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Booth Staff</h3>
        <p>
          Everyone working your booth can scan on their own phone. Copy the <strong>Booth Staff Link</strong>
          from the Lead Retrieval card in your portal and send it to them. Booth staff can scan badges and add
          notes and tags. Only the main vendor contact (signed in with the access code) can download the CSV,
          email leads, or remove a lead.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">What You Get</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Each lead&apos;s <strong>name and email</strong></li>
          <li>Phone number and parish/group, only if the organizer chooses to share them</li>
          <li>Your own tags and notes</li>
        </ul>

        <div className="bg-amber-50 border-l-4 border-amber-500 p-4 mt-4">
          <p className="text-sm">
            <strong>Attendees under 18:</strong> you&apos;ll never see a minor&apos;s own contact information.
            Their lead lists their group leader instead, and when you email them, ChiRho sends your message to the
            group leader and asks them to pass it along to the family. If several teens from one group stopped by,
            their leader gets one email listing all of them.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Following Up</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Click <strong>Email all leads</strong>, or select some leads first to email just those</li>
          <li>Emails come from <strong>vendors@chirhoevents.com</strong> under your business name, and replies go straight to your email</li>
          <li>Each email has an unsubscribe link. Leads who unsubscribe won&apos;t get more emails from you</li>
          <li>You can email leads until <strong>30 days after the event</strong>, up to 5 sends a day</li>
          <li>Click <strong>Download CSV</strong> any time to export your full lead list</li>
        </ul>
      </div>
    )
  },

  "vendor-future": {
    title: "Upcoming Vendor Features",
    content: (
      <div className="space-y-4">
        <p>
          We&apos;re continuously improving the vendor experience. Here are some features
          we&apos;re working on bringing to ChiRho Events.
        </p>

        <div className="bg-green-50 border-l-4 border-green-500 p-4">
          <p className="text-sm">
            <strong>Now available:</strong> lead scanning. Scan attendee badges at your booth, add notes,
            then email your leads or download a CSV. See <strong>Scanning Badges for Leads</strong>.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">Enhanced Vendor Portal</h3>
        <p>Future portal improvements:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Real-time booth traffic analytics</li>
          <li>Product/service showcase pages</li>
          <li>Appointment scheduling with attendees</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Vendor Directory</h3>
        <p>Public vendor listings for events:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Showcase your business on the event page</li>
          <li>Display your logo and description</li>
          <li>Allow attendees to browse vendors before the event</li>
          <li>Enable pre-event engagement</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">Reporting & Analytics</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Detailed reports on booth performance</li>
          <li>Lead conversion tracking</li>
          <li>Event ROI calculations</li>
          <li>Historical comparison across events</li>
        </ul>

        <div className="bg-gray-50 border-l-4 border-gray-400 p-4 mt-4">
          <p className="text-sm">
            Have suggestions for vendor features? Contact the event organizers with your
            feedback—we&apos;re always looking to improve!
          </p>
        </div>
      </div>
    )
  },

  "waitlist-group": {
    title: "Joining the Waitlist as a Group",
    content: (
      <div className="space-y-4">
        <p>
          If a Catholic event you want to bring your group to has filled up (or the
          housing option your group needs is sold out), you don&apos;t have to give up.
          Most events have a waitlist &mdash; you put your name down, and if a spot
          opens up big enough for your group, you get first crack at it.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">1. When to use the waitlist</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>The event page shows &quot;Event is at full capacity&quot; and you see a{' '}
            <strong>Join Waitlist</strong> button instead of Register</li>
          <li>The event still has spots but the housing option you need
            (e.g. on-campus) is sold out</li>
          <li>Registration has closed by date but the organizer is still holding a queue</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">2. What the join form asks you</h3>
        <p>Click <strong>Join Waitlist</strong> on the event page. The form asks:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Your <strong>full name</strong>, <strong>email</strong>, and phone (optional)</li>
          <li>
            <strong>Registration Type: Group</strong> &mdash; if the event only accepts
            groups, this is already selected for you. If both group and individual are
            offered, pick Group.
          </li>
          <li>
            <strong>Your participant mix</strong> &mdash; how many youth, how many
            chaperones, and how many priests. The total party size is calculated from
            the sum. This is the same breakdown you&apos;d enter on the actual
            group-registration form.
          </li>
          <li>
            <strong>Housing preference</strong> &mdash; if the event offers multiple
            housing types (like on-campus and off-campus), pick <em>one</em> for the
            whole group. Groups can&apos;t split members across housing types on the
            waitlist &mdash; if some need on-campus and some need off-campus, submit
            two waitlist entries.
          </li>
          <li>
            <strong>Day-pass option</strong> &mdash; if the event has multiple
            day-pass tickets (Friday, Saturday, etc.), pick which one your group needs.
          </li>
          <li>
            <strong>Notes</strong> &mdash; anything the organizer should know
            (dietary needs, mobility considerations, etc.)
          </li>
        </ul>

        <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 my-4">
          <p className="text-sm">
            <strong>Be honest with the numbers.</strong> The organizer decides who
            to invite off the waitlist partly based on the size and mix. If you
            waitlist for 20 spots and then only actually need 10, you&apos;ve been
            holding a bigger reservation than you needed &mdash; and someone else
            might have gotten a chance. Update the count if it changes; you can ask
            the organizer to adjust your entry.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">3. What happens after you submit</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>You&apos;ll see a confirmation on-screen and get an email with your
            position in the queue (e.g. &quot;You&apos;re #3&quot;)</li>
          <li>Position is first-come, first-served by the time you joined</li>
          <li>The organizer sees your entry with all the info you provided</li>
          <li>You wait &mdash; there&apos;s no action required from you until
            (and if) spots open up</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">4. When you get invited</h3>
        <p>
          If spots open up matching what you asked for, you&apos;ll get an email
          titled &quot;A Spot is Available!&quot; with a secure link. Clicking it
          opens your <strong>invitation page</strong> which shows:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>A countdown &mdash; you have <strong>48 hours</strong> to register
            before the invitation expires</li>
          <li>Event details (date, location, organizer)</li>
          <li>The number of spots being offered and the option (housing / day-pass)</li>
          <li>A big <strong>Register as a Group</strong> button that takes you to
            the standard group-registration flow with the waitlist bypass already
            applied &mdash; even if the event is technically at capacity, your
            invitation lets you through</li>
          <li>
            A <strong>&quot;This offer doesn&apos;t work &mdash; decline and stay
            on waitlist&quot;</strong> button at the bottom
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">5. Counter-offers &mdash; when the offer differs from what you asked</h3>
        <p>
          Sometimes the organizer can&apos;t give you exactly what you requested.
          Maybe you asked for 20 on-campus spots but only 12 opened up &mdash; they
          can send you an invite for 12 on-campus, or for 20 off-campus. In that
          case, your invitation page shows a side-by-side comparison:
        </p>
        <div className="bg-beige border-2 border-tan rounded-lg p-4 my-3 text-sm">
          <p className="mb-2 uppercase tracking-wide text-xs text-gray-500">You asked for</p>
          <p className="font-medium text-navy mb-3">20 spots (16 youth + 4 chaperones) &mdash; On-Campus</p>
          <p className="mb-2 uppercase tracking-wide text-xs text-navy">We&apos;re offering</p>
          <p className="font-semibold text-navy">12 spots (10 youth + 2 chaperones) &mdash; On-Campus</p>
        </div>
        <p>
          You have two choices:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>
            <strong>Accept</strong> by clicking Register as a Group. You&apos;ll go
            through the normal registration flow, but the offer is now the contract &mdash;
            you can only register for exactly what was offered (12 people, on-campus).
            The system will block you if you try to register for anything different.
          </li>
          <li>
            <strong>Decline</strong> by clicking &quot;This offer doesn&apos;t work.&quot;
            Your entry goes back on the waitlist and the seats are released for someone
            else. You keep your original spot in the queue &mdash; you&apos;re not sent
            to the back of the line for declining.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">6. If your invitation expires</h3>
        <p>
          If you don&apos;t register within 48 hours, the invitation expires
          automatically. Your seats are released back to the event. Your entry gets
          marked <strong>Expired</strong> and you won&apos;t be automatically
          re-invited &mdash; but you can email the organizer to be put back on the
          queue if you&apos;re still interested. If the event is still filling up,
          they can often re-invite you.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Tips</h3>
        <div className="bg-green-50 border-l-4 border-green-400 p-4">
          <ul className="list-disc list-inside space-y-2 text-sm">
            <li>
              Check your inbox (and spam folder!) for a few days after joining &mdash;
              spots can open up on short notice
            </li>
            <li>
              Reply to the organizer within the 48-hour window even if you&apos;re
              waiting on a decision; they can extend or re-send in most cases
            </li>
            <li>
              Only put down the mix you can actually bring &mdash; over-asking hurts
              your odds and takes seats from other groups
            </li>
            <li>
              A counter-offer isn&apos;t a rejection &mdash; take it as &quot;this
              is what we can do right now&quot; and decide honestly whether it works
            </li>
          </ul>
        </div>
      </div>
    )
  },

  "waitlist-individual": {
    title: "Joining the Waitlist as an Individual",
    content: (
      <div className="space-y-4">
        <p>
          If an event you want to attend is full &mdash; or the specific housing or
          day-pass option you need is sold out &mdash; joining the waitlist puts your
          name down for the next available spot. When one opens up matching what you
          asked for, you get an email with a link to register.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">1. When to use the waitlist</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>The event page shows a <strong>Join Waitlist</strong> button instead of Register</li>
          <li>The event has open spots but the specific housing type you need
            (like on-campus, single room) is full</li>
          <li>The specific day-pass you want (Saturday only, VIP pass, etc.) is sold out
            even though the event isn&apos;t</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">2. What the join form asks you</h3>
        <p>Click <strong>Join Waitlist</strong> on the event page. The form asks:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>Your <strong>full name</strong>, <strong>email</strong>, and phone (optional)</li>
          <li>
            <strong>Registration Type: Individual</strong> &mdash; if the event only
            accepts individuals, this is set for you. If both are offered, pick
            Individual. (Party size is automatically 1 &mdash; that&apos;s what
            individual registration is.)
          </li>
          <li>
            <strong>Ticket type</strong> &mdash; if the event offers both general
            admission (with housing) and day-pass tickets, pick which one you want
          </li>
          <li>
            <strong>Housing preference</strong> &mdash; if the event has multiple
            housing options (on-campus, off-campus), pick the one you want. If you
            pick on-campus, you can also pick your <strong>room type</strong>
            (single, double, triple, quad) if the event tracks those separately.
          </li>
          <li>
            <strong>Day-pass option</strong> &mdash; if you picked day-pass and the
            event has multiple options (Friday, Saturday, etc.), pick which one
          </li>
          <li>
            <strong>Notes</strong> &mdash; dietary needs, accessibility, or anything
            else the organizer should know
          </li>
        </ul>

        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 my-4">
          <p className="text-sm">
            <strong>Be specific.</strong> The organizer will only invite you when a
            spot opens for the <em>exact</em> option you picked. If you waitlist for
            an on-campus single room, you won&apos;t be invited when a bed opens in
            a quad room &mdash; even though technically both are on-campus. If
            you&apos;re flexible, you can leave a note saying so, or submit multiple
            waitlist entries with different preferences.
          </p>
        </div>

        <h3 className="text-xl font-semibold text-navy mt-6">3. What happens after you submit</h3>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>You&apos;ll see a confirmation on-screen and get an email with your
            position in the queue</li>
          <li>Position is first-come, first-served by the time you joined</li>
          <li>You wait &mdash; nothing further to do until spots open up</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">4. When you get invited</h3>
        <p>
          If a matching spot opens up, you&apos;ll get an email titled
          &quot;A Spot is Available!&quot; with a secure link. Clicking it opens
          your <strong>invitation page</strong> which shows:
        </p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>A countdown &mdash; you have <strong>48 hours</strong> to register</li>
          <li>The option being offered (housing type, room type, or day-pass)</li>
          <li>A big <strong>Register as Individual</strong> button that takes you
            straight into the normal individual-registration flow &mdash; the invitation
            lets you register even if the event is technically at capacity</li>
          <li>A <strong>&quot;This offer doesn&apos;t work &mdash; decline and stay
            on waitlist&quot;</strong> button at the bottom</li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">5. Counter-offers &mdash; a different option than you asked for</h3>
        <p>
          Sometimes the option you originally asked for still isn&apos;t available,
          but a similar one is. The organizer can send you an invitation for the
          alternative &mdash; e.g. you waitlisted for on-campus, they&apos;re
          offering off-campus. In that case, your invitation page shows a
          comparison:
        </p>
        <div className="bg-beige border-2 border-tan rounded-lg p-4 my-3 text-sm">
          <p className="mb-2 uppercase tracking-wide text-xs text-gray-500">You asked for</p>
          <p className="font-medium text-navy mb-3">1 spot &mdash; On-Campus (single room)</p>
          <p className="mb-2 uppercase tracking-wide text-xs text-navy">We&apos;re offering</p>
          <p className="font-semibold text-navy">1 spot &mdash; Off-Campus</p>
        </div>
        <p>You have two choices:</p>
        <ul className="list-disc list-inside space-y-2 text-gray-600 mt-2">
          <li>
            <strong>Accept</strong> by clicking Register. You&apos;ll register for
            exactly what was offered &mdash; the system won&apos;t let you change
            the option at registration time. If you accepted an off-campus invite,
            trying to register on-campus at the last step will show an error.
          </li>
          <li>
            <strong>Decline</strong> by clicking &quot;This offer doesn&apos;t work.&quot;
            Your entry goes back on the waitlist, the spot is released for someone
            else, and you keep your position &mdash; you&apos;re not moved to the
            back of the line for declining. You&apos;ll be considered again the next
            time a matching spot opens up.
          </li>
        </ul>

        <h3 className="text-xl font-semibold text-navy mt-6">6. If your invitation expires</h3>
        <p>
          After 48 hours without registering, the invitation expires automatically.
          The spot is released to someone else and your entry is marked{' '}
          <strong>Expired</strong>. You won&apos;t be automatically re-invited, but
          if you&apos;re still interested you can email the organizer directly and
          ask to be put back on the queue.
        </p>

        <h3 className="text-xl font-semibold text-navy mt-6">Tips</h3>
        <div className="bg-green-50 border-l-4 border-green-400 p-4">
          <ul className="list-disc list-inside space-y-2 text-sm">
            <li>Check your email (including spam) for a few days after joining</li>
            <li>
              If you&apos;re flexible, mention it in the notes &mdash; the organizer
              can send you a counter-offer for a different option and you can
              accept it
            </li>
            <li>
              Register right away when you get an invitation &mdash; 48 hours goes
              faster than you think, and once it expires the spot goes to someone else
            </li>
            <li>
              Only decline if the offer really doesn&apos;t work &mdash; you keep
              your queue position, but there&apos;s no guarantee another spot will
              open before the event
            </li>
          </ul>
        </div>
      </div>
    )
  },
}

export default function DocsPage() {
  const [activeSection, setActiveSection] = useState("overview")
  const [searchQuery, setSearchQuery] = useState("")

  // Deep links (?section=create-event) let emails and other docs open a
  // specific guide.
  useEffect(() => {
    const section = new URLSearchParams(window.location.search).get("section")
    if (section && docContent[section]) setActiveSection(section)
  }, [])

  const showSection = (id: string) => {
    setActiveSection(id)
    window.history.replaceState(null, "", `/docs?section=${id}`)
  }

  const query = searchQuery.trim().toLowerCase()

  const searchResults = query
    ? docSections.flatMap((section) =>
        section.items
          .filter((item) => item.title.toLowerCase().includes(query) || section.title.toLowerCase().includes(query))
          .map((item) => ({ ...item, sectionTitle: section.title }))
      )
    : []

  const currentDoc = docContent[activeSection] || docContent["overview"]

  const handleResultClick = (id: string) => {
    showSection(id)
    setSearchQuery("")
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <PublicNav currentPage="/docs" />

      {/* Navy Header */}
      <header className="bg-navy text-white py-12">
        <div className="container mx-auto px-4">
          <h1 className="text-3xl md:text-4xl font-bold">Documentation</h1>
          <p className="text-gray-300 mt-2">Everything you need to use ChiRho Events</p>

          {/* Search Bar */}
          <div className="mt-6 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
              <Input
                type="text"
                placeholder="Search documentation..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10 bg-white text-gray-900"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className="lg:w-64 flex-shrink-0">
            <nav className="sticky top-24 space-y-6">
              {docSections.map((section) => (
                <div key={section.id}>
                  <h3 className="flex items-center text-sm font-semibold text-navy uppercase tracking-wide mb-2">
                    <section.icon className="h-4 w-4 mr-2" />
                    {section.title}
                  </h3>
                  <ul className="space-y-1">
                    {section.items.map((item) => (
                      <li key={item.id}>
                        <button
                          onClick={() => showSection(item.id)}
                          className={`w-full text-left px-3 py-2 text-sm rounded-md transition-colors ${
                            activeSection === item.id
                              ? 'bg-gold/20 text-navy font-medium'
                              : 'text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          {item.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1 min-w-0">
            {query ? (
              <Card>
                <CardContent className="p-8">
                  <h2 className="text-xl font-bold text-navy mb-1">
                    {searchResults.length === 0
                      ? `No results for "${searchQuery}"`
                      : `${searchResults.length} result${searchResults.length === 1 ? '' : 's'} for "${searchQuery}"`}
                  </h2>
                  {searchResults.length === 0 ? (
                    <div className="mt-8 text-center py-8">
                      <HelpCircle className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                      <p className="text-gray-500">Try different keywords, or <button onClick={() => setSearchQuery("")} className="text-gold hover:underline">clear the search</button> to browse all topics.</p>
                    </div>
                  ) : (
                    <ul className="mt-6 divide-y divide-gray-100">
                      {searchResults.map((result) => (
                        <li key={result.id}>
                          <button
                            onClick={() => handleResultClick(result.id)}
                            className="w-full text-left py-4 px-2 hover:bg-gray-50 rounded-lg transition-colors group"
                          >
                            <p className="text-xs text-gold uppercase tracking-wide mb-1">{result.sectionTitle}</p>
                            <p className="font-medium text-navy group-hover:underline">{result.title}</p>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            ) : (
            <>
              <Card>
                <CardContent className="p-8">
                  <h2 className="text-2xl font-bold text-navy mb-6">{currentDoc.title}</h2>
                  <div className="prose prose-gray max-w-none text-gray-600">
                    {currentDoc.content}
                  </div>
                </CardContent>
              </Card>

              {/* Help Section */}
              <Card className="mt-8 bg-beige border-gold/30">
                <CardContent className="p-6">
                  <div className="flex items-start gap-4">
                    <HelpCircle className="h-6 w-6 text-gold flex-shrink-0 mt-1" />
                    <div>
                      <h3 className="font-semibold text-navy">Need more help?</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        Can&apos;t find what you&apos;re looking for? Visit our{" "}
                        <a href="/support" className="text-gold hover:underline">Support page</a>{" "}
                        or email us at{" "}
                        <a href="mailto:support@chirhoevents.com" className="text-gold hover:underline">
                          support@chirhoevents.com
                        </a>
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </>
            )}
          </main>
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-navy text-white py-8 mt-16">
        <div className="container mx-auto px-4 text-center">
          <p className="text-gray-400">&copy; 2025 ChiRho Events. All rights reserved.</p>
          <div className="mt-4 space-x-6">
            <a href="/privacy" className="text-gray-400 hover:text-gold transition-colors">Privacy Policy</a>
            <a href="/terms" className="text-gray-400 hover:text-gold transition-colors">Terms of Service</a>
            <a href="/cookies" className="text-gray-400 hover:text-gold transition-colors">Cookie Policy</a>
          </div>
        </div>
      </footer>
    </div>
  )
}

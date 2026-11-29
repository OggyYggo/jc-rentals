# Kuyog Bohol — Customer Dashboard as a Mobile App (Instructions for Codex)

Designs are on the design canvas, row "Customer dashboard as a mobile app": **Home: trip waiting for payment**, **Home: confirmed, pickup pass**, **Home: new customer**, **Trips tab**, **Alerts tab**, **Profile tab**, **App shell: tab bar and header rules** (all mobile, 390px).

Goal: on phones the customer area (`/account`) should feel like an app: a bottom tab bar, a Home screen that answers "what do I need to do next?", and one clear action per screen. **Desktop stays exactly as it is** (the sidebar layout and `desktop-account-redirect`).

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- **UI and navigation only.** No changes to booking, payment, cancellation, review, pickup pass, credits or document-verification logic. Reuse the existing data helpers (`customerBookings`, `customerBookingStatus`, `canReviewTrip`, `getCustomerProfile`, `documentStatus`, `hasStaffMembership`). Do not duplicate their rules.
- **Only show features that exist today.** No new features: no chat, no favorites, no wallet. The message button on the pass card is shown only if the app already has a way to contact the owner; otherwise leave it out.
- Mobile only (below `md`). At `md` and up, keep the current `AccountShell` sidebar and desktop pages unchanged. Compare 1280px screenshots before and after.
- Reuse the new patterns from `kuyog-bohol-payment-refresh-back.md` (PageHeader with back and refresh, parent-route map, pull to refresh in standalone mode) and from `kuyog-bohol-connection-states.md`. If they are not implemented yet, build the tab bar so they can be added without rework.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, borders `#E3EEF9` / `#D6E6F7`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A` on `#FDE8E8`. Inter headings, Work Sans body.
- Accessibility: 44px minimum touch targets (tab items 56px high), visible focus rings, `aria-current="page"` on the active tab, `aria-label` on icon-only buttons, text 13px or larger, `prefers-reduced-motion` respected, no information by color alone.

## 0. Look at the code first and report
Open `components/customer/account-shell.tsx`, `profile-home.tsx`, `profile-hub.tsx`, `booking-list.tsx`, `mobile-document-card.tsx`, `document-status.tsx`, `app/account/{layout,page,loading}.tsx`, `app/account/bookings`, `app/account/profile`, `app/account/welcome`, `components/notifications/*` (bell, sign-out form, notifications page and settings), the public site header and footer, the public home and `/cars` pages, and `lib/customer-bookings.ts`. Report: how mobile pages are chosen today (`mobileHub` in `AccountShell`), what `/account` shows on mobile (it is currently the profile), where the notifications list lives (`/notifications`), what data each tab needs, and any difference from this file. Report before coding.

## 1. App shell (mobile)
Board: *App shell: tab bar and header rules*.
- A fixed **bottom tab bar** with four tabs: **Home** (`/account`), **Trips** (`/account/bookings`), **Alerts** (`/notifications`), **Profile** (`/account/profile`).
- Show it on the four tab pages only (and their nested list views). **Hide it** on booking detail, payment, send proof, pickup pass, review, document upload and any flow with a sticky primary button, so the button owns the bottom.
- 56px high plus `env(safe-area-inset-bottom)`; the page content gets the same bottom padding so nothing hides behind it. Active tab: blue label and a light pill behind the icon (`#EAF4FF`). Inactive: muted `#5B6F89`.
- **Badges** count only things the customer must act on: Trips = bookings to pay (`awaiting_payment`) plus trips to rate; Alerts = unread notifications. Show a number up to 9, then "9+". No badge when zero. Never a badge on Home or Profile.
- Tapping the active tab scrolls to the top (and refreshes in standalone mode, as in the refresh spec). Tab switches keep each tab's scroll position if it is cheap to do; otherwise do not.
- **Top app bar** on tab pages: large page title on the left, actions on the right. Home shows no title bar, only the greeting. No back button on tab pages. Detail pages use the PageHeader with back and refresh.
- The public site header is not shown inside the account area on mobile (the tab bar replaces it). The logged-in customer still reaches the public pages with **Find a vehicle** (Home) and a **Browse rentals** row in Profile.
- Do not use `position: fixed` hacks that break iOS keyboards: hide the tab bar while an input is focused.
- Respect existing role redirects (admin and owner never see this).

## 2. Home tab (`/account` on mobile)
Boards: *trip waiting for payment*, *confirmed, pickup pass*, *new customer*.
`/account` on mobile becomes Home. The profile content moves to the Profile tab (section 5). Desktop `/account` still redirects to the desktop pages as today.

Top to bottom:
1. **Greeting**: date (muted) and "Hi, {first name}". Use the first word of the name; if there is no name, "Welcome".
2. **Hero card**, one only, chosen by the most urgent booking:
   1. A booking to pay (`awaiting_payment`): **"Pay in {time left}"** chip (warning), car, dates and pickup place, amount due now, button **Pay now** to the payment step. Use the existing expiry time; do not recompute the rules.
   2. A booking in `payment_review`: "Waiting for owner to confirm", the car and dates, and a note "We'll notify you." No button (or **View booking**).
   3. A **confirmed** booking, next one by start date: "Confirmed" chip, "Pickup in {n} days" (or "Today"), car, date and time, pickup place, a small QR thumbnail, button **Show pickup pass** (opens the existing pass page; the thumbnail is decorative and not scannable). Optional round message button only if a contact path already exists.
   4. A booking in progress (`picked_up`): "On the road", return date and time, **View booking**.
   5. No active booking: the **"Where to in Bohol?"** card with **Find a vehicle** (opens `/cars` or the search).
   If several bookings need action, show the most urgent in the hero and the rest in "Your trips" below.
3. **Quick actions** (three tiles): Find a vehicle, Rate a trip (only if `tripsToRate > 0`; otherwise My trips), Help (`/contact`).
4. **Verification card** when documents are not all approved: "Verify to book", progress bar "{n} of 3", one line from the existing wording in `profile-home.tsx` (reuse that logic), whole card links to `/account/profile?section=documents`. Hide it when all three are approved. For a new customer replace it with the **Get ready in 3 steps** list (account created = done, upload license and ID, add selfie with ID) driven by the same document statuses.
5. **Your trips**: up to 3 recent or relevant bookings as trip cards (thumbnail, car, dates, status chip, reference) and **See all** to the Trips tab. Hide the section for a new customer.
6. **Next steps** (only when a confirmed pickup is within 3 days): "Bring your driver's license", "Arrive 10 minutes early". Wording comes from the content file; keep it short.

Rules:
- Exactly one hero card. Never two competing buttons.
- Status chips reuse `BookingStatusChip` and the existing status mapping (`customerBookingStatus`). Do not invent statuses.
- The page works with partial data: if bookings fail to load, show the greeting, quick actions and a small inline "Couldn't load your trips. Try again." (follow the connection-states spec). Never a blank page.

## 3. Trips tab (`/account/bookings`)
Board: *Trips tab*.
- Title **Trips**, a three-way segmented control: **Upcoming**, **Past**, **To rate** (To rate lists completed trips the customer can review, using `canReviewTrip`; it replaces the separate "My reviews" entry point on mobile but `/account/bookings?view=reviews` keeps working).
- Cards: thumbnail, car, dates, status chip, reference, chevron to the booking detail. The first card needing payment shows a **Pay now** chip.
- Empty states: Upcoming "No upcoming trips. Find a vehicle." (button), Past "Your finished trips will appear here.", To rate "Nothing to rate right now."
- Pull to refresh (standalone mode), as in the refresh spec. Keep the existing `BookingList` behavior (cancel, review dialog, payment links) inside the booking detail; do not change it.
- The current filter set (All, Upcoming, Past) is replaced on mobile by the segmented control. Desktop keeps its filters.

## 4. Alerts tab (`/notifications` on mobile)
Board: *Alerts tab*.
- Title **Alerts**, action **Mark all read** (only if the app already supports it; otherwise omit).
- A **Get booking alerts** card at the top when push is not enabled on this device (reuse the existing push enable flow and the multi-device behavior from `kuyog-bohol-admin-topups-settings-alerts.md`). Hide it once enabled.
- List grouped **Today** and **Earlier**; each row has an icon tile by type (confirmed = green check, payment reminder = clock, review = star, documents = shield), title, one-line text, relative time and an unread dot. Tap opens the related booking or page.
- Empty state: "No alerts yet. We'll tell you when an owner confirms your booking."
- Keep the notifications preferences reachable (a "Settings" icon button in the app bar).
- Do not change how notifications are created or stored.

## 5. Profile tab (`/account/profile`, hub on mobile)
Board: *Profile tab*.
- Compact header: avatar (initials), name, email, "Since {Mon YYYY}", and the verification chip (same chip rules as `ProfileHome`).
- The verification card (same as Home, hidden when complete).
- One grouped list: **Documents and ID** (with "{n} missing" chip), **Personal details**, **My reviews** (with "{n} trip to rate"), **Help and contact**, and **Handover staff** only if the user is staff. Add **Browse rentals** at the end of the group.
- **Sign out** in its own card, danger color, same `SignOutForm`.
- The existing `profile?section=details|documents` sections keep working. Replace the big centered avatar card and the large "Edit profile" button with the compact header; Edit stays under Personal details.
- Remove "My bookings" and "Notifications" from this list on mobile (they are tabs now). Keep them on desktop.

## 6. Install and standalone
- If the app is opened in a normal browser tab (not standalone), the tab bar still shows. Do not add install prompts in this task.
- In standalone mode, all tab pages rely on the refresh and back rules from the refresh spec; do not add a second mechanism.

## 7. Loading, empty and error states
- Home, Trips, Alerts and Profile each have a skeleton that matches their layout (hero card block, list rows). The tab bar is visible during loading so navigation never feels stuck.
- Follow `kuyog-bohol-connection-states.md` for offline and slow states. Each section fails on its own: one failed query must not blank the page.

## 8. Tests
1. 390px: Home, Trips, Alerts and Profile show the tab bar with the right active tab; nothing hides behind it; no horizontal scroll; text 13px or larger. 360px and a small phone (iPhone SE) also checked.
2. A customer with a booking to pay sees the pay hero with the correct time left and amount; **Pay now** opens the payment step; after paying and sending proof the hero changes to "Waiting for owner".
3. A customer with a confirmed booking sees the pickup hero; **Show pickup pass** opens the real pass; "Pickup in n days" is correct around midnight in `Asia/Manila`.
4. A new customer (no bookings, no documents) sees "Where to in Bohol?" and "Get ready in 3 steps"; progress updates as documents are uploaded and approved.
5. A customer with several bookings: the most urgent is the hero, the rest are in Your trips; badges on Trips and Alerts show the right counts and "9+".
6. Trips tab: segments filter correctly; To rate matches `canReviewTrip`; empty states show; pull to refresh works in standalone mode only.
7. Alerts tab: push card shows only when not enabled; unread dots clear when opened; empty state.
8. Profile tab: staff sees Handover staff, others do not; sign out works; section links still open the right section.
9. The tab bar is hidden on booking detail, payment, proof, pass, review and document upload pages, and while a keyboard is open.
10. Desktop (1280px) is unchanged: sidebar, pages and redirects match the before screenshots. Admin and owner redirects still work.
11. Keyboard and screen reader: tab bar is a `nav` with `aria-label`, active tab has `aria-current="page"`, badge counts are read ("Trips, 2 to do").
12. Data failure: break the bookings query; Home still renders with an inline error and retry.
13. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
New booking features, in-app chat, favorites, wallet or credits for customers, redesign of the public home or search, desktop redesign, install prompts, notification logic changes, cancellation or refund changes.

## Codex prompt
*"Read `kuyog-bohol-customer-dashboard-mobile.md`. First report how `AccountShell`, the account pages, the notifications page, booking data helpers and document status work today, and what each tab needs. Then build the mobile app shell (bottom tab bar with Home, Trips, Alerts, Profile and badge counts), the new Home screen with one hero card, the Trips segments, the Alerts layout and the compact Profile as described, using only data and features that already exist. Keep desktop exactly as it is, change no booking, payment, review, pickup or document logic, and let each section fail on its own. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 8, and list anything you could not verify."*

# Kuyog Bohol — Customer and Owner Mobile Screen Updates (Instructions for Codex)

This file lists the **screen changes** that follow from the new product direction. Behaviour, data and rules are in `kuyog-bohol-light-signup-handover-messages.md` (read it first), `kuyog-bohol-easy-signup.md` and `kuyog-bohol-owner-profile-and-fixes.md`. Implement this file together with them so the screens and the logic change at once.

Designs are on the design canvas (all mobile, 390px):
- Row "Customer app updated for light sign-up (no documents, messages, ID kept)": **Customer home: no document card**, **new customer, nothing to upload**, **Customer profile: no verification**, **Customer booking: message owner, ID kept**.
- Row "Owner app updated: messages, customer checks, pickup and ID return": **Owner: More menu updated**, **home with today, messages, reason**, **bookings with check chips**, **booking, return and ID returned**.
These replace the matching older boards (*Customer home*, *Customer profile tab*, owner More sheet, owner bookings) wherever they show verification steps or lack messages.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- Screens only: no change to pricing, down payment, commission, credits, deposits, agents or payment logic. Existing components, tokens and the 4-tab customer bar stay.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A`. Inter headings, Work Sans body. 44px targets, text 13px or larger, inputs 16px or larger.
- Customers who already uploaded documents: keep their data (see main spec); only the **blocking prompts** disappear.

## 0. Look at the code first and report
Search for every place the customer UI shows verification: `components/customer/dashboard-home.tsx` ("Verify to book", "Get ready in 3 steps"), `app/account/page.tsx`, `app/account/profile`, trips and booking detail pages, booking form messages ("complete verification"), alerts and emails mentioning documents or verification, and the Help guides. For the owner: `components/owner/owner-mobile-navigation.tsx`, owner Home, owner bookings list and detail, pickup and return screens, `lib/onboarding/*`. Report the list of files and strings you will change and any component that does not match this file. Report before coding.

## 1. Customer screens
**1.1 Home (`CuU1`, `CuU2`)**
- Remove the "Verify to book" card and the "Get ready in 3 steps" card everywhere.
- Keep the hero (pay now, or confirmed with pickup pass), quick actions, and Your trips.
- Add a **Messages card** under the quick actions when the customer has any booking thread: owner name, the latest message in one line, unread count badge, chevron; opens the thread. Hide it when there are no threads.
- **New customer** (no trips): "Where to in Bohol?" card with **Find a vehicle**, then a card **At pickup, bring** with **Your original driver license** (Self-drive only) and **One valid ID** (Any government ID). No steps, no progress bar. With-driver browsing hides the license row.
- Tab bar stays Home, Trips, Alerts, Profile. A new message adds an unread badge on the **Trips** tab (counts bookings with unread messages) and an item in Alerts.

**1.2 Profile (`CuU3`)**
- Remove the verification chip, the verification progress card and the **Documents and ID** row.
- Rows: **Personal details** (name, phone), **Messages** (unread badge), **Password** ("Add or change a password"; opens the pattern from the owner profile spec), **My reviews**, **Help and contact**; **Sign out** in its own card.
- Customers who have documents on file: keep a read-only "Documents" row under Personal details only if documents exist (history), labelled "Saved documents". No warning states.

**1.3 Booking detail (`CuU4`)**
- Keep status hero (chip, vehicle, dates, place, reference). Add the primary button **Message the owner** under the hero (opens the booking thread).
- **ID kept by the owner** card, shown only when the owner recorded an ID held: "{Owner} is keeping your {driver license / ID}. They return it when you bring the vehicle back." with chip **Not returned yet** (warning) or **Returned** (success) with the time.
- Payment card: Down payment paid, Balance at pickup, Safety deposit (refundable) only when the booking has one.
- Pickup pass and the **At pickup, bring** card stay on the confirmed state (license row only for self-drive). Remove any text telling the customer to complete verification.

**1.4 Booking flow, alerts and copy**
- Booking form and vehicle page: no verification gate or banner. Self-drive shows the one-line "Bring your original license and one valid ID to pickup." (confirm-step wording is in the main spec). Owners who turned on "Ask for license upload" show the upload step only on their vehicles.
- Alerts: remove "Documents approved" and similar items for new customers; add **New message** items. Update the English and Bisaya strings in the content file and the customer Help guide.
- Emails: remove verification reminders sent to customers; keep booking emails.

## 2. Owner screens
**2.1 More menu (`OwU1`)**
- Top card: avatar, business name, email, **View profile** (`/owner/profile`).
- Groups: **Operations** (Calendar, My vehicles, **Messages** with unread badge, Agents, **Customer checks**), **Money** (Credits, Payment settings), **Help** (Help guides, Sign out). Keep any existing item that is not shown (Reports, Payouts etc.) in its current group; report the final list. The More tab shows the unread total.

**2.2 Home (`OwU2`)**
- **Today** card: pickups and returns for today (customer, time, vehicle, mode) with a **Pickup** button (opens the handover sheet from the main spec) or **Return** button (opens the return flow). Hide the card when empty.
- **Messages** card: latest message and unread count; hidden when none.
- **Not visible to customers yet** card (warning) shown only when `owner_can_accept` is false, with the **exact reason** and a fix button (for example "Your credits are ₱300. You need ₱500 to appear to customers." with **Top up credits**; "Your payment QR is not verified yet."; "Your account is switched off. Contact us."). Wording and logic as in `kuyog-bohol-owner-profile-and-fixes.md` section 3. The setup checklist remains for new owners and never says complete while this card shows.

**2.3 Bookings list (`OwU3`)**
- Segment: **Active / Upcoming / Past**. Each row: customer name, vehicle and dates, relative day on the right, chips.
- Chips: **Pickup today**, **Return today**, **In use**, **Confirmed** as today; add **ID held: {License / ID}** (warning) while an ID is held and not returned, and **Check skipped** (warning) when the pickup check was skipped. Chips wrap, never truncate.

**2.4 Booking detail (`OwU4`)**
- Header: customer, vehicle, dates, mode, status chips (**Return today**, **In use**).
- **ID kept** card when recorded: "ID kept: {type}", "Give it back when {first name} returns the vehicle.", chip **Not returned yet** or **Returned**.
- **Pickup record** card: lines **Documents checked** (or **Check skipped: {reason}**), **{n} photos added**, with the time and who did it.
- Sticky actions: **Mark ID returned** (only when an ID is held and not returned; sets the returned time) and **Message {first name}** (opens the thread). The existing complete-return action stays in its place and is not blocked by an unreturned ID; show a reminder if one is held.

## 3. Shared details
- Unread logic: badge counts threads with at least one message from the other party where `read_at` is null; opening the thread marks them read.
- Empty, loading and error states follow `kuyog-bohol-connection-states.md`. Skeletons for the new cards; no layout jump.
- Bisaya strings for every new label come from the content file; add missing ones.
- Accessibility: badges have text alternatives ("3 unread messages"), cards are single tap targets, chips are text not colour only.

## 4. Tests
1. A new customer sees no verification card or prompt anywhere (home, profile, trips, booking, alerts, emails) and can book.
2. A customer with old documents still sees them as "Saved documents" without warnings.
3. Messages card, Trips badge and Alerts item appear for an unread message and clear after opening the thread.
4. Booking detail shows **ID kept** only when recorded and flips to **Returned** after the owner marks it.
5. Owner More menu shows the updated list and badge; owner Home shows Today, Messages and the exact "not visible" reason when `owner_can_accept` is false (and nothing when true).
6. Owner bookings list shows **ID held** and **Check skipped** chips; booking detail shows the pickup record and the two actions; **Mark ID returned** works once and records time and user.
7. Another owner or customer cannot see these records (RLS as in the main spec).
8. 360px and 390px: no horizontal scroll, chips wrap, sticky buttons never hide content, tab bar and sheets usable with the keyboard open; English and Bisaya.
9. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
New tabs, desktop redesign, changes to payments, credits, fees, agent screens, or the admin pages (admin changes are in the main spec).

## Codex prompt
*"Read `kuyog-bohol-customer-owner-screen-updates.md` together with `kuyog-bohol-light-signup-handover-messages.md`. First list every customer and owner screen and string that mentions verification, and the owner screens to change. Then update the customer home, profile, booking detail and alerts (no verification prompts, Messages card, ID kept card) and the owner More menu, Home, bookings list and booking detail (Today and Messages cards, exact 'not visible' reason, ID held and Check skipped chips, Mark ID returned). Change no pricing, down payment, credits, commission or payment logic. Run lint, typecheck and build, compare 360px and 390px screenshots, run the tests in section 4, and list anything you could not verify."*

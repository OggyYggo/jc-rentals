# Kuyog Bohol — Booking Messages: Customer and Owner (Standalone Feature, Instructions for Codex)

Designs are on the design canvas, row "Messages between customer and owner, one thread per booking (sample)": **Customer: booking messages**, **Owner: messages list**, **Owner: reply with quick replies**. Entry points are also on: **Customer home: no document card** (Messages card), **Customer profile: no verification** (Messages row), **Customer booking: message owner, ID kept** (Message the owner button), **Customer: request sent, what to bring** (Message the owner), **Owner: More menu updated** (Messages with badge), **Owner: home with today, messages, reason** (Messages card), **Owner: booking, return and ID returned** (Message {customer}) (all mobile, 390px).

**This is a new feature.** Today the app has **no messages table, no Messages page and no message screens** for customers or owners. A screen update that only adds menu items would point to nothing, so **build the feature first and the entry points second, in the same change. Do not leave out a menu item because the feature is missing; build the feature.** (This is the same content as section 4 of `kuyog-bohol-light-signup-handover-messages.md`, made standalone with the entry points and empty states added.)

Goal: customers and owners talk about a booking inside the app, so the customer comes back to the app and the owner has a record.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes, layouts or data fetching.

## Rules
- **One thread per booking.** No chat without a booking, no group chat, no attachments, no voice, no typing indicators in this version.
- No change to booking, pricing, payments, credits, commission, deposits, agents or verification logic.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A`. Inter headings, Work Sans body. 44px targets, text 16px or larger for message text, composer input 16px or larger (no iOS zoom), visible focus.
- Customer tab bar stays Home, Trips, Alerts, Profile (no new tab).

## 0. Look at the code first and report
Confirm there is no messages table, page or component (search for `message`, `chat`, `thread`). Open the booking tables and RLS (who can read a booking: customer, owner, handover staff, agent), `lib/notifications/*` and `components/notifications/*`, the email helper (Resend) and `idempotencyKey` usage, any Supabase Realtime usage, the owner More menu (`components/owner/owner-mobile-navigation.tsx`) and owner sidebar, the customer booking pages, the Alerts tab, `lib/audit/*`, and the admin booking detail page. Report: what exists, how realtime and email notifications are done today, how a booking links to customer, owner, staff and agent, and any difference from this file. **Report before coding.**

## 1. Data
One small migration (repo naming and RLS rules; `set search_path = ''` on definer functions):
- Table `booking_messages`: `id`, `booking_id` (fk), `sender_id` (profile), `sender_role` check in (`customer`, `owner`, `staff`), `body` text check length 1 to 1000, `quick_reply_key` text null, `created_at`, `read_at` null, `reported_at` null, `reported_by` null. Index on `(booking_id, created_at)` and on unread lookups.
- **RLS:** read and insert only for the booking's customer, the booking's owner, and the owner's handover staff for that owner's bookings. An agent can read only if the booking came through them (report if unclear and default to no access). `sender_id` must equal `auth.uid()` and the role must match the caller's relation to the booking. **No update except `read_at` (by the receiving party) and the report fields; no delete.**
- Writes go through a `security definer` function `send_booking_message(p_booking_id, p_body, p_quick_reply_key)` that checks the booking status window (section 2), trims the body, applies the contact-privacy rule (section 4), and inserts. Execute for `authenticated` only. A second function `mark_thread_read(p_booking_id)` sets `read_at` on the other party's unread messages.
- A view or function for the inbox: per booking the last message, unread count for the caller, and the counterpart's name and vehicle. Include only bookings where at least one message exists, plus (optionally) bookings the caller can start a thread on.
- Audit: reports and admin reads are audited (section 6).

## 2. When messaging is allowed
- **A thread exists once a booking exists:** from the moment the customer sends a booking request (status requested, awaiting payment, confirmed, in progress) until **7 days after the rental ends**. After that the thread is **read-only**. Cancelled or rejected bookings: read-only after 7 days, same rule.
- Before a booking exists there is nothing to message about: no thread, no entry from the vehicle page. The vehicle page keeps its normal booking action.

## 3. Screens
Boards as listed at the top.
**Customer**
- **Thread** (`/account/bookings/[id]/messages`): header with owner business name, vehicle and dates, status chip; day separators; bubbles (mine right and blue, theirs left and white, time inside); composer pinned above the keyboard (52px input, 52px send button); **tap-to-send quick replies** above the composer: *Where do we meet?*, *I am running late*, *Please confirm my booking*. Sending a quick reply fills the text and sends immediately (or fills for editing; report which). Read-only state shows "This conversation is closed." and hides the composer.
- **Entry points:** **Message the owner** button on the request-sent screen and on the booking detail; a **Messages card** on Home under the quick actions (owner name, last message in one line, unread badge; hidden when there are no threads); a **Messages** row in Profile with an unread badge; the **Trips** tab badge also counts bookings with unread messages; a **New message** item in Alerts.
- **Messages list for customers** (`/account/messages`): reached from the Profile row and the Home card, lists threads like the owner inbox. Empty state: "No messages yet. After you book, you can message the owner here."
**Owner**
- **Messages page** (`/owner/messages`): list of threads with customer name, vehicle, last message, time and unread badge, newest first; unread names in bold. **More menu item "Messages"** with the unread badge (always visible, also when there are no threads) and the same entry in the owner sidebar; the More tab shows the total unread count.
- **Empty state:** "No messages yet. When a customer books your vehicle, you can message them here." No badge, no Home card.
- **Thread** (`/owner/messages/[bookingId]`): same layout; owner quick replies: *Yes, available*, *We meet at the port*, *Please send your down payment*. Entry also from the owner booking detail (**Message {first name}**) and the Home **Messages card** (latest message and unread count, hidden when none).
- Handover staff can read and send for their owner's bookings (labelled with the staff name, role `staff`).
**Both:** opening a thread calls `mark_thread_read`; unread counts update live.

## 4. Safeguards
- **Contact privacy:** phone numbers and links are blocked **before the owner confirms the booking** (detect digit runs of 7 or more, `+63` or `09` patterns, and URLs). Show "Phone numbers can be shared after the owner confirms." and keep the typed text. After confirmation phone numbers are allowed. Keep the rule simple and report how strict it is.
- **Rate limit:** at most 30 messages per user per booking per hour; friendly error "You are sending messages too fast."
- **Report:** a **Report** action on a message sets `reported_at` and `reported_by`; show "Thanks, we will look at it." Admin gets a simple list of reported threads (customer, owner, booking, count) and can open a thread **only through a function that writes an audit entry** ("Admin viewed booking messages"). Add labels in `lib/audit/labels.ts`.
- **Plain text only:** render bodies as text (escape everything, no HTML, no auto-linking before confirmation).
- No message content in logs or analytics. Privacy notice sentence: "Messages between you and the owner are stored with the booking." Retention: keep with the booking (report if a purge job exists for old bookings).

## 5. Notifications
- On each new message send an **email** to the other party (Resend, existing helper): sender name, vehicle, the first 140 characters, and one button **Open messages** deep-linking to the thread (after sign-in). Add an `idempotencyKey` per message. **Throttle:** at most one email per thread per 10 minutes while the recipient has unread messages (later messages join the same pending notification). Respect existing email preferences and never email the sender.
- Create the same event in the Alerts tab for customers and an alert badge for owners (reuse the existing notifications mechanism; report what it is).
- Push, SMS and Messenger are **out of scope**; structure the notification function so channels can be added later.

## 6. Realtime and performance
- Use Supabase Realtime for new messages in an open thread (follow any existing realtime usage); if realtime is not set up, short polling every 10 seconds while the thread is open is acceptable. Report which you used.
- Inbox and badge counts use one query each, cached per request; no N+1.
- Loading skeletons, offline and send-failure states follow `kuyog-bohol-connection-states.md`; a failed message stays in the thread with **Tap to retry**.

## 7. Tests
1. A new owner with no bookings sees **Messages** in More, opens the empty state, and sees no badge or Home card.
2. A customer requests a booking and can open the thread and send; the owner gets an unread badge, an Alerts item and one email (not one per message within 10 minutes).
3. A third customer, a different owner and a signed-out user cannot read or send (test with the Supabase client directly); handover staff for that owner can; an agent cannot unless the booking came through them.
4. Phone numbers and links are blocked before confirmation and allowed after; the typed text is kept.
5. Threads become read-only 7 days after the booking ends; the composer disappears and sending is rejected by the server.
6. Quick replies send the right text; long messages (1001 characters) and empty messages are rejected; HTML is shown as text.
7. Unread counts: Home card, Trips tab badge, Profile row, More badge and thread list update live and clear when the thread is opened.
8. Report works; admin can open a reported thread only via the audited function.
9. Rate limit holds; a failed send can be retried without duplicates.
10. 360px and 390px: no horizontal scroll, the composer stays above the keyboard, bubbles wrap, tap targets 44px; English and Bisaya strings in the content file.
11. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the RLS, the send function and the contact-privacy rule.

## Out of scope
Chat before a booking exists, group chat, attachments and photos, voice notes, typing indicators and read receipts, push or SMS, agent chat, in-app calls, chat translation, auto-replies.

## Codex prompt
*"Read `kuyog-bohol-booking-messages.md`. First confirm that no messages table, page or component exists and report how bookings link to customer, owner, staff and agent, and how realtime and email notifications work today. Then build the feature end to end: the `booking_messages` migration with RLS and the `send_booking_message` and `mark_thread_read` functions, the customer thread and messages list, the owner Messages page and thread, the entry points (request-sent screen, booking detail, customer Home card, Profile row, Trips badge, Alerts item, owner More item and badge, owner Home card, owner booking detail button), the empty states, quick replies, contact-privacy and rate-limit rules, the report action and audited admin view, and the throttled email notification. Do not leave the owner More item out because the feature is missing: build the feature. Change no booking, pricing, payment, credit, commission, deposit or agent logic. Run lint, typecheck and build, compare 360px and 390px screenshots, run the tests in section 7, and list anything you could not verify."*

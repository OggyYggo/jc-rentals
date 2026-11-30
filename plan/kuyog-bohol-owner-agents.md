# Kuyog Bohol — Owner's Agents with Their Own Markup (Instructions for Codex)

Designs are on the design canvas, row "Owner's agents": **Owner: your agents**, **invite an agent**, **agent detail, mark as paid**, **Agent: home**, **set markup**, **share link**, **earnings**, **Customer: vehicle page through an agent link** (all mobile, 390px).

## The idea
Some owners work with agents (people who bring customers). Example: the owner's price is ₱1,500 per day, the agent adds ₱300, and the customer pays ₱1,800 per day. The owner keeps ₱1,500, the agent earns ₱300 per day.

Decisions already made by Jabez:
- The agent is **linked to one owner** (the owner invites them). Not an independent reseller across owners.
- The **agent sets the markup freely** (the owner may add an optional cap, default no limit).
- **The owner pays the agent. The platform only records it** (like the safety deposit, no payout, KYC or tax handling by the platform).

## Worked example (use for tests)
Owner price ₱1,500/day, markup ₱300/day, 2 days:
- Customer total = (1,500 + 300) × 2 = **₱3,600**.
- Down payment 30% of the customer total = **₱1,080**, paid online to the **owner's** QR as today. Balance at pickup **₱2,520**.
- Platform commission stays **5% of the owner's base price only**: 5% × ₱3,000 = **₱150**, deducted from the owner's credits on confirmation exactly as today. The markup is **not** platform revenue.
- Owner earnings (existing field) are unchanged: base total minus commission. The agent's **₱600** is recorded separately as "owed to the agent" until the owner marks it paid.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- **Reuse the handover-staff pattern** (`kuyog-bohol-handover-staff.md`, `lib/staff/*`, `owner_staff`, invite by email, accept page, staff context). Agents are a second kind of owner-linked person with their own area and permissions. Report what can be reused.
- **No change to how credits, commission, cancellation, refunds, payment proof or pickup work.** Commission and credit deduction use the owner's base price only. Do not alter existing bookings.
- **The markup applies only to bookings made through that agent's link.** A customer on the normal site sees and pays the owner's normal price. Agents cannot change the owner's prices, vehicles or availability.
- **Prices are computed on the server.** The client never sends a markup or a total. The server reads the agent's markup for that vehicle and applies the limits in section 4.
- **The platform never touches the agent's money.** No payouts, balances or withdrawals; only "owed" and "paid" records that the owner controls.
- Customers see **one total price** and a small label "Booked through {agent name}". They do not see the markup as a separate line.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, borders `#E3EEF9` / `#D6E6F7`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A` on `#FDE8E8`. Inter headings, Work Sans body.
- Accessibility: 44px touch targets, visible focus, labelled inputs, dialogs trap focus, tab bar is a `nav` with `aria-current`, text 13px or larger.

## 0. Look at the code first and report
Open `lib/staff/*`, `app/staff/accept/page.tsx`, `app/owner/staff/*`, `components/staff/*`, the staff tables and functions in the migrations, `app/auth/confirm/route.ts`, role redirects (`lib/` auth and layout guards), the booking price trigger and `book` action (where total, `commission_amount`, `owner_earnings`, `deposit_amount` are computed: migrations `202611060003_payment_qr_module.sql` and later), `app/cars/[id]/page.tsx` price card and `searchParams` handling, cancellation and refund code, `lib/audit/labels.ts`, the owner "More" menu, and the customer booking and receipt pages. Report: how staff invites, accept and context work and what can be reused for agents, how the booking trigger computes price and what must change to add a markup safely, where the receipt and emails show prices, and any difference from this file. Report before coding.

## 1. Owner: manage agents
Boards: *Owner: your agents*, *invite an agent*, *agent detail, mark as paid*.
- New owner page **Agents** (`/owner/agents`) linked from More (and the desktop owner sidebar). Header with **Add**. Intro note: "Agents add their own markup on top of your price. You collect the money from the customer, then pay the agent their markup."
- List rows: avatar, name, "{n} bookings · since {Mon YYYY}", and a chip **"₱{amount} owed"** (warning) or **Invited** / **Removed**.
- **Invite an agent** (name, email, optional **Highest markup per day**, default "No limit"). Same email invite flow as handover staff (token, 7 days, accept page, resend and cancel). A card lists what the agent can and cannot do: can see the owner's vehicles and prices, add their own markup and share links, see their own bookings and earnings; cannot change prices or vehicles, see credits, payments or customer documents.
- **Agent detail**: name, email, status, two stats **Owed** and **Paid so far**, the cap field (editable), the list of that agent's bookings (reference, vehicle, dates, markup amount, chip Owed / Paid / Trip not finished / Cancelled) and **Remove agent** (danger). Sticky button **Mark ₱{x} as paid** that marks all currently owed bookings as paid after a confirmation sheet ("Only mark this after you paid {name}."). Allow marking single bookings too.
- Removing an agent stops new bookings through their link (the link shows the normal owner price) and keeps history. Their existing bookings keep their markup record.

## 2. Agent area
Boards: *Agent: home*, *set markup*, *share link*, *earnings*.
- Role: an agent signs in with the invite and lands in `/agent`. An agent cannot access `/owner`, `/admin` or `/staff`. Customers, owners, admin and staff cannot access `/agent`. A person can be both a customer and an agent only if the existing role model allows it; report the current model and choose the smallest safe approach (a role flag or membership table, like staff).
- **Bottom tabs:** Home, Vehicles, Earnings. App bar on tab pages, standard back on detail pages.
- **Home:** "Agent for {business name}", greeting, a blue hero card **"The owner owes you ₱X"** with "From {n} completed bookings", two stats (This month, Bookings), and **Your vehicles**: each row shows photo, name, "Owner ₱{rate}/day · +₱{markup}" and a **Share** button.
- **Vehicles tab:** the owner's active vehicles (self-drive and with-driver as the owner offers them) with the same rows. Tapping a row opens **Set your markup**.
- **Set your markup:** the owner's price (read-only), a ₱ input for the markup **per day**, quick chips (₱100, ₱200, ₱300, ₱500), a "Customer pays" breakdown (owner's price, your markup, customer pays per day) and a green line "You earn ₱{markup × 2} on a 2-day rental." Button **Save and share**. Show a warning above 50% of the owner's rate ("This is high. Customers may choose other vehicles.") but allow up to the server limit. Markup 0 is allowed.
- **Share sheet:** a ready message "Toyota Vios 2022, ₱1,800 per day. Book here: {link}" with **Copy** and **Messenger** (Web Share API where available). The link is the normal vehicle page with `?ref={agent code}`.
- **Earnings tab:** segmented **Owed / Paid / All**, two stats, rows with vehicle, reference, dates, "+₱ markup" and a chip (Owed, Paid, Trip not finished, Cancelled). Footnote "Earnings count after the trip is completed. The owner pays you and marks it as paid."
- Agents see only **their own** bookings, and only reference, vehicle, dates and amounts. **Never** the customer's name, phone, documents, payment proof or the owner's credits.

## 3. Customer side
Board: *Customer: vehicle page through an agent link*.
- Opening a vehicle with `?ref=` for a valid, active agent of that vehicle's owner shows the price card using the **total** (owner price + markup). Rows: "{n} days × ₱{total per day}", "Down payment ({pct}%) · pay now", "Balance at pickup", and the safety deposit row if the owner has one. A chip **"Booked through {agent name}"** sits under the title.
- The reference is kept through the booking flow (search param or short-lived cookie) and stored on the booking when it is created. Invalid, removed or wrong-owner refs are ignored silently and show the normal price.
- Receipts, emails and the pickup pass show the **total** and the line "Booked through {agent name}". No separate markup line for the customer.
- Search results and the normal site never show the markup.

## 4. Pricing rules (server only)
- `markup_per_day` is stored per agent and per vehicle (and per mode if the vehicle has both modes; with-driver pricing follows the same rule if the owner enables it, otherwise self-drive only; report what the booking trigger supports).
- Limits: `0 <= markup_per_day <= owner's max markup per day` (if set), and never more than **100% of that vehicle's daily rate** (hard limit against typos; make it a named constant). Reject with a clear message.
- At booking creation the server snapshots, on the booking: `agent_id`, `agent_markup_per_day`, `agent_markup_total` (= markup × days), and sets `total_price` = base total + markup total. `commission_amount` and `owner_earnings` are computed from the **base** total exactly as today. The down payment percentage applies to `total_price` as today. Existing bookings are untouched.
- Later changes to an agent's markup never change existing bookings.

## 5. Storage
One migration (follow repo naming and RLS rules; do not touch unrelated functions):
- `owner_agents`: `id`, `owner_id`, `profile_id` (null until accepted), `name`, `email` (lowercase), `status` (`invited`, `active`, `removed`), `max_markup_per_day` (nullable), `invite_token_hash`, `invite_expires_at`, `created_at`, `removed_at`. One active or invited row per owner and email.
- `agent_markups`: `agent_id`, `car_id`, `mode`, `markup_per_day numeric(10,2)` (unique on agent, car, mode).
- `bookings`: add `agent_id`, `agent_markup_per_day`, `agent_markup_total`, `agent_payment_status` (`owed`, `paid`, `void`; derived `void` when the booking is cancelled), `agent_paid_at`, `agent_paid_by`.
- Functions, all `security definer` with `set search_path = ''`, executable by `authenticated` only, each checking the caller: `owner_invite_agent`, `owner_resend_agent_invite`, `owner_remove_agent`, `owner_set_agent_cap`, `owner_mark_agent_paid(p_booking_ids uuid[])`, `agent_accept_invite`, `agent_set_markup(p_car uuid, p_mode text, p_markup numeric)`, and read functions that return only an agent's own rows.
- RLS: agents read only their own `owner_agents` and `agent_markups` rows and their own booking aggregates via the functions (no direct table access to bookings); owners read and manage only their own agents; admin read access; customers and staff none. Agents cannot update bookings. Owners cannot write `agent_markup_*` columns directly (only the booking creation path sets them).
- Audit entries and labels for: agent invited, accepted, removed, cap changed, markup set, booking marked paid.

## 6. Money rules and edge cases
- **Cancelled booking:** the markup is void; refunds follow the existing cancellation and refund rules unchanged (the customer's refund is computed on what the customer paid, as today).
- **Owed** starts when the booking is **completed**. Before that it shows as "Trip not finished".
- **Marking paid** only works on completed, owed bookings that belong to that owner and agent; it cannot be undone except by admin (write an audit entry).
- If an agent is removed with owed bookings, the owner still sees and can mark them paid; the agent keeps read access to their earnings history for 90 days (report if this is hard and choose read-only access).
- Agent cannot be the customer on their own booking (block `customer_id = agent.profile_id`) to prevent self-dealing markups.
- Disputes about payment between owner and agent are outside the platform. Add one line in the owner agent help text: "You and your agent settle the markup between you. We only record it."

## 7. Legal, privacy and wording
- Add a short "Agents" guide to Help (English and Bisaya, from the content file): what an agent is, how the markup works, who pays whom.
- Do not edit the partner agreement or terms text. List the sentences that should be reviewed by Jabez before launch: customers see a total price that may include an agent's fee; the owner is responsible for paying the agent; the platform commission is on the owner's base price.
- Privacy: agents never see customer personal data; the agent invitation uses the invited person's name and email only for the invite.

## 8. States
- Agent with no vehicles: "Your owner has no active vehicles yet."
- Agent with no earnings: "No earnings yet. Share a vehicle to get started."
- Invite expired or already used: friendly page, ask the owner to resend.
- Network or loading states follow `kuyog-bohol-connection-states.md` (skeletons on every tab).

## 9. Tests
1. Owner invites an agent; the agent accepts, lands in `/agent`, sees only that owner's active vehicles.
2. Agent sets ₱300 on a ₱1,500 vehicle and shares the link. A customer who opens it sees ₱1,800/day; a customer on the normal page sees ₱1,500/day.
3. Booking through the link for 2 days: total ₱3,600, down payment ₱1,080, balance ₱2,520, commission ₱150 and owner earnings computed on ₱3,000, `agent_markup_total` ₱600, `agent_payment_status` owed. The owner's credits are deducted exactly as for a normal booking of ₱3,000 on confirmation.
4. Changing the markup afterwards does not change that booking. A removed agent's link shows the normal price for new bookings.
5. Cap: owner sets ₱200 max; saving ₱300 is rejected; the 100% hard limit rejects ₱1,600 on a ₱1,500 vehicle. The client cannot send its own price or markup (tamper test).
6. Earnings: not completed shows "Trip not finished"; after completion shows Owed; owner marks paid; agent sees Paid; audit entries exist.
7. Cancelled booking becomes void for the agent; refund amounts follow existing rules unchanged.
8. Access: an agent cannot open `/owner`, `/admin`, `/staff`; owners, customers and staff cannot open `/agent`; an agent cannot read bookings, customers, credits, payments or documents through the Supabase client; one owner's agent cannot touch another owner's vehicles.
9. Agent cannot book through their own link as the customer.
10. Receipt, email and pass show the total and "Booked through {name}"; no markup line for customers.
11. Mobile 390px and desktop 1280px: no regressions on existing owner and customer pages; new pages have no horizontal scroll and nothing hidden behind the sticky bars.
12. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the pricing function and the limits.

## Out of scope
Agents working for several owners, platform-held payouts or withdrawals, agent KYC or tax forms, commission on the agent's markup, agent-made bookings on behalf of a customer without a link, agent landing pages or QR codes, agent analytics, notifications for agents (add later), changes to cancellation or refund rules.

## Codex prompt
*"Read `kuyog-bohol-owner-agents.md`. First report how handover staff invites, accept and context work, how the booking price trigger and `book` action compute total, commission, owner earnings and down payment, and what must change to add an agent markup safely. Then implement owner-linked agents: the owner Agents pages with invite, cap and mark-as-paid, the agent area (Home, Vehicles, Earnings, set markup, share link), the `?ref=` price on the customer vehicle page and booking, the migration with RLS and security-definer functions, audit entries, and the Help guide in English and Bisaya. Compute everything on the server, apply the markup only to bookings made through the agent's link, keep commission and credits on the owner's base price, and let agents see only their own bookings without customer data. Change no cancellation, refund, credit or payment-proof logic. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 9, and list anything you could not verify."*

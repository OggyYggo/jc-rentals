# Kuyog Bohol — Owner Chooses: Down Payment Only, or Down Payment + Safety Deposit (Instructions for Codex)

Designs are on the design canvas, row "Owners choose: down payment only, or down payment plus a safety deposit": **Owner: deposit settings, down payment only**, **with safety deposit**, **confirm the change**, **vehicle form, safety deposit per vehicle**, **Customer: vehicle page, down payment only**, **with safety deposit**, **Owner: pickup check shows the deposit** (all mobile, 390px).

## What exists today (verify first)
There are already two separate money items. This feature does **not** change how either is calculated; it lets each owner choose whether the second one applies.
1. **Down payment** (code and UI currently call it "Reservation deposit"): a percentage of the rental total, paid online to hold the dates. Default 30% (`deposit_percent` platform setting), per-owner override set **by admin only** (`owners.deposit_percent`, 10 to 100%, protected by the database). Unchanged.
2. **Safety deposit**: a fixed peso amount per vehicle and mode (`car_rates.deposit_amount`, self-drive only, `0` = none). The owner collects it at pickup, it is not part of the online payment, and it is refunded after return. It is copied onto each booking when the booking is created (`bookings.deposit_amount`), so existing bookings keep their terms.

So a vehicle with `deposit_amount = 0` already means "down payment only". What is missing is a clear **owner-level choice** with sensible defaults, and wording that adapts to it.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- **No change to price, down payment, commission, credits, payment, cancellation or refund logic.** Do not touch `deposit_percent` or who can set it (admin only).
- The safety deposit stays **self-drive only**. With-driver listings never show it.
- **New bookings only.** Changing the choice never alters existing bookings (they keep their stored `deposit_amount`).
- The server computes the safety deposit for new bookings from the owner's choice and the vehicle; the client never sends the amount.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, borders `#E3EEF9` / `#D6E6F7`, success `#12703A`, warning `#8A5A00`, danger `#A12A2A`. Inter headings, Work Sans body.
- Accessibility: radio cards are a real `radiogroup`, 44px targets, visible focus, labelled money inputs, dialogs trap focus, text 13px or larger.
- Wording: use **"Down payment"** everywhere customers and owners see it (replace "Reservation deposit" in the UI, receipts and emails). Keep the internal names. **Safety deposit** stays as is. Confirm with Jabez before renaming in receipts and emails if any copy is legally reviewed.

## 0. Look at the code first and report
Open `components/owner/car-manager.tsx` (the self-drive rate and deposit fields), `app/cars/[id]/page.tsx` (price card, "Refundable safety deposit"), `lib/payment-format.ts` (`safetyDepositCopy`), `app/account/bookings/[id]/pay/page.tsx`, `components/customer/payment-confirmation.tsx`, `lib/payment-receipt.ts`, `app/api/receipts/[id]/pdf/route.ts`, `components/pickup/PickupCheck.tsx`, `app/account/bookings/[id]/pickup/page.tsx`, the booking trigger that copies `deposit_amount` (migration `202611060003_payment_qr_module.sql` and later), the `car_rates` audit trigger, the owner "More" menu and owner settings pages, the owner onboarding checklist, and the owner agreement text. Report how a new vehicle gets its deposit today, where the word "deposit" appears in customer and owner copy, and any difference from this file. Report before coding.

## 1. Owner setting
Boards: *deposit settings, down payment only* and *with safety deposit*.
- New owner page **Deposits** (`/owner/deposits`), linked from More (and the desktop owner sidebar under settings). Back button to More.
- Heading "How do you want to protect your vehicles?" and one line "The down payment always holds the dates. You choose if you also collect a safety deposit."
- Two radio cards:
  1. **Down payment only**: "Customers pay the down payment online. No safety deposit." (default for owners who have never had a deposit)
  2. **Down payment and safety deposit**: "Customers also bring a refundable safety deposit and pay it to you at pickup." When selected it expands to **Cars** (₱) and **Motorcycles** (₱) default amounts, with the note "You collect it at pickup and return it after the vehicle is back in good condition. You can change the amount for each vehicle."
- **What a customer sees** card below: a live example for a ₱3,000, 2-day rental using the owner's real down payment percentage (read from the existing policy for that owner): rental, down payment paid online, balance at pickup, and the safety deposit line when selected. The example is read-only and computed with the existing helpers, not new math.
- Sticky **Save**. Validation: amounts are whole pesos, 100 to 100,000, required when the second option is selected. Saving asks the confirmation sheet (board *confirm the change*): "Customers will see a refundable safety deposit of ₱X for cars and ₱Y for motorcycles. This applies to new bookings only. Bookings that already exist keep their current terms." Buttons **Cancel** and **Yes, save**.
- Owners who already have vehicles with a deposit amount: pre-select option 2 and prefill the defaults with the most common existing amounts for cars and motorcycles (report what you derived). Do not change any vehicle's current amount on first load.

## 2. Per-vehicle override
Board: *vehicle form, safety deposit per vehicle*.
In the self-drive section of the vehicle form replace the single "Deposit" input with **Safety deposit** and three radio rows:
- **Use my default** (shows the owner's default for that vehicle type; hidden if the owner chose "Down payment only", in which case the rows are **No safety deposit** and **Custom amount**),
- **Custom amount** (reveals a ₱ field),
- **No safety deposit** (for this vehicle only).
Rules: the saved result is still `car_rates.deposit_amount` (the resolved number). "Use my default" stores the default at save time and keeps a flag so later default changes can optionally apply to vehicles still on default (report whether this is simple; if not, store only the resolved amount and show "Custom" for existing rows). With-driver mode shows no safety deposit field.

## 3. Storage
One small migration:
- `owners`: add `safety_deposit_mode text not null default 'none' check (safety_deposit_mode in ('none','required'))`, `safety_deposit_car numeric(10,2)`, `safety_deposit_motorcycle numeric(10,2)` (null when mode is `none`).
- `security definer` function `public.owner_set_safety_deposit(p_mode text, p_car numeric, p_motorcycle numeric)` with `set search_path = ''`: finds the caller's owner row by `profile_id = auth.uid()`, validates mode and amounts, updates only these columns, writes an audit entry. Execute granted to `authenticated` only. Owners must not update these columns any other way (block them in the existing owner update policy or trigger, the same way `deposit_percent` is protected).
- The effective deposit for a new vehicle or rate is resolved in the app when the owner saves the vehicle form (section 2). Do not change the booking trigger unless it already reads from `car_rates.deposit_amount` only; report if it reads anything else.
- Backfill: owners who already have any `car_rates.deposit_amount > 0` get `safety_deposit_mode = 'required'` and defaults derived from their data; others get `'none'`.
- Add audit labels in `lib/audit/labels.ts` ("Safety deposit setting").

## 4. Customer wording
Boards: *Customer: vehicle page, down payment only* and *with safety deposit*.
- Vehicle page price card (self-drive): rows **"{n} days × ₱{rate}"**, **"Down payment ({pct}%) · pay now"** (bold), **"Balance at pickup"** (muted). If the booking has a safety deposit (`deposit > 0`): a final row **"Safety deposit · pay owner at pickup ₱X"** and one short note "Refundable. The owner returns it after the vehicle comes back in good condition." If there is none, show nothing about a safety deposit. Remove any sentence that explains what is not charged.
- The same rule in the payment page, payment confirmation, pickup pass and receipt: show the safety deposit row only when the booking's stored amount is above 0. Keep `safetyDepositCopy` text, shortened if needed.
- With-driver bookings never show the row.

## 5. Owner pickup check
Board: *Owner: pickup check shows the deposit*.
- Show a **Safety deposit to collect ₱X** line only for bookings that have one. Bookings without one show no deposit line.
- The checklist in the board is illustrative: do not add new blocking steps if the pickup check does not already have them. Only add the deposit line (and the existing "Safety deposit held" display) to what is there.

## 6. Onboarding and help
- Owner setup checklist: no new item. In the Help guides add one short guide **"Deposits"** (1 min, English and Bisaya, from the content file): what the down payment is, what a safety deposit is, how to choose, and that changes apply to new bookings only.
- Add one sentence to the owner agreement summary only if the agreement already mentions deposits; do not edit legal text without Jabez.

## 7. Admin
- On the admin owner detail page show the owner's choice as read-only text under the payment terms ("Safety deposit: None" or "Required: cars ₱2,000, motorcycles ₱1,000"). Admin cannot change it in this task (admin already changes `deposit_percent`).

## 8. States
- Loading: the Deposits page shows a skeleton. Save shows a spinner and prevents double submit.
- Error: "Couldn't save. Your previous setting is unchanged." with a Try again button; follow `kuyog-bohol-connection-states.md`.
- Owners who are not approved yet can open the page and save the choice (it only affects listings once they are live).

## 9. Tests
1. New owner: Deposits page shows "Down payment only" selected; a new vehicle defaults to no safety deposit; the customer page shows no safety deposit.
2. Choose "Down payment and safety deposit" with ₱2,000 and ₱1,000: confirm sheet appears; save; new self-drive car shows ₱2,000, motorcycle ₱1,000 by default; the example card matches the owner's real percentage.
3. Per-vehicle override: custom amount and "No safety deposit" work and are saved as `deposit_amount`; with-driver shows no field.
4. A booking created before the change keeps its old `deposit_amount` on every screen, the receipt and the pickup check.
5. Customer wording: the "Down payment" label replaces "Reservation deposit" on the vehicle page, payment page, confirmation, receipt and emails; amounts are unchanged for the same bookings.
6. Pickup check shows the deposit line only for bookings with one.
7. An owner cannot change the new columns or `deposit_percent` through the Supabase client; another owner's row cannot be changed with the function; invalid amounts are rejected.
8. Audit entry is written on each change and labelled.
9. Backfill: an owner who already had deposits is set to `required` with sensible defaults and no vehicle's amount changes.
10. 390px and 1280px: no layout regressions on owner More, vehicle form, vehicle page, payment page; text 13px or larger; keyboard and screen reader can use the radio cards.
11. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
Owner-set down payment percentage (admin only), collecting the safety deposit online, damage claims or deposit disputes, ID holding, deposit for with-driver rentals, changes to credits, commission or cancellation rules.

## Codex prompt
*"Read `kuyog-bohol-owner-deposit-choice.md`. First report how the down payment ('Reservation deposit') and the per-vehicle safety deposit work today, where the wording appears, and how the booking copies `deposit_amount`. Then add the owner Deposits page with the two choices and default amounts, the per-vehicle override in the vehicle form, the small migration with the `owner_set_safety_deposit` function and backfill, the customer, receipt and pickup wording changes (rename to 'Down payment', show the safety deposit only when a booking has one), and the Help guide in English and Bisaya. Change no price, down payment, commission, credit, cancellation or admin-only deposit percent logic, and do not alter existing bookings. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 9, and list anything you could not verify."*

# Kuyog Bohol: Stay-longer discounts and owner price adjustment

Design boards: canvas row "Pricing: stay longer pay less, and owner lowers the price" (PdM1 to PdM7). Follow the boards for layout and copy.

Two features:
1. **Stay longer, pay less (option 1):** the owner sets up to 3 discounted daily prices for longer rentals. Customers see them and the price is applied automatically.
2. **Owner lowers the price on a booking (option 2):** when a customer asks for a lower price in the booking chat, the owner can lower that booking's daily price, only before the customer pays.

Out of scope: customer "make an offer" button, auto-accept floors, raising a price after booking, discounts for agent (referral) bookings, desktop-specific designs (reuse the mobile layout in a centered container), changing commission percentages.

## 0. Report first

Before changing anything, read these and write a short report (what you found, what you will reuse, what does not match this spec):

- `supabase/migrations/202611300002_owner_agents.sql`, function `set_booking_owner_and_earnings()`. This trigger is the source of truth for the price of a booking. It reads `car_rates.daily_rate`, computes `days`, `base_total`, agent markup, `daily_rate`, `total_price`, `commission_amount` (on `base_total`), `owner_earnings`, `amount_due_now` (total times deposit fraction), `balance_at_pickup`, `payment_due_at`, and sets `status = 'awaiting_payment'`. Check if a later migration replaced it and use the latest version.
- `supabase/migrations/202611030002_owner_dashboard.sql` for `car_rates` (unique per `car_id` and `mode`).
- `app/cars/[id]/page.tsx` (lines near `dailyRate`, `days`, `total`, the price summary) and the booking dialog/server action that quotes a price (including the agent `AGENT_QUOTE_CHANGED` check).
- `components/owner/car-manager.tsx` (where owners edit rates) and `components/owner/booking-workflow.tsx` (booking actions, statuses).
- `app/account/bookings/[id]/pay/page.tsx` and how the payment amount and QR amount are read (confirm they always read `amount_due_now` from the booking, not a cached value).
- Payment submission flow and `payments` table (to know when a customer has "paid or submitted proof").
- Booking messages (`supabase/migrations/202612020002_booking_messages.sql`, `send_booking_message`) and `lib/notifications` for notifying the customer.
- `lib/audit` for logging owner actions.
- `lib/booking-revenue.ts` and the admin commissions export (they must keep working with adjusted bookings).

Things I could not confirm and you must check:
- In the code I read, a new booking is created directly as `awaiting_payment` (the customer pays a down payment within the payment window, then the owner reviews the proof). There may be no separate "owner approves the request" step. The design assumes the booking exists in `awaiting_payment` while the owner and customer chat, and the owner adjusts the price before payment. If the flow differs, tell me and adapt the "when can the owner adjust" rule below.
- How agent (referral) markup interacts with the daily rate. This spec blocks both features for agent bookings in v1 (see rules).

## 1. Business rules

Stay-longer discounts:
- Per vehicle and per mode (self-drive and with-driver each have their own tiers).
- Up to 3 tiers. Each tier is: from `min_days` (integer, 2 to 365) the daily price is `daily_rate`.
- The tier price applies to the whole rental (not only the extra days). Example: base ₱1,400, tier 3+ days is ₱1,300, a 5-day rental is 5 × ₱1,300.
- Rules: every tier price is greater than 0 and lower than the base price; a tier with more days must have a lower price than the tier before it; `min_days` values are unique.
- The booking uses the tier with the largest `min_days` that is less than or equal to the rental days.
- Commission is calculated on the discounted total (it already uses `base_total`).
- Each booking stores a snapshot, so later changes to tiers or rates never change old bookings.
- Agent bookings: tiers are not applied in v1 (keep current agent behaviour exactly). Confirm in the report.

Owner price adjustment:
- Only the owner (and staff with permission to manage bookings, confirm in the report) can adjust.
- Only while the booking status is `awaiting_payment` and the customer has not submitted any payment or proof for it. Lock the booking row (`for update`) before checking, so a payment cannot slip in at the same time.
- Only lower the price: the new daily rate must be lower than the current daily rate, greater than 0, and not lower than 50% of the list price (typo guard, make the 50% a constant).
- Whole pesos only.
- Not allowed for agent bookings in v1 (hide the button).
- Can be adjusted more than once, but always only lower.
- After adjusting, recalculate in the same transaction: `daily_rate`, `total_price`, `commission_amount` (same commission rate as the booking snapshot, on the new base total), `owner_earnings`, `amount_due_now` (same deposit fraction as the booking), `balance_at_pickup`. Also restart `payment_due_at` (new payment window from now).
- Owner credit-mode fee: the commission goes down, so the credit check cannot fail; do not charge or refund credits here beyond what the existing commission logic does. Verify in the report how credits are reserved at booking creation and adjust the reserved amount if needed.
- The customer is notified (booking message plus the existing notification channel) and sees a banner with the old and new price.
- Log an audit event with old and new daily rate, actor and reason.

## 2. Database

One new migration (next number after the latest in `supabase/migrations`). Sketch:

```sql
create table public.car_rate_tiers (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars(id) on delete cascade,
  mode public.rental_mode not null,
  min_days int not null check (min_days between 2 and 365),
  daily_rate numeric(10,2) not null check (daily_rate > 0),
  created_at timestamptz not null default now(),
  unique (car_id, mode, min_days)
);
-- RLS like car_rates: owners manage their own cars' tiers, anyone can read tiers of active cars.
-- Validation trigger: max 3 tiers per (car_id, mode); every tier price < car_rates.daily_rate;
-- prices strictly decrease as min_days increases.

alter table public.bookings
  add column list_daily_rate numeric(10,2),     -- price before tier or adjustment
  add column tier_min_days int,                 -- tier applied, null if none
  add column price_adjusted_at timestamptz,
  add column price_adjusted_by uuid references public.profiles(id),
  add column price_adjust_reason text;
```

Changes:
1. Update `set_booking_owner_and_earnings()` to pick the tier rate for `new.days` (non-agent bookings only), set `list_daily_rate` (the base `car_rates.daily_rate`) and `tier_min_days`, and use the tier rate as `booking_rate`. Keep every other calculation exactly as it is.
2. If the rate or tiers are edited, validate that tiers stay below the new base price (reject the base-price change or require the owner to fix tiers first; choose one, tell me in the report).
3. New RPC `owner_adjust_booking_price(p_booking uuid, p_new_daily_rate numeric, p_reason text default null)`, `security definer`, `set search_path = ''`, `revoke all ... from public, anon`, grant execute to `authenticated` only. Inside: check the caller owns the booking (or is allowed staff), lock the row, check status and "no payment submitted", check the rules above, update the booking, write the audit row, create the customer notification and booking message. Return the updated amounts as JSON.
4. Make sure `authenticated` users still cannot update price columns directly on `bookings` (the column grants must not include `daily_rate`, `total_price`, `commission_*`, `owner_earnings`, `amount_due_now`, `balance_at_pickup`, `list_daily_rate`, `price_adjusted_*`).
5. Pgtap or SQL tests (see section 6).

## 3. Shared price helper

Create `lib/pricing.ts`:

```ts
export type RateTier = { minDays: number; dailyRate: number };
export function dailyRateFor(baseRate: number, tiers: RateTier[], days: number): { rate: number; tier: RateTier | null };
export function discountPercent(baseRate: number, rate: number): number; // rounded to whole percent
export function adjustmentQuote(args: { currentDailyRate: number; listDailyRate: number; newDailyRate: number; days: number; commissionRate: number; depositFraction: number }): {
  valid: boolean; error?: "NOT_LOWER" | "TOO_LOW" | "NOT_WHOLE_PESO";
  newTotal: number; saves: number; commission: number; ownerEarnings: number; amountDueNow: number; balanceAtPickup: number;
};
```

Use it in the car page, the booking dialog and the owner "Lower the price" sheet. The database is the authority; the helper only mirrors it. Add tests that run the same example cases as the SQL tests (see section 6) so the two cannot drift. Rounding must match the SQL (`round(x, 2)`).

## 4. Screens (see boards)

Owner, vehicle rates form (PdM1, PdM2), in `components/owner/car-manager.tsx` or a new component used by it:
- Segmented control Self-drive / With driver (only the modes the vehicle allows).
- "Normal price" field (existing rate field).
- "Stay longer, pay less" card: list of tiers (days, price per day, percent off chip, edit button), "Add a discount" dashed button (hidden at 3 tiers), helper text "Up to 3 discounts. Each one must be lower than the one before."
- "What customers will see" preview table (1 to 2 days, 3 to 6 days, 7 days or more).
- Bottom sheet "Add a discount" / "Edit discount": days stepper (min 2), price field, live line "That is 7% off the normal price of ₱1,400.", Save, Cancel, and Remove when editing. Inline errors: "Must be lower than ₱1,400" and "Must be lower than the 3 day price".
- Sticky "Save rates" button.

Customer car page (PdM3), `app/cars/[id]/page.tsx`:
- When the vehicle (in the selected mode) has tiers, show a "Stay longer, pay less" card with the table and a note "The lower price applies to the whole rental, not only the extra days."
- When dates are chosen, highlight the row that applies (chip "Your dates").
- Price summary: "{days} days × ₱{rate}", a green chip "You save ₱{amount} with the {n}+ day price" when a tier applies, then down payment and balance as today.
- Vehicle summary line: "From ₱{lowest} per day for {n} days or more".
- Listing cards and search keep showing the normal price. Optional: small chip "Discounts for 3+ days" on cards and public owner pages.

Owner booking (PdM4, PdM5, PdM7), `components/owner/booking-workflow.tsx` and the owner booking detail view on mobile:
- When status is `awaiting_payment` and no payment submitted: primary "Adjust price" button and "Reply to {customer}" button, helper "You can lower the price until the customer pays." Show the latest customer message above the actions if available.
- Sheet "Lower the price": current normal price, field "New price per day", quick chips (−₱50, −₱100, −₱150), summary box (new total, customer saves, platform fee with the booking's commission percent, you receive, down payment due), optional reason chips (Regular customer, Long stay, Other), button "Lower the price", footnote "{customer} gets a message with the new amount. You can only lower the price, and only before the customer pays."
- After success: close the sheet, show a toast "Price lowered to ₱3,750", refresh the booking.
- When payment has been submitted (PdM7): show "Adjust price" disabled with a lock icon and the note "The customer already sent a payment, so the price can no longer be changed."
- Hide the whole action for agent bookings and for other statuses.

Customer booking and pay page (PdM6), `app/account/bookings/[id]/pay/page.tsx` and the booking details:
- When `price_adjusted_at` is set and the booking is still `awaiting_payment`: green banner "The owner lowered your price", old total struck through and new total, "₱1,250 per day for 3 days. You save ₱450."
- "Pay to confirm" card shows the new down payment, pay at pickup and pay-by time. Note: "The down payment amount changed. Use the new amount when you send your payment."
- Pay button shows the new amount ("Pay ₱1,125"). The payment QR/amount must read the current `amount_due_now`.
- Old total = `list_daily_rate × days` (adjustment only applies to non-agent bookings in v1).

Owner and admin booking views: show the final price. If `list_daily_rate` differs from `daily_rate`, add a small line "Normal price ₱1,400 · adjusted by owner" or "3+ day price" so the history is clear. Admin commissions export keeps using the stored commission amount (no change needed, but verify).

## 5. Notifications and messages

- When the owner adjusts: add a system message in the booking thread ("Price lowered to ₱1,250 per day. New total ₱3,750. Down payment ₱1,125.") and send the usual customer notification. Reuse the existing mechanisms, do not build new ones.
- Do not message the customer when a discount tier is created or edited.

## 6. Tests

SQL or pgtap:
- Tier selection: base 1,400, tiers 3+ at 1,300 and 7+ at 1,200. Days 1, 2 -> 1,400; 3, 6 -> 1,300; 7, 30 -> 1,200.
- Tier validation: 4th tier rejected; tier price not lower than base rejected; price not decreasing rejected; duplicate `min_days` rejected.
- Booking snapshot: `list_daily_rate`, `tier_min_days`, `commission_amount` on the discounted total, `amount_due_now`, `balance_at_pickup`. Editing tiers afterwards does not change an existing booking.
- Agent booking: unchanged behaviour (no tier, markup as before).
- Adjustment success: base 1,400 × 3 days, adjust to 1,250 with commission 5% and deposit 30% -> total 3,750, commission 187.50, owner earnings 3,562.50, down payment 1,125, balance 2,625, `payment_due_at` restarted, audit row written.
- Adjustment rejected: not owner; status not `awaiting_payment`; payment already submitted; equal or higher price; below 50% of list price; non-integer price; agent booking.
- Concurrency: payment submission and adjustment at the same time cannot both succeed.
- Direct `update` on price columns by an authenticated user is denied.

Unit tests for `lib/pricing.ts` with the same cases.

UI / Playwright at 360 and 390 px:
- Owner can add, edit and remove tiers; validation messages show; preview table matches.
- Customer sees the tier table and the correct summary for 2, 3, 6 and 7 days.
- Owner adjusts a price; customer sees banner and new amount; pay page shows the new down payment.
- Locked state after payment submission.
- No horizontal scroll, buttons at least 44px, text at least 13px.

## 7. Acceptance checklist

- [ ] Owner can set up to 3 stay-longer prices per vehicle and mode, with clear validation.
- [ ] Customers see the discounted price table and the correct total, saving and down payment.
- [ ] The booking stores a price snapshot and commission is on the discounted total.
- [ ] Owner can lower a booking's price only before the customer pays, never raise it.
- [ ] Customer is notified and sees the new amount everywhere (banner, pay page, QR amount).
- [ ] Locked after payment, hidden for agent bookings.
- [ ] Old bookings and agent pricing behave exactly as before.
- [ ] Admin views and commission export still match.
- [ ] No direct table writes allowed for price fields from the browser.

## 8. Prompt for Codex

> Read this whole file and the design boards it refers to. First do section 0 and report what you found, including anything that contradicts this spec. Then implement the migration, the pricing helper, the owner screens, the customer screens and the notification in sections 2 to 5, keeping the database as the source of truth for prices. Do not change agent pricing behaviour or commission percentages. Add the tests in section 6 and finish with the checklist in section 7.

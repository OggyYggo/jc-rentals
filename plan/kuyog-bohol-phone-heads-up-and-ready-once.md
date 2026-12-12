# Kuyog Bohol: customer mobile-number heads-up, and owner "ready" message only once

Design boards: canvas row "Customer mobile number heads-up, and owner ready message shows once" (CuPh1, CuPh2, CuPh3, OwRd1, OwRd2). Follow the boards for layout and copy.

Two small changes:
1. **Customers** who have no mobile number on their profile see a heads-up that they must add one before they can book a vehicle.
2. **Owners** see "Your vehicle is ready to appear to customers." only once, not on every dashboard visit.

## 0. Report first

Read these and report briefly what you found and anything that differs from this file:
- `supabase/migrations/202612020001_light_signup_booking_gate.sql`: the booking insert policy requires a non-empty `profiles.phone`. Customers can finish signup without a phone number (check `handle_new_user` and the signup forms), which is why the booking fails later.
- `app/cars/[id]/page.tsx` around the booking action: when `profile.phone` is empty it redirects with `bookingError=contact`. Check how that error is shown today and what the "Book" button looks like for a logged-in customer without a phone.
- `app/account/page.tsx`, `components/customer/dashboard-home.tsx`, `components/customer/account-shell.tsx`, `components/customer/desktop-account-redirect.tsx` (on desktop the account home may redirect elsewhere, so the heads-up must also appear there).
- `components/customer/profile-editor.tsx` (it already updates `profiles.phone`; see its save call and the phone field) and `app/account/profile/page.tsx` (`?section=` values).
- Phone rules already in the code: `/^(?:\+63|63|0)9\d{9}$/` in `components/customer/auth-form.tsx` and `lib/apply/schema.ts`. Find out in which format signup stores the number and use the same format.
- `components/onboarding/listing-status.tsx` (the "ready" message appears whenever `issues` is empty), `components/onboarding/owner-checklist.tsx` (where `ListingStatus` is rendered on the owner dashboard), `lib/onboarding/owner.ts` (`readOwnerOnboarding`, `owners.onboarding_*_at` columns), `lib/onboarding/actions.ts` (`markOwnerOnboarding`) and the SQL function `mark_owner_onboarding`.
- Other users of `ListingStatus`: `app/owner/cars/[carId]/listing/page.tsx` and `app/owner-setup/page.tsx`. Those must keep their current behaviour.

## 1. Customer: add a mobile number to book

### Behaviour
- A customer is "missing a number" when `profiles.phone` is null or blank (use the same trim check as the database policy).
- Show the heads-up to signed-in customers only, and only while the number is missing. It disappears as soon as a valid number is saved (refresh the data, no full reload needed).
- It never blocks browsing, only booking.
- Do not show it to owners, agents, staff or admins.

### Where (see boards)
1. **Customer dashboard / account home** (CuPh1): an amber card at the top, under the greeting: phone icon tile, title "Add your mobile number to book", text "Owners use it to reach you about pickup and changes. You can book a vehicle once it is added.", full-width button "Add mobile number" (min height 50px). Put it in the shared account shell or layout so it also appears on desktop and on the bookings page. Hide it on the profile page while the details form is open.
2. **Add number sheet** (CuPh2): tapping the button opens a bottom sheet on mobile (centered dialog on desktop) titled "Add your mobile number" with the text "We use it so the owner can reach you about your booking. We do not use it for ads." and one field "Mobile number" with a `+63` prefix, helper "Philippine mobile number, like 0917 123 4567.", button "Save number" and a text button "Not now". Autofocus the field, `inputMode="tel"`, `autoComplete="tel"`. Validate with the existing regex; error text "Enter a valid mobile number, like 0917 123 4567." in red with the field border `#C0392B`. Save by updating `profiles.phone` for the current user (same call and format as the profile editor and signup), show a short success toast "Mobile number saved", close the sheet and hide the heads-up. Close on Escape and the backdrop; return focus to the button.
3. **Car detail page** (CuPh3): when a signed-in customer without a number has chosen dates, show the same amber notice inside the booking summary ("Add your mobile number to book. The owner needs a number to reach you about pickup.") and change the main booking button to **Add mobile number to continue**, which opens the same sheet. After saving, the button returns to the normal booking action without losing the chosen dates or the accepted policy. Keep the existing `bookingError=contact` message as a fallback, and make it open the same sheet.
4. **"Not now"** closes the sheet only. The heads-up stays on the dashboard (it is a requirement, not a promotion). Do not add a dismiss button to the banner.

### Rules
- No database change is needed for this part (the policy already requires the number).
- Do not store the number anywhere except `profiles.phone`. Do not log it.
- Do not show the number to owners before a booking exists (follow the existing visibility rules; do not change them).
- Colours: amber card `#FFF9EA` with border `#F0D99A`, icon tile `#FFF2D6`, text `#6B4A00`, button `#8A5A00` with white text. Text at least 13px, targets at least 44px, focus ring as in the app.
- Copy in English; if the customer area has a language switch, add the Bisaya strings in the same translation file.

## 2. Owner: show "ready to appear" only once

### Behaviour
- The message "Your vehicle is ready to appear to customers." (and the Bisaya text) shows on the **owner dashboard** the first time the owner's listing has no issues, then never again on the dashboard.
- Store this on the server so it survives other devices and browsers: add `owners.listing_ready_seen_at timestamptz`, and mark it when the message has been shown.
- Boards: first time (OwRd1) shows the green message with a close button (44px target, label "Got it" for screen readers); later visits (OwRd2) show the dashboard without it.
- Warnings (the amber list of listing issues such as "Not visible to customers yet") keep appearing every time while the issue exists. Only the green "ready" message becomes one-time.
- Other pages that use `ListingStatus` (`/owner/cars/[carId]/listing`, `/owner-setup`) keep their current behaviour.

### Implementation
1. Migration `supabase/migrations/202612130001_listing_ready_seen.sql` (use the next free number):
   - `alter table public.owners add column listing_ready_seen_at timestamptz;`
   - Backfill: set `listing_ready_seen_at = now()` for owners who already have at least one active vehicle, so existing owners do not see the message one more time.
   - Update `mark_owner_onboarding(p_key)` to accept the key `'listing_ready'` and set the new column (only if it is null). Keep every other key and the function's security settings exactly as they are. Keep the protected-column trigger rules: owners must not be able to write this column directly except through the function (check the existing column grants).
2. `lib/onboarding/actions.ts`: add `"listing_ready"` to the key type of `markOwnerOnboarding`.
3. `lib/onboarding/owner.ts`: read `listing_ready_seen_at` with the other history columns and return `listingReadySeen: boolean`.
4. `components/onboarding/listing-status.tsx`: add an optional prop `readyOnce?: { seen: boolean; onShown: () => void }`. When `issues` is empty:
   - without `readyOnce`: current behaviour (always shows the message).
   - with `readyOnce.seen === true`: render nothing.
   - with `readyOnce.seen === false`: render the message with the close button and call `onShown()` once after it is first displayed (in an effect, guarded with a ref so React strict mode does not call it twice).
5. `components/onboarding/owner-checklist.tsx`: pass `readyOnce` to the dashboard `ListingStatus`. `onShown` sets local state `readySeen = true` for the next render of the page (so the message stays visible for the current visit but a refresh or the next visit hides it) and calls `markOwnerOnboarding("listing_ready")` with `.catch(() => {})`.
   - Decide whether the message should disappear immediately on close (yes) or remain until the owner leaves the page (also fine). The saved flag is what matters.
6. Do not show the message when the owner has no vehicle yet or when the checklist is still incomplete: only mark and show it when `issues` is empty **and** the owner has at least one active vehicle (otherwise a brand new owner could "use up" the message before listing anything). Confirm in the report which condition `issues.length === 0` really means for a new owner and add the vehicle check if needed.
7. If an owner later gets an issue and fixes it again (for example credits drop and are topped up), the message does **not** return. The warning list already tells them when something needs attention.

## 3. Tests

Customer:
- Customer without phone sees the heads-up on the dashboard and on the car page with dates chosen; with a phone, neither shows.
- Owner, agent, staff and admin accounts never see it.
- Sheet: invalid numbers (`0917`, `12345`, letters) show the error; valid formats (`09171234567`, `0917 123 4567`, `+639171234567`) save in the same stored format as signup; after saving the banner disappears and the car page booking button works again with the same dates.
- A customer with an empty or whitespace-only phone is treated as missing.
- Playwright at 360 and 390px: no horizontal scroll, buttons at least 44px, sheet closes with Escape and focus returns.

Owner:
- New owner with vehicle and no issues: first dashboard load shows the message, second load does not (even from another browser).
- Existing owners (backfilled) never see it.
- Owner with an issue sees only the warning, no green message; after fixing the issue the message shows once.
- `/owner/cars/[carId]/listing` and `/owner-setup` behave as before.
- `mark_owner_onboarding('listing_ready')` sets the column only once and cannot be called for another owner's row; direct updates to the column from the browser are denied.

## 4. Acceptance checklist

- [ ] Customers without a mobile number see a clear heads-up on the dashboard and on the car page before they try to book.
- [ ] Adding a number takes one sheet and does not lose the chosen dates.
- [ ] The heads-up disappears once the number is saved and never shows for non-customers.
- [ ] The owner "ready" message shows exactly once per owner and never for existing owners.
- [ ] Warnings and the other listing pages are unchanged.
- [ ] Mobile and desktop both work, with keyboard and screen reader support.

## 5. Prompt for Codex

> Read this whole file and the design boards it refers to. First do section 0 and report what you found. Then implement part 1 (customer mobile number heads-up, sheet and car page notice) and part 2 (owner ready message once, with the new `listing_ready_seen_at` column, backfill and the updated `mark_owner_onboarding`). Keep every other behaviour unchanged. Add the tests in section 3 and finish with the checklist in section 4.

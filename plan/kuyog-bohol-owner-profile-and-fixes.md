# Kuyog Bohol — Owner Profile Menu + Evening Fixes (Instructions for Codex)

Designs are on the design canvas, row "Owner profile menu and new customer welcome after invite (sample)": **Owner: More menu with Profile**, **Owner: profile**, **Owner: your details**, **Owner: change password**, **Customer: welcome after invite** (all mobile, 390px).

This file bundles four items found while testing on 1 Dec 2026 (all on mobile):
1. Owners have **no profile page or menu entry**. (Missing feature: build it.)
2. A customer created through **Admin → Invite customer** lands on the **old welcome page**, not the new dashboard experience. (Bug: fix.)
3. An owner with everything verified and active (owner, QR, starting credits, first vehicle) still has the vehicle **hidden from the public** page. (Investigate first, then fix.)
4. The owner setup checklist keeps saying "To get it ready for bookings, publish it and make sure it has at least 3 photos and a daily rate" even though the vehicle is active. (Investigate first, then fix.)

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes, layouts or data fetching.

## Rules
- No change to booking, pricing, credits, commission, deposits, agents or the admin approval logic. No change to the public listing rule itself (`owner_can_accept`) unless section 3 proves it is wrong; report before changing it.
- Owners must **not** be able to edit admin-only owner fields (`business_name`, `commission_rate`, `fee_mode`, `deposit_percent`, `is_active`, QR verification). The database already blocks this; keep it blocked.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`, danger `#A12A2A`. Inter headings, Work Sans body. 44px targets, text 13px or larger, inputs 16px or larger (no iOS zoom), visible focus.
- Reuse the password rules and field from `kuyog-bohol-easy-signup.md` if that spec is already implemented; otherwise use the current `components/auth/password-field.tsx` and note it.

## 0. Look at the code first and report
Open `components/owner/owner-mobile-navigation.tsx` (More sheet), `app/owner/layout.tsx`, the owner desktop sidebar, `app/auth/invitation/actions.ts` and `components/auth/customer-invite-setup.tsx` (where it redirects after the password), `app/auth/confirm/route.ts`, `app/account/welcome/page.tsx`, `app/account/page.tsx`, `components/customer/dashboard-home.tsx`, `lib/onboarding/owner.ts` and `lib/onboarding/checklist.ts`, `components/onboarding/owner-checklist.tsx`, and the latest `owner_can_accept` and `calculate_owner_credit_state` functions in `supabase/migrations`. Also check what `profiles` columns an owner can update (RLS and triggers) and the owners-table trigger that blocks protected columns. Report your findings for each of the four items before coding, including the test owner's real values (section 3).

## 1. Owner profile (new)
Boards: *More menu with Profile*, *profile*, *your details*, *change password*.
- **More menu:** a tappable card at the top of the More sheet with initials avatar, business name, email and the text **View profile**, linking to `/owner/profile`. Keep every existing menu item. On desktop add the same entry to the owner sidebar.
- **Profile page `/owner/profile`:** header with avatar (initials), business name and email; status chips read from existing data: **Payment QR verified** (or "Payment QR under review" / "Add payment QR"), **Plan: {name}**, **Credits ₱{available}** (hide credits in invoice mode). Rows: **Your details**, **Password**, **Email code** (only if the easy sign-up spec is done; otherwise hide), **Language** (English / Bisaya toggle using the existing language setting), **Sign out**. Back goes to Home.
- **Your details `/owner/profile/details`:** editable **Your name** (`profiles.full_name`) and **Mobile number** (owner contact phone, Philippine format, normalised like elsewhere). **Business name** and **Email** are shown **read-only with a lock icon** and helper text: "Shown to customers. To change it, message us and we will update it." / "Your sign-in email cannot be changed here." Sticky **Save changes** (disabled until something changed), spinner, no double submit, success toast "Saved".
- **Saving the phone:** owners cannot update `owners.contact_phone` directly (protected). Add a small `security definer` function `public.owner_update_contact(p_full_name text, p_phone text)` with `set search_path = ''`: finds the caller's owner row by `profile_id = auth.uid()`, validates name (1 to 80 chars) and phone, updates only `profiles.full_name` and `owners.contact_phone`, writes an audit entry ("Owner updated contact details"), execute for `authenticated` only. Add labels in `lib/audit/labels.ts`. Do not loosen the existing protected-column trigger.
- **Change password `/owner/profile/password`:** the same password field, two ticks, **Suggest a password for me**, and "Forgot it? Email me a code instead" as in the easy sign-up spec. Use `supabase.auth.updateUser({ password })`. On success show "Password changed". If the account has no password yet (signed in by code or Google), the page title is **Create a password** and works the same.
- **Sign out** uses the existing sign-out form.
- States: loading skeleton, offline and error per `kuyog-bohol-connection-states.md`, error text "We couldn't save. Your details are unchanged."
- Owners who are not approved yet or are archived keep the current access rules for the rest of the owner area; the profile page should open for any signed-in owner.

## 2. Invited customer lands on the old welcome page (bug)
Board: *Customer: welcome after invite*.
- Today after the invite password is set, `app/auth/invitation/actions.ts` redirects to `/account/welcome`, which is the **old plain card** ("Email confirmed ... Complete my profile / Browse rentals"). `/account` (the new mobile dashboard) is never reached by this flow.
- Replace the content of `/account/welcome` with the new design: green "Account created" line, **Welcome, {first name}**, "Get ready in 3 steps so you can book your first ride.", a card with the three steps (**Add your license**, **Add your ID**, **Take a selfie with your ID**) each linking to the existing upload screens in `/account/profile` (reuse the steps already in `components/customer/dashboard-home.tsx`; show the real status per step, not static text), the note "You can browse rentals first. You only need these to book.", sticky **Start with my license** (or the next unfinished step) and **Browse rentals**.
- After the welcome page the customer's normal home (`/account`) must be the new dashboard. If a customer opens `/account/welcome` again after finishing all steps, send them to `/account`.
- The email sign-up confirmation (`type=email` in `app/auth/confirm/route.ts`) also goes to `/account/welcome`; it gets the same new page.
- Check `DesktopAccountRedirect` and the account layout: confirm the new UI is what a **mobile** customer sees on `/account` and on `/account/welcome`, and report if any old component is still rendered for any customer path.
- No change to who can book or verification rules.

## 3. Vehicle not public although everything is verified (investigate, then fix)
Reported: owner and QR are verified and active, first vehicle added, starting credits topped up, vehicle active, yet the public vehicle page does not show it ("account is still not yet verified"). The owner was created by **Admin → Invite customer**, then converted with **Create owner** (`admin_create_owner`), not through the owner application.
The public page reads the vehicle only if `cars.is_active` and `public.owner_can_accept(owner_id)` is true, which needs: `owners.is_active`, at least one **active and verified** `owner_payment_options` row (or the legacy `payment_qr_verified` with no options), credits `available >= min_credit_to_list` (credits mode) or no overdue invoice (invoice mode), and `owners.archived_at` not set.
- For the test owner, run and report: `owners` row (`is_active`, `archived_at`, `fee_mode`, `payment_qr_verified`), their `owner_payment_options` rows (`is_active`, `verified`), `calculate_owner_credit_state(owner_id).available` and the `min_credit_to_list` setting, and the output of `owner_can_accept(owner_id)`. State which condition fails.
- Likely suspects to check: the QR was verified only on the legacy column while an unverified option row exists (or the reverse); credits counted by the checklist but not by `calculate_owner_credit_state` (pending top-up, wrong ledger type); `fee_mode` null or unexpected for owners created by `admin_create_owner`; the migration `202611240001_owner_payment_options.sql` function not applied in production.
- **The checklist and the public rule must agree.** Make the owner checklist (and a new line on the owner Home) use `owner_can_accept` as the single source of truth, and when it is false show **the real reason in plain words** ("Your credits are ₱300. You need ₱500 to appear to customers." / "Your payment QR is not verified yet." / "Your account is switched off. Contact us."), with a link to fix it. Do not change the rule itself without reporting.
- Make the owner's "view public listing" action explain the same reason instead of a generic not-found.
- Fix whatever condition fails for owners created through `admin_create_owner` (for example, set sensible defaults for `fee_mode`) in a small migration if the cause is there; report before changing existing data.

## 4. Checklist keeps saying "publish it and make sure it has at least 3 photos and a daily rate"
- The message shows when `vehicleChecklistState(...).ready` is false: no vehicle that is **active**, has **3 or more photos** and has **any rate row with `daily_rate > 0`** (`lib/onboarding/checklist.ts`).
- Report for the test vehicle: `is_active`, number of `car_photos`, and its `car_rates` rows and values. Then fix the right thing: if the vehicle has fewer than 3 photos, say exactly "{n} of 3 photos added" and link to add photos; if there is no daily rate, say "Add a daily rate" and link to the rate; if both are fine, find why `ready` is false (for example photos or rates not returned by the query, RLS, or a rate stored under a mode the check does not read) and fix it.
- Split the single sentence into specific missing items so the owner always knows what to do. Keep the Bisaya copy in `lib/onboarding/content.ts` in step.
- The checklist must never say "complete" while `owner_can_accept` is false (section 3).

## 5. Tests
1. Owner More sheet shows the Profile card; it opens `/owner/profile`; desktop sidebar has the entry.
2. Profile shows correct chips (QR, plan, credits) and hides credits in invoice mode.
3. Save name and phone: updated on `profiles` and `owners.contact_phone`, audit entry written; business name and email cannot be edited; a direct client update of `business_name`, `is_active`, `commission_rate` or `fee_mode` is still rejected; owner A cannot change owner B.
4. Change password works with a sentence password; also for an owner without a password; the old password stops working.
5. Language toggle on the profile switches English and Bisaya and persists.
6. Invite a customer as admin, set password: the customer lands on the new welcome page with real step status, then `/account` is the new dashboard on a 390px phone. No old welcome card anywhere; email sign-up confirmation uses the same page.
7. Owner created via invite + `admin_create_owner`: after QR verified, credits at or above the minimum and one active vehicle with 3 photos and a rate, the vehicle appears on `/cars` and its public page, and the checklist says ready. Repeat for an owner created through the application flow.
8. Remove each requirement in turn (QR, credits, photos, rate, owner switched off): the checklist and owner Home show the matching specific reason, and the public page is hidden.
9. 360px and 390px: no horizontal scroll, sticky Save never covers a field, keyboard and screen reader can use every row.
10. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the contact-update function and the checklist reasons.

## Out of scope
Changing business name by the owner, changing the sign-in email, profile photo upload, admin-side editing of owner profiles, changing commission, fees or deposit rules, a desktop redesign.

## Codex prompt
*"Read `kuyog-bohol-owner-profile-and-fixes.md`. First report, for the test owner created by admin invite plus `admin_create_owner`, which condition of `owner_can_accept` fails and why the checklist says the vehicle is not ready, and where the invited-customer flow redirects today. Then add the owner Profile (More menu card, profile page, your details, change password) with the `owner_update_contact` function and audit labels, replace the old `/account/welcome` page with the new 3-step welcome, make the owner checklist and Home use `owner_can_accept` and show the exact missing reason, and fix the cause for owners created through `admin_create_owner`. Do not change booking, pricing, credits, commission or the public listing rule without reporting first, and keep admin-only owner fields protected. Run lint, typecheck and build, compare 360px and 390px screenshots, run the tests in section 5, and list anything you could not verify."*

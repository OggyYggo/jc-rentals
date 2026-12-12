# Kuyog Bohol — Owner Public Page for Paid Plans (Instructions for Codex)

Designs are on the design canvas, rows "Owner public page: what customers see (sample)" and "Owner public page: owner side, vehicle page and pricing (sample)":
- **Customer view:** *Owner page: customer view (mobile)*, *dates chosen (mobile)*, *no vehicles free (mobile)*, *customer view (desktop)*.
- **Owner side:** *My public page (mobile)*, *Edit my page (mobile)*, *My public page, Starter plan (mobile)*.
- **Other screens:** *Vehicle page: owner with a page*, *Vehicle page: owner without a page*, *Pricing: plans with public page row (mobile)*.

Decision: **every owner's vehicles are on the public marketplace on every plan. Owners on a paid plan (Standard, Fleet, Custom) also get their own public page** at `/o/{slug}` that shows their business and only their vehicles, with a link they can share on Facebook and Messenger. Owners on Starter have no page.

Related specs: `kuyog-bohol-pricing-and-plans.md` (plans, `owner_effective_plan`), `kuyog-bohol-ratings-and-reviews.md`, `kuyog-bohol-link-previews.md`, `kuyog-bohol-seo-google-visibility.md`, `kuyog-bohol-owner-agents.md` (`?ref=`), `kuyog-bohol-booking-dates-mobile.md`, `kuyog-bohol-photo-protection.md`, `kuyog-bohol-owner-profile-and-fixes.md` (owner profile), `kuyog-bohol-price-discounts-and-adjustment.md` (stay-longer prices, already built), `kuyog-bohol-pwa-install.md`, `kuyog-bohol-tablet-landscape-fix.md`.

## Updated on Dec 12, 2026: what changed since the first version
I re-read the repo at commit `412031e` ("PWA Install"). This version of the spec was adjusted for the following. Confirm each in section 0.
1. **Plans are already built** (`supabase/migrations/202611190001_owner_plans.sql`: `plans`, `owner_plans`, `owner_effective_plan`, `sync_owner_plan`, and `app/owner/plan/page.tsx`). Section 1 now only **adds** an entitlement column to the existing tables. Do not recreate or reseed plans.
2. **Stay-longer prices are built** (`lib/pricing.ts` with `dailyRateFor`, `components/customer/stay-longer-prices.tsx`, migrations `202612110001` and `202612110002`). Prices shown on the public page must use the same helper, and vehicle cards show a small "Discounts for N+ days" chip when tiers exist.
3. **Owner promo page exists** (`app/owner/promote`, `lib/promo/*` with QR, share and templates). The public page link and QR go there too.
4. **Owner profile route** is `app/(owner-profile)/owner/profile/*`, not `app/owner/profile`. To avoid confusion with the personal profile, the new owner screens live at **`/owner/public-page`** (not `/owner/page`).
5. **Permanent owner deletion exists** (`202612100002_permanent_owner_deletion.sql`). It deletes owner files from named buckets, so the new `owner-pages` bucket must be added to that cleanup (section 2).
6. **A contact-detail check already exists** in `send_booking_message` (`202612020002_booking_messages.sql`, URL and Philippine mobile number patterns). Reuse it for owner text instead of writing a second one (section 4).
7. **PWA and tablet specs exist.** `/o/[slug]` must never be cached by the service worker, must work inside the installed app, and must follow the tablet breakpoint contract (mobile layout under 1024px).
8. **Booking flow wording:** in the code I read, a booking is created as `awaiting_payment` and the owner reviews the customer's payment. There may be no "owner approves the request" step. The Trust card text below must describe the real flow and must not say "the owner approves your booking" unless that is true. Report what the flow is.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes, metadata, caching or data fetching.

## Rules
- **No change** to marketplace visibility (`owner_can_accept`, `cars.is_active`), booking, pricing, payments, credits, commission, deposits, agents, or the plan limits. This feature only adds a page and an entitlement.
- **Never show** an owner's phone, email, payment QR, address of residence, documents, credits or commission on the page. Customers must book through Kuyog Bohol.
- The page shows **only vehicles that are already public** (same rule as the marketplace). Switching a vehicle off hides it from the page too.
- Brand tokens: primary `#0A47B1`, `#0B63CE`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#51657F` / `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`. Inter headings, Work Sans body. 44px targets, text 13px or larger, inputs 16px or larger, visible focus.
- Reuse existing vehicle card, date picker and review components. Do not add a heavy dependency; load the calendar lazily (see the JavaScript size plan if it exists).

## 0. Look at the code first and report
Open: the plans code (`supabase/migrations/202611190001_owner_plans.sql`, `lib/plans/*`, `app/owner/plan/page.tsx`, `app/pricing/page.tsx`: `plans`, `owner_plans`, `owner_effective_plan`, `sync_owner_plan`), `app/cars/page.tsx` and `app/cars/[id]/page.tsx` (how public vehicles are queried, how availability for `from` and `to` is checked, and how prices are shown: the list currently shows the lowest base price per vehicle, while the detail page uses `lib/pricing.ts` tiers), `components/customer/stay-longer-prices.tsx`, the vehicle card component, the reviews tables and the rating columns (`owners.rating_avg`, `owners.rating_count`, and `cars` equivalents), `owners` columns and the protected-column trigger (find the "verified" meaning: `payment_qr_verified` is the payment QR, not the owner), `owner_can_accept`, the owner More menu (`components/owner/owner-mobile-navigation.tsx`) and sidebar, `app/(owner-profile)/owner/profile/*`, `app/owner/promote/*` and `lib/promo/*`, storage buckets and policies, `202612100002_permanent_owner_deletion.sql` (file cleanup lists) and `lib/account-deletion-cleanup.ts`, `app/sitemap.ts`, `app/robots.ts`, `opengraph-image` files, `lib/audit/labels.ts`, `app/admin/owners/[id]`, the contact check inside `send_booking_message`, `public/sw.js` and `app/manifest.ts`. Report what exists, the exact route and function names you will use, and any difference from this file. **Report before coding.**

## 1. Plans: who gets a page
Plans already exist, so this section only **adds** to them (use `alter table` and `update`, never re-insert or reseed plans):
- Add `plans.has_public_page boolean not null default false`. Then `update public.plans set has_public_page = true where code in ('standard','fleet','custom')`; `starter` stays false. Append the string **Your own public page** to the existing `features` json array of Standard and Fleet (current arrays are in `202611190001_owner_plans.sql`; keep the existing items and order, add the new one after "Promo kit with your own QR code"). Mention it as not included for Starter only in the pricing page UI.
- Optional admin override: `owner_plans.public_page_override boolean null` (null follows the plan). Admin can turn a page on for one owner (for example a partner on Starter) in the owner detail screen.
- Function `public.owner_has_public_page(p_owner uuid) returns boolean`: true when the **effective plan** (`owner_effective_plan`, which already falls back to Starter after expiry and grace) has `has_public_page`, or the override is true. Definer, `set search_path = ''`. Authenticated owners may call it for themselves; admins for anyone.
- When an owner's plan expires or is downgraded, the page **stops showing automatically** (read-time check) and `is_published` stays stored so it comes back when they renew. No data is deleted.

## 2. Database (one migration, repo naming and RLS rules)
- File name: `supabase/migrations/202612120001_owner_public_pages.sql` (the latest existing migration is `202612110002_fix_car_rate_tier_read_policy.sql`; use the next free number if newer ones exist).
- Table `public.owner_public_pages`: `owner_id uuid primary key references owners(id) on delete cascade`, `slug text not null unique`, `tagline text null`, `about text null`, `pickup_areas text[] not null default '{}'`, `avatar_path text null`, `cover_path text null`, `is_published boolean not null default true`, `created_at`, `updated_at`. Checks: slug `^[a-z0-9]+(-[a-z0-9]+)*$`, length 3 to 30; tagline at most 60; about at most 300; at most 8 pickup areas, each 2 to 30 characters.
- **Reserved slugs** (reject): `admin, owner, owners, cars, car, apply, auth, account, api, o, p, c, pricing, contact, terms, privacy, login, signup, help, support, staff, agent, agents, receipt, offline, notifications, for-owners, owner-setup, admin-setup, manifest, sw, robots, sitemap, kuyog, kuyogbohol, bohol, null, undefined` and anything starting with `kb-` (reserved for the platform). Keep the list in one constant used by both the database check function and the form.
- Row creation: when an owner first gets entitlement (or opens **My public page**), create the row with `slug` from `business_name` (slugified, unique suffix `-2`, `-3` if needed), `about` null, and `pickup_areas` empty.
- **RLS:** no direct access for `anon` and `authenticated`. All reads and writes go through definer functions below. Revoke table grants from `public, anon, authenticated`.
- Functions (all `security definer`, `set search_path = ''`, explicit `grant execute`):
  - `get_public_owner_page(p_slug text)` — `anon, authenticated`. Returns the page fields, the business name, verified flag, plan label, join month, counts (public vehicles, completed trips, rating) **only if** the owner `is_active`, not archived, `owner_has_public_page` is true and `is_published` is true. Otherwise returns nothing. **Never returns** phone, email or payment fields.
  - `owner_get_my_public_page()` — authenticated owner: their own row plus `entitled boolean` (so the locked screen can render).
  - `owner_save_public_page(p_tagline, p_about, p_pickup_areas, p_slug, p_is_published)` — authenticated owner with entitlement. Validates lengths, slug rules and reserved list, uniqueness (clear error "That address is taken"), and runs the **contact-privacy check** (section 4). Writes audit "Owner updated public page".
  - `owner_set_public_page_images(p_avatar_path, p_cover_path)` — only accepts paths inside the caller's own folder.
  - `admin_set_public_page_published(p_owner uuid, p_published boolean, p_reason text)` — admin, audit entry.
- Storage: new **public-read** bucket `owner-pages` (images only, 3 MB max). Owners can write only under `${owner_id}/`; use the existing owner-folder policy pattern. Avatar and cover are business images, not vehicle photos, so they do **not** go through the vehicle photo watermark; they do go through the resize and EXIF strip below.

## 3. Public page `/o/[slug]` (customer view)
Boards: customer view (mobile and desktop), dates chosen, no vehicles free.
- Server component, `generateMetadata`, `revalidate` with tag `owner-page-{owner_id}` (revalidate after an owner saves, a vehicle is toggled, a booking changes availability, or a plan changes). Unknown, unpublished, not entitled, inactive or archived owner: **`notFound()`** with a friendly not-found view ("This page is not available. See all vehicles on Kuyog Bohol" with a link to `/cars`).
- **Header:** cover (or the brand gradient when none), avatar (or initials on `#0A47B1`), business name (H1), **Verified owner** chip (only if the product has a real owner-level verification; `owners.payment_qr_verified` verifies the payment QR, so report what "verified" should mean and do not show the chip until Jabez confirms), plan chip **only if** the product owner wants it (default: hide the plan chip; the design shows "Standard plan", make it a setting `show_plan_chip` default false and report), location line (pickup areas joined), "On Kuyog Bohol since {Month Year}".
- **Stats:** vehicles (count of public vehicles), trips done (completed bookings; **hide when fewer than 5**), rating. **Rating rule from the reviews spec:** show the average only with **3 or more** visible reviews, otherwise show "New". Never fake numbers.
- **About:** tagline under the name, about text, pickup area chips. Plain text only (escape everything, no HTML, no auto-linking).
- **Check available dates:** Pickup and Return fields using the existing date picker and URL params `from` and `to`. With dates set, the server filters with the **existing availability check** used on `/cars` (do not write a second rule): show an **Available** chip and "3 days: ₱X" using `dailyRateFor` from `lib/pricing.ts` so the total includes stay-longer prices exactly as the booking will charge (non-agent bookings; with a `ref` use the same rule the vehicle page uses), and list vehicles that are not free in a separate **Not available on these dates** group with a **Booked on these dates** chip and no button. If none are free show the empty state (*no vehicles free*) with **Try other dates** and **See all vehicles on Kuyog Bohol**.
- **Vehicles:** the existing vehicle card, filter chips **All, Cars, Motorcycles** with counts, same `View vehicle` link to `/cars/[id]` (carry `from`, `to` and `ref`). Cars and motorcycles show the motorcycle extras already defined (riders, helmets). Self-drive and with-driver prices are shown as on the marketplace. When a vehicle has stay-longer tiers, show the small green chip "Discounts for {n}+ days" (n = the smallest tier) on the card; read tiers with one extra query for all vehicles of the owner (no N+1) and check that anonymous users can read tiers (see `202612110002_fix_car_rate_tier_read_policy.sql`).
- **Reviews:** latest visible reviews for this owner's vehicles (the existing reviews, never hidden ones), max 4 with a "See more" if the reviews spec has a list; hide the section when there are none.
- **Trust card:** "Book on Kuyog Bohol. Pick your dates, pay the down payment to the owner's QR, then pay the rest at pickup." Use the real flow wording from the code (check the booking and pay pages; do not claim the owner approves requests unless that step exists). Keep the text in the content file in English and Bisaya.
- **Share card:** the page link with **Copy**, plus Facebook and Messenger share links (`https://www.facebook.com/sharer/sharer.php?u=` and `https://www.facebook.com/dialog/send` or the Web Share API on mobile; report which you use and test on a phone). A **Share** button in the header uses the Web Share API when present, copy otherwise.
- **Agents:** keep a `ref` query parameter through every link on the page.
- **Desktop and tablet:** follow the app breakpoint contract (`kuyog-bohol-tablet-landscape-fix.md`): under 1024px the single mobile column in a centered container (max width 720px, vehicle grid 2 columns from 640px); from 1024px two columns: sticky profile column (300px at 1024 to 1279px, 340px from 1280px) and the vehicle grid (2 columns). The sticky date bar must use `dvh` and the safe-area inset, and must not sit under the install banner.
- **Caching and the app:** the service worker caches nothing but `/offline`, so this route needs no change; do not add it to any cache. Links to the page must work when opened inside the installed app (scope is `/`).
- No phone number, email, WhatsApp, Messenger link or address anywhere on the page.

## 4. Safeguards (important)
- **Contact privacy in owner text.** The tagline, about text and custom pickup areas must not contain phone numbers (digit runs of 7 or more, `+63`, `09` patterns), emails, URLs or social handles (`facebook.com`, `fb.com`, `m.me`, `wa.me`, `t.me`, `@name`). The messages feature already has a check inside `send_booking_message` (URL pattern and Philippine mobile number pattern, `202612020002_booking_messages.sql`). Extract those patterns into one shared SQL function (for example `private.contains_contact_details(text)`) and use it in both places **without changing the messages behaviour or its error text**; add the stricter rules above (7 or more digits, `+63`, handles, `facebook.com`, `fb.com`, `m.me`, `wa.me`, `t.me`) only for the page text. Add a matching TypeScript helper for instant form feedback and test both with the same examples. Show "Please remove phone numbers and links. Customers book on Kuyog Bohol." and keep the typed text.
- **Slugs:** reserved list above; owners cannot take a slug used by another owner; no redirects from old slugs in v1 (the form warns "If you change it, links you already shared stop working").
- **Images:** JPEG, PNG or WebP, magic bytes checked, maximum 3 MB, resized with `sharp` (avatar 512x512 cover-fit, cover 1600x600 cover-fit), EXIF stripped, stored as WebP. Replacing an image deletes the old object.
- **Owner deletion and archive:** the permanent owner deletion function (`202612100002_permanent_owner_deletion.sql`) queues files from a fixed bucket list into `private.owner_deletion_files`. Add `owner-pages` (objects under `{owner_id}/`) to that list in this migration (replace the function carefully, keep everything else identical), and confirm the `on delete cascade` removes the `owner_public_pages` row. Archived or inactive owners already fail the `get_public_owner_page` check, so their page disappears; add a test for both. Update `lib/account-deletion-cleanup.ts` if it keeps its own bucket list.
- **Admin:** owner detail page shows **View public page** and **Unpublish page** (with reason, audited), and a page toggle override (`public_page_override`). Add audit labels in `lib/audit/labels.ts`.
- **Moderation:** admins can edit or clear an offensive about text through a definer function; owners are notified (existing notification helper) when an admin unpublishes.
- No new third-party services.

## 5. Owner screens
Boards: *My public page*, *Edit my page*, *My public page, Starter plan*.
- **Entry:** a **My public page** item in the owner More menu (Operations group) and the desktop sidebar, with a small **New** chip for the first two weeks after launch. Route `/owner/public-page` (and `/owner/public-page/edit`). Also add a **Your public page** card at the top of `/owner/promote` for entitled owners: page link, Copy, Share and a QR code made with the existing `lib/promo/qr.ts`; non-entitled owners keep the current promote page unchanged. Add a step "Set up your public page" to the owner welcome checklist (`app/owner/welcome`) only for entitled owners and only after the first vehicle exists (report before changing the checklist).
- **Entitled owner (`/owner/public-page`):** status card "Your page is live" with a **Published** switch (`role="switch"`, `aria-checked`, calls `owner_save_public_page`); **Your page address** with **Copy**; buttons **Share** and **View as customer**; a **What customers see** preview card; info rows (shows your N active vehicles with a **Manage vehicles** link; contact details are never shown); sticky **Edit my page**.
- **Edit (`/owner/public-page/edit`):** logo or photo, cover photo, **Short line** (60, counter), **About you** (300, counter), **Pickup areas** (chips: Tagbilaran, Panglao, Airport, Tubigon port, Jagna, Anda, Carmen plus **Add place** for a custom one, max 8), **Page address** with the fixed prefix `kuyogbohol.app/o/` and a live availability check, **Business name** read-only with a lock and "To change it, message us and we will update it." Sticky **Save changes** (disabled until something changed, spinner, no double submit, success toast "Saved"), unsaved-change guard, errors per `kuyog-bohol-connection-states.md`.
- **Not entitled (Starter, expired plan):** the locked screen *Get your own public page* (blurred preview with a lock, three benefits, "Included in Standard and Fleet. You are on Starter.", the reassurance "Your vehicles stay on the Kuyog Bohol marketplace on every plan.", sticky **See plans** linking to `/owner/plan`). Never show the page link to a Starter owner.
- When a plan lapses: show a warning card on `/owner/public-page` "Your page is hidden because your plan ended. Renew to show it again." with **Renew plan**.
- Owners not yet approved, archived owners and staff do not see this entry (staff never edit the page).

## 6. Vehicle page and marketplace
Boards: *Vehicle page: owner with a page*, *owner without a page*.
- On `/cars/[id]` add a **Listed by** block under the vehicle details. If the owner has an entitled, published page: a link card (avatar, business name, Verified owner chip, "N vehicles in {areas}", button **See all vehicles from this owner**). Otherwise a plain, non-link row (initials, business name, "Local owner in Bohol"). Use `get_public_owner_page` or a small public function returning only these fields.
- Marketplace cards (`/cars`) are unchanged. Optionally show the business name as text under the vehicle name (report before adding).
- Jsonld and metadata of the vehicle page stay as they are.

## 7. Pricing page
Board: *Pricing: plans with public page row*.
- Add a **Your own public page** row to every plan card: highlighted with a **NEW** chip on Standard and Fleet, "No public page" with a muted cross on Starter. Add the line "Your vehicles appear on the Kuyog Bohol marketplace on every plan." Read the row from `plans.has_public_page`, not hard-coded. Update `lib/pricing` content and the plan comparison table on desktop, and the English and Bisaya strings.
- Update the owner **plan** page and the apply plan step so the feature list shows the same row.

## 8. SEO and sharing
- `generateMetadata`: title "{Business name} | Car and motorcycle rental in Bohol", description from the tagline or the first 150 characters of about (fallback: "Rent cars and motorcycles from {Business name} in Bohol."), canonical `/o/{slug}`, `robots` index only for published and entitled pages.
- Add `app/o/[slug]/opengraph-image.tsx` (1200x630, same style as `kuyog-bohol-link-previews.md`): business name, "Car & motorcycle rental in Bohol", vehicle count, the brand blue. Do not use the owner's photos in the image in v1.
- JSON-LD `AutoRental` or `LocalBusiness` with name, areaServed and url. Add `aggregateRating` **only** when there are 3 or more real visible reviews. No telephone.
- Add published, entitled pages to `app/sitemap.ts`.
- Keep `/o/` out of `robots` disallow rules.

## 9. Performance and caching
- Server-render the page; the only client code is the date picker (lazy), the filter chips and the share buttons. No Supabase browser client on this route.
- One query for the page data plus one for the vehicles (no N+1); counts and rating from existing aggregate columns where they exist.
- Images use `next/image` with explicit sizes; cover is `priority` only above the fold.
- Revalidate tags as in section 3; check that saving the page updates the public URL within a minute.

## 10. Tests
0. Migration safety: running the new migration on a database that already has the plans leaves plan prices, limits, commission and existing `features` items unchanged (only `has_public_page` and the one new feature string change); existing owners, bookings and stay-longer tiers are untouched.
1. Starter owner: **My public page** shows the locked screen; `/o/{slug}` returns not found; their vehicles still appear on `/cars`. Same after a plan expires and grace ends; the page returns after renewal without losing data.
2. Standard owner: page row created with a unique slug; page is live; saving the form updates tagline, about, areas, images and slug; a taken or reserved slug is rejected with a clear message.
3. Contact privacy: phone numbers, emails, URLs and handles are rejected in tagline, about and custom areas; the typed text is kept.
4. The public function never returns phone, email, payment, credits or commission (test with the Supabase client directly as anon, as another owner, and as a customer). Another owner cannot edit or read a draft of this page; staff cannot edit.
5. Only public vehicles appear; a vehicle switched off or an owner that fails `owner_can_accept` disappears from the page.
6. Dates: with `from` and `to`, free vehicles show **Available** with the correct total, taken ones go to **Not available on these dates**; no free vehicles shows the empty state; links carry `from`, `to` and `ref`.
7. Rating shows only with 3 or more visible reviews, otherwise **New**; hidden reviews are excluded; trips done hidden under 5.
8. Admin can unpublish with a reason (audited) and override the entitlement; owner is notified.
9. Vehicle page shows the **Listed by** link card for entitled owners and the plain row for others.
10. Pricing page, owner plan page and apply plan step show the **Your own public page** row from the plan data.
11. SEO: metadata, canonical, `noindex` for hidden pages, sitemap entry, OG image renders, JSON-LD valid with no phone number.
12. Sharing: Copy works; Facebook and Messenger links open on a phone; the link preview shows the OG image.
13. 360px and 390px: no horizontal scroll, filter chips scroll, sticky bars never cover fields, targets 44px; desktop layout at 1440px; English and Bisaya strings in the content file.
14. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the entitlement function, slug rules, contact-privacy helper and the public function output.
15. Stay-longer prices: a vehicle with tiers shows the "Discounts for {n}+ days" chip, and the total for chosen dates on the page equals the total shown on `/cars/[id]` for the same dates.
16. Owner deletion: deleting an owner removes their page row and their files in `owner-pages`; archived owners' pages return not found.
17. Promote page: entitled owners see the page link and QR; Starter owners see the page unchanged.
18. Offline and installed app: with the network off, `/o/{slug}` shows the offline page (not stale content); the page opens inside the installed app; tablet widths 768, 820 and 1024 to 1366 have no broken layout.
19. `messages` behaviour is unchanged after sharing the contact-detail check (existing message tests still pass).

## Out of scope
Custom domains, per-owner themes or colors, a page-views counter, owner-written promo banners, per-owner reviews page, redirects from old slugs, showing contact details, owner-to-customer chat from the page, giving Starter owners a page for a fee per month, changing the plan prices or limits, desktop redesign of the owner screens.

## Codex prompt
*"Read `kuyog-bohol-owner-public-page.md`, including the section 'Updated on Dec 12, 2026'. Plans, stay-longer prices, the promote page, owner deletion, the PWA and the booking-message contact check already exist, so reuse them and do not recreate or reseed plans. First report how plans and `owner_effective_plan` work, how `/cars` and `/cars/[id]` query public vehicles and check availability for `from` and `to`, how reviews and ratings are stored, and which storage and audit helpers exist. Then add the plan entitlement (`plans.has_public_page`, `owner_has_public_page`), the `owner_public_pages` table with definer functions and the `owner-pages` bucket, the public page `/o/[slug]` (header, stats, about, dates, vehicles, reviews, share, desktop layout, not-found), the owner screens (More menu entry, My public page, Edit, locked Starter screen, lapsed-plan warning), the Listed by block on the vehicle page, the pricing and plan page rows, the SEO and OG image, and admin unpublish and override with audit labels. Never expose phone, email or payment data and block contact details in owner text. Do not change marketplace visibility, booking, pricing, credits, commission or plan limits. Run lint, typecheck and build, compare 360px, 390px and 1440px screenshots, run the tests in section 10, and list anything you could not verify."*

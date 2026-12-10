# Kuyog Bohol: Owner dashboard empty states (mobile)

Design boards: canvas row "Owner dashboard empty states: mobile UI" (EmD1, EmD2, EmD3). Follow the boards for layout, spacing and copy.

Scope: the mobile owner home only (`components/owner/mobile-dashboard.tsx`, shown under 640px). Do not change the desktop dashboard, the data queries or the plans/credits logic.

## 0. Report first

Before editing, read these and write a short report (what exists, what you will reuse, what you need to add):
- `components/owner/mobile-dashboard.tsx` and `app/owner/page.tsx` (how props are built, what `recent`, `fleet`, `listingIssue`, `credits` contain for a brand new owner).
- `lib/onboarding/*` and `app/owner/welcome` (setup checklist data already exists; reuse it, do not duplicate it).
- `components/owner/promo-share-panel.tsx` and `app/owner/promote` (existing share/copy link logic; reuse it).
- `listingIssueCopy` in `lib/onboarding/content.ts` (the reasons a vehicle can be hidden).

Report anything in this spec that does not match the code, and follow the code where it differs (for example credit thresholds and payment QR status).

## 1. Problem

For a new owner the current mobile home shows things that make no sense yet:
- "You're all caught up" with a green check, when nothing has happened.
- A blue earnings card with ₱0 and six empty bars.
- "Your fleet: Vehicles 0 / Active 0 / Hidden 0".
- "No bookings yet. Share your vehicle link to get started." as a small link, even when there is no vehicle to share.

The owner does not know what to do next. The empty state should always show one clear next step.

## 2. Three states (derive in `MobileDashboard`)

```ts
type HomeState = "no_vehicles" | "hidden" | "live_empty" | "normal";
// fleet.total === 0                                   -> "no_vehicles"
// fleet.total > 0 && listingIssue                     -> "hidden" (only when recent.length === 0)
// fleet.total > 0 && !listingIssue && recent.length === 0 -> "live_empty"
// otherwise                                           -> "normal" (current dashboard, unchanged)
```

Notes:
- `recent` is the latest bookings list, so an empty list means the owner has no bookings at all. Confirm this in the report.
- If a hidden-vehicle owner already has bookings, keep the normal dashboard (it already shows the "Not visible to customers yet" card).
- Put the state logic in a small pure function so it can be unit tested.

## 3. State A: no vehicles yet (board EmD1)

Order of sections:
1. Greeting block and the two quick actions (unchanged).
2. **Hero card** (solid `#0A47B1`, white text, radius 20px, padding 20/18):
   - Pill: "Step 1 of 3".
   - Title: "Add your first vehicle". Copy: "Customers can book as soon as it is listed. You set the price and you approve every booking."
   - Three mini steps in a `#F3F9FF` strip: 1 Photos, 2 Rates, 3 Go live (icons: image, tag, check).
   - Primary button, white, 54px: "Add a vehicle" -> `/owner/cars?new=1`.
   - Text link, 44px tall: "Watch the 1-minute guide" (use the existing guide link from the onboarding checklist; hide the link if none exists).
3. **"Before customers can book" card** with two rows: Payment QR and Owner credits. Each row has an icon tile, title, one-line description and a status chip ("Done" green or "To do" amber). Use real status from the onboarding data. Tapping a "To do" row goes to the matching page (`/owner/payment-settings`, `/owner/credits/top-up`). If both are done, hide this card.
4. **Earnings placeholder**: dashed border `#BBD3EE`, background `#F8FBFF`, ghost bars, copy "Your earnings and charts will show here after your first booking."

Hide in this state: Attention card, Earnings (blue) card, Credits row, Today, Recent bookings, Your fleet.

## 4. State B: vehicle live, no bookings yet (board EmD2)

1. Greeting and quick actions.
2. **"Your vehicle is live" card** (background `#E3F7EA`, border `#BFE6CB`, title colour `#0B4A27`): green check circle, copy "Customers can find it and send booking requests now.", white row with the first vehicle (name, price per day, mode, "Active" chip), then two buttons: "Share link" (primary) and "Copy link" (outline). Reuse the promote page logic; show a short "Copied" confirmation with `aria-live="polite"`.
3. **"Get your first booking" card** with 3 tappable rows (chevron on the right): Share your link on Facebook (-> `/owner/promote`), Add more photos (-> edit vehicle), Check your availability (-> `/owner/calendar`). Hide a row when it is already done (for example 5 or more photos).
4. Earnings placeholder (copy: "Your first booking will start your earnings chart.").
5. **Recent bookings**: keep the heading and "See all", replace the small link with a centred empty block: icon circle, "No bookings yet", "Requests will show here as soon as a customer books."
6. Your fleet summary (unchanged, counts 1 / 1 / 0).

Credits row: show only when credits are low or empty (existing logic); otherwise leave it out in this state.

## 5. State C: vehicle added but hidden (board EmD3)

1. Greeting.
2. Amber card (existing "Not visible to customers yet" style), now with an icon tile, the reason from `listingIssueCopy`, and a full-width 50px button for the action (for example "Top up credits"). Do not hard-code the reason; use the issue type.
3. "Your vehicle" card with the vehicle row and a grey "Hidden" chip.
4. Earnings placeholder.

Hide: quick actions row can stay; hide Attention, Recent bookings, Fleet summary in this state.

## 6. Rules

- Colours and fonts: existing tokens (`#0A47B1`, `#0A3D91`, `#EAF4FF`, `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` / `#E3F7EA`, warning `#8A5A00` / `#FFF2D6`). Headings `font-heading`, body `font-body`.
- Minimum text size 13px, touch targets at least 44px, focus ring as in the current file.
- Every icon has `aria-hidden="true"`; chips are text, not colour only.
- Use `lucide-react` icons already in the project (Plus, ScanLine, Check, Wallet, QrCode, Image, Tag, Share2, Copy, PlayCircle, CalendarDays, ChevronRight, AlertTriangle, ClipboardList).
- Keep all new JSX inside `mobile-dashboard.tsx` as small components (`EmptyHero`, `SetupCard`, `LiveCard`, `FirstBookingTips`, `EarningsPlaceholder`, `RecentEmpty`) or in a new `mobile-dashboard-empty.tsx` next to it if the file gets long.
- Do not show the Attention card "You're all caught up" while `fleet.total === 0`.
- No new database tables or migrations. If payment QR status is not in the props, add one boolean prop built in `app/owner/page.tsx` from the existing payment settings query.
- Text strings in English, matching the boards. If the app has a language switch for owners (see `profile-language.tsx`), add the strings to the same translation file with Bisaya versions.

## 7. Tests

- Unit tests for the state function (0 vehicles; 1 vehicle with issue; 1 vehicle live no bookings; 1 vehicle with bookings).
- Render tests (or Playwright) at 360 and 390px for each state: no horizontal scroll, buttons at least 44px, no text under 13px.
- Check the normal dashboard (owner with bookings) is visually unchanged.
- Check keyboard focus order and that "Copy link" announces "Copied".

## 8. Acceptance checklist

- [ ] New owner with no vehicle sees the hero card, not "all caught up", earnings chart or fleet 0/0/0.
- [ ] The first vehicle can be added in one tap from the hero button.
- [ ] After the first vehicle goes live, the owner sees share/copy link and 3 tips.
- [ ] A hidden vehicle shows the real reason and one action button.
- [ ] Once the first booking exists, the normal dashboard returns.
- [ ] Desktop dashboard unchanged.

## 9. Prompt for Codex

> Read this whole file and the design boards it refers to. First do section 0 and report what you found. Then implement states A, B and C in the mobile owner dashboard only, reusing the existing onboarding, credits and promote code. Keep the normal dashboard and the desktop dashboard unchanged. Add the tests in section 7 and finish with the checklist in section 8.

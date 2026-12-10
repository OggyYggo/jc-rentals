# Kuyog Bohol: Rental Terms and Cancellation Policy redesign (car page)

Design boards: canvas row "Car page: Rental terms and cancellation policy redesign" (RtM1 closed, RtM2 open self-drive, RtM3 open with driver, RtD1 desktop). Follow the boards for layout, spacing and copy.

Scope: only the "Rental terms" block on `app/cars/[id]/page.tsx` and `components/customer/listing-cancellation.tsx`. Do not change cancellation rules, fees, settings or the booking policy dialog logic.

## 0. Report first

Before editing, read and report briefly:
- `app/cars/[id]/page.tsx` (around the `<details>` "Rental terms": what data it uses: `policy`, `reservation`, `rate`, `withDriver`, `paymentMethods`, `start`).
- `components/customer/listing-cancellation.tsx` and `lib/cancellation.ts` (`cancellationRule`, `formatCutoff`, `refundMoney`, `refundOwnerCopy`).
- `lib/cancellation-settings.ts` (defaults are 24 hours, 50 percent, pickup hour 08:00, deposit 30 percent, 3 support days).
- `components/booking/BookingPolicyDialog.tsx` (it shows similar text at booking; keep the wording consistent, do not restyle it in this task).
Note anything in this spec that does not match the code and follow the code.

## 1. Problem

Today "Rental terms" is a closed `<details>` with several small grey paragraphs, a second nested "Cancellation policy" `<details>`, and no visual hierarchy. The most important facts (free cancellation deadline, what happens after it, license/age/fuel rules) are hard to find and look like fine print.

## 2. Design summary

One card, same data, clearer structure:
1. **Header row:** shield icon tile, title "Rental terms", subtitle "Cancellation, requirements and payments", chevron button (down when closed, up when open).
2. **Closed state:** header plus a green one-line chip "Free cancellation until {date, time}" so the key fact is visible without opening. If there is no date yet (no start date chosen), show "Free cancellation until {hours} hours before pickup".
3. **Open state sections, in order:**
   - **Free cancellation banner** (green): check circle, "Free cancellation", "until {cutoff} (Manila time)".
   - **How cancelling works:** a two-colour bar (green = full refund, amber = owner keeps the fee), labels Now / Cutoff {date} / Pickup {date}; two cells: "Before the cutoff: Full refund of your verified down payment." and "After the cutoff: The owner keeps {percent}% of your verified down payment."; a dashed example box using the real numbers (see section 4); the owner-cancels line; the refund note (`refundOwnerCopy`).
   - **Requirements** (tiles with icon, label, value).
   - **Note from the owner** (only when `rate.notes` exists).
   - **Accepted payments** (chips).
   - **"Read the full terms"** link (use the existing terms href).

## 3. Requirements tiles

Self-drive (2 columns on mobile, 4 on desktop): Driver's license (Required / Not required), Minimum age (only if set), Fuel (`fuel_policy`, only if set), Mileage (`mileage_limit`, only if set).

With driver (1 column on mobile, 3 on desktop): Included hours, Extra hour price (only if `overtime_per_hour`), Fuel, Driver meals, Accommodation (each as an Included green or Not included grey chip with check or x icon, never colour only), Coverage area (only if set).

Rule: render a tile only when its value exists. If a rate has no requirement data, hide the whole Requirements section.

## 4. Data and text (reuse, do not duplicate logic)

- Cutoff and fee example come from the existing `ListingCancellation` logic: `deadline = start + pickup time - hours`, `fee = Math.round(reservation * percent) / 100`, refund = reservation minus fee. Keep these formulas in one place (export a small helper from `lib/cancellation.ts` if needed) and use them for both the text and the bar.
- If `reservation` is 0 or there is no start date, hide the example box and show the cutoff as "{hours} hours before pickup".
- Bar proportions are illustrative (60 percent green, 40 percent amber), not a real timescale. Add `aria-hidden="true"` to the bar and make sure the same information is in the text cells so screen readers lose nothing.
- All copy comes from existing helpers where one exists (`cancellationRule`, `refundOwnerCopy`, `formatCutoff`, `refundMoney`). New strings: the labels in the boards.
- Do not hard-code the sample values from the boards (24 hours, 50 percent, ₱1,305, ₱652.50). They are examples.

## 5. Behaviour and structure

- Keep the card as a native `<details>/<summary>` (no JS needed). Style the `<summary>` as the header row; hide the default marker; rotate or swap the chevron with `details[open]`.
- The closed-state chip is part of the `<summary>` so it stays visible when closed; hide it when open (the banner replaces it). Use `details[open] .terms-chip { display:none }` or Tailwind `group-open:hidden`.
- Remove the nested "Cancellation policy" `<details>`; its content is now always visible inside the open card.
- On mobile the card keeps `max-md:order-5` (current position). On desktop it stays in the left column under the availability calendar.
- Default: closed on mobile, open on desktop (md and up) is optional; confirm in the report whether `details` can be opened server-side with the `open` attribute by breakpoint (CSS-only is not possible for `open`). If not, keep it closed everywhere.
- Fragment link: add `id="rental-terms"` so the booking dialog or other pages can link and open it.

## 6. Styling

- Tokens: card white, border `#D6E6F7`, radius 22px, padding 18px, shadow `0 10px 30px rgba(15,35,66,.06)`. Text `#0F2342`, muted `#5B6F89`. Primary `#0A47B1`. Success `#12703A` on `#E3F7EA` (border `#BFE6CB`, text `#0B4A27`). Warning amber `#F2B84B` (bar), `#8A5A00` on `#FFF2D6` for chips. Info tiles `#EAF4FF`, soft panels `#F3F9FF` with 4px left border.
- Headings `font-heading`, body `font-body`. Section labels: 13px, uppercase, letter-spacing 1.2px, `#5B6F89`.
- Minimum text 13px, touch targets at least 44px (summary row, links), visible focus ring.
- Icons from `lucide-react` (ShieldCheck, Check, X, ChevronDown, Info, IdCard or BadgeCheck, User, Fuel, Gauge, Clock, Tag, Utensils, BedDouble, MapPin, ExternalLink), all `aria-hidden="true"`.
- Mobile: single column, cells stacked. Desktop (md and up): cancellation cells side by side, requirements in 4 (self-drive) or 3 (driver) columns.

## 7. Components (suggested)

Create `components/customer/rental-terms.tsx` exporting `RentalTerms` and keep `ListingCancellation` as a thin wrapper or remove it if unused elsewhere (check usages with grep first). Small sub-components: `TermsHeader`, `FreeCancelBanner`, `CancelTimeline`, `RequirementTile`, `IncludedTile`, `PaymentChips`.

## 8. Tests

- Unit tests for the cutoff and fee helper (with date, without date, reservation 0, percent 0 and 100).
- Render tests: self-drive with all fields; self-drive with no optional fields (Requirements hidden); with driver (Included and Not included chips show text); no payment methods (section hidden); no notes (section hidden).
- Playwright at 360, 390, 768 and 1280 px: no horizontal scroll, closed chip visible, open state shows all sections in order, keyboard toggle with Enter and Space works.
- Check that the booking dialog text and this card never disagree (same helper).

## 9. Acceptance checklist

- [ ] Closed card shows the free-cancellation deadline without opening.
- [ ] Open card shows banner, bar, two cells, example, requirements, owner note, payments, full terms link.
- [ ] No new fee rules or wording that changes the policy meaning.
- [ ] Numbers match the booking dialog and the policy helper.
- [ ] Included/Not included and Required/Not required are readable without colour.
- [ ] Works at 360px, no horizontal scroll; desktop layout matches the board.
- [ ] Nested "Cancellation policy" details removed; nothing else on the page changed.

## 10. Prompt for Codex

> Read this whole file and the design boards it refers to. First do section 0 and report what you found. Then rebuild the "Rental terms" block on the car page as described, reusing the existing cancellation helpers and data, without changing any policy logic or the booking dialog. Add the tests in section 8 and finish with the checklist in section 9.

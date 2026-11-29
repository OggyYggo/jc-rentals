# Kuyog Bohol — Simpler Date, Pickup and Return Selection (Instructions for Codex)

Designs are on the design canvas, row "Choosing pickup and return dates": **Search card: simple**, **Dates sheet: choose pickup**, **now choose return**, **ready**, **dates not free**, **Vehicle page: dates and reserve**, **Pickup place and time** (all mobile, 390px).

Problem: customers find choosing pickup and return dates confusing. Today there are several date controls at once (native date inputs on the home search, an "Availability" calendar section, a "Rental dates" popover and hidden inputs in the booking summary), a four-item legend, and many lines of explanatory text. Goal: **one calendar, used in one place, with almost no text**, on mobile first. Desktop keeps the same logic with a lighter layout (section 7).

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing layouts, routes or data fetching.

## Rules
- **UI only.** Do not change availability rules, overlap checks, price or deposit calculation, server-side validation, cancellation policy, the booking action, or the URL parameters (`from`, `to`, `mode`, `pickup`). Reuse `lib/cars/availability` (`overlapsAvailability`, `nextFreeRange`, `calendarDayKey`, `localCalendarDate`) and `carsUrl`. Do not duplicate their logic.
- Keep `react-day-picker` and the existing `Calendar` component. Restyle through props and class names; do not add a date library.
- All dates are `Asia/Manila` calendar days, as today.
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, borders `#E3EEF9` / `#D6E6F7`, danger `#A12A2A` on `#FDE8E8`. Inter headings, Work Sans body.
- Accessibility: day cells 44px, visible focus ring, each day has an accessible label with the full date and its state ("Taken"), the sheet is a real dialog (focus trap, `Esc` closes, focus returns to the field that opened it), selected range announced ("Sat Dec 5 to Mon Dec 7, 2 days"), text 13px or larger, no information by color alone (taken days are struck through).

## 0. Look at the code first and report
Open `components/customer/search-form.tsx`, `components/customer/availability-calendar.tsx`, `components/booking/DateUpdateForm.tsx`, `BookingRequestForm.tsx`, `BookingPolicyDialog.tsx`, `app/cars/[id]/page.tsx` (booking aside, availability section, mobile reordering classes), `app/cars/page.tsx` (search results and how dates are passed), `lib/cars/availability`, `lib/cars/searchParams`, `components/ui/calendar.tsx` and `popover.tsx`, and where `pickup_time` and `pickup_location` are collected and saved (booking form, `book` action, booking model). Report: every place a date can be chosen today, what text appears around them, how pickup time is captured (the code mentions pickup time in booking errors but the vehicle page only shows a pickup location field), and any difference from this file. Report before coding.

## 1. Principles
1. **One date picker.** Pickup and Return are two cells of the same control that opens one bottom sheet with one calendar. Remove the separate "Availability" section calendar on mobile and the second "Rental dates" popover; the vehicle page uses the same sheet.
2. **One question at a time.** The sheet always tells you what is next by highlighting the active cell: first Pickup, then Return. Nothing else explains it.
3. **Show prices only where needed.** Price appears once the dates are chosen, not before.
4. **Less text.** Remove every sentence in the removal list below. If something needs a sentence, it is an error or a result, shown next to the problem.
5. **Don't let people pick bad dates.** Taken and past days cannot be tapped. A range cannot cross a taken day.

## 2. Search card (home) — board *Search card: simple*
- Card contents: vehicle toggle (**Car**, **Motorcycle**), a text-tab pair (**Self-drive**, **With driver**; hidden for motorcycles), two cells **Pickup** and **Return** (placeholder "Add date"), one **Where** field (placeholder "Airport, hotel or town", keep the existing datalist), and **Search**.
- Tapping Pickup or Return opens the dates sheet (section 3), replacing the two native `<input type="date">`. On desktop keep two cells but open the same calendar in a popover (section 7).
- Dates stay optional for browsing, as today: Search works without dates. If only one date is chosen, the sheet will not close with a partial range (the Done button stays disabled).
- Remove inline error text under cells; the sheet prevents invalid dates.

## 3. Dates sheet — boards *choose pickup*, *now choose return*, *ready*
Bottom sheet, up to 90% of screen height, rounded top, drag handle, title **Pick your dates**, close button (44px).
1. Two cells at the top: **Pickup** and **Return**. The active cell has a thick `#0A47B1` border and a light glow. Values read "Sat, Dec 5".
2. Month header with previous/next buttons (44px). The previous button is disabled on the current month. Range limit is the existing `through` date; disable next beyond it.
3. Calendar: one month at a time on phones, Sunday first (as today), 44px day cells. Selected start and end are filled blue circles; days between are a light-blue band; the band connects across the week (no gaps at row ends).
4. States: normal, selected, in range, **taken** (muted text, line-through, not tappable) and past (very light text, not tappable). Merge "Booked", "Reserved (awaiting payment)" and "Not available" into the single customer-facing state **Taken**. Today gets no special style beyond being selectable.
5. Legend: **only two items**: Your dates, Taken. Place it under the calendar. Remove the other legend entries.
6. Behavior:
   - First tap sets Pickup, moves the active cell to Return and shows one short line: **"Now pick your return date"** (only on this step). Days before Pickup become disabled, and so do days beyond the first taken day after Pickup.
   - Second tap sets Return. Return must be after Pickup (minimum one night, as `min={1}` today). Tapping the Pickup day again clears it.
   - Tapping a cell at the top lets you change that date. Changing Pickup to a date after the current Return clears Return.
   - When both are set, show one summary strip: **"{n} days"** on the left and **"₱{total} total"** on the right (price only on the vehicle page and results where a rate is known; on the home search card show only "{n} days").
7. Footer (sticky, safe-area padded): primary button whose label tells the next step: **Choose pickup date** (disabled), **Choose return date** (disabled), then **Done**. A secondary **Clear** appears when any date is set.
8. **Done** closes the sheet and applies dates: on the home card it fills the cells; on the vehicle page it runs the existing `updateDates` navigation (`router.replace` with `from`, `to`, `mode`, `pickup`), keeping the current scroll behavior.
9. Closing with X or `Esc` keeps the previous dates.

## 4. Dates not free — board *dates not free*
Reachable when a person starts from search dates that conflict, or opens an old link, and from the sheet when the chosen start has no free return.
- Inline red box inside the sheet, directly under the cells: **"{Mon D} is taken"** and one sentence "Choose dates that end before {Mon D}, or try the next free dates." with one button showing the next free range from `nextFreeRange` (for example "Dec 13 to Dec 15"). Tapping it fills both dates.
- On the vehicle page, replace the current long red paragraph with the same short box above the Reserve button.
- If availability cannot be loaded, keep the existing wording "We could not load availability. Please refresh." with a **Try again** button (follow `kuyog-bohol-connection-states.md`); the calendar is disabled.

## 5. Vehicle page — board *Vehicle page: dates and reserve*
Mobile order: back, photo, title and one line of specs, **Your dates** card, **Rental terms** (collapsed), then reviews and the rest as today.
- **Your dates** card: the Pickup → Return summary with **Edit** (opens the sheet), then two lines: "{n} days × ₱{rate}" and "Pay now to reserve ₱{reservation}". Nothing else. Move the cancellation summary, the safety deposit explanation and the balance line into **Rental terms** (collapsed by default; one tap opens them). Keep the exact amounts; only the placement changes.
- No dates yet: the card shows two "Add date" cells and the Reserve button is disabled ("Choose dates"). Do not show "Choose dates to see your estimate."
- **Sticky bottom bar**: total on the left (₱ and "Pay ₱{reservation} now"), button **Reserve** on the right. It replaces the inline "Request self-drive" button on mobile but keeps the existing `BookingPolicyDialog` as the next step, so the customer still accepts the cancellation policy before submitting. The button label for with-driver listings is **Request**. Keep all existing disabled conditions (availability error, date conflict, missing rate, missing documents or license).
- The rental mode selector stays above the dates card only if the vehicle allows both modes.
- Remove on mobile: the separate Availability section calendar, "Booked and reserved dates cannot be selected.", the long legend, "You will not be charged yet." (the button bar already says what is paid now), "Final pricing is calculated server-side…" (desktop too), and any repeated booking-summary headings.

## 6. Pickup place and time — board *Pickup place and time*
After Reserve, before the policy dialog, one short step (a page with the standard back button and a sticky Continue):
- Heading **"Where do we meet?"** and a single line "The owner will confirm the exact spot."
- **Place** as selectable chips (the same locations the search card suggests: Panglao Airport, Tagbilaran Port, My hotel, Other). Choosing **My hotel** or **Other** reveals one text field. Prefill from the `pickup` search parameter. For self-drive the place stays optional (default none); for with-driver it is required as today.
- **Pickup time** as chips (8:00 AM, 9:00 AM, 10:00 AM, Other time with a time field). Use the existing `pickup_time` field and its rules; if the current flow has no time capture on the vehicle page, report it and wire it to the existing booking column rather than adding a new one.
- Footer shows the total and **Continue**, which opens the existing policy dialog and submits as today.
- For with-driver listings, itinerary notes stay required and move to this step as one text area labelled "Itinerary notes"; do not change validation.

## 7. Desktop (keep light)
- Search card: Pickup and Return cells open one popover with a **two-month** calendar (as today), same states, two-item legend, "Now pick your return date" line, and a **Done** button. Remove the native date inputs.
- Vehicle page: the Availability section stays on desktop (two months, same two-item legend, same states), and clicking a range there updates the Your dates card. Same removals of explanatory text as section 5. The booking aside layout and sticky behavior stay.

## 8. Loading, empty and error states
- The sheet and calendar show a skeleton while availability loads (no empty grid); dates cannot be chosen until it loads.
- Slow connection or failed load: follow `kuyog-bohol-connection-states.md`.
- The `invalidSearchDates` case (dates from the URL that are past or reversed): open the sheet with the fields cleared and no long explanation.

## 9. Tests
1. Search card (390px): tapping Pickup opens the sheet with Pickup active; choosing a day moves to Return with the one hint line; choosing a second day enables **Done** and shows "{n} days"; Search carries `from` and `to`.
2. Return before Pickup, past days and taken days cannot be selected. A range cannot cross a taken day; days after the first taken day are disabled while choosing return.
3. Changing Pickup to after Return clears Return. **Clear** resets both. X and `Esc` keep previous dates.
4. Merged legend: only "Your dates" and "Taken"; booked, reserved-awaiting-payment and blocked days all look taken and an accessible label says "Taken".
5. Vehicle page: Edit opens the same sheet; Done updates the URL and totals; refreshing the page keeps the dates; price and reservation amounts match the old page for the same dates.
6. Conflict: open a link with a conflicting range; the short red box shows the correct taken day and a working next-free button.
7. Reserve opens the pickup step, then the policy dialog, then the booking is created with the same data as before (dates, pickup location, pickup time, notes). With-driver requires place and notes; self-drive does not.
8. Disabled conditions on Reserve still apply (no documents, motorcycle license, availability error, paused bookings).
9. Removed text is gone on mobile (list in section 5); no layout shift when the sticky bar appears; content is not hidden behind it; 360px and 390px, no horizontal scroll, text 13px or larger.
10. Keyboard and screen reader: dialog focus trap and return, arrow keys move between days, day labels read full date and "Taken", the selected range and day count are announced.
11. Desktop (1280px): popover calendar works; the availability section updates the booking card; no regressions in the booking aside.
12. `npm run lint`, `npx tsc --noEmit`, `npm run build`. Add tests for any new helper that is not already covered.

## Out of scope
Changing availability or pricing rules, owner-side calendar and blocking tools, multi-vehicle booking, time-of-day rentals beyond the existing pickup time, new payment steps, redesign of results cards.

## Codex prompt
*"Read `kuyog-bohol-booking-dates-mobile.md`. First report every place a pickup or return date is chosen today, the text around each, and how pickup time and place are captured. Then replace them with one dates bottom sheet (Pickup then Return, one month calendar, taken days struck through, two-item legend, sticky Done button), simplify the home search card and the vehicle page booking card with the sticky Reserve bar, add the short pickup place and time step, and remove the extra explanatory text listed in section 5. Change no availability, pricing, validation, cancellation or URL-parameter logic. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 9, and list anything you could not verify."*

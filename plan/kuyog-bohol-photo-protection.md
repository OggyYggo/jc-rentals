# Kuyog Bohol — Vehicle Photo Protection: Logo Watermark and Hide the Plate Number (Instructions for Codex)

Designs are on the design canvas, row "Vehicle photos: Kuyog Bohol logo and hide the plate number (sample)": **Owner: vehicle photos**, **drag the box over the plate**, **preview before and after**, **Customer: what the public photo looks like**, **Admin: photo protection settings** (all mobile, 390px).

Goal: every public vehicle photo carries a small Kuyog Bohol logo, and owners can hide the plate number by placing a blur box over it. The blur is **burned into the public image on the server**, so it cannot be undone by anyone who downloads the photo.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing routes or data fetching.

## What exists today (verify first)
- Owners add photos in `components/owner/car-manager.tsx`; each file is POSTed to `app/api/owner/car-photos/route.ts`, which uses `sharp` to rotate, resize to a 1600px `.webp` and a 400px thumbnail, uploads both to the **public** `car-photos` bucket (`${user.id}/${carId}/${uuid}.webp` and `-thumb.webp`), and inserts a `car_photos` row (`path`, `thumb_path`, `sort_order`). The original is **not** stored. There is a photo limit (`MAX_CAR_PHOTOS`).
- Public pages and link previews use `carPhotoUrl(path)` and the thumbnails.

## Rules
- **Server-side only for the pixels.** The browser only sends a rectangle; the server draws the blur and the logo with `sharp`. Never trust a client-rendered image as the "protected" copy.
- **Do not store the unblurred original.** After processing, only the protected image exists in storage (data minimization). Say so in the preview screen text and in the privacy notice (section 8).
- No change to booking, pricing, availability, listing rules or the photo limit. No change to other uploads (payment proof, QR, customer documents).
- Brand tokens: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF` / `#F3F9FF`, text `#0F2342`, muted `#5B6F89`, success `#12703A` on `#E3F7EA`, warning `#8A5A00` on `#FFF2D6`. Inter headings, Work Sans body.
- Accessibility: 44px targets; the blur box is operable by keyboard (arrow keys move, `+` and `-` resize) and has a size slider as an alternative to dragging; `aria-live` announces "Plate area selected"; text 13px or larger; `prefers-reduced-motion` respected.

## 0. Look at the code first and report
Open `components/owner/car-manager.tsx` (photo picker, previews, `removePhoto`, `setCover`), `app/api/owner/car-photos/route.ts`, `lib/cars/photo-limit.ts`, `lib/car-photo.ts`, the `car_photos` table and storage policies (`202611030002_owner_dashboard.sql`, `202611250002_car_photo_limit.sql`), the promo and link-preview code that uses photos (`app/api/promo`, `app/cars/[id]/opengraph-image.tsx`), the platform settings accessor (`lib/admin-settings.ts`) and the admin settings forms. Report: how photos flow end to end, whether `sharp` can render text (fonts) on the deployment, how many existing photos there are, and any difference from this file. Report before coding.

## 1. Settings (admin)
Board: *Admin: photo protection settings*.
Two platform settings, stored like the others, with an audit entry when changed:
- `car_photo_watermark` (boolean, default **true**): "Add Kuyog Bohol logo". A small logo in the corner of every public vehicle photo.
- `car_photo_require_plate_blur` (boolean, default **false**): "Require plate blur". When on, an owner must either place a blur box or explicitly choose "No plate in this photo" before a photo can be uploaded.
Both apply to **new uploads and new edits only**; existing photos are not changed. Add them to the admin Settings page (mobile row group "Photo protection"; desktop in the existing settings form). Helper text as in the board.

## 2. Owner: photo grid
Board: *Owner: vehicle photos*.
- Thumbnails get a status chip: **Plate hidden** (success), **No plate** (neutral), **Not checked** (warning) for existing photos or new photos where the owner skipped the step. A note: "Every photo gets a small Kuyog Bohol logo. You can hide your plate number before you publish." (the first sentence only if the watermark setting is on).
- A warning line "{n} photos still show the plate. Tap one to hide the number." when any photo is **Not checked**. It is informational unless "Require plate blur" is on (then new photos cannot be skipped).
- Tapping a photo opens the protect step (section 3). Keep remove, set cover and the photo limit exactly as they are.

## 3. Owner: place the blur
Boards: *drag the box over the plate*, *preview before and after*.
1. **Protect step** (full page on mobile, dialog on desktop), shown for each new photo after the file is picked and before upload: the photo with a dashed blue box and four corner handles. The owner drags the box over the plate and resizes it from the corners. Buttons: **Blur plate** (primary) and **No plate in this photo** (text button). Heading "Hide the plate number", help "Drag the box over the plate. Drag the corners to resize."
2. **Preview step:** a **Before / After** switch. After shows the blurred plate and the logo exactly as customers will see them (rendered by the server preview endpoint in section 4, or a client approximation clearly labelled; prefer the server render). Buttons: **Use this photo** and **Move the box again**. Text: "This is how customers will see it. The blur is permanent on the public photo."
3. The client sends the **normalized rectangle** `{x, y, w, h}` as numbers from 0 to 1 relative to the image **after EXIF orientation** (what the owner sees). The server also calls `.rotate()` before applying it, so orientations match; test portrait phone photos (EXIF 6 and 8).
4. Several files at once: step through them one at a time; show "Photo 2 of 4" and allow **Apply the same box to the next photo** only as an optional shortcut, never silently.
5. **Not required unless the setting says so:** if "Require plate blur" is off, **No plate in this photo** and closing the step both upload the photo with status **Not checked**. If it is on, the step cannot be skipped.

## 4. Server processing
In `app/api/owner/car-photos/route.ts` (or a shared `lib/cars/photo-processing.ts` used by it):
- Input form fields stay the same plus `plate` (JSON `{x,y,w,h}`, validated: numbers, within 0 to 1, `w` and `h` at least 0.02, box inside the image) and `plateStatus` (`hidden` or `none`). Reject a `hidden` status without a valid rectangle. If the setting requires blur and the request has neither, respond 422 with a clear message.
- Order of operations on the full-size image: rotate, resize to 1600 max, **blur the plate region**, add the **watermark**, encode to `.webp`. Create the **thumbnail from the already protected image** so no unprotected copy exists at any size.
- **Blur method:** extend the box by about 8% on each side, then replace the region with a strongly **pixelated and blurred** version (downscale the region to about 10 to 12 pixels wide, scale back up with nearest-neighbour, then Gaussian blur) so the text is not recoverable. Soft rounded corners. Do not use a light blur.
- **Watermark:** a small "KB Kuyog Bohol" badge, bottom right, width about 22% of the image width (minimum 120px), margin about 3%, about 90% opacity, semi-opaque white pill like the board. Use a pre-rendered PNG or SVG converted to paths in `public/` (do not rely on server fonts). Skip it when the setting is off. If the plate box overlaps the watermark corner, move the watermark to the bottom left.
- Store `plate_status` on the `car_photos` row (`hidden`, `none`, `unchecked`).
- Preview endpoint: `POST /api/owner/car-photos/preview` (owner only, rate limited, no storage) returns the processed JPEG for the Before/After screen, using the same function. Limit file size and pixels as today.
- Performance: processing must stay within the existing request time limits; report timings for a 10 MB photo.

## 5. Existing photos (hide the plate later)
- Owners can tap an existing photo marked **Not checked** and place a box. A server action downloads the **current public image**, applies the blur (and no second watermark; detect the existing one with `watermarked boolean` on the row, or skip the watermark for rows already marked), uploads the result under a **new key** (so caches update), updates `path`, `thumb_path`, `plate_status`, and deletes the old objects. The blur is irreversible; the confirmation text says so ("This changes your public photo and cannot be undone.").
- Optional one-time admin task (not automatic): add the watermark to existing photos. Provide it as a script or a manual admin button, report the number of photos, and do not run it without Jabez's OK.

## 6. Customer and link previews
Board: *Customer: what the public photo looks like*.
- Nothing changes in layout. Public pages, search tiles, promo images and link previews read the protected images, so the logo and blur appear everywhere automatically.
- The generated link-preview image (`opengraph-image`) and promo templates use the protected photo already; confirm no code path reads an unprotected source.

## 7. Storage and migration
One small migration (follow repo naming and RLS rules):
- `car_photos`: add `plate_status text not null default 'unchecked' check (plate_status in ('hidden','none','unchecked'))` and `watermarked boolean not null default false`.
- Platform settings for the two new flags in the existing settings storage.
- No new buckets. Owners must not be able to set `plate_status` or `watermarked` directly from the client; only the server route writes them (block those columns in the owner update policy the same way other protected columns are handled, and report the current policy).
- Audit entries for the two setting changes; add labels in `lib/audit/labels.ts`.

## 8. Privacy and wording
- Add one sentence to the privacy notice and the owner photo help: "We add a small logo to vehicle photos. If you hide your plate number, the blur is applied to the public photo and we do not keep the unblurred original."
- Owners remain responsible for what their photos show (faces, house numbers, documents). Add one line in the Help guide on photos (English and Bisaya) with tips: shoot the vehicle in daylight, show all sides, hide the plate if you prefer.
- Customers still receive the plate number in text on the booking and pickup pass after confirmation (existing behavior). Do not change it.

## 9. States
- Upload or processing failure: "We couldn't process this photo. Try again." with **Try again**; nothing is saved partially (no orphan files, no row).
- Slow connection: follow `kuyog-bohol-connection-states.md`; keep the owner's box position when retrying.
- Very large or very small images: keep the existing limits; the minimum box size prevents zero-size boxes.
- Box covers most of the image: warn "This hides most of the photo" but allow it.

## 10. Tests
1. Upload a photo with a box over the plate: the stored full and thumbnail images show an unreadable blur there (visual check; also confirm OCR cannot read the plate) and the logo bottom right; no unblurred copy exists at any storage path.
2. Portrait photos with EXIF orientation 6 and 8: the blur lands on the plate in the public image.
3. **No plate in this photo** uploads with status `none` and no blur; skipping with the setting off gives `unchecked`; with "Require plate blur" on, skipping is rejected by the server (tamper test: call the API without a box).
4. Invalid boxes (negative, over 1, too small, NaN, outside the image) are rejected with 400.
5. Watermark setting off: no logo on new uploads; on: logo present; existing photos unchanged either way.
6. Existing photo flow: tap a **Not checked** photo, place the box, confirm; the public photo changes, the old objects are deleted, link previews update after a refresh, the cover and order are kept.
7. Photo limit, cover, remove and reorder still work; a failed upload leaves no row or file.
8. Owner A cannot process or replace owner B's photos; a customer or signed-out user cannot call the endpoints; the client cannot write `plate_status` or `watermarked`.
9. Customer pages, search tiles, promo images and link previews all show the protected image.
10. Timing: a 10 MB phone photo processes within the limits; report the numbers.
11. 360px and 390px: no horizontal scroll, controls reachable, keyboard and screen reader can place the box (arrow keys, slider) and read the status chips.
12. `npm run lint`, `npx tsc --noEmit`, `npm run build`; add tests for the box validation and the processing function.

## Out of scope
Automatic plate detection (possible later: it would pre-place the box for the owner to confirm), face or other blurring, video, retroactive blurring of existing photos without the owner, storing originals, watermarking customer documents or payment proofs, per-owner logos.

## Codex prompt
*"Read `kuyog-bohol-photo-protection.md`. First report how vehicle photos are uploaded, processed and stored today, whether `sharp` can draw the watermark reliably on the deployment, and where photos are read. Then implement the two admin settings, the photo grid status chips, the plate box editor and Before/After preview (owner), the server-side blur and watermark in the upload route (thumbnail made from the protected image, no unblurred copy stored), the preview endpoint, the 'hide the plate' action for existing photos, the small migration, audit entries and the privacy wording. The server must draw the blur and logo; the client only sends a rectangle. Change no booking, pricing, listing or other upload logic. Run lint, typecheck and build, compare 390px and 1280px screenshots, run the tests in section 10, and list anything you could not verify."*

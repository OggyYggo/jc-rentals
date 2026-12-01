# Kuyog Bohol — Better Link Previews for Facebook and Messenger (Instructions for Codex)

Designs are on the design canvas, row "Link previews for Facebook and Messenger": **home**, **vehicle** (the real vehicle photo replaces the sample), **for owners** (all 1200 x 630).

Problem: when a link is pasted on Facebook or Messenger, the preview card looks plain. Today the home link shows a flat blue card that says only "Car Rental in Bohol" (it ignores motorcycles), and every other page (for example `/for-owners`, `/pricing`, `/apply`) inherits that same card, which is the wrong message when recruiting owners.

> Next.js 16 here has breaking changes. Read the relevant guide in `node_modules/next/dist/docs/` before changing metadata or `opengraph-image` files.

## Rules
- **No change to page content or logic.** Only metadata and the generated preview images.
- Images are 1200 x 630, PNG, generated with `next/og` (`ImageResponse`) like the existing files. Keep text large (headline 70px or more, secondary 30px or more) and keep content inside a 64px safe margin, because Facebook crops and overlays the domain.
- Brand: primary `#0A47B1`, dark `#0A3D91`, light `#EAF4FF`, text `#0F2342`, success `#12703A`. Inter bold (load the font the same way other `next/og` images in the repo do; if none does, bundle Inter 700 and 800 from `next/font` files or a local `.ttf`, do not fetch from the network at request time).
- The logo is not available as a simple image inside `ImageResponse`, so use the text wordmark in the boards (a rounded blue square "KB" plus "Kuyog Bohol"). If the real logo can be embedded as an inline SVG, use it instead.
- No customer data, owner phone numbers or private details in any preview.

## 0. Look at the code first and report
Open `app/layout.tsx`, `lib/seo` or wherever `publicMetadata` is defined, `app/opengraph-image.tsx`, `app/cars/[id]/opengraph-image.tsx`, `app/cars/[id]/page.tsx` (`generateMetadata`), `app/for-owners`, `app/pricing`, `app/apply`, `app/c/[code]/route.ts` (short links), `app/admin/promotions`, `lib/promo/*`, and how `SITE_URL` is set. Report what `og:title`, `og:description`, `og:image` and `twitter:*` tags each public page currently outputs, whether the short link `/c/{code}` redirects before Facebook reads the preview and which page it ends on, and any difference from this file. Report before coding.

## 1. Home preview
Board: *home*.
- Blue gradient background, wordmark top left, headline **"Rent a car or motorcycle in Bohol"**, line **"Book online from local owners"**, a white pill **kuyogbohol.app**, and three rotated white tiles on the right: Car, Motorcycle, With driver.
- Replaces `app/opengraph-image.tsx`. Update `og:title` to "Kuyog Bohol: Rent a car or motorcycle in Bohol" and the description to "Book cars and motorcycles from local owners in Bohol. Self-drive or with a driver. Pay a down payment online." (keep the site `<title>` unchanged unless it already matches).

## 2. Vehicle preview
Board: *vehicle*.
- Full-bleed vehicle photo (existing `getPublicPromoCar` and `imageAsJpegDataUrl`), dark blue gradient over the bottom 60%, wordmark top left, small caps line **CAR RENTAL IN BOHOL** (or **MOTORCYCLE RENTAL IN BOHOL**), the vehicle name at 80px or larger, a white pill **From ₱{rate} / day** and the line **Book on kuyogbohol.app**.
- Keep the existing fallback when there is no photo (brand gradient with the vehicle name) and when the vehicle is not public.
- **Agent links:** a link with `?ref=` must show **the agent's price**, not the owner's base price. The preview shows exactly what the customer will pay on that page: lowest daily rate of the enabled modes **plus that agent's markup** for the same vehicle and mode (the same server function the vehicle page uses to compute the price from `?ref=`; do not duplicate the math). Example: owner ₱1,500 + agent ₱300 shows **From ₱1,800 / day**.
  - `generateMetadata` reads `searchParams.ref` and points `og:image` to the same image route with the `ref` carried along (for example `/cars/{id}/opengraph-image?ref={code}`), and the description uses the same total price. Facebook caches per URL, so each agent link has its own preview.
  - Resolve the price through a **server-side function that returns only the final price** for a valid, active agent of that vehicle's owner. It must not return or print the agent's name, the markup amount, the owner's cap, or anything else. Never show "Booked through …" or the markup in the preview.
  - If the `ref` is invalid, removed or belongs to another owner, show the owner's normal price (the same as the page does).
  - If the agent changes the markup later, old previews on Facebook stay cached until it is scraped again (the Sharing Debugger). The agent's share sheet should mention this in one line: "If you change your markup, refresh the preview in Facebook's Sharing Debugger." Add that line to the agent share sheet.
  - Report whether `searchParams` can be used in `generateMetadata` and the image route here.
- Keep promo short links working: `/c/{code}` redirects to the vehicle page, so Facebook reads the vehicle page's preview. Verify this and report.

## 3. For owners preview
Board: *for owners*.
- Light blue background, headline **"Get more bookings for your vehicles"**, three green checks (**Free to list. No monthly fee.**, **5% only on confirmed bookings**, **You keep your own payment QR**), a blue pill with the real URL, and a mini card: "New booking, Toyota Vios, down payment ₱1,080, Confirm booking" with a "Confirmed by you" tag.
- Add `app/for-owners/opengraph-image.tsx` and set that page's `og:title` ("Get more bookings for your vehicles in Bohol") and description ("List your cars and motorcycles on Kuyog Bohol. Customers pay a down payment to your own QR. You confirm. 5% only on confirmed bookings."). Use the same image for `/apply`. Make sure the text matches the current fee and plan rules (read the fee from the existing settings if the page already shows it; do not hard-code a value that can change, and ask Jabez before using "No monthly fee" if plans are planned).
- Use the real page path in the pill (`kuyogbohol.app/for-owners`, or `/apply` for the apply page).

## 4. Metadata checklist (every public page)
- `og:title`, `og:description`, `og:image` (absolute URL via `metadataBase`), `og:image:width` 1200, `og:image:height` 630, `og:image:alt`, `og:url` (canonical), `og:type`, `og:site_name` "Kuyog Bohol", `og:locale` `en_PH`, and `twitter:card` `summary_large_image`.
- Pages that should not be shared or are private (`/account`, `/owner`, `/admin`, `/staff`, `/agent`, pickup passes) keep `noindex` and get no preview image.
- Cache: `ImageResponse` images should be cacheable (`Cache-Control: public, max-age=3600` or the Next default), and the vehicle image must not use `no-store` fetches for the photo if it slows the response; report the render time (Facebook times out slow image requests, aim for under 2 seconds).

## 5. Admin sharing (promotions)
- On the admin promotions page, the **Copy link** and **Share** buttons keep working. Add a small note under the link: "If the preview on Facebook looks old, refresh it with Facebook's Sharing Debugger." with a link to `https://developers.facebook.com/tools/debug/`.
- Do not add any Facebook SDK or tracking.

## 6. Tests
1. View each preview image URL at 1200 x 630; text is readable at thumbnail size (about 500px wide) and nothing is cut off.
2. Home, `/cars/{id}`, `/for-owners` and `/apply` each output the correct `og:*` and `twitter:*` tags (check the HTML source).
3. A vehicle with no photo and a non-public vehicle use their fallbacks without errors.
4. A vehicle link with a valid `?ref=` shows the agent's price (owner ₱1,500 plus ₱300 markup = ₱1,800) in both `og:image` and `og:description`, and the same price as the page. An invalid, removed or other-owner `ref` shows the owner's normal price. The preview never contains the agent's name or the markup amount.
5. A `/c/{code}` short link previews as the vehicle page.
6. Private pages have `noindex` and no `og:image`.
7. Image generation takes under 2 seconds on a warm request; report the numbers.
8. After deploying, test each link in **Facebook Sharing Debugger** ("Scrape again") and in Messenger. List anything Facebook warns about.
9. `npm run lint`, `npx tsc --noEmit`, `npm run build`.

## Out of scope
Changing page designs, adding a Facebook pixel or SDK, scheduling posts, per-owner custom preview images, video previews.

## Codex prompt
*"Read `kuyog-bohol-link-previews.md`. First report which Open Graph and Twitter tags each public page outputs today, how the home and vehicle `opengraph-image` files work, and how `/c/{code}` short links end up at the vehicle page. Then replace the home preview, restyle the vehicle preview, add the for-owners (and apply) preview, fix the metadata on all public pages, make agent `?ref=` links show the agent's own price in the preview (never the agent's name or markup), and add the Sharing Debugger note on the admin promotions page. Change no page content or logic. Run lint, typecheck and build, check the preview images and HTML tags, and list anything you could not verify, including Facebook Sharing Debugger results."*

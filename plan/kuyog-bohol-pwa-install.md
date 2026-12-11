# Kuyog Bohol: make the app installable (PWA) with safe offline handling

Goal: people can install Kuyog Bohol from the browser to their phone home screen, it opens full screen like an app, and when there is no internet it shows a friendly offline page instead of a browser error. No app store, no rewrite.

## 0. Report first

What already exists (confirm each, I read the repo clone at commit 0a4797e, it may be outdated):
- `app/manifest.ts`: name, short_name, `start_url: "/"`, `display: "standalone"`, `theme_color: "#0B63CE"`, icons 192 and 512 (purpose not set).
- `public/sw.js`: only handles `push` and `notificationclick` (no caching, no fetch handler). Served with `Cache-Control: no-cache, no-store, must-revalidate` in `next.config`.
- `lib/notifications/push-browser.ts`: registers `/sw.js` only when the user opts in to push, so most visitors never get a service worker.
- `app/layout.tsx`: `appleWebApp` set, `apple` icon points to `/icon-192.png`, `viewport = { viewportFit: "cover" }`. Check also that `robots: { index: false, follow: false }` in the root metadata is overridden by public pages that should be indexed (not part of this task, just report it).
- `components/.../OfflineBanner` and `ConnectionProvider`: an offline banner already exists. Reuse it, do not duplicate.
- `public/icon-192.png` and `public/icon-512.png`: a circle logo with transparent corners.

Report what is missing or different before changing anything.

## 1. What to add

### 1.1 Icons (files are provided with this spec)
Add to `public/`:
- `icon-maskable-192.png` and `icon-maskable-512.png`: full-bleed brand blue (`#0A3D91`) with the logo inside the safe zone. Android needs these so the icon is not shrunk inside a white circle.
- `apple-touch-icon.png` (180x180): iOS ignores transparency and needs a square, filled icon.

Keep the current `icon-192.png` and `icon-512.png` (purpose "any").

### 1.2 Manifest (`app/manifest.ts`)
```ts
{
  id: "/",
  name: "Kuyog Bohol",
  short_name: "Kuyog Bohol",
  description: "Rent cars and motorcycles in Bohol, or manage your rental business.",
  lang: "en-PH",
  start_url: "/?source=pwa",
  scope: "/",
  display: "standalone",
  orientation: "portrait",   // see note below
  background_color: "#F3F9FF",
  theme_color: "#0A47B1",
  categories: ["travel", "business"],
  icons: [
    { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
    { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    { src: "/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
    { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
  ],
  shortcuts: [
    { name: "Browse cars", url: "/cars?source=pwa" },
    { name: "My bookings", url: "/account/bookings?source=pwa" },
    { name: "Owner dashboard", url: "/owner?source=pwa" },
  ],
}
```
Notes:
- Do not lock `orientation` to portrait if the tablet fix spec (`kuyog-bohol-tablet-landscape-fix.md`) is in use: remove the `orientation` line so tablets can rotate.
- Check that every shortcut path exists and redirects to login when needed (do not link to a route that 404s). Drop a shortcut if its route differs.
- Keep `theme_color` equal to the `<meta name="theme-color">` (add it through `viewport.themeColor` in `app/layout.tsx`).
- Optional later: `screenshots` for the richer Android install dialog.

### 1.3 Layout metadata (`app/layout.tsx`)
- `icons.apple`: `/apple-touch-icon.png`.
- `viewport.themeColor`: `#0A47B1`.
- Keep `appleWebApp` as is.

### 1.4 Service worker (`public/sw.js`): safe offline only
Keep the existing `push` and `notificationclick` handlers exactly as they are. Add:
- `install`: pre-cache only `/offline` (the offline page) and its static assets (icons, fonts if self-hosted). Then `self.skipWaiting()`.
- `activate`: delete old caches whose name starts with `kb-` but is not the current `CACHE_VERSION`, then `clients.claim()`.
- `fetch`: handle only **navigation requests** (`request.mode === "navigate"`): try the network; if it fails (offline), respond with the cached `/offline` page. Do nothing else for other requests (let the browser handle them normally).

Strict rules (money and privacy):
- Never cache HTML pages, API responses, Supabase calls, booking, payment, account, owner or admin data. No runtime caching of authenticated content at all.
- Do not intercept non-GET requests, and do not intercept cross-origin requests.
- No background sync, no stale-while-revalidate.
- Bump `CACHE_VERSION` whenever the offline page changes.

### 1.5 Offline page (`app/offline/page.tsx`)
- Static page (no data fetching, no auth), `export const dynamic = "force-static"`, `robots: noindex`.
- Content: Kuyog Bohol logo, title "You are offline", text "Check your internet connection and try again. Your bookings and payments are safe.", button "Try again" (`location.reload()`), and a short hint "Pages you open need an internet connection."
- Style: brand tokens (`#0A47B1` primary, `#F3F9FF` background, `#0F2342` text, `#5B6F89` muted), 44px+ buttons, text at least 13px.
- Make sure the middleware or auth proxy does not redirect `/offline` to login (add it to public routes) and that it is excluded from `robots`/sitemap.

### 1.6 Register the service worker for everyone
- Add a small client component `components/pwa/sw-register.tsx` rendered once in the root layout: on `load`, if `"serviceWorker" in navigator`, call `navigator.serviceWorker.register("/sw.js", { scope: "/" })`. Ignore errors silently.
- `push-browser.ts` already calls `register("/sw.js")`; make sure both use the same registration (call `getRegistration("/")` first, no double registration).
- Only register in production (`process.env.NODE_ENV === "production"`) to avoid dev caching confusion.

### 1.7 Install prompt (small, polite)
Component `components/pwa/install-prompt.tsx`, shown inside the app layout:
- **Android / Chrome / Edge:** listen for `beforeinstallprompt`, save the event, show a dismissible banner "Install Kuyog Bohol" with an "Install" button that calls `prompt()`.
- **iPhone / iPad (Safari):** there is no install event. Show instructions: "Tap Share, then Add to Home Screen". Detect iOS Safari that is not yet standalone (`navigator.standalone !== true` and `display-mode: standalone` false).
- Do not show when already installed (`display-mode: standalone`), or on checkout, payment, login and signup screens.
- Show only after the visitor has viewed at least 2 pages in the session, and not again for 30 days after they dismiss it (store a timestamp in `localStorage` inside try/catch).
- Place the banner so it does not cover the booking bottom bar or the owner bottom navigation (use the safe area padding).
- Copy in English; use the same language switch as the rest of the app if one exists.
- Owners get an extra line: "Install the app to get booking alerts" (iPhone push notifications only work after the app is added to the home screen, so link this to the existing `PushOptInPrompt`: after install, offer notifications).
- Track `appinstalled` event if the app has analytics (optional).

### 1.8 Standalone-mode polish
- When `display-mode: standalone`, the browser address bar is gone, so check that: the header back navigation works on every page (no dead ends), external links (Facebook, Messenger, GCash and bank apps) open correctly, the pull-to-refresh component still works, safe-area padding at the top and bottom is respected (notch and home indicator).
- Payment QR/receipt downloads and image uploads (camera, gallery) must still work in standalone mode on Android and iOS. Test them.

## 2. Out of scope
- Caching pages for offline use, offline bookings or payments, background sync.
- App store listings (Google Play or App Store).
- Redesigning the header or the owner navigation.

## 3. Tests and checks

Automated:
- Unit test that `manifest()` returns valid fields, has both "any" and "maskable" icons and that every icon and shortcut path exists.
- Test that the service worker file only responds to `navigate` requests (a simple script that loads `sw.js` in a fake `self` and checks no caching of non-navigation requests, and no `cache.put` for anything but the offline page).
- Playwright: load `/`, then simulate offline (`context.setOffline(true)`), navigate to `/cars`, and expect the offline page; go back online and "Try again" works.

Manual (real phones):
- Android Chrome: install prompt appears after 2 pages, install works, icon is not shrunk inside a white circle, opens full screen, push notification still arrives.
- iPhone Safari: the Add to Home Screen instructions show, the installed app opens full screen with the right icon, no white bars at the top or bottom.
- Chrome DevTools, Application tab: Manifest shows no errors, "Installability" has no warnings, Service Workers shows one active worker.
- Log in, book, pay (test mode) while installed: no stale data, no cached private pages after logout.

## 4. Acceptance checklist

- [ ] Installable on Android (prompt) and iPhone (instructions), with correct icons (maskable and apple touch).
- [ ] Opens full screen, theme colour matches the brand blue.
- [ ] Offline navigation shows the offline page; online behaviour unchanged.
- [ ] No private or authenticated content is ever cached by the service worker.
- [ ] Existing push notifications still work (same `push` and `notificationclick` code).
- [ ] The service worker is registered once for all visitors in production.
- [ ] Install banner appears at most once per 30 days after dismissal and never during checkout, payment or login.
- [ ] Nothing else in the app changed visually.

## 5. Prompt for Codex

> Read this whole file. First do section 0 and report what already exists and anything that differs. Then implement sections 1.1 to 1.8: add the provided icon files to `public/`, update the manifest and layout metadata, extend `public/sw.js` with the offline-only navigation fallback (keep the push handlers untouched and never cache private data), add the `/offline` page, register the service worker for everyone in production, and add the install prompt. Add the tests in section 3 and finish with the checklist in section 4.

import { readFileSync } from "node:fs";
import { join } from "node:path";

// Keep the fallback usable without any additional requests or Next.js hydration.
export function GET() {
  const logo = readFileSync(join(process.cwd(), "public/icon-192.png")).toString("base64");
  return new Response(`<!doctype html>
<html lang="en-PH">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="theme-color" content="#0A47B1">
    <meta name="robots" content="noindex, nofollow">
    <title>You are offline | Kuyog Bohol</title>
    <style>
      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        min-height: 100svh;
        display: grid;
        place-items: center;
        padding: max(24px, env(safe-area-inset-top)) max(24px, env(safe-area-inset-right))
          max(24px, env(safe-area-inset-bottom)) max(24px, env(safe-area-inset-left));
        background: #F3F9FF;
        color: #0F2342;
        font: 16px/1.5 system-ui, sans-serif;
        text-align: center;
      }
      main { max-width: 26rem; }
      img { display: block; margin: 0 auto 1.5rem; }
      h1 { margin: 0; font-size: 2rem; line-height: 1.15; }
      button {
        min-height: 44px;
        padding: 0.65rem 1.3rem;
        border: 0;
        border-radius: 0.65rem;
        background: #0A47B1;
        color: white;
        font: inherit;
        font-weight: 600;
        cursor: pointer;
      }
      small { display: block; margin-top: 1rem; color: #5B6F89; font-size: 0.875rem; }
    </style>
  </head>
  <body>
    <main>
      <img src="data:image/png;base64,${logo}" alt="Kuyog Bohol" width="80" height="80">
      <h1>You are offline</h1>
      <p>Check your internet connection and try again. Your bookings and payments are safe.</p>
      <button type="button" id="retry">Try again</button>
      <small>Pages you open need an internet connection.</small>
    </main>
    <script>document.getElementById("retry").addEventListener("click", () => location.reload());</script>
  </body>
</html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}

// Run against a production build. PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE
// can point to a local playwright-core entry point and Chromium binary.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
  : "playwright-core");
const origin = process.env.PWA_TEST_ORIGIN || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });

try {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(origin);
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  assert.deepEqual(await page.evaluate(async () =>
    (await navigator.serviceWorker.getRegistrations()).map(({ active }) => new URL(active.scriptURL).pathname)
  ), ["/sw.js"]);
  const devtools = await context.newCDPSession(page);
  await devtools.send("Page.enable");
  const { installabilityErrors } = await devtools.send("Page.getInstallabilityErrors");
  assert.deepEqual(installabilityErrors.filter(({ errorId }) => errorId !== "in-incognito"), []);

  await context.setOffline(true);
  await page.goto(`${origin}/cars`);
  await page.getByRole("heading", { name: "You are offline" }).waitFor();
  assert.equal(new URL(page.url()).pathname, "/cars");
  assert.equal(await page.getByRole("img", { name: "Kuyog Bohol" }).evaluate((image) => image.naturalWidth), 192);
  assert.deepEqual(await page.evaluate(async () => {
    const names = (await caches.keys()).filter((name) => name.startsWith("kb-"));
    const keys = await Promise.all(names.map(async (name) => (await (await caches.open(name)).keys()).map(({ url }) => new URL(url).pathname)));
    return keys;
  }), [["/offline"]]);

  await context.setOffline(false);
  const recovered = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/cars" && response.request().isNavigationRequest());
  await page.getByRole("button", { name: "Try again" }).click();
  assert.equal((await recovered).ok(), true);
  await page.waitForLoadState();
  assert.equal(await page.getByRole("heading", { name: "You are offline" }).count(), 0);
  await context.close();

  const safari = await browser.newContext({
    isMobile: true,
    viewport: { width: 390, height: 844 },
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
  });
  const phone = await safari.newPage();
  const banner = phone.getByRole("complementary", { name: "Install Kuyog Bohol" });
  const waitForVisit = (count) => phone.waitForFunction(
    (expected) => Number(sessionStorage.getItem("kuyog-install-visits")) >= expected, count,
  );
  await phone.goto(origin);
  await waitForVisit(1);
  assert.equal(await banner.count(), 0);
  await phone.goto(`${origin}/login`);
  await waitForVisit(2);
  assert.equal(await banner.count(), 0);
  await phone.goto(`${origin}/cars`);
  await banner.getByText("Tap Share, then Add to Home Screen").waitFor();
  await banner.getByRole("button", { name: "Dismiss install prompt" }).click();
  await phone.goto(origin);
  await waitForVisit(4);
  assert.equal(await banner.count(), 0);
  await phone.evaluate(() => localStorage.setItem("kuyog-install-dismissed", String(Date.now() - 31 * 24 * 60 * 60 * 1000)));
  await phone.reload();
  await banner.waitFor();
  console.log("Chromium installability, offline navigation, retry, and Safari banner rules passed.");
} finally {
  await browser.close();
}

// With the dev server running, copy tests/fixtures/owner-dashboard.tsx to
// app/owner-dashboard-browser-fixture/page.tsx for this test, then remove the route.
// Run with node tests/owner-dashboard.browser.mjs and playwright-core available.
// PLAYWRIGHT_MODULE and BROWSER_EXECUTABLE can point to a local package and browser.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE
  ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href
  : "playwright-core");
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
const origin = process.env.DASHBOARD_TEST_ORIGIN || "http://localhost:3000";
const bookingLink = "https://example.com/c/fixture?src=share";

try {
  for (const width of [360, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 844 } });
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", { value: { async writeText(text) {
        document.documentElement.dataset.copiedText = text;
      } } });
    });
    await page.goto(`${origin}/owner-dashboard-browser-fixture`);
    const none = page.getByTestId("no-vehicles");
    const live = page.getByTestId("live");
    const hidden = page.getByTestId("hidden");
    const normal = page.getByTestId("normal");
    await none.getByRole("heading", { name: "Add your first vehicle" }).waitFor();
    assert.equal(await none.getByRole("link", { name: "Add a vehicle", exact: true }).getAttribute("href"), "/owner/cars?new=1");
    assert.match(await none.innerText(), /Before customers can book[\s\S]*In review[\s\S]*To do[\s\S]*earnings and charts/);
    assert.doesNotMatch(await none.innerText(), /all caught up|Your fleet|Recent bookings/);
    assert.match(await live.innerText(), /Your vehicle is live[\s\S]*Get your first booking[\s\S]*No bookings yet[\s\S]*Your fleet/);
    assert.equal(await live.getByRole("link", { name: "Share your link on Facebook" }).getAttribute("href"), "/owner/promote");
    assert.equal(await live.getByRole("link", { name: "Add more photos" }).getAttribute("href"), "/owner/cars?edit=fixture-car#vehicle-photos");
    assert.equal(await live.getByRole("link", { name: "Check your availability" }).getAttribute("href"), "/owner/calendar");
    assert.match(await hidden.innerText(), /Not visible to customers yet[\s\S]*Top up credits[\s\S]*Your vehicle[\s\S]*Hidden/);
    assert.equal(await hidden.getByRole("link", { name: "Top up credits", exact: true }).getAttribute("href"), "/owner/credits/top-up");
    assert.doesNotMatch(await hidden.innerText(), /all caught up|Your fleet|Recent bookings/);
    assert.match(await normal.innerText(), /all caught up[\s\S]*Your earnings[\s\S]*Recent bookings[\s\S]*Taylor[\s\S]*Your fleet/);
    assert.doesNotMatch(await normal.innerText(), /Get your first booking|No bookings yet/);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);

    for (const state of [none, live, hidden, normal]) {
      const undersized = await state.locator("a, button").evaluateAll(controls => controls
        .filter(control => control.getBoundingClientRect().height < 44 || control.getBoundingClientRect().width < 44)
        .map(control => control.textContent));
      assert.deepEqual(undersized, []);
    }
    // The normal dashboard retains its existing chart typography.
    for (const state of [none, live, hidden]) {
      const undersized = await state.locator("*").evaluateAll(elements => elements
        .filter(element => !element.classList.contains("sr-only") && element.getClientRects().length
          && [...element.childNodes].some(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim())
          && parseFloat(getComputedStyle(element).fontSize) < 13)
        .map(element => element.textContent));
      assert.deepEqual(undersized, []);
    }
    assert.ok((await none.getByRole("link", { name: "Add a vehicle", exact: true }).boundingBox()).height >= 54);
    assert.ok((await hidden.getByRole("link", { name: "Top up credits", exact: true }).boundingBox()).height >= 50);

    await live.getByRole("link", { name: "Scan pickup pass" }).focus();
    for (const label of ["Add vehicle", "Share link", "Copy link"]) {
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").innerText(), label);
      assert.equal(await page.locator(":focus").evaluate(el => getComputedStyle(el).outlineWidth), "2px");
    }
    await page.keyboard.press("Enter");
    await live.locator('[aria-live="polite"]').filter({ hasText: /^Copied$/ }).waitFor();
    assert.equal(await page.locator("html").getAttribute("data-copied-text"), bookingLink);
    assert.equal(await page.locator(":focus").innerText(), "Copy link");

    await page.setViewportSize({ width: 640, height: 844 });
    assert.equal(await page.getByRole("heading", { name: "Your vehicle is live" }).isVisible(), false);
    await page.close();
    console.log(`Owner dashboard checks passed at ${width}px`);
  }
} finally {
  await browser.close();
}

// Temporarily copy tests/fixtures/phone-ready.tsx to app/phone-ready-fixture/page.tsx on a local dev server.
// All profile writes are intercepted. Run with the same browser environment as owner-dashboard.browser.mjs.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const { chromium } = await import(
  process.env.PLAYWRIGHT_MODULE ? pathToFileURL(process.env.PLAYWRIGHT_MODULE).href : "playwright-core"
);
const browser = await chromium.launch({ executablePath: process.env.BROWSER_EXECUTABLE });
try {
  for (const [width, value, expected] of [
    [360, "0917 123 4567", "09171234567"],
    [390, "+639171234567", "+639171234567"],
    [1280, "09171234567", "09171234567"],
  ]) {
    const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: "block" });
    page.setDefaultTimeout(4000);
    const writes = [];
    await page.route("**/rest/v1/profiles*", (route) => {
      const req = route.request();
      if (req.method() === "PATCH") writes.push(req.postDataJSON());
      return route.fulfill({ json: { id: "00000000-0000-4000-8000-000000000001" } });
    });
    const url =
      (process.env.DASHBOARD_TEST_ORIGIN || "http://localhost:3000") +
      "/phone-ready-fixture?from=2027-03-01&to=2027-03-03";
    await page.goto(url, { timeout: 60000 });
    await page.addStyleTag({ content: "nextjs-portal {display:none !important}" }); // Hide the dev toolbar over the sheet.
    const add = page.getByRole("button", { name: "Add mobile number", exact: true });
    const field = page.getByRole("textbox", { name: "Mobile number" });
    const dialog = page.getByRole("dialog");
    const save = page.getByRole("button", { name: "Save number" });
    assert.ok((await add.boundingBox()).height >= 50);
    await add.click();
    await field.waitFor();
    await page.waitForFunction(() => document.activeElement?.tagName === "INPUT");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await dialog.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
    for (const control of [save, dialog.getByText("Not now")])
      assert.ok((await control.boundingBox()).height >= 44);
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    assert.ok(await add.evaluate((el) => el === document.activeElement));
    await add.click();
    await dialog.getByText("Not now").click();
    await add.click();
    await page.mouse.click(5, 5);
    await dialog.waitFor({ state: "hidden" });
    await page.getByLabel("Accepted policy").check();
    await page.getByText("Add mobile number to continue").click();
    for (const invalid of ["0917", "12345", "letters"]) {
      await field.fill(invalid);
      await save.click();
      await dialog.getByText("Enter a valid mobile number, like 0917 123 4567.").waitFor();
    }
    assert.equal(writes.length, 0);
    await field.fill(value);
    await save.click();
    await page.getByText("Mobile number saved").waitFor();
    await page.getByText("Reserve", { exact: true }).waitFor();
    assert.deepEqual(writes, [{ phone: expected }]);
    assert.equal(await add.count(), 0);
    assert.equal(page.url(), url);
    assert.ok(await page.getByLabel("Accepted policy").isChecked());
    const owner = page.getByTestId("owner");
    assert.equal(await owner.locator("output").innerText(), "0");
    assert.equal(await owner.getByRole("list").count(), 1);
    await owner.getByText("Toggle issue").click();
    await owner.getByText("1", { exact: true }).waitFor();
    await owner.getByRole("button", { name: "Got it" }).click();
    assert.equal(await owner.getByText(/ready to appear/).count(), 0);
    assert.equal(await page.getByTestId("returning").innerText(), "");
    assert.match(await page.getByTestId("listing").innerText(), /ready to appear/);
    console.log(width, "passed");
    await page.close();
  }
} finally {
  await browser.close();
}

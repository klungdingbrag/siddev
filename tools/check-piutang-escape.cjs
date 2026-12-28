// Run with playwright-core and Chrome. All network requests are intercepted.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

async function check(browser, width) {
  const page = await browser.newPage({ viewport: { width, height: 930 } });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === "https://local.test") {
      const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
      if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
      return route.fulfill({ path: file });
    }
    const action = url.searchParams.get("action");
    let data = { data: [] };
    if (action === "piutangPage") {
      data = { data: [{ kd_pelanggan: "001", nm_pelanggan: "Uji", total_piutang: 1000 }],
        total_piutang: 1000, total_transactions: 1, total_processed_transactions: 1, has_more: false };
    }
    if (action === "customerPiutangDetail") await new Promise(resolve => setTimeout(resolve, 350));
    if (action === "listInvoices" || action === "listNipponPrices") data = [];
    const json = action === "health" ? { status: "ok", service: "invoice-storage", storageReady: true, priceListReady: true }
      : { success: true, data };
    return route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
  });
  const go = hash => page.evaluate(hash => { location.hash = hash; }, hash);
  const escape = () => page.keyboard.press("Escape");
  const locked = () => page.evaluate(() => document.body.classList.contains("modal-open"));
  const trigger = page.locator(".detail-trigger:visible").first();
  await page.goto("https://local.test/#piutang");
  await trigger.click();
  await page.waitForSelector("#detail-footer-close");
  await page.locator("[data-close-detail]").evaluate(el => el.click());
  assert.equal(await locked(), true);
  // The current WhatsApp flow opens an external link. Simulate the optional overlay without sending anything.
  await page.locator("#action-modal").evaluate(el => {
    el.classList.remove("hidden");
    el.setAttribute("aria-hidden","false");
  });
  await escape();
  assert.equal(await page.locator("#action-modal").isVisible(), false);
  assert.equal(await locked(), true);
  await escape();
  assert.equal(await locked(), false);
  assert.ok(await trigger.evaluate(btn => btn === document.activeElement));
  for (const selector of ["#detail-close", "#detail-footer-close"]) {
    await trigger.click();
    await page.click(selector);
    assert.equal(await locked(), false);
  }
  await trigger.click();
  await go("#invoice");
  await page.click("#inv-open");
  assert.equal(await locked(), false);
  await page.waitForTimeout(450);
  await escape();
  await page.waitForSelector("#inv-drafts-dialog", { state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement.id), "inv-open");
  await go("#price-list-nippon");
  await page.click("#nippon-add");
  await escape();
  await page.waitForSelector("#nippon-editor-modal", { state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement.id), "nippon-add");
  await go("#kalkulator");
  await page.waitForFunction(() => !document.querySelector("#nippon-add"));
  await escape();
  await go("#piutang");
  await trigger.click();
  await escape();
  assert.equal(await locked(), false);
  assert.deepEqual(errors, []);
  console.log(width, "OK");
  await page.close();
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    for (const width of [390, 768, 1440]) await check(browser, width);
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });

// Chrome + playwright-core. Intercept every request and use synthetic data.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const widths = [390, 640, 641, 700, 759, 760, 761, 767, 768, 769, 800, 801, 820, 1024, 1100, 1440];

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  try {
    const page = await browser.newPage({ viewport: { width: 768, height: 960 } });
    page.setDefaultTimeout(5000);
    page.on("pageerror", e => errors.push(e.message));
    await page.route("**/*", route => {
      const url = new URL(route.request().url());
      if (url.origin === "https://local.test") {
        const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
        if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
        return route.fulfill({ path: file });
      }
      const action = url.searchParams.get("action");
      let data = [];
      if (action === "serverHealth") data = { status: "ok", server: "online" };
      if (action === "listNipponPrices") data = Array.from({length: 30}, (_, i) => ({
        priceId: String(i+1), productName: "Cat interior untuk pengujian tampilan nama panjang " + i,
        baseCost: 12345678, size: "20 liter"
      }));
      const json = action === "health" ? { status: "ok", service: "invoice-storage",
        storageReady: true, priceListReady: true, bonusTukangReady: true } : { success: true, data };
      return route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    for (const hash of ["tabungan-pelanggan", "price-list-nippon", "bonus-tukang"]) {
      await page.goto("https://local.test/#" + hash);
      const field = page.locator("main .toolbar .search-box input");
      await page.waitForFunction(h => location.hash === "#" + h &&
        document.querySelector("main button[id$='-refresh']:enabled") &&
        document.querySelector(({ "tabungan-pelanggan": ".savings-toolbar", "price-list-nippon": ".nippon-toolbar", "bonus-tukang": ".bonus-toolbar" })[h]), hash);
      await field.fill("interior");
      const results = [];
      for (const width of widths) {
        await page.setViewportSize({width, height:960});
        const row = await field.evaluate(async input => {
          await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          const rect = input.closest(".search-box").getBoundingClientRect();
          const heading = document.querySelector(".bonus-heading");
          const gap = heading && getComputedStyle(heading).flexDirection === "column"
            ? heading.lastElementChild.getBoundingClientRect().top -
              heading.firstElementChild.lastElementChild.getBoundingClientRect().bottom : null;
          const period = document.querySelector(".bonus-period-head");
          const periodGap = period && getComputedStyle(period).flexDirection === "column"
            ? period.lastElementChild.getBoundingClientRect().top -
              period.firstElementChild.lastElementChild.getBoundingClientRect().bottom : null;
          const button = document.querySelector("main button[id$='-refresh']").getBoundingClientRect();
          return {height:rect.height, gap, periodGap, fits:rect.left >= 0 && rect.right <= innerWidth + 1 &&
            document.documentElement.scrollWidth <= innerWidth + 1 && button.right <= innerWidth + 1 &&
            button.width > 0 && input.value === "interior"};
        });
        results.push([width,row.height,Math.round(row.gap),Math.round(row.periodGap),row.fits]);
        if (row.height !== 45 || !row.fits || [row.gap,row.periodGap].some(gap => gap !== null && (gap < 0 || gap > 40)))
          errors.push({hash,width,...row});
      }
      console.log(hash, JSON.stringify(results));
      await field.fill("");
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });

// Chrome + playwright-core. Intercept every request and use synthetic data.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");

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
        baseCost: 123456789012, size: "Kemasan ekonomis 20 liter"
      }));
      if(action==="pelanggan") data=[{kode:"1234567",nama:"Nama pelanggan panjang untuk pengujian",alamat:"Jalan Raya 123",saldo_tabungan:123456789012}];
      const json = action === "health" ? { status: "ok", service: "invoice-storage",
        storageReady: true, priceListReady: true, bonusTukangReady: true } : { success: true, data };
      return route.fulfill({ json, headers: { "Access-Control-Allow-Origin": "*" } });
    });
    for(const hash of ["price-list-nippon","tabungan-pelanggan"]){
      await page.goto("https://local.test/#"+hash);
      const nip=hash==="price-list-nippon";
      const table=nip?".nippon-table":".savings-table";
      await page.waitForSelector(table+" tbody tr",{state:"attached"});
      for(const width of [360,390,600,601,760,761,820,1024,1100,1101,1200,1280,1440]){
        await page.setViewportSize({width,height:960});
        const result=await page.evaluate(async t=>{
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const q=s=>document.querySelector(s);
          const a=q(t),row=a.tBodies[0].rows[0],buttons=row.querySelectorAll("button");
          const card=q(t===".nippon-table"?".nippon-product-card":".savings-data-card");
          return [document.body.scrollWidth-innerWidth,a.offsetWidth,card.offsetWidth,
            [...row.cells].map(c=>c.scrollWidth-c.clientWidth),[...buttons].map(b=>b.offsetTop),
            getComputedStyle(a.rows[0].cells[t===".nippon-table"?2:3]).textAlign,
            card.scrollWidth-card.clientWidth,card.querySelector("strong").offsetWidth,getComputedStyle(row.cells[t===".nippon-table"?2:3]).textAlign];
        },table);
        const [overflow,grid,card,cells,actions,heading,spill,title,amount]=result;
        assert.equal(overflow,0);
        assert.ok(Boolean(grid)!==Boolean(card));
        if(grid){
          assert.ok(cells.every(n=>n<=1));
          assert.equal(heading,"right");
          assert.equal(amount,"right");
          assert.equal(new Set(actions).size,1);
        }else{
          assert.equal(spill,0);
          if(nip && width<=600) assert.ok(title>card*0.7);
        }
        console.log(width,table,grid||card,title);
      }
      await page.locator("main .toolbar input").first().fill("xyz404");
      await page.waitForSelector("main .table-state.empty");
    }
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

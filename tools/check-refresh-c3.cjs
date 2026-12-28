// Chrome + playwright-core. Intercept every request and use synthetic data.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const widths = [390, 768, 1440];

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  try {
    await Promise.all(widths.map(async width => {
      const page = await browser.newPage({ viewport: { width, height: 960 } });
      page.setDefaultTimeout(5000);
      page.on("pageerror", e => errors.push(e.message));
      let fail = false;
      await page.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.origin === "https://local.test") {
          const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
          if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
          return route.fulfill({ path: file });
        }
        const params = JSON.parse(route.request().postData() || "{}");
        const action = params.action || url.searchParams.get("action");
        const failing = fail;
        await new Promise(resolve => setTimeout(resolve, 260));
        let data = { data: [], summary: {total_omzet:0,total_transaksi:0,total_laba:0}, total_piutang:0, has_more:false };
        if (["listNipponPrices", "listBonusPeriods"].includes(action)) data = [];
        if (action === "serverHealth") data = {status:"ok",server:"online"};
        if (action === "login") data = {sessionToken:"mock",expiresAt:new Date(Date.now()+600000).toISOString(),username:"test"};
        if (params.weekStart) {
          const weekStart = params.weekStart;
          const dates = Array.from({length:7}, (_,i)=>new Date(Date.parse(weekStart)+i*86400000).toISOString().slice(0,10));
          const weekEnd = dates[6];
          data = action === "getAttendanceWeek"
            ? {weekStart,weekEnd,days:dates.map(date=>({date,weekStart,periodStatus:"DRAFT",editable:true,rows:[]}))}
            : {period:{weekStart,weekEnd,status:"DRAFT"},policyReady:true,missingAttendanceCount:0,totalNetPay:0,
                rows:[],rates:{hourStep:.25,latePerHour:10000,overtimePerHour:20000}};
        }
        const json = action === "health" ? {status:"ok", service:"invoice-storage", storageReady:true, priceListReady:true, bonusTukangReady:true}
          : failing ? {success:false,message:"Simulated failure"} : {success:true,data};
        return route.fulfill({json, headers:{"Access-Control-Allow-Origin":"*"}});
      });
      for (const hash of ["dashboard","pelanggan","tabungan-pelanggan","piutang","hutang-supplier","price-list-nippon","bonus-tukang","payroll"]) {
        const payroll = hash === "payroll";
        const selector = payroll ? "[data-refresh-current]" : "main button[id$='-refresh']";
        await page.goto("https://local.test/#"+hash);
        if (payroll) {
          await page.fill("#payroll-password","mock");
          await page.click("#payroll-login-form button");
          await page.waitForSelector("#attendance-search");
        }
        const button = page.locator(selector);
        const ready = async () => {
          await page.waitForSelector(selector+'[aria-busy="false"]:enabled');
          assert.equal((await button.innerText()).trim(),"Refresh",hash);
          assert.equal(await button.locator("svg").count(),1,hash);
        };
        await page.waitForTimeout(800);
        await ready();
        const { width:w, height:h } = await button.boundingBox();
        assert.deepEqual([Math.round(w),Math.round(h)],payroll ? [114,30] : [136,44],hash);
        for (const reduced of [false,true]) {
          fail = reduced;
          await page.emulateMedia({reducedMotion:reduced?"reduce":"no-preference"});
          await button.click();
          const busy = await button.evaluate(el=>[el.disabled,el.getAttribute("aria-busy"),el.innerText.trim(),
            el.getAnimations({subtree:true}).filter(a=>a.animationName).map(a=>a.animationName)]);
          assert.deepEqual(busy.slice(0,3),[true,"true","Memuat…"],hash);
          assert.deepEqual(busy[3],reduced?[]:["refreshDots"],hash+" "+width);
          const dots = () => button.evaluate(el=>{
            const style = getComputedStyle(el,"::before");
            return [style.backgroundImage.split("radial-gradient").length-1,style.backgroundPosition];
          });
          const first = await dots();
          assert.equal(first[0],3,hash);
          await page.waitForTimeout(85);
          assert.equal((await dots())[1] === first[1],reduced,hash);
          const box = await button.boundingBox();
          assert.ok(Math.abs(box.width-w)<0.1 && Math.abs(box.height-h)<0.1,hash);
          await ready();
        }
        fail = false;
        await page.emulateMedia({reducedMotion:"no-preference"});
        console.log(width,hash,w,h);
      }
      await page.close();
    }));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

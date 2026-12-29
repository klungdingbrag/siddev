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
      let fail = false, populated = false;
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
        if (["listInvoices", "listNipponPrices", "listBonusPeriods","pelanggan"].includes(action)) data = [];
        if (action === "getBonusDashboard") data = {period:null,workers:[]};
        if (action === "listInvoices" && populated) data=[{invoiceNumber:"TEST",invoiceId:"mock",recipientName:"Uji",totalPayable:100000}];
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
      const focus=()=>page.evaluate(()=>document.activeElement.id||document.activeElement.tagName);
      for(const hash of ["dashboard","pelanggan","tabungan-pelanggan","piutang","hutang-supplier","price-list-nippon","bonus-tukang","payroll","invoice","barang","kalkulator"]){
        await page.goto("https://local.test/#"+hash);
        if(hash==="payroll"){
          await page.fill("#payroll-password","mock");
          await page.click("#payroll-login-form button");
          await page.waitForSelector("#attendance-search");
        }
        await page.waitForTimeout(920);
        const main=page.locator("#page-content");
        assert.ok((await main.innerText()).trim().length>10,hash);
        const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
        assert.equal(overflow,0,hash);
        console.log(width,hash,overflow,(await main.innerText()).trim().slice(0,35).replaceAll("\n"," "));
        const btn=main.locator("button[id$='-refresh'],[data-refresh-current]").first();
        if(!["barang","kalkulator","invoice"].includes(hash)){
          for(const failure of [true,false]){
            fail=failure;
            await btn.click();
            await page.waitForFunction(()=>document.querySelector("main button[aria-busy=true]"));
            await page.waitForFunction(()=>!document.querySelector("main button[aria-busy=true]"));
            assert.ok(await btn.isEnabled());
          }
        }
        if(hash==="invoice"||hash==="price-list-nippon"){
          const inv=hash==="invoice",id=inv?"inv-open":"nippon-add",modal=inv?"#inv-drafts-dialog":"#nippon-editor-modal";
          await page.focus("#"+id);
          await page.keyboard.press("Enter");
          await page.waitForSelector(modal);
          if(inv){
            assert.equal(await focus(),"inv-drafts-search");
            await page.keyboard.press("Tab");
            assert.equal(await focus(),"inv-drafts-close");
            await page.waitForSelector(".invoice-drafts-empty:not(:has(button))");
            await page.waitForFunction(()=>!document.querySelector("#inv-drafts-list").textContent.includes("Memuat"));
            assert.equal(await focus(),"inv-drafts-close");
            await page.keyboard.press("Shift+Tab");
          }else await page.waitForTimeout(400);
          const first=await focus();
          await page.keyboard.press("Tab");
          const next=await focus();
          assert.equal(first,inv?"inv-drafts-search":"nippon-editor-close");
          assert.equal(next,inv?"inv-drafts-close":"nippon-product-name");
          await page.keyboard.press("Shift+Tab");
          if(!inv){
            await page.focus("#nippon-save");
            await page.keyboard.press("Tab");
            console.log("Nippon after last",width,await focus(),await page.evaluate(()=>document.activeElement.closest("#nippon-editor-modal")!==null));
          }
          await page.keyboard.press("Escape");
          await page.waitForSelector(modal,{state:"hidden"});
          console.log(width,id,first,next,await focus());
          assert.equal(await focus(),id);
          if(inv){
            fail=true;
            await page.keyboard.press("Enter");
            await page.waitForSelector(".invoice-drafts-error");
            await page.keyboard.press("Tab");
            assert.equal(await focus(),"inv-drafts-close");
            await page.keyboard.press("Enter");
            await page.waitForSelector(modal,{state:"hidden"});
            assert.equal(await focus(),id);
            fail=false;
            populated=true;
            await page.keyboard.press("Enter");
            await page.waitForSelector(".invoice-draft-card");
            await page.keyboard.press("Tab");
            assert.ok(await page.locator(".invoice-draft-card:focus").count());
            await page.keyboard.press("Tab");
            assert.equal(await focus(),"inv-drafts-close");
            await page.keyboard.press("Shift+Tab");
            assert.ok(await page.locator(".invoice-draft-card:focus").count());
            await page.keyboard.press("Escape");
            await page.waitForSelector(modal,{state:"hidden"});
            assert.equal(await focus(),id);
          }
        }
        if(hash==="kalkulator"){
          await page.fill("#calculator-amount","111000");
          assert.equal(await page.inputValue("#calculator-amount"),"111.000");
        }
        if(hash==="invoice"&&width===1440){
          await page.fill("#inv-to","Penerima Uji");
          await page.fill("[data-key=name]","Barang uji");
          await page.fill("[data-key=price]","111000");
          await page.emulateMedia({media:"print"});
          const pdf=(await page.pdf({preferCSSPageSize:true})).toString("latin1");
          const boxes=pdf.match(/\/MediaBox\s*\[[^\]]+\]/g);
          console.log("Invoice",boxes);
          assert.equal(boxes.length,1);
          assert.match(boxes[0],/0 0 59[45].* 84[12]/);
          await page.setViewportSize({width:704,height:1030});
          if(process.env.C6_PRINT) await page.screenshot({path:process.env.C6_PRINT,fullPage:true});
          await page.emulateMedia({media:"screen"});
        }
      }
      await page.close();
    }));
    assert.deepEqual(errors,[]);
  }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});

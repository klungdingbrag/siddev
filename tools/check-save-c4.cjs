// Chrome + playwright-core. Intercept every request and use synthetic data.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const widths = [390, 1440];

async function run() {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  try {
    await Promise.all(widths.map(async width => {
      const page = await browser.newPage({ viewport: { width, height: 960 } });
      page.setDefaultTimeout(5000);
      page.on("pageerror", e => errors.push(e.message));
      let mode, writes;
      await page.route("**/*", async route => {
        const url = new URL(route.request().url());
        if (url.origin === "https://local.test") {
          const file = path.resolve(root, "." + (url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname)));
          if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) return route.abort();
          return route.fulfill({ path: file });
        }
        const params = JSON.parse(route.request().postData() || "{}");
        const action = params.action || url.searchParams.get("action");
        const write = action?.startsWith("save");
        if (write) {
          writes++;
          await new Promise(resolve=>setTimeout(resolve,200));
          if(mode==="uncertain")return route.abort();
        }
        const data = action==="saveInvoice" ? {invoiceNumber:"TEST",invoiceId:"mock"}
          : action==="saveNipponPrice" ? {priceId:"test"}
          : action==="saveBonusWorker" ? {workerId:"test"}
          : action==="getBonusDashboard" ? {period:null,workers:[]}
          : action==="serverHealth" ? {status:"ok",server:"online"} : [];
        if(mode==="stale" && ["listBonusPeriods","listNipponPrices"].includes(action))return route.abort();
        const json = action==="health" ? {status:"ok",service:"invoice-storage",storageReady:true,priceListReady:true,bonusTukangReady:true}
          : write && mode==="reject" ? {success:false,message:"Ditolak simulasi"}
          : {success:true,data};
        return route.fulfill({json,headers:{"Access-Control-Allow-Origin":"*"}});
      });
      for(const [hash,add,fields,save,error,success] of [
        ["invoice",null,{"#inv-to":"Test","[data-key=name]":"Test","[data-key=price]":"1000"},"#inv-save","#inv-save-feedback","#inv-save-feedback"],
        ["price-list-nippon","#nippon-add",{"#nippon-product-name":"Test","#nippon-product-cost":"1000","#nippon-product-size":"1 L"},"#nippon-save","#nippon-editor-error","#nippon-updated"],
        ["bonus-tukang","#bonus-add-worker",{"[name=name]":"Test"},".bonus-form [type=submit]",".bonus-form-error","#bonus-feedback"]
      ]){
        mode="initial";
        await page.goto("https://local.test/#"+hash);
        if(add)await page.click(add);
        for(const [selector,value] of Object.entries(fields))await page.fill(selector,value);
        for(mode of ["reject","uncertain","success",...(add?["stale"]:[])]){
          if(mode==="stale"){
            await page.click(add);
            for(const [selector,value] of Object.entries(fields))await page.fill(selector,value);
          }
          writes=0;
          await page.click(save);
          await page.waitForSelector(save+'[aria-busy=true]:disabled');
          const expected=mode==="stale"?/tersimpan.*belum sinkron/:mode==="success"?/tersimpan|berhasil disimpan/:mode==="reject"?/Ditolak simulasi/:/belum pasti|belum dapat dipastikan/;
          await page.locator(mode==="success"||mode==="stale"?success:error).filter({hasText:expected}).waitFor();
          assert.equal(writes,1);
          console.log(width,hash,mode);
        }
      }
      await page.close();
    }));
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});

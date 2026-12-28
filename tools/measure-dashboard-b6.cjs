// Opt-in, read-only. Run with playwright-core and Chrome. No customer rows in output.
const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
async function main(){
  const browser=await chromium.launch({channel:"chrome",headless:true});
  try {
    const page=await browser.newPage();
    await page.addInitScript(()=>{
      const nativeFetch=window.fetch.bind(window);
      window.metrics=[];
      window.fetch=async (url,options={})=>{
        const action=new URL(url,location.href).searchParams.get("action");
        if(!["piutang","piutangPage","dashboardSalesDaily","dashboardProfitMonthly","dashboardProfitDaily"].includes(action))
          return nativeFetch(url,options);
        const start=performance.now(), item={action,start:Math.round(start),ms:null,bytes:0,ok:false};
        window.metrics.push(item);
        try {
          const response=await nativeFetch(url,options);
          const read=response.text.bind(response);
          response.text=async()=>{
            try {
              const body=await read();
              item.ms=Math.round(performance.now()-start);
              item.bytes=new TextEncoder().encode(body).length;
              item.ok=response.ok && JSON.parse(body)?.success===true;
              return body;
            } finally { item.ms??=Math.round(performance.now()-start); }
          };
          return response;
        } catch(error){item.ms=Math.round(performance.now()-start);throw error;}
      };
    });
    const root="https://admin.tbnusantara.com/";
    for(const scenario of ["cold","fresh","expired"]){
      if(scenario==="expired") await page.evaluate(()=>{
        // Age memory and session caches together, only in this disposable page.
        const now=Date.now;
        Date.now=()=>now()+360000;
      });
      for(const name of ["dashboard","piutang"]){
        if(page.url()==="about:blank") await page.goto(root+"#"+name,{waitUntil:"domcontentloaded"});
        else await page.evaluate(hash=>{window.metrics=[];location.hash=hash;},name);
        const selector="#"+name+"-refresh";
        await page.waitForSelector(selector,{timeout:20000});
        await page.waitForFunction(sel=>document.querySelector(sel)?.disabled===false &&
          window.metrics.every(m=>m.ms!==null),selector,{timeout:180000});
        const rows=await page.evaluate(()=>window.metrics);
        const elapsed=rows.length?Math.max(...rows.map(r=>r.start+r.ms))-rows[0].start:0;
        console.log(scenario,name,elapsed,"ms",JSON.stringify(rows),rows.length,"requests",rows.reduce((n,r)=>n+r.bytes,0),"bytes");
        assert.ok(rows.every(r=>r.ok),"Incomplete API response");
        if(scenario==="fresh") assert.equal(rows.length,0);
        else assert.ok(rows.some(r=>r.action===(name==="dashboard"?"piutang":"piutangPage")));
      }
      const matches=await page.evaluate(()=>{
        const balance=JSON.parse(sessionStorage["sidretail:dashboard:v3:piutang"]);
        const report=JSON.parse(sessionStorage["sidretail:piutang:v1"]).result;
        const cents=x=>Math.round(Number(x)*100);
        const total=balance.value.total_piutang;
        return !balance.failed && Number.isFinite(total) &&
          cents(total)===cents(report.total_piutang) &&
          cents(total)===cents(report.data.reduce((n,r)=>n+Number(r.total_piutang),0));
      });
      console.log(scenario,"balance matches report and customer sum",matches);
      assert.ok(matches);
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error.name,error.message.split("\n")[0].replace(/https?:\S+/g,"[URL]"));process.exitCode=1;});

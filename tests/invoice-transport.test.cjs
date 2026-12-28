const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = name => fs.readFileSync("assets/js/pages/" + name + ".js","utf8");
const response = data => ({ok:true,text:async()=>JSON.stringify(data)});
function fixture(fetch) {
  const ctx = vm.createContext({
    AbortController, URLSearchParams, fetch, clearTimeout, console:{error(){}},
    setTimeout:(fn,ms)=>{ctx.deadline=ms;return setTimeout(fn,10);}
  });
  vm.runInContext(source("invoice-transport").replace("export ",""),ctx);
  return ctx;
}
const post = {method:"POST",body:JSON.stringify({action:"saveInvoice"})};
for (const phase of ["headers","body"]) {
  for (const options of [{},post]) test("timeout "+phase+" "+(options.method||"GET"),async()=>{
    let calls=0;
    const ctx=fixture(async (_, {signal})=>{
      calls++;
      const hang=()=>new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(Error("abort"))));
      return phase==="headers"?hang():{ok:true,text:hang};
    });
    await assert.rejects(ctx.invoiceTransport("/",options,"Invoice"),e=>
      /Batas waktu/.test(e.message) && Boolean(e.saveUncertain)===(options===post));
    assert.equal(ctx.deadline,options===post?60000:30000);
    assert.equal(calls,1);
  });
}
test("POST distinguishes missing confirmation from explicit rejection",async()=>{
  for(const data of [null,{success:true,data:{}},{success:false,message:"Ditolak"}]){
    const ctx=fixture(async()=>response(data));
    await assert.rejects(ctx.invoiceTransport("/",post,"Invoice"),e=>
      data?.success===false?e.message==="Ditolak":e.saveUncertain===true);
  }
});
test("failed health recovers on next action in same form, sharing the new check",async()=>{
  const calls=[];
  const ctx=fixture(async url=>{
    const action=new URL(url).searchParams.get("action");
    calls.push(action);
    if(calls.length===1)throw Error("offline");
    return response(action==="health"?{status:"ok",storageReady:true}:{success:true,data:[]});
  });
  const src=source("invoice");
  vm.runInContext(src.slice(src.indexOf("const INVOICE_GAS_URL"),src.indexOf("let lineId"))+
    "const storageStatus={};"+src.slice(src.indexOf(" let storageReady;"),src.indexOf(" function renderRows()")),ctx);
  assert.equal(await ctx.checkStorage(),false);
  await Promise.all([ctx.storageRequest("listInvoices"),ctx.storageRequest("listInvoices")]);
  assert.deepEqual(calls,["health","health","listInvoices","listInvoices"]);
});

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = file => fs.readFileSync("assets/js/"+file+".js","utf8");
const tick = () => new Promise(resolve=>setImmediate(resolve));
const sid = {status:"ok",server:"online"};
const invoice = {status:"ok",service:"invoice-storage",storageReady:true,priceListReady:true,bonusTukangReady:false};
function setup(){
  const events={}, calls=[], timers=new Map(), status=[];
  const listen=(name,fn)=>{events[name]=fn;};
  const window={addEventListener:listen,setTimeout:(fn,ms)=>{timers.set(fn,ms);return fn;},clearTimeout:fn=>timers.delete(fn)};
  const document={addEventListener:listen,visibilityState:"visible"};
  const navigator={onLine:true};
  const ctx=vm.createContext({window,document,navigator});
  vm.runInContext(source("api/service-status").replace("export ",""),ctx);
  const checks={};
  for(const key of ["SID","Invoice","Payroll"]) {
    checks[key]=()=>new Promise((resolve,reject)=>calls.push({key,resolve,reject}));
  }
  const select=ctx.monitorServices(checks,(label,state)=>status.push([label,state]),{addEventListener:listen});
  return {select,events,calls,timers,document,navigator,last:()=>status.at(-1)};
}
test("Reconnect and SID navigation do not overlap, backoff resets after success",async()=>{
  const f=setup();
  f.select("#dashboard"); f.select("#piutang"); f.events.click();
  await tick();
  assert.equal(f.calls.length,1);
  f.calls[0].reject(Error("timeout setelah 12 detik"));await tick();
  assert.deepEqual(f.last(),["SID · waktu habis","error"]);
  assert.deepEqual([...f.timers.values()],[60000]);
  for(const delay of [120000,240000,300000,300000]){
    [...f.timers.keys()][0](); await tick();
    f.calls.at(-1).reject(Error("Failed to fetch")); await tick();
    assert.deepEqual([...f.timers.values()],[delay]);
    assert.equal(f.last()[0],"SID · gagal terhubung");
  }
  f.events.click();f.events.click();await tick();
  assert.equal(f.calls.length,6);
  f.calls.at(-1).resolve(sid);await tick();
  assert.deepEqual(f.last(),["SID · online","online"]);
  assert.deepEqual([...f.timers.values()],[30000]);
});
test("old SID response cannot override Payroll or reschedule another timer",async()=>{
  const f=setup();
  f.select("#dashboard");await tick();f.select("#payroll");await tick();
  f.calls[1].resolve({service:"payroll-api",status:"ok"});await tick();
  f.calls[0].reject(Error("server offline"));await tick();
  assert.equal(f.last()[0],"Payroll · online");
  assert.equal(f.timers.size,1);
});
test("hidden tab and offline events invalidate the in-flight result",async()=>{
  const f=setup(); f.select("#dashboard"); await tick();
  f.document.visibilityState="hidden";f.events.visibilitychange();
  f.calls[0].resolve(sid);await tick();
  assert.equal(f.timers.size,0);
  f.document.visibilityState="visible"; f.events.visibilitychange();await tick();
  f.navigator.onLine=false;f.events.offline();await tick();
  assert.equal(f.last()[0],"SID · jaringan terputus");
  f.navigator.onLine=true;f.events.online();await tick();
  assert.equal(f.calls.length,2);
  f.calls[1].resolve(sid);await tick();
  assert.equal(f.calls.length,3);
  assert.equal(f.last()[1],"checking");
  f.calls[2].reject(Error("SID Retail API ERROR | server offline"));await tick();
  assert.equal(f.last()[0],"SID · offline");
});
test("Invoice services check the correct readiness flag",async()=>{
  const f=setup();
  for(const [hash,label] of [["#invoice","online"],["#price-list-nippon","online"],["#bonus-tukang","belum siap"]]){
    f.select(hash);await tick();f.calls.at(-1).resolve(invoice);await tick();
    assert.equal(f.last()[0],"Invoice · "+label);
  }
});
test("Payroll health uses only the public health GET, without a token",async()=>{
  const ctx=vm.createContext({window:{setTimeout,clearTimeout},AbortController,fetch:async(url,opts)=>{
    assert.ok(url.endsWith("?action=health"));
    assert.equal(opts.credentials,"omit");
    assert.equal(opts.body,undefined);
    return {ok:true,json:async()=>({success:true,data:{service:"payroll-api"}})};
  }});
  vm.runInContext(source("api/payroll-client").replace(/^export /gm,""),ctx);
  assert.equal((await ctx.payrollHealth()).service,"payroll-api");
});

test("B7A reconnect updates only the active invoice connection without repeating writes",async()=>{
  const slot={dataset:{},textContent:""};
  const app=source("app");
  const ctx=vm.createContext({
    document:{querySelector:id=>id==="#inv-storage-status"?slot:null},
    window:{location:{hash:"#invoice"}}
  });
  const invoiceSource=source("pages/invoice");
  vm.runInContext(invoiceSource.slice(invoiceSource.indexOf("function showInvoiceConnection"),invoiceSource.indexOf("let pendingInvoiceHealth"))+
    app.slice(app.indexOf("function setApiStatus"),app.indexOf('window.addEventListener("sid-api-success"')),ctx);
  ctx.setApiStatus("error","error","storageReady");
  assert.match(slot.textContent,/GAS belum terhubung/);
  for(const field of ["bonusTukangReady","priceListReady","payroll","sid",undefined])
    ctx.setApiStatus("online","online",field);
  assert.match(slot.textContent,/GAS belum terhubung/);
  ctx.setApiStatus("online","online","storageReady");
  assert.equal(slot.textContent,"Penyimpanan invoice siap");
  for(const message of ["Menyimpan draft...","Hasil belum pasti.","Draft A tersimpan","Draft B dibuka"]){
    ctx.showDraftStatus(slot,message);
    for(const state of ["error","online"]){
      ctx.setApiStatus(state,state,"storageReady");
      ctx.showInvoiceConnection(slot,state==="online");
      assert.equal(slot.textContent,message);
    }
  }
});

test("B7A a late Invoice check cannot publish on another page",async()=>{
  const f=setup();
  f.select("#invoice");await tick();
  f.select("#payroll");await tick();
  f.calls[1].resolve({status:"ok",service:"payroll-api"});await tick();
  f.calls[0].resolve(invoice);await tick();
  assert.equal(f.last()[0],"Payroll · online");
});

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function fixture(path) {
  const calls = [];
  const defer = () => new Promise((resolve,reject)=>calls.push({resolve,reject}));
  const button = () => ({setAttribute(){},classList:{add(){},remove(){},toggle(){}}});
  const ctx = vm.createContext({
    URL, AbortController, setTimeout, clearTimeout, fetch:defer,
    APP_CONFIG:{apiBaseUrl:"https://example.invalid/"},
    api:{supplierHutang:defer}, sessionStorage:{removeItem(){}},
    console:{warn(){}}, calls, button, defer
  });
  ctx.active = button();
  ctx.document = {querySelector:()=>ctx.active};
  const src = fs.readFileSync("assets/js/"+path+".js","utf8");
  vm.runInContext(fs.readFileSync("assets/js/pages/refresh-control.js","utf8").replace(/^export /gm,""),ctx);
  vm.runInContext(src.replace(/^import .*$/gm,"").replace(/^export /gm,""),ctx);
  return ctx;
}
const ok = {ok:true,text:async()=>JSON.stringify({success:true,data:[1]})};

test("only identical parameterless list reads share a fetch until settlement", async()=>{
  const c=fixture("api/client");
  const reads=["pelanggan","pelanggan","supplierHutang","supplierHutang","health","health"].map(a=>c.apiRequest(a));
  reads.push(c.apiRequest("pelanggan",{x:1}),c.apiRequest("pelanggan",{x:2}),
    c.apiRequestPost("pelanggan"),c.apiRequestPost("pelanggan"));
  assert.equal(c.calls.length,8);
  c.calls.forEach(x=>x.resolve(ok));
  await Promise.all(reads);
  const next=c.apiRequest("pelanggan");
  assert.equal(c.calls.length,9);
  c.calls[8].resolve(ok);
  await next;
});

test("failed shared read releases the next refresh",async()=>{
  const c=fixture("api/client");
  const result=Promise.allSettled([c.apiRequest("pelanggan"),c.apiRequest("pelanggan")]);
  c.calls[0].reject(Error("offline"));
  assert.deepEqual((await result).map(x=>x.status),["rejected","rejected"]);
  const retry=c.apiRequest("pelanggan");
  c.calls[1].resolve(ok);
  await retry;
});

test("supplier stale refresh blocks manual overlap and unlocks after error",async()=>{
  const c=fixture("pages/supplier-hutang");
  Object.assign(c,{
    readSupplierHutangCache:()=>({ageMs:500000,savedAt:1}),
    applySupplierHutangData:()=>{c.data.loaded=true;},
    setRefreshButton:value=>{c.busy=value;},updateDataStatus(){},updatePagination(){}
  });
  c.data=vm.runInContext("state",c);
  const first=c.loadSupplierHutang(0);
  await c.loadSupplierHutang(0,true);
  assert.equal(c.calls.length,1);
  assert.equal(c.busy,true);
  c.calls[0].reject(Error("offline"));
  await first;
  assert.equal(c.busy,false);
  assert.equal(c.data.loading,false);
});

function nippon(){
  const c=fixture("pages/nippon-price-list");
  c.data=vm.runInContext("state",c);
  c.writes=[];
  Object.assign(c,{request:c.defer,setListState(){},setNipponStatus(){},populateCalculator(){},
    filterAndRender(){},writeNipponCache(){c.writes.push(c.data.products[0].id);}});
  return c;
}
test("Nippon remount shares pending read and renders once",async()=>{
  const c=nippon();
  const old=c.loadProducts(true);
  c.active=c.button();
  c.data.loading=false;
  const current=c.loadProducts(true);
  assert.equal(c.calls.length,1);
  c.calls[0].resolve([{id:1}]);
  await Promise.all([old,current]);
  assert.deepEqual(c.writes,[1]);
  assert.equal(c.active.disabled,false);
});
for(const late of [true,false]) test("Nippon invalidated read cannot overwrite or unlock new read, late="+late,async()=>{
  const c=nippon();
  const old=c.loadProducts(true);
  c.invalidateNipponCache();
  c.data.loading=false;
  const current=c.loadProducts(true);
  if(!late){
    c.calls[0].reject(Error("offline"));
    await old;
    assert.equal(c.active.disabled,true);
    assert.equal(c.data.loading,true);
  }
  c.calls[1].resolve([{id:2}]);
  await current;
  c.calls[0].resolve([{id:1}]);
  await old;
  assert.deepEqual(c.writes,[2]);
  assert.equal(c.active.disabled,false);
});

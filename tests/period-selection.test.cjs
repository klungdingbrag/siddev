const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const settle = () => new Promise(resolve => setImmediate(resolve));

function fixture(name) {
  const storage = new Map(), elements = new Map(), requests = [];
  const noop = () => {};
  function el(id) {
    if (!elements.has(id)) elements.set(id, {
      dataset: {}, focus: noop, setAttribute: noop,
      classList: {add: noop, remove: noop, toggle: noop},
      addEventListener(type, fn) { this[type] = fn; }
    });
    return elements.get(id);
  }
  function defer() {
    return new Promise((resolve, reject) => requests.push({resolve, reject}));
  }
  const ctx = vm.createContext({
    URL, console, window: {clearTimeout:noop, setTimeout:noop},
    document: {querySelector:el, addEventListener:noop, removeEventListener:noop},
    sessionStorage: {getItem:k=>storage.get(k), setItem:(k,v)=>storage.set(k,v), removeItem:k=>storage.delete(k)},
    api: {dashboardSalesDaily:defer, dashboardProfitMonthly:defer, dashboardProfitDaily:defer, dashboardPiutangSummary:defer},
    renderDashboardCalendar:noop, renderLineChart:noop, renderProfitChart:noop, renderProfitDailyChart:noop
  });
  const src = fs.readFileSync("assets/js/pages/" + name + ".js","utf8");
  vm.runInContext(fs.readFileSync("assets/js/pages/refresh-control.js","utf8").replace(/^export /gm,""),ctx);
  vm.runInContext(src.replace(/^import .*$/gm,"").replace(/^export /gm,""),ctx);
  const run = code => vm.runInContext(code,ctx);
  function choose(id,value) {
    const target = el(id);
    target.value = value;
    return target.change({target});
  }
  const cached = () => Array.from(storage.values(), x => JSON.parse(x));
  return {ctx,el,choose,requests,run,defer,cached};
}

function series(label) {
  return {label,data:[],summary:{total_omzet:10,total_transaksi:1,total_laba:4}};
}

function dashboard() {
  const f = fixture("dashboard");
  f.run("dashboardState.year = 2026; dashboardState.month = 1; renderDashboardPage()");
  f.finish = (start,label) => f.requests.slice(start,start+4).forEach(r=>r.resolve(series(label)));
  return f;
}

test("Dashboard A-B-A ignores old success and failure without unlocking latest read", async () => {
  const f = dashboard();
  f.choose("#dashboard-month",2);
  f.choose("#dashboard-month",1);
  assert.equal(f.requests.length,12);
  f.finish(0,"old");
  f.requests.slice(4,8).forEach(r=>r.reject(Error("offline")));
  await settle();
  assert.equal(f.cached().length,0);
  assert.equal(f.el("#dashboard-refresh").disabled,true);
  f.finish(8,"new");
  await settle();
  assert.equal(f.cached()[0].sales.value.label,"new");
  assert.equal(f.run("dashboardState.month"),1);
  assert.equal(f.el("#dashboard-refresh").disabled,true);
  f.requests[12].resolve({total_piutang:10});
  await settle();
  assert.equal(f.el("#dashboard-refresh").disabled,false);
});

test("Dashboard late piutang cannot overwrite next year or cache after remount", async () => {
  const f = dashboard();
  f.finish(0,"first");
  await settle();
  f.choose("#dashboard-year",2025);
  f.finish(5,"second");
  await settle();
  f.requests[9].resolve({total_piutang:42});
  await settle();
  f.ctx.renderDashboardPage();
  f.requests[4].resolve({total_piutang:999});
  await settle();
  assert.equal(f.requests.length,10);
  assert.equal(f.run("dashboardState.piutang.total_piutang"),42);
  assert.equal(f.cached().find(x=>x.value).value.total_piutang,42);
});

test("Dashboard failed month leaves no wrong-period cache, retry succeeds",async()=>{
  const f = dashboard();
  f.choose("#dashboard-month",2);
  f.requests.slice(4,8).forEach(r=>r.reject(Error("offline")));
  await settle();
  f.finish(0,"old");
  await settle();
  assert.equal(f.cached()[0].sales.value,null);
  f.requests[8].reject(Error("offline"));
  await settle();
  assert.match(f.el("#dashboard-state").innerHTML,/Coba lagi/);
  f.el("#dashboard-retry").click();
  f.finish(9,"retry");
  await settle();
  assert.equal(f.run("dashboardState.month"),2);
  assert.equal(f.cached()[0].sales.value.label,"retry");
});

function bonus() {
  const f = fixture("bonus-tukang");
  f.periods = ["A","B"].map(periodId=>({periodId,status:"OPEN",eidYear:2026}));
  f.ctx.request = async action => action === "listBonusPeriods" ? f.periods : f.defer();
  f.run("bindEvents()");
  f.ctx.periods = f.periods;
  f.run("state.periods = periods");
  f.select = id => f.choose("#bonus-period-select",id);
  f.finish = (i,id) => f.requests[i].resolve({period:{periodId:id},workers:[],summary:{}});
  return f;
}

test("Bonus A-B-A cache hit supersedes pending B and resets refresh",async()=>{
  const f = bonus();
  const first = f.select("A");
  f.finish(0,"A"); await first;
  const pending = f.select("B");
  assert.equal(f.el("#bonus-eligible-total").textContent,"—");
  await f.select("A");
  f.finish(1,"B"); await pending;
  assert.equal(f.cached()[0].dashboard.period.periodId,"A");
  assert.equal(f.el("#bonus-refresh").disabled,false);
  assert.equal(f.run("state.dashboard.period.periodId"),"A");
});

test("Bonus rejects server fallback, recovers and ignores a late failure",async()=>{
  const f = bonus();
  const old = f.select("A"), bad = f.select("B");
  f.finish(1,"A"); await bad;
  assert.equal(f.cached().length,0);
  assert.equal(f.run("state.dashboard"),null);
  assert.equal(f.el("#bonus-data-status").dataset.state,"error");
  const retry = f.ctx.loadPage(true);
  await settle();
  f.finish(2,"B"); await retry;
  f.requests[0].reject(Error("offline")); await old;
  assert.equal(f.cached()[0].selectedPeriodId,"B");
  assert.equal(f.el("#bonus-data-status").dataset.state,"current");
});

test("Bonus full refresh cannot replace a newer period choice",async()=>{
  const f = bonus();
  const refresh = f.ctx.loadPage(true);
  await settle();
  const next = f.select("B");
  f.finish(1,"B"); await next;
  f.finish(0,"A"); await refresh;
  assert.equal(f.cached()[0].dashboard.period.periodId,"B");
  assert.equal(f.run("state.selectedPeriodId"),"B");
});

test("Bonus payout confirmation is tied to the displayed period", async () => {
  const f = bonus();
  const first = f.select("A");
  f.finish(0,"A"); await first;
  f.ctx.openDialog = (_,html) => { f.html = html; };
  f.ctx.showPayWorkerForm({name:"Example",projects:[],workerId:"w1"});
  assert.match(f.html, /data-period-id="A"/);
  const next = f.select("B");
  f.finish(1,"B"); await next;
  const sent = [];
  f.ctx.request = async (action,params,method,body) => { sent.push(body); throw Error("mock"); };
  f.ctx.FormData = class { entries() { return []; } };
  const error = f.el("error");
  const form = {dataset:{bonusForm:"payout",periodId:"A",workerId:"w1"},querySelector:id=>id === ".bonus-form-error" ? error : f.el("submit")};
  const submit = () => f.ctx.onFormSubmit({target:{closest:()=>form},preventDefault(){}});
  await submit();
  assert.match(error.textContent,/Periode berubah/);
  assert.equal(sent.length,0);
  form.dataset.periodId = "B";
  await submit();
  assert.equal(sent[0].periodId,"B");
});

test("Bonus empty configuration remains usable and old invalid cache is discarded", async () => {
  const f = bonus();
  f.ctx.request = async action => action === "listBonusPeriods" ? [] : {period:null,workers:[]};
  f.run('sessionStorage.setItem(BONUS_CACHE_KEY, JSON.stringify({version:1,savedAt:Date.now(),periods:[],selectedPeriodId:"B",dashboard:{period:{periodId:"A"}}}))');
  await f.ctx.loadPage();
  assert.equal(f.run("state.selectedPeriodId"),"");
  assert.equal(f.cached()[0].dashboard.period,null);
  assert.equal(f.el("#bonus-data-status").dataset.state,"current");
});

async function warmDashboard() {
  const f = dashboard();
  f.run("Date.now = () => 1700000000000");
  f.finish(0,"original");
  await settle();
  f.requests[4].resolve({total_piutang:42000});
  await settle();
  f.run("Date.now = () => 1700000060000");
  return f;
}

test("B3 manual refresh reads balance again, keeps legitimate zero and prevents double refresh",async()=>{
  const f = await warmDashboard();
  f.ctx.renderDashboardPage();
  assert.equal(f.requests.length,5);
  f.el("#dashboard-refresh").click();
  f.el("#dashboard-refresh").click();
  f.finish(5,"updated");
  await settle();
  assert.equal(f.requests.length,10);
  f.requests[9].resolve({total_piutang:0});
  await settle();
  assert.equal(f.run("dashboardState.piutang.total_piutang"),0);
  assert.equal(f.run("dashboardState.updatedAt.piutang"),1700000060000);
  assert.match(f.el("#dashboard-time-piutang").textContent,/Diperbarui/);
  assert.equal(f.el("#dashboard-refresh").disabled,false);
});

test("B3 failure persists after cache restore and retry updates only failed panel",async()=>{
  const f = await warmDashboard();
  f.el("#dashboard-refresh").click();
  f.requests[8].reject(Error("offline"));
  f.finish(5,"new");
  await settle();
  f.requests[9].resolve({total_piutang:50});
  await settle();
  assert.equal(f.cached()[0].profitDaily.time,1700000000000);
  assert.equal(f.cached()[0].profitDaily.value.label,"original");
  assert.equal(f.cached()[0].profit.time,1700000060000);
  assert.match(f.el("#dashboard-time-profitDaily").textContent,/Gagal/);
  assert.match(f.el("#dashboard-profit-reconciliation").textContent,/menunggu/);
  f.run("dashboardState.dataPeriodKey=null; dashboardState.failed={}; renderDashboardPage()");
  assert.match(f.el("#dashboard-state").innerHTML,/Laba harian/);
  assert.equal(f.requests.length,11);
  f.requests[10].resolve(series("recovered"));
  await settle();
  assert.equal(f.cached()[0].profitDaily.value.label,"recovered");
  assert.equal(f.el("#dashboard-state").innerHTML,"");
});

test("B3 invalid balance cannot replace valid data, retry reads only balance",async()=>{
  const f = await warmDashboard();
  f.el("#dashboard-refresh").click();
  f.finish(5,"new");
  await settle();
  f.requests[9].resolve({total_piutang:" "});
  await settle();
  assert.equal(f.run("dashboardState.piutang.total_piutang"),42000);
  assert.equal(f.run("dashboardState.updatedAt.piutang"),1700000000000);
  assert.match(f.el("#dashboard-state").innerHTML,/Piutang/);
  f.el("#dashboard-retry").click();
  assert.equal(f.requests.length,11);
  f.requests[10].resolve({summary:{total_piutang:123}});
  await settle();
  assert.equal(f.run("dashboardState.piutang.total_piutang"),123);
  assert.equal(f.el("#dashboard-state").innerHTML,"");
});

test("B3 changing month cannot restore an older balance",async()=>{
  const f = await warmDashboard();
  f.choose("#dashboard-month",2);
  f.finish(5,"February");
  await settle();
  assert.equal(f.requests.length,9);
  f.el("#dashboard-refresh").click();
  f.finish(9,"updated");
  await settle();
  f.requests[13].resolve({total_piutang:78000});
  await settle();
  f.choose("#dashboard-month",1);
  assert.equal(f.run("dashboardState.piutang.total_piutang"),78000);
  f.finish(14,"January");
  await settle();
  assert.equal(f.requests.length,18);
  assert.equal(f.run("dashboardState.piutang.total_piutang"),78000);
});

test("B3 each timestamp reflects response completion, not the slowest panel",async()=>{
  const f = dashboard();
  f.run("Date.now=()=>1700000000000");
  f.requests[0].resolve(series("early"));
  await settle();
  f.run("Date.now=()=>1700000010000");
  f.finish(0,"late");
  await settle();
  f.requests[4].resolve({total_piutang:50});
  await settle();
  assert.equal(f.cached()[0].sales.time,1700000000000);
  assert.equal(f.cached()[0].profit.time,1700000010000);
  f.run("Date.now=()=>1700000300000; renderDashboardPage()");
  assert.equal(f.requests.length,6);
  f.requests[5].resolve({data:[],summary:{}});
  await settle();
  assert.equal(f.cached()[0].sales.time,1700000000000);
  assert.equal(f.cached()[0].sales.failed,true);
});

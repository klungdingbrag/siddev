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
    api: {dashboardSalesDaily:defer, dashboardProfitMonthly:defer, dashboardProfitDaily:defer, piutang:defer},
    renderDashboardCalendar:noop, renderLineChart:noop, renderProfitChart:noop, renderProfitDailyChart:noop
  });
  const src = fs.readFileSync("assets/js/pages/" + name + ".js","utf8");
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

function dashboard() {
  const f = fixture("dashboard");
  f.run("dashboardState.year = 2026; dashboardState.month = 1; renderDashboardPage()");
  f.finish = (start,label) => f.requests.slice(start,start+4).forEach(r=>r.resolve({label,data:[]}));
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
  assert.equal(f.cached()[0].state.sales.label,"new");
  assert.equal(f.cached()[0].state.month,1);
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
  assert.equal(f.cached().find(x=>x.state.year===2025).state.piutang.total_piutang,42);
});

test("Dashboard failed month leaves no wrong-period cache, retry succeeds",async()=>{
  const f = dashboard();
  f.choose("#dashboard-month",2);
  f.requests.slice(4,8).forEach(r=>r.reject(Error("offline")));
  await settle();
  f.finish(0,"old");
  await settle();
  assert.equal(f.cached().length,0);
  assert.match(f.el("#dashboard-state").innerHTML,/Coba lagi/);
  f.el("#dashboard-retry").click();
  f.finish(8,"retry");
  await settle();
  assert.equal(f.cached()[0].state.month,2);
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

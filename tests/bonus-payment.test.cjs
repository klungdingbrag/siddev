const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const crypto = require("node:crypto");

function fixture() {
  const rows = [], note = { note_id: "N1", total_purchase: 100000 };
  let locked = false;
  const server = vm.createContext({
    PropertiesService: {getScriptProperties:()=>({getProperty:()=>null})},
    Date, Utilities: { getUuid: crypto.randomUUID, formatDate: () => "2026-01-02" },
    SpreadsheetApp: { flush() { assert.ok(locked); } },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) }
  });
  vm.runInContext(fs.readFileSync("code-invoice/Code.gs", "utf8"), server);
  server.invoiceWithLock_ = fn => {
    assert.ok(!locked);
    locked = true;
    try { return fn(); } finally { locked = false; }
  };
  server.bonusRows_ = key => {
    assert.ok(locked);
    return key === "payments" ? rows : [note];
  };
  server.bonusTukangSheets_ = () => ({ payments: {
    getParent: () => ({ getSpreadsheetTimeZone: () => "Asia/Jakarta" }),
    appendRow([payment_id, note_id, payment_date, amount, reference]) {
      assert.ok(locked);
      rows.push({payment_id, note_id, payment_date, amount, reference});
    }
  }});
  const data = {noteId: "N1", amount: "20000", paymentDate: "2026-01-02", reference: "R1"};
  function send(body, action = "saveBonusPaymentChecked") {
    return server.doPost({postData: {contents: JSON.stringify({...body, action})}});
  }
  const storage = new Map();
  function browser() {
    const client = vm.createContext({
      crypto, URL, AbortController, setTimeout, clearTimeout, window: { confirm: () => false },
      sessionStorage: {getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v), removeItem: k => storage.delete(k)},
      fetch: async (_, opts) => {
        const result = send(JSON.parse(opts.body));
        return {ok: true, text: async () => JSON.stringify(result)};
      }
    });
    vm.runInContext(fs.readFileSync("assets/js/pages/invoice-transport.js","utf8").replace("export ",""), client);
    vm.runInContext(fs.readFileSync("assets/js/pages/bonus-tukang.js","utf8").replace(/^import .*$/gm,"").replace("export function renderBonusTukangPage","function renderBonusTukangPage"), client);
    return client;
  }
  return {rows, note, send, data, browser};
}

test("retry after lost response survives reload, next identical installment is independent", async () => {
  const {browser, data, rows} = fixture();
  const client = browser(), fetch = client.fetch;
  client.fetch = async (...args) => { await fetch(...args); throw Error("offline"); };
  await assert.rejects(client.saveNotePayment(data), /offline/);
  assert.equal(rows.length, 1);
  await assert.rejects(client.saveNotePayment({...data,amount:"30000"}), /dibatalkan/);
  const next = browser();
  assert.equal((await next.saveNotePayment(data)).replayed, true);
  assert.equal(rows.length, 1);
  await next.saveNotePayment(data);
  assert.equal(rows.length, 2);
  assert.notEqual(rows[0].payment_id, rows[1].payment_id);
});

test("overlapping submissions send one payment", async () => {
  const {browser, data, rows} = fixture(), client = browser();
  const first = client.saveNotePayment(data);
  await assert.rejects(client.saveNotePayment(data), /sedang diproses/);
  await first;
  assert.equal(rows.length, 1);
});

test("final installment replay works even after realization and date conversion", () => {
  const {send, data, rows, note} = fixture();
  const body = {...data, operationId:crypto.randomUUID(), amount:100000};
  const initial = send(body);
  assert.equal(initial.success,true);
  rows[0].payment_date = new Date("2026-01-01T17:00:00Z");
  note.bonus_realization_id = "REAL";
  const retry = send(body);
  assert.equal(retry.data.paymentId, initial.data.paymentId);
  assert.equal(retry.data.replayed,true);
  assert.equal(send({...body,operationId:crypto.randomUUID()}).success,false);
  assert.equal(rows.length,1);
});

test("operation mismatch or missing/invalid ID fails without append", () => {
  const {send, data, rows} = fixture();
  const body = {...data, operationId:crypto.randomUUID()};
  assert.equal(send(body).success,true);
  for (const change of [{noteId:"N2"},{amount:5},{paymentDate:"2026-01-03"},{reference:"other"}]) {
    assert.match(send({...body,...change}).message,/berbeda/);
  }
  assert.equal(send(data).success,false);
  assert.equal(send({...data,operationId:"bad"}).success,false);
  assert.equal(rows.length,1);
});

test("legacy payment counts against remaining balance", () => {
  const {send, data, rows} = fixture();
  assert.equal(send(data,"saveBonusPayment").success,true);
  assert.equal(send({...data,amount:80001,operationId:crypto.randomUUID()}).success,false);
  assert.equal(rows.length,1);
});

test("old deployment does not cause a second POST to the unprotected route", async () => {
  const client = fixture().browser();
  const actions = [];
  client.fetch = async (_, opts) => {
    const action = JSON.parse(opts.body).action;
    actions.push(action);
    return {ok:true, text:async () => JSON.stringify({success:false,message:"Action POST tidak dikenal: " + action})};
  };
  await assert.rejects(client.saveNotePayment(fixture().data), /Perbarui deployment/);
  assert.deepEqual(actions, ["saveBonusPaymentChecked"]);
});

test("cannot persist operation ID: do not write", async () => {
  const {browser, data, rows} = fixture(), client = browser();
  client.sessionStorage.setItem = () => { throw Error("quota"); };
  await assert.rejects(client.saveNotePayment(data), /belum dikirim/);
  assert.equal(rows.length,0);
});

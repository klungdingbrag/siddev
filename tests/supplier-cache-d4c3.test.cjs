const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const source = fs.readFileSync("assets/js/pages/supplier-hutang.js", "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const key = "sidretail:supplier-hutang:v1";
const row = { kode_supplier: "S1", jumlah_nota_bersaldo: 2, total_hutang: 125.25 };
const valid = { status: "success", data: [row], summary: { jumlah_supplier: 1, total_hutang: 125.25 } };
const empty = { data: [], summary: { jumlah_supplier: 0, total_hutang: 0 } };
function page() {
  const nodes = {};
  const document = { querySelector: id => nodes[id] ??= {
    dataset: {}, classList: { add() {}, remove() {}, toggle() {} }
  } };
  const storage = { getItem(k) { return this[k]; }, setItem(k,v) { this[k]=v; }, removeItem(k) { delete this[k]; } };
  const api = { calls: 0, reply: valid, async supplierHutang() {
    this.calls++;
    if (this.reply instanceof Error) throw this.reply;
    return this.reply;
  } };
  const init = new Function("api","document","sessionStorage","setRefreshBusy","console",
    source + "\nreturn {state, load: force => loadSupplierHutang(0, force)};");
  return { ...init(api, document, storage, () => {}, { warn() {} }), api, storage,
    label: id => nodes["#supplier-hutang-" + id]?.textContent };
}

test("Refresh rusak tidak menimpa saldo, waktu, atau cache", async () => {
  const p = page();
  await p.load(false);
  assert.equal(p.label("status"), "Terkini");
  const before = p.storage[key], saved = p.state.dataSavedAt, total = p.label("total");
  for (const reply of [{}, null, { data:[row] }, { ...valid, status:"error" },
    { ...valid, data:[null] }, { ...valid, data:[] },
    { ...valid, summary:{jumlah_supplier:1, total_hutang:0} },
    ...[{total_hutang:""}, {total_hutang:null}, {jumlah_nota_bersaldo:1.5},
      {jumlah_nota_bersaldo:"abc"}, {kode_supplier:null}].map(fields =>
        ({...valid, data:[{...row,...fields}]})), new Error("offline")]) {
    p.api.reply = reply;
    await p.load(true);
    assert.equal(p.storage[key], before);
    assert.equal(p.state.dataSavedAt, saved);
    assert.equal(p.label("total"), total);
    assert.equal(p.label("status"), "Cache");
    assert.deepEqual(p.state.rows, [row]);
  }
});

test("Cache rusak dan gagal awal tidak menghasilkan nol palsu, lalu pulih", async () => {
  const p = page();
  p.storage[key] = JSON.stringify({savedAt:Date.now(), result:{data:[row]}});
  p.api.reply = {};
  await p.load(false);
  assert.equal(p.label("status"), "Gagal");
  for (const id of ["total","suppliers","invoices"]) assert.equal(p.label(id), "—");
  p.api.reply = valid;
  await p.load(true);
  assert.equal(p.label("invoices"), "2");
  assert.equal(p.label("status"), "Terkini");
});

test("Nol sah dan daftar kosong menggantikan data lama", async () => {
  const p = page();
  await p.load(false);
  p.api.reply = empty;
  await p.load(true);
  assert.equal(p.label("invoices"), "0");
  assert.match(p.label("state"), /Tidak ada hutang/);
  assert.deepEqual(JSON.parse(p.storage[key]).result, empty);
  p.api.reply = {};
  await p.load(true);
  assert.equal(p.label("status"), "Cache");
  assert.equal(p.label("suppliers"), "0");
});

test("Cache dua menit dan kegagalan saat cache kedaluwarsa", async () => {
  const p = page();
  for (const age of [0,121000]) {
    const savedAt = Date.now()-age;
    p.storage[key] = JSON.stringify({savedAt, result:valid});
    p.api.reply = {};
    await p.load(false);
    assert.equal(p.api.calls, age ? 1 : 0);
    assert.equal(p.state.dataSavedAt, savedAt);
    assert.equal(p.label("status"), "Cache");
  }
});

test("Alias supplier, nominal string dan presisi desimal", async () => {
  const p = page();
  p.api.reply = {data:["0.1","0.2"].map((total_hutang,i) =>
    ({supplier:"S"+i, total_hutang, jumlah_nota_bersaldo:"1"})),
    summary:{jumlah_supplier:"2", total_hutang:0.3}};
  await p.load(false);
  assert.equal(p.label("status"), "Terkini");
  assert.equal(p.label("suppliers"), "2");
});

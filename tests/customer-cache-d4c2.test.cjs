const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = name => fs.readFileSync("assets/js/pages/" + name + ".js", "utf8")
  .replace(/^import .*$/gm, "").replace(/^export /gm, "");
const getRows = new Function(read("customer-rows") + "\nreturn customerRows;")();
const row = { kode_pelanggan: "T", saldo_tabungan: 20, saldo_piutang: 0 };
const valid = { data: [row], pagination: { total: 1 } };

test("Format lama dan saldo nol tetap diterima", () => {
  const rows = [{ kode: "T", saldo_piutang: ".00", saldo_tabungan: "0" }];
  for (const shape of [rows, { data: rows }, ...["rows","customers","pelanggan"]
    .flatMap(key => [{ [key]: rows }, { data: { [key]: rows } }])]) {
    assert.equal(getRows(shape), rows);
  }
});

const invalid = [{ unknown: true }, { data: [{}] }, { data: [row, null] },
  { data: [{ ...row, saldo_tabungan: "" }] }, { data: [{ ...row, saldo_piutang: "abc" }] },
  { data: [{ ...row, kode_pelanggan: " " }] }, { data: [row], rows: [] },
  { ...valid, pagination: { total: 2 } }, { status: "error", data: [] }];

function page(name, storage) {
  const nodes = {};
  const document = { querySelector: key => nodes[key] ??= {
    classList: { add() {}, remove() {}, toggle() {} }, dataset: {}, setAttribute() {}
  } };
  const ctx = { getRows, document, sessionStorage: storage, setRefreshBusy() {},
    console: { warn() {}, error() {} }, api: { async pelanggan() {
      storage.calls++;
      if (storage.reply instanceof Error) throw storage.reply;
      return storage.reply;
    } } };
  const customers = name === "pelanggan";
  const load = customers ? "loadCustomers" : "loadData";
  const init = new Function(...Object.keys(ctx), read(name) +
    "\nreturn {state, load: force => " + load + "(0, force)};");
  const module = init(...Object.values(ctx));
  return { ...module, status: () => nodes[customers ? "#customer-status" : "#savings-status"]?.textContent };
}

function cache() {
  return { calls: 0, reply: valid, getItem(key) { return this[key]; },
    setItem(key, value) { this[key] = value; }, removeItem(key) { delete this[key]; } };
}
const key = "sidretail:customer:v1";
for (const name of ["pelanggan", "tabungan-pelanggan"]) {
  test(name + " menolak cache rusak dan pulih setelah gagal", async () => {
    const storage = cache();
    storage[key] = JSON.stringify({ savedAt: Date.now(), result: invalid[0] });
    storage.reply = invalid[0];
    const p = page(name, storage);
    await p.load(false);
    assert.equal(p.status(), "Gagal");
    storage.reply = valid;
    await p.load(true);
    assert.equal(p.state.rows.length, 1);
    const before = storage[key];
    for (const reply of [...invalid, new Error("offline")]) {
      storage.reply = reply;
      await p.load(true);
      assert.equal(storage[key], before);
      assert.equal(p.state.rows.length, 1);
      assert.equal(p.status(), "Cache");
    }
    storage.reply = { data: [] };
    await p.load(true);
    assert.equal(p.state.rows.length, 0);
    assert.equal(JSON.parse(storage[key]).result.data.length, 0);
    storage.reply = new Error("offline");
    await p.load(true);
    assert.equal(p.status(), "Cache");
  });

  test(name + " berbagi cache dua menit dan menjaga waktu saat pembaruan gagal", async () => {
    const storage = cache();
    await page(name, storage).load(false);
    const other = name === "pelanggan" ? "tabungan-pelanggan" : "pelanggan";
    await page(other, storage).load(false);
    assert.equal(storage.calls, 1);
    const old = JSON.stringify({ savedAt: Date.now() - 121000, result: valid });
    storage[key] = old;
    storage.reply = invalid[0];
    const p = page(name, storage);
    await p.load(false);
    await Promise.resolve();
    assert.equal(storage.calls, 2);
    assert.equal(storage[key], old);
    assert.equal(p.state.rows.length, 1);
    assert.equal(p.status(), "Cache");
  });
}

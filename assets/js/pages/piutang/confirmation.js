// Independent, transient form. Names are never written to the POS.
export function openConfirmation(trigger, detail, savings, submit) {
  if (document.getElementById("confirm-debt")) return;
  const box = document.createElement("dialog");
  box.id = "confirm-debt";
  box.setAttribute("aria-labelledby","debt-title");
  box.innerHTML = `<style>
  #confirm-debt{width:min(460px,92vw);max-height:90vh;overflow:auto;box-sizing:border-box;border:0;border-radius:16px;padding:24px;color:#182f49;background:white;box-shadow:0 20px 70px #0a254040}
  #confirm-debt::backdrop{background:#13263f66}
  #confirm-debt form,#confirm-debt .agent{display:grid;gap:14px}
  #confirm-debt h2{margin:0;font-size:19px}
  #confirm-debt p{margin:0;color:#476079;font-size:14px;overflow-wrap:anywhere}
  #confirm-debt label{font-size:14px;font-weight:600}
  #confirm-debt input:not([type=checkbox]){display:block;width:100%;min-width:0;box-sizing:border-box;padding:10px;margin-top:5px;border-radius:8px;border:1px solid #bdccdc;font:inherit;font-weight:400}
  #confirm-debt .check,#confirm-debt .actions{display:flex;align-items:center;gap:10px}
  #confirm-debt input[type=checkbox]{width:16px;height:16px;margin:0;accent-color:#175ab0}
  #confirm-debt .actions{justify-content:flex-end}
  #confirm-debt .balance{padding:14px;background:#f2f6fa;border-radius:10px;display:grid;gap:9px;font-size:14px}
  #confirm-debt .balance div{display:flex;justify-content:space-between;flex-wrap:wrap;gap:4px;font-variant-numeric:tabular-nums}
  #confirm-debt .due{border-top:1px solid #c9d6e3;padding-top:10px;color:#123f75;font-weight:700}
  #confirm-debt .balance [hidden],#confirm-debt [hidden]{display:none}
  </style><form>
  <h2 id="debt-title">Konfirmasi Piutang</h2><p></p>
  <label>Tanggal konfirmasi<input required name="date" type="date"></label>
  <label>Penanda tangan toko (opsional)<input name="shop" maxlength="80" placeholder="Kosongkan untuk ditulis tangan"></label>
  <label class="check"><input type="checkbox" name="agent">Ditandatangani oleh perwakilan</label>
  <label class="signer">Penanda tangan pelanggan<input name="customer" maxlength="80" required pattern=".*\\S.*"></label>
  <div class="agent" hidden>
  <label>Nama perwakilan<input name="representative" maxlength="80" pattern=".*\\S.*"></label>
  <label>Jabatan atau hubungan<input name="role" maxlength="80" pattern=".*\\S.*"></label></div>
  <section class="balance">
    <div>Total Saldo Hutang<strong id="cf-total"></strong></div>
    <label class="check"><input type="checkbox" name="applySavings">Perhitungkan saldo tabungan</label>
    <div><span id="cf-label"></span><strong id="cf-saved"></strong></div>
    <div class="due" aria-live="polite">Sisa kurang bayar<strong id="cf-due"></strong></div>
    <div id="cf-left-row">Sisa Saldo Tabungan<strong id="cf-left"></strong></div>
    <small>Perhitungan untuk surat saja. Pemotongan dilakukan terpisah di POS.</small>
  </section>
  <div class="actions"><button type="button" class="btn btn-light">Batal</button><button class="btn btn-primary" type="submit">Buat PDF</button></div></form>`;
  const form = box.querySelector("form"), fields = form.elements;
  box.querySelector("p").textContent = detail.nama_pelanggan + " · " + detail.kode_pelanggan;
  fields.customer.value = detail.nama_pelanggan === detail.kode_pelanggan ? "" : detail.nama_pelanggan;
  fields.date.value = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Jakarta"}).format(new Date());
  const debt = detail.data.reduce((sum,n) => sum + n.piutang,0);
  const display = (id,value) => { box.querySelector("#cf-"+id).textContent = "Rp" + value.toLocaleString("id-ID"); };
  display("total",debt);
  const apply = fields.applySavings;
  apply.checked = savings > 0;
  apply.disabled = savings === 0;
  apply.onchange = () => {
    const used = apply.checked ? Math.min(debt,savings) : 0;
    box.querySelector("#cf-label").textContent = used ? "Dikurangi Saldo Tabungan"
      : savings ? "Saldo Tabungan (tidak digunakan)" : "Saldo Tabungan";
    display("saved",used || savings);
    display("due",debt-used);
    display("left",savings-used);
    box.querySelector("#cf-left-row").hidden = !used || savings <= used;
  };
  apply.onchange();
  fields.agent.onchange = () => {
    const agent = fields.agent.checked;
    box.querySelector(".agent").hidden = !agent;
    box.querySelector(".signer").hidden = fields.customer.disabled = agent;
    fields.representative.required = fields.role.required = agent;
  };
  box.onkeydown = e => e.stopPropagation();
  box.onclose = () => { box.remove(); if (trigger.isConnected) trigger.focus(); };
  box.querySelector("button").onclick = () => box.close();
  form.onsubmit = e => {
    e.preventDefault();
    const agent = fields.agent.checked;
    box.close();
    submit({
      savings, applySavings:apply.checked,
      date:fields.date.value, shop:fields.shop.value.trim(), agent,
      signer:(agent ? fields.representative : fields.customer).value.trim(),
      role:agent ? fields.role.value.trim() : "",
      notes:detail.data.map(n=>[n.kode_transaksi,n.tanggal,n.jumlah,n.piutang])
    });
  };
  document.body.append(box);
  box.showModal();
}

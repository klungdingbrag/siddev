// Independent, transient form. Names are never written to the POS.
export function openConfirmation(trigger, detail, submit) {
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
  #confirm-debt [hidden]{display:none}
  </style><form>
  <h2 id="debt-title">Konfirmasi Piutang</h2><p></p>
  <label>Tanggal konfirmasi<input required name="date" type="date"></label>
  <label>Penanda tangan toko (opsional)<input name="shop" maxlength="80" placeholder="Kosongkan untuk ditulis tangan"></label>
  <label class="check"><input type="checkbox" name="agent">Ditandatangani oleh perwakilan</label>
  <label class="signer">Penanda tangan pelanggan<input name="customer" maxlength="80" required pattern=".*\\S.*"></label>
  <div class="agent" hidden>
  <label>Nama perwakilan<input name="representative" maxlength="80" pattern=".*\\S.*"></label>
  <label>Jabatan atau hubungan<input name="role" maxlength="80" pattern=".*\\S.*"></label></div>
  <div class="actions"><button type="button" class="btn btn-light">Batal</button><button class="btn btn-primary" type="submit">Buat PDF</button></div></form>`;
  const form = box.querySelector("form"), fields = form.elements;
  box.querySelector("p").textContent = detail.nama_pelanggan + " · " + detail.kode_pelanggan;
  fields.customer.value = detail.nama_pelanggan === detail.kode_pelanggan ? "" : detail.nama_pelanggan;
  fields.date.value = new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Jakarta"}).format(new Date());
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
      date:fields.date.value, shop:fields.shop.value.trim(), agent,
      signer:(agent ? fields.representative : fields.customer).value.trim(),
      role:agent ? fields.role.value.trim() : "",
      notes:detail.data.map(n=>[n.kode_transaksi,n.tanggal,n.jumlah,n.piutang])
    });
  };
  document.body.append(box);
  box.showModal();
}

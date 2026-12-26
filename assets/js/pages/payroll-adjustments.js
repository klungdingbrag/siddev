const rupiah = new Intl.NumberFormat("id-ID");
const format = value => rupiah.format(value);
const initial = row => ({
  bonusAmount: row.bonusAmount, advanceAmount: row.newAdvanceAmount,
  note: row.adjustmentNote ?? ""
});

function amount(value) {
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(value)) return null;
  const n = Number(value.replaceAll(".", ""));
  return n <= 1000000000 ? n : null;
}

export function adjustmentPanel(rows, locked, escape) {
  const disabled = locked ? " disabled" : "";
  return `<section class="payroll-panel payroll-adjustments">
    <div class="payroll-panel-head">
      <div><h3>Bonus &amp; kasbon minggu ini</h3>
        <p>Masukkan kasbon baru saja. Saldo sebelumnya sudah masuk ringkasan gaji.</p></div>
      <input type="search" class="payroll-search" id="adjust-search" placeholder="Cari karyawan" aria-label="Cari karyawan untuk bonus dan kasbon">
    </div>
    <form id="payroll-adjustment-form" novalidate>
      <div class="payroll-table-wrap"><table class="payroll-table">
        <thead><tr><th scope="col">Karyawan</th><th scope="col">Bonus (Rp)</th><th scope="col">Kasbon baru (Rp)</th>${locked ? "" : '<th scope="col">Catatan</th>'}</tr></thead>
        <tbody>${rows.map(row => {
          const name = escape(row.employeeName);
          const money = (label, value) => `<td><input type="text" inputmode="numeric" autocomplete="off" data-money aria-label="${label} untuk ${name}" value="${format(value)}"${disabled}></td>`;
          return `<tr data-adjust-row><th scope="row">${name}</th>
            ${money("Bonus", row.bonusAmount)}${money("Kasbon baru", row.newAdvanceAmount)}
            ${locked ? "" : `<td><input type="text" maxlength="300" data-note aria-label="Catatan untuk ${name}" placeholder="Opsional" value="${escape(row.adjustmentNote)}"></td>`}</tr>`;
        }).join("")}</tbody>
        <tfoot><tr><th scope="row">Total semua karyawan</th><td data-total-bonus></td><td data-total-advance></td>${locked ? "" : "<td></td>"}</tr></tfoot>
      </table></div>
      <p data-empty hidden>Tidak ada karyawan yang sesuai.</p>
      <div class="payroll-table-foot"><span data-count aria-live="polite"></span>
        <button id="save-adjustment" class="btn btn-primary btn-sm payroll-save-attendance-btn" type="submit" aria-live="polite" aria-busy="false" disabled><span class="payroll-save-spinner" aria-hidden="true"></span><span data-adjust-label>Simpan penyesuaian</span></button>
      </div>
    </form>
  </section>`;
}

export function bindAdjustments(workspace, rows, locked) {
  const form = workspace.querySelector("#payroll-adjustment-form");
  const search = workspace.querySelector("#adjust-search");
  const save = form.querySelector("#save-adjustment");
  const items = [...form.querySelectorAll("[data-adjust-row]")].map((tr, i) => {
    const [bonus, advance] = tr.querySelectorAll("[data-money]");
    return { tr, bonus, advance, note: tr.querySelector("[data-note]"), row: rows[i], original: initial(rows[i]) };
  });

  function update() {
    let totalBonus = 0, totalAdvance = 0, visible = 0, hiddenChanges = 0;
    const entries = [];
    const query = search.value.trim().toLocaleLowerCase("id");
    for (const { tr, bonus, advance, note, row, original } of items) {
      tr.hidden = !row.employeeName.toLocaleLowerCase("id").includes(query);
      if (!tr.hidden) visible++;
      const bonusAmount = amount(bonus.value), advanceAmount = amount(advance.value);
      bonus.setAttribute("aria-invalid", String(bonusAmount === null));
      advance.setAttribute("aria-invalid", String(advanceAmount === null));
      totalBonus += bonusAmount ?? 0;
      totalAdvance += advanceAmount ?? 0;
      const text = note?.value ?? original.note;
      const changed = !locked && (bonusAmount !== original.bonusAmount ||
        advanceAmount !== original.advanceAmount || text !== original.note);
      tr.classList.toggle("is-edited", changed);
      if (changed) {
        if (tr.hidden) hiddenChanges++;
        entries.push({ employeeId: row.employeeId, bonusAmount, advanceAmount, note: text, original });
      }
    }
    const invalid = entries.some(e => e.bonusAmount === null || e.advanceAmount === null);
    form.querySelector("[data-total-bonus]").textContent = invalid ? "—" : format(totalBonus);
    form.querySelector("[data-total-advance]").textContent = invalid ? "—" : format(totalAdvance);
    form.querySelector("[data-empty]").hidden = visible > 0;
    form.querySelector("[data-count]").textContent = visible + " dari " + items.length + " karyawan · " +
      (locked ? "Periode terkunci" : entries.length + " perubahan") +
      (hiddenChanges ? " (" + hiddenChanges + " tersembunyi)" : "") +
      (invalid ? " · Isi rupiah bulat 0–1.000.000.000" : "");
    save.disabled = invalid || !entries.length || save.classList.contains("is-saving");
    return { entries, hiddenChanges };
  }

  form.addEventListener("beforeinput", event => {
    if (event.target.matches("[data-money]") && event.inputType === "insertText" &&
        event.data && /\D/.test(event.data)) event.preventDefault();
  });
  form.addEventListener("input", event => {
    const input = event.target;
    if (input.matches("[data-money]")) {
      const digits = input.value.slice(0, input.selectionStart).replace(/\D/g, "").length;
      const raw = event.inputType?.startsWith("delete") || /^\d$/.test(event.data || "")
        ? input.value.replaceAll(".", "") : input.value;
      const value = amount(raw);
      if (value !== null) {
        input.value = format(value);
        let pos = 0, count = 0;
        while (pos < input.value.length && count < digits) {
          if (input.value[pos++] !== ".") count++;
        }
        input.setSelectionRange(pos, pos);
      }
    }
    update();
  });
  form.addEventListener("focusin", e => {
    if (e.target.matches("[data-money]") && e.target.value === "0") e.target.select();
  });
  search.addEventListener("input", update);
  update();
  return update;
}

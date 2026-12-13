import { renderPayrollLogin, payrollApi } from "../api/payroll-client.js?v=20261212-payroll-session-v3";

const pageRoot = () => document.querySelector("#page-content");
const cash = value => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
const htmlEscape = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const weekStart = value => {
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() - date.getDay());
  return date.toISOString().slice(0, 10);
};
const addDays = (value, count) => {
  const date = new Date(value + "T12:00:00");
  date.setDate(date.getDate() + count);
  return date.toISOString().slice(0, 10);
};
const dateText = value => value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value + "T12:00:00")) : "—";
let view = "attendance";
let selectedDate = today();
let currentData = null;
let sessionExpiryTimer = null;
const PAYROLL_CACHE_TTL_MS = 120000;
const payrollViewCache = new Map();
let payrollCacheRevision = 0;
window.addEventListener("payroll-session-expired", () => {
  window.clearTimeout(sessionExpiryTimer);
  clearPayrollCache();
  renderPayrollPage();
});

export function renderPayrollPage() {
  const root = pageRoot();
  if (!root) return;
  if (!payrollApi.hasSession()) {
    window.clearTimeout(sessionExpiryTimer);
    clearPayrollCache();
    root.innerHTML = renderPayrollLogin();
    root.querySelector("#payroll-login-form").addEventListener("submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button[type=submit]");
      const error = form.querySelector("#payroll-login-error");
      button.disabled = true;
      error.textContent = "";
      try {
        await payrollApi.login(form.querySelector("#payroll-username").value, form.querySelector("#payroll-password").value);
        clearPayrollCache();
        renderPayrollPage();
      } catch (failure) {
        error.textContent = failure.message || "Login gagal.";
        button.disabled = false;
      }
    });
    return;
  }
  renderShell(root);
  loadView(root);
}

function renderShell(root) {
  window.clearTimeout(sessionExpiryTimer);
  const expiryDelay = Math.max(0, payrollApi.sessionExpiresAt() - Date.now());
  sessionExpiryTimer = window.setTimeout(() => {
    payrollApi.clearSession();
    renderPayrollPage();
  }, expiryDelay);
  root.innerHTML = '<section class="page-heading payroll-heading"><div><p class="eyebrow">Administrasi internal</p><h2>Absensi & Penggajian</h2><p class="page-description">Catat kehadiran, tinjau upah mingguan, dan simpan status pembayaran.</p></div><div class="payroll-heading-actions"><span>Sesi admin · 10 menit</span><button class="btn btn-light" data-logout type="button">Keluar</button></div></section>' +
    '<div class="payroll-notice"><strong>Periode Minggu–Sabtu.</strong> Pembayaran dicatat setelah benar-benar dilakukan.</div>' +
    '<div class="payroll-tabs" role="tablist"><button type="button" data-view="attendance">Absensi & Penggajian</button><button type="button" data-view="employees">Data Karyawan</button></div>' +
    '<div id="payroll-feedback" role="status" aria-live="polite"></div><div class="payroll-cache-toolbar"><span id="payroll-cache-status" aria-live="polite">Data belum dimuat</span><button class="btn btn-light btn-sm" data-refresh-current type="button">↻ Refresh</button></div><section id="payroll-workspace"></section>';
  root.querySelectorAll("[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
    button.addEventListener("click", () => { view = button.dataset.view; renderPayrollPage(); });
  });
  root.querySelector("[data-refresh-current]").addEventListener("click", () => loadView(root, { force: true }));
  root.querySelector("[data-logout]").addEventListener("click", async () => {
    window.clearTimeout(sessionExpiryTimer);
    clearPayrollCache();
    await payrollApi.logout();
    renderPayrollPage();
  });
}

function payrollCacheKey() {
  if (view === "employees") return "employees:all";
  if (view === "attendance") return "attendance-page:" + selectedDate;
}

function clearPayrollCache() {
  payrollViewCache.clear();
  currentData = null;
  payrollCacheRevision++;
}

function renderCurrentView(workspace) {
  if (view === "employees") showEmployees(workspace);
  else showAttendance(workspace);
}

function setPayrollCacheStatus(message, updatedAt) {
  const status = pageRoot() && pageRoot().querySelector("#payroll-cache-status");
  if (!status) return;
  const time = updatedAt ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(updatedAt)) : "";
  status.textContent = message + (time ? " · " + time : "");
}

async function fetchCurrentView() {
  if (view === "employees") return payrollApi.listEmployees(true);
  const start = weekStart(selectedDate);
  const results = await Promise.all([
    payrollApi.getAttendance(selectedDate),
    payrollApi.getSummary(start),
    payrollApi.listEmployees(false)
  ]);
  return { attendance: results[0], summary: results[1], employees: results[2].employees || [] };
}

async function loadView(root, options = {}) {
  const workspace = root.querySelector("#payroll-workspace");
  const key = payrollCacheKey();
  const revision = payrollCacheRevision;
  const cached = payrollViewCache.get(key);
  if (cached) {
    currentData = cached.data;
    renderCurrentView(workspace);
    const age = Date.now() - cached.updatedAt;
    if (!options.force && age < PAYROLL_CACHE_TTL_MS) {
      setPayrollCacheStatus("Cache data", cached.updatedAt);
      return;
    }
    setPayrollCacheStatus("Memperbarui data", cached.updatedAt);
  } else {
    workspace.innerHTML = '<div class="payroll-loading">Memuat data Payroll…</div>';
    setPayrollCacheStatus("Memuat data terbaru");
  }

  try {
    const data = await fetchCurrentView();
    const updatedAt = Date.now();
    if (revision !== payrollCacheRevision) return;
    payrollViewCache.set(key, { data, updatedAt });
    if (payrollCacheKey() !== key) return;
    currentData = data;
    renderCurrentView(workspace);
    setPayrollCacheStatus("Data terbaru", updatedAt);
  } catch (error) {
    if (error.code === "SESSION_EXPIRED" || error.code === "SESSION_REQUIRED") {
      payrollApi.clearSession();
      clearPayrollCache();
      renderPayrollPage();
      return;
    }
    if (payrollCacheKey() !== key) return;
    if (cached) {
      currentData = cached.data;
      renderCurrentView(workspace);
      setPayrollCacheStatus("Refresh gagal · memakai cache terakhir", cached.updatedAt);
      say(error.message, "error");
      return;
    }
    workspace.innerHTML = '<div class="payroll-error">' + htmlEscape(error.message) + '</div><button class="btn btn-light" data-retry type="button">Coba lagi</button>';
    setPayrollCacheStatus("Data belum tersedia");
    workspace.querySelector("[data-retry]").addEventListener("click", () => loadView(root, { force: true }));
  }
}

function say(message, kind) {
  const box = pageRoot() && pageRoot().querySelector("#payroll-feedback");
  if (!box) return;
  box.textContent = message;
  box.className = "payroll-feedback " + (kind || "info");
}

function showEmployees(workspace) {
  const list = currentData.employees || [];
  workspace.innerHTML = '<div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Data Karyawan</h3><p>Upah ditetapkan per hari. Karyawan nonaktif tetap tersimpan untuk riwayat.</p></div></div>' +
    '<form id="employee-form" class="payroll-form-grid"><input type="hidden" id="emp-id">' +
    '<label>Nama karyawan<input id="emp-name" maxlength="120" required></label><label>No. HP<input id="emp-phone" maxlength="40" type="tel"></label>' +
    '<label>Alamat<input id="emp-address" maxlength="300"></label><label>Upah per hari<input id="emp-wage" type="number" min="1" step="1" required></label>' +
    '<label>Tanggal mulai<input id="emp-start" type="date" value="' + today() + '" required></label><div class="payroll-form-actions"><button class="btn btn-primary" type="submit">Simpan Karyawan</button><button class="btn btn-light" id="emp-clear" type="button">Karyawan Baru</button></div></form>' +
    '<div class="payroll-table-wrap"><table class="payroll-table"><thead><tr><th>Karyawan</th><th>Kontak</th><th>Tanggal Mulai</th><th>Upah / Hari</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
    (list.length ? list.map(employee => '<tr><td><strong>' + htmlEscape(employee.name) + '</strong><small>' + htmlEscape(employee.employeeId) + '</small></td><td>' + htmlEscape(employee.phone || "—") + '<small>' + htmlEscape(employee.address || "") + '</small></td><td>' + dateText(employee.startDate) + '</td><td>' + cash(employee.dailyWage) + '</td><td><span class="payroll-status ' + (employee.status === "ACTIVE" ? "is-ready" : "is-muted") + '">' + (employee.status === "ACTIVE" ? "Aktif" : "Nonaktif") + '</span></td><td class="payroll-row-actions">' +
      '<button class="btn btn-light btn-sm" data-edit="' + htmlEscape(employee.employeeId) + '" type="button">Edit</button>' +
      (employee.status === "ACTIVE" ? '<button class="btn btn-danger btn-sm" data-deactivate="' + htmlEscape(employee.employeeId) + '" type="button">Nonaktifkan</button>' : "") + '</td></tr>').join("") : '<tr><td colspan="6" class="payroll-empty">Belum ada karyawan. Tambahkan karyawan di formulir ini.</td></tr>') +
    '</tbody></table></div></div>';
  workspace.querySelector("#employee-form").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      await payrollApi.saveEmployee({
        employeeId: form.querySelector("#emp-id").value || undefined,
        name: form.querySelector("#emp-name").value,
        phone: form.querySelector("#emp-phone").value,
        address: form.querySelector("#emp-address").value,
        dailyWage: Number(form.querySelector("#emp-wage").value),
        startDate: form.querySelector("#emp-start").value,
        status: "ACTIVE"
      });
      say("Data karyawan tersimpan.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); button.disabled = false; }
  });
  workspace.querySelector("#emp-clear").addEventListener("click", () => showEmployees(workspace));
  workspace.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => {
    const employee = list.find(item => item.employeeId === button.dataset.edit);
    if (!employee) return;
    workspace.querySelector("#emp-id").value = employee.employeeId;
    workspace.querySelector("#emp-name").value = employee.name;
    workspace.querySelector("#emp-phone").value = employee.phone || "";
    workspace.querySelector("#emp-address").value = employee.address || "";
    workspace.querySelector("#emp-wage").value = employee.dailyWage;
    workspace.querySelector("#emp-start").value = employee.startDate;
    workspace.querySelector("#emp-name").focus();
  }));
  workspace.querySelectorAll("[data-deactivate]").forEach(button => button.addEventListener("click", async () => {
    const employee = list.find(item => item.employeeId === button.dataset.deactivate);
    if (!employee || !confirm("Nonaktifkan " + employee.name + "? Riwayatnya tetap disimpan.")) return;
    try {
      await payrollApi.deactivateEmployee(employee.employeeId);
      say("Karyawan dinonaktifkan.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); }
  }));
}

function showAttendance(workspace) {
  const data = currentData || { rows: [], editable: true };
  const start = data.weekStart || weekStart(selectedDate);
  const locked = !data.editable;
  workspace.innerHTML = '<div class="payroll-toolbar"><label class="payroll-date">Tanggal<input id="attendance-date" type="date" value="' + htmlEscape(data.date || selectedDate) + '"></label><span>Periode ' + dateText(start) + ' – ' + dateText(addDays(start, 6)) + ' · ' + (locked ? "Sudah final" : "Dapat diedit") + '</span><button id="mark-all-present" class="btn btn-light" type="button" ' + (locked ? "disabled" : "") + '>Tandai semua hadir</button><button id="save-attendance" class="btn btn-primary" type="button" ' + (locked ? "disabled" : "") + '>Simpan Absensi</button></div>' +
    '<div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Absensi Harian</h3><p>Centang hadir penuh atau hadir ½ hari. Tanpa centang berarti tidak hadir. Jam menggunakan kelipatan 0,25.</p></div><input id="attendance-search" class="payroll-search" type="search" placeholder="Cari nama karyawan…" aria-label="Cari karyawan"></div><div class="payroll-table-wrap"><table class="payroll-table"><thead><tr><th>Karyawan</th><th>Kehadiran</th><th>Keterangan</th><th>Terlambat (jam)</th><th>Lembur (jam)</th><th>Upah hari ini</th><th>Catatan</th></tr></thead><tbody>' +
    (data.rows.length ? data.rows.map(row => {
      const full = row.status === "FULL_DAY";
      const half = row.status === "HALF_DAY";
      const statusText = full ? "Hadir penuh" : half ? "Hadir ½ hari" : row.status === "ABSENT" ? "Tidak hadir" : "Belum dicatat";
      const statusClass = full || half ? "is-ready" : row.status === "ABSENT" ? "is-muted" : "is-review";
      return '<tr data-att-row="' + htmlEscape(row.employeeId) + '" data-original-status="' + htmlEscape(row.status) + '" data-wage="' + Number(row.dailyWage || 0) + '">' +
        '<td><strong>' + htmlEscape(row.name) + '</strong><small>Upah harian ' + cash(row.dailyWage) + '</small></td>' +
        '<td><div class="payroll-attendance-options"><label><input class="att-full" type="checkbox" ' + (full ? "checked" : "") + (locked ? " disabled" : "") + ' aria-label="' + htmlEscape(row.name) + ' hadir penuh"> Penuh</label><label><input class="att-half" type="checkbox" ' + (half ? "checked" : "") + (locked ? " disabled" : "") + ' aria-label="' + htmlEscape(row.name) + ' hadir setengah hari"> ½ hari</label></div></td>' +
        '<td><span class="payroll-status ' + statusClass + '" data-att-status>' + statusText + '</span></td>' +
        '<td><input class="att-late" type="number" min="0" max="8" step="0.25" value="' + Number(row.lateHours || 0) + '"' + (locked || (!full && !half) ? " disabled" : "") + ' aria-label="Jam terlambat ' + htmlEscape(row.name) + '"></td>' +
        '<td><input class="att-overtime" type="number" min="0" max="24" step="0.25" value="' + Number(row.overtimeHours || 0) + '"' + (locked || (!full && !half) ? " disabled" : "") + ' aria-label="Jam lembur ' + htmlEscape(row.name) + '"></td>' +
        '<td class="payroll-day-pay" data-att-pay>' + (row.status === "UNRECORDED" ? "—" : cash(row.status === "ABSENT" ? 0 : (Number(row.dailyWage || 0) * (full ? 1 : 0.5)) - Number(row.lateHours || 0) * 10000 + Number(row.overtimeHours || 0) * 20000)) + '</td>' +
        '<td><input class="att-note" maxlength="300" value="' + htmlEscape(row.note || "") + '"' + (locked ? " disabled" : "") + ' aria-label="Catatan ' + htmlEscape(row.name) + '"></td></tr>';
    }).join("") : '<tr><td colspan="7" class="payroll-empty">Belum ada karyawan aktif pada tanggal ini.</td></tr>') +
    '</tbody></table></div></div>';

  const updateRow = row => {
    const full = row.querySelector(".att-full");
    const half = row.querySelector(".att-half");
    const late = row.querySelector(".att-late");
    const overtime = row.querySelector(".att-overtime");
    const isFull = full.checked;
    const isHalf = half.checked;
    const present = isFull || isHalf;
    const originalStatus = row.dataset.originalStatus;
    const statusText = row.querySelector("[data-att-status]");
    if (present) {
      statusText.textContent = isFull ? "Hadir penuh" : "Hadir ½ hari";
      statusText.className = "payroll-status is-ready";
    } else if (originalStatus === "UNRECORDED" && row.dataset.touched !== "true") {
      statusText.textContent = "Belum dicatat";
      statusText.className = "payroll-status is-review";
    } else {
      statusText.textContent = "Tidak hadir";
      statusText.className = "payroll-status is-muted";
    }
    const disabled = locked || !present;
    late.disabled = disabled;
    overtime.disabled = disabled;
    if (!present) {
      late.value = "0";
      overtime.value = "0";
    }
    const wage = Number(row.dataset.wage || 0);
    const hoursPay = Number(overtime.value || 0) * 20000;
    const lateCut = Number(late.value || 0) * 10000;
    const basePay = wage * (isFull ? 1 : isHalf ? 0.5 : 0);
    row.querySelector("[data-att-pay]").textContent = originalStatus === "UNRECORDED" && !row.dataset.touched && !present ? "—" : cash(Math.max(0, basePay + hoursPay - lateCut));
  };

  workspace.querySelector("#attendance-date").addEventListener("change", async event => {
    selectedDate = event.target.value || today();
    await loadView(pageRoot());
  });
  workspace.querySelector("#attendance-search").addEventListener("input", event => {
    const query = event.target.value.trim().toLocaleLowerCase("id");
    workspace.querySelectorAll("[data-att-row]").forEach(row => {
      row.hidden = !row.querySelector("td strong").textContent.toLocaleLowerCase("id").includes(query);
    });
  });
  workspace.querySelectorAll("[data-att-row]").forEach(row => {
    const full = row.querySelector(".att-full");
    const half = row.querySelector(".att-half");
    [full, half].forEach(input => input.addEventListener("change", event => {
      row.dataset.touched = "true";
      if (event.target.checked) (event.target === full ? half : full).checked = false;
      updateRow(row);
    }));
    row.querySelectorAll(".att-late,.att-overtime").forEach(input => input.addEventListener("input", () => updateRow(row)));
    updateRow(row);
  });
  workspace.querySelector("#mark-all-present").addEventListener("click", () => {
    workspace.querySelectorAll("[data-att-row]").forEach(row => {
      row.dataset.touched = "true";
      row.querySelector(".att-full").checked = true;
      row.querySelector(".att-half").checked = false;
      updateRow(row);
    });
  });
  workspace.querySelector("#save-attendance").addEventListener("click", async () => {
    const rows = [...workspace.querySelectorAll("[data-att-row]")];
    const firstTimeAbsentCount = rows.filter(row => row.dataset.originalStatus === "UNRECORDED" && !row.querySelector(".att-full").checked && !row.querySelector(".att-half").checked).length;
    if (firstTimeAbsentCount && !confirm(firstTimeAbsentCount + " karyawan belum ditandai hadir. Baris tanpa centang akan dicatat sebagai tidak hadir. Lanjutkan?")) return;
    const entries = rows.map(row => {
      const full = row.querySelector(".att-full").checked;
      const half = row.querySelector(".att-half").checked;
      return {
        employeeId: row.dataset.attRow,
        status: full ? "FULL_DAY" : half ? "HALF_DAY" : "ABSENT",
        lateHours: Number(row.querySelector(".att-late").value || 0),
        overtimeHours: Number(row.querySelector(".att-overtime").value || 0),
        note: row.querySelector(".att-note").value
      };
    });
    const button = workspace.querySelector("#save-attendance");
    button.disabled = true;
    try {
      await payrollApi.saveAttendance(selectedDate, entries);
      say("Absensi tersimpan.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); button.disabled = false; }
  });
}
function showSummary(workspace) {
  const data = currentData || { rows: [], period: {}, policyReady: false };
  const period = data.period || {};
  const finalized = period.status === "FINALIZED" || period.status === "PAID";
  workspace.innerHTML = '<div class="payroll-toolbar"><label class="payroll-date">Tanggal dalam periode<input id="period-date" type="date" value="' + selectedDate + '"></label><span>Minggu ' + dateText(period.weekStart || weekStart(selectedDate)) + ' – Sabtu ' + dateText(period.weekEnd || addDays(weekStart(selectedDate), 6)) + '</span><button id="refresh-summary" type="button" class="btn btn-light">Muat ulang</button></div>' +
    '<div class="payroll-metrics"><article><span>Karyawan</span><strong>' + data.rows.length + '</strong></article><article><span>Absensi belum lengkap</span><strong>' + Number(data.missingAttendanceCount || 0) + '</strong></article><article><span>Total gaji bersih</span><strong>' + cash(data.totalNetPay) + '</strong></article><article><span>Status periode</span><strong>' + (period.status === "PAID" ? "Dibayar" : finalized ? "Final" : "Draft") + '</strong></article></div>' +
    (!data.policyReady && !finalized ? '<div class="payroll-warning">Finalisasi terkunci sampai PAYROLL_MAX_DEDUCTION_PERCENT ditetapkan owner.</div>' : "") +
    '<div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Ringkasan Gaji Mingguan</h3><p>Bonus dan kasbon dapat dicatat sebelum periode difinalkan.</p></div><button id="finalize-payroll" type="button" class="btn btn-primary" ' + (finalized || !data.rows.length || !data.policyReady || Number(data.missingAttendanceCount || 0) ? "disabled" : "") + '>Finalisasi Periode</button></div><div class="payroll-table-wrap"><table class="payroll-table payroll-summary-table"><thead><tr><th>Karyawan</th><th>Kehadiran</th><th>Terlambat</th><th>Lembur</th><th>Bonus</th><th>Kasbon baru</th><th>Saldo kasbon</th><th>Gaji bersih</th><th>Status / Aksi</th></tr></thead><tbody>' +
    (data.rows.length ? data.rows.map(row => '<tr data-pay-row="' + htmlEscape(row.employeeId) + '"><td><strong>' + htmlEscape(row.employeeName) + '</strong><small>' + htmlEscape(row.employeeId) + ' · Upah ' + cash(row.dailyWage) + '/hari</small></td><td>' + Number(row.fullDays || 0) + ' penuh · ' + Number(row.halfDays || 0) + ' ½ · ' + Number(row.absentDays || 0) + ' absen' + (row.missingDates && row.missingDates.length ? '<small class="payroll-review-text">Belum dicatat: ' + row.missingDates.map(dateText).join(", ") + '</small>' : "") + '</td><td>' + Number(row.lateHours || 0) + ' jam<small>−' + cash(row.lateDeduction) + '</small></td><td>' + Number(row.overtimeHours || 0) + ' jam<small>+' + cash(row.overtimePay) + '</small></td><td><input class="pay-bonus" type="number" min="0" step="1" value="' + Number(row.bonusAmount || 0) + '" ' + (finalized ? "disabled" : "") + '></td><td><input class="pay-advance" type="number" min="0" step="1" value="' + Number(row.newAdvanceAmount || 0) + '" ' + (finalized ? "disabled" : "") + '></td><td>' + cash(row.advanceTotalDue) + '<small>Potong ' + cash(row.advanceDeducted) + ' · Sisa ' + cash(row.closingAdvanceBalance) + '</small></td><td><strong>' + cash(row.netPay) + '</strong><small>Potongan ' + cash(row.totalDeductions) + '</small></td><td><span class="payroll-status ' + (row.reviewStatus === "READY" ? "is-ready" : "is-review") + '">' + (row.paymentStatus === "PAID" ? "Sudah dibayar" : row.reviewStatus === "READY" ? "Siap" : "Perlu ditinjau") + '</span><div class="payroll-row-actions">' +
      (finalized ? (row.paymentStatus !== "PAID" ? '<button class="btn btn-primary btn-sm" data-pay="' + htmlEscape(row.employeeId) + '" type="button">Catat bayar</button>' : "") + '<button class="btn btn-light btn-sm" data-whatsapp="' + htmlEscape(row.employeeId) + '" type="button">WhatsApp</button><button class="btn btn-light btn-sm" data-slip="' + htmlEscape(row.employeeId) + '" type="button">Cetak Slip</button>' : '<button class="btn btn-light btn-sm" data-adjust="' + htmlEscape(row.employeeId) + '" type="button">Simpan bonus/kasbon</button>') +
      '</div>' + (row.reviewReason ? '<small class="payroll-review-text">' + htmlEscape(row.reviewReason) + '</small>' : "") + '</td></tr>').join("") : '<tr><td colspan="9" class="payroll-empty">Belum ada karyawan pada periode ini.</td></tr>') +
    '</tbody></table></div></div>';
  workspace.querySelector("#period-date").addEventListener("change", async event => { selectedDate = event.target.value || today(); await loadView(pageRoot()); });
  workspace.querySelector("#refresh-summary").addEventListener("click", () => loadView(pageRoot(), { force: true }));
  workspace.querySelectorAll("[data-adjust]").forEach(button => button.addEventListener("click", async () => {
    const row = workspace.querySelector('[data-pay-row="' + CSS.escape(button.dataset.adjust) + '"]');
    try {
      await payrollApi.saveAdjustment(period.weekStart, button.dataset.adjust, Number(row.querySelector(".pay-bonus").value || 0), Number(row.querySelector(".pay-advance").value || 0));
      say("Bonus dan kasbon tersimpan.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); }
  }));
  workspace.querySelector("#finalize-payroll").addEventListener("click", async () => {
    if (!confirm("Finalisasikan periode ini? Absensi dan penyesuaian akan terkunci.")) return;
    try {
      await payrollApi.finalize(period.weekStart);
      say("Periode berhasil difinalisasi.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); }
  });
  workspace.querySelectorAll("[data-pay]").forEach(button => button.addEventListener("click", async () => {
    const row = data.rows.find(item => item.employeeId === button.dataset.pay);
    if (!row || !confirm("Catat pembayaran penuh " + cash(row.netPay) + " untuk " + row.employeeName + "?")) return;
    const method = prompt("Metode: ketik CASH atau BANK_TRANSFER", "CASH");
    if (!method) return;
    try {
      await payrollApi.recordPayment(period.weekStart, row.employeeId, row.netPay, method.toUpperCase());
      say("Pembayaran dicatat.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); }
  }));
  workspace.querySelectorAll("[data-whatsapp]").forEach(button => button.addEventListener("click", () => {
    const row = data.rows.find(item => item.employeeId === button.dataset.whatsapp);
    if (row) shareSlipWhatsApp(row, period);
  }));
  workspace.querySelectorAll("[data-slip]").forEach(button => button.addEventListener("click", () => {
    const row = data.rows.find(item => item.employeeId === button.dataset.slip);
    if (row) printPayrollSlip(row, period);
  }));
}

function slipLines(row, period) {
  const lines = [
    "SLIP GAJI MINGGUAN — TB NUSANTARA",
    "Karyawan: " + row.employeeName,
    "Periode: " + dateText(period.weekStart) + " s.d. " + dateText(period.weekEnd),
    "Hadir penuh: " + row.fullDays + " hari; hadir ½ hari: " + row.halfDays + "; tidak hadir: " + row.absentDays,
    "Upah pokok: " + cash(row.basePay),
    "Potongan terlambat: " + cash(row.lateDeduction) + " (" + row.lateHours + " jam)",
    "Upah lembur: " + cash(row.overtimePay) + " (" + row.overtimeHours + " jam)",
    "Bonus: " + cash(row.bonusAmount),
    "Kasbon dipotong: " + cash(row.advanceDeducted),
    "Sisa kasbon: " + cash(row.closingAdvanceBalance),
    "JUMLAH DIBAYARKAN: " + cash(row.netPay),
    "Status: " + (row.paymentStatus === "PAID" ? "Sudah dibayar" : "Belum dibayar")
  ];
  return lines;
}

function shareSlipWhatsApp(row, period) {
  const text = slipLines(row, period).join("\n");
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}

function printPayrollSlip(row, period) {
  const lines = slipLines(row, period);
  const existing = document.querySelector("#payroll-slip-print");
  if (existing) existing.remove();
  const section = document.createElement("section");
  section.id = "payroll-slip-print";
  section.innerHTML = "<h2>TB NUSANTARA</h2><h3>SLIP GAJI MINGGUAN</h3><p>" + htmlEscape(row.employeeName) + " · " + htmlEscape(row.employeeId) + "</p><p>" + dateText(period.weekStart) + " s.d. " + dateText(period.weekEnd) + "</p><pre>" + htmlEscape(lines.slice(3).join("\n")) + "</pre>";
  document.body.appendChild(section);
  window.setTimeout(() => window.print(), 300);
  window.addEventListener("afterprint", () => section.remove(), { once: true });
}

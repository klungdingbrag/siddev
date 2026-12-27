import { adjustmentPanel, bindAdjustments } from "./payroll-adjustments.js?v=payroll-session-v6c";
import { renderPayrollLogin, payrollApi } from "../api/payroll-client.js?v=payroll-attendance-v6d";

const pageRoot = () => document.querySelector("#page-content");
const cash = value => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(Number(value || 0));
const htmlEscape = value => String(value == null ? "" : value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
function bindPayrollEvent(element, eventName, handler) {
  if (!element) {
    console.error("[Payroll] Elemen UI tidak ditemukan saat memasang event.");
    return;
  }
  element.addEventListener(eventName, handler);
}
// Business dates are WIB. Calendar arithmetic uses UTC dates without local offsets.
const payrollZone = "Asia/Jakarta";
const businessDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: payrollZone, year: "numeric", month: "2-digit", day: "2-digit"
});
const today = () => {
  const parts = businessDay.formatToParts(new Date());
  return ["year", "month", "day"].map(type => parts.find(part => part.type === type).value).join("-");
};
const calendarDate = value => new Date(value + "T00:00:00Z");
const addDays = (value, count) => {
  const date = calendarDate(value);
  date.setUTCDate(date.getUTCDate() + count);
  return date.toISOString().slice(0, 10);
};
const weekStart = value => addDays(value, -calendarDate(value).getUTCDay());
const dateText = value => value ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "UTC" }).format(calendarDate(value)) : "—";
let view = "attendance";
let selectedDate = today();
let currentData = null;
let sessionExpiryTimer = null;
const onPayrollPage = () => window.location.hash === "#payroll";
function stopExpiryTimer() {
  window.clearTimeout(sessionExpiryTimer);
  sessionExpiryTimer = null;
}
let attendanceSaveNoticeTimer = null;
const PAYROLL_CACHE_TTL_MS = 120000;
const payrollViewCache = new Map();
const payrollReads = new Map();
let payrollCacheRevision = 0;
window.addEventListener("payroll-session-expired", () => {
  stopExpiryTimer();
  clearPayrollCache();
  renderPayrollPage();
});

// Baselines live only as long as the current form. Never persist payroll drafts.
const payrollForms = new WeakMap();
function formValues(form) {
  return JSON.stringify([...form.querySelectorAll("input,textarea")].map(input => [input.id, input.value, input.validity.badInput]));
}
function rememberForm(form) {
  if (form) payrollForms.set(form, formValues(form));
}
function formChanged(form) {
  return !!form && payrollForms.has(form) && payrollForms.get(form) !== formValues(form);
}
function hasPayrollEdits(workspace) {
  if (!workspace) return false;
  return (workspace.dataset.attendanceBaseline !== undefined &&
    workspace.querySelector("#save-attendance") &&
    attendanceFormSnapshot(workspace) !== workspace.dataset.attendanceBaseline) ||
    formChanged(workspace.querySelector("#employee-form")) ||
    formChanged(workspace.querySelector("#payroll-adjustment-form"));
}
async function withPayrollWrite(workspace, write, button) {
  if (workspace.dataset.writing) throw new Error("Penyimpanan sedang berlangsung.");
  let spinner;
  if (button) {
    button.setAttribute("aria-busy", "true");
    spinner = document.createElement("span");
    spinner.textContent = "◌ ";
    spinner.setAttribute("aria-hidden", "true");
    spinner.style.display = "inline-block";
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      spinner.animate?.([{transform:"rotate(0deg)"},{transform:"rotate(360deg)"}], {duration:800,iterations:Infinity});
    button.prepend(spinner);
  }
  workspace.dataset.writing = "1";
  workspace.inert = true;
  try { return await write(); }
  finally {
    if (button) {
      spinner.remove();
      button.removeAttribute("aria-busy");
    }
    delete workspace.dataset.writing;
    workspace.inert = false;
  }
}
function allowDiscard(workspace) {
  if (workspace?.dataset.writing) {
    say("Tunggu sampai penyimpanan selesai.", "info");
    return false;
  }
  return !hasPayrollEdits(workspace) || confirm("Perubahan Payroll belum disimpan. Buang perubahan dan lanjutkan? Pilih Batal untuk tetap mengedit.");
}
export function canLeavePayroll() {
  const workspace = document.querySelector("#payroll-workspace");
  if (!workspace) return true;
  if (!allowDiscard(workspace)) return false;
  pendingPayrollPrint?.();
  stopExpiryTimer();
  return true;
}
window.addEventListener("beforeunload", event => {
  const workspace = document.querySelector("#payroll-workspace");
  if (workspace && (workspace.dataset.writing || hasPayrollEdits(workspace))) {
    event.preventDefault();
    event.returnValue = "";
  }
});

export function renderPayrollPage() {
  const root = pageRoot();
  if (!root || !onPayrollPage()) return;
  if (!payrollApi.hasSession()) {
    stopExpiryTimer();
    clearPayrollCache();
    root.innerHTML = renderPayrollLogin();
    bindPayrollEvent(root.querySelector("#payroll-login-form"), "submit", async event => {
      event.preventDefault();
      const form = event.currentTarget;
      const button = form.querySelector("button[type=submit]");
      const error = form.querySelector("#payroll-login-error");
      if (button.disabled) return;
      const label = button.querySelector("[data-login-label]");
      button.disabled = true;
      button.classList.add("is-saving");
      button.setAttribute("aria-busy", "true");
      form.setAttribute("aria-busy", "true");
      label.textContent = "Memeriksa…";
      const spinner = button.querySelector(".payroll-save-spinner");
      let rotation;
      try {
        if (spinner && !window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) {
          spinner.style.display = "inline-block";
          // Use one rotation timeline. Older browsers keep the shared CSS animation.
          if (typeof spinner.animate === "function") {
            spinner.style.animation = "none";
            rotation = spinner.animate(
              [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
              { duration: 800, iterations: Infinity, easing: "linear" }
            );
          }
        }
      } catch {
        spinner?.style.removeProperty("animation");
      }
      error.textContent = "";
      try {
        const active = () => form.isConnected && onPayrollPage();
        const session = await payrollApi.login(form.querySelector("#payroll-username").value,
          form.querySelector("#payroll-password").value, active);
        if (!session || !active()) return;
        clearPayrollCache();
        renderPayrollPage();
      } catch (failure) {
        error.textContent = failure.message || "Login gagal.";
        button.disabled = false;
        button.classList.remove("is-saving");
        button.setAttribute("aria-busy", "false");
        form.setAttribute("aria-busy", "false");
        label.textContent = "Masuk";
      } finally {
        rotation?.cancel();
        spinner?.style.removeProperty("animation");
        spinner?.style.removeProperty("display");
      }
    });
    return;
  }
  renderShell(root);
  loadView(root);
}

function renderShell(root) {
  stopExpiryTimer();
  const expiryDelay = Math.max(0, payrollApi.sessionExpiresAt() - Date.now());
  const timer = window.setTimeout(() => {
    if (sessionExpiryTimer !== timer) return;
    stopExpiryTimer();
    payrollApi.clearSession();
    clearPayrollCache();
    renderPayrollPage();
  }, expiryDelay);
  sessionExpiryTimer = timer;
  root.innerHTML = '<div class="payroll-cache-toolbar"><span id="payroll-cache-status" data-state="ready" aria-live="polite">Data belum dimuat</span><button class="btn btn-light payroll-refresh-btn" data-refresh-current type="button" aria-live="polite" aria-busy="false"><svg class="payroll-refresh-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/></svg><span data-refresh-label>Refresh data</span></button></div>' +
    '<section class="page-heading payroll-heading"><div><p class="eyebrow">Administrasi internal</p><h2>Absensi & Penggajian</h2><p class="page-description">Catat kehadiran, tinjau upah mingguan, dan simpan status pembayaran.</p></div><div class="payroll-heading-actions"><span>Sesi admin · 10 menit</span><button class="btn btn-light payroll-logout-btn" data-logout type="button" aria-live="polite" aria-busy="false"><svg class="payroll-logout-icon payroll-logout-icon--default" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 17l5-5-5-5"/><path d="M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg><svg class="payroll-logout-icon payroll-logout-icon--loading" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" opacity=".25"/><path d="M21 12a9 9 0 0 0-9-9"/></svg><span data-logout-label>Keluar</span></button></div></section>' +
    '<div class="payroll-notice"><strong>Periode Minggu–Sabtu.</strong> Pembayaran dicatat setelah benar-benar dilakukan.</div>' +
    '<div class="payroll-tabs" role="group" aria-label="Bagian Payroll"><button type="button" data-view="attendance">Absensi & Penggajian</button><button type="button" data-view="employees">Data Karyawan</button></div>' +
    '<div id="payroll-feedback" role="status" aria-live="polite"></div><section id="payroll-workspace"></section>';
  root.querySelectorAll("[data-view]").forEach(button => {
    button.classList.toggle("active", button.dataset.view === view);
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
    button.addEventListener("click", () => {
      if (view === button.dataset.view || !allowDiscard(root.querySelector("#payroll-workspace"))) return;
      view = button.dataset.view; renderPayrollPage(); });
  });
  const refreshButton = root.querySelector("[data-refresh-current]");
  bindPayrollEvent(refreshButton, "click", async () => {
    if (refreshButton.disabled) return;
    const workspace = root.querySelector("#payroll-workspace");
    const resolveConflict = Boolean(workspace.dataset.attendanceConflict);
    if (workspace.dataset.writing || (!resolveConflict && hasPayrollEdits(workspace))) {
      setPayrollCacheStatus("Simpan perubahan sebelum refresh");
      return;
    }
    if (resolveConflict && !confirm("Muat ulang dari Spreadsheet? Jika berhasil, perubahan absensi serta bonus dan kasbon yang belum disimpan akan dibuang.")) return;
    const snapshot = view === "attendance" ? attendanceFormSnapshot(workspace) : null;
    const label = refreshButton.querySelector("[data-refresh-label]");
    refreshButton.disabled = true;
    refreshButton.classList.add("loading");
    refreshButton.setAttribute("aria-busy", "true");
    label.textContent = "Memuat…";
    try {
      await loadView(root, { force: true, preserveAttendance: snapshot,
        discardAdjustmentSnapshot: resolveConflict ? formValues(workspace.querySelector("#payroll-adjustment-form")) : undefined
      });
    } finally {
      refreshButton.disabled = false;
      refreshButton.classList.remove("loading");
      refreshButton.setAttribute("aria-busy", "false");
      label.textContent = "Refresh data";
    }
  });
  const logoutButton = root.querySelector("[data-logout]");
  bindPayrollEvent(logoutButton, "click", async () => {
    if (logoutButton.disabled || !allowDiscard(root.querySelector("#payroll-workspace"))) return;
    const label = logoutButton.querySelector("[data-logout-label]");
    logoutButton.disabled = true;
    logoutButton.classList.add("loading");
    logoutButton.setAttribute("aria-busy", "true");
    label.textContent = "Keluar…";
    clearPayrollCache();
    stopExpiryTimer();
    const workspace = root.querySelector("#payroll-workspace");
    workspace.replaceChildren();
    delete workspace.dataset.attendanceBaseline;
    root.querySelectorAll("[data-view], [data-refresh-current]").forEach(control => { control.disabled = true; });
    try {
      await payrollApi.logout();
      if (logoutButton.isConnected && !payrollApi.hasSession()) renderPayrollPage();
    } catch (error) {
      if (logoutButton.isConnected) renderPayrollPage();
    } finally {
      if (logoutButton.isConnected) {
        logoutButton.disabled = false;
        logoutButton.classList.remove("loading");
        logoutButton.setAttribute("aria-busy", "false");
        label.textContent = "Keluar";
      }
    }
  });
}

function payrollCacheKey() {
  if (view === "employees") return "employees:all";
  if (view === "attendance") return "attendance-week:" + weekStart(selectedDate);
}

function clearPayrollCache() {
  pendingPayrollPrint?.();
  payrollViewCache.clear();
  currentData = null;
  payrollReads.clear();
  payrollCacheRevision++;
}

function renderCurrentView(workspace) {
  delete workspace.dataset.attendanceConflict;
  if (view === "employees") showEmployees(workspace);
  else {
    showAttendance(workspace);
    workspace.dataset.attendanceBaseline = attendanceFormSnapshot(workspace);
  }
}

function setPayrollCacheStatus(message, updatedAt) {
  const status = pageRoot() && pageRoot().querySelector("#payroll-cache-status");
  if (!status) return;
  const time = updatedAt ? new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: payrollZone }).format(new Date(updatedAt)) : "";
  status.textContent = message + (time ? " · " + time + " WIB" : "");
  status.dataset.state = /gagal/i.test(message) ? "error" : /sebelum refresh|belum disimpan/i.test(message) ? "warn" : /memuat|memperbarui/i.test(message) ? "loading" : "ready";
}

// Validate both read paths before replacing the cache or rendering editable rows.
function requirePayrollData(valid, section) {
  if (!valid) throw new Error("Data " + section + " tidak lengkap atau tidak sesuai periode. Silakan coba lagi.");
}

function checkPayrollRows(rows, section, nameField, numericFields) {
  requirePayrollData(Array.isArray(rows), section);
  const ids = new Set();
  for (const row of rows) {
    requirePayrollData(typeof row?.employeeId === "string" && row.employeeId.trim() &&
      !ids.has(row.employeeId) && typeof row[nameField] === "string" && row[nameField].trim() &&
      numericFields.every(field => Number.isFinite(row[field])), section);
    ids.add(row.employeeId);
  }
  return ids;
}

function checkedPayrollWeek(days, summary, dates) {
  const start = dates[0];
  const period = summary?.period;
  requirePayrollData(period?.weekStart === start && period.weekEnd === dates[6] &&
    ["DRAFT", "FINALIZED", "PAID"].includes(period.status) &&
    typeof summary.policyReady === "boolean" && Number.isInteger(summary.missingAttendanceCount) &&
    summary.missingAttendanceCount >= 0 && Number.isFinite(summary.totalNetPay), "periode gaji");
  const draft = period.status === "DRAFT";
  const ids = checkPayrollRows(summary.rows, "rekap gaji", "employeeName", [
    "dailyWage", "fullDays", "halfDays", "absentDays", "lateHours", "overtimeHours",
    "basePay", "lateDeduction", "overtimePay", "bonusAmount", "openingAdvanceBalance",
    "newAdvanceAmount", "advanceTotalDue", "advanceDeducted", "closingAdvanceBalance",
    "grossBeforeDeductions", "totalDeductions", "netPay"
  ]);
  requirePayrollData((draft || ids.size > 0) && summary.rows.every(row =>
    ["PAID", "UNPAID"].includes(row.paymentStatus) &&
    (draft ? ["READY", "REVIEW_REQUIRED"].includes(row.reviewStatus) && Array.isArray(row.missingDates)
      : row.reviewStatus === "FINALIZED")) &&
    summary.rows.reduce((sum, row) => sum + row.netPay, 0) === summary.totalNetPay, "rekap gaji");

  requirePayrollData(Array.isArray(days) && days.length === dates.length, "absensi mingguan");
  const attendanceByDate = {};
  const seen = new Map();
  for (const day of days) {
    requirePayrollData(dates.includes(day?.date) && !attendanceByDate[day.date] &&
      day.weekStart === start && day.periodStatus === period.status && day.editable === draft, "tanggal absensi");
    checkPayrollRows(day.rows, "absensi harian", "name", ["dailyWage", "lateHours", "overtimeHours"]);
    for (const row of day.rows) {
      requirePayrollData(["FULL_DAY", "HALF_DAY", "ABSENT", "UNRECORDED"].includes(row.status), "status absensi");
      const counts = seen.get(row.employeeId) || { FULL_DAY: 0, HALF_DAY: 0, ABSENT: 0, UNRECORDED: 0 };
      counts[row.status]++;
      seen.set(row.employeeId, counts);
    }
    attendanceByDate[day.date] = day;
  }
  // Final details are historical snapshots. Only drafts follow the current employee roster.
  if (draft) requirePayrollData(seen.size === ids.size && summary.rows.every(row => {
    const counts = seen.get(row.employeeId);
    return counts && counts.FULL_DAY === row.fullDays && counts.HALF_DAY === row.halfDays &&
      counts.ABSENT === row.absentDays && counts.UNRECORDED === row.missingDates.length;
  }), "rekap kehadiran");
  return { attendanceByDate, summary };
}

async function fetchCurrentView() {
  if (view === "employees") {
    const data = await payrollApi.listEmployees(true);
    checkPayrollRows(data?.employees, "karyawan", "name", ["dailyWage"]);
    requirePayrollData(data.employees.every(row => ["ACTIVE", "INACTIVE"].includes(row.status) &&
      typeof row.startDate === "string" && row.startDate), "profil karyawan");
    return data;
  }
  const start = weekStart(selectedDate);
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  const attendancePromise = payrollApi.getAttendanceWeek(start).then(result => {
    requirePayrollData(result?.weekStart === start && result.weekEnd === weekDates[6], "absensi mingguan");
    return result.days;
  }).catch(async error => {
    if (error.code !== "ACTION_NOT_ALLOWED") throw error;
    return Promise.all(weekDates.map(date => payrollApi.getAttendance(date)));
  });
  const [days, summary] = await Promise.all([attendancePromise, payrollApi.getSummary(start)]);
  return checkedPayrollWeek(days, summary, weekDates);
}

async function loadView(root, options = {}) {
  const workspace = root?.querySelector("#payroll-workspace");
  if (!workspace) return;
  const key = payrollCacheKey();
  const revision = payrollCacheRevision;
  const cached = payrollViewCache.get(key);
  const pending = payrollReads.get(key);
  // A manual refresh supersedes an automatic read. Same-week navigation
  // shares the active read, but only the latest caller may render it.
  const manual = Boolean(options.force && !options.afterSave);
  const resolving = options.discardAdjustmentSnapshot !== undefined;
  const reuse = !resolving && pending && (!manual || pending.manual || pending.afterSave);
  const keepView = options.afterSave || (options.force && cached?.stale);
  workspace.inert = Boolean(cached?.locked);
  const preserve = options.preserveAttendance !== undefined && options.preserveAttendance !== null;
  if (cached || options.afterSave) {
    if (!keepView && !preserve) {
      currentData = cached.data;
      renderCurrentView(workspace);
    }
    const age = Date.now() - cached?.updatedAt;
    if (!pending && !options.force && !cached.stale && !cached.refreshFailed && age < PAYROLL_CACHE_TTL_MS) {
      setPayrollCacheStatus("Cache data", cached.updatedAt);
      return;
    }
    setPayrollCacheStatus(options.afterSave ? "Tersimpan · menyinkronkan" : "Memperbarui data", cached?.updatedAt);
  } else {
    workspace.innerHTML = '<div class="payroll-loading">Memuat data Payroll…</div>';
    setPayrollCacheStatus("Memuat data terbaru");
  }

  const read = {
    promise: reuse ? pending.promise : fetchCurrentView(),
    manual: manual || Boolean(reuse && pending.manual),
    afterSave: Boolean(options.afterSave || (reuse && pending.afterSave))
  };
  payrollReads.set(key, read);
  const active = () => payrollReads.get(key) === read &&
    revision === payrollCacheRevision && workspace.isConnected;
  try {
    const data = await read.promise;
    const updatedAt = Date.now();
    if (!active()) return;
    payrollViewCache.set(key, { data, updatedAt });
    if (payrollCacheKey() !== key) return;
    if (!workspace.dataset.writing) workspace.inert = false;
    const confirmed = resolving && workspace.dataset.attendanceConflict &&
      formValues(workspace.querySelector("#payroll-adjustment-form")) === options.discardAdjustmentSnapshot;
    if (workspace.dataset.writing || (!confirmed && hasPayrollEdits(workspace))) {
      setPayrollCacheStatus("Tampilan dipertahankan · perubahan belum disimpan");
      return;
    }
    if (preserve && attendanceFormSnapshot(workspace) !== options.preserveAttendance) {
      setPayrollCacheStatus("Data terbaru · perubahan belum disimpan", updatedAt);
      return;
    }
    const restore = keepView && restorePayrollControls(workspace);
    currentData = data;
    renderCurrentView(workspace);
    if (restore) restore();
    if (confirmed) say("Absensi terbaru dimuat. Periksa kembali sebelum menyimpan.", "info");
    setPayrollCacheStatus("Data terbaru", updatedAt);
  } catch (error) {
    if (!active()) return;
    if (error.code === "SESSION_CHANGED" && payrollApi.hasSession()) return;
    if (["SESSION_EXPIRED", "SESSION_REQUIRED", "SESSION_CHANGED"].includes(error.code)) {
      clearPayrollCache();
      renderPayrollPage();
      return;
    }
    if (cached) cached.refreshFailed = true;
    if (payrollCacheKey() !== key) return;
    if (resolving) {
      setPayrollCacheStatus("Refresh gagal · isian dipertahankan");
      say("Data belum dimuat ulang. Isian tetap tersedia. Coba Refresh data lagi.", "error");
      return;
    }
    if (read.afterSave || cached?.stale) {
      setPayrollCacheStatus("Sinkronisasi gagal · klik Refresh data");
      say((read.afterSave ? "Data tersimpan. " : "") + "Tampilan belum sinkron. Klik Refresh data.", "error");
      return;
    }
    if (workspace.dataset.writing || hasPayrollEdits(workspace)) return;
    if (cached) {
      if (!preserve) {
        currentData = cached.data;
        renderCurrentView(workspace);
      }
      setPayrollCacheStatus("Refresh gagal · memakai cache terakhir", cached.updatedAt);
      say(error.message, "error");
      return;
    }
    workspace.innerHTML = '<div class="payroll-error">' + htmlEscape(error.message) + '</div><button class="btn btn-light" data-retry type="button">Coba lagi</button>';
    setPayrollCacheStatus("Data belum tersedia");
    bindPayrollEvent(workspace.querySelector("[data-retry]"), "click", () => loadView(root, { force: true }));
  } finally {
    if (payrollReads.get(key) === read) payrollReads.delete(key);
  }
}

function say(message, kind) {
  const box = pageRoot() && pageRoot().querySelector("#payroll-feedback");
  if (!box) return;
  box.textContent = message;
  box.className = "payroll-feedback " + (kind || "info");
}

function attendanceFormSnapshot(workspace) {
  return JSON.stringify([...workspace.querySelectorAll("[data-att-row]")].map(row => [
    row.dataset.attRow,
    row.querySelector(".att-full").checked,
    row.querySelector(".att-half").checked,
    row.querySelector(".att-late").value,
    row.querySelector(".att-overtime").value,
    row.querySelector(".att-note")?.value || ""
  ]));
}

// Keep the last display while fetching the authoritative week or employee list.
function syncSavedPayroll(workspace, attendanceOnly = false) {
  if (!workspace.isConnected) return;
  const key = payrollCacheKey();
  payrollReads.clear();
  payrollCacheRevision++;
  for (const [id, entry] of payrollViewCache) {
    if (id === key || view === "employees" || id.startsWith("attendance-week:")) {
      entry.stale = true;
      entry.locked = id !== key || !attendanceOnly;
    }
  }
  if (!attendanceOnly) {
    rememberForm(workspace.querySelector("#employee-form"));
    rememberForm(workspace.querySelector("#payroll-adjustment-form"));
  }
  void loadView(pageRoot(), { afterSave: true, force: true });
}

function restorePayrollControls(workspace) {
  const controls = ["employee-search", "attendance-search", "adjust-search", "payroll-slip-employee", "payroll-paper-width"]
    .map(id => workspace.querySelector("#" + id)).filter(Boolean)
    .map(el => [el.id, el.value, el.tagName === "SELECT" ? "change" : "input"]);
  return () => {
    for (const [id, value, type] of controls) {
      const el = workspace.querySelector("#" + id);
      if (!el || el.value === value || (el.options && !Array.from(el.options).some(o => o.value === value))) continue;
      el.value = value;
      el.dispatchEvent(new Event(type));
    }
  };
}

function sayAttendanceSaveNotice(message, kind) {
  window.clearTimeout(attendanceSaveNoticeTimer);
  attendanceSaveNoticeTimer = null;
  say(message, kind);
  const box = pageRoot() && pageRoot().querySelector("#payroll-feedback");
  if (!box) return;
  box.classList.add("payroll-save-notice", kind === "success" ? "is-saved" : "is-error");
  if (kind !== "success") return;
  attendanceSaveNoticeTimer = window.setTimeout(() => {
    if (box.textContent !== message || !box.classList.contains("payroll-save-notice")) return;
    box.classList.add("is-dismissing");
    window.setTimeout(() => {
      if (box.textContent === message && box.classList.contains("is-dismissing")) {
        box.textContent = "";
        box.className = "payroll-feedback";
      }
    }, 220);
  }, 4000);
}

function showEmployees(workspace) {
  const list = currentData.employees;
  const activeEmployees = list.filter(employee => employee.status === "ACTIVE");
  const activeDailyWage = activeEmployees.reduce((total, employee) => total + Number(employee.dailyWage || 0), 0);
  workspace.innerHTML = '<div class="payroll-metrics payroll-employee-metrics"><article><span>Karyawan aktif</span><strong>' + activeEmployees.length + '</strong><small>Terdaftar saat ini</small></article><article><span>Total upah harian</span><strong>' + cash(activeDailyWage) + '</strong><small>Untuk seluruh karyawan aktif</small></article><article><span>Nonaktif</span><strong>' + (list.length - activeEmployees.length) + '</strong><small>Riwayat tetap tersimpan</small></article><article><span>Periode pembayaran</span><strong>Sabtu</strong><small>Rekap kerja Minggu–Sabtu</small></article></div>' +
    '<div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Data Karyawan</h3><p>Upah ditetapkan per hari. Karyawan nonaktif tetap tersimpan untuk riwayat.</p></div></div>' +
    '<form id="employee-form" class="payroll-form-grid"><input type="hidden" id="emp-id">' +
    '<label>Nama karyawan<input id="emp-name" maxlength="120" required></label><label>No. HP<input id="emp-phone" maxlength="40" type="tel"></label>' +
    '<label>Alamat<input id="emp-address" maxlength="300"></label><label>Upah per hari<input id="emp-wage" type="number" min="1" step="1" required></label>' +
    '<label>Tanggal mulai<input id="emp-start" type="date" value="' + today() + '" required></label><div class="payroll-form-actions"><button class="btn btn-primary" type="submit">Simpan Karyawan</button><button class="btn btn-light" id="emp-clear" type="button">Karyawan Baru</button></div></form>' +
    '<div class="payroll-panel-head payroll-employee-list-head"><div><h3>Daftar karyawan</h3><p>' + list.length + ' data karyawan</p></div><input id="employee-search" class="payroll-search" type="search" placeholder="Cari nama, kode, atau kontak…" aria-label="Cari nama, kode, atau kontak karyawan"></div>' +
    '<div class="payroll-table-wrap"><table class="payroll-table"><thead><tr><th>Karyawan</th><th>Kontak</th><th>Tanggal Mulai</th><th>Upah / Hari</th><th>Status</th><th>Aksi</th></tr></thead><tbody>' +
    (list.length ? list.map(employee => '<tr data-employee-row><td><strong>' + htmlEscape(employee.name) + '</strong><small>' + htmlEscape(employee.employeeId) + '</small></td><td>' + htmlEscape(employee.phone || "—") + '<small>' + htmlEscape(employee.address || "") + '</small></td><td>' + dateText(employee.startDate) + '</td><td>' + cash(employee.dailyWage) + '</td><td><span class="payroll-status ' + (employee.status === "ACTIVE" ? "is-ready" : "is-muted") + '">' + (employee.status === "ACTIVE" ? "Aktif" : "Nonaktif") + '</span></td><td class="payroll-row-actions">' +
      '<button class="btn btn-light btn-sm" data-edit="' + htmlEscape(employee.employeeId) + '" type="button">Edit</button>' +
      (employee.status === "ACTIVE" ? '<button class="btn btn-danger btn-sm" data-deactivate="' + htmlEscape(employee.employeeId) + '" type="button">Nonaktifkan</button>' : "") + '</td></tr>').join("") : '<tr><td colspan="6" class="payroll-empty">Belum ada karyawan. Tambahkan karyawan di formulir ini.</td></tr>') +
    '</tbody></table></div></div>';
  rememberForm(workspace.querySelector("#employee-form"));
  bindPayrollEvent(workspace.querySelector("#employee-search"), "input", event => {
    const query = event.target.value.trim().toLocaleLowerCase("id");
    workspace.querySelectorAll("[data-employee-row]").forEach(row => {
      row.hidden = !row.textContent.toLocaleLowerCase("id").includes(query);
    });
  });
  bindPayrollEvent(workspace.querySelector("#employee-form"), "submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    button.disabled = true;
    try {
      await withPayrollWrite(workspace, () => payrollApi.saveEmployee({
        employeeId: form.querySelector("#emp-id").value || undefined,
        name: form.querySelector("#emp-name").value,
        phone: form.querySelector("#emp-phone").value,
        address: form.querySelector("#emp-address").value,
        dailyWage: Number(form.querySelector("#emp-wage").value),
        startDate: form.querySelector("#emp-start").value,
        status: "ACTIVE"
      }), button);
      say("Data karyawan tersimpan.", "success");
      syncSavedPayroll(workspace);
    } catch (error) { say(error.message, "error"); button.disabled = false; }
  });
  bindPayrollEvent(workspace.querySelector("#emp-clear"), "click", () => { if (allowDiscard(workspace)) showEmployees(workspace); });
  workspace.querySelectorAll("[data-edit]").forEach(button => button.addEventListener("click", () => {
    const employee = list.find(item => item.employeeId === button.dataset.edit);
    if (!employee || !allowDiscard(workspace)) return;
    workspace.querySelector("#emp-id").value = employee.employeeId;
    workspace.querySelector("#emp-name").value = employee.name;
    workspace.querySelector("#emp-phone").value = employee.phone || "";
    workspace.querySelector("#emp-address").value = employee.address || "";
    workspace.querySelector("#emp-wage").value = employee.dailyWage;
    workspace.querySelector("#emp-start").value = employee.startDate;
    rememberForm(workspace.querySelector("#employee-form"));
    workspace.querySelector("#emp-name").focus();
  }));
  workspace.querySelectorAll("[data-deactivate]").forEach(button => button.addEventListener("click", async () => {
    const employee = list.find(item => item.employeeId === button.dataset.deactivate);
    if (!employee || !allowDiscard(workspace) || !confirm("Nonaktifkan " + employee.name + "? Riwayatnya tetap disimpan.")) return;
    try {
      await withPayrollWrite(workspace, () => payrollApi.deactivateEmployee(employee.employeeId), button);
      say("Karyawan dinonaktifkan.", "success");
      syncSavedPayroll(workspace);
    } catch (error) { say(error.message, "error"); }
  }));
}

function showAttendance(workspace) {
  const attendance = currentData.attendanceByDate[selectedDate];
  const summary = currentData.summary;
  const rows = summary.rows || [];
  const employees = rows.map(row => ({ employeeId: row.employeeId, name: row.employeeName }));
  const period = summary.period || {};
  const attRows = attendance.rows || [];
  const start = period.weekStart || weekStart(selectedDate);
  const end = period.weekEnd || addDays(start, 6);
  const finalized = period.status === "FINALIZED" || period.status === "PAID";
  const presentToday = attRows.filter(row => row.status === "FULL_DAY" || row.status === "HALF_DAY").length;
  const recordedToday = attRows.filter(row => row.status !== "UNRECORDED").length;
  const baseTotal = rows.reduce((sum, row) => sum + Number(row.basePay || 0), 0);
  const needsReview = rows.filter(row => row.reviewStatus === "REVIEW_REQUIRED").length;
  const paidCount = rows.filter(row => row.paymentStatus === "PAID").length;
  const unpaidCount = rows.filter(row => row.paymentStatus !== "PAID").length;
  const weekDates = Array.from({ length: 7 }, (_, index) => addDays(start, index));

  workspace.innerHTML =
    '<div class="payroll-toolbar payroll-period-toolbar"><label class="payroll-date">Tanggal absensi<input id="payroll-period-picker" type="date" value="' + htmlEscape(selectedDate) + '"></label><span>Periode ' + dateText(start) + ' – ' + dateText(end) + ' · pembayaran dijadwalkan Sabtu</span><div class="payroll-week-navigation"><button id="payroll-prev-week" type="button" class="btn btn-light">← Minggu lalu</button><button id="payroll-current-week" type="button" class="btn btn-light" ' + (selectedDate === today() ? "disabled" : "") + '>Minggu ini</button><button id="payroll-next-week" type="button" class="btn btn-light">Minggu depan →</button></div><button id="payroll-finalize" type="button" class="btn btn-primary" ' + (finalized || !rows.length || !summary.policyReady || Number(summary.missingAttendanceCount || 0) > 0 || needsReview > 0 ? "disabled" : "") + '>Finalisasi gaji</button></div>' +
    '<div class="payroll-notice"><strong>' + dateText(start) + ' – ' + dateText(end) + '.</strong> Hari kerja Minggu sampai Sabtu. Absensi kosong belum dianggap final; lengkapi sebelum memproses gaji.</div>' +
    (!summary.policyReady && !finalized ? '<div class="payroll-warning">Finalisasi terkunci sampai PAYROLL_MAX_DEDUCTION_PERCENT ditetapkan owner.</div>' : "") +
    '<div class="payroll-metrics">' +
      '<article><span>Karyawan aktif</span><strong>' + employees.length + '</strong><small>Terdaftar pada periode ini</small></article>' +
      '<article><span>Kehadiran hari ini</span><strong>' + presentToday + ' <small>/ ' + attRows.length + '</small></strong><small>' + presentToday + ' hadir · ' + Math.max(0, attRows.length - recordedToday) + ' belum dicatat</small></article>' +
      '<article><span>Estimasi upah minggu ini</span><strong>' + cash(baseTotal) + '</strong><small>Sebelum bonus dan potongan</small></article>' +
      '<article><span>Status penggajian</span><strong><span class="payroll-status ' + (period.status === "PAID" ? "is-ready" : finalized ? "is-ready" : "is-review") + '">' + (period.status === "PAID" ? "Sudah dibayar" : finalized ? "Sudah difinalisasi" : "Belum diproses") + '</span></strong><small>Jadwal pembayaran Sabtu</small></article>' +
    '</div>' +
    '<div class="payroll-toolbar payroll-day-toolbar"><div class="payroll-day-tabs" role="group" aria-label="Pilih tanggal absensi">' +
      weekDates.map(date => '<button type="button" data-day="' + date + '" aria-pressed="' + (date === selectedDate ? "true" : "false") + '" aria-label="' + htmlEscape(new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(calendarDate(date))) + '" class="' + (date === selectedDate ? "active" : "") + '"><span>' + htmlEscape(new Intl.DateTimeFormat("id-ID", { timeZone: "UTC", weekday: "short" }).format(calendarDate(date))) + '</span><strong>' + Number(date.slice(8, 10)) + '</strong></button>').join("") +
    '</div><button id="mark-all-present" class="btn btn-light" type="button" ' + (attendance.editable ? "" : "disabled") + '>Tandai semua hadir</button></div>' +
    '<div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Absensi harian</h3><p id="selected-attendance-date">' + dateText(selectedDate) + ' · Jam kerja 08.00–16.00</p></div><input id="attendance-search" class="payroll-search" type="search" placeholder="Cari nama karyawan…" aria-label="Cari karyawan" aria-describedby="attendance-scope"></div><p id="attendance-scope" class="payroll-inline-note" role="status" hidden></p>' +
      '<div class="payroll-table-wrap"><table class="payroll-table payroll-attendance-table"><thead><tr><th>Karyawan</th><th>Kehadiran</th><th>Keterangan</th><th>Terlambat (jam)</th><th>Lembur (jam)</th><th>Upah hari ini</th></tr></thead><tbody>' +
        (attRows.length ? attRows.map(row => {
          const full = row.status === "FULL_DAY";
          const half = row.status === "HALF_DAY";
          const statusText = full ? "Hadir penuh" : half ? "Hadir ½ hari" : row.status === "ABSENT" ? "Tidak hadir" : "Belum dicatat";
          const statusClass = full || half ? "is-ready" : row.status === "ABSENT" ? "is-muted" : "is-review";
          const dailyEstimate = row.status === "UNRECORDED" ? "—" : cash(row.status === "ABSENT" ? 0 : Math.max(0, Number(row.dailyWage || 0) * (full ? 1 : 0.5) - Number(row.lateHours || 0) * 10000 + Number(row.overtimeHours || 0) * 20000));
          return '<tr data-att-row="' + htmlEscape(row.employeeId) + '" data-original-status="' + htmlEscape(row.status) + '" data-wage="' + Number(row.dailyWage || 0) + '">' +
            '<td><strong>' + htmlEscape(row.name) + '</strong><small>Upah harian ' + cash(row.dailyWage) + '</small></td>' +
            '<td><div class="payroll-attendance-options"><label><input class="att-full" type="checkbox" ' + (full ? "checked" : "") + (attendance.editable ? "" : " disabled") + ' aria-label="' + htmlEscape(row.name) + ' hadir penuh"> Penuh</label><label><input class="att-half" type="checkbox" ' + (half ? "checked" : "") + (attendance.editable ? "" : " disabled") + ' aria-label="' + htmlEscape(row.name) + ' hadir setengah hari"> ½ hari</label></div></td>' +
            '<td><span class="payroll-status ' + statusClass + '" data-att-status>' + statusText + '</span></td>' +
            '<td><input class="att-late" type="number" min="0" max="8" step="0.25" value="' + Number(row.lateHours || 0) + '"' + (attendance.editable && (full || half) ? "" : " disabled") + ' aria-label="Jam terlambat ' + htmlEscape(row.name) + '"></td>' +
            '<td><input class="att-overtime" type="number" min="0" max="24" step="0.25" value="' + Number(row.overtimeHours || 0) + '"' + (attendance.editable && (full || half) ? "" : " disabled") + ' aria-label="Jam lembur ' + htmlEscape(row.name) + '"></td>' +
            '<td class="payroll-day-pay" data-att-pay>' + dailyEstimate + '</td></tr>';
        }).join("") : '<tr><td colspan="6" class="payroll-empty">Belum ada karyawan aktif pada tanggal ini.</td></tr>') +
      '</tbody></table></div><div class="payroll-table-foot"><span>Terlambat Rp10.000/jam · Lembur Rp20.000/jam · Input per 15 menit</span><span>Catatan absensi tersimpan di Spreadsheet</span><button id="save-attendance" class="btn btn-primary btn-sm payroll-save-attendance-btn" type="button" aria-live="polite" aria-busy="false" ' + (attendance.editable ? "" : "disabled") + '><span class="payroll-save-spinner" aria-hidden="true"></span><span data-save-attendance-label>Simpan absensi</span></button></div></div>' +
    adjustmentPanel(rows, finalized, htmlEscape) +
    '<div class="payroll-preview-columns"><div class="payroll-panel"><div class="payroll-panel-head"><div><h3>Ringkasan gaji mingguan</h3><p>Periode ' + dateText(start) + ' – ' + dateText(end) + ' · Pembayaran Sabtu</p></div><div class="payroll-panel-actions"><button id="payroll-export-summary-pdf" class="btn btn-light btn-sm" type="button" ' + (!rows.length ? "disabled" : "") + ' title="Cetak atau simpan ringkasan sebagai PDF">Cetak / Simpan PDF</button><span class="payroll-status ' + (finalized ? "is-ready" : "is-review") + '">' + (finalized ? "Final" : "Draft") + '</span></div></div>' +
      '<div class="payroll-table-wrap"><table class="payroll-table payroll-weekly-table"><thead><tr><th>Karyawan</th><th>Hadir</th><th>Upah pokok</th><th>Bonus</th><th>Kasbon dipotong</th><th>Estimasi bersih</th><th>Status pembayaran</th><th>Aksi</th></tr></thead><tbody>' +
        (rows.length ? rows.map(row => {
          const paid = row.paymentStatus === "PAID";
          const review = row.reviewStatus === "REVIEW_REQUIRED";
          const paymentText = review ? "Perlu ditinjau" : paid ? "Sudah dibayar" : finalized ? "Belum dibayar" : "Belum diproses";
          const paymentClass = paid ? "is-ready" : review || !finalized ? "is-review" : "is-muted";
          return '<tr data-summary-row="' + htmlEscape(row.employeeId) + '">' +
            '<td><strong>' + htmlEscape(row.employeeName) + '</strong><small>' + htmlEscape(row.employeeId) + '</small></td>' +
            '<td>' + (Number(row.fullDays || 0) + Number(row.halfDays || 0)) + ' hari<small>' + Number(row.fullDays || 0) + ' penuh · ' + Number(row.halfDays || 0) + ' ½ hari</small></td>' +
            '<td class="payroll-day-pay">' + cash(row.basePay) + '</td><td>' + cash(row.bonusAmount) + '</td><td class="payroll-deduction">' + cash(row.advanceDeducted) + '<small>Sisa kasbon ' + cash(row.closingAdvanceBalance) + '</small></td>' +
            '<td><strong>' + cash(row.netPay) + '</strong><small>Potongan ' + cash(row.totalDeductions) + '</small></td>' +
            '<td><span class="payroll-status ' + paymentClass + '">' + paymentText + '</span>' + (paid && row.payment ? '<small>' + dateText(row.payment.paidAt) + ' · ' + (row.payment.method === "CASH" ? "Tunai" : "Transfer") + '</small>' : "") + '</td>' +
            '<td class="payroll-row-actions">' +
              (finalized && !paid && !review ? '<button class="btn btn-primary btn-sm" data-pay="' + htmlEscape(row.employeeId) + '" type="button">Catat pembayaran</button>' : "") +
              (finalized ? '<button class="btn btn-light btn-sm" data-share-slip="' + htmlEscape(row.employeeId) + '" type="button">WhatsApp</button><button class="btn btn-light btn-sm" data-print-slip="' + htmlEscape(row.employeeId) + '" type="button" title="Cetak atau simpan slip sebagai PDF">Cetak / PDF</button>' : review ? '<small class="payroll-review-text">' + htmlEscape(row.reviewReason || "Perlu peninjauan sebelum dibayar.") + '</small>' : '<span class="payroll-muted">Menunggu finalisasi</span>') +
            '</td></tr>';
        }).join("") : '<tr><td colspan="8" class="payroll-empty">Belum ada karyawan dalam periode ini.</td></tr>') +
      '</tbody></table></div><div class="payroll-table-foot"><span>Catat pembayaran setelah uang benar-benar diserahkan atau ditransfer.</span><span>' + paidCount + ' sudah dibayar · ' + unpaidCount + ' belum dibayar · ' + needsReview + ' perlu ditinjau</span></div></div>' +
      '<aside class="payroll-panel payroll-total-panel"><div class="payroll-panel-head"><div><h3>Status pembayaran periode</h3><p>Catat setelah pembayaran manual dilakukan.</p></div></div><div class="payroll-total-body">' +
        '<div class="payroll-calc-row"><span>Total upah pokok</span><b>' + cash(baseTotal) + '</b></div>' +
        '<div class="payroll-calc-row"><span>Total lembur</span><b>' + cash(rows.reduce((sum, row) => sum + Number(row.overtimePay || 0), 0)) + '</b></div>' +
        '<div class="payroll-calc-row"><span>Total bonus manual</span><b>' + cash(rows.reduce((sum, row) => sum + Number(row.bonusAmount || 0), 0)) + '</b></div>' +
        '<div class="payroll-calc-row is-deduct"><span>Potongan terlambat</span><b>−' + cash(rows.reduce((sum, row) => sum + Number(row.lateDeduction || 0), 0)) + '</b></div>' +
        '<div class="payroll-calc-row is-deduct"><span>Potongan kasbon</span><b>−' + cash(rows.reduce((sum, row) => sum + Number(row.advanceDeducted || 0), 0)) + '</b></div>' +
        '<div class="payroll-calc-row is-total"><span>Total gaji bersih</span><b>' + cash(summary.totalNetPay) + '</b></div>' +
        '<div class="payroll-inline-note">' + paidCount + ' karyawan sudah dibayar · ' + unpaidCount + ' belum dibayar · ' + needsReview + ' perlu ditinjau sebelum pembayaran.</div>' +
      '</div></aside></div>' +
    '<div class="payroll-panel payroll-dotmatrix-panel"><div class="payroll-panel-head"><div><h3>Pratinjau slip cetak dot matrix · Epson TM-U220B</h3><p>Format ringkas untuk dicetak lewat dialog dan driver printer komputer.</p></div><label class="payroll-paper-control">Lebar kertas<select id="payroll-paper-width"><option value="76">76 mm</option><option value="69.5">69,5 mm</option><option value="57.5">57,5 mm</option></select></label></div>' +
      '<div class="payroll-dotmatrix-body"><label class="payroll-paper-control">Karyawan<select id="payroll-slip-employee">' + rows.map(row => '<option value="' + htmlEscape(row.employeeId) + '">' + htmlEscape(row.employeeName) + '</option>').join("") + '</select></label><div id="payroll-receipt-preview" class="payroll-receipt-paper"></div><button id="payroll-print-selected" class="btn btn-primary" type="button" ' + (!finalized || !rows.length ? "disabled" : "") + ' title="Cetak atau simpan slip sebagai PDF">Cetak / Simpan PDF</button></div></div>';

  const updateAttendanceRow = row => {
    const full = row.querySelector(".att-full");
    const half = row.querySelector(".att-half");
    const late = row.querySelector(".att-late");
    const overtime = row.querySelector(".att-overtime");
    const isFull = full.checked;
    const isHalf = half.checked;
    const present = isFull || isHalf;
    const originalStatus = row.dataset.originalStatus;
    const status = row.querySelector("[data-att-status]");
    if (present) {
      status.textContent = isFull ? "Hadir penuh" : "Hadir ½ hari";
      status.className = "payroll-status is-ready";
    } else if (originalStatus === "UNRECORDED" && row.dataset.touched !== "true") {
      status.textContent = "Belum dicatat";
      status.className = "payroll-status is-review";
    } else {
      status.textContent = "Tidak hadir";
      status.className = "payroll-status is-muted";
    }
    const disabled = !attendance.editable || !present;
    late.disabled = disabled;
    overtime.disabled = disabled;
    if (!present) {
      late.value = "0";
      overtime.value = "0";
    }
    const base = Number(row.dataset.wage || 0) * (isFull ? 1 : isHalf ? 0.5 : 0);
    const earned = Math.max(0, base + Number(overtime.value || 0) * 20000 - Number(late.value || 0) * 10000);
    row.querySelector("[data-att-pay]").textContent = originalStatus === "UNRECORDED" && row.dataset.touched !== "true" && !present ? "—" : cash(earned);
  };

  bindPayrollEvent(workspace.querySelector("#payroll-period-picker"), "change", async event => {
    if (!allowDiscard(workspace)) { event.target.value = selectedDate; return; }
    selectedDate = event.target.value || today();
    await loadView(pageRoot());
  });
  bindPayrollEvent(workspace.querySelector("#payroll-prev-week"), "click", async () => {
    if (!allowDiscard(workspace)) return;
    selectedDate = addDays(selectedDate, -7);
    await loadView(pageRoot());
  });
  bindPayrollEvent(workspace.querySelector("#payroll-current-week"), "click", async () => {
    if (!allowDiscard(workspace)) return;
    selectedDate = today();
    await loadView(pageRoot());
  });
  bindPayrollEvent(workspace.querySelector("#payroll-next-week"), "click", async () => {
    if (!allowDiscard(workspace)) return;
    selectedDate = addDays(selectedDate, 7);
    await loadView(pageRoot());
  });
  workspace.querySelectorAll("[data-day]").forEach(button => button.addEventListener("click", async () => {
    if (!allowDiscard(workspace)) return;
    selectedDate = button.dataset.day;
    await loadView(pageRoot());
  }));
  const search = workspace.querySelector("#attendance-search");
  const mark = workspace.querySelector("#mark-all-present");
  const save = workspace.querySelector("#save-attendance");
  const scope = workspace.querySelector("#attendance-scope");
  const allRows = [...workspace.querySelectorAll("[data-att-row]")];
  const originals = new Map(attRows.map(({ employeeId, status, lateHours, overtimeHours, savedAt }) =>
    [String(employeeId), { status, lateHours, overtimeHours, savedAt }]));
  function updateScope() {
    const query = search.value.trim().toLocaleLowerCase("id");
    const visible = allRows.filter(row => {
      row.hidden = !row.querySelector("td strong").textContent.toLocaleLowerCase("id").includes(query);
      return !row.hidden;
    });
    mark.disabled = !attendance.editable || !visible.length;
    mark.textContent = query ? "Tandai hasil hadir (" + visible.length + ")" : "Tandai semua hadir";
    if (!save.classList.contains("is-saving")) {
      save.disabled = mark.disabled;
      save.querySelector("[data-save-attendance-label]").textContent =
        "Simpan absensi";
    }
    scope.hidden = !query;
    scope.textContent = !query ? "" : !visible.length ? "Tidak ada hasil. Ubah atau kosongkan pencarian." :
      visible.length + " dari " + allRows.length + " karyawan tampil." +
      (attendance.editable ? " Tandai hanya berlaku untuk hasil pencarian. Simpan mencakup perubahan dan absensi baru di seluruh daftar." : "");
    return visible;
  }
  bindPayrollEvent(search, "input", updateScope);
  updateScope();
  workspace.querySelectorAll("[data-att-row]").forEach(row => {
    const full = row.querySelector(".att-full");
    const half = row.querySelector(".att-half");
    [full, half].forEach(input => input.addEventListener("change", event => {
      row.dataset.touched = "true";
      if (event.target.checked) (event.target === full ? half : full).checked = false;
      updateAttendanceRow(row);
    }));
    row.querySelectorAll(".att-late,.att-overtime").forEach(input => input.addEventListener("input", () => updateAttendanceRow(row)));
    updateAttendanceRow(row);
  });
  bindPayrollEvent(workspace.querySelector("#mark-all-present"), "click", () => {
    updateScope().forEach(row => {
      row.dataset.touched = "true";
      row.querySelector(".att-full").checked = true;
      row.querySelector(".att-half").checked = false;
      updateAttendanceRow(row);
    });
  });
  bindPayrollEvent(workspace.querySelector("#save-attendance"), "click", async () => {
    if (save.disabled || !attendance.editable) return;
    const visible = updateScope();
    if (!visible.length) return;
    if (allRows.some(row => !row.querySelector(".att-late").validity.valid ||
        !row.querySelector(".att-overtime").validity.valid)) {
      return say("Periksa jam terlambat dan lembur seluruh karyawan. Gunakan kelipatan 0,25 jam.", "error");
    }
    const entries = allRows.map(row => {
      const full = row.querySelector(".att-full").checked;
      const half = row.querySelector(".att-half").checked;
      return {
        employeeId: row.dataset.attRow,
        status: full ? "FULL_DAY" : half ? "HALF_DAY" : "ABSENT",
        lateHours: Number(row.querySelector(".att-late").value || 0),
        overtimeHours: Number(row.querySelector(".att-overtime").value || 0),
        original: originals.get(row.dataset.attRow)
      };
    }).filter(entry => entry.status !== entry.original.status ||
      entry.lateHours !== entry.original.lateHours || entry.overtimeHours !== entry.original.overtimeHours);
    if (!entries.length) {
      workspace.dataset.attendanceBaseline = attendanceFormSnapshot(workspace);
      return say("Tidak ada perubahan absensi.", "info");
    }
    const shown = new Set(visible.map(row => row.dataset.attRow));
    const hiddenCount = entries.filter(entry => !shown.has(entry.employeeId)).length;
    const firstTimeAbsentCount = entries.filter(entry => entry.original.status === "UNRECORDED" && entry.status === "ABSENT").length;
    const warnings = [];
    if (hiddenCount) warnings.push("Simpan " + entries.length + " baris, termasuk " + hiddenCount + " yang tersembunyi oleh pencarian?");
    if (firstTimeAbsentCount) warnings.push(firstTimeAbsentCount + " karyawan belum ditandai hadir. Baris tanpa centang akan dicatat sebagai tidak hadir.");
    if (warnings.length && !confirm(warnings.join("\n") + "\nLanjutkan?")) return;
    const button = workspace.querySelector("#save-attendance");
    const label = button.querySelector("[data-save-attendance-label]");
    const key = payrollCacheKey();
    const savedDate = selectedDate;
    const snapshot = attendanceFormSnapshot(workspace);
    button.disabled = true;
    button.classList.add("is-saving");
    button.setAttribute("aria-busy", "true");
    label.textContent = "Menyimpan…";
    window.clearTimeout(attendanceSaveNoticeTimer);
    attendanceSaveNoticeTimer = null;
    try {
      const result = await withPayrollWrite(workspace, () => payrollApi.saveAttendance(savedDate, entries));
      if (result?.date !== savedDate || result.savedRows !== entries.length || !result.savedAt) {
        throw new Error("Konfirmasi simpan tidak lengkap. Periksa data sebelum mencoba kembali.");
      }
      delete workspace.dataset.attendanceConflict;
      const saved = new Map();
      for (const { employeeId, status, lateHours, overtimeHours } of entries) {
        const values = { status, lateHours, overtimeHours, savedAt: result.savedAt };
        originals.set(employeeId, values);
        saved.set(employeeId, values);
      }
      for (const row of allRows) {
        const values = saved.get(row.dataset.attRow);
        if (values) row.dataset.originalStatus = values.status;
      }
      if (button.isConnected) workspace.dataset.attendanceBaseline = snapshot;
      if (workspace.isConnected && payrollCacheKey() === key) {
        sayAttendanceSaveNotice("Data absensi berhasil diperbarui.", "success");
        // Restore the button before reconciling the view in the background.
        button.disabled = false;
        button.classList.remove("is-saving");
        button.setAttribute("aria-busy", "false");
        label.textContent = "Simpan absensi";
        const day = payrollViewCache.get(key)?.data.attendanceByDate[savedDate];
        if (day) {
          day.rows = day.rows.map(row => ({ ...row, ...saved.get(String(row.employeeId)) }));
        }
        syncSavedPayroll(workspace, true);
      }
    } catch (error) {
      if (workspace.isConnected && error.code === "ATTENDANCE_CONFLICT") {
        workspace.dataset.attendanceConflict = "1";
        payrollReads.delete(key);
        const cached = payrollViewCache.get(key);
        if (cached) cached.stale = true;
        setPayrollCacheStatus("Konflik absensi · klik Refresh data");
      }
      if (workspace.isConnected) sayAttendanceSaveNotice(error.code === "ACTION_NOT_ALLOWED"
        ? "Perbarui deployment GAS Payroll ke versi terbaru."
        : error.message || "Penyimpanan absensi gagal.", "error");
    } finally {
      if (button.isConnected) {
        button.disabled = false;
        button.classList.remove("is-saving");
        button.setAttribute("aria-busy", "false");
        updateScope();
      }
    }
  });
  const readAdjustments = bindAdjustments(workspace, rows, finalized);
  rememberForm(workspace.querySelector("#payroll-adjustment-form"));
  bindPayrollEvent(workspace.querySelector("#payroll-adjustment-form"), "submit", async event => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("#save-adjustment");
    if (button.disabled || workspace.dataset.writing || workspace.inert) return;
    if (attendanceFormSnapshot(workspace) !== workspace.dataset.attendanceBaseline) {
      return say("Simpan absensi terlebih dahulu. Isian bonus dan kasbon tetap tersedia.", "info");
    }
    const { entries, hiddenChanges } = readAdjustments();
    if (button.disabled || finalized) return;
    if (hiddenChanges && !confirm("Simpan semua " + entries.length + " perubahan, termasuk " +
        hiddenChanges + " karyawan yang tersembunyi oleh pencarian?")) return;
    const label = button.querySelector("[data-adjust-label]");
    button.disabled = true;
    button.classList.add("is-saving");
    button.setAttribute("aria-busy", "true");
    label.textContent = "Menyimpan…";
    window.clearTimeout(attendanceSaveNoticeTimer);
    attendanceSaveNoticeTimer = null;
    try {
      const result = await withPayrollWrite(workspace, () => payrollApi.saveAdjustments(start, entries));
      if (result?.weekStart !== start || result.savedRows !== entries.length) {
        throw new Error("Konfirmasi belum lengkap. Periksa data sebelum mencoba kembali.");
      }
    } catch (error) {
      if (workspace.isConnected) sayAttendanceSaveNotice(error.message || "Penyimpanan penyesuaian gagal.", "error");
      return;
    } finally {
      button.disabled = false;
      button.classList.remove("is-saving");
      button.setAttribute("aria-busy", "false");
      label.textContent = "Simpan penyesuaian";
    }
    if (!workspace.isConnected) return;
    sayAttendanceSaveNotice(entries.length + " penyesuaian berhasil disimpan.", "success");
    syncSavedPayroll(workspace);
  });


  bindPayrollEvent(workspace.querySelector("#payroll-export-summary-pdf"), "click", () => {
    printPayrollSummary(rows, summary, period);
  });
  bindPayrollEvent(workspace.querySelector("#payroll-finalize"), "click", async () => {
    if (payrollViewCache.get(payrollCacheKey())?.stale) return say("Tunggu sinkronisasi atau klik Refresh data sebelum finalisasi.", "info");
    if (hasPayrollEdits(workspace)) return say("Simpan perubahan sebelum finalisasi.", "info");
    if (!confirm("Finalisasikan periode ini? Data absensi dan penyesuaian akan terkunci.")) return;
    try {
      await withPayrollWrite(workspace, () => payrollApi.finalize(start), workspace.querySelector("#payroll-finalize"));
      say("Periode berhasil difinalisasi.", "success");
      syncSavedPayroll(workspace);
    } catch (error) { say(error.message, "error"); }
  });
  workspace.querySelectorAll("[data-pay]").forEach(button => button.addEventListener("click", async () => {
    const row = rows.find(item => item.employeeId === button.dataset.pay);
    if (!row || !confirm("Catat pembayaran penuh " + cash(row.netPay) + " untuk " + row.employeeName + "?")) return;
    const method = prompt("Metode pembayaran: ketik CASH atau BANK_TRANSFER", "CASH");
    if (!method) return;
    try {
      await withPayrollWrite(workspace, () => payrollApi.recordPayment(start, row.employeeId, row.netPay, method.toUpperCase()), button);
      say("Pembayaran dicatat.", "success");
      syncSavedPayroll(workspace);
    } catch (error) { say(error.message, "error"); }
  }));
  workspace.querySelectorAll("[data-share-slip]").forEach(button => button.addEventListener("click", () => {
    const row = rows.find(item => item.employeeId === button.dataset.shareSlip);
    if (row) shareSlipWhatsApp(row, period);
  }));
  workspace.querySelectorAll("[data-print-slip]").forEach(button => button.addEventListener("click", () => {
    const row = rows.find(item => item.employeeId === button.dataset.printSlip);
    if (row) printPayrollSlip(row, period, workspace.querySelector("#payroll-paper-width").value);
  }));

  const slipSelect = workspace.querySelector("#payroll-slip-employee");
  const paperWidth = workspace.querySelector("#payroll-paper-width");
  const receipt = workspace.querySelector("#payroll-receipt-preview");
  function renderReceiptPreview() {
    const row = rows.find(item => item.employeeId === slipSelect.value);
    if (!row) {
      receipt.innerHTML = '<p class="payroll-empty">Belum ada slip untuk ditampilkan.</p>';
      return;
    }
    receipt.style.setProperty("--payroll-slip-width", Number(paperWidth.value) + "mm");
    receipt.innerHTML = renderPayrollReceipt(row, { ...period, weekStart: start, weekEnd: end });
  }
  bindPayrollEvent(slipSelect, "change", renderReceiptPreview);
  bindPayrollEvent(paperWidth, "change", renderReceiptPreview);
  bindPayrollEvent(workspace.querySelector("#payroll-print-selected"), "click", () => {
    const row = rows.find(item => item.employeeId === slipSelect.value);
    if (row && finalized) printPayrollSlip(row, period, paperWidth.value);
  });
  renderReceiptPreview();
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
  bindPayrollEvent(workspace.querySelector("#period-date"), "change", async event => { selectedDate = event.target.value || today(); await loadView(pageRoot()); });
  bindPayrollEvent(workspace.querySelector("#refresh-summary"), "click", () => loadView(pageRoot(), { force: true }));
  workspace.querySelectorAll("[data-adjust]").forEach(button => button.addEventListener("click", async () => {
    const row = workspace.querySelector('[data-pay-row="' + CSS.escape(button.dataset.adjust) + '"]');
    try {
      await payrollApi.saveAdjustment(period.weekStart, button.dataset.adjust, Number(row.querySelector(".pay-bonus").value || 0), Number(row.querySelector(".pay-advance").value || 0));
      say("Bonus dan kasbon tersimpan.", "success");
      clearPayrollCache();
      await loadView(pageRoot());
    } catch (error) { say(error.message, "error"); }
  }));
  bindPayrollEvent(workspace.querySelector("#finalize-payroll"), "click", async () => {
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

// Reports must use exactly the verified snapshot shown in the weekly panel.
function payrollOutputReady(period, row = null) {
  if (!onPayrollPage()) return false;
  const workspace = pageRoot()?.querySelector("#payroll-workspace");
  if (!workspace) return false;
  const key = payrollCacheKey();
  const cached = payrollViewCache.get(key);
  const summary = currentData?.summary;
  let message = "";
  if (!payrollApi.hasSession()) {
    renderPayrollPage();
    return false;
  }
  if (workspace.dataset.attendanceConflict) {
    message = "Ada konflik absensi. Catat isian Anda sebelum memilih Refresh data.";
  } else if (workspace.dataset.writing || payrollReads.has(key)) {
    message = "Tunggu penyimpanan dan sinkronisasi selesai, lalu coba lagi.";
  } else if (hasPayrollEdits(workspace)) {
    message = "Simpan perubahan absensi atau penyesuaian sebelum mencetak atau membagikan laporan.";
  } else if (!cached || cached.stale || cached.refreshFailed || cached.data !== currentData ||
      !Number.isFinite(cached.updatedAt) || Date.now() - cached.updatedAt >= PAYROLL_CACHE_TTL_MS ||
      !summary || summary.period !== period || period.weekStart !== weekStart(selectedDate)) {
    message = "Rekap perlu diperbarui. Klik Refresh data sebelum mencetak atau membagikan laporan.";
  } else if (row && (!summary.rows.includes(row) || !["FINALIZED", "PAID"].includes(period.status))) {
    message = "Slip hanya tersedia untuk karyawan dalam periode yang sudah difinalisasi.";
  }
  if (!message) return true;
  say(message, "info");
  pageRoot()?.querySelector("#payroll-feedback")?.scrollIntoView({ block: "nearest" });
  return false;
}

let pendingPayrollPrint = null;

function schedulePayrollPrint(section, period, row, title) {
  const originalTitle = document.title;
  if (title) document.title = title;
  function cleanup() {
    section.remove();
    if (title && document.title === title) document.title = originalTitle;
    window.removeEventListener("afterprint", cleanup);
    if (pendingPayrollPrint === cleanup) pendingPayrollPrint = null;
  }
  pendingPayrollPrint = cleanup;
  window.addEventListener("afterprint", cleanup);
  window.setTimeout(() => {
    if (pendingPayrollPrint !== cleanup) return;
    if (!section.isConnected || !payrollOutputReady(period, row)) return cleanup();
    try { window.print(); }
    catch (error) {
      cleanup();
      say("Dialog cetak tidak dapat dibuka. Silakan coba lagi.", "error");
    }
  }, 300);
}

function shareSlipWhatsApp(row, period) {
  if (!payrollOutputReady(period, row)) return;
  const text = slipLines(row, period).join("\n");
  window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener");
}

function printPayrollSummary(rows, summary, period) {
  if (!rows?.length || !payrollOutputReady(period) || currentData.summary !== summary || summary.rows !== rows) return;
  pendingPayrollPrint?.();
  const existing = document.querySelector("#payroll-summary-print");
  if (existing) existing.remove();
  const oldSlip = document.querySelector("#payroll-slip-print");
  if (oldSlip) oldSlip.remove();
  const finalized = period.status === "FINALIZED" || period.status === "PAID";
  const paidCount = rows.filter(row => row.paymentStatus === "PAID").length;
  const section = document.createElement("section");
  section.id = "payroll-summary-print";
  const totals = {
    base: rows.reduce((sum, row) => sum + Number(row.basePay || 0), 0),
    overtime: rows.reduce((sum, row) => sum + Number(row.overtimePay || 0), 0),
    bonus: rows.reduce((sum, row) => sum + Number(row.bonusAmount || 0), 0),
    deductions: rows.reduce((sum, row) => sum + Number(row.totalDeductions || 0), 0),
    net: rows.reduce((sum, row) => sum + Number(row.netPay || 0), 0)
  };
  const statusLabel = finalized ? (period.status === "PAID" ? "FINAL · PERIODE SUDAH DIBAYAR" : "FINAL · MENUNGGU PEMBAYARAN") : "DRAFT · BELUM DIFINALISASI";
  section.innerHTML = '<header class="payroll-pdf-header"><strong>TB NUSANTARA</strong><h1>RINGKASAN GAJI MINGGUAN</h1><p>Periode ' + dateText(period.weekStart) + ' s.d. ' + dateText(period.weekEnd) + '</p><p>Dicetak ' + dateText(today()) + '</p></header>' +
    '<div class="payroll-pdf-period-status ' + (finalized ? "is-final" : "is-draft") + '">' + statusLabel + '</div>' +
    '<table class="payroll-pdf-summary-table"><thead><tr><th>Karyawan</th><th>Kehadiran</th><th>Upah Pokok</th><th>Lembur</th><th>Bonus</th><th>Total Potongan</th><th>Gaji Bersih</th><th>Status Pembayaran</th></tr></thead><tbody>' +
      rows.map(row => {
        const paymentStatus = row.paymentStatus === "PAID" ? "Sudah dibayar" : row.reviewStatus === "REVIEW_REQUIRED" ? "Perlu ditinjau" : finalized ? "Belum dibayar" : "Belum final";
        return '<tr><td><strong>' + htmlEscape(row.employeeName) + '</strong><small>' + htmlEscape(row.employeeId) + '</small></td>' +
          '<td>' + Number(row.fullDays || 0) + ' penuh<br>' + Number(row.halfDays || 0) + ' ½ hari<br>' + Number(row.absentDays || 0) + ' absen</td>' +
          '<td>' + cash(row.basePay) + '</td><td>' + cash(row.overtimePay) + '</td><td>' + cash(row.bonusAmount) + '</td>' +
          '<td>' + cash(row.totalDeductions) + '<small>Terlambat ' + cash(row.lateDeduction) + ' · Kasbon ' + cash(row.advanceDeducted) + '</small></td>' +
          '<td><strong>' + cash(row.netPay) + '</strong></td><td>' + paymentStatus + (row.payment ? '<small>' + dateText(row.payment.paidAt) + ' · ' + (row.payment.method === "CASH" ? "Tunai" : "Transfer") + '</small>' : "") + '</td></tr>';
      }).join("") +
    '</tbody><tfoot><tr><th colspan="2">TOTAL PERIODE</th><th>' + cash(totals.base) + '</th><th>' + cash(totals.overtime) + '</th><th>' + cash(totals.bonus) + '</th><th>' + cash(totals.deductions) + '</th><th>' + cash(totals.net) + '</th><th>' + paidCount + ' dari ' + rows.length + ' dibayar</th></tr></tfoot></table>' +
    '<p class="payroll-pdf-note">Laporan internal TB Nusantara · Data pembayaran hanya menandai transaksi yang sudah dicatat.</p>';
  document.body.appendChild(section);
  schedulePayrollPrint(section, period, null, "Ringkasan_Gaji_" + period.weekStart);
}

function renderPayrollReceipt(row, period) {
  const finalized = period.status === "FINALIZED" || period.status === "PAID";
  return '<h4>TB NUSANTARA</h4><strong>SLIP GAJI MINGGUAN</strong><small>' +
    dateText(period.weekStart) + ' – ' + dateText(period.weekEnd) + '</small><hr>' +
    '<p>Karyawan: ' + htmlEscape(row.employeeName) + '</p><p>ID: ' + htmlEscape(row.employeeId) + '</p>' +
    '<p style="display:grid;grid-template-columns:max-content auto;column-gap:1ch">' +
    '<span>Hadir penuh</span><span>: ' + Number(row.fullDays || 0) + '</span>' +
    '<span>½ hari</span><span>: ' + Number(row.halfDays || 0) + '</span>' +
    '<span>Tidak hadir</span><span>: ' + Number(row.absentDays || 0) + '</span></p>' +
    '<div><span>Upah pokok</span><b>' + cash(row.basePay) + '</b></div>' +
    '<div><span>Lembur (' + Number(row.overtimeHours || 0) + ' jam)</span><b>' + cash(row.overtimePay) + '</b></div>' +
    '<div><span>Bonus</span><b>' + cash(row.bonusAmount) + '</b></div>' +
    '<div><span>Potongan terlambat (' + Number(row.lateHours || 0) + ' jam)</span><b>−' + cash(row.lateDeduction) + '</b></div>' +
    '<div><span>Potongan kasbon</span><b>−' + cash(row.advanceDeducted) + '</b></div>' +
    '<div><span>Sisa kasbon</span><b>' + cash(row.closingAdvanceBalance) + '</b></div>' +
    '<hr><div><strong>GAJI BERSIH</strong><strong>' + cash(row.netPay) + '</strong></div><hr>' +
    '<p>Status: ' + (row.paymentStatus === "PAID" ? "SUDAH DIBAYAR" : finalized ? "BELUM DIBAYAR" : "BELUM DIFINALISASI") + '</p>' +
    (row.payment ? '<small>' + dateText(row.payment.paidAt) + ' · ' + (row.payment.method === "CASH" ? "Tunai" : "Transfer") + '</small>' : "");
}

function printPayrollSlip(row, period, paperWidth = 76) {
  if (!payrollOutputReady(period, row)) return;
  pendingPayrollPrint?.();
  const existing = document.querySelector("#payroll-slip-print");
  if (existing) existing.remove();
  const section = document.createElement("section");
  section.id = "payroll-slip-print";
  section.className = "payroll-receipt-paper";
  const width = [76, 69.5, 57.5].includes(Number(paperWidth)) ? Number(paperWidth) : 76;
  section.style.setProperty("--payroll-slip-width", width + "mm");
  section.innerHTML = renderPayrollReceipt(row, period);
  // Measure with the same content width as the preview before opening print.
  const measure = section.cloneNode(true);
  measure.removeAttribute("id");
  measure.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;width:" + (width - 4) + "mm";
  measure.style.setProperty("--payroll-slip-width", width + "mm");
  document.body.appendChild(measure);
  const height = Math.ceil(measure.getBoundingClientRect().height * 25.4 / 96) + 6;
  measure.remove();

  // Override the global Invoice A4 page only for this named receipt.
  const paper = document.createElement("style");
  paper.textContent = "@media print { @page payroll-slip { size: " + width + "mm " + height + "mm; margin: 2mm; } }";
  section.appendChild(paper);
  document.body.appendChild(section);
  schedulePayrollPrint(section, period, row);
}

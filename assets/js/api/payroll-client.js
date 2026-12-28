const PAYROLL_GAS_URL = "https://script.google.com/macros/s/AKfycbwF7K2moUzn4OzA2ZoC5OT4mKajfz53wa5L8rwQE4l7by0NwHNCnB6sKuoEtzUJuF-L2A/exec";
const SESSION_KEY = "sid-payroll-session-v1";

let loginAttempt = 0;

function clearSession() {
  loginAttempt++;
  sessionStorage.removeItem(SESSION_KEY);
}

function readSession() {
  try {
    const value = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (!value || !value.sessionToken || !Number.isFinite(value.expiresAt) || value.expiresAt <= Date.now()) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return value;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

async function post(payload) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(PAYROLL_GAS_URL, {
      method: "POST",
      mode: "cors",
      redirect: "follow",
      cache: "no-store",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    const text = await response.text();
    // An old request must never invalidate a later login.
    if (payload.sessionToken && payload.action !== "logout" &&
        readSession()?.sessionToken !== payload.sessionToken) {
      throw Object.assign(new Error("Sesi permintaan telah berubah."), { code: "SESSION_CHANGED" });
    }
    let result;
    try { result = JSON.parse(text); } catch { throw new Error("Respons GAS Payroll bukan JSON valid."); }
    if (!response.ok || !result || result.success !== true) {
      const code = result && result.code ? result.code : "PAYROLL_REQUEST_FAILED";
      if (payload.action !== "logout" && payload.sessionToken &&
          (code === "SESSION_EXPIRED" || code === "SESSION_REQUIRED")) {
        clearSession();
        window.dispatchEvent(new Event("payroll-session-expired"));
      }
      const error = new Error(result && result.message ? result.message : "Permintaan Payroll gagal.");
      error.code = code;
      throw error;
    }
    return result.data;
  } finally {
    window.clearTimeout(timer);
  }
}

function sessionPayload() {
  const session = readSession();
  if (!session) {
    const error = new Error("Sesi Payroll berakhir. Silakan login kembali.");
    error.code = "SESSION_EXPIRED";
    throw error;
  }
  return { sessionToken: session.sessionToken };
}

export const payrollApi = Object.freeze({
  hasSession: () => Boolean(readSession()),
  sessionExpiresAt: () => { const session = readSession(); return session ? Number(session.expiresAt) : 0; },
  clearSession,
  login: async (username, password, stillActive = () => true) => {
    const attempt = ++loginAttempt;
    const data = await post({ action: "login", username, password });
    if (attempt !== loginAttempt || !stillActive()) return null;
    const expiresAt = Date.parse(data?.expiresAt);
    if (!data?.sessionToken || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
      throw new Error("Sesi login tidak valid atau sudah berakhir. Silakan masuk kembali.");
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      sessionToken: data.sessionToken,
      expiresAt,
      username: data.username
    }));
    return data;
  },
  logout: async () => {
    const session = readSession();
    clearSession();
    if (session) {
      try { await post({ action: "logout", sessionToken: session.sessionToken }); } catch {}
    }
  },
  listEmployees: includeInactive => post(Object.assign({ action: "listEmployees", includeInactive: Boolean(includeInactive) }, sessionPayload())),
  saveEmployee: data => post(Object.assign({ action: "saveEmployee" }, sessionPayload(), data)),
  deactivateEmployee: employeeId => post(Object.assign({ action: "deactivateEmployee", employeeId }, sessionPayload())),
  getAttendance: date => post(Object.assign({ action: "getAttendance", date }, sessionPayload())),
  getAttendanceWeek: weekStart => post(Object.assign({ action: "getAttendanceWeek", weekStart }, sessionPayload())),
  saveAttendance: (date, entries) => post(Object.assign({ action: "saveAttendanceChecked", date, entries }, sessionPayload())),
  getSummary: weekStart => post(Object.assign({ action: "getPayrollSummary", weekStart }, sessionPayload())),
  saveAdjustments: (weekStart, entries) => post(Object.assign({ action: "savePayrollAdjustments", weekStart, entries }, sessionPayload())),
  saveAdjustment: (weekStart, employeeId, bonusAmount, advanceAmount, note = "", clearNote = false) => post(Object.assign({ action: "savePayrollAdjustment", weekStart, employeeId, bonusAmount, advanceAmount, note, clearNote }, sessionPayload())),
  finalize: (weekStart, reviewVersion) => post(Object.assign({ action: "finalizePayrollChecked", weekStart, reviewVersion }, sessionPayload())),
  recordPayment: (weekStart, employeeId, amount, method) => post(Object.assign({ action: "recordPayrollPayment", weekStart, employeeId, amount, method }, sessionPayload()))
});

export function renderPayrollLogin() {
  return '<section class="payroll-login-wrap"><form id="payroll-login-form" class="payroll-login-card" aria-labelledby="payroll-login-title" aria-busy="false">' +
    '<div class="payroll-login-header"><span class="payroll-login-symbol" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v3"/></svg></span>' +
    '<div><h2 id="payroll-login-title">Login Payroll</h2><p class="page-description">Masuk untuk mengelola absensi dan penggajian.</p></div></div>' +
    '<label>Nama pengguna<input id="payroll-username" autocomplete="username" value="admin" required></label>' +
    '<label>Kata sandi<input id="payroll-password" type="password" autocomplete="current-password" required></label>' +
    '<p id="payroll-login-error" class="payroll-login-error" role="alert"></p>' +
    '<button class="btn btn-primary btn-sm payroll-save-attendance-btn payroll-login-submit" type="submit" aria-live="polite" aria-busy="false"><span class="payroll-save-spinner" aria-hidden="true"></span><span data-login-label>Masuk</span></button>' +
    '<small>Sesi berakhir otomatis setelah 10 menit.</small></form></section>';
}

export async function payrollHealth() {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(PAYROLL_GAS_URL + "?action=health", {
      cache: "no-store", credentials: "omit", signal: controller.signal
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const result = await response.json();
    return result?.success === true ? result.data : null;
  } finally {
    window.clearTimeout(timer);
  }
}

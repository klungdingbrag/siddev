/**
 * Payroll API Web App.
 *
 * This project is intentionally separate from the Invoice GAS project.
 * All sensitive actions use POST and require a short-lived server-side session.
 */

var PAYROLL_BUILD = "payroll-finalize-v9a";
var PAYROLL_SESSION_TTL_SECONDS = 600;
var PAYROLL_LOGIN_WINDOW_SECONDS = 900;
var PAYROLL_LOGIN_MAX_FAILURES = 5;
var PAYROLL_LATE_RATE_PER_HOUR = 10000;
var PAYROLL_OVERTIME_RATE_PER_HOUR = 20000;
var PAYROLL_HOUR_STEP = 0.25;

function doGet(e) {
  var action = e && e.parameter ? String(e.parameter.action || "health") : "health";
  if (action === "" || action === "health") {
    return payrollJson_({
      success: true,
      data: {
        status: "ok",
        service: "payroll-api",
        build: PAYROLL_BUILD,
        message: "Health check tidak membaca data payroll."
      }
    });
  }
  return payrollJson_({
    success: false,
    code: "GET_NOT_SUPPORTED",
    message: "Gunakan POST untuk action Payroll."
  });
}

function doPost(e) {
  try {
    var payload = payrollParseRequest_(e);
    var action = String(payload.action || "").trim();
    if (!action) payrollThrow_("ACTION_REQUIRED", "Action wajib diisi.");

    if (action === "login") {
      return payrollJson_({ success: true, data: payrollLogin_(payload) });
    }
    if (action === "logout") {
      payrollLogout_(payload.sessionToken);
      return payrollJson_({ success: true, data: { status: "logged_out" } });
    }

    var session = payrollRequireSession_(payload.sessionToken);
    var result = payrollDispatch_(action, payload, session);
    return payrollJson_({ success: true, data: result });
  } catch (error) {
    var code = error && error.payrollCode ? error.payrollCode : "PAYROLL_REQUEST_FAILED";
    var message = error && error.payrollCode && error.message ? error.message : "Permintaan Payroll gagal.";
    return payrollJson_({ success: false, code: code, message: message });
  }
}

function payrollDispatch_(action, payload, session) {
  switch (action) {
    case "listEmployees":
      return payrollListEmployees_(payload);
    case "saveEmployee":
      return payrollSaveEmployee_(payload, session);
    case "deactivateEmployee":
      return payrollDeactivateEmployee_(payload, session);
    case "getAttendance":
      return payrollGetAttendance_(payload);
    case "getAttendanceWeek":
      return payrollGetAttendanceWeek_(payload);
    case "saveAttendanceChecked":
    case "saveAttendance":
      return payrollSaveAttendance_(payload, session);
    case "getPayrollSummary":
      return payrollGetSummary_(payload);
    case "getPayrollDetail":
      return payrollGetDetail_(payload);
    case "savePayrollAdjustments":
      return payrollSaveAdjustments_(payload, session);
    case "savePayrollAdjustment":
      return payrollSaveAdjustment_(payload, session);
    case "finalizePayrollChecked":
    case "finalizePayroll":
      return payrollFinalize_(payload, session);
    case "recordPayrollPayment":
      return payrollRecordPayment_(payload, session);
    default:
      payrollThrow_("ACTION_NOT_ALLOWED", "Action Payroll tidak dikenal atau tidak diizinkan.");
  }
}

function payrollParseRequest_(e) {
  if (!e || !e.postData || typeof e.postData.contents !== "string") {
    payrollThrow_("INVALID_REQUEST", "Body JSON tidak ditemukan.");
  }
  if (e.postData.contents.length > 500000) {
    payrollThrow_("REQUEST_TOO_LARGE", "Ukuran request melebihi batas.");
  }
  try {
    var payload = JSON.parse(e.postData.contents);
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      payrollThrow_("INVALID_REQUEST", "Body request harus berupa object JSON.");
    }
    return payload;
  } catch (error) {
    if (error && error.payrollCode) throw error;
    payrollThrow_("INVALID_JSON", "Body request bukan JSON valid.");
  }
}

function payrollJson_(value) {
  return ContentService
    .createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function payrollThrow_(code, message) {
  var error = new Error(message);
  error.payrollCode = code;
  throw error;
}

function payrollLogin_(payload) {
  var username = String(payload.username || "").trim();
  var password = String(payload.password || "");
  var properties = PropertiesService.getScriptProperties();
  var expectedUsername = String(properties.getProperty("PAYROLL_ADMIN_USERNAME") || "admin");
  var salt = properties.getProperty("PAYROLL_PASSWORD_SALT");
  var expectedHash = properties.getProperty("PAYROLL_PASSWORD_HASH");

  if (!salt || !expectedHash) {
    payrollThrow_("AUTH_NOT_CONFIGURED", "Login Payroll belum disiapkan oleh owner.");
  }
  if (!username || username.length > 80 || !password || password.length > 256) {
    payrollRegisterLoginFailure_();
    payrollThrow_("LOGIN_INVALID", "Nama pengguna atau kata sandi salah.");
  }

  payrollAssertLoginNotLocked_();

  var suppliedHash = payrollPasswordHash_(salt, password);
  var usernameMatches = payrollConstantTimeEqual_(username.toLowerCase(), expectedUsername.toLowerCase());
  var passwordMatches = payrollConstantTimeEqual_(suppliedHash, expectedHash);

  if (!usernameMatches || !passwordMatches) {
    payrollRegisterLoginFailure_();
    payrollThrow_("LOGIN_INVALID", "Nama pengguna atau kata sandi salah.");
  }

  payrollClearLoginFailures_();
  var token = Utilities.getUuid() + "." + Utilities.getUuid() + "." + Utilities.getUuid();
  var now = Date.now();
  var expiresAt = now + PAYROLL_SESSION_TTL_SECONDS * 1000;
  var propertiesEpoch = Number(properties.getProperty("PAYROLL_SESSION_EPOCH") || "1");
  var sessionValue = JSON.stringify({
    username: expectedUsername,
    expiresAt: expiresAt,
    epoch: propertiesEpoch
  });

  CacheService.getScriptCache().put(payrollSessionCacheKey_(token), sessionValue, PAYROLL_SESSION_TTL_SECONDS);

  return {
    username: expectedUsername,
    sessionToken: token,
    expiresAt: new Date(expiresAt).toISOString(),
    expiresInSeconds: PAYROLL_SESSION_TTL_SECONDS
  };
}

function payrollLogout_(token) {
  if (!token || typeof token !== "string" || token.length > 300) return;
  CacheService.getScriptCache().remove(payrollSessionCacheKey_(token));
}

function payrollRequireSession_(token) {
  if (!token || typeof token !== "string" || token.length > 300) {
    payrollThrow_("SESSION_REQUIRED", "Silakan login kembali untuk membuka Payroll.");
  }

  var cached = CacheService.getScriptCache().get(payrollSessionCacheKey_(token));
  if (!cached) {
    payrollThrow_("SESSION_EXPIRED", "Sesi tidak tersedia atau sudah berakhir. Silakan login kembali.");
  }

  var session;
  try {
    session = JSON.parse(cached);
  } catch (error) {
    payrollThrow_("SESSION_INVALID", "Sesi tidak valid. Silakan login kembali.");
  }

  var currentEpoch = Number(PropertiesService.getScriptProperties().getProperty("PAYROLL_SESSION_EPOCH") || "1");
  if (!session.username || Number(session.expiresAt) <= Date.now() || Number(session.epoch) !== currentEpoch) {
    CacheService.getScriptCache().remove(payrollSessionCacheKey_(token));
    payrollThrow_("SESSION_EXPIRED", "Sesi sudah berakhir. Silakan login kembali.");
  }
  return { username: String(session.username) };
}

function payrollSessionCacheKey_(token) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token, Utilities.Charset.UTF_8);
  return "payroll-session-" + Utilities.base64EncodeWebSafe(digest);
}

function payrollPasswordHash_(salt, password) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + "\n" + String(password),
    Utilities.Charset.UTF_8
  );
  return Utilities.base64EncodeWebSafe(digest);
}

function payrollConstantTimeEqual_(left, right) {
  left = String(left || "");
  right = String(right || "");
  var maxLength = Math.max(left.length, right.length);
  var difference = left.length ^ right.length;
  for (var index = 0; index < maxLength; index++) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

function payrollAssertLoginNotLocked_() {
  var properties = PropertiesService.getScriptProperties();
  var state = payrollReadLoginState_(properties);
  if (Number(state.lockedUntil || 0) > Date.now()) {
    payrollThrow_("LOGIN_TEMPORARILY_BLOCKED", "Login ditahan sementara setelah beberapa percobaan gagal. Coba lagi nanti.");
  }
}

function payrollRegisterLoginFailure_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var properties = PropertiesService.getScriptProperties();
    var state = payrollReadLoginState_(properties);
    var now = Date.now();
    var windowMs = PAYROLL_LOGIN_WINDOW_SECONDS * 1000;

    if (!state.windowStart || now - Number(state.windowStart) > windowMs) {
      state = { windowStart: now, failures: 0, lockedUntil: 0 };
    }
    state.failures = Number(state.failures || 0) + 1;
    if (state.failures >= PAYROLL_LOGIN_MAX_FAILURES) {
      state.lockedUntil = now + windowMs;
    }
    properties.setProperty("PAYROLL_LOGIN_ATTEMPTS", JSON.stringify(state));
  } finally {
    lock.releaseLock();
  }
}

function payrollReadLoginState_(properties) {
  var raw = properties.getProperty("PAYROLL_LOGIN_ATTEMPTS");
  if (!raw) return { windowStart: 0, failures: 0, lockedUntil: 0 };
  try {
    return JSON.parse(raw);
  } catch (error) {
    return { windowStart: 0, failures: 0, lockedUntil: 0 };
  }
}

function payrollClearLoginFailures_() {
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    PropertiesService.getScriptProperties().deleteProperty("PAYROLL_LOGIN_ATTEMPTS");
  } finally {
    lock.releaseLock();
  }
}

// Apps Script globals live only for this execution. Never cache employee rows here.
var payrollCheckedBook_ = null;
var payrollSheetZone_ = null;
var PAYROLL_BUSINESS_ZONE = "Asia/Jakarta";

function payrollReadySpreadsheet_() {
  if (payrollCheckedBook_) return payrollCheckedBook_;
  var spreadsheet = payrollGetSpreadsheet_();
  PAYROLL_SHEET_SCHEMAS.forEach(function(schema) {
    var sheet = spreadsheet.getSheetByName(schema.name);
    if (!sheet || sheet.getLastRow() === 0) {
      payrollThrow_("PAYROLL_SETUP_REQUIRED", "Jalankan setupPayrollSheets() sebelum menggunakan API Payroll.");
    }
    var actual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0]
      .map(function(value) { return String(value).trim(); });
    var correct = actual.length === schema.headers.length &&
      schema.headers.every(function(header, index) { return actual[index] === header; });
    if (!correct) payrollThrow_("PAYROLL_SCHEMA_MISMATCH", "Header tab " + schema.name + " tidak cocok dengan skema Payroll.");
  });
  payrollCheckedBook_ = spreadsheet;
  return spreadsheet;
}

function payrollReadRecords_(sheetName) {
  var spreadsheet = payrollReadySpreadsheet_();
  var sheet = spreadsheet.getSheetByName(sheetName);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  var headers = values[0].map(function(value) { return String(value).trim(); });
  var records = [];
  for (var rowIndex = 1; rowIndex < values.length; rowIndex++) {
    var valuesRow = values[rowIndex];
    if (valuesRow.every(function(value) { return value === "" || value === null; })) continue;
    var record = {};
    headers.forEach(function(header, columnIndex) {
      var value = valuesRow[columnIndex];
      // Native date cells represent the calendar day displayed in the sheet.
      // Leave ISO strings and audit timestamps untouched.
      if (value instanceof Date && /^(date|week_start|week_end|start_date|end_date|paid_at)$/.test(header)) {
        if (!payrollSheetZone_) payrollSheetZone_ = spreadsheet.getSpreadsheetTimeZone();
        value = Utilities.formatDate(value, payrollSheetZone_, "yyyy-MM-dd");
      }
      record[header] = value;
    });
    records.push(record);
  }
  return records;
}

function payrollWriteRecord_(sheetName, keyHeader, keyValue, record) {
  var spreadsheet = payrollReadySpreadsheet_();
  var sheet = spreadsheet.getSheetByName(sheetName);
  var headers = PAYROLL_SHEET_SCHEMAS.filter(function(schema) { return schema.name === sheetName; })[0].headers;
  var values = sheet.getDataRange().getValues();
  var keyIndex = headers.indexOf(keyHeader);
  var targetRow = 0;

  for (var index = 1; index < values.length; index++) {
    if (String(values[index][keyIndex]) === String(keyValue)) {
      targetRow = index + 1;
      break;
    }
  }
  if (!targetRow) targetRow = Math.max(sheet.getLastRow() + 1, 2);

  var output = headers.map(function(header) {
    return payrollCellValue_(record[header]);
  });
  sheet.getRange(targetRow, 1, 1, headers.length).setValues([output]);
  return targetRow;
}

function payrollAppendRecord_(sheetName, record) {
  var spreadsheet = payrollReadySpreadsheet_();
  var sheet = spreadsheet.getSheetByName(sheetName);
  var headers = PAYROLL_SHEET_SCHEMAS.filter(function(schema) { return schema.name === sheetName; })[0].headers;
  var output = headers.map(function(header) { return payrollCellValue_(record[header]); });
  sheet.getRange(Math.max(sheet.getLastRow() + 1, 2), 1, 1, headers.length).setValues([output]);
}

function payrollCellValue_(value) {
  if (value === undefined || value === null) return "";
  if (typeof value === "string" && /^[=+\-@]/.test(value)) return "'" + value;
  return value;
}

function payrollWithLock_(callback) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var result = callback();
    SpreadsheetApp.flush();
    return result;
  } finally {
    lock.releaseLock();
  }
}

function payrollAudit_(actor, action, entityType, entityId, summary) {
  payrollAppendRecord_("PayrollAuditLog", {
    event_id: "AUD-" + Utilities.getUuid(),
    occurred_at: new Date().toISOString(),
    actor: actor || "system",
    action: action,
    entity_type: entityType,
    entity_id: entityId || "",
    summary: String(summary || "").slice(0, 500)
  });
}

function payrollListEmployees_(payload) {
  var includeInactive = payload.includeInactive === true;
  var records = payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_);
  var employees = includeInactive ? records : records.filter(function(employee) { return employee.status === "ACTIVE"; });
  employees.sort(function(a, b) { return a.name.localeCompare(b.name, "id"); });
  return { employees: employees };
}

function payrollSaveEmployee_(payload, session) {
  return payrollWithLock_(function() {
    var name = payrollCleanText_(payload.name, 120, true, "Nama karyawan");
    var startDate = payrollDateKey_(payload.startDate || payrollToday_());
    var endDate = payload.endDate ? payrollDateKey_(payload.endDate) : "";
    var dailyWage = payrollAmount_(payload.dailyWage, "Upah harian", false);
    if (dailyWage <= 0) payrollThrow_("INVALID_WAGE", "Upah harian harus lebih besar dari nol.");
    if (endDate && endDate < startDate) payrollThrow_("INVALID_DATE_RANGE", "Tanggal berhenti tidak boleh sebelum tanggal mulai.");

    var address = payrollCleanText_(payload.address || "", 300, false, "Alamat");
    var phone = payrollCleanText_(payload.phone || "", 40, false, "Nomor HP");
    var all = payrollReadRecords_("PayrollEmployees");
    var employeeId = String(payload.employeeId || "").trim();
    var existing = employeeId ? all.filter(function(item) { return String(item.employee_id) === employeeId; })[0] : null;
    if (employeeId && !existing) payrollThrow_("EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");

    if (!employeeId) employeeId = "KRY-" + payrollToday_().replace(/-/g, "") + "-" + Utilities.getUuid().slice(0, 8).toUpperCase();
    var now = new Date().toISOString();
    var status = String(payload.status || (existing ? existing.status : "ACTIVE")).toUpperCase();
    if (status !== "ACTIVE" && status !== "INACTIVE") payrollThrow_("INVALID_STATUS", "Status karyawan tidak valid.");
    if (status === "INACTIVE" && !endDate) endDate = existing && existing.end_date ? payrollDateKey_(existing.end_date) : payrollToday_();

    var record = {
      employee_id: employeeId,
      name: name,
      address: address,
      phone: phone,
      start_date: startDate,
      end_date: endDate,
      daily_wage: dailyWage,
      status: status,
      created_at: existing ? existing.created_at : now,
      updated_at: now
    };
    payrollWriteRecord_("PayrollEmployees", "employee_id", employeeId, record);
    payrollAudit_(session.username, existing ? "UPDATE_EMPLOYEE" : "CREATE_EMPLOYEE", "employee", employeeId, "Profil karyawan disimpan.");
    return { employee: payrollEmployeeFromRecord_(record) };
  });
}

function payrollDeactivateEmployee_(payload, session) {
  return payrollWithLock_(function() {
    var employeeId = String(payload.employeeId || "").trim();
    if (!employeeId) payrollThrow_("EMPLOYEE_ID_REQUIRED", "ID karyawan wajib diisi.");
    var all = payrollReadRecords_("PayrollEmployees");
    var existing = all.filter(function(item) { return String(item.employee_id) === employeeId; })[0];
    if (!existing) payrollThrow_("EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");

    existing.status = "INACTIVE";
    existing.end_date = payload.endDate ? payrollDateKey_(payload.endDate) : payrollToday_();
    existing.updated_at = new Date().toISOString();
    payrollWriteRecord_("PayrollEmployees", "employee_id", employeeId, existing);
    payrollAudit_(session.username, "DEACTIVATE_EMPLOYEE", "employee", employeeId, "Karyawan dinonaktifkan; riwayat dipertahankan.");
    return { employeeId: employeeId, status: "INACTIVE", endDate: existing.end_date };
  });
}

function payrollEmployeeFromRecord_(record) {
  return {
    employeeId: String(record.employee_id || ""),
    name: String(record.name || ""),
    address: String(record.address || ""),
    phone: String(record.phone || ""),
    startDate: payrollDateKey_(record.start_date || payrollToday_()),
    endDate: record.end_date ? payrollDateKey_(record.end_date) : "",
    dailyWage: Number(record.daily_wage || 0),
    status: String(record.status || "ACTIVE").toUpperCase(),
    createdAt: String(record.created_at || ""),
    updatedAt: String(record.updated_at || "")
  };
}

function payrollGetAttendance_(payload) {
  var date = payrollDateKey_(payload.date);
  var weekStart = payrollWeekStartForDate_(date);
  var employees = payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_);
  var existing = payrollReadRecords_("PayrollAttendance").filter(function(record) {
    return payrollDateKey_(record.date) === date;
  });
  var byEmployee = {};
  existing.forEach(function(record) { byEmployee[String(record.employee_id)] = record; });

  var period = payrollFindPeriod_(weekStart);
  var periodStatus = period ? String(period.status) : "DRAFT";
  var editable = ["FINALIZED", "PAID"].indexOf(periodStatus) < 0;
  var rows = employees.filter(function(employee) { return payrollEmployeeActiveOn_(employee, date); })
    .sort(function(a, b) { return a.name.localeCompare(b.name, "id"); })
    .map(function(employee) {
      var record = byEmployee[employee.employeeId];
      return {
        employeeId: employee.employeeId,
        name: employee.name,
        dailyWage: employee.dailyWage,
        status: record ? String(record.status) : "UNRECORDED",
        lateHours: record ? Number(record.late_hours || 0) : 0,
        overtimeHours: record ? Number(record.overtime_hours || 0) : 0,
        note: record ? String(record.note || "") : "",
        savedAt: record ? String(record.updated_at || "") : ""
      };
    });

  return { date: date, weekStart: weekStart, periodStatus: periodStatus, editable: editable, rows: rows };
}

// A content version is not authorization. Every request still requires its session.
function payrollReviewVersion_(value) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,
    JSON.stringify(value), Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(bytes);
}

// Both weekly reads use the same date + employee keys, independent of sheet order.
function payrollAttendanceVersion_(weekStart, employees, attendanceMap) {
  var weekEnd = payrollAddDays_(weekStart, 6);
  var roster = employees.filter(function(e) {
    return (!e.startDate || e.startDate <= weekEnd) && (!e.endDate || e.endDate >= weekStart) &&
      (e.status === "ACTIVE" || e.endDate);
  }).map(function(e) {
    return [e.employeeId, e.name, e.dailyWage, e.startDate, e.endDate, e.status];
  }).sort(function(a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var days = Object.keys(attendanceMap).sort().map(function(key) {
    var record = attendanceMap[key];
    return [key, String(record.status), Number(record.late_hours || 0), Number(record.overtime_hours || 0)];
  });
  return payrollReviewVersion_([weekStart, roster, days]);
}

function payrollGetAttendanceWeek_(payload) {
  var weekStart = payrollWeekStart_(payload.weekStart);
  var weekEnd = payrollAddDays_(weekStart, 6);
  var employees = payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_);
  var attendanceRecords = payrollReadRecords_("PayrollAttendance").filter(function(record) {
    var date = payrollDateKey_(record.date);
    return date >= weekStart && date <= weekEnd;
  });
  var attendanceMap = {};
  attendanceRecords.forEach(function(record) {
    attendanceMap[payrollDateKey_(record.date) + "|" + String(record.employee_id)] = record;
  });

  var period = payrollFindPeriod_(weekStart);
  var periodStatus = period ? String(period.status) : "DRAFT";
  var editable = ["FINALIZED", "PAID"].indexOf(periodStatus) < 0;
  var days = [];
  for (var dayIndex = 0; dayIndex < 7; dayIndex++) {
    var date = payrollAddDays_(weekStart, dayIndex);
    var rows = employees.filter(function(employee) {
      return payrollEmployeeActiveOn_(employee, date);
    }).sort(function(a, b) {
      return a.name.localeCompare(b.name, "id");
    }).map(function(employee) {
      var record = attendanceMap[date + "|" + employee.employeeId];
      return {
        employeeId: employee.employeeId,
        name: employee.name,
        dailyWage: employee.dailyWage,
        status: record ? String(record.status) : "UNRECORDED",
        lateHours: record ? Number(record.late_hours || 0) : 0,
        overtimeHours: record ? Number(record.overtime_hours || 0) : 0,
        note: record ? String(record.note || "") : "",
        savedAt: record ? String(record.updated_at || "") : ""
      };
    });
    days.push({ date: date, weekStart: weekStart, periodStatus: periodStatus, editable: editable, rows: rows });
  }
  return { weekStart: weekStart, weekEnd: weekEnd, periodStatus: periodStatus, editable: editable, days: days,
    attendanceVersion: editable ? payrollAttendanceVersion_(weekStart, employees, attendanceMap) : null };
}

// Requires the advanced Google Sheets service (Sheets v4).
// Caller holds the script lock. Stage only the intended cells, then commit once.
function payrollCommitBatch_(groups, actor, action, entityType, entityId, summary) {
  if (typeof Sheets === "undefined" || !Sheets.Spreadsheets) {
    payrollThrow_("SHEETS_SERVICE_REQUIRED", "Aktifkan layanan Google Sheets API di GAS Payroll.");
  }
  var book = payrollReadySpreadsheet_();
  var requests = [];
  var audit = { event_id: "AUD-" + Utilities.getUuid(), occurred_at: new Date().toISOString(),
    actor: actor || "system", action: action, entity_type: entityType,
    entity_id: entityId || "", summary: String(summary || "").slice(0, 500) };
  groups.concat([{ name: "PayrollAuditLog", records: [audit], append: true }]).forEach(function(group) {
    var sheet = book.getSheetByName(group.name);
    var sheetId = sheet.getSheetId();
    var headers = PAYROLL_SHEET_SCHEMAS.find(function(s) { return s.name === group.name; }).headers;
    var last = sheet.getLastRow();
    var positions = new Map();
    if (last > 1 && !group.append) {
      sheet.getRange(2, 1, last - 1, 1).getValues().forEach(function(row, index) {
        var key = String(row[0]);
        if (key && !positions.has(key)) positions.set(key, index + 1);
      });
    }
    var added = [];
    var seen = new Set();
    group.records.forEach(function(record) {
      var id = String(record[headers[0]] || "");
      if (!id || seen.has(id)) payrollThrow_("INVALID_BATCH_KEY", "ID baris kosong atau ganda.");
      seen.add(id);
      var row = { values: headers.map(function(header) {
        var value = record[header];
        if (value == null || value === "") return {};
        // Typed strings are literal, including leading formula characters.
        if (value instanceof Date) value = value.toISOString();
        return { userEnteredValue: typeof value === "number" ? { numberValue: value } : { stringValue: String(value) } };
      }) };
      if (!positions.has(id)) added.push(row);
      else requests.push({ updateCells: { start: { sheetId: sheetId, rowIndex: positions.get(id), columnIndex: 0 },
        rows: [row], fields: "userEnteredValue" } });
    });
    if (added.length) {
      var extra = last + added.length - sheet.getMaxRows();
      if (extra > 0) requests.push({ appendDimension: { sheetId: sheetId, dimension: "ROWS", length: extra } });
      requests.push({ updateCells: { start: { sheetId: sheetId, rowIndex: last, columnIndex: 0 },
        rows: added, fields: "userEnteredValue" } });
    }
  });
  Sheets.Spreadsheets.batchUpdate({ requests: requests }, book.getId());
}

function payrollSaveAttendance_(payload, session) {
  return payrollWithLock_(function() {
    var date = payrollDateKey_(payload.date);
    var weekStart = payrollWeekStartForDate_(date);
    var period = payrollFindPeriod_(weekStart);
    if (period && ["FINALIZED", "PAID"].indexOf(String(period.status)) >= 0) {
      payrollThrow_("PERIOD_ALREADY_FINALIZED", "Absensi periode yang sudah difinalkan tidak dapat diubah melalui action biasa.");
    }
    var entries = payload.entries;
    if (!Array.isArray(entries) || entries.length === 0 || entries.length > 200) {
      payrollThrow_("INVALID_ATTENDANCE_ROWS", "Daftar absensi harus berisi 1 sampai 200 baris.");
    }

    var allEmployees = payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_);
    var attendanceRecords = payrollReadRecords_("PayrollAttendance");
    var byEmployee = new Map();
    attendanceRecords.forEach(function(record) {
      if (payrollDateKey_(record.date) !== date) return;
      var id = String(record.employee_id);
      if (byEmployee.has(id)) payrollThrow_("DUPLICATE_ATTENDANCE", "Ada absensi ganda pada tanggal ini. Periksa PayrollAttendance.");
      byEmployee.set(id, record);
    });
    var employeeMap = {};
    allEmployees.forEach(function(employee) { employeeMap[employee.employeeId] = employee; });
    var seen = {};
    var now = new Date().toISOString();

    var pendingAttendance = entries.map(function(entry) {
      var employeeId = String(entry.employeeId || "").trim();
      if (!employeeId || seen[employeeId]) payrollThrow_("DUPLICATE_EMPLOYEE", "ID karyawan kosong atau muncul lebih dari sekali.");
      seen[employeeId] = true;

      var employee = employeeMap[employeeId];
      if (!employee) payrollThrow_("EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan: " + employeeId);
      if (!payrollEmployeeActiveOn_(employee, date)) {
        payrollThrow_("EMPLOYEE_INACTIVE_ON_DATE", "Karyawan tidak aktif pada tanggal " + date + ".");
      }

      var status = String(entry.status || "").toUpperCase();
      if (["FULL_DAY", "HALF_DAY", "ABSENT"].indexOf(status) < 0) {
        payrollThrow_("INVALID_ATTENDANCE_STATUS", "Status harus FULL_DAY, HALF_DAY, atau ABSENT.");
      }
      var lateHours = payrollHours_(entry.lateHours, "Jam terlambat", 8);
      var overtimeHours = payrollHours_(entry.overtimeHours, "Jam lembur", 24);
      if (status === "ABSENT" && (lateHours > 0 || overtimeHours > 0)) {
        payrollThrow_("ABSENT_HOURS_NOT_ALLOWED", "Jam terlambat/lembur harus nol jika status tidak hadir.");
      }
      // Compare the snapshot displayed to the admin inside the same lock as the write.
      var existing = byEmployee.get(employeeId);
      var original = entry.original;
      if (!original) payrollThrow_("ATTENDANCE_REFRESH_REQUIRED", "Muat ulang halaman Payroll untuk menggunakan perlindungan absensi terbaru.");
      if (original.status !== (existing ? String(existing.status) : "UNRECORDED") ||
          original.lateHours !== Number(existing && existing.late_hours || 0) ||
          original.overtimeHours !== Number(existing && existing.overtime_hours || 0) ||
          original.savedAt !== String(existing && existing.updated_at || "")) {
        payrollThrow_("ATTENDANCE_CONFLICT", "Absensi " + employee.name + " sudah berubah. Tidak ada baris yang disimpan. Catat isian Anda, lalu klik Refresh data.");
      }
      // The attendance screen does not edit notes. Keep the latest stored value.
      var note = existing && existing.note != null ? String(existing.note) : "";

      var record = {
        attendance_id: existing ? existing.attendance_id : "ATT-" + Utilities.getUuid(),
        date: date,
        week_start: weekStart,
        employee_id: employeeId,
        status: status,
        late_hours: lateHours,
        overtime_hours: overtimeHours,
        note: note,
        created_at: existing ? existing.created_at : now,
        updated_at: now,
        updated_by: session.username
      };
      return record;
    });

    payrollCommitBatch_([{ name: "PayrollAttendance", records: pendingAttendance }], session.username, "SAVE_ATTENDANCE", "attendance_date", date, entries.length + " baris absensi disimpan.");
    return { date: date, weekStart: weekStart, savedRows: entries.length, savedAt: now };
  });
}

function payrollGetSummary_(payload) {
  return payrollBuildSummary_(payload.weekStart);
}

function payrollGetDetail_(payload) {
  var weekStart = payrollWeekStart_(payload.weekStart);
  var summary = payrollBuildSummary_(weekStart);
  var employeeId = String(payload.employeeId || "").trim();
  if (!employeeId) return summary;

  var rows = (summary.rows || []).filter(function(row) { return row.employeeId === employeeId; });
  return { period: summary.period, rows: rows, missingAttendanceCount: summary.missingAttendanceCount, policyReady: summary.policyReady };
}

// Validate the entire weekly edit before committing rows and audit together.
function payrollSaveAdjustments_(payload, session) {
  return payrollWithLock_(function() {
    var week = payrollWeekStart_(payload.weekStart);
    var period = payrollFindPeriod_(week);
    if (period && String(period.status) !== "DRAFT") {
      payrollThrow_("PERIOD_ALREADY_FINALIZED", "Periode sudah terkunci.");
    }
    if (!Array.isArray(payload.entries) || !payload.entries.length) {
      payrollThrow_("EMPTY_ADJUSTMENTS", "Tidak ada perubahan penyesuaian.");
    }
    var employees = new Map();
    payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_).forEach(function(employee) {
      employees.set(employee.employeeId, employee);
    });
    var previous = new Map();
    payrollReadRecords_("PayrollAdjustments").forEach(function(record) {
      if (payrollWeekStart_(record.week_start) !== week) return;
      var id = String(record.employee_id);
      if (previous.has(id)) payrollThrow_("DUPLICATE_ADJUSTMENT", "Ada penyesuaian ganda pada minggu ini. Periksa Spreadsheet.");
      previous.set(id, record);
    });
    var now = new Date().toISOString();
    var seen = new Set();
    var records = payload.entries.map(function(entry) {
      var id = String(entry && entry.employeeId || "").trim();
      var employee = employees.get(id);
      if (!employee || seen.has(id) || !payrollEmployeeActiveDatesForWeek_(employee, week).length) {
        payrollThrow_("INVALID_EMPLOYEE", "Karyawan ganda atau tidak aktif dalam periode ini.");
      }
      seen.add(id);
      var old = previous.get(id);
      var base = entry.original;
      if (!base || base.bonusAmount !== Number(old && old.bonus_amount || 0) ||
          base.advanceAmount !== Number(old && old.advance_amount || 0) ||
          base.note !== String(old && old.note || "")) {
        payrollThrow_("ADJUSTMENT_CONFLICT", "Data berubah untuk " + employee.name + ". Catat perubahan Anda, lalu muat ulang sebelum menyimpan kembali.");
      }
      if (typeof entry.bonusAmount !== "number" || typeof entry.advanceAmount !== "number" ||
          typeof entry.note !== "string") payrollThrow_("INVALID_ADJUSTMENT", "Penyesuaian tidak lengkap.");
      return {
        adjustment_id: old ? old.adjustment_id : "ADJ-" + Utilities.getUuid(),
        week_start: week, employee_id: id,
        bonus_amount: payrollAmount_(entry.bonusAmount, "Bonus", true),
        advance_amount: payrollAmount_(entry.advanceAmount, "Kasbon baru", true),
        note: entry.note === base.note ? base.note : payrollCleanText_(entry.note, 300, false, "Catatan"),
        created_at: old ? old.created_at : now, updated_at: now, updated_by: session.username
      };
    });
    payrollCommitBatch_([{ name: "PayrollAdjustments", records: records }], session.username,
      "SAVE_ADJUSTMENTS", "adjustment_week", week, records.length + " penyesuaian mingguan disimpan.");
    return { weekStart: week, savedRows: records.length };
  });
}

function payrollSaveAdjustment_(payload, session) {
  return payrollWithLock_(function() {
    var weekStart = payrollWeekStart_(payload.weekStart);
    var employeeId = String(payload.employeeId || "").trim();
    if (!employeeId) payrollThrow_("EMPLOYEE_ID_REQUIRED", "ID karyawan wajib diisi.");

    var period = payrollFindPeriod_(weekStart);
    if (period && ["FINALIZED", "PAID"].indexOf(String(period.status)) >= 0) {
      payrollThrow_("PERIOD_ALREADY_FINALIZED", "Periode sudah difinalkan. Buat revisi tercatat melalui prosedur koreksi.");
    }

    var employee = payrollFindEmployee_(employeeId);
    if (!employee) payrollThrow_("EMPLOYEE_NOT_FOUND", "Karyawan tidak ditemukan.");
    if (!payrollEmployeeActiveDatesForWeek_(employee, weekStart).length) {
      payrollThrow_("EMPLOYEE_NOT_ACTIVE_IN_WEEK", "Karyawan tidak aktif pada periode tersebut.");
    }
    var bonusAmount = payrollAmount_(payload.bonusAmount, "Bonus", true);
    var advanceAmount = payrollAmount_(payload.advanceAmount, "Kasbon baru", true);
    var note = payrollCleanText_(payload.note || "", 300, false, "Catatan");
    var existing = payrollReadRecords_("PayrollAdjustments").filter(function(record) {
      return payrollWeekStart_(record.week_start) === weekStart && String(record.employee_id) === employeeId;
    })[0];
    // Older clients send an empty note even for amount-only edits.
    if (!note && payload.clearNote !== true && existing) {
      note = String(existing.note || "");
    }
    var now = new Date().toISOString();

    var record = {
      adjustment_id: existing ? existing.adjustment_id : "ADJ-" + Utilities.getUuid(),
      week_start: weekStart,
      employee_id: employeeId,
      bonus_amount: bonusAmount,
      advance_amount: advanceAmount,
      note: note,
      created_at: existing ? existing.created_at : now,
      updated_at: now,
      updated_by: session.username
    };
    payrollWriteRecord_("PayrollAdjustments", "adjustment_id", record.adjustment_id, record);
    payrollAudit_(session.username, "SAVE_ADJUSTMENT", "payroll_adjustment", record.adjustment_id, "Penyesuaian mingguan disimpan untuk " + employeeId + ".");
    return {
      employeeId: employeeId,
      weekStart: weekStart,
      bonusAmount: bonusAmount,
      advanceAmount: advanceAmount,
      updatedAt: now
    };
  });
}

function payrollBuildSummary_(inputWeekStart) {
  var weekStart = payrollWeekStart_(inputWeekStart);
  var weekEnd = payrollAddDays_(weekStart, 6);
  var periodId = payrollPeriodId_(weekStart);
  var period = payrollFindPeriod_(weekStart);

  if (period && ["FINALIZED", "PAID"].indexOf(String(period.status)) >= 0) {
    return payrollBuildFinalizedSummary_(period);
  }

  var employees = payrollReadRecords_("PayrollEmployees").map(payrollEmployeeFromRecord_);
  var attendance = payrollReadRecords_("PayrollAttendance").filter(function(record) {
    var date = payrollDateKey_(record.date);
    return date >= weekStart && date <= weekEnd;
  });
  var adjustments = payrollReadRecords_("PayrollAdjustments").filter(function(record) {
    return payrollWeekStart_(record.week_start) === weekStart;
  });
  var attendanceMap = {};
  attendance.forEach(function(record) {
    attendanceMap[payrollDateKey_(record.date) + "|" + String(record.employee_id)] = record;
  });
  var adjustmentMap = {};
  adjustments.forEach(function(record) { adjustmentMap[String(record.employee_id)] = record; });

  var weekDates = [];
  for (var day = 0; day < 7; day++) weekDates.push(payrollAddDays_(weekStart, day));

  var activeEmployees = employees.filter(function(employee) {
    return weekDates.some(function(date) { return payrollEmployeeActiveOn_(employee, date); });
  });
  var balances = payrollOpeningBalances_(activeEmployees, weekStart);
  var rows = activeEmployees.sort(function(a, b) { return a.name.localeCompare(b.name, "id"); })
    .map(function(employee) {
      var fullDays = 0;
      var halfDays = 0;
      var absentDays = 0;
      var lateHours = 0;
      var overtimeHours = 0;
      var missingDates = [];

      weekDates.forEach(function(date) {
        if (!payrollEmployeeActiveOn_(employee, date)) return;
        var record = attendanceMap[date + "|" + employee.employeeId];
        if (!record) {
          missingDates.push(date);
          return;
        }
        var status = String(record.status);
        if (status === "FULL_DAY") fullDays++;
        else if (status === "HALF_DAY") halfDays++;
        else if (status === "ABSENT") absentDays++;
        lateHours += Number(record.late_hours || 0);
        overtimeHours += Number(record.overtime_hours || 0);
      });

      var adjustment = adjustmentMap[employee.employeeId] || {};
      var bonusAmount = Number(adjustment.bonus_amount || 0);
      var newAdvanceAmount = Number(adjustment.advance_amount || 0);
      var openingAdvanceBalance = balances.has(employee.employeeId) ? balances.get(employee.employeeId) : 0;
      var advanceTotalDue = openingAdvanceBalance + newAdvanceAmount;
      var basePay = payrollMoney_(employee.dailyWage * (fullDays + halfDays * 0.5));
      var overtimePay = payrollMoney_(overtimeHours * PAYROLL_OVERTIME_RATE_PER_HOUR);
      var lateDeduction = payrollMoney_(lateHours * PAYROLL_LATE_RATE_PER_HOUR);
      var gross = basePay + overtimePay + bonusAmount;
      var maxDeductionPercent = payrollMaxDeductionPercent_();
      var reason = "";
      if (missingDates.length) reason = "Absensi belum lengkap: " + missingDates.join(", ");
      if (lateDeduction > gross) reason = payrollAppendReason_(reason, "Potongan terlambat melebihi pendapatan periode.");
      if (maxDeductionPercent !== null && lateDeduction > Math.floor(gross * maxDeductionPercent)) {
        reason = payrollAppendReason_(reason, "Potongan terlambat melampaui batas potongan yang dikonfigurasi.");
      }

      var maximumDeduction = maxDeductionPercent === null ? gross : Math.floor(gross * maxDeductionPercent);
      var availableAfterLate = Math.max(0, gross - lateDeduction);
      var advanceAllowance = Math.max(0, maximumDeduction - lateDeduction);
      var advanceDeducted = Math.min(advanceTotalDue, availableAfterLate, advanceAllowance);
      advanceDeducted = payrollMoney_(advanceDeducted);
      var closingAdvanceBalance = payrollMoney_(advanceTotalDue - advanceDeducted);
      var totalDeductions = payrollMoney_(lateDeduction + advanceDeducted);
      var netPay = payrollMoney_(Math.max(0, gross - totalDeductions));
      var reviewStatus = reason ? "REVIEW_REQUIRED" : "READY";

      return {
        employeeId: employee.employeeId,
        employeeName: employee.name,
        dailyWage: employee.dailyWage,
        fullDays: fullDays,
        halfDays: halfDays,
        absentDays: absentDays,
        missingDates: missingDates,
        basePay: basePay,
        lateHours: lateHours,
        lateDeduction: lateDeduction,
        overtimeHours: overtimeHours,
        overtimePay: overtimePay,
        adjustmentNote: String(adjustment.note || ""),
        bonusAmount: bonusAmount,
        openingAdvanceBalance: openingAdvanceBalance,
        newAdvanceAmount: newAdvanceAmount,
        advanceTotalDue: advanceTotalDue,
        advanceDeducted: advanceDeducted,
        closingAdvanceBalance: closingAdvanceBalance,
        grossBeforeDeductions: gross,
        totalDeductions: totalDeductions,
        netPay: netPay,
        reviewStatus: reviewStatus,
        reviewReason: reason,
        paymentStatus: "UNPAID"
      };
    });

  var missingCount = rows.reduce(function(total, row) { return total + row.missingDates.length; }, 0);
  var totalNetPay = rows.reduce(function(total, row) { return total + row.netPay; }, 0);
  var maxPercent = payrollMaxDeductionPercent_();

  var draft = {
    period: {
      periodId: periodId,
      weekStart: weekStart,
      weekEnd: weekEnd,
      status: "DRAFT",
      paymentDay: "Sabtu"
    },
    rows: rows,
    missingAttendanceCount: missingCount,
    policyReady: maxPercent !== null,
    maxDeductionPercent: maxPercent,
    totalNetPay: payrollMoney_(totalNetPay),
    rates: {
      latePerHour: PAYROLL_LATE_RATE_PER_HOUR,
      overtimePerHour: PAYROLL_OVERTIME_RATE_PER_HOUR,
      hourStep: PAYROLL_HOUR_STEP
    }
  };
  draft.attendanceVersion = payrollAttendanceVersion_(weekStart, employees, attendanceMap);
  draft.reviewVersion = payrollReviewVersion_(draft);
  return draft;
}

function payrollBuildFinalizedSummary_(period, committedDetails) {
  var periodId = String(period.period_id);
  var details = committedDetails || payrollReadRecords_("PayrollDetails").filter(function(record) {
    return String(record.period_id) === periodId;
  });
  var payments = payrollReadRecords_("PayrollPayments").filter(function(record) {
    return String(record.period_id) === periodId;
  });
  var paymentMap = {};
  payments.forEach(function(payment) { paymentMap[String(payment.employee_id)] = payment; });

  var rows = details.map(function(record) {
    var payment = paymentMap[String(record.employee_id)];
    return payrollDetailFromRecord_(record, payment);
  });
  return {
    period: {
      periodId: periodId,
      weekStart: payrollDateKey_(period.week_start),
      weekEnd: payrollDateKey_(period.week_end),
      status: String(period.status),
      paymentDay: "Sabtu",
      finalizedAt: String(period.finalized_at || "")
    },
    rows: rows,
    missingAttendanceCount: 0,
    policyReady: true,
    totalNetPay: Number(period.total_net_pay || 0),
    paymentCount: payments.length
  };
}

// Must run under the same script lock as the finalization batch.
function payrollCheckAdvanceOrder_(weekStart) {
  var closed = new Set();
  var latest = "";
  var current = null;
  payrollReadRecords_("PayrollPeriods").forEach(function(period) {
    var week = payrollDateKey_(period.week_start);
    if (week === weekStart) current = period;
    if (["FINALIZED", "PAID"].indexOf(String(period.status)) < 0) return;
    closed.add(week);
    if (week > latest) latest = week;
  });
  if (closed.has(weekStart)) {
    payrollThrow_("PERIOD_ALREADY_FINALIZED", "Periode sudah difinalkan.");
  }
  if (latest > weekStart) {
    payrollThrow_("LATER_PERIOD_FINALIZED", "Minggu " + latest + " sudah final atau dibayar. Finalisasi mundur diblokir untuk menjaga saldo kasbon. Tinjau riwayat sebelum koreksi.");
  }
  // Do not turn empty weeks or historical drafts before rollout into mandatory payrolls.
  var pending = "";
  var advances = new Map();
  payrollReadRecords_("PayrollAdjustments").forEach(function(row) {
    if (!(Number(row.advance_amount) > 0)) return;
    var week = payrollDateKey_(row.week_start);
    if (week === weekStart) {
      var id = String(row.employee_id);
      if (advances.has(id)) payrollThrow_("DUPLICATE_ADVANCE", "Periksa kasbon ganda sebelum finalisasi.");
      advances.set(id, Number(row.advance_amount));
    }
    if (week > latest && week < weekStart && (!pending || week < pending)) pending = week;
  });
  if (pending) {
    payrollThrow_("EARLIER_ADVANCE_PENDING", "Kasbon minggu " + pending + " belum difinalkan. Tinjau dan selesaikan minggu tersebut terlebih dahulu.");
  }
  return { current: current, advances: advances };
}

// Editor-only reconciliation. No employee names, IDs or monetary values in logs.
function auditPayrollAdvances7A() {
  return payrollWithLock_(function() {
    var periods = new Map(), balances = new Map(), issues = new Map();
    function flag(week, code) {
      if (!issues.has(week)) issues.set(week, new Set());
      issues.get(week).add(code);
    }
    payrollReadRecords_("PayrollPeriods").forEach(function(period) {
      if (["FINALIZED", "PAID"].indexOf(String(period.status)) < 0) return;
      var week = payrollDateKey_(period.week_start);
      if (periods.has(week)) flag(week, "DUPLICATE_PERIOD");
      periods.set(week, { id: String(period.period_id), count: Number(period.employee_count), employees: new Set() });
    });
    var latest = Array.from(periods.keys()).sort().pop();
    var rows = payrollReadRecords_("PayrollDetails").filter(function(row) {
      return String(row.review_status) === "FINALIZED";
    }).map(function(row) { return { week: payrollDateKey_(row.week_start), row: row }; });
    rows.sort(function(a, b) { return a.week.localeCompare(b.week); });
    rows.forEach(function(item) {
      var week = item.week, row = item.row, period = periods.get(week);
      var id = String(row.employee_id || "");
      if (!period || period.id !== String(row.period_id)) {
        flag(week, "UNMATCHED_DETAIL");
        return;
      }
      if (!id || period.employees.has(id)) flag(week, "INVALID_EMPLOYEE_DETAIL");
      period.employees.add(id);
      var fields = [row.opening_advance_balance, row.new_advance_amount, row.advance_total_due,
        row.advance_deducted, row.closing_advance_balance];
      if (fields.some(function(v) { return v == null || String(v).trim() === "" ||
          !Number.isSafeInteger(Number(v)) || Number(v) < 0; })) {
        flag(week, "INVALID_AMOUNT");
        return;
      }
      var amounts = fields.map(Number);
      if (amounts[0] !== (balances.get(id) || 0)) flag(week, "OPENING_MISMATCH");
      if (amounts[0] + amounts[1] !== amounts[2] || amounts[2] - amounts[3] !== amounts[4]) {
        flag(week, "BALANCE_MISMATCH");
      }
      balances.set(id, amounts[4]);
    });
    periods.forEach(function(period, week) {
      if (!period.count || period.count !== period.employees.size) flag(week, "DETAIL_COUNT");
    });
    payrollReadRecords_("PayrollAdjustments").forEach(function(row) {
      if (!(Number(row.advance_amount) > 0)) return;
      var week = payrollDateKey_(row.week_start);
      if (latest && week < latest && !periods.has(week)) flag(week, "SKIPPED_ADVANCE");
      if (periods.has(week) && !periods.get(week).employees.has(String(row.employee_id))) flag(week, "UNMATCHED_ADVANCE");
    });
    var findings = [];
    issues.forEach(function(codes, week) { findings.push({ weekStart: week, issues: Array.from(codes) }); });
    var result = { periodsChecked: periods.size, detailsChecked: rows.length, affectedPeriods: findings.length, findings: findings };
    Logger.log(JSON.stringify({
      periodsChecked: result.periodsChecked,
      detailsChecked: result.detailsChecked,
      affectedPeriods: result.affectedPeriods
    }));
    return result;
  });
}

function payrollFinalize_(payload, session) {
  var weekStart = payrollWeekStart_(payload.weekStart);
  return payrollWithLock_(function() {
    if (typeof payload.reviewVersion !== "string" || !payload.reviewVersion.trim()) {
      payrollThrow_("PAYROLL_REVIEW_MISSING", "Versi rekap belum tersedia. Muat ulang halaman Payroll dan periksa kembali rekap.");
    }
    var order = payrollCheckAdvanceOrder_(weekStart);
    var existingPeriod = order.current;
    var policy = payrollMaxDeductionPercent_();
    if (policy === null) {
      payrollThrow_("DEDUCTION_POLICY_REQUIRED", "Atur Script Property PAYROLL_MAX_DEDUCTION_PERCENT setelah batas kebijakan potongan ditinjau.");
    }
    var summary = payrollBuildSummary_(weekStart);
    // Compare and commit this same snapshot under payrollWithLock_.
    if (!summary.reviewVersion || summary.reviewVersion !== payload.reviewVersion) {
      payrollThrow_("PAYROLL_REVIEW_CONFLICT", "Data penggajian berubah sejak terakhir ditampilkan. Finalisasi dibatalkan. Klik Refresh data dan periksa kembali rincian setiap karyawan.");
    }
    summary.rows.forEach(function(row) {
      if (order.advances.get(row.employeeId) === row.newAdvanceAmount) order.advances.delete(row.employeeId);
    });
    if (order.advances.size) {
      payrollThrow_("UNMATCHED_ADVANCE", "Ada kasbon yang tidak masuk rekap. Periksa karyawan dan penyesuaian minggu ini sebelum finalisasi.");
    }
    if (summary.missingAttendanceCount > 0) {
      payrollThrow_("ATTENDANCE_INCOMPLETE", "Absensi periode belum lengkap. Lengkapi semua hari aktif sebelum finalisasi.");
    }
    var reviewRows = summary.rows.filter(function(row) { return row.reviewStatus === "REVIEW_REQUIRED"; });
    if (reviewRows.length) {
      payrollThrow_("PAYROLL_REVIEW_REQUIRED", "Ada potongan yang perlu ditinjau sebelum finalisasi.");
    }
    if (!summary.rows.length) payrollThrow_("NO_EMPLOYEES", "Tidak ada karyawan aktif pada periode ini.");

    var now = new Date().toISOString();
    var periodId = payrollPeriodId_(weekStart);
    var weekEnd = payrollAddDays_(weekStart, 6);

    var pendingDetails = summary.rows.map(function(row) {
      var record = {
        detail_id: periodId + "|" + row.employeeId,
        period_id: periodId,
        week_start: weekStart,
        week_end: weekEnd,
        employee_id: row.employeeId,
        employee_name: row.employeeName,
        daily_wage: row.dailyWage,
        full_days: row.fullDays,
        half_days: row.halfDays,
        absent_days: row.absentDays,
        base_pay: row.basePay,
        late_hours: row.lateHours,
        late_deduction: row.lateDeduction,
        overtime_hours: row.overtimeHours,
        overtime_pay: row.overtimePay,
        bonus_amount: row.bonusAmount,
        opening_advance_balance: row.openingAdvanceBalance,
        new_advance_amount: row.newAdvanceAmount,
        advance_total_due: row.advanceTotalDue,
        advance_deducted: row.advanceDeducted,
        closing_advance_balance: row.closingAdvanceBalance,
        gross_before_deductions: row.grossBeforeDeductions,
        total_deductions: row.totalDeductions,
        net_pay: row.netPay,
        review_status: "FINALIZED",
        review_reason: "",
        finalized_at: now
      };
      return record;
    });

    var periodRecord = {
      period_id: periodId,
      week_start: weekStart,
      week_end: weekEnd,
      status: "FINALIZED",
      employee_count: summary.rows.length,
      total_net_pay: summary.totalNetPay,
      finalized_at: now,
      finalized_by: session.username,
      created_at: existingPeriod ? existingPeriod.created_at : now,
      updated_at: now
    };
    payrollCommitBatch_([
      { name: "PayrollDetails", records: pendingDetails },
      { name: "PayrollPeriods", records: [periodRecord] }
    ], session.username, "FINALIZE_PAYROLL", "payroll_period", periodId, summary.rows.length + " karyawan difinalkan.");
    return payrollBuildFinalizedSummary_(periodRecord, pendingDetails);
  });
}

// Reconcile by employee, never by the number of payment rows alone.
function payrollPaymentState_(period, details, payments) {
  var due = new Map(), paid = new Set(), issues = new Set();
  details.forEach(function(row) {
    var id = String(row.employee_id || "");
    if (!id || due.has(id) || row.net_pay === "" || !Number.isSafeInteger(Number(row.net_pay)) ||
        Number(row.net_pay) < 0) issues.add("INVALID_DETAIL");
    due.set(id, row);
  });
  if (!due.size || due.size !== Number(period.employee_count)) issues.add("DETAIL_COUNT");
  payments.forEach(function(row) {
    var id = String(row.employee_id || "");
    if (paid.has(id)) issues.add("DUPLICATE_PAYMENT");
    if (!due.has(id)) issues.add("UNKNOWN_EMPLOYEE");
    else if (row.amount === "" || Number(row.amount) !== Number(due.get(id).net_pay)) issues.add("AMOUNT_MISMATCH");
    paid.add(id);
  });
  if ((String(period.status) === "PAID") !== (due.size > 0 && paid.size === due.size)) issues.add("PERIOD_STATUS");
  return { due: due, paid: paid, issues: Array.from(issues) };
}

// Run manually in the payroll editor. No API route and no changes to historical rows.
function auditPayrollPayments6A() {
  return payrollWithLock_(function() {
    var groups = new Map(), findings = [];
    function group(id) {
      id = String(id);
      if (!groups.has(id)) groups.set(id, { periods: [], details: [], payments: [] });
      return groups.get(id);
    }
    payrollReadRecords_("PayrollPeriods").forEach(function(row) { group(row.period_id).periods.push(row); });
    payrollReadRecords_("PayrollDetails").forEach(function(row) { group(row.period_id).details.push(row); });
    payrollReadRecords_("PayrollPayments").forEach(function(row) { group(row.period_id).payments.push(row); });
    var audited = new Set();
    payrollReadRecords_("PayrollAuditLog").forEach(function(row) {
      if (row.action === "RECORD_PAYMENT") audited.add(String(row.entity_id));
    });
    groups.forEach(function(rows, id) {
      var period = rows.periods[0], issues = [];
      if (rows.periods.length !== 1) issues.push("PERIOD_COUNT");
      if (period && (period.status === "FINALIZED" || period.status === "PAID")) {
        issues = issues.concat(payrollPaymentState_(period, rows.details, rows.payments).issues);
      } else if (rows.payments.length) issues.push("PAYMENT_WITHOUT_FINAL_PERIOD");
      if (rows.payments.some(function(row) { return !audited.has(String(row.payment_id)); })) issues.push("MISSING_AUDIT");
      if (issues.length) findings.push({ periodId: id, issues: issues });
    });
    var result = { periodsChecked: groups.size, affectedPeriods: findings.length, findings: findings };
    Logger.log(JSON.stringify({
      periodsChecked: result.periodsChecked,
      detailsChecked: result.detailsChecked,
      affectedPeriods: result.affectedPeriods
    }));
    return result;
  });
}

function payrollRecordPayment_(payload, session) {
  return payrollWithLock_(function() {
    var weekStart = payrollWeekStart_(payload.weekStart);
    var periods = payrollReadRecords_("PayrollPeriods");
    var matches = periods.filter(function(row) { return payrollDateKey_(row.week_start) === weekStart; });
    var period = matches[0];
    if (period && (!period.period_id || matches.length !== 1 ||
        periods.filter(function(row) { return String(row.period_id) === String(period.period_id); }).length !== 1)) {
      payrollThrow_("PAYMENT_REVIEW_REQUIRED", "Identitas periode kosong atau ganda. Periksa Spreadsheet Payroll.");
    }
    if (!period || ["FINALIZED", "PAID"].indexOf(String(period.status)) < 0) {
      payrollThrow_("PERIOD_NOT_FINALIZED", "Finalisasi periode sebelum mencatat pembayaran.");
    }

    var employeeId = String(payload.employeeId || "").trim();
    function inPeriod(row) { return String(row.period_id) === String(period.period_id); }
    var state = payrollPaymentState_(period, payrollReadRecords_("PayrollDetails").filter(inPeriod),
      payrollReadRecords_("PayrollPayments").filter(inPeriod));
    var detail = state.due.get(employeeId);
    if (!detail) payrollThrow_("PAYROLL_DETAIL_NOT_FOUND", "Rincian gaji tidak ditemukan.");
    if (state.paid.has(employeeId)) {
      payrollThrow_("PAYMENT_ALREADY_RECORDED", "Pembayaran sudah tercatat. Klik Refresh data untuk memeriksa status. Jangan bayar ulang.");
    }
    if (state.issues.length) {
      payrollThrow_("PAYMENT_REVIEW_REQUIRED", "Data periode tidak konsisten. Periksa auditPayrollPayments6A sebelum melanjutkan.");
    }

    var amount = payrollAmount_(payload.amount, "Nominal pembayaran", true);
    if (amount !== Number(detail.net_pay || 0)) {
      payrollThrow_("PAYMENT_AMOUNT_MISMATCH", "Nominal harus sama dengan jumlah gaji final. Pembayaran sebagian belum didukung.");
    }
    var method = String(payload.method || "").toUpperCase();
    if (["CASH", "BANK_TRANSFER"].indexOf(method) < 0) {
      payrollThrow_("INVALID_PAYMENT_METHOD", "Metode pembayaran harus CASH atau BANK_TRANSFER.");
    }
    var paidAt = payload.paidAt ? payrollDateKey_(payload.paidAt) : payrollToday_();
    var reference = payrollCleanText_(payload.reference || "", 120, false, "Referensi pembayaran");
    var paymentId = "PAYMENT-" + Utilities.getUuid();
    var now = new Date().toISOString();

    var payment = {
      payment_id: paymentId, period_id: String(period.period_id), employee_id: employeeId,
      amount: amount, paid_at: paidAt, method: method, reference: reference,
      created_at: now, created_by: session.username
    };
    var groups = [{ name: "PayrollPayments", records: [payment], append: true }];
    if (state.paid.size + 1 === state.due.size) {
      period.status = "PAID";
      period.updated_at = now;
      groups.push({ name: "PayrollPeriods", records: [period] });
    }
    payrollCommitBatch_(groups, session.username, "RECORD_PAYMENT", "payroll_payment",
      paymentId, "Pembayaran dicatat untuk " + employeeId + ".");
    return {
      paymentId: paymentId,
      employeeId: employeeId,
      periodId: String(period.period_id),
      amount: amount,
      paidAt: paidAt,
      method: method,
      status: "PAID"
    };
  });
}

function payrollFindPeriod_(weekStart) {
  return payrollReadRecords_("PayrollPeriods").filter(function(record) {
    return payrollDateKey_(record.week_start) === weekStart;
  })[0] || null;
}

function payrollFindEmployee_(employeeId) {
  var record = payrollReadRecords_("PayrollEmployees").filter(function(item) {
    return String(item.employee_id) === String(employeeId);
  })[0];
  return record ? payrollEmployeeFromRecord_(record) : null;
}

function payrollOpeningBalances_(employees, weekStart) {
  var balances = new Map();
  if (!employees.length) return balances;
  var ids = new Set(employees.map(function(employee) { return employee.employeeId; }));
  var latest = new Map();
  payrollReadRecords_("PayrollDetails").forEach(function(record) {
    var id = String(record.employee_id);
    if (!ids.has(id) || String(record.review_status) !== "FINALIZED") return;
    var week = payrollDateKey_(record.week_start);
    if (week >= weekStart || (latest.has(id) && week <= latest.get(id))) return;
    latest.set(id, week);
    balances.set(id, Number(record.closing_advance_balance || 0));
  });
  return balances;
}

function payrollDetailFromRecord_(record, payment) {
  return {
    employeeId: String(record.employee_id),
    employeeName: String(record.employee_name),
    dailyWage: Number(record.daily_wage || 0),
    fullDays: Number(record.full_days || 0),
    halfDays: Number(record.half_days || 0),
    absentDays: Number(record.absent_days || 0),
    basePay: Number(record.base_pay || 0),
    lateHours: Number(record.late_hours || 0),
    lateDeduction: Number(record.late_deduction || 0),
    overtimeHours: Number(record.overtime_hours || 0),
    overtimePay: Number(record.overtime_pay || 0),
    bonusAmount: Number(record.bonus_amount || 0),
    openingAdvanceBalance: Number(record.opening_advance_balance || 0),
    newAdvanceAmount: Number(record.new_advance_amount || 0),
    advanceTotalDue: Number(record.advance_total_due || 0),
    advanceDeducted: Number(record.advance_deducted || 0),
    closingAdvanceBalance: Number(record.closing_advance_balance || 0),
    grossBeforeDeductions: Number(record.gross_before_deductions || 0),
    totalDeductions: Number(record.total_deductions || 0),
    netPay: Number(record.net_pay || 0),
    reviewStatus: String(record.review_status || ""),
    reviewReason: String(record.review_reason || ""),
    paymentStatus: payment ? "PAID" : "UNPAID",
    payment: payment ? {
      amount: Number(payment.amount || 0),
      paidAt: payrollDateKey_(payment.paid_at),
      method: String(payment.method || ""),
      reference: String(payment.reference || "")
    } : null
  };
}

function payrollEmployeeActiveOn_(employee, date) {
  if (employee.status !== "ACTIVE" && !employee.endDate) return false;
  if (employee.startDate && date < employee.startDate) return false;
  if (employee.endDate && date > employee.endDate) return false;
  return true;
}

function payrollWeekStartForDate_(dateKey) {
  var date = payrollParseDate_(dateKey);
  var day = date.getUTCDay();
  return payrollAddDays_(dateKey, -day);
}

function payrollWeekStart_(value) {
  var key = payrollDateKey_(value);
  if (payrollParseDate_(key).getUTCDay() !== 0) {
    payrollThrow_("INVALID_WEEK_START", "weekStart harus tanggal hari Minggu.");
  }
  return key;
}

function payrollPeriodId_(weekStart) {
  return "WEEK-" + weekStart.replace(/-/g, "");
}

function payrollDateKey_(value) {
  if (value instanceof Date && !isNaN(value.getTime())) {
    return Utilities.formatDate(value, "GMT", "yyyy-MM-dd");
  }
  var text = String(value || "").trim();
  var match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) payrollThrow_("INVALID_DATE", "Tanggal harus berformat YYYY-MM-DD.");
  var date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (date.getUTCFullYear() !== Number(match[1]) || date.getUTCMonth() + 1 !== Number(match[2]) || date.getUTCDate() !== Number(match[3])) {
    payrollThrow_("INVALID_DATE", "Tanggal tidak valid.");
  }
  return text;
}

function payrollParseDate_(dateKey) {
  var key = payrollDateKey_(dateKey);
  var parts = key.split("-").map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
}

function payrollAddDays_(dateKey, days) {
  var date = payrollParseDate_(dateKey);
  date.setUTCDate(date.getUTCDate() + Number(days));
  return Utilities.formatDate(date, "GMT", "yyyy-MM-dd");
}

function payrollToday_() {
  return Utilities.formatDate(new Date(), PAYROLL_BUSINESS_ZONE, "yyyy-MM-dd");
}

function payrollEmployeeIsActiveForAnyDate_(employee, dates) {
  return dates.some(function(date) { return payrollEmployeeActiveOn_(employee, date); });
}

function payrollMaxDeductionPercent_() {
  var raw = PropertiesService.getScriptProperties().getProperty("PAYROLL_MAX_DEDUCTION_PERCENT");
  if (raw === null || raw === "") return null;
  var value = Number(raw);
  if (!isFinite(value) || value < 0 || value > 1) {
    payrollThrow_("INVALID_DEDUCTION_POLICY", "PAYROLL_MAX_DEDUCTION_PERCENT harus angka 0 sampai 1.");
  }
  return value;
}

function payrollHours_(value, label, maxHours) {
  var number = Number(value || 0);
  if (!isFinite(number) || number < 0 || number > maxHours) {
    payrollThrow_("INVALID_HOURS", label + " harus antara 0 dan " + maxHours + " jam.");
  }
  if (Math.abs(number / PAYROLL_HOUR_STEP - Math.round(number / PAYROLL_HOUR_STEP)) > 0.000001) {
    payrollThrow_("INVALID_HOUR_STEP", label + " harus dalam kelipatan 0,25 jam.");
  }
  return number;
}

function payrollAmount_(value, label, allowZero) {
  var number = Number(value);
  if (!isFinite(number) || number < 0 || (!allowZero && number === 0) || Math.floor(number) !== number || number > 1000000000) {
    payrollThrow_("INVALID_AMOUNT", label + " harus berupa bilangan rupiah bulat yang valid.");
  }
  return number;
}

function payrollCleanText_(value, maxLength, required, label) {
  var text = String(value || "").replace(/[\u0000-\u001f\u007f]/g, " ").trim();
  if (required && !text) payrollThrow_("FIELD_REQUIRED", label + " wajib diisi.");
  if (text.length > maxLength) payrollThrow_("FIELD_TOO_LONG", label + " terlalu panjang.");
  return text;
}

function payrollMoney_(value) {
  return Math.round(Number(value || 0));
}

function payrollAppendReason_(current, next) {
  return current ? current + " " + next : next;
}

function payrollEmployeeActiveDatesForWeek_(employee, weekStart) {
  var dates = [];
  for (var day = 0; day < 7; day++) {
    var date = payrollAddDays_(weekStart, day);
    if (payrollEmployeeActiveOn_(employee, date)) dates.push(date);
  }
  return dates;
}


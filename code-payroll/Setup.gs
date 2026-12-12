/**
 * Setup helpers for the standalone Payroll Apps Script project.
 *
 * Safe to run repeatedly: creates missing tabs, verifies existing headers,
 * and never clears or rewrites existing data.
 */

var PAYROLL_SHEET_SCHEMAS = [
  {
    name: "PayrollEmployees",
    headers: ["employee_id", "name", "address", "phone", "start_date", "end_date", "daily_wage", "status", "created_at", "updated_at"]
  },
  {
    name: "PayrollAttendance",
    headers: ["attendance_id", "date", "week_start", "employee_id", "status", "late_hours", "overtime_hours", "note", "created_at", "updated_at", "updated_by"]
  },
  {
    name: "PayrollAdjustments",
    headers: ["adjustment_id", "week_start", "employee_id", "bonus_amount", "advance_amount", "note", "created_at", "updated_at", "updated_by"]
  },
  {
    name: "PayrollPeriods",
    headers: ["period_id", "week_start", "week_end", "status", "employee_count", "total_net_pay", "finalized_at", "finalized_by", "created_at", "updated_at"]
  },
  {
    name: "PayrollDetails",
    headers: [
      "detail_id", "period_id", "week_start", "week_end", "employee_id", "employee_name",
      "daily_wage", "full_days", "half_days", "absent_days", "base_pay", "late_hours",
      "late_deduction", "overtime_hours", "overtime_pay", "bonus_amount",
      "opening_advance_balance", "new_advance_amount", "advance_total_due",
      "advance_deducted", "closing_advance_balance", "gross_before_deductions",
      "total_deductions", "net_pay", "review_status", "review_reason", "finalized_at"
    ]
  },
  {
    name: "PayrollPayments",
    headers: ["payment_id", "period_id", "employee_id", "amount", "paid_at", "method", "reference", "created_at", "created_by"]
  },
  {
    name: "PayrollAuditLog",
    headers: ["event_id", "occurred_at", "actor", "action", "entity_type", "entity_id", "summary"]
  }
];

function setupPayrollSheets() {
  var spreadsheet = payrollGetSpreadsheet_();
  var issues = [];

  PAYROLL_SHEET_SCHEMAS.forEach(function(schema) {
    var sheet = spreadsheet.getSheetByName(schema.name);
    if (!sheet || sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) return;

    var actual = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0]
      .map(function(value) { return String(value).trim(); });
    var expected = schema.headers;
    var matches = actual.length === expected.length &&
      expected.every(function(header, index) { return actual[index] === header; });

    if (!matches) {
      issues.push(schema.name + " header tidak cocok; tab tidak diubah.");
    }
  });

  if (issues.length) {
    throw new Error("Setup dihentikan tanpa mengubah tab karena: " + issues.join(" "));
  }

  var created = [];
  PAYROLL_SHEET_SCHEMAS.forEach(function(schema) {
    var sheet = spreadsheet.getSheetByName(schema.name);
    if (!sheet) {
      sheet = spreadsheet.insertSheet(schema.name);
      created.push(schema.name);
    }

    if (sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) {
      sheet.getRange(1, 1, 1, schema.headers.length).setValues([schema.headers]);
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, schema.headers.length)
        .setBackground("#123b63")
        .setFontColor("#ffffff")
        .setFontWeight("bold");
      sheet.autoResizeColumns(1, schema.headers.length);
    } else {
      sheet.setFrozenRows(1);
    }
  });

  SpreadsheetApp.flush();
  return {
    status: "ok",
    spreadsheet: spreadsheet.getName(),
    createdSheets: created,
    verifiedSheets: PAYROLL_SHEET_SCHEMAS.map(function(schema) { return schema.name; }),
    message: "Tab Payroll siap. Data/tab lain tidak dihapus atau ditulis ulang."
  };
}

/**
 * First-time auth bootstrap.
 *
 * Before running this function, set Script Property PAYROLL_INITIAL_PASSWORD
 * to a strong, unique passphrase of at least 16 characters. The plaintext
 * property is deleted after the salted verifier is stored.
 */
function setupPayrollAuth() {
  return configurePayrollAdmin_(false);
}

/**
 * Password reset. Set PAYROLL_INITIAL_PASSWORD in Script Properties first,
 * then run this function from the Apps Script editor. All active sessions are
 * invalidated. This function is not exposed by doGet/doPost.
 */
function resetPayrollAdminPassword() {
  return configurePayrollAdmin_(true);
}

function configurePayrollAdmin_(allowReplace) {
  var properties = PropertiesService.getScriptProperties();
  var password = properties.getProperty("PAYROLL_INITIAL_PASSWORD");
  var username = String(properties.getProperty("PAYROLL_ADMIN_USERNAME") || "admin").trim();

  if (!password) {
    throw new Error("Script Property PAYROLL_INITIAL_PASSWORD belum diisi.");
  }
  if (!username || username.length > 80) {
    throw new Error("Username admin tidak valid.");
  }
  if (password.length < 16 || password.toLowerCase() === "admin" || password.toLowerCase() === username.toLowerCase()) {
    throw new Error("Gunakan kata sandi unik minimal 16 karakter; jangan gunakan admin sebagai kata sandi.");
  }

  var existing = properties.getProperty("PAYROLL_PASSWORD_HASH");
  if (existing && !allowReplace) {
    throw new Error("Auth Payroll sudah dikonfigurasi. Gunakan resetPayrollAdminPassword() untuk reset.");
  }
  if (!existing && allowReplace) {
    throw new Error("Auth Payroll belum dikonfigurasi. Gunakan setupPayrollAuth() untuk pertama kali.");
  }

  var salt = Utilities.getUuid() + Utilities.getUuid();
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    salt + "\n" + password,
    Utilities.Charset.UTF_8
  );
  var hash = Utilities.base64EncodeWebSafe(digest);
  var epoch = Number(properties.getProperty("PAYROLL_SESSION_EPOCH") || "0") + 1;

  properties.setProperty("PAYROLL_ADMIN_USERNAME", username);
  properties.setProperty("PAYROLL_PASSWORD_SALT", salt);
  properties.setProperty("PAYROLL_PASSWORD_HASH", hash);
  properties.setProperty("PAYROLL_SESSION_EPOCH", String(epoch));
  properties.deleteProperty("PAYROLL_INITIAL_PASSWORD");
  properties.deleteProperty("PAYROLL_LOGIN_ATTEMPTS");

  return {
    status: "ok",
    username: username,
    sessionMinutes: 10,
    passwordPropertyRemoved: true,
    activeSessionsInvalidated: true
  };
}

function payrollGetSpreadsheet_() {
  var properties = PropertiesService.getScriptProperties();
  var id = String(properties.getProperty("PAYROLL_SPREADSHEET_ID") || "").trim();

  if (id) return SpreadsheetApp.openById(id);

  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;

  throw new Error("Isi Script Property PAYROLL_SPREADSHEET_ID sebelum menjalankan setup atau API Payroll.");
}

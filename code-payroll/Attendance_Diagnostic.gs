/**
 * Read-only attendance diagnostic. Run manually in the Payroll Apps Script editor.
 * Logs counts and date keys only; never writes to the spreadsheet.
 */
function diagnosePayrollAttendanceDates() {
  var spreadsheet = payrollGetSpreadsheet_();
  var sheet = spreadsheet.getSheetByName("PayrollAttendance");
  if (!sheet) throw new Error("Tab PayrollAttendance tidak ditemukan.");
  var values = sheet.getDataRange().getValues();
  if (!values.length) throw new Error("Tab PayrollAttendance kosong.");
  var headers = values[0].map(function(value) { return String(value).trim(); });
  var dateIndex = headers.indexOf("date");
  var idIndex = headers.indexOf("attendance_id");
  if (dateIndex < 0 || idIndex < 0) throw new Error("Header date atau attendance_id tidak ditemukan.");
  var timezone = spreadsheet.getSpreadsheetTimeZone();
  var today = Utilities.formatDate(new Date(), timezone, "yyyy-MM-dd");
  var weekStart = payrollWeekStartForDate_(today);
  var weekEnd = payrollAddDays_(weekStart, 6);
  var total = 0, dateObjects = 0, shifted = 0, invalid = 0, inWeek = 0, legacyInWeek = 0;
  var dates = {};
  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    if (!row[idIndex]) continue;
    total++;
    var raw = row[dateIndex], sheetDate, legacyDate;
    if (raw instanceof Date && !isNaN(raw.getTime())) {
      dateObjects++;
      sheetDate = Utilities.formatDate(raw, timezone, "yyyy-MM-dd");
      legacyDate = Utilities.formatDate(raw, "GMT", "yyyy-MM-dd");
      if (sheetDate !== legacyDate) shifted++;
    } else {
      sheetDate = String(raw || "").trim();
      legacyDate = sheetDate;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(sheetDate)) { invalid++; continue; }
    dates[sheetDate] = (dates[sheetDate] || 0) + 1;
    if (sheetDate >= weekStart && sheetDate <= weekEnd) inWeek++;
    if (legacyDate >= weekStart && legacyDate <= weekEnd) legacyInWeek++;
  }
  var recent = Object.keys(dates).sort().reverse().slice(0, 14).map(function(date) {
    return { date: date, rows: dates[date] };
  });
  Logger.log("PAYROLL ATTENDANCE READ ONLY");
  Logger.log(JSON.stringify({
    spreadsheetTimezone: timezone, today: today, weekStart: weekStart, weekEnd: weekEnd,
    totalRows: total, dateObjects: dateObjects, gmtDateShiftRows: shifted,
    invalidDateRows: invalid, rowsThisWeekSheetTimezone: inWeek,
    rowsThisWeekLegacyGMT: legacyInWeek, recentDates: recent
  }));
}

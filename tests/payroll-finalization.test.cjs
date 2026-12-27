// Run with node --test tests/payroll-finalization.test.cjs. No live spreadsheet.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { createHash } = require("node:crypto");

function fixture() {
  const weekStart = "2027-01-03";
  const db = { PayrollEmployees: [], PayrollAttendance: [], PayrollPeriods: [],
    PayrollDetails: [], PayrollAdjustments: [], PayrollPayments: [] };
  let locked = false;
  let commits = 0;
  const api = vm.createContext({
    Utilities: {
      formatDate: date => date.toISOString().slice(0, 10),
      DigestAlgorithm: { SHA_256: "sha256" },
      Charset: { UTF_8: "utf8" },
      computeDigest: (algorithm, value, encoding) => createHash(algorithm).update(value, encoding).digest(),
      base64EncodeWebSafe: bytes => bytes.toString("base64url")
    }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../code-payroll/Code.gs"), "utf8"), api);
  api.payrollReadRecords_ = name => structuredClone(db[name]);
  api.payrollMaxDeductionPercent_ = () => 0.5;
  api.payrollWithLock_ = fn => {
    locked = true;
    try { return fn(); } finally { locked = false; }
  };
  api.payrollCommitBatch_ = groups => {
    assert.ok(locked);
    commits++;
    for (const group of groups) db[group.name].push(...group.records);
  };
  for (const i of [0, 1]) {
    const employee_id = "K" + i;
    db.PayrollEmployees.push({ employee_id, name: employee_id, daily_wage: 90000 + i,
      start_date: "2026-12-01", status: "ACTIVE" });
    for (let day = 0; day < 7; day++) {
      db.PayrollAttendance.push({ employee_id, date: api.payrollAddDays_(weekStart, day),
        status: ["HALF_DAY", "ABSENT"][day] || "FULL_DAY",
        late_hours: day === 2 ? 0.5 : 0, overtime_hours: day === 3 ? 0.75 : 0 });
    }
    db.PayrollAdjustments.push({ employee_id, week_start: weekStart, bonus_amount: 5000, advance_amount: 7000 });
  }
  return { db, api, commits: () => commits,
    read: () => api.payrollGetSummary_({ weekStart }),
    days: () => api.payrollGetAttendanceWeek_({ weekStart }),
    save: (reviewVersion, action = "finalizePayrollChecked") =>
      api.payrollDispatch_(action, { weekStart, reviewVersion }, { username: "test" }) };
}

test("equal total, different payees: reject stale review, accept fresh review once", () => {
  const f = fixture();
  const before = f.read();
  assert.equal(before.attendanceVersion, f.days().attendanceVersion);
  f.db.PayrollAdjustments[0].bonus_amount += 5000;
  f.db.PayrollAdjustments[1].bonus_amount -= 5000;
  const after = f.read();
  assert.equal(before.totalNetPay, after.totalNetPay);
  assert.notEqual(before.rows[0].netPay, after.rows[0].netPay);
  assert.throws(() => f.save(before.reviewVersion), { payrollCode: "PAYROLL_REVIEW_CONFLICT" });
  assert.equal(f.commits(), 0);
  const result = f.save(after.reviewVersion);
  assert.equal(result.period.status, "FINALIZED");
  assert.deepEqual(result.rows.map(r => r.netPay), after.rows.map(r => r.netPay));
  assert.throws(() => f.save(after.reviewVersion), { payrollCode: "PERIOD_ALREADY_FINALIZED" });
  assert.equal(f.commits(), 1);
});

test("missing review is rejected on both endpoints", () => {
  const f = fixture();
  for (const action of ["finalizePayroll", "finalizePayrollChecked"]) {
    assert.throws(() => f.save(undefined, action), { payrollCode: "PAYROLL_REVIEW_MISSING" });
  }
  assert.equal(f.commits(), 0);
});

for (const [name, change] of Object.entries({
  attendance: ({ db }) => {
    const [a, b] = db.PayrollAttendance;
    [a.status, b.status] = [b.status, a.status];
  },
  roster: ({ db }) => db.PayrollEmployees.pop(),
  wage: ({ db }) => db.PayrollEmployees[0].daily_wage++,
  hours: ({ db }) => db.PayrollAttendance[0].late_hours += 0.25,
  advance: ({ db }) => db.PayrollAdjustments[0].advance_amount++,
  rate: ({ api }) => api.PAYROLL_LATE_RATE_PER_HOUR++,
  policy: ({ api }) => { api.payrollMaxDeductionPercent_ = () => 0.4; }
})) {
  test("reject changed " + name + " without writes", () => {
    const f = fixture();
    const draft = f.read();
    change(f);
    if (name === "attendance") assert.notEqual(f.days().attendanceVersion, draft.attendanceVersion);
    assert.throws(() => f.save(draft.reviewVersion), { payrollCode: "PAYROLL_REVIEW_CONFLICT" });
    assert.equal(f.commits(), 0);
  });
}

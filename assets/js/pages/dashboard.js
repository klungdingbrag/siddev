import { renderDashboardCalendar } from "./dashboard/calendar.js?v=20261206-calendar-sales-total-v1";
import { renderLineChart, renderProfitChart, renderProfitDailyChart } from "./dashboard/charts.js?v=20261210-dashboard-axis-labels-v1";
import { api } from "../api/endpoints.js?v=balance-b6a";

const DASHBOARD_NOW = new Date();
const DASHBOARD_DEFAULT_YEAR = DASHBOARD_NOW.getFullYear();
const DASHBOARD_DEFAULT_MONTH = DASHBOARD_NOW.getMonth() + 1;
const DASHBOARD_CACHE_KEY = "sidretail:dashboard:v3";
const DASHBOARD_CACHE_TTL_MS = 5 * 60 * 1000;

// A new selection or mount invalidates every callback, including A → B → A.
let dashboardRevision = 0;
let dashboardState = {
  year: DASHBOARD_DEFAULT_YEAR,
  month: DASHBOARD_DEFAULT_MONTH,
  loading: false,
  sales: null,
  salesLast7: null,
  profit: null,
  profitDaily: null,
  piutang: null,
  updatedAt: {},
  failed: {},
  dataPeriodKey: null
};

function pad2(value) {
  return String(value).padStart(2, "0");
}

function monthRange(year, month) {
  const lastDay = new Date(year, month, 0).getDate();
  return {
    start: `${year}-${pad2(month)}-01`,
    end: `${year}-${pad2(month)}-${pad2(lastDay)}`
  };
}

function yearRange(year, month) {
  return {
    start: `${year}-01-01`,
    end: `${year}-${pad2(month)}-${pad2(new Date(year, month, 0).getDate())}`
  };
}

function formatRupiah(value) {
  const number = Number(value || 0);
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0
  }).format(number);
}

function formatCompactRupiah(value) {
  const number = Number(value || 0);
  if (Math.abs(number) >= 1000000000) {
    return `Rp ${(number / 1000000000).toFixed(2).replace(".", ",")} M`;
  }
  if (Math.abs(number) >= 1000000) {
    return `Rp ${(number / 1000000).toFixed(2).replace(".", ",")} jt`;
  }
  if (Math.abs(number) >= 1000) {
    return `Rp ${(number / 1000).toFixed(0)} rb`;
  }
  return formatRupiah(number);
}

function dashboardCacheKey() {
  return DASHBOARD_CACHE_KEY + ":" + dashboardState.year + "-" + pad2(dashboardState.month);
}

const panelNames = {
  sales: "Omzet dan transaksi", salesLast7: "Aktivitas 7 hari",
  profit: "Laba bulanan", profitDaily: "Laba harian", piutang: "Piutang"
};
const periodPanels = ["sales", "salesLast7", "profit", "profitDaily"];
const balanceKey = DASHBOARD_CACHE_KEY + ":piutang";

function needsUpdate(key) {
  const stamp = dashboardState.updatedAt[key];
  const age = Date.now() - stamp;
  return !dashboardState[key] || !stamp || dashboardState.failed[key] ||
    !Number.isFinite(age) || age < 0 || age >= DASHBOARD_CACHE_TTL_MS;
}

function validSeries(key, value) {
  if (!Array.isArray(value?.data)) return false;
  const fields = key === "sales" ? ["total_omzet", "total_transaksi"] :
    key === "profit" ? ["total_laba"] : [];
  return fields.every(field => {
    const amount = value.summary?.[field];
    return ["number", "string"].includes(typeof amount) &&
      String(amount).trim() !== "" && Number.isFinite(Number(amount));
  });
}

function readSnapshot(key) {
  try {
    return JSON.parse(sessionStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}

function restoreDashboardCache() {
  const key = dashboardCacheKey();
  if (dashboardState.dataPeriodKey !== key) {
    const cached = readSnapshot(key);
    for (const panel of periodPanels) {
      const entry = cached?.[panel];
      dashboardState[panel] = validSeries(panel, entry?.value) ? entry.value : null;
      dashboardState.updatedAt[panel] = dashboardState[panel] && Number.isFinite(entry.time) ? entry.time : 0;
      dashboardState.failed[panel] = Boolean(entry?.failed);
    }
    dashboardState.dataPeriodKey = key;
  }
  // The outstanding balance belongs to the store, not the selected month.
  if (!dashboardState.piutang) {
    const balance = readSnapshot(balanceKey);
    if (extractPiutangTotal(balance?.value) !== null) {
      dashboardState.piutang = balance.value;
      dashboardState.updatedAt.piutang = balance.time;
      dashboardState.failed.piutang = Boolean(balance.failed);
    }
  }
}

function writeDashboardCache(balanceOnly = false) {
  const entry = key => ({
    value: dashboardState[key], time: dashboardState.updatedAt[key] || 0,
    failed: Boolean(dashboardState.failed[key])
  });
  try {
    if (balanceOnly) {
      sessionStorage.setItem(balanceKey, JSON.stringify(entry("piutang")));
    } else {
      const snapshot = Object.fromEntries(periodPanels.map(key => [key, entry(key)]));
      sessionStorage.setItem(dashboardCacheKey(), JSON.stringify(snapshot));
    }
  } catch (error) {
    console.warn("[Dashboard] Menggunakan cache memori:", error);
  }
}

function renderPanelStatus(pending = []) {
  const failed = [];
  for (const key of Object.keys(panelNames)) {
    const stamp = dashboardState.updatedAt[key];
    let label = "Belum tersedia";
    if (stamp) {
      const date = new Date(stamp);
      const day = date.toDateString() === new Date().toDateString() ? "" :
        date.toLocaleDateString("id-ID") + " ";
      label = day + date.toLocaleTimeString("id-ID", {hour12: false});
    }
    if (dashboardState.failed[key]) failed.push(panelNames[key]);
    const prefix = pending.includes(key) ? "Memuat" :
      dashboardState.failed[key] ? "Gagal" : needsUpdate(key) ? "Data lama" : "Diperbarui";
    const message = stamp ? prefix + " · " + label : pending.includes(key) ? "Memuat…" : label;
    setDashboardText("#dashboard-time-" + key, message);
    if (key === "profit") setDashboardText("#dashboard-time-monthly", message);
    if (key === "sales") setDashboardText("#dashboard-time-transactions", message);
  }
  const status = document.querySelector("#dashboard-state");
  if (!status) return;
  status.className = failed.length ? "dashboard-state is-error" : "dashboard-state";
  status.innerHTML = failed.length
    ? `<span>Gagal memperbarui ${escapeHtml(failed.join(", "))}. Waktu yang tertera menunjukkan pembaruan terakhir yang berhasil.</span>
       <button class="btn btn-light" id="dashboard-retry" type="button" ${pending.length ? "disabled" : ""}>Coba lagi</button>`
    : "";
  if (failed.length) document.querySelector("#dashboard-retry")?.addEventListener("click", () => loadDashboard());
}

function renderBalance() {
  const total = extractPiutangTotal(dashboardState.piutang);
  setDashboardText("#dashboard-piutang", total === null ? "—" : formatCompactRupiah(total));
  setDashboardText("#dashboard-piutang-meta", "Saldo piutang berjalan");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function monthLabel(month) {
  return new Intl.DateTimeFormat("id-ID", { month: "long" })
    .format(new Date(2020, month - 1, 1));
}

function normalizeSalesRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const raw = String(row.tanggal || "");
    let label = raw;
    let date = null;

    if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
      const [day, month, year] = raw.split("/");
      date = new Date(Number(year), Number(month) - 1, Number(day));
      label = `${day}/${month}`;
    } else if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const [year, month, day] = raw.split("-");
      date = new Date(Number(year), Number(month) - 1, Number(day));
      label = `${day}/${month}`;
    }

    return {
      tanggal: raw,
      label,
      date,
      total_omzet: Number(row.total_omzet || 0),
      jumlah_transaksi: Number(row.jumlah_transaksi || 0)
    };
  });
}

function dashboardSalesWindow(year, month) {
  const now = new Date();
  const endDate = year === now.getFullYear() && month === now.getMonth() + 1
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
    : new Date(year, month, 0);
  const startDate = new Date(endDate);
  startDate.setDate(startDate.getDate() - 6);
  const toKey = (date) => `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
  return { start: toKey(startDate), end: toKey(endDate) };
}

function buildSevenDaySalesRows(rows, startKey) {
  const byDate = new Map();
  (Array.isArray(rows) ? rows : []).forEach((row) => {
    if (!(row.date instanceof Date) || !Number.isFinite(row.date.getTime())) return;
    const key = `${row.date.getFullYear()}-${pad2(row.date.getMonth() + 1)}-${pad2(row.date.getDate())}`;
    byDate.set(key, row);
  });

  const [year, month, day] = startKey.split("-").map(Number);
  const firstDate = new Date(year, month - 1, day);
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(firstDate);
    date.setDate(firstDate.getDate() + index);
    const key = `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    const row = byDate.get(key);
    const weekday = new Intl.DateTimeFormat("id-ID", { weekday: "short" }).format(date).replace(/\.$/, "");
    return {
      tanggal: new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric" }).format(date),
      label: `${weekday} ${pad2(date.getDate())}`,
      date,
      total_omzet: Number(row?.total_omzet || 0),
      jumlah_transaksi: Number(row?.jumlah_transaksi || 0)
    };
  });
}

function normalizeProfitRows(rows) {
  return (Array.isArray(rows) ? rows : []).map((row) => {
    const raw = String(row.bulan || "");
    const [year, month] = raw.split("-");
    return {
      bulan: raw,
      label: year && month ? monthLabel(Number(month)).slice(0, 3) : raw,
      total_laba: Number(row.total_laba || 0)
    };
  });
}

export function normalizeProfitDailyRows(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => {
      const rawDate = String(row?.tanggal || "").trim();
      let tanggal = rawDate;

      if (
        rawDate.length === 10 &&
        rawDate.charAt(2) === "/" &&
        rawDate.charAt(5) === "/"
      ) {
        const [day, month, year] = rawDate.split("/");
        tanggal = `${year}-${month}-${day}`;
      } else if (
        rawDate.length >= 10 &&
        rawDate.charAt(4) === "-" &&
        rawDate.charAt(7) === "-"
      ) {
        tanggal = rawDate.slice(0, 10);
      }

      const totalLaba = Number(String(row?.total_laba ?? 0).replace(/,/g, ""));
      return {
        tanggal,
        total_laba: Number.isFinite(totalLaba) ? totalLaba : 0
      };
    })
    .filter((row) =>
      row.tanggal.length === 10 &&
      row.tanggal.charAt(4) === "-" &&
      row.tanggal.charAt(7) === "-"
    );
}

function extractPiutangTotal(result) {
  const data = result;
  if (!data) return null;

  const candidates = [
    data.total_piutang,
    data.summary?.total_piutang,
    data.totalOutstanding,
    data.total_outstanding
  ];

  for (const value of candidates) {
    if (["number", "string"].includes(typeof value) && String(value).trim() && Number.isFinite(Number(value))) {
      return Number(value);
    }
  }

  return null;
}

function buildDashboardShell() {
  return `
    <section class="dashboard-page">
      <div class="page-heading dashboard-heading">
        <div>
          <p class="eyebrow">TB Nusantara · SID Retail Pro</p>
          <h2>Dashboard</h2>
          <p class="page-description">Ringkasan aktivitas penjualan dan laba berdasarkan data SID Retail.</p>
        </div>
        <div class="dashboard-toolbar">
          <label class="dashboard-period">
            <span>Bulan</span>
            <select id="dashboard-month" aria-label="Pilih bulan"></select>
          </label>
          <label class="dashboard-period">
            <span>Tahun</span>
            <select id="dashboard-year" aria-label="Pilih tahun"></select>
          </label>
          <button class="btn btn-primary dashboard-refresh" id="dashboard-refresh" type="button">
            <span class="dashboard-refresh-content">Refresh</span>
          </button>
        </div>
      </div>

      <div id="dashboard-state" class="dashboard-state"></div>

      <section class="dashboard-kpis" id="dashboard-kpis">
        <article class="dashboard-kpi dashboard-kpi-primary">
          <div class="dashboard-kpi-icon">Rp</div>
          <div>
            <span>Omzet Penjualan</span>
            <strong id="dashboard-omzet">—</strong>
            <small id="dashboard-omzet-meta">Memuat data...</small>
            <small id="dashboard-time-sales"></small>
          </div>
        </article>
        <article class="dashboard-kpi dashboard-kpi-profit">
          <div class="dashboard-kpi-icon">↗</div>
          <div>
            <span>Laba Bulanan</span>
            <strong id="dashboard-laba">—</strong>
            <small id="dashboard-laba-meta">Memuat data...</small>
            <small id="dashboard-time-profit"></small>
          </div>
        </article>
        <article class="dashboard-kpi">
          <div class="dashboard-kpi-icon">#</div>
          <div>
            <span>Transaksi</span>
            <strong id="dashboard-transaksi">—</strong>
            <small id="dashboard-transaksi-meta">Periode terpilih</small>
            <small id="dashboard-time-transactions"></small>
          </div>
        </article>
        <article class="dashboard-kpi">
          <div class="dashboard-kpi-icon">Pi</div>
          <div>
            <span>Piutang Berjalan</span>
            <strong id="dashboard-piutang">—</strong>
            <small id="dashboard-piutang-meta">Menggunakan data Piutang V1</small>
            <small id="dashboard-time-piutang"></small>
          </div>
        </article>
      </section>

      <section class="dashboard-chart-grid">
        <article class="dashboard-panel dashboard-chart-panel dashboard-chart-wide">
          <div class="dashboard-panel-head">
            <div>
              <span class="dashboard-panel-eyebrow">Aktivitas Penjualan</span>
              <h3>Omzet · 7 Hari Terakhir</h3>
              <small id="dashboard-time-salesLast7"></small>
            </div>
            <div class="dashboard-panel-value" id="dashboard-sales-total">—</div>
          </div>
          <div class="dashboard-chart-wrap">
            <div id="dashboard-sales-chart" class="dashboard-chart" aria-label="Grafik omzet harian"></div>
          </div>
        </article>

        <article class="dashboard-panel dashboard-calendar-panel">
          <div id="dashboard-calendar" class="dashboard-calendar" aria-label="Kalender operasional"></div>
        </article>

        <article class="dashboard-panel dashboard-chart-panel">
          <div class="dashboard-panel-head">
            <div>
              <span class="dashboard-panel-eyebrow">Performa Keuangan</span>
              <h3>Laba Bulanan</h3>
              <small id="dashboard-time-monthly"></small>
            </div>
            <div class="dashboard-panel-value" id="dashboard-profit-total">—</div>
          </div>
          <div class="dashboard-chart-wrap dashboard-chart-wrap-profit">
            <div id="dashboard-profit-chart" class="dashboard-chart" aria-label="Grafik laba bulanan"></div>
          </div>
        </article>

        <article class="dashboard-panel dashboard-chart-panel dashboard-chart-daily-profit">
          <div class="dashboard-panel-head">
            <div>
              <span class="dashboard-panel-eyebrow">Performa Keuangan</span>
              <h3>Laba Harian</h3>
              <small id="dashboard-time-profitDaily"></small>
            </div>
            <div class="dashboard-panel-value" id="dashboard-profit-daily-total">—</div>
          </div>
          <div class="dashboard-chart-wrap dashboard-chart-wrap-profit-daily">
            <div id="dashboard-profit-daily-chart" class="dashboard-chart" aria-label="Grafik laba harian"></div>
          </div>
          <div class="dashboard-reconciliation" id="dashboard-profit-reconciliation" aria-live="polite"></div>
        </article>

        <article class="dashboard-panel dashboard-definition">
          <div class="dashboard-panel-head">
            <div>
              <span class="dashboard-panel-eyebrow">Definisi Data</span>
              <h3>Source of truth</h3>
            </div>
          </div>
          <div class="dashboard-definition-list">
            <div><span>Omzet harian</span><strong>penjualan.jumlah</strong></div>
            <div><span>Laba bulanan</span><strong>SUM(labarugi.labarugi)</strong></div>
            <div><span>Piutang</span><strong>Data Piutang SID Retail</strong></div>
          </div>
        </article>
      </section>
    </section>
  `;
}

function populatePeriodControls() {
  const monthSelect = document.querySelector("#dashboard-month");
  const yearSelect = document.querySelector("#dashboard-year");
  if (!monthSelect || !yearSelect) return;

  monthSelect.innerHTML = Array.from({ length: 12 }, (_, index) =>
    `<option value="${index + 1}" ${index + 1 === dashboardState.month ? "selected" : ""}>${monthLabel(index + 1)}</option>`
  ).join("");

  const years = [];
  for (let year = DASHBOARD_DEFAULT_YEAR - 2; year <= DASHBOARD_DEFAULT_YEAR + 1; year += 1) {
    years.push(year);
  }

  yearSelect.innerHTML = years.map((year) =>
    `<option value="${year}" ${year === dashboardState.year ? "selected" : ""}>${year}</option>`
  ).join("");

  monthSelect.addEventListener("change", () => {
    dashboardState.month = Number(monthSelect.value);
    renderDashboardPage(true);
    document.querySelector("#dashboard-month")?.focus({ preventScroll: true });
  });

  yearSelect.addEventListener("change", () => {
    dashboardState.year = Number(yearSelect.value);
    renderDashboardPage();
    document.querySelector("#dashboard-year")?.focus({ preventScroll: true });
  });

  document.querySelector("#dashboard-refresh")?.addEventListener("click", () => loadDashboard({ force: true, manual: true }));
}

function setDashboardLoading(isLoading, { background = false } = {}) {
  dashboardState.loading = isLoading;
  const refresh = document.querySelector("#dashboard-refresh");
  if (refresh) {
    refresh.disabled = isLoading;
    refresh.setAttribute("aria-busy", isLoading ? "true" : "false");
    refresh.innerHTML = isLoading
      ? `<span class="dashboard-refresh-content"><span class="dashboard-refresh-spinner" aria-hidden="true"></span><span>${background ? "Memperbarui…" : "Memuat…"}</span></span>`
      : '<span class="dashboard-refresh-content">Refresh</span>';
  }

  // Keep cached dashboard content visible while a background refresh runs.
  if (background) return;

  const state = document.querySelector("#dashboard-state");
  if (state) {
    state.className = `dashboard-state ${isLoading ? "is-loading" : ""}`;
    state.innerHTML = isLoading ? '<span class="dashboard-spinner"></span><span>Memuat data dashboard...</span>' : "";
  }
}

function dashboardIsMounted() {
  return Boolean(document.querySelector("#dashboard-sales-chart"));
}

function setDashboardText(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = value;
}

const dashboardChartHelpers = { escapeHtml, formatCompactRupiah, formatRupiah, setDashboardText };

const dashboardCalendarHelpers = { pad2, monthLabel, escapeHtml, formatRupiah };

function renderDashboardData() {
  if (!dashboardIsMounted()) return;

  const sales = dashboardState.sales;
  const profit = dashboardState.profit;
  const profitDaily = dashboardState.profitDaily;

  const salesSummary = sales?.summary || {};
  const profitSummary = profit?.summary || {};

  setDashboardText("#dashboard-omzet", sales ? formatCompactRupiah(salesSummary.total_omzet) : "—");
  setDashboardText(
    "#dashboard-omzet-meta",
    sales ? `${salesSummary.jumlah_hari_berdata || 0} hari · ${salesSummary.total_transaksi || 0} transaksi` : "Belum tersedia"
  );

  setDashboardText("#dashboard-laba", profit ? formatCompactRupiah(profitSummary.total_laba) : "—");
  setDashboardText(
    "#dashboard-laba-meta",
    profit ? `${profitSummary.jumlah_bulan_berdata || 0} bulan pada rentang laporan` : "Belum tersedia"
  );

  setDashboardText(
    "#dashboard-transaksi",
    sales ? new Intl.NumberFormat("id-ID").format(salesSummary.total_transaksi || 0) : "—"
  );

  setDashboardText(
    "#dashboard-transaksi-meta",
    `Bulan ${monthLabel(dashboardState.month)} ${dashboardState.year}`
  );

  renderBalance();

  const normalizedSalesRows = normalizeSalesRows(sales?.data);
  const recentRange = dashboardSalesWindow(dashboardState.year, dashboardState.month);
  const recentSalesRows = buildSevenDaySalesRows(
    normalizeSalesRows(dashboardState.salesLast7?.data),
    recentRange.start
  );
  const recentSalesTotal = recentSalesRows.reduce((sum, row) => sum + row.total_omzet, 0);
  setDashboardText("#dashboard-sales-total", dashboardState.salesLast7 ? formatRupiah(recentSalesTotal) : "—");
  setDashboardText("#dashboard-profit-total", profit ? formatRupiah(profitSummary.total_laba) : "—");

  if (dashboardState.salesLast7) renderLineChart(
    document.querySelector("#dashboard-sales-chart"),
    recentSalesRows,
    dashboardChartHelpers
  );
  if (sales) renderDashboardCalendar(
    normalizedSalesRows,
    { year: dashboardState.year, month: dashboardState.month, totalOmzet: salesSummary.total_omzet ?? null },
    dashboardCalendarHelpers
  );
  const profitRows = normalizeProfitRows(profit?.data);
  if (profit) renderProfitChart(
    document.querySelector("#dashboard-profit-chart"),
    profitRows,
    dashboardChartHelpers
  );

  const selectedMonthKey = dashboardState.year + "-" + pad2(dashboardState.month);
  const selectedMonthProfit = profitRows.find((row) => row.bulan === selectedMonthKey)?.total_laba || 0;

  if (profitDaily) renderProfitDailyChart(
    document.querySelector("#dashboard-profit-daily-chart"),
    normalizeProfitDailyRows(profitDaily?.data),
    normalizedSalesRows,
    selectedMonthProfit,
    dashboardChartHelpers
  );
  if (!profit || !profitDaily || dashboardState.failed.profit || dashboardState.failed.profitDaily) {
    const reconciliation = document.querySelector("#dashboard-profit-reconciliation");
    if (reconciliation) reconciliation.className = "dashboard-reconciliation";
    setDashboardText("#dashboard-profit-reconciliation", "Rekonsiliasi menunggu data laba terbaru.");
  }
}

async function loadDashboard({ force = false, manual = false } = {}) {
  if (dashboardState.loading || !dashboardIsMounted()) return;
  const panels = periodPanels.filter(key => force || needsUpdate(key));
  const fetchBalance = manual || needsUpdate("piutang");
  if (!panels.length && !fetchBalance) return;

  const periodKey = dashboardCacheKey();
  const revision = ++dashboardRevision;
  const current = () => revision === dashboardRevision &&
    periodKey === dashboardCacheKey() && dashboardIsMounted();
  const month = monthRange(dashboardState.year, dashboardState.month);
  const week = dashboardSalesWindow(dashboardState.year, dashboardState.month);
  const year = yearRange(dashboardState.year, dashboardState.month);
  const readers = {
    sales: () => api.dashboardSalesDaily(month.start, month.end),
    salesLast7: () => api.dashboardSalesDaily(week.start, week.end),
    profit: () => api.dashboardProfitMonthly(year.start, year.end),
    profitDaily: () => api.dashboardProfitDaily(month.start, month.end),
    piutang: () => api.dashboardPiutangSummary()
  };

  async function readPanel(key) {
    try {
      let value = await readers[key]();
      if (!current()) return;
      if (key === "piutang") {
        const total = extractPiutangTotal(value);
        if (total === null) throw new Error("Saldo piutang tidak valid");
        value = { total_piutang: total };
      } else if (!validSeries(key, value)) {
        throw new Error("Rincian panel tidak valid");
      }
      dashboardState[key] = value;
      dashboardState.updatedAt[key] = Date.now();
      dashboardState.failed[key] = false;
    } catch (error) {
      if (!current()) return;
      dashboardState.failed[key] = true;
      console.warn("[Dashboard] Gagal memperbarui " + panelNames[key]);
    }
  }

  const pending = fetchBalance ? [...panels, "piutang"] : panels;
  const hasHistory = Object.keys(panelNames).some(key => dashboardState[key] || dashboardState.failed[key]);
  setDashboardLoading(true, { background: hasHistory });
  try {
    if (hasHistory) renderPanelStatus(pending);
    if (panels.length) {
      await Promise.all(panels.map(readPanel));
      if (!current()) return;
      writeDashboardCache();
      renderDashboardData();
      renderPanelStatus(fetchBalance ? ["piutang"] : []);
    }
    if (fetchBalance) {
      await readPanel("piutang");
      if (!current()) return;
      writeDashboardCache(true);
      renderBalance();
      renderPanelStatus();
    }
  } catch (error) {
    if (!current()) return;
    console.warn("[Dashboard] Gagal menampilkan panel", error);
    const status = document.querySelector("#dashboard-state");
    if (status) {
      status.className = "dashboard-state is-error";
      status.textContent = "Dashboard belum dapat ditampilkan. Klik Refresh untuk mencoba lagi.";
    }
  } finally {
    if (revision === dashboardRevision) setDashboardLoading(false, { background: true });
  }
}

export function renderDashboardPage(force = false) {
  const root = document.querySelector("#page-content");
  if (!root) return;
  dashboardRevision++;
  dashboardState.loading = false;
  root.innerHTML = buildDashboardShell();
  populatePeriodControls();
  restoreDashboardCache();
  if (periodPanels.some(key => dashboardState[key] || dashboardState.failed[key])) renderDashboardData();
  else renderBalance();
  renderPanelStatus();
  loadDashboard({ force });
}

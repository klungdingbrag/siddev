import { renderPiutangRow, renderPiutangCard } from "./piutang/list-renderers.js?v=20261016-list-v1";
import { api } from "../api/endpoints.js?v=20261203-piutang-paged-v1";

const state = {
  loaded: false,
  loading: false,
  dataSavedAt: null,
  rows: [],
  filtered: [],
  page: 1,
  pageSize: 25,
  search: "",
  agingFilter: "all",
  priorityFilter: "all",
  sortBy: "default",
  detailCode: null,
  detailRow: null,
  detailData: null,
  tabungan: 0,
  detailRequestId: 0
};

const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0
});
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function formatMoney(v) {
  return rupiah.format(money(v));
}

function formatWhatsAppMoney(v) {
  const value = money(v);
  const absolute = Math.abs(value).toLocaleString("id-ID", { maximumFractionDigits: 0 });
  return value < 0 ? "-Rp " + absolute : "Rp " + absolute;
}

function esc(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

const root = () => document.querySelector("#page-content");

const PIUTANG_CACHE_KEY = "sidretail:piutang:v1";
const PIUTANG_CACHE_TTL_MS = 2 * 60 * 1000;
let piutangMountId = 0;

function isPiutangMounted(mountId) {
  return mountId === piutangMountId && Boolean(document.querySelector("#piutang-page-info"));
}

export function renderPiutangPage() {
  piutangMountId += 1;
  root().innerHTML =
    '<section class="page-heading"><div><p class="eyebrow">Laporan</p><h2>Piutang Pelanggan</h2><p class="page-description">Aging piutang berdasarkan transaksi outstanding.</p></div><div class="piutang-heading-actions"><small id="piutang-updated-at" class="piutang-updated-at" aria-live="polite">Data belum dimuat</small><button id="piutang-refresh" class="btn btn-primary">↻ Refresh</button></div></section>' +
    '<section class="summary-grid">' +
      '<article class="summary-card"><span>Total Pelanggan</span><strong id="sum-customers">—</strong><small>pelanggan memiliki piutang</small></article>' +
      '<article class="summary-card"><span>Total Piutang</span><strong id="sum-total">—</strong><small>saldo outstanding</small></article>' +
      '<article class="summary-card"><span>Belum Jatuh Tempo</span><strong id="sum-current">—</strong><small>belum melewati jatuh tempo</small></article>' +
      '<article class="summary-card"><span>Jatuh Tempo</span><strong id="sum-overdue">—</strong><small>seluruh aging overdue</small></article>' +
    '</section>' +
    '<section class="collection-priority-strip" aria-label="Prioritas collection">' +
      '<button class="collection-priority-card priority-urgent" data-priority-filter="urgent" type="button"><span>Segera</span><strong id="priority-urgent-count">0</strong><small>collection utama</small></button>' +
      '<button class="collection-priority-card priority-high" data-priority-filter="high" type="button"><span>Tinggi</span><strong id="priority-high-count">0</strong><small>perlu tindakan</small></button>' +
      '<button class="collection-priority-card priority-monitor" data-priority-filter="monitor" type="button"><span>Monitor</span><strong id="priority-monitor-count">0</strong><small>perlu diperhatikan</small></button>' +
      '<button class="collection-priority-card priority-normal" data-priority-filter="normal" type="button"><span>Normal</span><strong id="priority-normal-count">0</strong><small>kondisi normal</small></button>' +
    '</section>' +
    '<section class="card panel"><div class="toolbar"><div class="search-box"><span>⌕</span><input id="piutang-search" type="search" placeholder="Cari kode atau nama pelanggan..." autocomplete="off"></div><label class="piutang-filter"><span>Aging</span><select id="piutang-aging-filter"><option value="all">Semua umur</option><option value="current">Belum jatuh tempo</option><option value="1_30">1–30 hari</option><option value="31_60">31–60 hari</option><option value="61_90">61–90 hari</option><option value="91_120">91–120 hari</option><option value="121_plus">≥121 hari</option></select></label><label class="piutang-filter"><span>Collection</span><select id="piutang-priority-filter"><option value="all">Semua prioritas</option><option value="urgent">Segera</option><option value="high">Tinggi</option><option value="monitor">Monitor</option><option value="normal">Normal</option></select></label><label class="piutang-filter"><span>Urutkan</span><select id="piutang-sort"><option value="default">Default</option><option value="priority_desc">Collection priority</option><option value="aging_desc">Aging tertua</option><option value="total_desc">Piutang terbesar</option><option value="total_asc">Piutang terkecil</option><option value="name_asc">Nama A–Z</option></select></label><label class="page-size"><span>Baris</span><select id="piutang-page-size"><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label></div>' +
    '<div id="piutang-state" class="table-state loading">Memuat data piutang...</div>' +
    '<div id="piutang-table-wrap" class="table-scroll hidden"><table class="data-table"><thead><tr><th>Pelanggan</th><th><button class="aging-header-filter" data-aging-filter="current" type="button">Belum Jatuh Tempo</button></th><th><button class="aging-header-filter" data-aging-filter="1_30" type="button">1–30</button></th><th><button class="aging-header-filter" data-aging-filter="31_60" type="button">31–60</button></th><th><button class="aging-header-filter" data-aging-filter="61_90" type="button">61–90</button></th><th><button class="aging-header-filter" data-aging-filter="91_120" type="button">91–120</button></th><th><button class="aging-header-filter" data-aging-filter="121_plus" type="button">≥121</button></th><th>Total Piutang</th><th>Collection</th><th>Detail</th></tr></thead><tbody id="piutang-body"></tbody></table></div>' +
    '<div id="piutang-cards" class="mobile-data-cards hidden"></div>' +
    '<div id="piutang-pagination" class="pagination hidden"><button id="piutang-prev" class="btn btn-light">← Sebelumnya</button><span id="piutang-page-info">Halaman 1 / 1</span><button id="piutang-next" class="btn btn-light">Berikutnya →</button></div></section>' +
    '<div id="piutang-modal" class="modal hidden" aria-hidden="true"><div class="modal-backdrop" data-close-detail></div><section class="modal-panel modal-panel-detail" role="dialog" aria-modal="true" aria-labelledby="detail-title"><div class="modal-header"><div><h3 id="detail-title">Detail Pelanggan</h3><span id="detail-code" class="modal-code"></span></div><button id="detail-close" class="modal-close" aria-label="Tutup">×</button></div><div id="detail-content" class="modal-body"></div><div id="detail-footer" class="detail-footer hidden"></div></section></div>' +
    '<div id="action-modal" class="modal hidden" aria-hidden="true"><div class="modal-backdrop" data-close-action></div><section class="modal-panel action-modal-panel" role="dialog" aria-modal="true" aria-labelledby="action-modal-title"><div class="modal-header"><div><p class="eyebrow">WhatsApp</p><h3 id="action-modal-title">Pilih kontak tujuan</h3></div><button id="action-close" class="modal-close" aria-label="Tutup">×</button></div><div id="action-content" class="modal-body"></div></section></div>';

  bindEvents();
  loadPiutang();
}

function bindEvents() {
  document.querySelector("#piutang-refresh").addEventListener("click", () => loadPiutang(true));
  document.querySelector("#piutang-search").addEventListener("input", (e) => {
    state.search = e.target.value.trim().toLowerCase();
    state.page = 1;
    filterAndRender();
  });
  document.querySelectorAll(".collection-priority-card").forEach((button) => {
    button.addEventListener("click", () => {
      state.priorityFilter = button.dataset.priorityFilter || "all";
      state.sortBy = state.priorityFilter === "all" ? "default" : "priority_desc";
      state.page = 1;
      document.querySelector("#piutang-priority-filter").value = state.priorityFilter;
      document.querySelector("#piutang-sort").value = state.sortBy;
      filterAndRender();
    });
  });
  document.querySelector("#piutang-priority-filter").addEventListener("change", (e) => {
    state.priorityFilter = e.target.value;
    if (state.priorityFilter !== "all") state.sortBy = "priority_desc";
    state.page = 1;
    document.querySelector("#piutang-sort").value = state.sortBy;
    filterAndRender();
  });
  document.querySelector("#piutang-aging-filter").addEventListener("change", (e) => {
    state.agingFilter = e.target.value;
    state.page = 1;
    filterAndRender();
  });
  document.querySelector("#piutang-sort").addEventListener("change", (e) => {
    state.sortBy = e.target.value;
    state.page = 1;
    filterAndRender();
  });
  document.querySelector("#piutang-page-size").addEventListener("change", (e) => {
    state.pageSize = Number(e.target.value);
    state.page = 1;
    renderTable();
  });
  document.querySelector("#piutang-prev").addEventListener("click", () => {
    if (state.page > 1) { state.page--; renderTable(); }
  });
  document.querySelector("#piutang-next").addEventListener("click", () => {
    const pages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));
    if (state.page < pages) { state.page++; renderTable(); }
  });
  document.querySelector("#piutang-table-wrap").addEventListener("click", (e) => {
    const aging = e.target.closest(".aging-header-filter");
    if (aging) {
      state.agingFilter = aging.dataset.agingFilter || "all";
      state.page = 1;
      const select = document.querySelector("#piutang-aging-filter");
      if (select) select.value = state.agingFilter;
      filterAndRender();
      return;
    }
    detailClick(e);
  });
  document.querySelector("#piutang-cards").addEventListener("click", detailClick);
  document.querySelector("#detail-close").addEventListener("click", closeDetail);
  document.querySelector("#piutang-modal").addEventListener("click", (e) => {
    // Popup detail hanya ditutup melalui tombol Tutup (atau Escape), bukan klik backdrop.

    const btn = e.target.closest("[data-pdf-action]");
    if (btn) handlePdfAction(btn.dataset.pdfAction, btn.dataset.code);
    const wa = e.target.closest("[data-wa-action]");
    if (wa) openWhatsAppPicker(wa.dataset.waAction, wa.dataset.code, wa.dataset.name || "");
  });
  document.querySelector("#action-close").addEventListener("click", closeActionModal);
  document.querySelector("#action-modal").addEventListener("click", actionModalClick);
  document.addEventListener("keydown", handleDetailEscape);
}

async function loadPiutang(force = false) {
  if (state.loading) return;

  const cached = readPiutangCache();

  // Cache fresh: tampilkan langsung tanpa request ulang ke backend.
  if (!force && cached && cached.ageMs < PIUTANG_CACHE_TTL_MS) {
    applyPiutangData(cached.result, cached.savedAt);
    return;
  }

  // Cache stale: tampilkan data yang ada terlebih dahulu, lalu refresh
  // di background agar perpindahan menu tetap terasa ringan.
  if (!force && cached) {
    applyPiutangData(cached.result, cached.savedAt);
    setRefreshState(true);
    refreshPiutangFromBackend(false);
    return;
  }

  // Manual Refresh tetap memaksa request terbaru. Jika data lama sudah
  // tampil, jangan mengosongkan tabel dan jangan menampilkan loading penuh.
  if (force && state.loaded) {
    setRefreshState(true);
    await refreshPiutangFromBackend(true);
    return;
  }

  state.loading = true;
  setState("loading", "Mengambil data piutang dari SID Retail...");
  try {
    await refreshPiutangFromBackend(false);
  } finally {
    state.loading = false;
  }
}

async function refreshPiutangFromBackend(isManualRefresh) {
  const mountId = piutangMountId;
  state.loading = true;

  try {
    setRefreshState(true);

    const result = await loadPiutangReportByPages(mountId);
    if (!result || !isPiutangMounted(mountId)) return;
    const rows = extractPiutangRows(result);

    if (!rows) {
      throw new Error(
        "Struktur respons piutang tidak dikenali. " +
        "API berhasil tetapi daftar pelanggan tidak ditemukan."
      );
    }

    const normalizedRows = rows.filter(r => money(r.total_piutang) > 0);
    const savedAt = Date.now();

    writePiutangCache(result, savedAt);
    state.dataSavedAt = savedAt;
    state.rows = normalizedRows;
    state.loaded = true;
    state.page = 1;
    updateSummary(result);
    filterAndRender();
  } catch (error) {
    if (!isPiutangMounted(mountId)) return;
    if (!state.loaded) {
      state.loaded = false;
      state.rows = [];
      state.filtered = [];
      updateSummary(null);
      renderTable();
      setState("error", error.message || "Gagal mengambil data piutang.");
    } else {
      document.querySelector("#piutang-state")?.classList.add("hidden");
      showToast("Refresh piutang gagal: " + (error.message || "Unknown error"), true);
    }
  } finally {
    state.loading = false;
    if (isPiutangMounted(mountId)) setRefreshState(false);
  }
}

function setPiutangProgress(message, mountId) {
  if (!isPiutangMounted(mountId)) return;
  // Data cache tetap tampil selama pembaruan latar belakang.
  if (!state.loaded) setState("loading", message);
}

const PIUTANG_PAGE_SIZE = 1000;

async function loadPiutangReportByPages(mountId) {
  const merged = new Map();
  const totals = { total_transactions: 0, total_processed_transactions: 0, total_piutang: 0, total_unclassified: 0 };
  let cursor = "";
  let pages = 0;
  let processed = 0;
  while (pages < 100) {
    if (!isPiutangMounted(mountId)) return null;
    pages += 1;
    setPiutangProgress("Mengambil batch Piutang " + pages + " (maksimal 1.000 nota)...", mountId);
    const page = await api.piutangPage(cursor, PIUTANG_PAGE_SIZE);
    if (!isPiutangMounted(mountId)) return null;
    if (!page || !Array.isArray(page.data)) throw new Error("Struktur respons batch Piutang tidak dikenali.");
    const pageRows = Number(page.total_transactions || page.page_rows || 0);
    processed += pageRows;
    totals.total_transactions += pageRows;
    totals.total_processed_transactions += Number(page.total_processed_transactions || 0);
    totals.total_piutang += money(page.total_piutang);
    totals.total_unclassified += money(page.total_unclassified);
    page.data.forEach(row => mergePiutangCustomer(merged, row));
    setPiutangProgress("Batch " + pages + " selesai. " + number.format(processed) + " nota sudah dibaca" + (page.has_more ? "; mengambil batch berikutnya..." : "..."), mountId);
    if (!page.has_more) {
      const data = Array.from(merged.values()).sort((a, b) => String(a.nm_pelanggan || a.kd_pelanggan || "").localeCompare(String(b.nm_pelanggan || b.kd_pelanggan || ""), "id"));
      return { status: "success", mode: "transaction-first-paginated-v1", data: data, total_transactions: totals.total_transactions, total_processed_transactions: totals.total_processed_transactions, total_piutang: totals.total_piutang, total_unclassified: totals.total_unclassified, total_pelanggan: merged.size };
    }
    const nextCursor = String(page.next_cursor || "").trim();
    if (!nextCursor || nextCursor === cursor) throw new Error("Cursor Piutang tidak bergerak; proses dihentikan untuk mencegah pengulangan.");
    cursor = nextCursor;
  }
  throw new Error("Piutang melewati batas 100 batch. Data sebelumnya tetap dipertahankan.");
}

function mergePiutangCustomer(map, row) {
  const code = String((row && row.kd_pelanggan) || "").trim();
  if (!code) return;
  const keys = ["belum_jatuh_tempo", "aging_1_30", "aging_31_60", "aging_61_90", "aging_91_120", "aging_121_plus", "total_piutang", "outstanding_notes", "unclassified"];
  let current = map.get(code);
  if (!current) {
    current = { kd_pelanggan: code, nm_pelanggan: String(row.nm_pelanggan || code), telp: row.telp || "", alamat: row.alamat || "", oldest_aging_days: null };
    keys.forEach(key => { current[key] = 0; });
    map.set(code, current);
  }
  if ((!current.nm_pelanggan || current.nm_pelanggan === code) && row.nm_pelanggan) current.nm_pelanggan = String(row.nm_pelanggan);
  if (!current.telp && row.telp) current.telp = row.telp;
  if (!current.alamat && row.alamat) current.alamat = row.alamat;
  keys.forEach(key => { current[key] += money(row[key]); });
  const age = Number(row.oldest_aging_days);
  if (Number.isFinite(age)) current.oldest_aging_days = current.oldest_aging_days === null ? age : Math.max(current.oldest_aging_days, age);
}

function applyPiutangData(result, savedAt) {
  const rows = extractPiutangRows(result);
  if (!rows) return false;

  state.rows = rows.filter(r => money(r.total_piutang) > 0);
  state.dataSavedAt = Number(savedAt) || Date.now();
  state.loaded = true;
  state.page = 1;
  updateSummary(result);
  filterAndRender();

  setRefreshState(false);
  return true;
}

function readPiutangCache() {
  try {
    const raw = sessionStorage.getItem(PIUTANG_CACHE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.result || !Array.isArray(extractPiutangRows(parsed.result))) {
      sessionStorage.removeItem(PIUTANG_CACHE_KEY);
      return null;
    }

    const savedAt = Number(parsed.savedAt);
    if (!Number.isFinite(savedAt) || savedAt <= 0) {
      sessionStorage.removeItem(PIUTANG_CACHE_KEY);
      return null;
    }

    return {
      result: parsed.result,
      savedAt,
      ageMs: Math.max(0, Date.now() - savedAt)
    };
  } catch (error) {
    console.warn("[PIUTANG CACHE] read failed:", error);
    return null;
  }
}

function writePiutangCache(result, savedAt = Date.now()) {
  try {
    sessionStorage.setItem(
      PIUTANG_CACHE_KEY,
      JSON.stringify({ version: 1, savedAt, result })
    );
  } catch (error) {
    // Cache adalah optimasi saja. Kegagalan storage tidak boleh mengganggu aplikasi.
    console.warn("[PIUTANG CACHE] write failed:", error);
  }
}

function formatPiutangUpdatedAt(savedAt) {
  const value = Number(savedAt);
  if (!Number.isFinite(value) || value <= 0) return "Data belum dimuat";
  const formatted = new Intl.DateTimeFormat("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" }).format(new Date(value));
  return "Terakhir diperbarui: " + formatted;
}

function setPiutangUpdatedAt(message = "") {
  const status = document.querySelector("#piutang-updated-at");
  if (!status) return;
  status.textContent = message || formatPiutangUpdatedAt(state.dataSavedAt);
}

function setRefreshState(active) {
  const button = document.querySelector("#piutang-refresh");
  if (!button) return;

  if (active) {
    button.disabled = true;
    button.classList.add("ui-busy");
    button.dataset.originalText = button.dataset.originalText || button.textContent;
    button.textContent = "Memperbarui...";
    setPiutangUpdatedAt(state.dataSavedAt ? "Memperbarui... · " + formatPiutangUpdatedAt(state.dataSavedAt) : "Memuat data Piutang...");
    return;
  }

  button.disabled = false;
  button.classList.remove("ui-busy");
  button.textContent = button.dataset.originalText || "↻ Refresh";
  setPiutangUpdatedAt();
}

function extractPiutangRows(result) {
  if (Array.isArray(result)) return result;

  // API V1 piutang returns an object containing the customer rows.
  // Keep compatibility with earlier/alternate envelopes without changing backend.
  const candidates = [
    result?.rows,
    result?.pelanggan,
    result?.customers,
    result?.data,
    result?.data?.rows,
    result?.data?.pelanggan,
    result?.data?.customers
  ];

  for (const value of candidates) {
    if (Array.isArray(value)) return value;
  }

  return null;
}

function updateSummary(result) {
  const rows = state.rows;
  const total = rows.reduce((s, r) => s + money(r.total_piutang), 0);
  const current = rows.reduce((s, r) => s + money(r.belum_jatuh_tempo), 0);
  const overdue = rows.reduce((s, r) =>
    s + money(r.aging_1_30) + money(r.aging_31_60) + money(r.aging_61_90) +
    money(r.aging_91_120) + money(r.aging_121_plus), 0);
  document.querySelector("#sum-customers").textContent = number.format(Number(result?.total_pelanggan ?? rows.length));
  document.querySelector("#sum-total").textContent = formatMoney(Number(result?.total_piutang ?? total));
  document.querySelector("#sum-current").textContent = formatMoney(current);
  document.querySelector("#sum-overdue").textContent = formatMoney(overdue);
  updatePrioritySummary(rows);
}

function getCollectionPriority(r) {
  // Prioritas mengikuti bucket aging backend:
  // >=121 hari = Segera, >=61 hari = Tinggi, >=31 hari = Monitor.
  // Bucket dipakai lebih dulu agar tetap benar jika deployed API tidak
  // menyertakan oldest_aging_days pada payload pelanggan.
  if (money(r.aging_121_plus) > 0) return "urgent";
  if (money(r.aging_61_90) > 0 || money(r.aging_91_120) > 0) return "high";
  if (money(r.aging_31_60) > 0) return "monitor";

  const age = Number(r.oldest_aging_days);
  if (Number.isFinite(age)) {
    if (age >= 121) return "urgent";
    if (age >= 61) return "high";
    if (age >= 31) return "monitor";
  }

  return "normal";
}

function priorityRank(priority) {
  return { urgent: 4, high: 3, monitor: 2, normal: 1 }[priority] || 0;
}

function collectionPriorityMeta(r) {
  const priority = getCollectionPriority(r);
  const age = Number(r.oldest_aging_days);
  let ageLabel = "";

  if (Number.isFinite(age) && age >= 0) {
    ageLabel = number.format(age) + " hari";
  } else if (money(r.aging_121_plus) > 0) {
    ageLabel = "≥121 hari";
  } else if (money(r.aging_91_120) > 0) {
    ageLabel = "91–120 hari";
  } else if (money(r.aging_61_90) > 0) {
    ageLabel = "61–90 hari";
  } else if (money(r.aging_31_60) > 0) {
    ageLabel = "31–60 hari";
  } else if (money(r.aging_1_30) > 0) {
    ageLabel = "1–30 hari";
  } else {
    ageLabel = "Belum jatuh tempo";
  }

  return {
    priority,
    label: { urgent: "Segera", high: "Tinggi", monitor: "Monitor", normal: "Normal" }[priority],
    ageLabel,
    totalLabel: formatMoney(r.total_piutang),
    notesLabel: number.format(Number(r.outstanding_notes || 0)) + " nota"
  };
}

const piutangListRenderHelpers = { collectionPriorityMeta, esc, formatMoney };

function updatePrioritySummary(rows) {
  const counts = { urgent: 0, high: 0, monitor: 0, normal: 0 };
  rows.forEach(r => { counts[getCollectionPriority(r)]++; });
  Object.keys(counts).forEach(key => {
    const el = document.querySelector("#priority-" + key + "-count");
    if (el) el.textContent = number.format(counts[key]);
  });
  document.querySelectorAll(".collection-priority-card").forEach(button => {
    button.classList.toggle("is-active", button.dataset.priorityFilter === state.priorityFilter);
  });
}

function filterAndRender() {
  const q = state.search;
  const filter = state.agingFilter;
  const agingKey = {
    current: "belum_jatuh_tempo",
    "1_30": "aging_1_30",
    "31_60": "aging_31_60",
    "61_90": "aging_61_90",
    "91_120": "aging_91_120",
    "121_plus": "aging_121_plus"
  }[filter];

  state.filtered = state.rows.filter(r => {
    const matchesSearch = !q ||
      String(r.kd_pelanggan || "").toLowerCase().includes(q) ||
      String(r.nm_pelanggan || "").toLowerCase().includes(q);
    const matchesAging = !agingKey || money(r[agingKey]) > 0;
    const matchesPriority = state.priorityFilter === "all" || getCollectionPriority(r) === state.priorityFilter;
    return matchesSearch && matchesAging && matchesPriority;
  });

  state.filtered.sort((a, b) => {
    switch (state.sortBy) {
      case "priority_desc":
        return priorityRank(getCollectionPriority(b)) - priorityRank(getCollectionPriority(a)) || money(b.total_piutang) - money(a.total_piutang);
      case "aging_desc":
        return highestAgingBucket(b) - highestAgingBucket(a) || money(b.total_piutang) - money(a.total_piutang);
      case "total_desc":
        return money(b.total_piutang) - money(a.total_piutang);
      case "total_asc":
        return money(a.total_piutang) - money(b.total_piutang);
      case "name_asc":
        return String(a.nm_pelanggan || a.kd_pelanggan || "").localeCompare(String(b.nm_pelanggan || b.kd_pelanggan || ""), "id");
      default:
        return 0;
    }
  });

  state.page = Math.min(state.page, Math.max(1, Math.ceil(state.filtered.length / state.pageSize)));
  renderTable();
}

function highestAgingBucket(r) {
  if (money(r.aging_121_plus) > 0) return 6;
  if (money(r.aging_91_120) > 0) return 5;
  if (money(r.aging_61_90) > 0) return 4;
  if (money(r.aging_31_60) > 0) return 3;
  if (money(r.aging_1_30) > 0) return 2;
  if (money(r.belum_jatuh_tempo) > 0) return 1;
  return 0;
}

function renderTable() {
  const wrap = document.querySelector("#piutang-table-wrap");
  const cards = document.querySelector("#piutang-cards");
  const pagination = document.querySelector("#piutang-pagination");
  const body = document.querySelector("#piutang-body");

  if (!state.filtered.length) {
    wrap.classList.add("hidden");
    cards.classList.add("hidden");
    pagination.classList.add("hidden");
    if (state.loaded) setState("empty", state.search ? "Tidak ada pelanggan yang cocok dengan pencarian." : "Backend berhasil terhubung, tetapi tidak ada piutang outstanding.");
    return;
  }

  document.querySelector("#piutang-state").classList.add("hidden");
  wrap.classList.remove("hidden");
  cards.classList.remove("hidden");

  const start = (state.page - 1) * state.pageSize;
  const rows = state.filtered.slice(start, start + state.pageSize);
  const pages = Math.max(1, Math.ceil(state.filtered.length / state.pageSize));

  body.innerHTML = rows.map((row) => renderPiutangRow(row, piutangListRenderHelpers)).join("");
  cards.innerHTML = rows.map((row) => renderPiutangCard(row, piutangListRenderHelpers)).join("");
  pagination.classList.remove("hidden");
  document.querySelector("#piutang-page-info").textContent =
    "Halaman " + state.page + " / " + pages + " · " + number.format(state.filtered.length) + " pelanggan";
  document.querySelector("#piutang-prev").disabled = state.page <= 1;
  document.querySelector("#piutang-next").disabled = state.page >= pages;
}

function detailClick(e) {
  const btn = e.target.closest(".detail-trigger");
  if (btn) openDetail(btn.dataset.code);
}

async function openDetail(code) {
  const row = state.rows.find(r => String(r.kd_pelanggan) === String(code));
  if (!row) return;

  const requestId = ++state.detailRequestId;

  state.detailCode = code;
  state.detailRow = row;
  state.detailData = null;
  state.tabungan = 0;

  const modal = document.querySelector("#piutang-modal");
  document.querySelector("#detail-title").textContent = "Detail Pelanggan";
  document.querySelector("#detail-code").textContent = code;
  document.querySelector("#detail-content").innerHTML = '<div class="detail-loading">Mengambil detail pelanggan, piutang, dan saldo tabungan...</div>';
  document.querySelector("#detail-footer").classList.add("hidden");
  modal.classList.remove("hidden");
  modal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");

  try {
    const [detailResult, tabunganResult] = await Promise.all([
      api.customerPiutangDetail(code),
      api.tabungan(code).catch(() => null)
    ]);
    if (requestId !== state.detailRequestId) return;

    state.detailData = detailResult;
    state.tabungan = extractTabungan(tabunganResult, detailResult);
    renderDetail(detailResult, row);
  } catch (error) {
    if (requestId !== state.detailRequestId) return;

    document.querySelector("#detail-content").innerHTML =
      '<div class="detail-error"><strong>Detail tidak berhasil dimuat.</strong><span>' +
      esc(error.message || "Unknown error") + '</span></div>';
  }
}

function extractTabungan(result, detail) {
  const candidates = [
    result?.saldo_tabungan,
    result?.data?.saldo_tabungan,
    detail?.saldo_tabungan,
    detail?.data?.saldo_tabungan,
    result?.saldo,
    result?.data?.saldo,
    typeof result === "number" ? result : null
  ];
  for (const v of candidates) {
    if (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v))) return Number(v);
  }
  return 0;
}

function extractTransactions(result) {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (Array.isArray(result?.transaksi)) return result.transaksi;
  if (Array.isArray(result?.data?.transaksi)) return result.data.transaksi;
  if (Array.isArray(result?.rows)) return result.rows;
  return [];
}

function customerValue(result, row, keys, fallback = "") {
  for (const key of keys) {
    const a = result?.[key];
    const b = result?.data?.[key];
    if (a !== undefined && a !== null && a !== "") return a;
    if (b !== undefined && b !== null && b !== "") return b;
  }
  return fallback;
}

function renderDetail(result, row) {
  const tx = extractTransactions(result);
  const name = customerValue(result, row, ["nama_pelanggan", "nm_pelanggan", "nama"], row.nm_pelanggan || row.kd_pelanggan);
  const address = customerValue(result, row, ["alamat", "alamat_pelanggan"], "—");
  const phone = customerValue(result, row, ["telp", "telepon", "no_wa", "nomor_wa", "whatsapp"], "Tidak tersedia");

  const total = money(customerValue(result, row, ["total_piutang", "saldo_hutang", "total_outstanding"], row.total_piutang));
  const aging = {
    current: money(row.belum_jatuh_tempo),
    a30: money(row.aging_1_30),
    a60: money(row.aging_31_60),
    a90: money(row.aging_61_90),
    a120: money(row.aging_91_120),
    a121: money(row.aging_121_plus)
  };

  let html =
    '<div class="detail-customer">' +
      '<div class="detail-customer-full"><span>Nama</span><strong>' + esc(name) + '</strong></div>' +
      '<div><span>Alamat</span><strong>' + esc(address) + '</strong></div>' +
      '<div><span>No. WhatsApp</span><strong>' + esc(phone) + '</strong></div>' +
    '</div>' +

    '<div class="detail-aging-grid">' +
      agingCard("Belum Jatuh Tempo", aging.current, "current") +
      agingCard("1 s/d 30 Hari", aging.a30, "warning") +
      agingCard("31 s/d 60 Hari", aging.a60, "warning") +
      agingCard("61 s/d 90 Hari", aging.a90, "warning") +
      agingCard("91 s/d 120 Hari", aging.a120, "warning") +
      agingCard("≥121 Hari", aging.a121, "danger") +
    '</div>' +

    '<div class="detail-financial-grid">' +
      '<div class="financial-card savings"><span>Saldo Tabungan</span><strong>' + formatMoney(state.tabungan) + '</strong></div>' +
      '<div class="financial-card debt"><span>Total Piutang</span><strong>' + formatMoney(total) + '</strong></div>' +
      '<div class="financial-card reconciliation"><span>Selisih</span><strong>' + formatMoney(money(state.tabungan) - total) + '</strong></div>' +
    '</div>' +

    '<div class="detail-heading">Transaksi Outstanding</div>' +
    '<div class="detail-table-scroll"><table class="detail-table"><thead><tr><th>Kode</th><th>Tanggal</th><th>Jatuh Tempo</th><th>Umur</th><th>Piutang</th><th>Aksi</th></tr></thead><tbody>';

  html += tx.length
    ? tx.map(t => invoiceRowHtml(t, name)).join("")
    : '<tr><td colspan="6" class="empty-cell">Tidak ada transaksi outstanding.</td></tr>';

  html += '</tbody></table></div>';

  document.querySelector("#detail-content").innerHTML = html;

  document.querySelector("#detail-footer").innerHTML =
    '<div class="detail-footer-left detail-report-actions">' +
      '<span class="detail-action-group-label">Laporan</span>' +
      '<button class="btn btn-light detail-action-secondary" data-pdf-action="summary" data-code="' + esc(state.detailCode) + '"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 3h8l4 4v14H6z"></path><path d="M14 3v5h5"></path><path d="M9 13h6M9 17h6"></path></svg></span>Ringkasan PDF</button>' +
      '<button class="btn btn-light detail-action-secondary" data-pdf-action="detail" data-code="' + esc(state.detailCode) + '"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 3h12v18H6z"></path><path d="M9 8h6M9 12h6M9 16h4"></path></svg></span>Laporan Detail PDF</button>' +
    '</div>' +
    '<div class="detail-footer-right detail-primary-actions">' +
      '<button class="btn btn-light detail-action-close" id="detail-footer-close">Tutup</button>' +
      '<button class="btn btn-whatsapp detail-action-primary" data-wa-action="customer" data-code="' + esc(state.detailCode) + '" data-name="' + esc(name) + '"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5Z"></path><path d="M9 8.5c.2 1.6 1.4 3.4 3.2 4.4 1.4.8 2.5.9 3.2.5"></path></svg></span>Share WhatsApp</button>' +
    '</div>';
  document.querySelector("#detail-footer").classList.remove("hidden");
  document.querySelector("#detail-footer-close").addEventListener("click", closeDetail);
}

function agingCard(label, value, tone) {
  return '<div class="aging-card aging-' + tone + '"><span>' + label + '</span><strong>' + formatMoney(value) + '</strong></div>';
}

function invoiceRowHtml(t, name) {
  const code = t.kode_transaksi || t.kode || "";
  const date = t.tanggal || "—";
  const due = t.jatuh_tempo || t.jatuhTempo || "—";
  const ageDays = t.umur_hari == null ? null : Number(t.umur_hari);
  const age = ageDays == null || !Number.isFinite(ageDays) ? "—" : number.format(ageDays) + " hari";
  const ageTone = ageDays == null || !Number.isFinite(ageDays)
    ? "neutral"
    : ageDays >= 121
      ? "danger"
      : ageDays >= 61
        ? "warning"
        : ageDays >= 31
          ? "attention"
          : "current";
  const balance = t.piutang ?? t.saldo_hutang ?? t.saldo ?? 0;

  return '<tr>' +
    '<td><strong class="invoice-code">' + esc(code) + '</strong></td>' +
    '<td>' + esc(date) + '</td>' +
    '<td>' + esc(due) + '</td>' +
    '<td><span class="invoice-age invoice-age-' + ageTone + '">' + esc(age) + '</span></td>' +
    '<td><strong class="invoice-balance">' + formatMoney(balance) + '</strong></td>' +
    '<td><div class="invoice-actions">' +
      '<button class="mini-action" data-pdf-action="invoice" data-code="' + esc(code) + '" title="Buka PDF Invoice"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M6 3h8l4 4v14H6z"></path><path d="M14 3v5h5"></path><path d="M9 13h6M9 17h6"></path></svg></span>PDF</button>' +
      '<button class="mini-action whatsapp-mini" data-wa-action="invoice" data-code="' + esc(code) + '" data-name="' + esc(name) + '" title="Bagikan Invoice ke WhatsApp"><span class="action-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M20 11.5a8 8 0 0 1-11.8 7L4 20l1.5-4.1A8 8 0 1 1 20 11.5Z"></path><path d="M9 8.5c.2 1.6 1.4 3.4 3.2 4.4 1.4.8 2.5.9 3.2.5"></path></svg></span>WhatsApp</button>' +
    '</div></td>' +
  '</tr>';
}

async function handlePdfAction(type, code) {
  if (type === "invoice") {
    if (!code) return;
    await generatePdf(
      () => api.pdfInvoice(code),
      "Invoice PDF"
    );
    return;
  }

  if (!code) return;
  if (type === "summary") {
    await generatePdf(
      () => api.pdfRingkasanPiutang({ kode_pelanggan: code }),
      "Ringkasan Piutang PDF"
    );
    return;
  }

  if (type === "detail") {
    await generatePdf6D2(code);
  }
}

async function generatePdf6D2(code) {
  const storageKey = "sidretail:piutang:detail-pdf-job:" + String(code);
  let saved = null;
  let job = null;
  let jobId = "";

  try {
    try {
      saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
    } catch {
      saved = null;
    }

    if (saved && String(saved.kode_pelanggan) !== String(code)) {
      sessionStorage.removeItem(storageKey);
      saved = null;
    }

    setPdfLoading(
      true,
      "Menyiapkan Laporan Detail PDF...",
      "Membaca ringkasan piutang dan menyiapkan proses bertahap."
    );

    if (saved?.job_id) {
      try {
        job = await api.pdfPiutang6D2JobStatus(saved.job_id);
        jobId = job.job_id || saved.job_id;
      } catch (statusError) {
        if (!/tidak ditemukan|tidak valid/i.test(statusError.message || "")) {
          throw statusError;
        }
        job = null;
      }
    }

    if (!job) {
      const requestId = saved?.request_id || createPdfJobRequestId();
      sessionStorage.setItem(storageKey, JSON.stringify({
        kode_pelanggan: String(code),
        request_id: requestId,
        job_id: ""
      }));
      job = await api.pdfPiutang6D2JobStart(code, requestId);
      jobId = job.job_id || "";
      if (!jobId) throw new Error("Backend tidak mengembalikan ID pekerjaan PDF.");
      sessionStorage.setItem(storageKey, JSON.stringify({
        kode_pelanggan: String(code),
        request_id: requestId,
        job_id: jobId
      }));
    }

    let transientFailures = 0;
    while (job.status !== "completed") {
      if (job.status === "failed") {
        sessionStorage.removeItem(storageKey);
        throw new Error(job.error || "Proses laporan detail gagal.");
      }

      if (job.status === "busy") {
        setPdfLoading(
          true,
          "Laporan sedang diproses...",
          "Menunggu batch sebelumnya selesai."
        );
        await new Promise(resolve => setTimeout(resolve, job.retry_after_ms || 1500));
        job = await api.pdfPiutang6D2JobStatus(jobId);
        continue;
      }

      const processed = Number(job.processed || 0);
      const total = Number(job.total || 0);
      const nextEstimate = Math.min(processed + Number(job.batch_size || 8), total);

      setPdfLoading(
        true,
        "Mengambil detail nota...",
        total
          ? "Nota " + Math.min(processed + 1, total) + "–" + nextEstimate +
            " dari " + total + ". Hasil akhir tetap satu PDF utuh."
          : "Menyiapkan satu PDF utuh."
      );

      try {
        job = await api.pdfPiutang6D2JobProcess(jobId);
        jobId = job.job_id || jobId;
        sessionStorage.setItem(storageKey, JSON.stringify({
          kode_pelanggan: String(code),
          request_id: saved?.request_id || job.request_id || "",
          job_id: jobId
        }));
        transientFailures = 0;
      } catch (processError) {
        if (++transientFailures > 2) throw processError;
        setPdfLoading(
          true,
          "Menghubungkan kembali...",
          "Memeriksa progres tersimpan agar nota tidak perlu diproses ulang."
        );
        await new Promise(resolve => setTimeout(resolve, 1800));
        job = await api.pdfPiutang6D2JobStatus(jobId);
      }
    }

    if (!job.download_url) {
      throw new Error("PDF selesai dibuat, tetapi tautan Drive tidak tersedia.");
    }

    sessionStorage.removeItem(storageKey);
    setPdfLoading(
      false,
      "PDF selesai",
      "Satu PDF utuh telah disimpan di Drive privat."
    );
    showToast("Laporan Detail PDF selesai dibuat dan disimpan di Drive.");

    showPdfDriveResult(job.download_url, job.filename);
  } catch (error) {
    setPdfLoading(false, "PDF gagal", "Laporan Detail PDF gagal dibuat.");
    showToast("Gagal membuat PDF detail: " + (error.message || "Unknown error"), true);
  }
}

function showPdfDriveResult(url, filename) {
  let dialog = document.querySelector("#pdf-drive-result-dialog");
  if (!dialog) {
    dialog = document.createElement("dialog");
    dialog.id = "pdf-drive-result-dialog";
    dialog.setAttribute("aria-labelledby", "pdf-drive-result-title");
    document.body.appendChild(dialog);
  }

  if (!document.querySelector("#pdf-drive-result-style")) {
    const style = document.createElement("style");
    style.id = "pdf-drive-result-style";
    style.textContent =
      "#pdf-drive-result-dialog{width:min(440px,calc(100vw - 32px));padding:0;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 24px 70px rgba(15,23,42,.24);color:#172033;font-family:system-ui,sans-serif}" +
      "#pdf-drive-result-dialog::backdrop{background:rgba(15,23,42,.48);backdrop-filter:blur(2px)}" +
      "#pdf-drive-result-dialog .pdf-drive-result-card{padding:26px}" +
      "#pdf-drive-result-dialog h3{margin:0;font-size:18px}" +
      "#pdf-drive-result-dialog p{margin:9px 0 20px;color:#667085;font-size:14px;line-height:1.5;overflow-wrap:anywhere}" +
      "#pdf-drive-result-dialog .pdf-drive-result-actions{display:flex;flex-wrap:wrap;gap:10px;justify-content:flex-end}" +
      "#pdf-drive-result-dialog .pdf-drive-result-link{text-decoration:none}";
    document.head.appendChild(style);
  }

  dialog.innerHTML =
    '<div class="pdf-drive-result-card">' +
      '<h3 id="pdf-drive-result-title">Laporan detail siap</h3>' +
      '<p>' + esc(filename || "PDF laporan detail") +
        ' sudah disimpan di Drive privat. Pilih tombol untuk membukanya tanpa meninggalkan halaman Piutang.</p>' +
      '<div class="pdf-drive-result-actions">' +
        '<button type="button" class="btn btn-light" data-close-pdf-result>Tutup</button>' +
        '<a class="btn btn-primary pdf-drive-result-link" href="' + esc(url) +
          '" target="_blank" rel="noopener noreferrer">Buka PDF di Google Drive</a>' +
      '</div>' +
    '</div>';

  dialog.querySelector("[data-close-pdf-result]").addEventListener("click", () => dialog.close());
  if (!dialog.open) dialog.showModal();
}

function createPdfJobRequestId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return Date.now().toString(36) + "-" +
    Math.random().toString(36).slice(2) +
    Math.random().toString(36).slice(2);
}

async function generatePdf(loader, label) {
  setPdfLoading(true, "Membuat " + label + "...", "PDF sedang dibuat. Mohon tunggu.");
  try {
    const data = await loader();
    const payload = extractPdfPayload(data);

    if (!payload.base64) {
      throw new Error("Backend tidak mengembalikan pdf_base64.");
    }

    const blob = base64ToBlob(payload.base64, "application/pdf");

    if (!(blob instanceof Blob) || blob.size < 100) {
      throw new Error("PDF yang diterima kosong atau tidak valid.");
    }

    const url = URL.createObjectURL(blob);
    const opened = window.open(url, "_blank", "noopener,noreferrer");

    if (!opened) {
      downloadBlob(blob, payload.filename);
      showToast(label + " selesai dibuat. Popup diblokir, file diunduh.");
    } else {
      showToast(label + " selesai dibuat.");
      setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
    }

    setPdfLoading(false, "PDF selesai", label + " selesai dibuat.");
  } catch (error) {
    setPdfLoading(false, "PDF gagal", label + " gagal dibuat.");
    showToast("Gagal membuat PDF: " + (error.message || "Unknown error"), true);
  }
}

function extractPdfPayload(data) {
  const source = data?.data && typeof data.data === "object" ? data.data : data;
  const base64 = source?.pdf_base64 || "";
  const filename = source?.filename || "dokumen.pdf";
  const rawSize = source?.size_bytes ?? source?.size ?? source?.pdf_size ?? null;
  const expectedSize = Number(rawSize);
  console.info("[PDF] payload received", {
    filename,
    base64Length: base64.length,
    expectedSize: Number.isFinite(expectedSize) && expectedSize > 0 ? expectedSize : null
  });
  return {
    base64,
    filename,
    expectedSize: Number.isFinite(expectedSize) && expectedSize > 0 ? expectedSize : null
  };
}

function base64ToBytes(base64) {
  const clean = String(base64)
    .replace(/^data:.*?;base64,/, "")
    .replace(/\s+/g, "");

  if (!clean) {
    throw new Error("pdf_base64 kosong.");
  }

  let binary;
  try {
    binary = atob(clean);
  } catch (error) {
    throw new Error("pdf_base64 tidak dapat didekode: " + (error.message || "base64 invalid"));
  }

  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64ToBlob(base64, mime) {
  return new Blob([base64ToBytes(base64)], { type: mime });
}

function containsAscii(bytes, text) {
  const target = new TextEncoder().encode(text);
  if (!target.length || target.length > bytes.length) return false;

  outer:
  for (let i = 0; i <= bytes.length - target.length; i++) {
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) continue outer;
    }
    return true;
  }
  return false;
}

function validatePdfBytes(bytes) {
  const header = bytes.length >= 5 &&
    bytes[0] === 0x25 && bytes[1] === 0x50 &&
    bytes[2] === 0x44 && bytes[3] === 0x46 &&
    bytes[4] === 0x2D;

  const tailStart = Math.max(0, bytes.length - 4096);
  const tail = bytes.subarray(tailStart);

  return {
    header,
    startxref: containsAscii(tail, "startxref"),
    eof: containsAscii(tail, "%%EOF")
  };
}

function setPdfLoading(active, title = "Membuat PDF...", message = "PDF sedang dibuat. Mohon tunggu.") {
  let overlay = document.querySelector("#pdf-loading-overlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "pdf-loading-overlay";
    overlay.innerHTML =
      '<div class="pdf-loading-card" role="status" aria-live="polite">' +
        '<div id="pdf-loading-spinner" class="pdf-loading-spinner" aria-hidden="true"></div>' +
        '<div id="pdf-loading-title" class="pdf-loading-title"></div>' +
        '<div id="pdf-loading-message" class="pdf-loading-message"></div>' +
      '</div>';
    overlay.style.cssText = "position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.42);backdrop-filter:blur(2px);padding:20px;";
    document.body.appendChild(overlay);
    const style = document.createElement("style");
    style.id = "pdf-loading-style";
    style.textContent =
      "#pdf-loading-overlay .pdf-loading-card{min-width:280px;max-width:420px;padding:28px 30px;border-radius:16px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.2);text-align:center;font-family:system-ui,sans-serif}" +
      "#pdf-loading-overlay .pdf-loading-spinner{width:42px;height:42px;margin:0 auto 16px;border:4px solid #e5e7eb;border-top-color:#2563eb;border-radius:50%;animation:pdfLoadingSpin .8s linear infinite}" +
      "#pdf-loading-overlay .pdf-loading-title{font-size:17px;font-weight:700;color:#172033}" +
      "#pdf-loading-overlay .pdf-loading-message{margin-top:7px;font-size:13px;color:#667085}" +
      "@keyframes pdfLoadingSpin{to{transform:rotate(360deg)}}" +
      "#pdf-loading-overlay.pdf-done .pdf-loading-spinner{border:0;width:42px;height:42px;background:#16a34a;border-radius:50%;position:relative;animation:none}" +
      "#pdf-loading-overlay.pdf-done .pdf-loading-spinner:after{content:'✓';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:25px;font-weight:700}" +
      "#pdf-loading-overlay.pdf-error .pdf-loading-spinner{border:0;width:42px;height:42px;background:#dc2626;border-radius:50%;position:relative;animation:none}" +
      "#pdf-loading-overlay.pdf-error .pdf-loading-spinner:after{content:'!';position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:25px;font-weight:700}";
    document.head.appendChild(style);
  }
  const spinner = overlay.querySelector("#pdf-loading-spinner");
  overlay.querySelector("#pdf-loading-title").textContent = title;
  overlay.querySelector("#pdf-loading-message").textContent = message;
  overlay.classList.remove("pdf-done", "pdf-error");
  if (active) {
    overlay.style.display = "flex";
    spinner.style.display = "block";
    return;
  }
  overlay.classList.add(/gagal/i.test(title) ? "pdf-error" : "pdf-done");
  overlay.style.display = "flex";
  spinner.style.display = "block";
  setTimeout(() => { overlay.style.display = "none"; }, 1400);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function openWhatsAppPicker(type, code, name) {
  // WhatsApp Share hanya mengirim pesan teks.
  // Tidak membuat, mengunduh, atau melampirkan PDF.
  const message = buildWhatsAppMessage(type, code, name);
  openWhatsApp("", message);
}

function buildWhatsAppMessage(type, code, name) {
  const customerName = name || "Bapak/Ibu";
  const reportDate = formatWhatsAppReportDate();

  if (type === "customer") {
    const row = state.detailRow || {};
    const total = money(
      customerValue(
        state.detailData,
        row,
        ["total_piutang", "saldo_hutang", "total_outstanding"],
        row.total_piutang
      )
    );
    const selisih = money(state.tabungan) - total;

    return [
      "Halo Bapak/Ibu *" + customerName + "*",
      "",
      "Kami dari *TB NUSANTARA* ingin menginformasikan kondisi semua nota berdasarkan data kami.",
      "",
      "*PER TANGGAL: " + reportDate + "*",
      "*KODE PELANGGAN: " + code + "*",
      "",
      "- *SALDO TABUNGAN: " + formatWhatsAppMoney(state.tabungan) + "*",
      "- *TOTAL PIUTANG: " + formatWhatsAppMoney(total) + "*",
      "- *SELISIH: " + formatWhatsAppMoney(selisih) + "*",
      "",
      "Untuk pembayaran nota dan tabungan pelanggan, dapat dilakukan melalui transfer:",
      "",
      "*BRI*",
      "a.n. *Wasimun*",
      "No. Rekening: *003201105050505*",
      "",
      "Mohon dapat melakukan pengecekan. Apabila pembayaran sudah dilakukan, silakan informasikan kepada kami dengan menyertakan bukti pembayaran agar dapat segera kami proses.",
      "",
      "Terima kasih atas perhatian dan kerja samanya.",
      "",
      "*TB NUSANTARA*"
    ].join("\n");
  }

  if (type === "invoice") {
    const tx = (extractTransactions(state.detailData) || []).find((item) => {
      const invoiceCode = item?.kode_transaksi || item?.kode || "";
      return String(invoiceCode) === String(code);
    }) || {};

    const totalInvoice = money(
      tx.jumlah ??
      tx.total_invoice ??
      tx.total ??
      tx.total_nota ??
      tx.nilai_invoice ??
      0
    );

    const saldoHutang = money(
      tx.piutang ??
      tx.saldo_hutang ??
      tx.saldo ??
      0
    );

    const sudahDibayar = Math.max(0, totalInvoice - saldoHutang);
    const tanggal = tx.tanggal || "—";
    const jatuhTempo = tx.jatuh_tempo || tx.jatuhTempo || "—";

    return [
      "Halo Bapak/Ibu *" + customerName + "*",
      "",
      "Berikut informasi nota yang dimaksud dari *TB NUSANTARA*.",
      "",
      "*NO. NOTA: " + code + "*",
      "*PER TANGGAL: " + reportDate + "*",
      "Tanggal Nota: " + tanggal,
      "Jatuh Tempo: " + jatuhTempo,
      "",
      "*TOTAL INVOICE: " + formatMoney(totalInvoice) + "*",
      "*SUDAH DIBAYAR: " + formatMoney(sudahDibayar) + "*",
      "*SALDO HUTANG: " + formatMoney(saldoHutang) + "*",
      "",
      "Pembayaran dapat dilakukan melalui transfer:",
      "",
      "*BRI*",
      "a.n. *Wasimun*",
      "No. Rekening: *003201105050505*",
      "",
      "Mohon dapat melakukan pengecekan. Apabila pembayaran atas nota tersebut sudah dilakukan, silakan informasikan kepada kami dengan menyertakan bukti pembayaran agar dapat segera kami proses.",
      "",
      "Terima kasih atas perhatian dan kerja samanya.",
      "",
      "*TB NUSANTARA*"
    ].join("\n");
  }

  return [
    "Halo Bapak/Ibu *" + customerName + "*",
    "",
    "Kami dari *TB NUSANTARA* ingin menginformasikan invoice *" + code + "*.",
    "",
    "Mohon dapat melakukan pengecekan.",
    "",
    "Terima kasih atas perhatian dan kerja samanya.",
    "",
    "*TB NUSANTARA*"
  ].join("\n");
}

function formatWhatsAppReportDate(date = new Date()) {
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();
  return day + "/" + month + "/" + year;
}

function openWhatsApp(phone, message) {
  const url = new URL(phone ? "https://wa.me/" + phone : "https://wa.me/");
  url.searchParams.set("text", message);
  window.open(url.toString(), "_blank", "noopener,noreferrer");
}

function actionModalClick(e) {
  if (e.target.matches("[data-close-action]")) closeActionModal();
}

function closeActionModal() {
  const modal = document.querySelector("#action-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
}


function handleDetailEscape(event) {
  if (event.key === "Escape") closeDetail();
}
function closeDetail() {
  state.detailRequestId += 1;

  const modal = document.querySelector("#piutang-modal");
  modal.classList.add("hidden");
  modal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
}

function setState(type, message) {
  const el = document.querySelector("#piutang-state");
  el.className = "table-state " + type;
  el.textContent = message;
  el.classList.remove("hidden");
}

function showToast(message, isError = false) {
  let toast = document.querySelector("#app-toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast";
    document.body.appendChild(toast);
  }
  toast.className = "app-toast " + (isError ? "error" : "");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 3500);
}
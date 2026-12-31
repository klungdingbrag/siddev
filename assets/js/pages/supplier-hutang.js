import { refreshMarkup, setRefreshBusy } from "./refresh-control.js?v=refresh-c3";
import { api } from "../api/endpoints.js?v=list-b5";

const state = { mountId: 0, loaded: false, loading: false, rows: [], filtered: [], search: "", page: 1, pageSize: 25, selectedSupplier: null, detailRows: [], detailSummary: null, dataSavedAt: null };
const SUPPLIER_HUTANG_CACHE_KEY = "sidretail:supplier-hutang:v1";
const SUPPLIER_HUTANG_CACHE_TTL_MS = 2 * 60 * 1000;
const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const root = () => document.querySelector("#page-content");
const money = (value) => Number.isFinite(Number(value)) ? Number(value) : 0;
const formatMoney = (value) => rupiah.format(money(value));
function esc(value) { return String(value ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#039;"); }
function getPayload(result) {
  // apiRequest() sudah mengembalikan result.data dari envelope HTTP.
  // Supplier Hutang backend sendiri mengembalikan object { data, summary, ... }.
  return result && typeof result === "object" ? result : {};
}
function validAmount(value) {
  if (typeof value === "number") return Number.isFinite(value) && value >= 0;
  return typeof value === "string" && /^\+?(?:\d+\.?\d*|\.\d+)$/.test(value.trim()) &&
    Number.isFinite(Number(value));
}

// Kontrak getSupplierHutangV1: ringkasan berasal dari seluruh daftar, bukan halaman tabel.
function getRows(result) {
  const { data, summary, status, success } = getPayload(result);
  if (success === false || (status !== undefined && status !== "success") ||
      !Array.isArray(data) || !validAmount(summary?.jumlah_supplier) ||
      Number(summary.jumlah_supplier) !== data.length || !validAmount(summary.total_hutang)) return null;

  let total = 0;
  for (const row of data) {
    const code = row?.kode_supplier ?? row?.supplier;
    // GAS dapat mengirim kode kosong untuk pembelian tanpa pasangan supplier.
    if ((typeof code !== "string" && !Number.isFinite(code)) ||
        !validAmount(row.jumlah_nota_bersaldo) || !Number.isSafeInteger(Number(row.jumlah_nota_bersaldo)) ||
        !validAmount(row.total_hutang)) return null;
    total += Number(row.total_hutang);
  }
  const expected = Number(summary.total_hutang);
  const tolerance = Number.EPSILON * Math.max(total, expected) * data.length;
  return Number.isFinite(total) && Math.abs(total - expected) <= tolerance ? data : null;
}
function getSummary(result) {
  return getPayload(result).summary || {};
}
function codeOf(row) { return row?.kode_supplier || row?.supplier || ""; }
function nameOf(row) { return row?.nama_supplier || row?.nama || codeOf(row) || "Tanpa nama"; }
function formatDate(value) { const s = String(value || ""); return /^\d{2}\/\d{2}\/\d{4}$/.test(s) ? s : (s || "—"); }
function agingClass(bucket) {
  return ({
    "Normal": "aging-normal",
    "Perlu Perhatian": "aging-attention",
    "Tinggi": "aging-high",
    "Urgent": "aging-urgent"
  })[String(bucket || "").trim()] || "aging-unknown";
}
function agingLabel(item) {
  const age = Number(item?.umur_hari);
  const bucket = String(item?.aging_bucket || "").trim();
  const ageText = Number.isFinite(age) ? number.format(age) + " hari" : "—";
  return { ageText, bucket: bucket || "—", className: agingClass(bucket) };
}
function mounted(id) { return id === state.mountId && Boolean(document.querySelector("#supplier-hutang-page")); }

export function renderSupplierHutangPage() {
  const mountId = ++state.mountId;
  Object.assign(state, { loaded:false, loading:false, rows:[], filtered:[], search:"", page:1, pageSize:25, selectedSupplier:null, detailRows:[], detailSummary:null, dataSavedAt:null });
  root().innerHTML = `
    <section id="supplier-hutang-page">
      <section class="page-heading supplier-hutang-heading"><div><p class="eyebrow">Keuangan · Supplier</p><h2>Hutang Supplier</h2><p class="page-description">Daftar saldo hutang supplier berdasarkan sisa hutang pada transaksi pembelian yang masih outstanding.</p></div><button id="supplier-hutang-refresh" class="btn btn-primary" type="button" aria-live="polite" aria-busy="false">${refreshMarkup}</button></section>
      <section class="summary-grid supplier-hutang-summary">
        <article class="summary-card supplier-hutang-total-card"><span>Total Hutang Supplier</span><strong id="supplier-hutang-total">—</strong><small>seluruh supplier outstanding</small></article>
        <article class="summary-card"><span>Supplier Outstanding</span><strong id="supplier-hutang-suppliers">—</strong><small>supplier dengan saldo hutang</small></article>
        <article class="summary-card"><span>Nota Outstanding</span><strong id="supplier-hutang-invoices">—</strong><small>total nota bersaldo</small></article>
        <article class="summary-card"><span>Status Data</span><strong id="supplier-hutang-status" class="supplier-hutang-status" data-state="idle">Siap</strong><small id="supplier-hutang-status-detail" role="status" aria-live="polite">Belum memuat data</small></article>
      </section>
      <section class="card panel supplier-hutang-panel">
        <div class="toolbar supplier-hutang-toolbar"><div class="search-box"><span>⌕</span><input id="supplier-hutang-search" type="search" placeholder="Cari kode atau nama supplier..." autocomplete="off"></div><label class="page-size"><span>Baris</span><select id="supplier-hutang-page-size"><option value="25">25</option><option value="50">50</option><option value="100">100</option></select></label></div>
        <div id="supplier-hutang-state" class="table-state loading">Memuat data hutang supplier...</div>
        <div id="supplier-hutang-table-wrap" class="table-scroll hidden"><table class="data-table supplier-hutang-table"><thead><tr><th>Supplier</th><th>Nota</th><th>Total Hutang</th><th>Detail</th></tr></thead><tbody id="supplier-hutang-body"></tbody></table></div>
        <div id="supplier-hutang-cards" class="mobile-data-cards hidden"></div>
        <div id="supplier-hutang-pagination" class="pagination hidden"><button id="supplier-hutang-prev" class="btn btn-light" type="button">← Sebelumnya</button><span id="supplier-hutang-page-info">Halaman 1 / 1</span><button id="supplier-hutang-next" class="btn btn-light" type="button">Berikutnya →</button></div>
      </section>
      <div id="supplier-hutang-modal" class="modal hidden" aria-hidden="true"><div class="modal-backdrop"></div><section class="modal-panel supplier-hutang-modal-panel" role="dialog" aria-modal="true" aria-labelledby="supplier-hutang-detail-title"><div class="modal-header"><div><p class="eyebrow">Supplier Detail</p><h3 id="supplier-hutang-detail-title">Hutang Supplier</h3><span id="supplier-hutang-detail-code" class="modal-code"></span></div><button id="supplier-hutang-detail-close" class="modal-close" type="button" aria-label="Tutup">×</button></div><div id="supplier-hutang-detail-content" class="modal-body"></div></section></div>
    </section>`;
  bindEvents(mountId);
  loadSupplierHutang(mountId);
}

function bindEvents(mountId) {
  document.querySelector("#supplier-hutang-refresh")?.addEventListener("click", () => loadSupplierHutang(mountId, true));
  document.querySelector("#supplier-hutang-search")?.addEventListener("input", e => { state.search=e.target.value.trim().toLowerCase(); state.page=1; applyFilterAndRender(); });
  document.querySelector("#supplier-hutang-page-size")?.addEventListener("change", e => { state.pageSize=Number(e.target.value)||25; state.page=1; renderRows(); });
  document.querySelector("#supplier-hutang-prev")?.addEventListener("click", () => { if(state.page>1){state.page--;renderRows();} });
  document.querySelector("#supplier-hutang-next")?.addEventListener("click", () => { const pages=Math.max(1,Math.ceil(state.filtered.length/state.pageSize)); if(state.page<pages){state.page++;renderRows();} });
  document.querySelector("#supplier-hutang-body")?.addEventListener("click", handleSupplierAction);
  document.querySelector("#supplier-hutang-cards")?.addEventListener("click", handleSupplierAction);
  document.querySelector("#supplier-hutang-detail-close")?.addEventListener("click", closeDetail);
  document.querySelector("#supplier-hutang-modal")?.addEventListener("click", e => {
    if(e.target.classList.contains("modal-backdrop")) { closeDetail(); return; }
    const button = e.target.closest("[data-supplier-pdf]");
    if(button) handleSupplierPdf(button.dataset.supplierPdf, button.dataset.nota || "");
  });
}
async function loadSupplierHutang(mountId, force=false) {
  if(!mounted(mountId) || state.loading) return;

  const cached=readSupplierHutangCache();

  if(!force && cached && cached.ageMs < SUPPLIER_HUTANG_CACHE_TTL_MS) {
    applySupplierHutangData(cached.result, cached.savedAt);
    return;
  }

  if(!force && cached) applySupplierHutangData(cached.result, cached.savedAt);
  state.loading=true;
  setRefreshButton(true);
  try {
    if(!force && cached) {
      updateDataStatus("refreshing", "Cache · diperbarui " + formatCacheAge(cached.ageMs) + " · memperbarui dari server");
    } else if(force && state.loaded) {
      updateDataStatus("refreshing", "Memperbarui data terbaru · saldo terakhir tetap ditampilkan");
    } else {
      setState("loading","Mengambil saldo hutang supplier...");
    }
    const result=await api.supplierHutang();
    if(!mounted(mountId)) return;

    const rows=getRows(result);
    if(!Array.isArray(rows)) throw new Error("Struktur respons hutang supplier tidak dikenali.");

    const savedAt=Date.now();
    writeSupplierHutangCache(result, savedAt);

    state.dataSavedAt=savedAt;
    state.rows=rows;
    state.loaded=true;
    state.page=1;
    updateSummary(result, "current", "Diperbarui " + formatUpdatedAt(savedAt));
    applyFilterAndRender();
  } catch(error) {
    if(!mounted(mountId)) return;

    if(!state.loaded){
      state.rows=[];
      state.filtered=[];
      updateSummary(null, "error", "Data hutang supplier belum tersedia");
      renderRows();
      setState("error",error?.message||"Gagal mengambil data hutang supplier.");
    } else {
      console.warn("[SUPPLIER HUTANG CACHE] refresh failed:", error);
      const age=Date.now()-Number(state.dataSavedAt||0);
      updateDataStatus("cache", "Cache · diperbarui " + formatCacheAge(age) + " · refresh gagal");
    }
  } finally {
    if(mounted(mountId)){
      state.loading=false;
      setRefreshButton(false);
      updatePagination();
    }
  }
}

function applySupplierHutangData(result, savedAt) {
  const rows=getRows(result);
  if(!Array.isArray(rows)) return false;

  state.rows=rows;
  state.loaded=true;
  state.dataSavedAt=Number(savedAt)||Date.now();
  state.page=1;
  const age=Date.now()-state.dataSavedAt;
  updateSummary(result, "cache", number.format(rows.length)+" supplier · diperbarui "+formatCacheAge(age));
  applyFilterAndRender();
  setRefreshButton(false, age);
  return true;
}

function readSupplierHutangCache() {
  try {
    const raw=sessionStorage.getItem(SUPPLIER_HUTANG_CACHE_KEY);
    if(!raw) return null;

    const parsed=JSON.parse(raw);
    if(!parsed || !parsed.result || !Array.isArray(getRows(parsed.result))){
      sessionStorage.removeItem(SUPPLIER_HUTANG_CACHE_KEY);
      return null;
    }

    const savedAt=Number(parsed.savedAt);
    if(!Number.isFinite(savedAt) || savedAt<=0){
      sessionStorage.removeItem(SUPPLIER_HUTANG_CACHE_KEY);
      return null;
    }

    return {
      result:parsed.result,
      savedAt,
      ageMs:Math.max(0,Date.now()-savedAt)
    };
  } catch(error) {
    console.warn("[SUPPLIER HUTANG CACHE] read failed:", error);
    return null;
  }
}

function writeSupplierHutangCache(result, savedAt=Date.now()) {
  try {
    sessionStorage.setItem(
      SUPPLIER_HUTANG_CACHE_KEY,
      JSON.stringify({ version:1, savedAt, result })
    );
  } catch(error) {
    console.warn("[SUPPLIER HUTANG CACHE] write failed:", error);
  }
}

function formatCacheAge(ageMs) {
  const minutes=Math.floor(Math.max(0,Number(ageMs)||0)/60000);
  if(minutes<1) return "baru saja";
  return minutes+" mnt lalu";
}

function updateSummary(result, dataState="current", detail="") {
  const summary=getSummary(result);
  const total=money(summary.total_hutang);
  const suppliers=money(summary.jumlah_supplier);
  const invoices=state.rows.reduce((count,row)=>count+money(row.jumlah_nota_bersaldo),0);
  document.querySelector("#supplier-hutang-total").textContent=result ? formatMoney(total) : "—";
  document.querySelector("#supplier-hutang-suppliers").textContent=result ? number.format(suppliers) : "—";
  document.querySelector("#supplier-hutang-invoices").textContent=result ? number.format(invoices) : "—";
  updateDataStatus(dataState, detail || (result ? number.format(state.rows.length)+" supplier dimuat" : "Tidak ada data yang tersedia"));
}
function updateDataStatus(dataState, detail) {
  const status=document.querySelector("#supplier-hutang-status");
  const statusDetail=document.querySelector("#supplier-hutang-status-detail");
  const labels={current:"Terkini",cache:"Cache",refreshing:"Memuat",error:"Gagal",idle:"Siap"};
  if(status) {
    status.textContent=labels[dataState]||"Status";
    status.dataset.state=dataState;
  }
  if(statusDetail) statusDetail.textContent=detail||"";
}
function formatUpdatedAt(value) {
  const date=new Date(value);
  return Number.isNaN(date.getTime()) ? "baru saja" :
    new Intl.DateTimeFormat("id-ID",{dateStyle:"short",timeStyle:"short"}).format(date);
}
function applyFilterAndRender() { const q=state.search; state.filtered=!q?[...state.rows]:state.rows.filter(r=>[codeOf(r),nameOf(r)].join(" ").toLowerCase().includes(q)); const pages=Math.max(1,Math.ceil(state.filtered.length/state.pageSize)); state.page=Math.min(state.page,pages); renderRows(); }
function renderRows() { const body=document.querySelector("#supplier-hutang-body"), table=document.querySelector("#supplier-hutang-table-wrap"), cards=document.querySelector("#supplier-hutang-cards"), pagination=document.querySelector("#supplier-hutang-pagination"); if(!body)return; const rows=state.filtered.slice((state.page-1)*state.pageSize,state.page*state.pageSize); if(!rows.length){table.classList.add("hidden");cards.classList.add("hidden");pagination.classList.add("hidden"); if(state.loaded) setState("empty",state.search && state.rows.length ? "Tidak ada supplier yang cocok dengan pencarian." : "Tidak ada hutang supplier outstanding."); updatePagination(); return;} table.classList.remove("hidden");cards.classList.remove("hidden");pagination.classList.remove("hidden");body.innerHTML=rows.map(supplierRowHtml).join("");cards.innerHTML=rows.map(supplierCardHtml).join("");setState("","");updatePagination(); }
function supplierRowHtml(r) { return `<tr><td><div class="supplier-cell"><strong>${esc(nameOf(r))}</strong><span>${esc(codeOf(r))}</span></div></td><td>${number.format(money(r.jumlah_nota_bersaldo))}</td><td><strong>${formatMoney(r.total_hutang)}</strong></td><td><button class="icon-btn" type="button" data-supplier-code="${esc(codeOf(r))}">Detail</button></td></tr>`; }
function supplierCardHtml(r) { return `<article class="mobile-supplier-card"><div class="mobile-supplier-head"><div><strong>${esc(nameOf(r))}</strong><span>${esc(codeOf(r))}</span></div><button class="icon-btn" type="button" data-supplier-code="${esc(codeOf(r))}">Detail</button></div><div class="mobile-supplier-total"><span>Total hutang</span><strong>${formatMoney(r.total_hutang)}</strong></div><div class="mobile-supplier-meta"><span>Nota outstanding<b>${number.format(money(r.jumlah_nota_bersaldo))}</b></span></div></article>`; }
function updatePagination() { const p=document.querySelector("#supplier-hutang-pagination"),prev=document.querySelector("#supplier-hutang-prev"),next=document.querySelector("#supplier-hutang-next"),info=document.querySelector("#supplier-hutang-page-info"); if(!p)return; const pages=Math.max(1,Math.ceil(state.filtered.length/state.pageSize)); p.classList.toggle("hidden",!state.filtered.length);prev.disabled=state.page<=1||state.loading;next.disabled=state.page>=pages||state.loading;info.textContent="Halaman "+number.format(state.page)+" / "+number.format(pages)+" · "+number.format(state.filtered.length)+" supplier"+(state.search?" · hasil pencarian":""); }
function setState(type,message) { const el=document.querySelector("#supplier-hutang-state"); if(!el)return; el.className="table-state"+(type?" "+type:" hidden");el.textContent=message||""; }
function setRefreshButton(loading) {
  setRefreshBusy(document.querySelector("#supplier-hutang-refresh"), loading);
}
async function handleSupplierAction(e) { const b=e.target.closest("[data-supplier-code]"); if(!b)return; const code=b.dataset.supplierCode;if(code)await openDetail(code); }
async function openDetail(code) { const modal=document.querySelector("#supplier-hutang-modal"),content=document.querySelector("#supplier-hutang-detail-content"),title=document.querySelector("#supplier-hutang-detail-title"),codeEl=document.querySelector("#supplier-hutang-detail-code"); if(!modal)return; state.selectedSupplier=code; const row=state.rows.find(r=>codeOf(r)===code)||{}; title.textContent=nameOf(row);codeEl.textContent=code;content.innerHTML="<div class=\"detail-loading\">Mengambil detail hutang supplier...</div>";modal.classList.remove("hidden");modal.setAttribute("aria-hidden","false");document.body.classList.add("modal-open");
  try { const result=await api.supplierHutangDetail(code); if(state.selectedSupplier!==code)return; const p=getPayload(result); state.detailRows=Array.isArray(p.data)?p.data:[];state.detailSummary=p.summary||{};renderDetail(); } catch(error) { if(state.selectedSupplier===code)content.innerHTML="<div class=\"detail-error\"><strong>Gagal mengambil detail hutang supplier.</strong><span>"+esc(error?.message||"Unknown error")+"</span></div>"; }
}
function renderDetail() {
  const c=document.querySelector("#supplier-hutang-detail-content");
  if(!c)return;
  const total=money(state.detailSummary.total_nilai_nota),
    outstanding=money(state.detailSummary.total_hutang),
    count=money(state.detailSummary.jumlah_nota_bersaldo);

  c.innerHTML=`<div class="supplier-detail-summary">
    <div><span>Total nilai nota outstanding</span><strong>${formatMoney(total)}</strong></div>
    <div class="supplier-detail-summary-primary"><span>Sisa hutang</span><strong>${formatMoney(outstanding)}</strong></div>
    <div><span>Nota outstanding</span><strong>${number.format(count)}</strong></div>
  </div>
  <div class="detail-heading">Daftar Nota Outstanding</div>
  <div class="supplier-aging-note">Umur hutang dihitung dari tanggal nota sampai tanggal acuan backend. Tidak menggunakan jatuh tempo atau termin pembayaran.</div>
  <div class="detail-table-scroll supplier-detail-table-scroll">
    <table class="detail-table supplier-detail-table">
      <thead><tr><th>Nota</th><th>Tanggal</th><th>Umur Hutang</th><th>Total Nota</th><th>Sisa Hutang</th><th>Aging</th><th>Aksi</th></tr></thead>
      <tbody>${state.detailRows.length?state.detailRows.map(item=>{
        const aging=agingLabel(item);
        return `<tr>
          <td><strong>${esc(item.nota||"—")}</strong></td>
          <td>${esc(formatDate(item.tanggal))}</td>
          <td><span class="supplier-aging-days">${aging.ageText}</span></td>
          <td>${formatMoney(item.total_nota)}</td>
          <td><strong>${formatMoney(item.sisa_hutang)}</strong></td>
          <td><span class="supplier-aging-badge ${aging.className}">${esc(aging.bucket)}</span></td>
          <td><button type="button" class="btn btn-light" data-supplier-pdf="invoice" data-nota="${esc(item.nota||"")}" style="padding:5px 10px;font-size:12px">PDF</button></td>
        </tr>`;
      }).join(""):"<tr><td colspan=\"7\" class=\"empty-cell\">Tidak ada nota outstanding.</td></tr>"}</tbody>
    </table>
  </div>
  <section class="supplier-report-section" style="margin-top:22px;padding-top:16px;border-top:1px solid var(--border-color, #e5e7eb)">
    <div class="detail-heading">Laporan</div>
    <p class="supplier-aging-note">Ringkasan mencakup seluruh nota outstanding milik supplier ini, bukan hanya baris yang terlihat pada layar.</p>
    <div style="display:flex;justify-content:flex-start;gap:8px;margin-top:12px">
      <button type="button" class="btn btn-primary" data-supplier-pdf="summary">Buat Ringkasan PDF</button>
    </div>
  </section>`;
}
function closeDetail() { const modal=document.querySelector("#supplier-hutang-modal"); if(!modal)return;state.selectedSupplier=null;state.detailRows=[];state.detailSummary=null;modal.classList.add("hidden");modal.setAttribute("aria-hidden","true");document.body.classList.remove("modal-open"); }

async function handleSupplierPdf(type, nota) {
  const supplier = state.selectedSupplier;
  if (!supplier) return;
  const buttons = [...document.querySelectorAll("[data-supplier-pdf]")];
  const clickedButton = buttons.find(button =>
    button.dataset.supplierPdf === type &&
    (type !== "invoice" || button.dataset.nota === nota)
  );
  const originalLabel = clickedButton?.textContent || "";
  const statusId = "supplier-pdf-loading-status";
  if (!document.querySelector("#supplier-pdf-loading-styles")) {
    document.head.insertAdjacentHTML("beforeend", `<style id="supplier-pdf-loading-styles">
      .supplier-pdf-loading-status{display:flex;align-items:center;gap:14px;margin:0 0 16px;padding:14px 16px;border:1px solid #bfdbfe;border-radius:12px;background:#eff6ff;color:#1e3a8a}
      .supplier-pdf-loading-status strong,.supplier-pdf-loading-status span{display:block}
      .supplier-pdf-loading-status strong{font-size:14px;margin-bottom:4px}
      .supplier-pdf-loading-status span:not(.supplier-pdf-loading-spinner){font-size:12px;line-height:1.5}
      .supplier-pdf-loading-spinner,.supplier-pdf-button-spinner{display:inline-block;flex:0 0 auto;width:24px;height:24px;border:3px solid #bfdbfe;border-top-color:#2563eb;border-radius:50%;animation:supplier-pdf-spin .8s linear infinite}
      .supplier-pdf-button-spinner{width:12px;height:12px;border-width:2px;vertical-align:-2px;border-color:#cbd5e1;border-top-color:currentColor}
      [data-supplier-pdf].ui-busy{opacity:.8;cursor:wait}
      @keyframes supplier-pdf-spin{to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){.supplier-pdf-loading-spinner,.supplier-pdf-button-spinner{animation-duration:2s}}
    </style>`);
  }
  document.querySelector("#" + statusId)?.remove();

  buttons.forEach(button => {
    button.disabled = true;
    button.setAttribute("aria-disabled", "true");
  });
  if (clickedButton) {
    clickedButton.classList.add("ui-busy");
    clickedButton.innerHTML = '<span class="supplier-pdf-button-spinner" aria-hidden="true"></span>' +
      (type === "summary" ? " Membuat ringkasan..." : " Membuat PDF...");
  }

  const content = document.querySelector("#supplier-hutang-detail-content");
  if (content) {
    const message = type === "summary"
      ? "Sedang membuat Ringkasan PDF seluruh nota outstanding supplier ini. Mohon tunggu..."
      : "Sedang membuat PDF nota " + esc(nota) + ". Mohon tunggu...";
    content.insertAdjacentHTML("afterbegin",
      '<div id="' + statusId + '" class="supplier-pdf-loading-status" role="status" aria-live="polite">' +
      '<span class="supplier-pdf-loading-spinner" aria-hidden="true"></span><div><strong>' +
      (type === "summary" ? "Membuat Ringkasan PDF" : "Membuat PDF Nota") +
      '</strong><span>' + message + '</span></div></div>');
  }

  try {
    const data = type === "summary"
      ? await api.pdfSupplierHutangSummaryV1(supplier)
      : await api.pdfSupplierHutangInvoiceV1(supplier, nota);
    const payload = data?.data && typeof data.data === "object" ? data.data : data;
    const base64 = String(payload?.pdf_base64 || "").replace(/\s+/g, "");
    if (!base64) throw new Error("Backend tidak mengembalikan pdf_base64.");
    let binary;
    try { binary = atob(base64); } catch (_) { throw new Error("Data PDF tidak valid (base64 gagal didekode)."); }
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const text = new TextDecoder("latin1").decode(bytes.subarray(Math.max(0, bytes.length - 4096)));
    const headerOk = bytes.length >= 100 && bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70 && bytes[4] === 45;
    if (!headerOk || !text.includes("startxref") || !text.includes("%%EOF")) {
      throw new Error("Validasi PDF gagal: header/startxref/EOF tidak lengkap.");
    }
    if (payload.size_bytes && Number(payload.size_bytes) !== bytes.length) {
      throw new Error("Ukuran PDF tidak cocok dengan metadata backend.");
    }
    const blob = new Blob([bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const opened = window.open(url, "_blank", "noopener,noreferrer");
    if (!opened) {
      const link = document.createElement("a");
      link.href = url;
      link.download = payload.filename || (type === "summary" ? "Ringkasan-Hutang-Supplier.pdf" : "Nota-Hutang-Supplier.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 10 * 60 * 1000);
  } catch (error) {
    window.alert("Gagal membuat PDF supplier: " + (error?.message || "Kesalahan tidak diketahui"));
  } finally {
    document.querySelector("#" + statusId)?.remove();
    buttons.forEach(button => {
      button.disabled = false;
      button.removeAttribute("aria-disabled");
      button.classList.remove("ui-busy");
    });
    if (clickedButton) clickedButton.textContent = originalLabel;
  }
}
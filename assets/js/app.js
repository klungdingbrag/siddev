import { APP_CONFIG } from "./config.js?v=release-v1.2.0";
import { apiServerHealth } from "./api/client.js";
import { renderPiutangPage, leavePiutangDetail } from "./pages/piutang.js?v=refresh-c3";
import { renderDashboardPage } from "./pages/dashboard.js?v=refresh-c3";
import { renderPelangganPage } from "./pages/pelanggan.js?v=refresh-c3";
import { renderTabunganPelangganPage } from "./pages/tabungan-pelanggan.js?v=refresh-c3";
import { renderSupplierHutangPage } from "./pages/supplier-hutang.js?v=refresh-c3";
import { renderInvoicePage, invoiceHealth, showInvoiceConnection } from "./pages/invoice.js?v=invoice-sync-b7a";
import { renderNipponPriceListPage } from "./pages/nippon-price-list.js?v=refresh-c3";
import { renderCalculatorPage } from "./pages/calculator.js?v=20261202-calculator-localized-input-v1";
import { renderBonusTukangPage } from "./pages/bonus-tukang.js?v=refresh-c3";
import { renderPayrollPage, canLeavePayroll } from "./pages/payroll.js?v=refresh-c3";

import { monitorServices } from "./api/service-status.js?v=invoice-sync-b7a";
import { payrollHealth } from "./api/payroll-client.js?v=service-b7";

const sidebar = document.querySelector("#sidebar");
const content = document.querySelector("#page-content");

const appFooter = document.createElement("footer");
appFooter.className = "app-footer";
appFooter.innerHTML = `<span>${APP_CONFIG.appName}</span><span>·</span><span>${APP_CONFIG.companyName}</span><span>·</span><strong>${APP_CONFIG.version}</strong>`;
document.querySelector(".app-shell")?.appendChild(appFooter);

const mobileHeader = document.createElement("header");
mobileHeader.className = "mobile-app-header";
mobileHeader.innerHTML = `
  <div class="mobile-app-brand">
    <button
      type="button"
      id="mobile-menu-toggle"
      class="mobile-menu-toggle"
      aria-label="Buka menu"
      aria-controls="sidebar"
      aria-expanded="false"
    ><span></span><span></span><span></span></button>
    <div class="mobile-app-brand-copy">
      <h1>NUSANTARA</h1>
      <span>Business Management</span>
    </div>
  </div>
`;
document.querySelector(".app-shell")?.insertBefore(mobileHeader, content);

function setMobileNav(open) {
  document.body.classList.toggle("mobile-nav-open", open);
  const menuButton = document.querySelector("#mobile-menu-toggle");
  const sidebar = document.querySelector("#sidebar");
  if (menuButton) menuButton.setAttribute("aria-expanded", open ? "true" : "false");
  if (sidebar) {
    const isMobile = window.matchMedia("(max-width: 1100px)").matches;
    const navHidden = isMobile && !open;
    sidebar.setAttribute("aria-hidden", navHidden ? "true" : "false");
    sidebar.inert = navHidden;
  }
  const backdrop = document.querySelector("#mobile-nav-backdrop");
  if (backdrop) {
    backdrop.classList.toggle("is-visible", open);
    backdrop.setAttribute("aria-hidden", open ? "false" : "true");
    backdrop.tabIndex = open ? 0 : -1;
  }
}

function closeMobileNav(restoreFocus = false) {
  const wasOpen = document.body.classList.contains("mobile-nav-open");
  setMobileNav(false);
  if (restoreFocus && wasOpen) document.querySelector("#mobile-menu-toggle")?.focus();
}

sidebar.innerHTML = `
  <div class="brand">
    <div class="brand-identity">
      <div class="brand-mark">SN</div>
      <div>
        <strong>SID Retail Pro</strong>
        <span>TB Nusantara</span>
      </div>
    </div>
  </div>

  <nav class="nav">
    <a class="nav-item" href="#dashboard">Dashboard</a>
    <a class="nav-item" href="#pelanggan">Pelanggan</a>
    <a class="nav-item" href="#tabungan-pelanggan">Tabungan Pelanggan</a>
    <a class="nav-item" href="#piutang">Piutang</a>
    <a class="nav-item" href="#hutang-supplier">Hutang Supplier</a>
    <a class="nav-item" href="#invoice">Invoice</a>
    <a class="nav-item" href="#price-list-nippon">Price List Nippon Paint</a>
    <a class="nav-item" href="#bonus-tukang">Bonus Tukang</a>
    <a class="nav-item" href="#payroll">Absensi & Penggajian</a>
    <a class="nav-item" href="#barang">Data Barang</a>
    <a class="nav-item" href="#kalkulator">Kalkulator</a>
  </nav>

  <div class="sidebar-footer">
    <span class="status-dot" id="api-status-dot"></span>
    <span id="api-status" role="status">Memeriksa…</span>
    <button type="button" id="api-reconnect" class="api-reconnect hidden" aria-label="Reconnect API">↻ Reconnect</button>
  </div>
`;

function setActiveNav(hash) {
  document.querySelectorAll(".nav-item").forEach((item) => {
    const isActive = item.getAttribute("href") === hash;
    item.classList.toggle("active", isActive);
    if (isActive) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
}

function renderComingSoonPage(title, description) {
  content.innerHTML = `
    <section class="welcome-card">
      <div>
        <p class="eyebrow">SID Retail Pro</p>
        <h2>${title}</h2>
        <p>${description}</p>
      </div>
    </section>
  `;
}

function route({ focusContent = false } = {}) {
  const hash = window.location.hash || "#dashboard";
  const routes = {
    "#dashboard": {
      title: "Dashboard",
      render: () => renderDashboardPage()
    },
    "#piutang": {
      title: "Piutang Pelanggan",
      render: () => renderPiutangPage()
    },
    "#pelanggan": {
      title: "Pelanggan",
      render: () => renderPelangganPage()
    },
    "#tabungan-pelanggan": {
      title: "Tabungan Pelanggan",
      render: () => renderTabunganPelangganPage()
    },
    "#hutang-supplier": {
      title: "Hutang Supplier",
      render: () => renderSupplierHutangPage()
    },
    "#invoice": {
      title: "Invoice",
      render: () => renderInvoicePage()
    },
    "#price-list-nippon": {
      title: "Price List Nippon Paint",
      render: () => renderNipponPriceListPage()
    },
    "#bonus-tukang": {
      title: "Bonus Tukang",
      render: () => renderBonusTukangPage()
    },
    "#payroll": {
      title: "Absensi & Penggajian",
      render: () => renderPayrollPage()
    },
    "#barang": {
      title: "Data Barang",
      render: () => renderComingSoonPage(
        "Data Barang",
        "Modul Data Barang belum diaktifkan. Halaman ini tidak menjalankan request Dashboard."
      )
    },
    "#kalkulator": {
      title: "Kalkulator Pajak Invoice",
      render: () => renderCalculatorPage()
    }
  };

  const routeConfig = routes[hash] || routes["#dashboard"];

  routeConfig.render();
  selectService(hash);
  setActiveNav(routes[hash] ? hash : "#dashboard");
  document.title = `${routeConfig.title} — ${APP_CONFIG.appName}`;
  if (focusContent) content.focus({ preventScroll: true });
}

function initMobileNavigation() {
  const menuButton = document.querySelector("#mobile-menu-toggle");
  if (menuButton) {
    menuButton.addEventListener("click", () => {
      const isOpen = document.body.classList.contains("mobile-nav-open");
      setMobileNav(!isOpen);
    });
  }


  let backdrop = document.querySelector("#mobile-nav-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("button");
    backdrop.type = "button";
    backdrop.id = "mobile-nav-backdrop";
    backdrop.className = "mobile-nav-backdrop";
    backdrop.setAttribute("aria-label", "Tutup menu");
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.tabIndex = -1;
    document.body.appendChild(backdrop);
  }

  backdrop.addEventListener("click", () => closeMobileNav(true));

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeMobileNav(true);
  });

  setMobileNav(false);
  window.matchMedia("(max-width: 1100px)").addEventListener("change", () => {
    closeMobileNav();
  });
}

window.addEventListener("hashchange", event => {
  if (new URL(event.oldURL).hash === "#payroll" && !canLeavePayroll()) {
    history.replaceState(history.state, "", event.oldURL);
    return;
  }
  if (new URL(event.oldURL).hash === "#piutang") leavePiutangDetail();
  closeMobileNav();
  route({ focusContent: true });
});

const selectService = monitorServices(
  { SID: apiServerHealth, Invoice: invoiceHealth, Payroll: payrollHealth },
  setApiStatus, document.querySelector("#api-reconnect")
);
initMobileNavigation();
route();

function setApiStatus(label, state = "checking", field) {
  if (field === "storageReady" && window.location.hash === "#invoice") {
    showInvoiceConnection(document.querySelector("#inv-storage-status"), state === "online");
  }
  const status = document.querySelector("#api-status");
  const dot = document.querySelector("#api-status-dot");
  const reconnect = document.querySelector("#api-reconnect");

  if (status) status.textContent = label;
  if (dot) {
    dot.className = "status-dot status-" + state;
  }
  if (reconnect) {
    reconnect.classList.toggle("hidden", state !== "error");
    reconnect.disabled = state === "checking";
    reconnect.textContent = state === "checking" ? "↻ Memeriksa…" : "↻ Reconnect";
  }
}

window.addEventListener("sid-api-success", (event) => {
  console.info("[API] success:", event.detail);
});

window.addEventListener("sid-api-failure", (event) => {
  console.warn("[API] request failed:", event.detail);
});

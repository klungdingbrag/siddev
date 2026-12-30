import { APP_CONFIG } from "../config.js";

function buildUrl(action, params = {}) {
  if (!APP_CONFIG.apiBaseUrl) {
    throw new Error("API_BASE_URL belum dikonfigurasi di assets/js/config.js");
  }

  if (!action) {
    throw new Error("Action API wajib diisi.");
  }

  const url = new URL(APP_CONFIG.apiBaseUrl);
  url.searchParams.set("action", action);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  return url.toString();
}

async function fetchJson(url, timeoutMs, requestOptions = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const request = globalThis.ownerFetchD4B || fetch;
    const response = await request(url, {
      method: "GET",
      mode: "cors",
      redirect: "follow",
      cache: "no-store",
      signal: controller.signal,
      ...requestOptions
    });

    // Keep the request deadline active while the response body is being read.
    const text = await response.text();

    let result = null;
    try {
      result = text ? JSON.parse(text) : null;
    } catch {
      result = null;
    }

    return { response, text, result };
  } finally {
    clearTimeout(timeout);
  }
}

const API_TIMEOUTS = Object.freeze({
  health: 12000,
  serverHealth: 12000,
  piutang: 45000,
  piutangPage: 35000,
  customerPiutangDetail: 30000,
  tabungan: 30000,
  dashboardSalesDaily: 30000,
  dashboardProfitMonthly: 30000,
  dashboardSummary: 30000,
  pdfRingkasanPiutang: 60000,
  pdfKonfirmasiPiutang: 120000,
  pdfSemuaDetailPiutang6D1: 60000,
  pdfSemuaDetailPiutang6D2: 180000,
  pdfPiutang6D2JobStart: 45000,
  pdfPiutang6D2JobProcess: 90000,
  pdfPiutang6D2JobStatus: 20000,
  pdfCustomerStatementV1: 60000,
  pdfSupplierHutangSummaryV1: 60000,
  pdfSupplierHutangInvoiceV1: 60000,
  pdfInvoice: 60000
});

const DEFAULT_API_TIMEOUT = 30000;

function getApiTimeout(action) {
  return API_TIMEOUTS[action] || DEFAULT_API_TIMEOUT;
}

async function requestApi(action, { params = {}, method = "GET", body = null } = {}) {
  const url = buildUrl(action, method === "GET" ? params : {});
  const requestOptions = method === "POST"
    ? {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action, ...(body || {}) })
      }
    : {};
  let lastError = null;

  // GAS Content Service redirects its response to script.googleusercontent.com.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const { response, text, result } = await fetchJson(
        url,
        getApiTimeout(action),
        requestOptions
      );

      if (!response.ok) {
        const finalUrl = response.url || url;
        const retryable = action !== "piutangPage" && [404, 502, 503, 504].includes(response.status);

        lastError = new Error(
          `HTTP ${response.status} saat memanggil API ${action}. URL akhir: ${finalUrl}` +
          (text ? ` | Respons: ${text.slice(0, 240)}` : "")
        );

        if (retryable && attempt === 0) {
          await new Promise(resolve => setTimeout(resolve, 250));
          continue;
        }

        throw lastError;
      }

      if (!result || typeof result !== "object") {
        throw new Error(
          `RESPONSE_JSON_ERROR: respons API bukan JSON valid untuk action "${action}".` +
          (text ? ` | Respons: ${text.slice(0, 240)}` : "")
        );
      }

      if (!result.success) {
        const backendError =
          typeof result.error === "string"
            ? result.error
            : result.error?.message || result.message;

        throw new Error(
          backendError ||
          `API request "${action}" gagal.`
        );
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("sid-api-success", {
          detail: { action }
        }));
      }

      return result.data;
    } catch (error) {
      lastError = error;

      const message = error?.name === "AbortError"
        ? `timeout setelah ${getApiTimeout(action) / 1000} detik`
        : (error?.message || "Unknown error");

      if (
        attempt === 0 &&
        action !== "piutangPage" &&
        error?.name !== "AbortError" &&
        /Failed to fetch|NetworkError|Load failed|fetch failed/i.test(message)
      ) {
        await new Promise(resolve => setTimeout(resolve, 250));
        continue;
      }

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("sid-api-failure", {
          detail: { action, message }
        }));
      }

      throw new Error(
        `API "${action}" gagal: ${message}`
      );
    }
  }

  throw lastError || new Error(`API "${action}" gagal.`);
}

// Share only parameterless list reads while in flight. Never retain settled data.
const pendingLists = new Map();
export async function apiRequest(action, params = {}) {
  if ((action === "pelanggan" || action === "supplierHutang") && Object.keys(params).length === 0) {
    if (!pendingLists.has(action)) {
      const pending = requestApi(action, { params, method: "GET" })
        .finally(() => pendingLists.delete(action));
      pendingLists.set(action, pending);
    }
    return pendingLists.get(action);
  }
  return requestApi(action, { params, method: "GET" });
}

export async function apiRequestPost(action, body = {}) {
  return requestApi(action, { body, method: "POST" });
}

export async function apiHealth() {
  return apiRequest("health");
}

export async function apiServerHealth() {
  return apiRequest("serverHealth");
}

// PDF actions for Piutang. Dependencies are injected to keep page behavior explicit.
export function createPiutangPdfActions({ api, escapeHtml, showToast }) {
  const esc = escapeHtml;

  async function handlePdfAction(type, code, form) {
    if (type === "invoice") {
      if (!code) return;
      await generatePdf(
        () => api.pdfInvoice(code),
        "Invoice PDF"
      );
      return;
    }
  
    if (!code) return;
    if (type === "confirmation") {
      await generatePdf(async () => {
        const pdf = await api.pdfKonfirmasiPiutang({ kode_pelanggan: code, ...form });
        if (pdf?.confirmation_version !== 2) throw new Error("Perbarui deployment GAS SID untuk konfirmasi dengan tabungan.");
        return pdf;
      }, "Konfirmasi Piutang PDF");
      return;
    }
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

  return { handlePdfAction };
}

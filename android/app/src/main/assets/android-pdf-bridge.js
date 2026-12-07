(() => {
  if (window.__sidRetailPdfBridgeInstalled || !window.SidRetailAndroid) return;

  const nativePdf = window.SidRetailAndroid;
  const token = window.__sidRetailPdfToken;
  if (!token) return;
  window.__sidRetailPdfBridgeInstalled = true;
  const pendingUrls = new Set();
  const deferredRevokes = new Set();
  const fallbackName = "Laporan-SID-Retail.pdf";
  const originalRevoke = URL.revokeObjectURL.bind(URL);

  async function handoffPdf(blobUrl, filename) {
    if (pendingUrls.has(blobUrl)) return;
    pendingUrls.add(blobUrl);

    try {
      const response = await fetch(blobUrl);
      if (!response.ok) throw new Error("PDF tidak dapat dibaca dari WebView.");

      const bytes = new Uint8Array(await response.arrayBuffer());
      const isPdf = bytes.length >= 100 &&
        bytes[0] === 0x25 && bytes[1] === 0x50 &&
        bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
      if (!isPdf) throw new Error("Berkas Blob bukan PDF yang valid.");

      const cleanName = String(filename || fallbackName)
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_")
        .trim() || fallbackName;

      if (!nativePdf.beginPdfDownload(cleanName, bytes.length, token)) {
        throw new Error("Android menolak ukuran atau nama berkas PDF.");
      }

      const chunkSize = 24 * 1024;
      for (let offset = 0; offset < bytes.length; offset += chunkSize) {
        const end = Math.min(offset + chunkSize, bytes.length);
        let binary = "";
        for (let index = offset; index < end; index += 1) {
          binary += String.fromCharCode(bytes[index]);
        }
        if (!nativePdf.appendPdfChunk(btoa(binary), token)) {
          throw new Error("Pengiriman potongan PDF ke Android gagal.");
        }
      }

      if (!nativePdf.finishPdfDownload(token)) {
        throw new Error("Android gagal menyimpan PDF.");
      }
    } catch (error) {
      nativePdf.cancelPdfDownload(error?.message || "PDF gagal dibuka di Android.", token);
    } finally {
      pendingUrls.delete(blobUrl);
      if (deferredRevokes.has(blobUrl)) {
        deferredRevokes.delete(blobUrl);
        originalRevoke(blobUrl);
      }
    }
  }

  // Jaga Blob tetap hidup saat halaman langsung memanggil revokeObjectURL setelah klik.
  URL.revokeObjectURL = function (blobUrl) {
    if (pendingUrls.has(blobUrl)) {
      deferredRevokes.add(blobUrl);
      return;
    }
    originalRevoke(blobUrl);
  };

  // Situs memakai anchor download sebagai fallback saat popup PDF tidak tersedia.
  // Tangkap anchor Blob PDF sebelum WebView mengirimnya ke DownloadListener.
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const anchor = target.closest("a[download]");
    if (!anchor || !String(anchor.href || "").startsWith("blob:")) return;

    event.preventDefault();
    event.stopImmediatePropagation();
    handoffPdf(anchor.href, anchor.download);
  }, true);

  // Paksa jalur fallback anchor pada fungsi web yang membuka Blob dengan window.open.
  const originalOpen = window.open;
  window.open = function (url, ...args) {
    if (typeof url === "string" && url.startsWith("blob:")) return null;
    return originalOpen.apply(window, [url, ...args]);
  };
})();

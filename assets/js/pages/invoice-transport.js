// One deadline includes the response body. Aborting a POST cannot undo a server write.
export async function invoiceTransport(url, options, service) {
  const writing = options.method === "POST";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), writing ? 60000 : 30000);
  const expectedId = writing && ({
    saveInvoice: "invoiceId", saveNipponPrice: "priceId", saveBonusPeriod: "periodId",
    saveBonusWorker: "workerId", saveBonusProject: "projectId", saveBonusNote: "noteId",
    saveBonusPaymentChecked: "paymentId", payBonusWorker: "workerId"
  })[JSON.parse(options.body).action];
  let result;
  try {
    const request = globalThis.ownerFetchD4B || fetch;
    const response = await request(url, { ...options, signal: controller.signal });
    const body = await response.text();
    if (!response.ok) throw new Error("HTTP " + response.status);
    try { result = JSON.parse(body); }
    catch { throw new Error("Respons GAS " + service + " bukan JSON valid."); }
    // Health returns a plain object. Other actions use the success/data envelope.
    const health = !writing && result?.status === "ok" && result.storageReady !== undefined;
    const confirmed = !writing || (result?.data && (!expectedId || result.data[expectedId]));
    const success = result?.success === true && result.data !== undefined && confirmed;
    if (!health && !success && result?.success !== false) {
      throw new Error("Respons GAS " + service + " tidak lengkap.");
    }
  } catch (error) {
    const reason = controller.signal.aborted
      ? "Batas waktu GAS " + service + " terlampaui."
      : error.message || "Koneksi GAS terputus.";
    if (!writing) throw new Error(reason + " Silakan coba lagi.");
    const uncertain = new Error("Hasil penyimpanan belum dapat dipastikan. " + reason +
      " Periksa data terbaru sebelum menyimpan ulang.");
    uncertain.saveUncertain = true;
    throw uncertain;
  } finally {
    clearTimeout(timer);
  }
  if (result.success === false) throw new Error(result.message || "Permintaan " + service + " gagal.");
  return result.data !== undefined ? result.data : result;
}

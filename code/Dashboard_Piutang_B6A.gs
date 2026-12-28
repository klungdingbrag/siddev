// B6A: Dashboard summary. Only diagnoseDashboardPiutangB6A runs the full comparison.
function dashboardBalanceB6A_() {
  const sql = "SELECT COALESCE(SUM(piutang),0) AS total_piutang," +
    "COUNT(*) AS total_processed_transactions FROM penjualan " +
    "WHERE piutang > 0 AND pelanggan IS NOT NULL AND TRIM(pelanggan) <> ''";
  const response = sidRetailQuery(sql);
  if (!response || response.status !== 'success' || !Array.isArray(response.data) ||
      response.data.length !== 1 || !response.data[0]) {
    throw new Error('B6A: respons ringkasan tidak lengkap.');
  }
  const row = response.data[0];
  const amount = String(row.total_piutang).trim();
  const count = String(row.total_processed_transactions).trim();
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(amount) || !/^\d+$/.test(count) ||
      !Number.isSafeInteger(Math.round(Number(amount) * 100)) ||
      !Number.isSafeInteger(Number(count)) || ((Number(count) === 0) !== (Number(amount) === 0))) {
    throw new Error('B6A: saldo atau jumlah nota tidak valid.');
  }
  return {total_piutang: Number(amount), total_processed_transactions: Number(count)};
}

function diagnoseDashboardPiutangB6A() {
  function measure(read) {
    const start = Date.now();
    const result = read();
    const ms = Date.now() - start;
    return {
      result: result,
      metrics: {
        elapsed_ms: ms,
        json_bytes: Utilities.newBlob(JSON.stringify(result)).getBytes().length
      }
    };
  }
  let stage = 'summary';
  try {
    const summary = measure(dashboardBalanceB6A_);
    stage = 'full';
    const full = measure(getPiutangPelangganLaporan);
    const report = full.result;
    if (report.status !== 'success' || !Array.isArray(report.data) ||
        !Number.isFinite(report.total_piutang) || !Number.isSafeInteger(report.total_processed_transactions)) {
      throw new Error('Laporan tidak lengkap.');
    }
    const cents = value => Math.round(value * 100);
    const customerSum = report.data.reduce((sum, row) => sum + row.total_piutang, 0);
    const balanceMatches = cents(summary.result.total_piutang) === cents(report.total_piutang);
    const customersMatch = cents(customerSum) === cents(report.total_piutang);
    const countMatches = summary.result.total_processed_transactions === report.total_processed_transactions;
    const comparison = {
      status: balanceMatches && customersMatch && countMatches ? 'MATCH' : 'MISMATCH',
      balance_matches: balanceMatches,
      customer_sum_matches: customersMatch,
      count_matches: countMatches,
      summary: summary.metrics,
      full: full.metrics,
      saved_ms: full.metrics.elapsed_ms - summary.metrics.elapsed_ms
    };
    Logger.log('B6A RESULT ' + JSON.stringify(comparison));
    return comparison;
  } catch (error) {
    // Do not expose SID URLs, credentials or transaction rows in the diagnostic result.
    throw new Error('B6A ERROR stage=' + stage + '. Perbandingan belum selesai. Periksa status API pada log.');
  }
}

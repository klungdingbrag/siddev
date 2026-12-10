/**
 * Mengukur pertumbuhan latency/payload untuk query detail pelanggan 2610041.
 * Bentuk SELECT dan WHERE sama dengan produksi; hanya LIMIT yang bertambah.
 * Read-only, tanpa retry, berhenti saat request gagal atau mencapai 15 detik.
 * Tidak mencatat isi baris pelanggan ke log.
 */
function diagnoseCustomerPiutangLimit2610041V3() {
  var kode = '2610041';
  var limits = [10, 25, 50, 100];
  var results = [];
  var startedAt = Date.now();
  Logger.log('====================================================');
  Logger.log('CUSTOMER PIUTANG RESULT SIZE DIAGNOSTIC V3');
  Logger.log('MODE: READ-ONLY | NO RETRY | TARGET: ' + kode);
  Logger.log('LIMITS: ' + limits.join(', '));
  Logger.log('STOP RULE: STOP ON ERROR OR ELAPSED >= 15000 MS');
  Logger.log('====================================================');

  for (var i = 0; i < limits.length; i++) {
    var limit = limits[i];
    var query =
      'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang ' +
      "FROM penjualan WHERE pelanggan = '" + kode + "' " +
      'AND piutang > 0 LIMIT ' + limit;
    var queryStartedAt = Date.now();
    Logger.log('LIMIT PROBE START | LIMIT=' + limit);

    try {
      var response = sidRetailQuery(query);
      var rows = Array.isArray(response && response.data) ? response.data : [];
      var elapsedMs = Date.now() - queryStartedAt;
      var responseChars = JSON.stringify(response).length;
      results.push({
        limit: limit,
        status: 'success',
        rows: rows.length,
        elapsed_ms: elapsedMs,
        response_chars: responseChars
      });
      Logger.log(
        'LIMIT PROBE SUCCESS | LIMIT=' + limit +
        ' | ROWS=' + rows.length +
        ' | MS=' + elapsedMs +
        ' | RESPONSE_CHARS=' + responseChars
      );
      if (elapsedMs >= 15000) {
        Logger.log('STOP | Query mencapai 15000 ms; limit berikutnya dilewati.');
        break;
      }
    } catch (error) {
      var failedMs = Date.now() - queryStartedAt;
      var message = error && error.message ? error.message : String(error);
      results.push({
        limit: limit,
        status: 'error',
        elapsed_ms: failedMs,
        error: message
      });
      Logger.log('LIMIT PROBE FAILED | LIMIT=' + limit + ' | MS=' + failedMs + ' | ERROR=' + message);
      Logger.log('STOP | Limit berikutnya dilewati setelah error.');
      break;
    }
  }

  var totalMs = Date.now() - startedAt;
  Logger.log('RESULT SIZE RESULTS: ' + JSON.stringify(results));
  Logger.log('TOTAL DIAGNOSTIC MS: ' + totalMs);
  Logger.log('CUSTOMER PIUTANG RESULT SIZE DIAGNOSTIC COMPLETE');
  return {
    diagnostic: 'customer_piutang_result_size_2610041_v3',
    read_only_sid_data: true,
    kode_pelanggan: kode,
    results: results,
    total_elapsed_ms: totalMs
  };
}

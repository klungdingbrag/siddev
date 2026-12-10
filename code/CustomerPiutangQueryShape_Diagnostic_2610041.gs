/**
 * Probe read-only untuk mengisolasi bagian query penjualan pelanggan 2610041.
 *
 * Menguji bentuk query bertahap tanpa retry. Setiap hasil hanya mencatat
 * durasi, jumlah baris, dan panjang respons; tidak mencetak nilai pelanggan.
 * Probe berhenti setelah error atau query yang memerlukan >= 15 detik.
 *
 * Jalankan manual dari editor Apps Script. Tidak didaftarkan ke doGet/doPost.
 */
function diagnoseCustomerPiutangQueryShape2610041() {
  var kode = '2610041';
  var productionColumns =
    'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang ' +
    'FROM penjualan WHERE pelanggan = \'2610041\' AND piutang > 0 ';

  var probes = [
    {
      name: 'CUSTOMER KEY ONLY LIMIT 1',
      query: "SELECT kode FROM penjualan WHERE pelanggan = '" + kode + "' LIMIT 1"
    },
    {
      name: 'OUTSTANDING PREDICATE LIMIT 1',
      query: "SELECT kode,piutang FROM penjualan WHERE pelanggan = '" + kode + "' AND piutang > 0 LIMIT 1"
    },
    {
      name: 'PRODUCTION COLUMNS LIMIT 1',
      query: productionColumns + 'LIMIT 1'
    },
    {
      name: 'PRODUCTION COLUMNS LIMIT 25',
      query: productionColumns + 'LIMIT 25'
    },
    {
      name: 'PRODUCTION COLUMNS LIMIT 100',
      query: productionColumns + 'LIMIT 100'
    }
  ];

  var results = [];
  var totalStartedAt = Date.now();
  Logger.log('====================================================');
  Logger.log('CUSTOMER PIUTANG QUERY SHAPE DIAGNOSTIC V1');
  Logger.log('MODE: READ-ONLY | NO RETRY | TARGET: ' + kode);
  Logger.log('STOP RULE: STOP ON ERROR OR ELAPSED >= 15000 MS');
  Logger.log('====================================================');

  for (var i = 0; i < probes.length; i++) {
    var probe = probes[i];
    var startedAt = Date.now();
    Logger.log('PROBE START | ' + probe.name);
    try {
      var response = sidRetailQuery(probe.query);
      var rows = Array.isArray(response && response.data) ? response.data : [];
      var elapsedMs = Date.now() - startedAt;
      var responseChars = JSON.stringify(response).length;
      var result = {
        probe: probe.name,
        status: 'success',
        rows: rows.length,
        elapsed_ms: elapsedMs,
        response_chars: responseChars
      };
      results.push(result);
      Logger.log(
        'PROBE SUCCESS | ' + probe.name +
        ' | ROWS=' + rows.length +
        ' | MS=' + elapsedMs +
        ' | RESPONSE_CHARS=' + responseChars
      );
      if (elapsedMs >= 15000) {
        Logger.log('STOP | Query sudah >= 15000 ms; probe berikutnya dilewati.');
        break;
      }
    } catch (error) {
      var failedMs = Date.now() - startedAt;
      var message = error && error.message ? error.message : String(error);
      results.push({
        probe: probe.name,
        status: 'error',
        elapsed_ms: failedMs,
        error: message
      });
      Logger.log('PROBE FAILED | ' + probe.name + ' | MS=' + failedMs + ' | ERROR=' + message);
      Logger.log('STOP | Probe berikutnya dilewati setelah error.');
      break;
    }
  }

  var totalMs = Date.now() - totalStartedAt;
  Logger.log('QUERY SHAPE RESULTS: ' + JSON.stringify(results));
  Logger.log('TOTAL DIAGNOSTIC MS: ' + totalMs);
  Logger.log('CUSTOMER PIUTANG QUERY SHAPE DIAGNOSTIC COMPLETE');
  return {
    diagnostic: 'customer_piutang_query_shape_2610041_v1',
    read_only_sid_data: true,
    kode_pelanggan: kode,
    results: results,
    total_elapsed_ms: totalMs
  };
}

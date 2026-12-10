/**
 * Memisahkan efek kolom piutang dan predikat piutang > 0 untuk pelanggan 2610041.
 * Read-only; tidak didaftarkan ke doGet/doPost; tanpa retry.
 * Tetap melanjutkan ke probe berikut meski salah satu gagal, agar perbandingan
 * kolom dan filter bisa diperoleh dalam satu Execution.
 */
function diagnoseCustomerPiutangPredicate2610041V2() {
  var kode = '2610041';
  var escapedKode = kode.replace(/'/g, "''");
  var baseWhere = " FROM penjualan WHERE pelanggan = '" + escapedKode + "' ";
  var probes = [
    {
      name: 'PROJECT PIUTANG ONLY, NO PIUTANG FILTER',
      query: 'SELECT kode,piutang' + baseWhere + 'LIMIT 1'
    },
    {
      name: 'PIUTANG FILTER, PROJECT KODE ONLY',
      query: 'SELECT kode' + baseWhere + 'AND piutang > 0 LIMIT 1'
    },
    {
      name: 'FULL DETAIL COLUMNS, NO PIUTANG FILTER',
      query: 'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang' +
        baseWhere + 'LIMIT 1'
    },
    {
      name: 'EXACT PRODUCTION PREDICATE AND COLUMNS, LIMIT 1',
      query: 'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang' +
        baseWhere + 'AND piutang > 0 LIMIT 1'
    }
  ];

  var results = [];
  var startedAt = Date.now();
  Logger.log('====================================================');
  Logger.log('CUSTOMER PIUTANG PREDICATE ISOLATION V2');
  Logger.log('MODE: READ-ONLY | NO RETRY | TARGET: ' + kode);
  Logger.log('MAX PROBES: ' + probes.length + ' | EACH LIMIT 1');
  Logger.log('====================================================');

  probes.forEach(function(probe) {
    var queryStartedAt = Date.now();
    Logger.log('PROBE START | ' + probe.name);
    try {
      var response = sidRetailQuery(probe.query);
      var rows = Array.isArray(response && response.data) ? response.data : [];
      var elapsedMs = Date.now() - queryStartedAt;
      var responseChars = JSON.stringify(response).length;
      results.push({
        probe: probe.name,
        status: 'success',
        rows: rows.length,
        elapsed_ms: elapsedMs,
        response_chars: responseChars
      });
      Logger.log(
        'PROBE SUCCESS | ' + probe.name +
        ' | ROWS=' + rows.length +
        ' | MS=' + elapsedMs +
        ' | RESPONSE_CHARS=' + responseChars
      );
    } catch (error) {
      var elapsedMs = Date.now() - queryStartedAt;
      var message = error && error.message ? error.message : String(error);
      results.push({
        probe: probe.name,
        status: 'error',
        elapsed_ms: elapsedMs,
        error: message
      });
      Logger.log('PROBE FAILED | ' + probe.name + ' | MS=' + elapsedMs + ' | ERROR=' + message);
    }
  });

  var totalMs = Date.now() - startedAt;
  Logger.log('PREDICATE ISOLATION RESULTS: ' + JSON.stringify(results));
  Logger.log('TOTAL DIAGNOSTIC MS: ' + totalMs);
  Logger.log('CUSTOMER PIUTANG PREDICATE ISOLATION COMPLETE');
  return {
    diagnostic: 'customer_piutang_predicate_isolation_2610041_v2',
    read_only_sid_data: true,
    kode_pelanggan: kode,
    results: results,
    total_elapsed_ms: totalMs
  };
}

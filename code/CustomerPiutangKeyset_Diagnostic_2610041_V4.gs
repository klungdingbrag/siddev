/**
 * Menguji query detail pelanggan melalui keyset page kecil.
 * Membaca maksimal 3 halaman x 10 nota dengan urutan kode transaksi.
 * Read-only, tanpa retry, tidak mengubah endpoint produksi.
 * Berguna untuk membedakan timeout query besar dan rentang data tertentu.
 */
function diagnoseCustomerPiutangKeysetPages2610041V4() {
  var kodePelanggan = '2610041';
  var pageSize = 10;
  var maxPages = 3;
  var cursor = '';
  var pages = [];
  var startedAt = Date.now();

  Logger.log('====================================================');
  Logger.log('CUSTOMER PIUTANG KEYSET PAGE DIAGNOSTIC V4');
  Logger.log('MODE: READ-ONLY | NO RETRY | TARGET: ' + kodePelanggan);
  Logger.log('PAGE_SIZE: ' + pageSize + ' | MAX_PAGES: ' + maxPages);
  Logger.log('====================================================');

  for (var pageNo = 1; pageNo <= maxPages; pageNo++) {
    var query =
      'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang ' +
      'FROM penjualan ' +
      "WHERE pelanggan = '" + kodePelanggan + "' " +
      'AND piutang > 0 ';

    if (cursor) {
      query += "AND kode > '" + cursor.replace(/'/g, "''") + "' ";
    }

    query += 'ORDER BY kode LIMIT ' + pageSize;

    var queryStartedAt = Date.now();
    Logger.log('KEYSET PAGE START | PAGE=' + pageNo + ' | CURSOR=' + (cursor || '(awal)'));
    try {
      var response = sidRetailQuery(query);
      var rows = Array.isArray(response && response.data) ? response.data : [];
      var elapsedMs = Date.now() - queryStartedAt;
      var responseChars = JSON.stringify(response).length;
      var lastKode = rows.length
        ? String(rows[rows.length - 1].kode || '').trim()
        : '';

      if (rows.length && !lastKode) {
        throw new Error('Halaman tidak memiliki kode transaksi terakhir untuk cursor.');
      }
      if (cursor && lastKode && lastKode <= cursor) {
        throw new Error('Cursor tidak bergerak; kode terakhir tidak lebih besar dari cursor.');
      }

      pages.push({
        page: pageNo,
        status: 'success',
        rows: rows.length,
        elapsed_ms: elapsedMs,
        response_chars: responseChars,
        has_more_candidate: rows.length === pageSize
      });
      Logger.log(
        'KEYSET PAGE SUCCESS | PAGE=' + pageNo +
        ' | ROWS=' + rows.length +
        ' | MS=' + elapsedMs +
        ' | RESPONSE_CHARS=' + responseChars +
        ' | HAS_MORE_CANDIDATE=' + (rows.length === pageSize)
      );

      if (!rows.length || rows.length < pageSize) {
        Logger.log('STOP | Halaman terakhir tercapai.');
        break;
      }
      cursor = lastKode;
    } catch (error) {
      var failedMs = Date.now() - queryStartedAt;
      var message = error && error.message ? error.message : String(error);
      pages.push({
        page: pageNo,
        status: 'error',
        elapsed_ms: failedMs,
        error: message
      });
      Logger.log('KEYSET PAGE FAILED | PAGE=' + pageNo + ' | MS=' + failedMs + ' | ERROR=' + message);
      Logger.log('STOP | Halaman berikutnya dilewati setelah error.');
      break;
    }
  }

  var totalMs = Date.now() - startedAt;
  Logger.log('KEYSET PAGE RESULTS: ' + JSON.stringify(pages));
  Logger.log('TOTAL DIAGNOSTIC MS: ' + totalMs);
  Logger.log('CUSTOMER PIUTANG KEYSET PAGE DIAGNOSTIC COMPLETE');
  return {
    diagnostic: 'customer_piutang_keyset_pages_2610041_v4',
    read_only_sid_data: true,
    kode_pelanggan: kodePelanggan,
    page_size: pageSize,
    max_pages: maxPages,
    pages: pages,
    total_elapsed_ms: totalMs
  };
}

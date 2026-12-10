/**
 * Diagnosa read-only untuk timeout detail Piutang pelanggan 2610041.
 *
 * Jalankan manual dari Apps Script editor dan lihat Execution log.
 * Fungsi ini tidak terdaftar pada doGet/doPost dan tidak menulis ke tabel SID Retail.
 * Query SID Retail tetap memakai sidRetailQuery, sehingga membuat kode TRX unik
 * seperti request baca lain di proyek.
 *
 * Mengukur jalur yang sama dengan getDetailPiutangPelanggan:
 * 1) SELECT nota outstanding.
 * 2) Transformasi dan pengurutan di Apps Script.
 * 3) SELECT kontak pelanggan (jalur terpisah, non-fatal pada handler produksi).
 *
 * Tidak mencatat nama, telepon, alamat, atau nominal saldo ke log.
 */
function diagnoseCustomerPiutangDetail2610041() {
  var kode = '2610041';
  var startedAt = Date.now();
  var detailRows = [];
  var detailStatus = 'error';
  var detailError = '';
  var detailQueryMs = 0;
  var detailPayloadChars = 0;
  var transformMs = 0;
  var invalidDateCount = 0;
  var invalidJtCount = 0;
  var contactStatus = 'not_run';
  var contactError = '';
  var contactQueryMs = 0;
  var contactFound = false;

  var detailQuery =
    "SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang " +
    "FROM penjualan WHERE pelanggan = '" + kode + "' " +
    'AND piutang > 0 LIMIT ' + SID_CONFIG.DETAIL_LIMIT;

  Logger.log('====================================================');
  Logger.log('CUSTOMER PIUTANG DETAIL DIAGNOSTIC V1');
  Logger.log('MODE: READ-ONLY | TARGET: ' + kode);
  Logger.log('DETAIL LIMIT: ' + SID_CONFIG.DETAIL_LIMIT);
  Logger.log('====================================================');

  var detailStartedAt = Date.now();
  try {
    var detailResult = sidRetailQuery(detailQuery);
    detailQueryMs = Date.now() - detailStartedAt;
    if (!detailResult || detailResult.status !== 'success') {
      throw new Error('Respons query detail tidak berstatus success.');
    }
    detailRows = Array.isArray(detailResult.data) ? detailResult.data : [];
    detailPayloadChars = JSON.stringify(detailResult).length;
    detailStatus = 'success';
    Logger.log(
      'DETAIL QUERY SUCCESS | MS=' + detailQueryMs +
      ' | ROWS=' + detailRows.length +
      ' | LIMIT_REACHED=' + (detailRows.length >= SID_CONFIG.DETAIL_LIMIT) +
      ' | RESPONSE_CHARS=' + detailPayloadChars
    );
  } catch (error) {
    detailQueryMs = Date.now() - detailStartedAt;
    detailError = error && error.message ? error.message : String(error);
    Logger.log('DETAIL QUERY FAILED | MS=' + detailQueryMs + ' | ERROR=' + detailError);
  }

  if (detailStatus === 'success') {
    var transformStartedAt = Date.now();
    var today = startOfDay(new Date());
    var mapped = detailRows.map(function(row) {
      var tanggalTransaksi = parseSidDate(row.tanggal);
      var jtHari = parseJtDays(row.jt);
      var jatuhTempo = (tanggalTransaksi && jtHari !== null)
        ? addDays(tanggalTransaksi, jtHari)
        : null;
      var umurHari = jatuhTempo
        ? Math.floor((today.getTime() - startOfDay(jatuhTempo).getTime()) / 86400000)
        : null;

      if (!tanggalTransaksi) invalidDateCount++;
      if (jtHari === null) invalidJtCount++;

      return {
        umur_hari: umurHari,
        tanggal: row.tanggal || '',
        kode_transaksi: row.kode || ''
      };
    });

    mapped.sort(function(a, b) {
      var umurA = a.umur_hari === null || a.umur_hari === undefined ? -999999 : Number(a.umur_hari);
      var umurB = b.umur_hari === null || b.umur_hari === undefined ? -999999 : Number(b.umur_hari);
      if (umurA !== umurB) return umurB - umurA;
      var tanggalA = String(a.tanggal || '');
      var tanggalB = String(b.tanggal || '');
      if (tanggalA !== tanggalB) return tanggalA.localeCompare(tanggalB);
      return String(a.kode_transaksi || '').localeCompare(String(b.kode_transaksi || ''));
    });
    transformMs = Date.now() - transformStartedAt;
    Logger.log(
      'DETAIL TRANSFORM + SORT | MS=' + transformMs +
      ' | ROWS=' + mapped.length +
      ' | MISSING_DATE=' + invalidDateCount +
      ' | INVALID_JT=' + invalidJtCount
    );
  }

  var contactQuery =
    "SELECT kode,nama,alamat,telp,saldo_piutang FROM pelanggan " +
    "WHERE kode = '" + kode + "' LIMIT 1";
  var contactStartedAt = Date.now();
  try {
    var contactResult = sidRetailQuery(contactQuery);
    contactQueryMs = Date.now() - contactStartedAt;
    if (!contactResult || contactResult.status !== 'success') {
      throw new Error('Respons query kontak tidak berstatus success.');
    }
    contactFound = Array.isArray(contactResult.data) && contactResult.data.length > 0;
    contactStatus = 'success';
    Logger.log(
      'CONTACT QUERY SUCCESS | MS=' + contactQueryMs +
      ' | ROW_FOUND=' + contactFound
    );
  } catch (error) {
    contactQueryMs = Date.now() - contactStartedAt;
    contactError = error && error.message ? error.message : String(error);
    contactStatus = 'error';
    Logger.log('CONTACT QUERY FAILED | MS=' + contactQueryMs + ' | ERROR=' + contactError);
  }

  var totalMs = Date.now() - startedAt;
  Logger.log('----------------------------------------------');
  Logger.log('DETAIL QUERY STATUS: ' + detailStatus);
  Logger.log('CONTACT QUERY STATUS: ' + contactStatus);
  Logger.log('DETAIL QUERY MS: ' + detailQueryMs);
  Logger.log('TRANSFORM + SORT MS: ' + transformMs);
  Logger.log('CONTACT QUERY MS: ' + contactQueryMs);
  Logger.log('TOTAL DIAGNOSTIC MS: ' + totalMs);
  Logger.log('DIAGNOSTIC COMPLETE');

  return {
    diagnostic: 'customer_piutang_detail_2610041_v1',
    read_only_sid_data: true,
    kode_pelanggan: kode,
    detail: {
      status: detailStatus,
      elapsed_ms: detailQueryMs,
      rows: detailRows.length,
      limit_reached: detailRows.length >= SID_CONFIG.DETAIL_LIMIT,
      response_chars: detailPayloadChars,
      transform_sort_ms: transformMs,
      missing_date_rows: invalidDateCount,
      invalid_jt_rows: invalidJtCount,
      error: detailError
    },
    contact: {
      status: contactStatus,
      elapsed_ms: contactQueryMs,
      row_found: contactFound,
      error: contactError
    },
    total_elapsed_ms: totalMs
  };
}

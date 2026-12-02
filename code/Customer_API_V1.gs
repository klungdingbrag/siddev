/**
 * TB NUSANTARA - CUSTOMER API V1
 *
 * Read-only customer layer for the Development backend.
 *
 * Data contract:
 * - Customer = satu entitas di frontend. Tidak membedakan cabang/toko lain.
 * - saldo_tabungan = pelanggan.saldo_tabungan.
 * - saldo_piutang = agregasi outstanding penjualan.piutang, transaction-first.
 * - Frontend tidak melakukan accounting.
 */

function customerSqlQuoteV1(value) {
  return "'" + String(value == null ? '' : value).replace(/'/g, "''") + "'";
}

/**
 * Customer aktif secara finansial:
 * - saldo_tabungan > 0
 *   ATAU
 * - saldo_piutang > 0
 *
 * Dipisahkan dari getPelangganLaporanV1() agar fungsi lama tetap tersedia
 * untuk audit dan rollback. Cursor pagination tetap kompatibel dengan frontend.
 */
function decodeCustomerHexTextV1_(value) {
  var hex = String(value || '').trim();
  if (!hex || hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return '';

  var bytes = [];
  for (var i = 0; i < hex.length; i += 2) {
    var byte = parseInt(hex.substring(i, i + 2), 16);
    // Apps Script Blob accepts signed byte values.
    bytes.push(byte > 127 ? byte - 256 : byte);
  }

  return Utilities.newBlob(bytes).getDataAsString('UTF-8');
}

function getPelangganAktifFinansialSemuaV1() {
  Logger.log('CUSTOMER API LIST VERSION: paginated-hex-address-v3-2026-10-18 | pageSize=50 | maxPages=100');
  // SID Retail dapat memotong response JSON yang terlalu besar. Ambil data
  // dalam halaman kecil agar setiap response tetap terbatas dan valid.
  // Hanya fungsi daftar pelanggan aktif ini yang memakai pagination.
  var pageSize = 50;
  var maxPages = 100;
  var cursor = '';
  var rows = [];
  var complete = false;

  for (var page = 1; page <= maxPages; page++) {
    var query =
      'SELECT p.kode,p.nama,HEX(p.alamat) AS alamat_hex,p.telp,' +
      'COALESCE(p.saldo_tabungan,0) AS saldo_tabungan,' +
      'COALESCE(x.saldo_piutang,0) AS saldo_piutang,' +
      'COALESCE(x.jumlah_nota_outstanding,0) AS jumlah_nota_outstanding ' +
      'FROM pelanggan p ' +
      'LEFT JOIN (' +
        'SELECT pelanggan,' +
        'SUM(CASE WHEN COALESCE(piutang,0) > 0 THEN piutang ELSE 0 END) AS saldo_piutang,' +
        'COUNT(*) AS jumlah_nota_outstanding ' +
        'FROM penjualan ' +
        'WHERE COALESCE(piutang,0) > 0 ' +
        'GROUP BY pelanggan' +
      ') x ON x.pelanggan = p.kode ' +
      'WHERE p.kode IS NOT NULL AND TRIM(p.kode) <> ' + customerSqlQuoteV1('') +
      ' AND (COALESCE(p.saldo_tabungan,0) > 0 OR COALESCE(x.saldo_piutang,0) > 0)';

    if (cursor) {
      query += ' AND p.kode > ' + customerSqlQuoteV1(cursor);
    }

    query += ' ORDER BY p.kode ASC LIMIT ' + pageSize;

    var result = null;
    var lastPageError = null;

    // Request pelanggan hanya SELECT. Retry terbatas untuk respons JSON
    // malformed yang dapat terjadi sesekali pada gateway SID Retail.
    // sidRetailQuery membuat kode_trx baru pada setiap percobaan.
    for (var attempt = 1; attempt <= 3; attempt++) {
      try {
        result = sidRetailQuery(query);
        lastPageError = null;
        break;
      } catch (pageError) {
        lastPageError = pageError;
        var pageErrorMessage = String(
          pageError && pageError.message ? pageError.message : pageError
        );

        if (pageErrorMessage.indexOf('Response SID Retail bukan JSON valid') === -1) {
          break;
        }

        if (attempt < 3) {
          Logger.log(
            'PELANGGAN AKTIF PAGE ' + page +
            ' | MALFORMED JSON RETRY ' + (attempt + 1) + '/3'
          );
          Utilities.sleep(attempt * 500);
        }
      }
    }

    if (lastPageError) {
      throw new Error(
        'Gagal mengambil halaman pelanggan aktif #' + page +
        ' setelah percobaan terbatas: ' +
        String(lastPageError.message || lastPageError)
      );
    }

    if (!result || result.status !== 'success') {
      throw new Error('Gagal mengambil halaman pelanggan aktif #' + page + '.');
    }

    var pageRows = Array.isArray(result.data)
      ? result.data
      : (Array.isArray(result.rows) ? result.rows : []);

    Logger.log('PELANGGAN AKTIF PAGE ' + page + ': ' + pageRows.length + ' rows');
    rows = rows.concat(pageRows);

    if (pageRows.length < pageSize) {
      complete = true;
      break;
    }

    var nextCursor = String(pageRows[pageRows.length - 1].kode || '').trim();
    if (!nextCursor || nextCursor === cursor) {
      throw new Error(
        'Pagination pelanggan aktif berhenti karena cursor kode tidak bergerak.'
      );
    }
    cursor = nextCursor;
  }

  if (!complete) {
    throw new Error(
      'Pengambilan pelanggan aktif melewati batas ' + maxPages +
      ' halaman. Data tidak dikembalikan agar hasil tidak terpotong diam-diam.'
    );
  }

  var data = rows.map(function(row) {
    return {
      kode_pelanggan: String(row.kode || '').trim(),
      nama: String(row.nama || '').trim() || String(row.kode || '').trim(),
      alamat: decodeCustomerHexTextV1_(row.alamat_hex).trim(),
      telp: String(row.telp || '').trim(),
      saldo_tabungan: Number(row.saldo_tabungan || 0),
      saldo_piutang: Number(row.saldo_piutang || 0),
      jumlah_nota_outstanding: Number(row.jumlah_nota_outstanding || 0)
    };
  });

  Logger.log('TOTAL PELANGGAN AKTIF TERAMBIL: ' + data.length);

  return {
    status: 'success',
    data: data,
    pagination: {
      mode: 'client-side',
      total: data.length
    },
    source_contract: {
      customer: 'pelanggan',
      saldo_tabungan: 'pelanggan.saldo_tabungan',
      saldo_piutang: 'penjualan.piutang',
      financial_active_rule: 'saldo_tabungan > 0 OR saldo_piutang > 0',
      piutang_mode: 'transaction-first'
    }
  };
}
function getPelangganDetailV1(kodePelanggan) {
  var kode = String(kodePelanggan || '').trim();
  if (!kode) throw new Error('Kode pelanggan wajib diisi.');

  var masterResult = sidRetailQuery(
    'SELECT kode,nama,alamat,telp,COALESCE(saldo_tabungan,0) AS saldo_tabungan ' +
    'FROM pelanggan WHERE kode = ' + customerSqlQuoteV1(kode) + ' LIMIT 1'
  );
  var masterRows = masterResult.data || masterResult.rows || [];

  if (!masterRows.length) {
    throw new Error('Pelanggan tidak ditemukan: ' + kode);
  }

  var row = masterRows[0];

  var piutangResult = sidRetailQuery(
    'SELECT COUNT(CASE WHEN COALESCE(piutang,0) > 0 THEN 1 ELSE NULL END) AS jumlah_nota_outstanding,' +
    'COALESCE(SUM(CASE WHEN COALESCE(piutang,0) > 0 THEN piutang ELSE 0 END),0) AS saldo_piutang ' +
    'FROM penjualan WHERE pelanggan = ' + customerSqlQuoteV1(kode)
  );
  var piutangRows = piutangResult.data || piutangResult.rows || [];
  var piutang = piutangRows[0] || {};

  return {
    status: 'success',
    customer: {
      kode_pelanggan: String(row.kode || kode).trim(),
      nama: String(row.nama || '').trim() || kode,
      alamat: String(row.alamat || '').trim(),
      telp: String(row.telp || '').trim(),
      saldo_tabungan: Number(row.saldo_tabungan || 0),
      saldo_piutang: Number(piutang.saldo_piutang || 0),
      jumlah_nota_outstanding: Number(piutang.jumlah_nota_outstanding || 0)
    },
    source_contract: {
      customer: 'pelanggan',
      saldo_tabungan: 'pelanggan.saldo_tabungan',
      saldo_piutang: 'penjualan.piutang',
      piutang_mode: 'transaction-first'
    }
  };
}

function getRiwayatTabunganPelangganV1(kodePelanggan, limit) {
  var kode = String(kodePelanggan || '').trim();
  if (!kode) throw new Error('Kode pelanggan wajib diisi.');

  var pageSize = Number(limit || 500);
  if (!isFinite(pageSize)) pageSize = 500;
  pageSize = Math.max(1, Math.min(500, Math.floor(pageSize)));

  var masterResult = sidRetailQuery(
    'SELECT kode,nama,COALESCE(saldo_tabungan,0) AS saldo_tabungan ' +
    'FROM pelanggan WHERE kode = ' + customerSqlQuoteV1(kode) + ' LIMIT 1'
  );
  var masterRows = masterResult.data || masterResult.rows || [];

  if (!masterRows.length) {
    throw new Error('Pelanggan tidak ditemukan: ' + kode);
  }

  var row = masterRows[0];

  var historyResult = sidRetailQuery(
    'SELECT kode,tanggal,jam,pelanggan,jumlah,jenis,keterangan ' +
    'FROM tabungan WHERE pelanggan = ' + customerSqlQuoteV1(kode) +
    ' ORDER BY tanggal ASC,jam ASC,kode ASC LIMIT ' + pageSize
  );
  var historyRows = historyResult.data || historyResult.rows || [];

  var running = 0;
  var data = historyRows.map(function(item) {
    var jumlah = Number(item.jumlah || 0);
    var jenis = String(item.jenis || '').trim().toUpperCase();

    if (jenis === 'AMBIL' || jenis === 'TARIKAN' ||
        jenis === 'PENARIKAN' || jenis === 'PENGAMBILAN') {
      running -= jumlah;
    } else {
      running += jumlah;
    }

    return {
      kode_transaksi: String(item.kode || ''),
      tanggal: String(item.tanggal || ''),
      jam: String(item.jam || ''),
      jenis: jenis,
      jumlah: jumlah,
      keterangan: String(item.keterangan || ''),
      running_balance: running
    };
  });

  return {
    status: 'success',
    customer: {
      kode_pelanggan: String(row.kode || kode).trim(),
      nama: String(row.nama || '').trim() || kode,
      saldo_tabungan: Number(row.saldo_tabungan || 0)
    },
    data: data,
    summary: {
      jumlah_transaksi: data.length,
      saldo_rekonstruksi_history: running,
      saldo_master: Number(row.saldo_tabungan || 0),
      selisih_rekonstruksi_vs_master:
        Number(row.saldo_tabungan || 0) - running
    },
    source_contract: {
      saldo_master: 'pelanggan.saldo_tabungan',
      history: 'tabungan',
      reconstruction: 'DEBET + SETORAN - AMBIL'
    }
  };
}


/**
 * Diagnostic khusus customer FIKA.
 *
 * Read-only:
 * - Menguji lookup master pelanggan.
 * - Menguji query riwayat tabungan secara terpisah.
 * - Menampilkan error SID Retail apa adanya agar akar masalah terlihat.
 *
 * Hapus setelah akar masalah selesai.
 */

/* ==================== Customer savings balance helper, moved from Production_Tabungan_V1.gs ==================== */

/**
 * TB NUSANTARA
 * PRODUCTION TABUNGAN V1
 *
 * Tujuan:
 * Menyediakan saldo tabungan pelanggan dari sumber authoritative:
 *
 *   pelanggan.saldo_tabungan
 *
 * Prinsip:
 * - Tidak menghitung ulang saldo dari tabel tabungan.
 * - Tidak mengubah fungsi piutang yang sudah ada.
 * - Tidak mengubah frontend.
 * - Fungsi baru berdiri sendiri agar mudah diuji dan diintegrasikan.
 *
 * Prasyarat:
 * - sidRetailQuery() dari Code.gs production tersedia.
 */

/**
 * Escape nilai string untuk SQL literal sederhana.
 */
function tabunganV1SqlEscape_(value) {
  return String(value == null ? '' : value).replace(/'/g, "''");
}

/**
 * Mengambil saldo tabungan pelanggan.
 *
 * @param {string} kodePelanggan Kode pelanggan.
 * @return {{
 *   success: boolean,
 *   kode_pelanggan: string,
 *   nama: string,
 *   saldo_tabungan: number
 * }}
 */
function getSaldoTabunganPelanggan(kodePelanggan) {
  var kode = String(kodePelanggan == null ? '' : kodePelanggan).trim();

  if (!kode) {
    throw new Error('Kode pelanggan wajib diisi.');
  }

  var safeKode = tabunganV1SqlEscape_(kode);

  var sql =
    "SELECT kode,nama,saldo_tabungan " +
    "FROM pelanggan " +
    "WHERE kode = '" + safeKode + "' " +
    "LIMIT 1";

  var result = sidRetailQuery(sql);
  var rows = result.data || result.rows || [];

  if (!rows.length) {
    throw new Error('Pelanggan tidak ditemukan: ' + kode);
  }

  var row = rows[0];

  return {
    success: true,
    kode_pelanggan: String(row.kode || kode),
    nama: String(row.nama || '').trim(),
    saldo_tabungan: Number(row.saldo_tabungan || 0)
  };
}

/**
 * Test production V1.
 *
 * Menggunakan pelanggan yang sudah tervalidasi pada diagnostic:
 * 2606030 - FIKA
 *
 * Expected:
 * saldo_tabungan = 97.000.000
 */

/* ==================== Customer savings PDF, moved from Customer_Savings_Pdf_V1.gs ==================== */

/**
 * Customer savings history PDF V1.
 * Dedicated tabungan-only statement; intentionally excludes piutang figures.
 * Read-only and capped to the same 500 oldest history rows as the current
 * pelangganTabunganHistory action.
 */
function getPdfSavingsHistoryV1(kodePelanggan) {
  var kode = String(kodePelanggan || '').trim();
  if (!kode) throw new Error('Kode pelanggan wajib diisi.');

  var result = getRiwayatTabunganPelangganV1(kode, 500);
  var customer = result && result.customer ? result.customer : {};
  var transactions = result && Array.isArray(result.data) ? result.data : [];
  var nama = String(customer.nama || '').trim() || kode;
  var saldo = Number(customer.saldo_tabungan || 0);
  var period = transactions.length
    ? String(transactions[0].tanggal || '—') + ' s.d. ' + String(transactions[transactions.length - 1].tanggal || '—')
    : 'Belum ada transaksi';
  var logoDataUri = getPiutangPdfLogoDataUri_();
  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>';
  html += '@page{size:A4 portrait;margin:14mm 13mm}';
  html += 'body{font-family:Arial,sans-serif;color:#172033;font-size:10pt;margin:0}';
  html += 'h1{text-align:center;font-size:16pt;margin:0 0 12px}';
  html += '.identity{width:100%;border-collapse:collapse;margin:0 0 12px}';
  html += '.identity td{padding:3px 5px;vertical-align:top}';
  html += '.label{width:115px;color:#64748b}.value{font-weight:bold}';
  html += '.summary{display:flex;margin:8px 0 14px;border:1px solid #cbd5e1}';
  html += '.summary div{flex:1;padding:9px 11px}';
  html += '.summary span{display:block;color:#64748b;font-size:9pt;margin-bottom:3px}';
  html += '.summary strong{font-size:12pt}';
  html += 'table.history{width:100%;border-collapse:collapse;table-layout:fixed}';
  html += '.history thead{display:table-header-group}';
  html += '.history th{background:#f1f5f9;text-align:left;padding:6px;border:1px solid #cbd5e1}';
  html += '.history td{padding:6px;border:1px solid #d9dee8;vertical-align:top;overflow-wrap:anywhere}';
  html += '.history tr{page-break-inside:avoid}';
  html += '.right{text-align:right;white-space:nowrap}.date{width:76px}.time{width:64px;white-space:nowrap}';
  html += '.type{width:72px}.amount{width:92px}.balance{width:96px}';
  html += '.note{margin-top:12px;color:#64748b;font-size:8.5pt;line-height:1.45}';
  html += '.footer{margin-top:18px;padding-top:7px;border-top:1px solid #d9dee8;color:#64748b;font-size:8pt}';
  html += '</style></head><body>';
  html += buildPiutangPdfCompanyHeaderHtml_(logoDataUri);
  html += '<h1>LAPORAN RIWAYAT TABUNGAN PELANGGAN</h1>';
  html += '<table class="identity">';
  html += '<tr><td class="label">Nama Pelanggan :</td><td class="value">' + stage6d2EscapeHtml_(nama) + '</td></tr>';
  html += '<tr><td class="label">Kode Pelanggan :</td><td class="value">' + stage6d2EscapeHtml_(kode) + '</td></tr>';
  html += '<tr><td class="label">Periode Riwayat :</td><td>' + stage6d2EscapeHtml_(period) + '</td></tr>';
  html += '</table>';
  html += '<div class="summary"><div><span>Saldo Tabungan Saat Ini</span><strong>' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(saldo)) + '</strong></div>';
  html += '<div><span>Transaksi Ditampilkan</span><strong>' + stage6d2EscapeHtml_(String(transactions.length)) + (transactions.length >= 500 ? '+' : '') + '</strong></div></div>';
  html += '<table class="history"><thead><tr>';
  html += '<th class="date">Tanggal</th><th class="time">Jam</th><th class="type">Jenis</th><th>Keterangan</th>';
  html += '<th class="amount right">Jumlah</th><th class="balance right">Saldo Berjalan</th>';
  html += '</tr></thead><tbody>';
  if (!transactions.length) {
    html += '<tr><td colspan="6">Tidak ada riwayat tabungan.</td></tr>';
  } else {
    transactions.forEach(function(item) {
      var jenis = String(item.jenis || '').trim().toUpperCase();
      var jumlah = Number(item.jumlah || 0);
      var isWithdrawal = ['AMBIL', 'TARIKAN', 'PENARIKAN', 'PENGAMBILAN'].indexOf(jenis) >= 0;
      var signed = isWithdrawal ? -jumlah : jumlah;
      var saldoBerjalan = item.running_balance;
      html += '<tr>';
      html += '<td>' + stage6d2EscapeHtml_(String(item.tanggal || '—')) + '</td>';
      html += '<td class="time">' + stage6d2EscapeHtml_(String(item.jam || '—')) + '</td>';
      html += '<td>' + stage6d2EscapeHtml_(jenis || '—') + '</td>';
      html += '<td>' + stage6d2EscapeHtml_(String(item.keterangan || '—')) + '</td>';
      html += '<td class="right">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(signed)) + '</td>';
      html += '<td class="right">' + stage6d2EscapeHtml_(saldoBerjalan == null ? '—' : stage6d2FormatRupiah_(Number(saldoBerjalan || 0))) + '</td>';
      html += '</tr>';
    });
  }
  html += '</tbody></table>';
  html += '<div class="note">Riwayat ini bersifat baca saja dan memuat paling banyak 500 transaksi tertua yang dikembalikan oleh sistem. Saldo saat ini mengikuti saldo master pelanggan.</div>';
  html += '<div class="footer">TB NUSANTARA · Laporan Riwayat Tabungan · Dicetak ' + stage6d2EscapeHtml_(new Date().toLocaleString('id-ID')) + '</div>';
  html += '</body></html>';

  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF);
  var safeCode = kode.replace(/[^A-Za-z0-9_-]/g, '_');
  blob.setName('Riwayat_Tabungan_' + safeCode + '.pdf');
  var bytes = blob.getBytes();
  validateGeneratedPdfBytes_(bytes, 'PDF Riwayat Tabungan V1');

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    kode_pelanggan: kode,
    nama_pelanggan: nama,
    saldo_tabungan: saldo,
    history_count: transactions.length,
    filename: blob.getName(),
    mime_type: blob.getContentType(),
    size_bytes: bytes.length,
    pdf_base64: Utilities.base64Encode(bytes)
  };
}

/**
 * TB NUSANTARA - SUPPLIER HUTANG API V1
 * ============================================================
 * Read-only Supplier Hutang layer.
 *
 * SAFETY CONTRACT
 * - File ini sengaja terisolasi dari Code.gs.
 * - Tidak mengubah, mengganti, atau menghapus fungsi produksi lama.
 * - Tidak mendaftarkan action pada apiV1Dispatch_() pada tahap ini.
 * - Tidak melakukan INSERT / UPDATE / DELETE.
 * - Tidak mengubah kontrak Piutang, Customer, Dashboard, Tabungan, atau PDF.
 *
 * SOURCE OF TRUTH V1
 * - Supplier code  : pembelian.supplier
 * - Supplier name  : supplier.nama (LEFT JOIN supplier.kode)
 * - Outstanding    : pembelian.hutang
 * - Scope          : pembelian.hutang_ke = 'supplier' AND pembelian.hutang > 0
 *
 * Catatan:
 * itemhutang digunakan sebagai jejak alokasi pembayaran pada audit,
 * tetapi tidak dipakai untuk menghitung saldo berjalan V1 karena
 * pembelian.hutang sudah terbukti menyimpan sisa hutang aktual.
 *
 * Return pembelian belum dimasukkan ke perhitungan V1.
 * Jika kebutuhan bisnis nanti memerlukan rekonsiliasi return, audit
 * tersebut dibuat sebagai kontrak terpisah sebelum mengubah rumus.
 * ============================================================
 */

/**
 * Parse tanggal SID Retail format DD/MM/YYYY menjadi tanggal kalender.
 *
 * Aging memakai tanggal kalender, bukan jam, agar hasil tidak berubah
 * karena perbedaan jam/timezone browser.
 */
function supplierHutangParseDateV1(value) {
  var text = String(value == null ? '' : value).trim();
  var match = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);

  if (!match) {
    throw new Error(
      'Format tanggal supplier hutang tidak valid: ' + text
    );
  }

  var day = Number(match[1]);
  var month = Number(match[2]);
  var year = Number(match[3]);

  var date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(
      'Tanggal supplier hutang tidak valid: ' + text
    );
  }

  return date;
}

/**
 * Tanggal acuan aging berasal dari kalender backend.
 *
 * Session.getScriptTimeZone() digunakan agar "hari ini" mengikuti
 * timezone project GAS, bukan timezone browser user.
 */
function supplierHutangAgingReferenceDateV1() {
  var timezone = Session.getScriptTimeZone() || 'Asia/Jakarta';
  var todayText = Utilities.formatDate(
    new Date(),
    timezone,
    'dd/MM/yyyy'
  );

  return supplierHutangParseDateV1(todayText);
}

/**
 * Hitung umur hutang berdasarkan tanggal nota.
 */
function supplierHutangAgeV1(invoiceDate, referenceDate) {
  var invoice = supplierHutangParseDateV1(invoiceDate);
  var reference = referenceDate || supplierHutangAgingReferenceDateV1();

  var diffMs = reference.getTime() - invoice.getTime();
  var age = Math.floor(diffMs / 86400000);

  if (age < 0) {
    return 0;
  }

  return age;
}

/**
 * Map umur hutang ke contract aging V1.
 */
function supplierHutangAgingBucketV1(age) {
  var umur = Number(age);

  if (umur <= 30) {
    return 'Normal';
  }

  if (umur <= 60) {
    return 'Perlu Perhatian';
  }

  if (umur <= 120) {
    return 'Tinggi';
  }

  return 'Urgent';
}

function supplierHutangSqlQuoteV1(value) {
  return "'" + String(value == null ? '' : value).replace(/'/g, "''") + "'";
}

/**
 * Daftar supplier yang saat ini memiliki hutang pembelian.
 *
 * Output:
 * {
 *   status: 'success',
 *   data: [
 *     {
 *       kode_supplier,
 *       nama_supplier,
 *       jumlah_nota_bersaldo,
 *       total_hutang
 *     }
 *   ],
 *   source_contract: {...}
 * }
 *
 * Query fixed dan read-only. Tidak menerima SQL dari caller.
 */
function getSupplierHutangV1() {
  var query =
    'SELECT ' +
      'p.supplier AS kode_supplier,' +
      'COALESCE(NULLIF(TRIM(s.nama),\'\'), p.supplier) AS nama_supplier,' +
      'COUNT(*) AS jumlah_nota_bersaldo,' +
      'COALESCE(SUM(p.hutang),0) AS total_hutang ' +
    'FROM pembelian p ' +
    'LEFT JOIN supplier s ON s.kode = p.supplier ' +
    'WHERE p.hutang_ke = \'supplier\' ' +
      'AND COALESCE(p.hutang,0) > 0 ' +
    'GROUP BY p.supplier, s.nama ' +
    'ORDER BY total_hutang DESC, kode_supplier ASC';

  var result = sidRetailQuery(query);
  var rows = result && Array.isArray(result.data)
    ? result.data
    : [];

  var data = rows.map(function(row) {
    return {
      kode_supplier: String(row.kode_supplier || '').trim(),
      nama_supplier: String(row.nama_supplier || '').trim() ||
        String(row.kode_supplier || '').trim(),
      jumlah_nota_bersaldo: Number(row.jumlah_nota_bersaldo || 0),
      total_hutang: Number(row.total_hutang || 0)
    };
  });

  return {
    status: 'success',
    data: data,
    summary: {
      jumlah_supplier: data.length,
      total_hutang: data.reduce(function(total, item) {
        return total + item.total_hutang;
      }, 0)
    },
    source_contract: {
      supplier_code: 'pembelian.supplier',
      supplier_name: 'supplier.nama via supplier.kode',
      outstanding_balance: 'pembelian.hutang',
      scope: "pembelian.hutang_ke = 'supplier' AND pembelian.hutang > 0",
      payment_trace: 'itemhutang (diagnostic/allocation only)',
      return_adjustment: 'not included in V1'
    }
  };
}

/**
 * Detail nota hutang supplier.
 *
 * Hanya membaca invoice yang masih memiliki saldo hutang.
 * Tidak menghitung ulang saldo dari itemhutang.
 */
function getSupplierHutangDetailV1(kodeSupplier) {
  var kode = String(kodeSupplier || '').trim();

  if (!kode) {
    throw new Error('Kode supplier wajib diisi.');
  }

  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) {
    throw new Error('Kode supplier tidak valid.');
  }

  var query =
    'SELECT ' +
      'p.kode AS nota,' +
      'p.tanggal AS tanggal,' +
      'COALESCE(p.jumlah,0) AS total_nota,' +
      'COALESCE(p.hutang,0) AS sisa_hutang,' +
      'p.lunas AS lunas,' +
      'p.kekurangan_sdh_dibayar AS kekurangan_sdh_dibayar ' +
    'FROM pembelian p ' +
    'WHERE p.supplier = ' + supplierHutangSqlQuoteV1(kode) + ' ' +
      "AND p.hutang_ke = 'supplier' " +
      'AND COALESCE(p.hutang,0) > 0 ' +
    'ORDER BY p.tanggal ASC, p.kode ASC ' +
    'LIMIT 500';

  var result = sidRetailQuery(query);
  var rows = result && Array.isArray(result.data)
    ? result.data
    : [];
  var agingReferenceDate = supplierHutangAgingReferenceDateV1();

  var data = rows.map(function(row) {
    var totalNota = Number(row.total_nota || 0);
    var sisaHutang = Number(row.sisa_hutang || 0);
    var tanggal = String(row.tanggal || '').trim();
    var umurHari = supplierHutangAgeV1(
      tanggal,
      agingReferenceDate
    );

    return {
      nota: String(row.nota || '').trim(),
      tanggal: tanggal,
      total_nota: totalNota,
      sisa_hutang: sisaHutang,
      umur_hari: umurHari,
      aging_bucket: supplierHutangAgingBucketV1(umurHari),
      status: sisaHutang > 0 ? 'OUTSTANDING' : 'LUNAS',
      lunas: String(row.lunas == null ? '' : row.lunas).trim(),
      kekurangan_sdh_dibayar:
        String(row.kekurangan_sdh_dibayar == null
          ? ''
          : row.kekurangan_sdh_dibayar).trim()
    };
  });

  return {
    status: 'success',
    supplier: {
      kode_supplier: kode
    },
    data: data,
    summary: {
      jumlah_nota_bersaldo: data.length,
      total_nilai_nota: data.reduce(function(total, item) {
        return total + item.total_nota;
      }, 0),
      total_hutang: data.reduce(function(total, item) {
        return total + item.sisa_hutang;
      }, 0)
    },
    source_contract: {
      supplier_code: 'pembelian.supplier',
      invoice: 'pembelian.kode',
      invoice_date: 'pembelian.tanggal',
      aging: 'umur_hari = tanggal_acuan_backend - pembelian.tanggal',
      aging_bucket: '0-30 Normal; 31-60 Perlu Perhatian; 61-120 Tinggi; >=121 Urgent',
      aging_reference_timezone: Session.getScriptTimeZone() || 'Asia/Jakarta',
      invoice_total: 'pembelian.jumlah',
      outstanding_balance: 'pembelian.hutang',
      scope: "pembelian.hutang_ke = 'supplier' AND pembelian.hutang > 0",
      limit: 500
    }
  };
}

/**
 * TEST TERISOLASI - LIST
 *
 * Jalankan langsung dari Apps Script.
 * Tidak melalui Web App dispatcher.
 */

/**
 * TEST TERISOLASI - DETAIL
 *
 * Jalankan langsung dari Apps Script.
 * Default JAYA dipilih karena audit menemukan banyak invoice outstanding.
 */

/**
 * TEST KONTRAK PARTIAL PAYMENT - AHE
 *
 * Kasus audit yang sudah terbukti:
 * total nota       = 12.105.000
 * alokasi bayar    = 2.000.000
 * pembelian.hutang = 10.105.000
 *
 * Fungsi ini hanya memeriksa nilai pembelian.hutang yang dibaca
 * oleh API V1. Tidak menghitung ulang saldo dan tidak menulis data.
 */

/**
 * TEST KONTRAK AGING V1
 *
 * Memvalidasi boundary contract tanpa query database.
 * Referensi tanggal dibuat eksplisit agar hasil deterministic.
 */

/**
 * TEST AGING BERDASARKAN DATA SUPPLIER AKTUAL V1
 * ------------------------------------------------------------
 * Tujuan:
 *   Memastikan aging yang dihitung oleh API bekerja pada data
 *   Supplier Hutang aktual, bukan hanya pada fixed contract test.
 *
 * Kasus utama:
 *   JAYA dipilih karena audit sebelumnya memverifikasi supplier
 *   ini memiliki banyak nota outstanding.
 *
 * Validasi:
 *   - data detail berhasil dibaca;
 *   - setiap nota memiliki umur_hari + aging_bucket;
 *   - total sisa_hutang tetap sama dengan summary API;
 *   - distribusi bucket dapat diamati;
 *
 * Mode:
 *   READ-ONLY
 *   Tidak menulis atau mengubah data.
 */

/**
 * TEST HTTP AGING V1
 * ------------------------------------------------------------
 * Memvalidasi aging melalui jalur Web App Development:
 *   GAS test -> Web App doGet -> apiV1Handle_ -> dispatcher
 *   -> getSupplierHutangDetailV1()
 *
 * Mode:
 *   READ-ONLY
 *
 * Validasi:
 *   - HTTP 2xx
 *   - envelope API success
 *   - payload supplier detail tersedia
 *   - field umur_hari + aging_bucket tersedia
 *   - summary total tetap konsisten dengan rows
 *   - source_contract memuat kontrak aging
 *
 * Default supplier: JAYA
 *
 * Catatan:
 *   Jalankan dari deployment Web App Development agar
 *   ScriptApp.getService().getUrl() menunjuk endpoint yang
 *   dapat diuji melalui HTTP.
 */

/* ==================== Supplier PDF handlers, moved from Supplier_Hutang_PDF_V1.gs ==================== */

/**
 * TB NUSANTARA — SUPPLIER HUTANG PDF V1
 * New isolated PDF handlers. Does not change existing supplier or customer logic.
 * Source of truth: pembelian.hutang; outstanding scope only.
 *
 * IMPORTANT: LOGO_URL must point to the committed, verified logo asset on this branch.
 */
var SUPPLIER_HUTANG_PDF_V1 = {
  logoUrl: 'https://raw.githubusercontent.com/klungdingbrag/siddev/ui/ux-polish-v3/assets/img/CV.%20NUSANTARA%20BUILDING%20MATERIAL%20LOGO.png',
  company: 'CV NUSANTARA BUILDING MATERIAL',
  store: 'TB NUSANTARA',
  address: 'Jalan Lintas Selatan, Dk. Gudang RT 001/RW 001, Ds. Surorejan, Kec. Puring, Kab. Kebumen, Jawa Tengah 54383',
  phone: '0823-4250-9336',
  whatsapp: '0812-3456-3843',
  email: 'cvnbmgroup@gmail.com',
  website: 'tbnusatara.com',
  detailLimit: 5000
};

function getPdfSupplierHutangSummaryV1(kodeSupplier) {
  var kode = supplierHutangPdfValidateCodeV1(kodeSupplier);
  var meta = supplierHutangPdfGetSupplierV1(kode);
  var rows = supplierHutangPdfGetOutstandingV1(kode);
  if (rows.length >= SUPPLIER_HUTANG_PDF_V1.detailLimit) {
    throw new Error('Daftar nota mencapai batas pengaman ' +
      SUPPLIER_HUTANG_PDF_V1.detailLimit +
      '. PDF dibatalkan agar laporan tidak diam-diam terpotong.');
  }

  var totalNota = rows.reduce(function(sum, row) {
    return sum + row.total_nota;
  }, 0);
  var totalHutang = rows.reduce(function(sum, row) {
    return sum + row.sisa_hutang;
  }, 0);

  var html = supplierHutangPdfHtmlV1({
    title: 'LAPORAN HUTANG SUPPLIER',
    supplier: meta,
    generatedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm'),
    summary: { count: rows.length, totalNota: totalNota, totalHutang: totalHutang },
    rows: rows,
    singleInvoice: false
  });
  return supplierHutangPdfRenderV1(html, 'Ringkasan-Hutang-' + supplierHutangPdfSafeFilenameV1(kode) + '.pdf');
}

function getPdfSupplierHutangInvoiceV1(kodeSupplier, kodeNota) {
  var kode = supplierHutangPdfValidateCodeV1(kodeSupplier);
  var nota = String(kodeNota || '').trim();
  if (!nota || nota.length > 100) throw new Error('Nomor nota wajib diisi dan harus valid.');
  if (!/^[a-zA-Z0-9._\- ]+$/.test(nota)) throw new Error('Nomor nota tidak valid.');

  var meta = supplierHutangPdfGetSupplierV1(kode);
  var query = 'SELECT p.kode AS nota, p.tanggal AS tanggal, ' +
    'COALESCE(p.jumlah,0) AS total_nota, COALESCE(p.hutang,0) AS sisa_hutang ' +
    'FROM pembelian p WHERE p.supplier = ' + supplierHutangSqlQuoteV1(kode) +
    ' AND p.kode = ' + supplierHutangSqlQuoteV1(nota) +
    " AND p.hutang_ke = 'supplier' AND COALESCE(p.hutang,0) > 0 LIMIT 2";
  var result = sidRetailQuery(query);
  var rows = result && Array.isArray(result.data) ? result.data : [];
  if (rows.length !== 1) {
    throw new Error(rows.length ? 'Nomor nota tidak unik untuk supplier ini.' :
      'Nota tidak ditemukan sebagai hutang supplier outstanding.');
  }
  var row = supplierHutangPdfMapRowV1(rows[0]);
  var itemQuery = 'SELECT nourut, kode_barang, nama_barang, satuan, qty, ' +
    'harga_beli, harga_setelah_diskon, diskon, subtotal ' +
    'FROM itempembelian WHERE kode = ' + supplierHutangSqlQuoteV1(nota) +
    ' ORDER BY nourut ASC LIMIT 500';
  var itemResult = sidRetailQuery(itemQuery);
  if (!itemResult || itemResult.status !== 'success') {
    throw new Error('Gagal mengambil rincian barang nota supplier.');
  }
  var itemRows = Array.isArray(itemResult.data) ? itemResult.data : [];
  if (!itemRows.length) {
    throw new Error('Rincian barang tidak ditemukan untuk nota ini; PDF dibatalkan agar tidak menampilkan nota tanpa item.');
  }
  if (itemRows.length >= 500) {
    throw new Error('Rincian barang mencapai batas 500 baris; PDF dibatalkan agar tidak diam-diam terpotong.');
  }
  var items = itemRows.map(function(item) {
    var rawPrice = item.harga_setelah_diskon;
    if (rawPrice === undefined || rawPrice === null || rawPrice === '') rawPrice = item.harga_beli;
    return {
      nomor: String(item.nourut || ''),
      kode_barang: String(item.kode_barang || ''),
      nama_barang: String(item.nama_barang || item.kode_barang || ''),
      satuan: String(item.satuan || ''),
      qty: Number(item.qty || 0),
      harga: Number(rawPrice || 0),
      diskon: String(item.diskon || '').trim(),
      subtotal: Number(item.subtotal || 0)
    };
  });
  var itemSubtotal = items.reduce(function(sum, item) { return sum + item.subtotal; }, 0);
  Logger.log('SUPPLIER INVOICE PDF ITEM AUDIT: ' + JSON.stringify({
    supplier: kode, invoice: nota, item_count: items.length,
    item_subtotal_sum: Number(itemSubtotal.toFixed(2)),
    invoice_total: row.total_nota,
    difference: Number((itemSubtotal - row.total_nota).toFixed(2))
  }));
  var html = supplierHutangPdfHtmlV1({
    title: 'DETAIL NOTA HUTANG SUPPLIER',
    supplier: meta,
    generatedAt: Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm'),
    summary: { count: 1, totalNota: row.total_nota, totalHutang: row.sisa_hutang },
    rows: [row],
    items: items,
    singleInvoice: true
  });
  return supplierHutangPdfRenderV1(html,
    'Nota-' + supplierHutangPdfSafeFilenameV1(kode) + '-' +
    supplierHutangPdfSafeFilenameV1(nota) + '.pdf');
}

function supplierHutangPdfValidateCodeV1(value) {
  var kode = String(value || '').trim();
  if (!kode || !/^[a-zA-Z0-9._\- ]+$/.test(kode)) {
    throw new Error('Kode supplier wajib diisi dan harus valid.');
  }
  return kode;
}

function supplierHutangPdfGetSupplierV1(kode) {
  var query = 'SELECT s.kode AS kode_supplier, ' +
    "COALESCE(NULLIF(TRIM(s.nama),''), s.kode) AS nama_supplier " +
    'FROM supplier s WHERE s.kode = ' + supplierHutangSqlQuoteV1(kode) + ' LIMIT 2';
  var result = sidRetailQuery(query);
  var rows = result && Array.isArray(result.data) ? result.data : [];
  if (rows.length !== 1) throw new Error('Supplier tidak ditemukan atau kode supplier tidak unik.');
  return {
    kode: String(rows[0].kode_supplier || kode),
    nama: String(rows[0].nama_supplier || kode)
  };
}

function supplierHutangPdfGetOutstandingV1(kode) {
  var query = 'SELECT p.kode AS nota, p.tanggal AS tanggal, ' +
    'COALESCE(p.jumlah,0) AS total_nota, COALESCE(p.hutang,0) AS sisa_hutang ' +
    'FROM pembelian p WHERE p.supplier = ' + supplierHutangSqlQuoteV1(kode) +
    " AND p.hutang_ke = 'supplier' AND COALESCE(p.hutang,0) > 0 " +
    'ORDER BY p.tanggal ASC, p.kode ASC LIMIT ' + SUPPLIER_HUTANG_PDF_V1.detailLimit;
  var result = sidRetailQuery(query);
  if (!result || result.status !== 'success') throw new Error('Gagal mengambil nota outstanding supplier.');
  return (Array.isArray(result.data) ? result.data : []).map(supplierHutangPdfMapRowV1);
}

function supplierHutangPdfMapRowV1(row) {
  var tanggal = String(row.tanggal || '').trim();
  var age = supplierHutangAgeV1(tanggal);
  return {
    nota: String(row.nota || '').trim(),
    tanggal: tanggal,
    umur_hari: age,
    aging_bucket: supplierHutangAgingBucketV1(age),
    total_nota: Number(row.total_nota || 0),
    sisa_hutang: Number(row.sisa_hutang || 0)
  };
}

function supplierHutangPdfHtmlV1(model) {
  var logoDataUri = supplierHutangPdfGetLogoDataUriV1();
  if (model.singleInvoice) {
    var itemRowsHtml = (model.items || []).map(function(item) {
      return '<tr><td>' + supplierHutangPdfEscapeV1(item.nomor) + '</td>' +
        '<td>' + supplierHutangPdfEscapeV1(item.nama_barang) +
        (item.kode_barang ? '<div class="muted">Kode: ' + supplierHutangPdfEscapeV1(item.kode_barang) + '</div>' : '') +
        '</td><td class="num">' + supplierHutangPdfNumberV1(item.qty) + '</td>' +
        '<td>' + supplierHutangPdfEscapeV1(item.satuan) + '</td>' +
        '<td class="num">' + supplierHutangPdfMoneyV1(item.harga) + '</td>' +
        '<td>' + supplierHutangPdfEscapeV1(item.diskon || '-') + '</td>' +
        '<td class="num">' + supplierHutangPdfMoneyV1(item.subtotal) + '</td></tr>';
    }).join('');
    var invoice = model.rows[0];
    var invoiceItemsTable = '<h2>RINCIAN BARANG</h2><table><thead><tr>' +
      '<th>No.</th><th>Nama Barang</th><th>Qty</th><th>Satuan</th>' +
      '<th>Harga Satuan</th><th>Diskon</th><th>Subtotal</th></tr></thead><tbody>' +
      itemRowsHtml + '</tbody><tfoot><tr class="total-row"><td colspan="6"><b>Total Subtotal Barang</b></td>' +
      '<td class="num"><b>' + supplierHutangPdfMoneyV1((model.items || []).reduce(function(sum, item) { return sum + item.subtotal; }, 0)) +
      '</b></td></tr></tfoot></table>' +
      '<div class="invoice-totals"><div><span>Total Nota</span><b>' + supplierHutangPdfMoneyV1(invoice.total_nota) +
      '</b></div><div><span>Bayar</span><b>' + supplierHutangPdfMoneyV1(Math.max(0, invoice.total_nota - invoice.sisa_hutang)) +
      '</b></div><div class="invoice-balance"><span>Sisa Hutang</span><b>' + supplierHutangPdfMoneyV1(invoice.sisa_hutang) + '</b></div></div>';
    var invoiceMeta = '<p class="supplier"><b>Nomor Nota:</b> ' + supplierHutangPdfEscapeV1(invoice.nota) +
      '<br><b>Tanggal Nota:</b> ' + supplierHutangPdfEscapeV1(invoice.tanggal) +
      '<br><b>Umur Hutang:</b> ' + invoice.umur_hari + ' hari (' +
      supplierHutangPdfEscapeV1(invoice.aging_bucket) + ')</p>';
  }
  var rowsHtml = model.rows.map(function(row) {
    return '<tr><td>' + supplierHutangPdfEscapeV1(row.nota) + '</td>' +
      '<td>' + supplierHutangPdfEscapeV1(row.tanggal) + '</td>' +
      '<td class="num">' + row.umur_hari + ' hari</td>' +
      '<td>' + supplierHutangPdfEscapeV1(row.aging_bucket) + '</td>' +
      '<td class="num">' + supplierHutangPdfMoneyV1(row.total_nota) + '</td>' +
      '<td class="num">' + supplierHutangPdfMoneyV1(row.sisa_hutang) + '</td></tr>';
  }).join('');
  if (!rowsHtml) rowsHtml = '<tr><td colspan="6" class="empty">Tidak ada nota outstanding.</td></tr>';

  return '<!doctype html><html><head><meta charset="utf-8"><style>' +
    '@page{size:A4;margin:14mm 12mm}body{font:10px Arial,sans-serif;color:#172033}' +
    '.head{display:table;width:100%;text-align:left;border-bottom:3px solid #0b3f88;padding-bottom:12px;margin-bottom:18px}' +
    '.logo-wrap{display:table-cell;width:105px;vertical-align:middle;padding-right:16px}.logo{display:block;width:90px;height:auto;object-fit:contain;margin:0}.brand{display:table-cell;text-align:left;vertical-align:middle}.store{font-size:17px;font-weight:800;color:#0b3f88}' +
    '.company{font-size:12px;font-weight:700;margin:3px 0}.muted{color:#4b5563;line-height:1.5}' +
    'h1{font-size:16px;margin:0 0 12px;color:#0b3f88}.supplier{margin:0 0 12px;font-size:11px}' +
    '.cards{display:flex;gap:8px;margin:14px 0}.card{border:1px solid #dbe3ef;border-radius:5px;padding:9px;flex:1}' +
    '.label{display:block;color:#536174;font-size:9px;margin-bottom:5px}.value{font-size:13px;font-weight:bold}' +
    'table{width:100%;border-collapse:collapse;font-size:9px}th{background:#0b3f88;color:white;text-align:left}' +
    'th,td{padding:7px 6px;border:1px solid #d7deea}tr{page-break-inside:avoid}.num{text-align:right;white-space:nowrap}' +
    '.total-row td{background:#eef3fa;border-top:2px solid #0b3f88;padding-top:9px;padding-bottom:9px}' +
    '.signatures{display:flex;justify-content:space-between;gap:40px;margin:30px 8px 0;page-break-inside:avoid;break-inside:avoid}' +
    '.signature{width:42%;text-align:center;font-size:10px}.sign-space{height:58px}' +
    '.sign-name{font-weight:600}.empty{text-align:center;color:#64748b;padding:16px}' +
    '.invoice-totals{display:flex;flex-direction:column;align-items:stretch;width:48%;margin:12px 0 0 auto;gap:0;border-top:1.5px solid #0b3f88}' +
    '.invoice-totals div{display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:right;align-items:center;padding:6px 8px;border-bottom:1px solid #d7deea}' +
    '.invoice-totals span{color:#172033;font-size:10px;font-weight:600}.invoice-totals b{font-size:11px;white-space:nowrap}' +
    '.invoice-totals .invoice-balance{background:#eef3fa;border-bottom:2px solid #0b3f88}.invoice-totals .invoice-balance span,.invoice-totals .invoice-balance b{font-weight:800}' +
    'h2{font-size:12px;color:#0b3f88;margin:16px 0 8px;page-break-after:avoid}.foot{margin-top:16px;padding-top:8px;border-top:1px solid #dbe3ef;color:#64748b;font-size:8px}' +
    '</style></head><body><header class="head"><div class="logo-wrap"><img class="logo" src="' +
    logoDataUri +
    '" alt="Logo TB Nusantara"></div><div class="brand"><div class="company">' + SUPPLIER_HUTANG_PDF_V1.company +
    '</div><div class="store">' + SUPPLIER_HUTANG_PDF_V1.store +
    '</div><div class="muted">' + SUPPLIER_HUTANG_PDF_V1.address +
    '<br>Telepon: ' + SUPPLIER_HUTANG_PDF_V1.phone +
    ' | WhatsApp: ' + SUPPLIER_HUTANG_PDF_V1.whatsapp +
    '<br>Email: ' + SUPPLIER_HUTANG_PDF_V1.email +
    ' | Website: ' + SUPPLIER_HUTANG_PDF_V1.website +
    '</div></div></header><h1>' + model.title + '</h1>' +
    '<p class="supplier"><b>Supplier:</b> ' + supplierHutangPdfEscapeV1(model.supplier.nama) +
    ' (' + supplierHutangPdfEscapeV1(model.supplier.kode) + ')<br><b>Dicetak:</b> ' +
    supplierHutangPdfEscapeV1(model.generatedAt) + '</p>' +
    (model.singleInvoice ? invoiceMeta + invoiceItemsTable :
    '<table><thead><tr><th>Nomor Nota</th><th>Tanggal</th><th>Umur</th><th>Aging</th><th>Total Nota</th><th>Sisa Hutang</th></tr></thead><tbody>' +
    rowsHtml + '</tbody><tfoot><tr class="total-row"><td colspan="4"><b>TOTAL (' + model.summary.count + ' nota)</b></td>' +
    '<td class="num"><b>' + supplierHutangPdfMoneyV1(model.summary.totalNota) + '</b></td>' +
    '<td class="num"><b>' + supplierHutangPdfMoneyV1(model.summary.totalHutang) + '</b></td></tr></tfoot></table>') +
    (model.singleInvoice ? '' :
    '<div class="invoice-totals"><div><span>Total Nota</span><b>' + supplierHutangPdfMoneyV1(model.summary.totalNota) +
    '</b></div><div><span>Bayar</span><b>' + supplierHutangPdfMoneyV1(Math.max(0, model.summary.totalNota - model.summary.totalHutang)) +
    '</b></div><div class="invoice-balance"><span>Sisa Hutang</span><b>' + supplierHutangPdfMoneyV1(model.summary.totalHutang) +
    '</b></div></div>') +
    '<section class="signatures"><div class="signature"><div>Supplier / Penerima</div><div class="sign-space"></div><div class="sign-name">(________________________)</div></div>' +
    '<div class="signature"><div>TB Nusantara</div><div class="sign-space"></div><div class="sign-name">(________________________)</div></div></section>' +
    '<footer class="foot">Dokumen laporan yang dihasilkan SID Retail; bukan pengganti faktur asli supplier.</footer></body></html>';
}

function supplierHutangPdfGetLogoDataUriV1() {
  // Do not cache the base64 data URI: CacheService has a per-value size limit,
  // and a legitimate company logo may exceed that limit. Fetch the small asset
  // for each PDF request instead of failing with "Argument too large: value".
  var response = UrlFetchApp.fetch(SUPPLIER_HUTANG_PDF_V1.logoUrl, {
    muteHttpExceptions: true,
    followRedirects: true
  });
  if (response.getResponseCode() !== 200) {
    throw new Error('Logo PDF TB Nusantara belum tersedia pada aset GitHub branch ui/ux-polish-v3. HTTP ' +
      response.getResponseCode() + '. PDF dibatalkan agar kop tidak kehilangan logo.');
  }
  var blob = response.getBlob();
  var contentType = String(blob.getContentType() || 'image/png').toLowerCase();
  if (contentType.indexOf('image/') !== 0) {
    throw new Error('Aset logo PDF tidak dikembalikan sebagai file gambar.');
  }
  return 'data:' + contentType + ';base64,' +
    Utilities.base64Encode(blob.getBytes());
}

function supplierHutangPdfRenderV1(html, filename) {
  var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(filename);
  var bytes = blob.getBytes();
  var base64 = Utilities.base64Encode(bytes);
  if (!base64 || bytes.length < 100) throw new Error('Generator PDF supplier menghasilkan dokumen kosong.');
  var pdfText = Utilities.newBlob(bytes).getDataAsString();
  if (bytes[0] !== 37 || bytes[1] !== 80 || bytes[2] !== 68 ||
      bytes[3] !== 70 || bytes[4] !== 45 ||
      pdfText.lastIndexOf('%%EOF') < 0 || pdfText.lastIndexOf('startxref') < 0) {
    throw new Error('Validasi internal PDF supplier gagal (header/startxref/EOF).');
  }
  return {
    status: 'success',
    filename: filename,
    mime_type: 'application/pdf',
    pdf_base64: base64,
    size_bytes: bytes.length,
    source_contract: 'pembelian.hutang; outstanding supplier only',
    invoice_count: (html.match(/<tr><td>/g) || []).length
  };
}


function supplierHutangPdfNumberV1(value) {
  return Number(value || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 0, maximumFractionDigits: 3
  });
}

function supplierHutangPdfMoneyV1(value) {
  return 'Rp ' + Number(value || 0).toLocaleString('id-ID', {
    minimumFractionDigits: 0, maximumFractionDigits: 2
  });
}

function supplierHutangPdfEscapeV1(value) {
  return String(value == null ? '' : value).replace(/&/g, '&amp;')
    .replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function supplierHutangPdfSafeFilenameV1(value) {
  return String(value || '').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'supplier';
}

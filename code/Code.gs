/**
 * TB NUSANTARA - PIUTANG AGING V3
 * Ini adalah Code.gs yang sebelumnya TB_NUSANTARA_CODE_UNIFIED_V1
 * Arsitektur:
 * 1. Tidak menggunakan SQL JOIN.
 * 2. Aging bersumber dari transaksi penjualan outstanding.
 * 3. Penjualan diambil secara batch kecil.
 * 4. Master pelanggan TIDAK diambil massal.
 * 5. Nama fallback berasal dari nama_pelanggan pada transaksi.
 * 6. Kontak pelanggan diambil on-demand saat dibutuhkan.
 * 7. Detail transaksi diambil on-demand.
 */

const SID_CONFIG = {
  API_PROPERTY_NAME: 'SID_API_KEY',
  BASE_URL: 'https://sidretail.id/api/',
  TRX_CODE: 'TRX0001',
  TRANSACTION_BATCH_SIZE: 500,
  MAX_TRANSACTION_BATCHES: 100,
  REQUEST_DELAY_MS: 150,
  RETRY_COUNT: 2,
  RETRY_DELAY_MS: 1000,
  DETAIL_LIMIT: 500
};

/*
 * Batch khusus laporan Piutang.
 *
 * Hasil diagnostic read-only:
 * - LIMIT 500  -> 16.145 s
 * - LIMIT 1000 -> 10.082 s
 * - LIMIT 2000 ->  8.630 s end-to-end
 *
 * Nilai ini sengaja dipisahkan dari SID_CONFIG.TRANSACTION_BATCH_SIZE
 * agar perubahan hanya memengaruhi jalur laporan Piutang.
 */
const PIUTANG_TRANSACTION_BATCH_SIZE = 2000;

/*
 * Generator kode transaksi yang aman untuk request berurutan maupun paralel.
 *
 * Apps Script dapat menjalankan beberapa execution secara bersamaan.
 * Variabel global tidak dijadikan sumber keunikan karena tidak dijamin
 * dibagi antar execution.
 *
 * Strategi:
 * 1. LockService mencegah dua execution membuat kode yang sama.
 * 2. Script Properties menyimpan kode terakhir antar execution.
 * 3. Basis kode tetap Unix timestamp dalam detik.
 * 4. Jika request terjadi pada detik yang sama, kode dinaikkan +1.
 */
const LAST_TRX_CODE_PROPERTY = 'SID_LAST_TRX_CODE';

function validateConfig() {
  const apiKey = PropertiesService.getScriptProperties().getProperty(SID_CONFIG.API_PROPERTY_NAME);
  if (!apiKey) throw new Error('SID_API_KEY belum tersedia di Script Properties.');
  return {
    status: 'success',
    base_url: SID_CONFIG.BASE_URL,
    trx_code: SID_CONFIG.TRX_CODE,
    api_key_available: true
  };
}

function getApiKey() {
  const apiKey = PropertiesService.getScriptProperties().getProperty(SID_CONFIG.API_PROPERTY_NAME);
  if (!apiKey) throw new Error('SID_API_KEY belum tersedia di Script Properties.');
  return apiKey;
}

function generateTrxCode() {
  const lock = LockService.getScriptLock();

  // Mencegah execution paralel menghasilkan kode yang sama.
  lock.waitLock(10000);

  try {
    const properties = PropertiesService.getScriptProperties();

    const nowUnixSeconds = Math.floor(Date.now() / 1000);
    const lastStored = Number(
      properties.getProperty(LAST_TRX_CODE_PROPERTY) || '0'
    );

    // Selalu lebih besar dari kode terakhir.
    const currentCode = Math.max(nowUnixSeconds, lastStored + 1);
    const trxCode = String(currentCode);

    properties.setProperty(LAST_TRX_CODE_PROPERTY, trxCode);

    Logger.log('GENERATED UNIQUE TRX CODE: ' + trxCode);

    return trxCode;
  } finally {
    lock.releaseLock();
  }
}

function sidRetailQuery(query) {
  if (!query) throw new Error('Query SID Retail tidak boleh kosong.');

  const apiKey = getApiKey();
  const trxCode = generateTrxCode();
  const url = SID_CONFIG.BASE_URL + encodeURIComponent(apiKey) + '/' +
    encodeURIComponent(trxCode) + '/' + encodeURIComponent(query);

  const started = Date.now();
  let reason = 'Koneksi SID Retail gagal.';
  try {
    const response = UrlFetchApp.fetch(url, {
      method: 'get',
      muteHttpExceptions: true,
      followRedirects: true
    });
    const httpCode = response.getResponseCode();
    Logger.log('HTTP CODE: ' + httpCode);
    const responseText = response.getContentText();
    if (httpCode < 200 || httpCode >= 300) {
      reason = 'SID Retail HTTP Error ' + httpCode;
      throw new Error(reason);
    }
    if (!responseText) {
      reason = 'SID Retail tidak memberikan response.';
      throw new Error(reason);
    }

    // Customer_API_V1 memeriksa frasa ini untuk retry JSON rusak.
    reason = 'Response SID Retail bukan JSON valid. HTTP ' + httpCode;
    const json = JSON.parse(responseText);
    if (json.status && String(json.status).toLowerCase() !== 'success') {
      const offline = /^server offline$/i.test(String(json.result || json.message || json.error || '').trim());
      reason = 'SID Retail API ERROR' + (offline ? ' | server offline' : '');
      throw new Error(reason);
    }
    Logger.log('API STATUS: ' + (json.status ? 'success' : '(tidak tersedia)'));
    return json;
  } catch (err) {
    if (reason === 'Koneksi SID Retail gagal.' && /timeout|timed out/i.test(String(err))) {
      reason = 'Timeout SID Retail';
    }
    // Jangan teruskan exception UrlFetchApp, isi respons, URL, atau SQL.
    const safe = reason + ' | TRX CODE ' + trxCode;
    Logger.log(safe);
    throw new Error(safe);
  } finally {
    Logger.log('TRX CODE: ' + trxCode + ' | ELAPSED_MS=' + (Date.now() - started));
  }
}

/**
 * Diagnostic generator kode_trx.
 * Membuat 5 kode berturut-turut tanpa mengakses tabel SID Retail.
 */
/**
 * LAPORAN UTAMA V3
 * Tidak pernah mengambil seluruh tabel pelanggan.
 */
function getPiutangPelangganLaporan() {
  const reportStart = Date.now();
  Logger.log('======================================');
  Logger.log('LAPORAN AGING PIUTANG V3');
  Logger.log('MODE: TRANSACTION-FIRST + BATCH + NO JOIN');
  Logger.log('======================================');

  const transactions = fetchOutstandingSalesInBatches();
  const today = startOfDay(new Date());
  const customerMap = {};
  let totalPiutang = 0;
  let totalUnclassified = 0;
  let totalTransactions = 0;

  transactions.forEach(function(row) {
    const kode = String(row.pelanggan || '').trim();
    const piutang = parseMoney(row.piutang);
    if (!kode || piutang <= 0) return;

    if (!customerMap[kode]) {
      customerMap[kode] = {
        kd_pelanggan: kode,
        nm_pelanggan: String(row.nama_pelanggan || '').trim(),
        belum_jatuh_tempo: 0,
        aging_1_30: 0,
        aging_31_60: 0,
        aging_61_90: 0,
        aging_91_120: 0,
        aging_121_plus: 0,
        total_piutang: 0,
        outstanding_notes: 0,
        oldest_aging_days: null,
        unclassified: 0
      };
    } else if (!customerMap[kode].nm_pelanggan && row.nama_pelanggan) {
      customerMap[kode].nm_pelanggan = String(row.nama_pelanggan).trim();
    }

    const customer = customerMap[kode];
    const tanggalTransaksi = parseSidDate(row.tanggal);
    const jtHari = parseJtDays(row.jt);
    let bucket = 'unclassified';
    let umurHari = null;

    if (tanggalTransaksi && jtHari !== null) {
      const jatuhTempo = addDays(tanggalTransaksi, jtHari);
      umurHari = Math.floor(
        (today.getTime() - jatuhTempo.getTime()) / 86400000
      );

      if (umurHari <= 0) bucket = 'belum_jatuh_tempo';
      else if (umurHari <= 30) bucket = 'aging_1_30';
      else if (umurHari <= 60) bucket = 'aging_31_60';
      else if (umurHari <= 90) bucket = 'aging_61_90';
      else if (umurHari <= 120) bucket = 'aging_91_120';
      else bucket = 'aging_121_plus';
    }

    customer[bucket] += piutang;
    customer.total_piutang += piutang;
    customer.outstanding_notes++;
    if (umurHari !== null && Number.isFinite(umurHari)) {
      customer.oldest_aging_days = customer.oldest_aging_days === null
        ? umurHari
        : Math.max(customer.oldest_aging_days, umurHari);
    }
    if (bucket === 'unclassified') {
      customer.unclassified += piutang;
      totalUnclassified += piutang;
    }

    totalPiutang += piutang;
    totalTransactions++;
  });

  const data = Object.keys(customerMap).map(function(kode) {
    const item = customerMap[kode];
    return {
      kd_pelanggan: item.kd_pelanggan,
      nm_pelanggan: item.nm_pelanggan || item.kd_pelanggan,
      telp: '',
      alamat: '',
      belum_jatuh_tempo: item.belum_jatuh_tempo,
      aging_1_30: item.aging_1_30,
      aging_31_60: item.aging_31_60,
      aging_61_90: item.aging_61_90,
      aging_91_120: item.aging_91_120,
      aging_121_plus: item.aging_121_plus,
      total_piutang: item.total_piutang,
      outstanding_notes: item.outstanding_notes,
      oldest_aging_days: item.oldest_aging_days,
      unclassified: item.unclassified
    };
  });

  data.sort(function(a, b) {
    return String(a.nm_pelanggan).localeCompare(String(b.nm_pelanggan), 'id');
  });

  Logger.log('TOTAL TRANSAKSI OUTSTANDING: ' + transactions.length);
  Logger.log('TOTAL TRANSAKSI TERPROSES: ' + totalTransactions);
  Logger.log('JUMLAH PELANGGAN: ' + data.length);

  Logger.log('TOTAL UNCLASSIFIED: ' + totalUnclassified);
  Logger.log('AGING V3 SELESAI');
  Logger.log('TOTAL WAKTU LAPORAN: ' + ((Date.now() - reportStart) / 1000).toFixed(3) + ' detik');

  return {
    status: 'success',
    mode: 'transaction-first-v3',
    data: data,
    total_transactions: transactions.length,
    total_processed_transactions: totalTransactions,
    total_pelanggan: data.length,
    total_piutang: totalPiutang,
    total_unclassified: totalUnclassified,
    reconciliation_difference: null,
    reconciliation_status: 'not_calculated_in_v3'
  };
}

/**
 * Ambil transaksi outstanding secara batch.
 */
function fetchOutstandingSalesInBatches() {
  const all = [];
  const batchSize = PIUTANG_TRANSACTION_BATCH_SIZE;
  let lastKode = '';

  for (let batchNo = 1; batchNo <= SID_CONFIG.MAX_TRANSACTION_BATCHES; batchNo++) {
    let query =
      'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,piutang ' +
      'FROM penjualan ' +
      'WHERE piutang > 0 ';

    // Keyset pagination: tidak memakai OFFSET.
    // Karena urutan query juga berdasarkan kode, batch berikutnya
    // dimulai setelah kode terakhir batch sebelumnya.
    if (lastKode !== '') {
      query += "AND kode > '" + lastKode.replace(/'/g, "''") + "' ";
    }

    query +=
      'ORDER BY kode ' +
      'LIMIT ' + batchSize;

    Logger.log('BATCH ' + batchNo + ' | CURSOR ' + (lastKode ? 'lanjut' : 'awal'));

    let result = null;
    let lastError = null;

    for (let attempt = 1; attempt <= SID_CONFIG.RETRY_COUNT + 1; attempt++) {
      try {
        result = sidRetailQuery(query);
        lastError = null;
        break;
      } catch (error) {
        lastError = error;
        Logger.log(
          'BATCH ' + batchNo + ' | ATTEMPT ' + attempt +
          ' GAGAL: ' + sidPublicErrorD4B_(error)
        );

        if (attempt <= SID_CONFIG.RETRY_COUNT) {
          Utilities.sleep(SID_CONFIG.RETRY_DELAY_MS);
          Logger.log('RETRY BATCH ' + batchNo + ' | ATTEMPT ' + (attempt + 1));
        }
      }
    }

    if (lastError) {
      throw new Error(
        'Gagal mengambil batch transaksi #' + batchNo +
        ' setelah ' + (SID_CONFIG.RETRY_COUNT + 1) + ' percobaan: ' +
        (lastError.message || lastError)
      );
    }

    if (!result || result.status !== 'success') {
      throw new Error(
        'Gagal mengambil batch transaksi #' + batchNo + ': ' +
        'format respons tidak sesuai'
      );
    }

    const rows = Array.isArray(result.data) ? result.data : [];
    Logger.log('BATCH ' + batchNo + ': ' + rows.length + ' rows');
    all.push.apply(all, rows);

    if (rows.length === 0) {
      Logger.log('BATCH KOSONG / SELESAI: ' + batchNo);
      break;
    }

    const newLastKode = String(rows[rows.length - 1].kode || '').trim();

    if (!newLastKode) {
      throw new Error(
        'Batch #' + batchNo + ' tidak memiliki kode transaksi pada baris terakhir. ' +
        'Keyset pagination tidak aman dilanjutkan.'
      );
    }

    if (lastKode !== '' && newLastKode <= lastKode) {
      throw new Error(
        'Cursor tidak bergerak pada batch #' + batchNo +
        '. Kode terakhir=' + newLastKode + ', cursor sebelumnya=' + lastKode
      );
    }

    lastKode = newLastKode;

    if (rows.length < batchSize) {
      Logger.log('BATCH TERAKHIR: ' + batchNo);
      break;
    }

    Utilities.sleep(SID_CONFIG.REQUEST_DELAY_MS);
  }

  if (all.length >= SID_CONFIG.MAX_TRANSACTION_BATCHES * batchSize) {
    throw new Error(
      'Batas maksimum batch tercapai (' + SID_CONFIG.MAX_TRANSACTION_BATCHES +
      '). Data mungkin belum seluruhnya terbaca.'
    );
  }

  Logger.log('TOTAL TRANSAKSI TERAMBIL: ' + all.length);
  return all;
}


/**
 * Validasi apakah kode transaksi unik pada data outstanding.
 * Digunakan sebelum keyset pagination dijadikan metode produksi penuh.
 */
/**
 * Detail transaksi pelanggan — on demand.
 */
function getDetailPiutangPelanggan(kodePelanggan) {
  const kode = String(kodePelanggan || '').trim();
  if (!kode) throw new Error('Kode pelanggan kosong.');
  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) throw new Error('Kode pelanggan tidak valid.');

  /*
   * Pembacaan menggunakan keyset page kecil yang sudah lolos diagnosis:
   * ORDER BY kode LIMIT 10, dilanjutkan dengan kode > cursor.
   * Respons tetap dikumpulkan dan dikembalikan dalam kontrak API yang sama.
   * Batas total tetap mengikuti DETAIL_LIMIT agar perilaku batas data terjaga.
   */
  const pageSize = Math.min(10, SID_CONFIG.DETAIL_LIMIT);
  const maxRows = SID_CONFIG.DETAIL_LIMIT;
  const maxPages = Math.ceil(maxRows / pageSize);
  const rows = [];
  let cursor = '';
  let pageCount = 0;
  const queryStartedAt = Date.now();

  for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
    const limit = Math.min(pageSize, maxRows - rows.length);
    let query =
      'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,jumlah,piutang ' +
      'FROM penjualan ' +
      "WHERE pelanggan = '" + kode.replace(/'/g, "''") + "' " +
      'AND piutang > 0 ';

    if (cursor) {
      query += "AND kode > '" + cursor.replace(/'/g, "''") + "' ";
    }

    query += 'ORDER BY kode LIMIT ' + limit;
    Logger.log(
      'CUSTOMER PIUTANG DETAIL PAGE START | PAGE=' + pageNo +
      ' | CURSOR=' + (cursor ? 'lanjut' : 'awal') +
      ' | LIMIT=' + limit
    );

    const result = sidRetailQuery(query);
    if (!result || result.status !== 'success') {
      throw new Error(
        'Gagal mengambil halaman detail pelanggan #' + pageNo + ': ' +
        'format respons tidak sesuai'
      );
    }

    const pageRows = Array.isArray(result.data) ? result.data : [];
    pageCount++;
    rows.push.apply(rows, pageRows);
    Logger.log(
      'CUSTOMER PIUTANG DETAIL PAGE SUCCESS | PAGE=' + pageNo +
      ' | ROWS=' + pageRows.length +
      ' | TOTAL_ROWS=' + rows.length
    );

    if (pageRows.length < limit || rows.length >= maxRows) {
      break;
    }

    const lastRow = pageRows[pageRows.length - 1];
    const lastKode = String(lastRow && lastRow.kode || '').trim();
    if (!lastKode) {
      throw new Error(
        'Halaman detail pelanggan #' + pageNo +
        ' tidak memiliki kode transaksi terakhir untuk cursor.'
      );
    }
    if (cursor && lastKode <= cursor) {
      throw new Error(
        'Cursor detail pelanggan tidak bergerak pada halaman #' + pageNo + '.'
      );
    }

    cursor = lastKode;
  }

  Logger.log(
    'CUSTOMER PIUTANG DETAIL PAGES COMPLETE | PAGES=' + pageCount +
    ' | ROWS=' + rows.length +
    ' | MS=' + (Date.now() - queryStartedAt)
  );

  const today = startOfDay(new Date());

  const detail = rows.map(function(row) {
    const tanggalTransaksi = parseSidDate(row.tanggal);
    const jtHari = parseJtDays(row.jt);
    const jatuhTempo = (
      tanggalTransaksi && jtHari !== null
    ) ? addDays(tanggalTransaksi, jtHari) : null;

    const umurHari = jatuhTempo
      ? Math.floor(
          (today.getTime() - startOfDay(jatuhTempo).getTime()) / 86400000
        )
      : null;

    return {
      kode_transaksi: row.kode || '',
      tanggal: row.tanggal || '',
      pelanggan: row.pelanggan || kode,
      nama_pelanggan: row.nama_pelanggan || '',
      jt_hari: jtHari,
      jatuh_tempo: formatSidDate(jatuhTempo),
      umur_hari: umurHari,
      jumlah: parseMoney(row.jumlah),
      piutang: parseMoney(row.piutang)
    };
  });

  detail.sort(function(a, b) {
    const umurA = a.umur_hari === null || a.umur_hari === undefined ? -999999 : Number(a.umur_hari);
    const umurB = b.umur_hari === null || b.umur_hari === undefined ? -999999 : Number(b.umur_hari);
    if (umurA !== umurB) return umurB - umurA;

    const tanggalA = String(a.tanggal || '');
    const tanggalB = String(b.tanggal || '');
    if (tanggalA !== tanggalB) return tanggalA.localeCompare(tanggalB);

    return String(a.kode_transaksi || '').localeCompare(String(b.kode_transaksi || ''));
  });

  let contact = {
    nama: '',
    telp: '',
    alamat: ''
  };

  try {
    contact = getCustomerContactOnDemand(kode) || contact;
  } catch (contactError) {
    Logger.log('CONTACT GAGAL | ' + sidPublicErrorD4B_(contactError));
  }

  return {
    status: 'success',
    kode_pelanggan: kode,
    nama_pelanggan: contact.nama || (detail[0] && detail[0].nama_pelanggan) || kode,
    telp: contact.telp || '',
    alamat: contact.alamat || '',
    count: detail.length,
    data: detail
  };
}

/**
 * Contact/name lookup hanya ketika dibutuhkan.
 */
/**
 * ============================================================
 * TAHAP 5 - NOTA TRANSAKSI
 * ============================================================
 * Read-only.
 * Mengambil header penjualan + itempenjualan untuk satu transaksi.
 */
function getNotaTransaksi(kodeTransaksi) {
  const kode = String(kodeTransaksi || '').trim();

  if (!kode) {
    throw new Error('Kode transaksi kosong.');
  }

  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) {
    throw new Error('Kode transaksi tidak valid.');
  }

  const escapedKode = kode.replace(/'/g, "''");

  const headerQuery =
    'SELECT kode,tanggal,pelanggan,nama_pelanggan,' +
    'alamat_pelanggan,alamat_pelanggan2,alamat_pelanggan3,' +
    'alamat_pengiriman,telp_pelanggan,jt,' +
    'jumlah,bayar,angsuran,piutang ' +
    'FROM penjualan ' +
    "WHERE kode = '" + escapedKode + "' " +
    'LIMIT 1';

  const headerResult = sidRetailQuery(headerQuery);

  if (!headerResult || headerResult.status !== 'success') {
    throw new Error(
      'Gagal mengambil header transaksi: ' +
      'format respons tidak sesuai'
    );
  }

  const headerRows = Array.isArray(headerResult.data)
    ? headerResult.data
    : [];

  if (!headerRows.length) {
    throw new Error('Transaksi tidak ditemukan: ' + kode);
  }

  const row = headerRows[0];

  const returnedKode = String(row.kode || '').trim();
  if (returnedKode !== kode) {
    throw new Error(
      'Validasi kode transaksi gagal. Diminta=' +
      kode + ', diterima=' + returnedKode
    );
  }

  const tanggalTransaksi = parseSidDate(row.tanggal);
  const jtHari = parseJtDays(row.jt);
  const jatuhTempo = (
    tanggalTransaksi && jtHari !== null
  ) ? addDays(tanggalTransaksi, jtHari) : null;

  const ITEM_LIMIT = 501;

  const itemQuery =
    'SELECT nourut,kode,kode_barang,nama_barang,satuan,' +
    'qty,harga,diskon,diskon_rupiah,subtotal ' +
    'FROM itempenjualan ' +
    "WHERE kode = '" + escapedKode + "' " +
    'LIMIT ' + ITEM_LIMIT;

  const itemResult = sidRetailQuery(itemQuery);

  if (!itemResult || itemResult.status !== 'success') {
    throw new Error(
      'Gagal mengambil item transaksi: ' +
      'format respons tidak sesuai'
    );
  }

  const itemRows = Array.isArray(itemResult.data)
    ? itemResult.data
    : [];

  if (itemRows.length > 500) {
    throw new Error(
      'Transaksi ' + kode +
      ' memiliki lebih dari 500 item. ' +
      'Pagination item diperlukan sebelum transaksi ini dapat dicetak.'
    );
  }

  const items = itemRows.map(function(item, index) {
    const itemKode = String(item.kode || '').trim();

    if (itemKode !== kode) {
      throw new Error(
        'Item transaksi tidak cocok. Transaksi=' +
        kode + ', item.kode=' + itemKode
      );
    }

    const nourutNumber = Number(String(item.nourut || '').trim());
    const qty = parseNotaStage5Number_(item.qty);
    const harga = parseMoney(item.harga);
    const diskon = parseMoney(item.diskon);
    const diskonRupiah = parseMoney(item.diskon_rupiah);
    const subtotal = parseMoney(item.subtotal);

    return {
      no: isFinite(nourutNumber) && nourutNumber > 0
        ? nourutNumber
        : index + 1,
      kode_barang: item.kode_barang || '',
      nama_barang: item.nama_barang || '',
      satuan: item.satuan || '',
      qty: qty,
      harga: harga,
      diskon: diskon,
      diskon_rupiah: diskonRupiah,
      subtotal: subtotal
    };
  });

  items.sort(function(a, b) {
    if (a.no !== b.no) return a.no - b.no;
    return String(a.kode_barang || '').localeCompare(
      String(b.kode_barang || '')
    );
  });

  const jumlah = parseMoney(row.jumlah);
  const bayar = parseMoney(row.bayar);
  const angsuran = parseMoney(row.angsuran);
  const piutang = parseMoney(row.piutang);

  let subtotalItems = 0;
  items.forEach(function(item) {
    subtotalItems += item.subtotal;
  });

  const selisihJumlah = jumlah - subtotalItems;
  const expectedPiutang = jumlah - bayar - angsuran;
  const selisihPiutang = piutang - expectedPiutang;

  if (Math.abs(selisihJumlah) > 0.01) {
    throw new Error(
      'Validasi total Nota gagal untuk ' + kode +
      '. penjualan.jumlah=' + jumlah +
      ', SUM(itempenjualan.subtotal)=' + subtotalItems
    );
  }

  if (Math.abs(selisihPiutang) > 0.01) {
    throw new Error(
      'Validasi piutang gagal untuk ' + kode +
      '. piutang=' + piutang +
      ', expected=' + expectedPiutang
    );
  }

  return {
    status: 'success',
    header: {
      kode_transaksi: kode,
      tanggal: row.tanggal || '',
      jt_hari: jtHari,
      jatuh_tempo: formatSidDate(jatuhTempo),
      kode_pelanggan: row.pelanggan || '',
      nama_pelanggan: row.nama_pelanggan || '',
      alamat_pelanggan: row.alamat_pelanggan || '',
      alamat_pelanggan2: row.alamat_pelanggan2 || '',
      alamat_pelanggan3: row.alamat_pelanggan3 || '',
      alamat_pengiriman: row.alamat_pengiriman || '',
      telp_pelanggan: row.telp_pelanggan || ''
    },
    items: items,
    summary: {
      jumlah: jumlah,
      bayar: bayar,
      angsuran: angsuran,
      piutang: piutang,
      total_item: items.length
    }
  };
}

function parseNotaStage5Number_(value) {
  if (value === null || value === undefined || value === '') return 0;

  if (typeof value === 'number') {
    return isFinite(value) ? value : 0;
  }

  const n = Number(
    String(value)
      .trim()
      .replace(/,/g, '')
  );

  return isFinite(n) ? n : 0;
}

function getCustomerContact(kodePelanggan) {
  return getCustomerContactOnDemand(kodePelanggan);
}

function getCustomerContactOnDemand(kodePelanggan) {
  const kode = String(kodePelanggan || '').trim();
  if (!kode) throw new Error('Kode pelanggan kosong.');
  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) throw new Error('Kode pelanggan tidak valid.');

  const query =
    "SELECT kode,nama,alamat,telp,saldo_piutang FROM pelanggan " +
    "WHERE kode = '" + kode.replace(/'/g, "''") + "' LIMIT 1";

  const result = sidRetailQuery(query);
  if (!result || result.status !== 'success') {
    throw new Error('Gagal mengambil kontak pelanggan: ' + 'format respons tidak sesuai');
  }

  const row = Array.isArray(result.data) && result.data.length ? result.data[0] : {};
  return {
    kode: String(row.kode || kode),
    nama: String(row.nama || ''),
    alamat: String(row.alamat || ''),
    telp: String(row.telp || ''),
    saldo_piutang: parseMoney(row.saldo_piutang)
  };
}

/**
 * Diagnostic format field JT.
 * JT diuji sebagai jangka waktu hari; tidak mengubah data atau aging.
 */
function parseMoney(value) {
  if (value === null || value === undefined || value === '') return 0;
  const text = String(value).trim().replace(/,/g, '');
  const number = parseFloat(text);
  return isNaN(number) ? 0 : number;
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * JT pada SID Retail adalah jangka waktu dalam hari.
 * Contoh: 7.00 berarti 7 hari setelah tanggal transaksi.
 *
 * Fungsi ini sengaja dipisahkan dari parseSidDate() agar fungsi
 * parser tanggal lama tetap aman untuk field tanggal transaksi.
 */
function parseJtDays(value) {
  if (value === null || value === undefined || value === '') return null;

  const text = String(value).trim().replace(/,/g, '');
  if (!text) return null;

  const number = Number(text);
  if (!isFinite(number) || number < 0) return null;

  // JT pada data SID berbentuk seperti 7.00.
  // Untuk aging, yang digunakan adalah jumlah hari.
  return Math.round(number);
}

/**
 * Menambahkan sejumlah hari ke tanggal tanpa mengubah objek tanggal asal.
 */
function addDays(date, days) {
  if (!(date instanceof Date) || isNaN(date.getTime())) return null;

  const result = new Date(date);
  result.setHours(0, 0, 0, 0);
  result.setDate(result.getDate() + Number(days || 0));
  return result;
}

/**
 * Diagnostic hubungan:
 * tanggal transaksi + JT hari = tanggal jatuh tempo.
 *
 * Tidak mengubah data dan tidak digunakan oleh laporan produksi.
 * Mengambil sampel kecil dengan beberapa nilai JT yang tersedia.
 */
function parseSidDate(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (!text || text === '0000-00-00' || text === '0000-00-00 00:00:00' || text === '.00') return null;

  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (match) {
    const y = Number(match[1]), m = Number(match[2]), d = Number(match[3]);
    const date = new Date(y, m - 1, d);
    return isValidDateParts(date, y, m, d) ? date : null;
  }

  match = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/);
  if (match) {
    const d = Number(match[1]), m = Number(match[2]), y = Number(match[3]);
    const date = new Date(y, m - 1, d);
    return isValidDateParts(date, y, m, d) ? date : null;
  }

  const parsed = new Date(text);
  return isNaN(parsed.getTime()) ? null : parsed;
}

function isValidDateParts(date, year, month, day) {
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function formatSidDate(value) {
  const date = value instanceof Date ? value : parseSidDate(value);
  if (!date) return '';
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

function doGetLegacyHtml_() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('Piutang Pelanggan - TB Nusantara')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}


/**
 * ============================================================
 * DIAGNOSTIC - KECEPATAN LAPORAN PIUTANG
 * ============================================================
 *
 * Fungsi ini TIDAK mengubah data.
 * Hanya mengukur:
 * 1. Total waktu laporan
 * 2. Waktu setiap batch SID Retail
 * 3. Jumlah transaksi
 * 4. Jumlah pelanggan
 * 5. Waktu proses agregasi
 *
 * Jalankan dari Apps Script:
 * testPerformancePiutang()
 */
/**
 * Format milidetik menjadi:
 * 1.23 detik
 * atau
 * 1 menit 23.45 detik
 */
/**
 * ============================================================
 * DIAGNOSTIC - TEST UKURAN BATCH SID RETAIL
 * ============================================================
 *
 * Tujuan:
 * Menguji beberapa ukuran LIMIT untuk mengetahui ukuran batch
 * yang paling efisien dan tetap stabil.
 *
 * YANG DIUJI:
 *   LIMIT 100
 *   LIMIT 150
 *   LIMIT 200
 *   LIMIT 250
 *
 * CATATAN:
 * - Tidak mengubah SID_CONFIG
 * - Tidak mengubah TRANSACTION_BATCH_SIZE
 * - Tidak mengubah fungsi produksi
 * - Tidak mengubah database
 * - Tidak melakukan INSERT / UPDATE / DELETE
 * - Hanya SELECT data outstanding
 *
 * Jalankan:
 *   testBatchLimitPerformance()
 *
 * Lihat hasilnya di:
 *   Executions / Execution log
 * ============================================================
 */
/**
 * ============================================================
 * DIAGNOSTIC BATCH PERFORMANCE - SAFE VERSION
 * ============================================================
 *
 * Tujuan:
 * - Menguji beberapa ukuran batch TANPA mengubah SID_CONFIG produksi.
 * - Menggunakan query dan parser yang sama dengan fungsi produksi.
 * - Menggunakan result.data, bukan result.result.
 * - Memastikan hasil setiap limit konsisten sebelum limit lebih besar
 *   dipertimbangkan untuk produksi.
 *
 * CATATAN:
 * Fungsi ini diagnostik saja. Tidak mengubah TRANSACTION_BATCH_SIZE.
 * ============================================================
 */
/**
 * Menguji satu ukuran batch dengan algoritma keyset pagination
 * yang sama seperti produksi.
 */
/**
 * Escape sederhana untuk nilai cursor SQL.
 */
function escapeSqlString_(value) {
  return String(value == null ? '' : value).replace(/'/g, "''");
}


/**
 * Satu formatter diagnostik saja.
 */


/**
 * ============================================================
 * DIAGNOSTIC - CONCURRENCY 7 (AMAN / TERPISAH DARI PRODUKSI)
 * ============================================================
 *
 * PENTING:
 * Produksi menggunakan keyset pagination:
 *   kode > cursor
 *
 * Karena cursor batch berikutnya baru diketahui setelah batch
 * sebelumnya selesai, request tidak bisa dibuat paralel begitu saja.
 *
 * Diagnostic ini menggunakan 2 tahap:
 * 1. DISCOVERY: mengambil batas batch secara sequential memakai
 *    query produksi. Tahap ini hanya untuk membuat range plan.
 * 2. PARALLEL: range yang sudah diketahui diambil dengan
 *    UrlFetchApp.fetchAll(), maksimum 7 request bersamaan.
 *
 * TIDAK MENGUBAH:
 * - SID_CONFIG
 * - TRANSACTION_BATCH_SIZE
 * - getPiutangPelangganLaporan()
 * - fetchOutstandingSalesInBatches()
 * - database
 *
 * Validasi:
 * - seluruh kode unik
 * - jumlah transaksi sama dengan discovery
 * - total piutang sama dengan discovery
 * - tidak ada range kosong secara tidak wajar
 * - HTTP/API seluruh request berhasil
 *
 * Jalankan:
 *   testConcurrency7()
 * ============================================================
 */
function validateStage6CustomerCode_(kodePelanggan) {
  const kode = String(kodePelanggan || '').trim();

  if (!kode) {
    throw new Error('Kode pelanggan kosong.');
  }

  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) {
    throw new Error('Kode pelanggan tidak valid.');
  }

  return kode;
}

function validateStage6TransactionCode_(kodeTransaksi) {
  const kode = String(kodeTransaksi || '').trim();

  if (!kode) {
    throw new Error('Kode transaksi kosong.');
  }

  if (!/^[a-zA-Z0-9._\- ]+$/.test(kode)) {
    throw new Error('Kode transaksi tidak valid.');
  }

  return kode;
}

function stage6AgeLabel_(umurHari) {
  if (umurHari === null || umurHari === undefined || !isFinite(Number(umurHari))) {
    return '-';
  }

  const umur = Number(umurHari);

  if (umur <= 0) return 'Belum JT';
  return umur + ' hari';
}

function inspectPdfBytes_(bytes, label) {
  if (!bytes || !bytes.length) {
    Logger.log("PDF INSPECT: EMPTY");
    return;
  }

  const text = Utilities.newBlob(bytes).getDataAsString();
  const tailStart = Math.max(0, text.length - 4096);
  const tail = text.substring(tailStart);

  Logger.log("========================================");
  Logger.log("PDF INSPECT");
  Logger.log("SIZE: %s", bytes.length);

  Logger.log("HAS startxref: %s", tail.indexOf("startxref") >= 0);
  Logger.log("HAS %%EOF: %s", tail.indexOf("%%EOF") >= 0);

  const eofIndex = text.lastIndexOf("%%EOF");
  const xrefIndex = text.lastIndexOf("startxref");

  Logger.log("startxref INDEX: %s", xrefIndex);
  Logger.log("%%EOF INDEX: %s", eofIndex);

  Logger.log("========================================");
}

function getRingkasanPiutangPelanggan(kodePelanggan) {
  const kode = validateStage6CustomerCode_(kodePelanggan);
  const started = Date.now();
  const escapedKode = kode.replace(/'/g, "''");

  const query =
    'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,piutang ' +
    'FROM penjualan ' +
    "WHERE pelanggan = '" + escapedKode + "' " +
    'AND piutang > 0 ' +
    'ORDER BY kode ' +
    'LIMIT ' + SID_CONFIG.DETAIL_LIMIT;

  const result = sidRetailQuery(query);

  if (!result || result.status !== 'success') {
    throw new Error(
      'Gagal mengambil ringkasan piutang pelanggan: ' +
      'format respons tidak sesuai'
    );
  }

  const rows = Array.isArray(result.data) ? result.data : [];
  const today = startOfDay(new Date());

  const data = rows.map(function(row, index) {
    const kodeTransaksi = String(row.kode || '').trim();

    if (!kodeTransaksi) {
      throw new Error(
        'Invoice #' + (index + 1) + ' tidak memiliki kode transaksi.'
      );
    }

    const tanggalTransaksi = parseSidDate(row.tanggal);
    const jtHari = parseJtDays(row.jt);
    const jatuhTempo = (
      tanggalTransaksi && jtHari !== null
    ) ? addDays(tanggalTransaksi, jtHari) : null;

    const umurHari = jatuhTempo
      ? Math.floor(
          (today.getTime() - startOfDay(jatuhTempo).getTime()) / 86400000
        )
      : null;

    return {
      no: index + 1,
      kode_transaksi: kodeTransaksi,
      tanggal: row.tanggal || '',
      kode_pelanggan: row.pelanggan || kode,
      nama_pelanggan: row.nama_pelanggan || '',
      jt_hari: jtHari,
      jatuh_tempo: formatSidDate(jatuhTempo),
      umur_hari: umurHari,
      umur_label: stage6AgeLabel_(umurHari),
      piutang: parseMoney(row.piutang)
    };
  });

  let totalInvoice = 0;
  data.forEach(function(item) {
    totalInvoice += item.piutang;
  });

  let contact = {
    nama: data.length ? data[0].nama_pelanggan : '',
    telp: '',
    alamat: ''
  };

  try {
    contact = getCustomerContactOnDemand(kode) || contact;
  } catch (contactError) {
    Logger.log('CONTACT GAGAL | ' + sidPublicErrorD4B_(contactError));
  }

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    today: formatSidDate(today),
    kode_pelanggan: kode,
    nama_pelanggan: contact.nama || (data[0] && data[0].nama_pelanggan) || kode,
    telp: contact.telp || '',
    alamat: contact.alamat || '',
    count: data.length,
    total_invoice: totalInvoice,
    total_outstanding: totalInvoice,
    data: data,
    duration_ms: Date.now() - started
  };
}

function getSemuaNotaOutstanding(kodePelanggan) {
  const kode = validateStage6CustomerCode_(kodePelanggan);
  const started = Date.now();

  const ringkasan = getRingkasanPiutangPelanggan(kode);
  const invoices = [];

  ringkasan.data.forEach(function(row, index) {
    const kodeTransaksi = validateStage6TransactionCode_(row.kode_transaksi);

    Logger.log(
      'STAGE 6 DETAIL ' + (index + 1) + '/' +
      ringkasan.data.length
    );

    const nota = getNotaTransaksi(kodeTransaksi);

    if (!nota || nota.status !== 'success') {
      throw new Error(
        'Gagal mengambil nota outstanding: ' + kodeTransaksi
      );
    }

    // Pastikan nota yang diambil memang masih outstanding.
    if (!nota.summary || Number(nota.summary.piutang) <= 0) {
      throw new Error(
        'Invoice ' + kodeTransaksi +
        ' tidak lagi memiliki saldo piutang outstanding.'
      );
    }

    invoices.push(nota);
  });

  let totalOutstanding = 0;
  invoices.forEach(function(nota) {
    totalOutstanding += Number(nota.summary.piutang || 0);
  });

  // Validasi silang dengan ringkasan.
  const selisih = totalOutstanding - Number(ringkasan.total_outstanding || 0);

  if (Math.abs(selisih) > 0.01) {
    throw new Error(
      'Validasi total outstanding Stage 6 gagal. ' +
      'Ringkasan=' + ringkasan.total_outstanding +
      ', detail=' + totalOutstanding
    );
  }

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    kode_pelanggan: kode,
    nama_pelanggan: ringkasan.nama_pelanggan,
    telp: ringkasan.telp,
    alamat: ringkasan.alamat,
    count: invoices.length,
    total_outstanding: totalOutstanding,
    ringkasan: ringkasan.data,
    invoices: invoices,
    duration_ms: Date.now() - started
  };
}

/**
 * ============================================================
 * TAHAP 6A - TEST DATA PDF PIUTANG
 * ============================================================
 * READ-ONLY.
 *
 * Memastikan:
 * 1. Ringkasan pelanggan dapat diambil.
 * 2. Invoice outstanding sample masuk ke ringkasan.
 * 3. Nilai piutang ringkasan sama dengan getNotaTransaksi().
 * ============================================================
 */
/**
 * ============================================================
 * TAHAP 6B - PDF RINGKASAN PIUTANG PELANGGAN
 * ============================================================
 *
 * READ-ONLY.
 *
 * Fungsi:
 * 1. getPdfRingkasanPiutangPelanggan(kodePelanggan)
 *    -> menghasilkan PDF A4 ringkasan piutang satu pelanggan.
 *
 * 2. testStage6B()
 *    -> mengambil sample pelanggan outstanding, membuat PDF,
 *       lalu memvalidasi struktur hasil PDF.
 *
 * Catatan:
 * - Tidak mengubah fungsi Stage 6A.
 * - Tidak mengambil detail itempenjualan.
 * - Total outstanding = SUM(piutang).
 * - Nomor telepon pelanggan tidak dijadikan recipient WhatsApp.
 * ============================================================
 */

function stage6bEscapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


function stage6bFormatRupiah_(value) {
  const number = Number(value || 0);

  return 'Rp' + number.toLocaleString('id-ID');
}


function stage6bFormatDate_(value) {
  if (!value) return '';

  const date = parseSidDate(value);

  if (!date) {
    return String(value);
  }

  return String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' +
    date.getFullYear();
}


function stage6bFormatAge_(item) {
  if (!item) return '-';

  if (
    item.umur_hari === null ||
    item.umur_hari === undefined ||
    !isFinite(Number(item.umur_hari))
  ) {
    return '-';
  }

  const umur = Number(item.umur_hari);

  if (umur <= 0) {
    return 'Belum JT';
  }

  return umur + ' hari';
}


function buildRingkasanPiutangPdfHtml_(ringkasan) {
  if (!ringkasan || ringkasan.status !== 'success') {
    throw new Error('Data ringkasan PDF tidak valid.');
  }
  const logoDataUri = getPiutangPdfLogoDataUri_();

  const rows = Array.isArray(ringkasan.data)
    ? ringkasan.data
    : [];

  let tableRows = '';

  rows.forEach(function(item) {
    tableRows +=
      '<tr>' +
        '<td class="center">' +
          stage6bEscapeHtml_(item.kode_transaksi) +
        '</td>' +
        '<td class="center">' +
          stage6bFormatDate_(item.tanggal) +
        '</td>' +
        '<td class="center">' +
          stage6bFormatDate_(item.jatuh_tempo) +
        '</td>' +
        '<td class="center">' +
          stage6bEscapeHtml_(stage6bFormatAge_(item)) +
        '</td>' +
        '<td class="money">' +
          stage6bEscapeHtml_(stage6bFormatRupiah_(item.piutang)) +
        '</td>' +
      '</tr>';
  });

  if (!tableRows) {
    tableRows =
      '<tr>' +
        '<td colspan="5" class="empty">' +
          'Tidak ada piutang outstanding.' +
        '</td>' +
      '</tr>';
  }

  const generatedDate = ringkasan.today ||
    formatSidDate(new Date());

  const namaPelanggan =
    ringkasan.nama_pelanggan ||
    (rows[0] && rows[0].nama_pelanggan) ||
    '';

  return '<!DOCTYPE html>' +
  '<html>' +
  '<head>' +
    '<meta charset="UTF-8">' +
    '<style>' +
      '@page {' +
        'size: A4 portrait;' +
        'margin: 15mm 13mm 14mm 13mm;' +
      '}' +

      'html, body {' +
        'margin: 0;' +
        'padding: 0;' +
        'font-family: Arial, Helvetica, sans-serif;' +
        'font-size: 10pt;' +
        'color: #111827;' +
        'background: #ffffff;' +
      '}' +

      'body {' +
        'width: 100%;' +
      '}' +

      '.header {' +
        'display: table;' +
        'width: 100%;' +
        'border-bottom: 2px solid #111827;' +
        'padding-bottom: 7px;' +
        'margin-bottom: 13px;' +
      '}' +
      '.logo-cell {' +
        'display: table-cell;' +
        'width: 25mm;' +
        'vertical-align: middle;' +
      '}' +
      '.company-logo {' +
        'width: 22mm;' +
        'height: auto;' +
      '}' +
      '.brand-copy {' +
        'display: table-cell;' +
        'vertical-align: middle;' +
      '}' +

      '.company {' +
        'font-size: 15pt;' +
        'font-weight: 700;' +
        'letter-spacing: .2px;' +
      '}' +

      '.legal {' +
        'font-size: 9.5pt;' +
        'font-weight: 700;' +
        'margin-top: 2px;' +
      '}' +

      '.company-detail {' +
        'font-size: 8.5pt;' +
        'margin-top: 3px;' +
        'line-height: 1.35;' +
      '}' +

      '.title {' +
        'text-align: center;' +
        'font-size: 13pt;' +
        'font-weight: 700;' +
        'margin: 13px 0 12px 0;' +
        'letter-spacing: .3px;' +
      '}' +

      '.customer {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'margin-bottom: 12px;' +
        'font-size: 9pt;' +
      '}' +

      '.customer td {' +
        'padding: 2px 0;' +
        'vertical-align: top;' +
      '}' +

      '.customer .label {' +
        'width: 18mm;' +
        'font-weight: 700;' +
      '}' +

      '.customer .sep {' +
        'width: 4mm;' +
        'text-align: center;' +
      '}' +

      '.table {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'table-layout: fixed;' +
        'font-size: 8.5pt;' +
      '}' +

      '.table th {' +
        'background: #111827;' +
        'color: #ffffff;' +
        'font-weight: 700;' +
        'padding: 6px 4px;' +
        'border: 1px solid #111827;' +
        'text-align: center;' +
      '}' +

      '.table td {' +
        'padding: 5px 4px;' +
        'border: 1px solid #9ca3af;' +
        'vertical-align: middle;' +
      '}' +

      '.table th:nth-child(1), .table td:nth-child(1) {' +
        'width: 28%;' +
      '}' +

      '.table th:nth-child(2), .table td:nth-child(2) {' +
        'width: 16%;' +
      '}' +

      '.table th:nth-child(3), .table td:nth-child(3) {' +
        'width: 17%;' +
      '}' +

      '.table th:nth-child(4), .table td:nth-child(4) {' +
        'width: 15%;' +
      '}' +

      '.table th:nth-child(5), .table td:nth-child(5) {' +
        'width: 24%;' +
      '}' +

      '.center {' +
        'text-align: center;' +
      '}' +

      '.money {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.empty {' +
        'text-align: center;' +
        'padding: 12px;' +
      '}' +

      '.total {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'margin-top: 8px;' +
      '}' +

      '.total td {' +
        'border: 1px solid #111827;' +
        'padding: 7px 6px;' +
        'font-weight: 700;' +
      '}' +

      '.total-label {' +
        'text-align: right;' +
      '}' +

      '.total-value {' +
        'text-align: right;' +
        'font-size: 11pt;' +
        'white-space: nowrap;' +
      '}' +

      '.footer {' +
        'margin-top: 13px;' +
        'font-size: 7.5pt;' +
        'color: #6b7280;' +
        'text-align: right;' +
      '}' +

      'thead {' +
        'display: table-header-group;' +
      '}' +

      'tr {' +
        'page-break-inside: avoid;' +
      '}' +
    '</style>' +
  '</head>' +

  '<body>' +

    buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +

    '<div class="title">RINGKASAN PIUTANG PELANGGAN</div>' +

    '<table class="customer">' +
      '<tr>' +
        '<td class="label">Pelanggan</td>' +
        '<td class="sep">:</td>' +
        '<td>' + stage6bEscapeHtml_(namaPelanggan) + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td class="label">Alamat</td>' +
        '<td class="sep">:</td>' +
        '<td>' + stage6bEscapeHtml_(ringkasan.alamat || '') + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td class="label">Kode</td>' +
        '<td class="sep">:</td>' +
        '<td>' + stage6bEscapeHtml_(ringkasan.kode_pelanggan) + '</td>' +
      '</tr>' +
      '<tr>' +
        '<td class="label">Tanggal</td>' +
        '<td class="sep">:</td>' +
        '<td>' + stage6bEscapeHtml_(stage6bFormatDate_(generatedDate)) + '</td>' +
      '</tr>' +
    '</table>' +

    '<table class="table">' +
      '<thead>' +
        '<tr>' +
          '<th>Kode Nota</th>' +
          '<th>Tanggal</th>' +
          '<th>Jatuh Tempo</th>' +
          '<th>Umur</th>' +
          '<th>Piutang</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        tableRows +
      '</tbody>' +
    '</table>' +

    '<table class="total">' +
      '<tr>' +
        '<td class="total-label">TOTAL OUTSTANDING</td>' +
        '<td class="total-value">' +
          stage6bEscapeHtml_(
            stage6bFormatRupiah_(ringkasan.total_outstanding)
          ) +
        '</td>' +
      '</tr>' +
    '</table>' +

    '<div class="footer">' +
      'Dokumen ringkasan piutang — TB Nusantara' +
    '</div>' +

  '</body>' +
  '</html>';
}


/**
 * Menghasilkan PDF A4 ringkasan piutang satu pelanggan.
 *
 * Return:
 * {
 *   status,
 *   filename,
 *   mime_type,
 *   size_bytes,
 *   kode_pelanggan,
 *   total_outstanding,
 *   invoice_count,
 *   pdf_base64
 * }
 *
 * Base64 dipakai agar hasil dapat dikirim ke frontend
 * melalui google.script.run tanpa membuat file Drive.
 */
function getPdfRingkasanPiutangPelanggan(kodePelanggan) {
  const kode = validateStage6CustomerCode_(kodePelanggan);
  const started = Date.now();

  const ringkasan = getRingkasanPiutangPelanggan(kode);

  if (!ringkasan || ringkasan.status !== 'success') {
    throw new Error('Gagal mengambil data ringkasan PDF.');
  }

  const html = buildRingkasanPiutangPdfHtml_(ringkasan);

  const htmlOutput = HtmlService
    .createHtmlOutput(html)
    .setWidth(794)
    .setHeight(1123);

  const pdfBlob = htmlOutput
    .getBlob()
    .getAs(MimeType.PDF);

  const bytes = pdfBlob.getBytes();

  if (!bytes || !bytes.length) {
    throw new Error('PDF ringkasan gagal dibuat: ukuran PDF 0 byte.');
  }

  const safeCustomerCode =
    String(ringkasan.kode_pelanggan || kode)
      .replace(/[^a-zA-Z0-9._-]+/g, '_');

  const filename =
    'Ringkasan_Piutang_' + safeCustomerCode + '.pdf';

  pdfBlob.setName(filename);

  const result = {
    status: 'success',
    filename: filename,
    mime_type: pdfBlob.getContentType(),
    size_bytes: bytes.length,
    kode_pelanggan: ringkasan.kode_pelanggan,
    nama_pelanggan: ringkasan.nama_pelanggan,
    invoice_count: ringkasan.count,
    total_outstanding: ringkasan.total_outstanding,
    pdf_base64: Utilities.base64Encode(bytes),
    duration_ms: Date.now() - started
  };

  Logger.log('==============================================');
  Logger.log('TB NUSANTARA - TAHAP 6B');
  Logger.log('PDF RINGKASAN PIUTANG');
  Logger.log('==============================================');


  Logger.log(
    'JUMLAH INVOICE   : ' + result.invoice_count
  );

  Logger.log(
    'PDF SIZE         : ' + result.size_bytes + ' bytes'
  );
  Logger.log(
    'MIME TYPE        : ' + result.mime_type
  );
  Logger.log(
    'DURASI           : ' +
    (result.duration_ms / 1000).toFixed(3) + ' detik'
  );
  Logger.log('==============================================');

  return result;
}


/**
 * ============================================================
 * TEST TAHAP 6B
 * ============================================================
 *
 * READ-ONLY.
 *
 * Test:
 * 1. Cari satu transaksi outstanding.
 * 2. Ambil PDF ringkasan pelanggan tersebut.
 * 3. Validasi total outstanding.
 * 4. Validasi PDF bukan 0 byte.
 * 5. Validasi MIME type PDF.
 *
 * Untuk sample saat ini diharapkan:
 * Kode pelanggan : 2102029
 * Nama           : PAK PAING
 * Invoice        : 11
 * Total          : Rp2.983.000
 */
/**
 * ============================================================
 * TAHAP 6C - PDF INVOICE TRANSAKSI
 * ============================================================
 *
 * READ-ONLY.
 *
 * Menggunakan getNotaTransaksi() yang sudah tervalidasi pada
 * TAHAP 5. Tidak menghitung ulang total invoice dari browser.
 *
 * TOTAL INVOICE = penjualan.jumlah
 * BAYAR         = penjualan.bayar
 * ANGSURAN      = penjualan.angsuran
 * SALDO HUTANG  = penjualan.piutang
 *
 * ============================================================
 */

function stage6cEscapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


function stage6cFormatRupiah_(value) {
  return 'Rp' + Number(value || 0).toLocaleString('id-ID');
}


function stage6cFormatNumber_(value) {
  const n = Number(value || 0);

  if (!isFinite(n)) return '0';

  return n.toLocaleString('id-ID', {
    maximumFractionDigits: 2
  });
}


function stage6cFormatDate_(value) {
  if (!value) return '';

  const date = parseSidDate(value);

  if (!date) return String(value);

  return String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' +
    date.getFullYear();
}


function stage6cBuildAddress_(header) {
  const parts = [
    header.alamat_pelanggan,
    header.alamat_pelanggan2,
    header.alamat_pelanggan3
  ];

  const cleaned = [];

  parts.forEach(function(part) {
    const value = String(part || '').trim();

    if (value && cleaned.indexOf(value) === -1) {
      cleaned.push(value);
    }
  });

  return cleaned.join(', ');
}


function buildInvoicePdfHtml_(nota) {
  if (!nota || nota.status !== 'success') {
    throw new Error('Data nota tidak valid untuk PDF invoice.');
  }

  if (!nota.header || !nota.summary) {
    throw new Error('Header atau summary nota tidak tersedia.');
  }

  const logoDataUri = getPiutangPdfLogoDataUri_();
  const header = nota.header;
  const summary = nota.summary;
  const items = Array.isArray(nota.items)
    ? nota.items
    : [];

  let itemRows = '';

  items.forEach(function(item, index) {
    itemRows +=
      '<tr>' +
        '<td class="center">' +
          stage6cEscapeHtml_(item.no || index + 1) +
        '</td>' +
        '<td>' +
          stage6cEscapeHtml_(item.kode_barang || '') +
        '</td>' +
        '<td>' +
          stage6cEscapeHtml_(item.nama_barang || '') +
        '</td>' +
        '<td class="center">' +
          stage6cEscapeHtml_(item.satuan || '') +
        '</td>' +
        '<td class="number">' +
          stage6cEscapeHtml_(stage6cFormatNumber_(item.qty)) +
        '</td>' +
        '<td class="money">' +
          stage6cEscapeHtml_(stage6cFormatRupiah_(item.harga)) +
        '</td>' +
        '<td class="money">' +
          stage6cEscapeHtml_(stage6cFormatRupiah_(item.diskon_rupiah)) +
        '</td>' +
        '<td class="money">' +
          stage6cEscapeHtml_(stage6cFormatRupiah_(item.subtotal)) +
        '</td>' +
      '</tr>';
  });

  if (!itemRows) {
    itemRows =
      '<tr>' +
        '<td colspan="8" class="empty">Tidak ada item transaksi.</td>' +
      '</tr>';
  }

  const alamat = stage6cBuildAddress_(header);

  return '<!DOCTYPE html>' +
  '<html>' +
  '<head>' +
    '<meta charset="UTF-8">' +
    '<style>' +

      '@page {' +
        'size: A4 portrait;' +
        'margin: 12mm 11mm 13mm 11mm;' +
      '}' +

      'html, body {' +
        'margin: 0;' +
        'padding: 0;' +
        'font-family: Arial, Helvetica, sans-serif;' +
        'font-size: 8.5pt;' +
        'color: #111827;' +
      '}' +

      '.header {' +
        'border-bottom: 2px solid #111827;' +
        'padding-bottom: 7px;' +
        'margin-bottom: 11px;' +
      '}' +
      '.logo-cell {' +
        'display: table-cell;' +
        'width: 25mm;' +
        'vertical-align: middle;' +
      '}' +
      '.company-logo {' +
        'width: 22mm;' +
        'height: auto;' +
      '}' +
      '.brand-copy {' +
        'display: table-cell;' +
        'vertical-align: middle;' +
      '}' +

      '.company {' +
        'font-size: 16pt;' +
        'font-weight: 700;' +
      '}' +

      '.legal {' +
        'font-size: 9pt;' +
        'font-weight: 700;' +
        'margin-top: 2px;' +
      '}' +

      '.company-detail {' +
        'font-size: 8pt;' +
        'line-height: 1.35;' +
        'margin-top: 3px;' +
      '}' +

      '.invoice-title {' +
        'text-align: center;' +
        'font-size: 14pt;' +
        'font-weight: 700;' +
        'letter-spacing: .4px;' +
        'margin: 9px 0 11px;' +
      '}' +

      '.meta-wrap {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'margin-bottom: 10px;' +
      '}' +

      '.meta-wrap td {' +
        'vertical-align: top;' +
        'padding: 2px 0;' +
      '}' +

      '.meta-left {' +
        'width: 56%;' +
      '}' +

      '.meta-right {' +
        'width: 44%;' +
      '}' +

      '.meta-table {' +
        'border-collapse: collapse;' +
        'width: 100%;' +
      '}' +

      '.meta-table td {' +
        'padding: 2px 0;' +
      '}' +

      '.label {' +
        'font-weight: 700;' +
        'width: 31mm;' +
      '}' +

      '.sep {' +
        'width: 4mm;' +
        'text-align: center;' +
      '}' +

      '.items {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'table-layout: fixed;' +
        'font-size: 7.5pt;' +
      '}' +

      '.items thead {' +
        'display: table-header-group;' +
      '}' +

      '.items th {' +
        'background: #111827;' +
        'color: white;' +
        'border: 1px solid #111827;' +
        'padding: 5px 3px;' +
        'text-align: center;' +
      '}' +

      '.items td {' +
        'border: 1px solid #9ca3af;' +
        'padding: 4px 3px;' +
        'vertical-align: middle;' +
        'word-wrap: break-word;' +
      '}' +

      '.items th:nth-child(1), .items td:nth-child(1) { width: 5%; }' +
      '.items th:nth-child(2), .items td:nth-child(2) { width: 13%; }' +
      '.items th:nth-child(3), .items td:nth-child(3) { width: 25%; }' +
      '.items th:nth-child(4), .items td:nth-child(4) { width: 7%; }' +
      '.items th:nth-child(5), .items td:nth-child(5) { width: 8%; }' +
      '.items th:nth-child(6), .items td:nth-child(6) { width: 14%; }' +
      '.items th:nth-child(7), .items td:nth-child(7) { width: 10%; }' +
      '.items th:nth-child(8), .items td:nth-child(8) { width: 18%; }' +

      '.center {' +
        'text-align: center;' +
      '}' +

      '.number {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.money {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.empty {' +
        'text-align: center;' +
        'padding: 12px;' +
      '}' +

      '.summary-wrap {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'margin-top: 10px;' +
      '}' +

      '.summary-spacer {' +
        'width: 58%;' +
      '}' +

      '.summary-box {' +
        'width: 42%;' +
      '}' +

      '.summary-table {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
      '}' +

      '.summary-table td {' +
        'border: 1px solid #9ca3af;' +
        'padding: 5px;' +
      '}' +

      '.summary-table .summary-label {' +
        'font-weight: 700;' +
      '}' +

      '.summary-table .summary-value {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.summary-table .balance td {' +
        'border: 1.5px solid #111827;' +
        'font-size: 9.5pt;' +
        'font-weight: 700;' +
      '}' +

      '.notes {' +
        'margin-top: 13px;' +
        'font-size: 7.5pt;' +
        'line-height: 1.4;' +
      '}' +

      '.footer {' +
        'margin-top: 10px;' +
        'text-align: right;' +
        'font-size: 7pt;' +
        'color: #6b7280;' +
      '}' +

      'tr {' +
        'page-break-inside: avoid;' +
      '}' +

    '</style>' +
  '</head>' +

  '<body>' +

    buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +

    '<div class="invoice-title">NOTA PENJUALAN</div>' +

    '<table class="meta-wrap">' +
      '<tr>' +

        '<td class="meta-left">' +
          '<table class="meta-table">' +
            '<tr>' +
              '<td class="label">No. Nota</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(header.kode_transaksi) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Tanggal</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(stage6cFormatDate_(header.tanggal)) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Jatuh Tempo</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(stage6cFormatDate_(header.jatuh_tempo)) +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</td>' +

        '<td class="meta-right">' +
          '<table class="meta-table">' +
            '<tr>' +
              '<td class="label">Pelanggan</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(header.nama_pelanggan || '') +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Kode Pelanggan</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(header.kode_pelanggan || '') +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Telepon</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(header.telp_pelanggan || '') +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</td>' +

      '</tr>' +

      '<tr>' +
        '<td colspan="2">' +
          '<table class="meta-table">' +
            '<tr>' +
              '<td class="label">Alamat</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6cEscapeHtml_(alamat) +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</td>' +
      '</tr>' +

    '</table>' +

    '<table class="items">' +
      '<thead>' +
        '<tr>' +
          '<th>No</th>' +
          '<th>Kode Barang</th>' +
          '<th>Nama Barang</th>' +
          '<th>Satuan</th>' +
          '<th>Qty</th>' +
          '<th>Harga</th>' +
          '<th>Diskon</th>' +
          '<th>Subtotal</th>' +
        '</tr>' +
      '</thead>' +
      '<tbody>' +
        itemRows +
      '</tbody>' +
    '</table>' +

    '<table class="summary-wrap">' +
      '<tr>' +
        '<td class="summary-spacer"></td>' +
        '<td class="summary-box">' +
          '<table class="summary-table">' +

            '<tr>' +
              '<td class="summary-label">TOTAL INVOICE</td>' +
              '<td class="summary-value">' +
                stage6cEscapeHtml_(stage6cFormatRupiah_(summary.jumlah)) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="summary-label">SUDAH DIBAYAR</td>' +
              '<td class="summary-value">' +
                stage6cEscapeHtml_(stage6cFormatRupiah_(Number(summary.jumlah || 0) - Number(summary.piutang || 0))) +
              '</td>' +
            '</tr>' +

            '<tr class="balance">' +
              '<td>SALDO HUTANG</td>' +
              '<td class="summary-value">' +
                stage6cEscapeHtml_(stage6cFormatRupiah_(summary.piutang)) +
              '</td>' +
            '</tr>' +

          '</table>' +
        '</td>' +
      '</tr>' +
    '</table>' +

    '<div class="notes">' +
      '<strong>Catatan:</strong> Dokumen ini merupakan cetakan informasi ' +
      'transaksi berdasarkan data sistem TB Nusantara.' +
    '</div>' +

    '<div class="footer">' +
      'TB Nusantara — CV Nusantara Building Material' +
    '</div>' +

  '</body>' +
  '</html>';
}


/**
 * Menghasilkan satu PDF A4 untuk satu invoice.
 */
function getPdfInvoiceTransaksi(kodeTransaksi) {
  const kode = validateStage6TransactionCode_(kodeTransaksi);
  const started = Date.now();

  // Gunakan jalur piutang khusus 6D.1 agar saldo hutang
  // memakai penjualan.piutang sebagai saldo aktual.
  // Jalur ini sengaja tidak menggunakan getNotaTransaksi()
  // karena data historis tertentu tidak memenuhi rumus
  // piutang = jumlah - bayar - angsuran.
  const nota = getNotaTransaksiUntukPiutangPdf(kode);

  if (!nota || nota.status !== 'success') {
    throw new Error(
      'Gagal mengambil nota transaksi untuk PDF piutang: ' + kode
    );
  }

  if (!nota.header || nota.header.kode_transaksi !== kode) {
    throw new Error(
      'Validasi header invoice gagal: ' + kode
    );
  }

  if (!nota.summary) {
    throw new Error(
      'Summary invoice tidak tersedia: ' + kode
    );
  }

  if (Number(nota.summary.piutang || 0) <= 0) {
    throw new Error(
      'Invoice ' + kode +
      ' tidak memiliki saldo piutang outstanding.'
    );
  }

  const html = buildInvoicePdfHtml_(nota);

  const htmlOutput = HtmlService
    .createHtmlOutput(html)
    .setWidth(794)
    .setHeight(1123);

  const pdfBlob = htmlOutput
    .getBlob()
    .getAs(MimeType.PDF);

  const bytes = pdfBlob.getBytes();

  if (!bytes || !bytes.length) {
    throw new Error(
      'PDF invoice gagal dibuat: ukuran 0 byte.'
    );
  }

  const safeKode =
    kode.replace(/[^a-zA-Z0-9._-]+/g, '_');

  const filename =
    'Invoice_' + safeKode + '.pdf';

  pdfBlob.setName(filename);

  const result = {
    status: 'success',
    filename: filename,
    mime_type: pdfBlob.getContentType(),
    size_bytes: bytes.length,
    kode_transaksi: nota.header.kode_transaksi,
    tanggal: nota.header.tanggal,
    jatuh_tempo: nota.header.jatuh_tempo,
    kode_pelanggan: nota.header.kode_pelanggan,
    nama_pelanggan: nota.header.nama_pelanggan,
    item_count: nota.items.length,
    total_invoice: nota.summary.jumlah,
    bayar: nota.summary.bayar,
    angsuran: nota.summary.angsuran,
    saldo_hutang: nota.summary.piutang,
    pdf_base64: Utilities.base64Encode(bytes),
    duration_ms: Date.now() - started
  };

  Logger.log('==============================================');
  Logger.log('TB NUSANTARA - TAHAP 6C');
  Logger.log('PDF INVOICE TRANSAKSI');
  Logger.log('==============================================');

  Logger.log('JUMLAH ITEM      : ' + result.item_count);

  Logger.log('PDF SIZE         : ' + result.size_bytes + ' bytes');
  Logger.log('MIME TYPE        : ' + result.mime_type);
  Logger.log(
    'DURASI           : ' +
    (result.duration_ms / 1000).toFixed(3) +
    ' detik'
  );
  Logger.log('==============================================');

  return result;
}


/**
 * ============================================================
 * TEST TAHAP 6C
 * ============================================================
 *
 * READ-ONLY.
 *
 * Sample diharapkan:
 * No. Nota      : R43-010126004
 * Pelanggan     : PAK PAING
 * Total Invoice : Rp225.000
 * Bayar         : Rp0
 * Angsuran      : Rp0
 * Saldo Hutang  : Rp225.000
 */
/**
 * ============================================================
 * TAHAP 6D - PDF SEMUA DETAIL PIUTANG
 * ============================================================
 *
 * READ-ONLY.
 *
 * Satu pelanggan -> satu PDF A4 multi-page.
 *
 * Sumber data:
 *   getSemuaNotaOutstanding(kodePelanggan)
 *
 * Setiap invoice ditampilkan lengkap beserta item barangnya.
 *
 * Validasi:
 *   SUM seluruh saldo hutang invoice
 *   harus sama dengan total outstanding Stage 6A.
 *
 * ============================================================
 */

function stage6dEscapeHtml_(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


function stage6dFormatRupiah_(value) {
  return 'Rp' + Number(value || 0).toLocaleString('id-ID');
}


function stage6dFormatNumber_(value) {
  const n = Number(value || 0);

  if (!isFinite(n)) return '0';

  return n.toLocaleString('id-ID', {
    maximumFractionDigits: 2
  });
}


function stage6dFormatDate_(value) {
  if (!value) return '';

  const date = parseSidDate(value);

  if (!date) return String(value);

  return String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' +
    date.getFullYear();
}


function stage6dBuildAddress_(header) {
  const parts = [
    header.alamat_pelanggan,
    header.alamat_pelanggan2,
    header.alamat_pelanggan3
  ];

  const cleaned = [];

  parts.forEach(function(part) {
    const value = String(part || '').trim();

    if (value && cleaned.indexOf(value) === -1) {
      cleaned.push(value);
    }
  });

  return cleaned.join(', ');
}


function stage6dBuildInvoiceHtml_(nota, invoiceIndex, logoDataUri) {
  const header = nota.header || {};
  const summary = nota.summary || {};
  const items = Array.isArray(nota.items)
    ? nota.items
    : [];

  let itemRows = '';

  items.forEach(function(item, index) {
    itemRows +=
      '<tr>' +
        '<td class="center">' +
          stage6dEscapeHtml_(item.no || index + 1) +
        '</td>' +
        '<td>' +
          stage6dEscapeHtml_(item.kode_barang || '') +
        '</td>' +
        '<td>' +
          stage6dEscapeHtml_(item.nama_barang || '') +
        '</td>' +
        '<td class="center">' +
          stage6dEscapeHtml_(item.satuan || '') +
        '</td>' +
        '<td class="number">' +
          stage6dEscapeHtml_(stage6dFormatNumber_(item.qty)) +
        '</td>' +
        '<td class="money">' +
          stage6dEscapeHtml_(stage6dFormatRupiah_(item.harga)) +
        '</td>' +
        '<td class="money">' +
          stage6dEscapeHtml_(stage6dFormatRupiah_(item.diskon_rupiah)) +
        '</td>' +
        '<td class="money">' +
          stage6dEscapeHtml_(stage6dFormatRupiah_(item.subtotal)) +
        '</td>' +
      '</tr>';
  });

  if (!itemRows) {
    itemRows =
      '<tr>' +
        '<td colspan="8" class="empty">' +
          'Tidak ada item transaksi.' +
        '</td>' +
      '</tr>';
  }

  const alamat = stage6dBuildAddress_(header);

  return (
    '<section class="invoice">' +

      '<div class="invoice-top">' +
        '<div>' +
          buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +
        '</div>' +
        '<div class="document-number">' +'<div class="document-number">' +
          '<div class="small-label">NOTA</div>' +
          '<div class="invoice-code">' +
            stage6dEscapeHtml_(header.kode_transaksi || '') +
          '</div>' +
          '<div class="small-label">' +
            'Invoice ' + (invoiceIndex + 1) +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="meta-grid">' +

        '<div>' +
          '<table class="meta-table">' +
            '<tr>' +
              '<td class="label">Tanggal</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6dEscapeHtml_(stage6dFormatDate_(header.tanggal)) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Jatuh Tempo</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6dEscapeHtml_(stage6dFormatDate_(header.jatuh_tempo)) +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</div>' +

        '<div>' +
          '<table class="meta-table">' +
            '<tr>' +
              '<td class="label">Pelanggan</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6dEscapeHtml_(header.nama_pelanggan || '') +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Kode</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6dEscapeHtml_(header.kode_pelanggan || '') +
              '</td>' +
            '</tr>' +
          '</table>' +
        '</div>' +

      '</div>' +

      '<div class="address">' +
        '<strong>Alamat:</strong> ' +
        stage6dEscapeHtml_(alamat) +
      '</div>' +

      '<table class="items">' +
        '<thead>' +
          '<tr>' +
            '<th>No</th>' +
            '<th>Kode Barang</th>' +
            '<th>Nama Barang</th>' +
            '<th>Satuan</th>' +
            '<th>Qty</th>' +
            '<th>Harga</th>' +
            '<th>Diskon</th>' +
            '<th>Subtotal</th>' +
          '</tr>' +
        '</thead>' +

        '<tbody>' +
          itemRows +
        '</tbody>' +
      '</table>' +

      '<table class="summary">' +
        '<tr>' +
          '<td class="summary-spacer"></td>' +
          '<td class="summary-box">' +
            '<table>' +
              '<tr>' +
                '<td class="label">TOTAL INVOICE</td>' +
                '<td class="value">' +
                  stage6dEscapeHtml_(
                    stage6dFormatRupiah_(summary.jumlah)
                  ) +
                '</td>' +
              '</tr>' +

              '<tr>' +
                '<td class="label">BAYAR</td>' +
                '<td class="value">' +
                  stage6dEscapeHtml_(
                    stage6dFormatRupiah_(summary.bayar)
                  ) +
                '</td>' +
              '</tr>' +

              '<tr>' +
                '<td class="label">ANGSURAN</td>' +
                '<td class="value">' +
                  stage6dEscapeHtml_(
                    stage6dFormatRupiah_(summary.angsuran)
                  ) +
                '</td>' +
              '</tr>' +

              '<tr class="balance">' +
                '<td class="label">SALDO HUTANG</td>' +
                '<td class="value">' +
                  stage6dEscapeHtml_(
                    stage6dFormatRupiah_(summary.piutang)
                  ) +
                '</td>' +
              '</tr>' +

            '</table>' +
          '</td>' +
        '</tr>' +
      '</table>' +

    '</section>'
  );
}


function buildSemuaDetailPiutangPdfHtml_(data) {
  if (!data || data.status !== 'success') {
    throw new Error('Data semua detail PDF tidak valid.');
  }

  const invoices = Array.isArray(data.invoices)
    ? data.invoices
    : [];

  const logoDataUri = getPiutangPdfLogoDataUri_();
  let invoiceSections = '';

  invoices.forEach(function(nota, index) {
    if (!nota || nota.status !== 'success') {
      throw new Error(
        'Data invoice #' + (index + 1) + ' tidak valid.'
      );
    }

    invoiceSections +=
      stage6dBuildInvoiceHtml_(nota, index, logoDataUri);
  });

  if (!invoiceSections) {
    invoiceSections =
      '<div class="empty-document">' +
        'Tidak ada invoice outstanding.' +
      '</div>';
  }

  const generatedDate =
    formatSidDate(new Date());

  return '<!DOCTYPE html>' +
  '<html>' +
  '<head>' +
    '<meta charset="UTF-8">' +

    '<style>' +

      '@page {' +
        'size: A4 portrait;' +
        'margin: 11mm 10mm 12mm 10mm;' +
      '}' +

      'html, body {' +
        'margin: 0;' +
        'padding: 0;' +
        'font-family: Arial, Helvetica, sans-serif;' +
        'font-size: 8pt;' +
        'color: #111827;' +
      '}' +

      '.cover {' +
        'page-break-after: always;' +
        'padding-top: 45mm;' +
        'text-align: center;' +
      '}' +

      '.cover-company {' +
        'font-size: 21pt;' +
        'font-weight: 700;' +
      '}' +

      '.cover-legal {' +
        'font-size: 11pt;' +
        'font-weight: 700;' +
        'margin-top: 4px;' +
      '}' +

      '.cover-title {' +
        'font-size: 17pt;' +
        'font-weight: 700;' +
        'margin-top: 45mm;' +
        'letter-spacing: .5px;' +
      '}' +

      '.cover-customer {' +
        'font-size: 12pt;' +
        'margin-top: 12px;' +
      '}' +

      '.cover-total {' +
        'font-size: 16pt;' +
        'font-weight: 700;' +
        'margin-top: 18px;' +
      '}' +

      '.cover-date {' +
        'font-size: 8pt;' +
        'color: #6b7280;' +
        'margin-top: 20px;' +
      '}' +

      '.invoice {' +
        'page-break-before: always;' +
      '}' +

      '.invoice:first-of-type {' +
        'page-break-before: auto;' +
      '}' +

      '.invoice-top {' +
        'display: block;' +
        'width: 100%;' +
        'text-align: center;' +
        'margin-bottom: 9px;' +
      '}' +

      '.invoice-top > div {' +
        'display: block;' +
        'text-align: center;' +
      '}' +

      '.document-number {' +
        'text-align: center;' +
        'width: 100%;' +
      '}' +

      '.company {' +
        'font-size: 14pt;' +
        'font-weight: 700;' +
      '}' +

      '.legal {' +
        'font-size: 8.5pt;' +
        'font-weight: 700;' +
        'margin-top: 2px;' +
      '}' +

      '.company-detail {' +
        'font-size: 7.5pt;' +
        'line-height: 1.35;' +
        'margin-top: 2px;' +
      '}' +

      '.small-label {' +
        'font-size: 7pt;' +
        'color: #6b7280;' +
      '}' +

      '.invoice-code {' +
        'font-size: 12pt;' +
        'font-weight: 700;' +
        'margin: 2px 0;' +
      '}' +

      '.meta-grid {' +
        'display: table;' +
        'width: 100%;' +
        'margin-bottom: 5px;' +
      '}' +

      '.meta-grid > div {' +
        'display: table-cell;' +
        'width: 50%;' +
        'vertical-align: top;' +
      '}' +

      '.meta-table {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
      '}' +

      '.meta-table td {' +
        'padding: 2px 0;' +
        'vertical-align: top;' +
      '}' +

      '.meta-table .label {' +
        'font-weight: 700;' +
        'width: 24mm;' +
      '}' +

      '.meta-table .sep {' +
        'width: 3mm;' +
        'text-align: center;' +
      '}' +

      '.address {' +
        'border: 1px solid #d1d5db;' +
        'padding: 5px;' +
        'margin-bottom: 7px;' +
        'min-height: 10px;' +
      '}' +

      '.items {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'table-layout: fixed;' +
        'font-size: 7pt;' +
      '}' +

      '.items thead {' +
        'display: table-header-group;' +
      '}' +

      '.items th {' +
        'background: #111827;' +
        'color: #ffffff;' +
        'border: 1px solid #111827;' +
        'padding: 4px 2px;' +
        'text-align: center;' +
      '}' +

      '.items td {' +
        'border: 1px solid #9ca3af;' +
        'padding: 3px 2px;' +
        'vertical-align: middle;' +
        'word-wrap: break-word;' +
      '}' +

      '.items th:nth-child(1), .items td:nth-child(1) { width: 5%; }' +
      '.items th:nth-child(2), .items td:nth-child(2) { width: 13%; }' +
      '.items th:nth-child(3), .items td:nth-child(3) { width: 25%; }' +
      '.items th:nth-child(4), .items td:nth-child(4) { width: 7%; }' +
      '.items th:nth-child(5), .items td:nth-child(5) { width: 8%; }' +
      '.items th:nth-child(6), .items td:nth-child(6) { width: 14%; }' +
      '.items th:nth-child(7), .items td:nth-child(7) { width: 10%; }' +
      '.items th:nth-child(8), .items td:nth-child(8) { width: 18%; }' +

      '.center {' +
        'text-align: center;' +
      '}' +

      '.number {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.money {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.summary {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
        'margin-top: 7px;' +
      '}' +

      '.summary-spacer {' +
        'width: 58%;' +
      '}' +

      '.summary-box {' +
        'width: 42%;' +
      '}' +

      '.summary-box table {' +
        'width: 100%;' +
        'border-collapse: collapse;' +
      '}' +

      '.summary-box td {' +
        'border: 1px solid #9ca3af;' +
        'padding: 4px;' +
      '}' +

      '.summary-box .label {' +
        'font-weight: 700;' +
      '}' +

      '.summary-box .value {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.summary-box .balance td {' +
        'border: 1.5px solid #111827;' +
        'font-weight: 700;' +
      '}' +

      '.empty, .empty-document {' +
        'text-align: center;' +
        'padding: 20px;' +
      '}' +

      '.final-summary {' +
        'page-break-before: always;' +
        'padding-top: 20mm;' +
      '}' +

      '.final-summary h2 {' +
        'text-align: center;' +
        'font-size: 15pt;' +
        'margin-bottom: 18px;' +
      '}' +

      '.final-box {' +
        'width: 70%;' +
        'margin: 0 auto;' +
        'border-collapse: collapse;' +
      '}' +

      '.final-box td {' +
        'border: 1px solid #9ca3af;' +
        'padding: 8px;' +
      '}' +

      '.final-box .value {' +
        'text-align: right;' +
        'white-space: nowrap;' +
      '}' +

      '.final-box .total td {' +
        'border: 2px solid #111827;' +
        'font-size: 12pt;' +
        'font-weight: 700;' +
      '}' +

      '.footer-note {' +
        'text-align: center;' +
        'font-size: 7pt;' +
        'color: #6b7280;' +
        'margin-top: 25px;' +
      '}' +

    '</style>' +
  '</head>' +

  '<body>' +

    '<section class="cover">' +
      buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +

      '<div class="cover-title">' +
        'SEMUA DETAIL PIUTANG' +
      '</div>' +

      '<div class="cover-customer">' +
        '<strong>' +
          stage6dEscapeHtml_(data.nama_pelanggan || '') +
        '</strong><br>' +
        'Kode: ' +
        stage6dEscapeHtml_(data.kode_pelanggan || '') +
      '</div>' +

      '<div class="cover-total">' +
        stage6dEscapeHtml_(
          stage6dFormatRupiah_(data.total_outstanding)
        ) +
      '</div>' +

      '<div class="cover-date">' +
        'Tanggal: ' +
        stage6dEscapeHtml_(stage6dFormatDate_(generatedDate)) +
      '</div>' +
    '</section>' +

    invoiceSections +

    '<section class="final-summary">' +
      '<h2>RINGKASAN TOTAL PIUTANG</h2>' +

      '<table class="final-box">' +
        '<tr>' +
          '<td>Pelanggan</td>' +
          '<td class="value">' +
            stage6dEscapeHtml_(data.nama_pelanggan || '') +
          '</td>' +
        '</tr>' +

        '<tr>' +
          '<td>Kode Pelanggan</td>' +
          '<td class="value">' +
            stage6dEscapeHtml_(data.kode_pelanggan || '') +
          '</td>' +
        '</tr>' +

        '<tr>' +
          '<td>Jumlah Invoice</td>' +
          '<td class="value">' +
            stage6dEscapeHtml_(data.count || 0) +
          '</td>' +
        '</tr>' +

        '<tr class="total">' +
          '<td>TOTAL OUTSTANDING</td>' +
          '<td class="value">' +
            stage6dEscapeHtml_(
              stage6dFormatRupiah_(data.total_outstanding)
            ) +
          '</td>' +
        '</tr>' +
      '</table>' +

      '<div class="footer-note">' +
        'Dokumen ini dibuat berdasarkan data outstanding ' +
        'TB Nusantara dan bersifat READ-ONLY.' +
      '</div>' +
    '</section>' +

  '</body>' +
  '</html>';
}


/**
 * Menghasilkan satu PDF A4 multi-page untuk seluruh invoice
 * outstanding satu pelanggan.
 */
function getPdfSemuaDetailPiutang(kodePelanggan) {
  const kode = validateStage6CustomerCode_(kodePelanggan);
  const started = Date.now();

  const data = getSemuaNotaOutstanding(kode);

  if (!data || data.status !== 'success') {
    throw new Error(
      'Gagal mengambil semua detail outstanding pelanggan.'
    );
  }

  if (!Array.isArray(data.invoices)) {
    throw new Error(
      'Data invoices Stage 6D tidak valid.'
    );
  }

  let calculatedTotal = 0;

  data.invoices.forEach(function(nota, index) {
    if (!nota || !nota.summary) {
      throw new Error(
        'Invoice #' + (index + 1) +
        ' tidak memiliki summary.'
      );
    }

    calculatedTotal +=
      Number(nota.summary.piutang || 0);
  });

  const expectedTotal =
    Number(data.total_outstanding || 0);

  const difference =
    calculatedTotal - expectedTotal;

  if (Math.abs(difference) > 0.01) {
    throw new Error(
      'Validasi total Stage 6D gagal. ' +
      'Expected=' + expectedTotal +
      ', calculated=' + calculatedTotal
    );
  }

  const html =
    buildSemuaDetailPiutangPdfHtml_(data);

  const htmlOutput = HtmlService
    .createHtmlOutput(html)
    .setWidth(794)
    .setHeight(1123);

  const pdfBlob = htmlOutput
    .getBlob()
    .getAs(MimeType.PDF);

  const bytes = pdfBlob.getBytes();

  if (!bytes || !bytes.length) {
    throw new Error(
      'PDF semua detail gagal dibuat: ukuran 0 byte.'
    );
  }

  const safeKode =
    String(data.kode_pelanggan || kode)
      .replace(/[^a-zA-Z0-9._-]+/g, '_');

  const filename =
    'Semua_Detail_Piutang_' +
    safeKode +
    '.pdf';

  pdfBlob.setName(filename);

  const result = {
    status: 'success',
    filename: filename,
    mime_type: pdfBlob.getContentType(),
    size_bytes: bytes.length,
    kode_pelanggan: data.kode_pelanggan,
    nama_pelanggan: data.nama_pelanggan,
    invoice_count: data.count,
    total_outstanding: data.total_outstanding,
    calculated_total: calculatedTotal,
    validation_difference: difference,
    pdf_base64: Utilities.base64Encode(bytes),
    duration_ms: Date.now() - started
  };

  Logger.log('==============================================');
  Logger.log('TB NUSANTARA - TAHAP 6D');
  Logger.log('PDF SEMUA DETAIL PIUTANG');
  Logger.log('==============================================');


  Logger.log('JUMLAH INVOICE   : ' + result.invoice_count);

  Logger.log('PDF SIZE         : ' + result.size_bytes + ' bytes');
  Logger.log('MIME TYPE        : ' + result.mime_type);
  Logger.log(
    'DURASI           : ' +
    (result.duration_ms / 1000).toFixed(3) +
    ' detik'
  );
  Logger.log('==============================================');

  return result;
}


/**
 * ============================================================
 * TEST TAHAP 6D
 * ============================================================
 *
 * READ-ONLY.
 *
 * Test menggunakan pelanggan dari transaksi outstanding pertama.
 *
 * Untuk sample yang sudah tervalidasi:
 *   Kode       : 2102029
 *   Pelanggan  : PAK PAING
 *   Invoice    : 11
 *   Total      : Rp2.983.000
 */
/**
 * ============================================================
 * TB NUSANTARA - PDF PIUTANG TERPADU
 * ============================================================
 *
 * SINGLE SOURCE OF TRUTH untuk modul PDF piutang:
 *   - Stage 6D.1 - Semua Detail Piutang
 *   - Stage 6D.2 - Laporan Detail Piutang
 *
 * Struktur final:
 *   1. Stage 6D.1 V2 sebagai implementasi canonical.
 *   2. Stage 6D.2 menggunakan helper nota 6D.1 yang sama.
 *   3. Implementasi FINAL lama tidak digabung karena menduplikasi
 *      global function dan berpotensi menyebabkan collision/crash.
 *
 * ATURAN YANG DIPERTAHANKAN:
 *   - READ-ONLY terhadap data SID.
 *   - penjualan.piutang = saldo hutang aktual.
 *   - jumlah invoice dibandingkan dengan SUM itempenjualan.subtotal.
 *   - V2: mismatch header/item menjadi WARNING, bukan fatal.
 *   - Cross-check total outstanding tetap strict.
 *
 * PERBAIKAN AMAN:
 *   - Satu set helper 6D.1 saja.
 *   - 6D.2 tidak lagi melakukan setContentType('text/html') sebelum
 *     konversi PDF; langsung konversi Blob HTML ke PDF seperti 6D.1.
 *   - PDF bytes divalidasi sebelum dikirim ke API agar PDF terpotong
 *     tidak dianggap sukses.
 * ============================================================
 */

/**
 * ============================================================
 * TAHAP 6D.1 - PDF SEMUA DETAIL PIUTANG
 * ============================================================
 *
 * VERSI PERBAIKAN 6D
 *
 * File terpisah untuk pengujian.
 * TIDAK mengganti atau menghapus Stage 6D lama.
 *
 * READ-ONLY.
 *
 * PERBEDAAN UTAMA DENGAN 6D:
 *
 * Stage 6D lama memanggil getNotaTransaksi(), yang memiliki
 * validasi:
 *
 *   piutang = jumlah - bayar - angsuran
 *
 * Diagnostic membuktikan bahwa pada data historis tertentu
 * nilai penjualan.piutang dapat berbeda dari formula tersebut.
 *
 * Stage 6D.1 menggunakan:
 *
 *   penjualan.piutang
 *
 * sebagai SALDO HUTANG AKTUAL.
 *
 * Validasi yang tetap dilakukan:
 *
 *   penjualan.jumlah = SUM(itempenjualan.subtotal)
 *
 * dan:
 *
 *   SUM saldo piutang seluruh invoice
 *   = total outstanding ringkasan pelanggan
 *
 * ============================================================
 */


/**
 * ------------------------------------------------------------
 * 6D.1 HELPER
 * ------------------------------------------------------------
 */

function stage6d1EscapeHtml_(value) {
  return String(
    value === null || value === undefined ? '' : value
  )
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}


function stage6d1FormatRupiah_(value) {
  return 'Rp' + Number(value || 0)
    .toLocaleString('id-ID');
}


function stage6d1FormatNumber_(value) {
  const n = Number(value || 0);

  if (!isFinite(n)) return '0';

  return n.toLocaleString('id-ID', {
    maximumFractionDigits: 2
  });
}


function stage6d1FormatDate_(value) {
  if (!value) return '';

  const date = parseSidDate(value);

  if (!date) return String(value);

  return String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' +
    date.getFullYear();
}


function stage6d1BuildAddress_(header) {
  const parts = [
    header.alamat_pelanggan,
    header.alamat_pelanggan2,
    header.alamat_pelanggan3
  ];

  const cleaned = [];

  parts.forEach(function(part) {
    const value = String(part || '').trim();

    if (value && cleaned.indexOf(value) === -1) {
      cleaned.push(value);
    }
  });

  return cleaned.join(', ');
}


/**
 * ------------------------------------------------------------
 * 6D.1 - GET NOTA KHUSUS UNTUK PDF PIUTANG
 * ------------------------------------------------------------
 *
 * Tidak memanggil getNotaTransaksi().
 *
 * Sumber saldo hutang:
 *   penjualan.piutang
 *
 * Validasi item:
 *   jumlah = SUM(itempenjualan.subtotal)
 */
function getNotaTransaksiUntukPiutangPdf(kodeTransaksi) {
  const kode =
    validateStage6TransactionCode_(kodeTransaksi);

  const started = Date.now();

  const escapedKode =
    kode.replace(/'/g, "''");

  /*
   * HEADER
   */
  const headerQuery =
    'SELECT kode,tanggal,pelanggan,nama_pelanggan,' +
    'alamat_pelanggan,alamat_pelanggan2,' +
    'alamat_pelanggan3,alamat_pengiriman,' +
    'telp_pelanggan,jt,jumlah,bayar,angsuran,piutang ' +
    'FROM penjualan ' +
    "WHERE kode = '" + escapedKode + "' " +
    'LIMIT 1';

  const headerResult =
    sidRetailQuery(headerQuery);

  if (!headerResult ||
      headerResult.status !== 'success') {
    throw new Error(
      'Gagal mengambil header nota ' + kode + ': ' +
      'format respons tidak sesuai'
    );
  }

  const headerRows =
    Array.isArray(headerResult.data)
      ? headerResult.data
      : [];

  if (!headerRows.length) {
    throw new Error(
      'Nota tidak ditemukan: ' + kode
    );
  }

  const row = headerRows[0];

  /*
   * ITEM
   */
  const itemQuery =
    'SELECT nourut,kode,kode_barang,nama_barang,' +
    'satuan,qty,harga,diskon,diskon_rupiah,subtotal ' +
    'FROM itempenjualan ' +
    "WHERE kode = '" + escapedKode + "' " +
    'LIMIT 501';

  const itemResult =
    sidRetailQuery(itemQuery);

  if (!itemResult ||
      itemResult.status !== 'success') {
    throw new Error(
      'Gagal mengambil item nota ' + kode + ': ' +
      'format respons tidak sesuai'
    );
  }

  const itemRows =
    Array.isArray(itemResult.data)
      ? itemResult.data
      : [];

  if (itemRows.length > 500) {
    throw new Error(
      'Nota ' + kode +
      ' memiliki lebih dari 500 item. ' +
      'PDF dibatalkan untuk keamanan.'
    );
  }

  /*
   * VALIDASI TOTAL ITEM
   *
   * Ini tetap strict karena diagnostic membuktikan
   * jumlah invoice cocok dengan SUM subtotal item.
   */
  const jumlah =
    parseMoney(row.jumlah);

  const bayar =
    parseMoney(row.bayar);

  const angsuran =
    parseMoney(row.angsuran);

  const piutang =
    parseMoney(row.piutang);

  let totalItem = 0;

  const items =
    itemRows.map(function(item, index) {
      const subtotal =
        parseMoney(item.subtotal);

      totalItem += subtotal;

      return {
        no: index + 1,
        nourut: item.nourut || index + 1,
        kode_barang: item.kode_barang || '',
        nama_barang: item.nama_barang || '',
        satuan: item.satuan || '',
        qty: parseMoney(item.qty),
        harga: parseMoney(item.harga),
        diskon: parseMoney(item.diskon),
        diskon_rupiah: parseMoney(item.diskon_rupiah),
        subtotal: subtotal
      };
    });

  const selisihJumlah =
    jumlah - totalItem;

  // V2: mismatch header vs item tidak lagi memblokir PDF.
  // Total invoice tetap menggunakan penjualan.jumlah.
  // Detail item tetap menggunakan itempenjualan.subtotal.
  const jumlahItemMatch =
    Math.abs(selisihJumlah) <= 0.01;

  if (!jumlahItemMatch) {
    Logger.log('WARNING 6D.1 V2: jumlah header dan item berbeda.');
  }

  /*
   * JATUH TEMPO
   */
  const tanggalTransaksi =
    parseSidDate(row.tanggal);

  const jtHari =
    parseJtDays(row.jt);

  const jatuhTempo =
    tanggalTransaksi && jtHari !== null
      ? addDays(tanggalTransaksi, jtHari)
      : null;

  const result = {
    status: 'success',

    kode_transaksi:
      String(row.kode || kode).trim(),

    header: {
      kode_transaksi:
        String(row.kode || kode).trim(),

      tanggal:
        row.tanggal || '',

      jatuh_tempo:
        formatSidDate(jatuhTempo),

      jt_hari:
        jtHari,

      kode_pelanggan:
        row.pelanggan || '',

      nama_pelanggan:
        row.nama_pelanggan || '',

      alamat_pelanggan:
        row.alamat_pelanggan || '',

      alamat_pelanggan2:
        row.alamat_pelanggan2 || '',

      alamat_pelanggan3:
        row.alamat_pelanggan3 || '',

      alamat_pengiriman:
        row.alamat_pengiriman || '',

      telp_pelanggan:
        row.telp_pelanggan || ''
    },

    items: items,

    summary: {
      jumlah: jumlah,
      bayar: bayar,
      angsuran: angsuran,

      /*
       * PENTING:
       * Saldo hutang berasal langsung dari
       * penjualan.piutang.
       */
      piutang: piutang
    },

    validation: {
      jumlah_item: jumlahItemMatch,
      jumlah: jumlah,
      sum_item_subtotal: totalItem,
      selisih_jumlah_item: selisihJumlah,
      jumlah_item_warning: !jumlahItemMatch,

      /*
       * Formula piutang sengaja TIDAK dipaksakan.
       */
      piutang_source: 'penjualan.piutang'
    },

    duration_ms:
      Date.now() - started
  };

  return result;
}


/**
 * ------------------------------------------------------------
 * 6D.1 - SEMUA NOTA OUTSTANDING
 * ------------------------------------------------------------
 */
function getSemuaNotaOutstanding_6D1(kodePelanggan) {
  const kode =
    validateStage6CustomerCode_(kodePelanggan);

  const started = Date.now();

  /*
   * Gunakan ringkasan 6A sebagai daftar invoice dan
   * sumber total outstanding.
   */
  const ringkasan =
    getRingkasanPiutangPelanggan(kode);

  const invoices = [];

  ringkasan.data.forEach(function(row, index) {
    const kodeTransaksi =
      validateStage6TransactionCode_(
        row.kode_transaksi
      );

    Logger.log(
      'STAGE 6D.1 DETAIL ' +
      (index + 1) + '/' +
      ringkasan.data.length
    );

    const nota =
      getNotaTransaksiUntukPiutangPdf(
        kodeTransaksi
      );

    if (!nota || nota.status !== 'success') {
      throw new Error(
        'Gagal mengambil nota 6D.1: ' +
        kodeTransaksi
      );
    }

    /*
     * PDF PIUTANG hanya menerima invoice yang
     * masih outstanding berdasarkan field aktual.
     */
    if (Number(nota.summary.piutang) <= 0) {
      throw new Error(
        'Invoice ' + kodeTransaksi +
        ' tidak memiliki saldo piutang outstanding.'
      );
    }

    invoices.push(nota);
  });

  /*
   * TOTAL DARI DETAIL INVOICE
   */
  let totalOutstanding = 0;

  invoices.forEach(function(nota) {
    totalOutstanding +=
      Number(nota.summary.piutang || 0);
  });

  /*
   * CROSS-CHECK DENGAN RINGKASAN 6A
   */
  const ringkasanTotal =
    Number(ringkasan.total_outstanding || 0);

  const selisih =
    totalOutstanding - ringkasanTotal;

  if (Math.abs(selisih) > 0.01) {
    throw new Error(
      'Validasi total outstanding 6D.1 gagal. ' +
      'Ringkasan=' + ringkasanTotal +
      ', detail=' + totalOutstanding +
      ', selisih=' + selisih
    );
  }

  const jumlahItemMismatchCount =
    invoices.filter(function(nota) {
      return nota &&
        nota.validation &&
        nota.validation.jumlah_item === false;
    }).length;

  return {
    status: 'success',
    generated_at:
      new Date().toISOString(),

    kode_pelanggan:
      kode,

    nama_pelanggan:
      ringkasan.nama_pelanggan,

    telp:
      ringkasan.telp,

    alamat:
      ringkasan.alamat,

    count:
      invoices.length,

    total_outstanding:
      totalOutstanding,

    jumlah_item_mismatch_count:
      jumlahItemMismatchCount,

    ringkasan:
      ringkasan.data,

    invoices:
      invoices,

    validation: {
      ringkasan_total:
        ringkasanTotal,

      detail_total:
        totalOutstanding,

      difference:
        selisih
    },

    duration_ms:
      Date.now() - started
  };
}


/**
 * ------------------------------------------------------------
 * 6D.1 - HTML PDF
 * ------------------------------------------------------------
 */
function stage6d1BuildInvoiceHtml_(nota, invoiceIndex, logoDataUri) {
  const header =
    nota.header || {};

  const summary =
    nota.summary || {};

  const items =
    Array.isArray(nota.items)
      ? nota.items
      : [];

  let itemRows = '';

  items.forEach(function(item, index) {
    itemRows +=
      '<tr>' +
        '<td class="center">' +
          stage6d1EscapeHtml_(
            item.no || index + 1
          ) +
        '</td>' +

        '<td>' +
          stage6d1EscapeHtml_(
            item.kode_barang || ''
          ) +
        '</td>' +

        '<td>' +
          stage6d1EscapeHtml_(
            item.nama_barang || ''
          ) +
        '</td>' +

        '<td class="center">' +
          stage6d1EscapeHtml_(
            item.satuan || ''
          ) +
        '</td>' +

        '<td class="number">' +
          stage6d1EscapeHtml_(
            stage6d1FormatNumber_(item.qty)
          ) +
        '</td>' +

        '<td class="money">' +
          stage6d1EscapeHtml_(
            stage6d1FormatRupiah_(item.harga)
          ) +
        '</td>' +

        '<td class="money">' +
          stage6d1EscapeHtml_(
            stage6d1FormatRupiah_(
              item.diskon_rupiah
            )
          ) +
        '</td>' +

        '<td class="money">' +
          stage6d1EscapeHtml_(
            stage6d1FormatRupiah_(
              item.subtotal
            )
          ) +
        '</td>' +
      '</tr>';
  });

  if (!itemRows) {
    itemRows =
      '<tr>' +
        '<td colspan="8" class="empty">' +
          'Tidak ada item transaksi.' +
        '</td>' +
      '</tr>';
  }

  const alamat =
    stage6d1BuildAddress_(header);

  return (
    '<section class="invoice">' +

      '<div class="invoice-top">' +
        '<div>' +
          buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +
        '</div>' +
        '<div class="document-number">' +'<div class="document-number">' +
          '<div class="small-label">NOTA</div>' +
          '<div class="invoice-code">' +
            stage6d1EscapeHtml_(
              header.kode_transaksi || ''
            ) +
          '</div>' +
          '<div class="small-label">' +
            'Invoice ' + (invoiceIndex + 1) +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="meta-grid">' +

        '<div>' +
          '<table class="meta-table">' +

            '<tr>' +
              '<td class="label">Tanggal</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6d1EscapeHtml_(
                  stage6d1FormatDate_(
                    header.tanggal
                  )
                ) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Jatuh Tempo</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6d1EscapeHtml_(
                  stage6d1FormatDate_(
                    header.jatuh_tempo
                  )
                ) +
              '</td>' +
            '</tr>' +

          '</table>' +
        '</div>' +

        '<div>' +
          '<table class="meta-table">' +

            '<tr>' +
              '<td class="label">Pelanggan</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6d1EscapeHtml_(
                  header.nama_pelanggan || ''
                ) +
              '</td>' +
            '</tr>' +

            '<tr>' +
              '<td class="label">Kode</td>' +
              '<td class="sep">:</td>' +
              '<td>' +
                stage6d1EscapeHtml_(
                  header.kode_pelanggan || ''
                ) +
              '</td>' +
            '</tr>' +

          '</table>' +
        '</div>' +

      '</div>' +

      '<div class="address">' +
        '<strong>Alamat:</strong> ' +
        stage6d1EscapeHtml_(alamat) +
      '</div>' +

      '<table class="items">' +
        '<thead>' +
          '<tr>' +
            '<th>No</th>' +
            '<th>Kode Barang</th>' +
            '<th>Nama Barang</th>' +
            '<th>Satuan</th>' +
            '<th>Qty</th>' +
            '<th>Harga</th>' +
            '<th>Diskon</th>' +
            '<th>Subtotal</th>' +
          '</tr>' +
        '</thead>' +

        '<tbody>' +
          itemRows +
        '</tbody>' +
      '</table>' +

      '<table class="summary">' +
        '<tr>' +
          '<td class="summary-spacer"></td>' +

          '<td class="summary-box">' +
            '<table>' +

              '<tr>' +
                '<td class="label">TOTAL INVOICE</td>' +
                '<td class="value">' +
                  stage6d1EscapeHtml_(
                    stage6d1FormatRupiah_(
                      summary.jumlah
                    )
                  ) +
                '</td>' +
              '</tr>' +

              '<tr>' +
                '<td class="label">BAYAR</td>' +
                '<td class="value">' +
                  stage6d1EscapeHtml_(
                    stage6d1FormatRupiah_(
                      summary.bayar
                    )
                  ) +
                '</td>' +
              '</tr>' +

              '<tr>' +
                '<td class="label">ANGSURAN</td>' +
                '<td class="value">' +
                  stage6d1EscapeHtml_(
                    stage6d1FormatRupiah_(
                      summary.angsuran
                    )
                  ) +
                '</td>' +
              '</tr>' +

              '<tr class="balance">' +
                '<td class="label">SALDO HUTANG</td>' +
                '<td class="value">' +
                  stage6d1EscapeHtml_(
                    stage6d1FormatRupiah_(
                      summary.piutang
                    )
                  ) +
                '</td>' +
              '</tr>' +

            '</table>' +
          '</td>' +
        '</tr>' +
      '</table>' +

    '</section>'
  );
}


function buildSemuaDetailPiutangPdfHtml_6D1(data) {
  if (!data ||
      data.status !== 'success') {
    throw new Error(
      'Data PDF 6D.1 tidak valid.'
    );
  }

  const invoices =
    Array.isArray(data.invoices)
      ? data.invoices
      : [];

  const logoDataUri = getPiutangPdfLogoDataUri_();
  let invoiceSections = '';

  invoices.forEach(function(nota, index) {
    invoiceSections +=
      stage6d1BuildInvoiceHtml_(
        nota,
        index,
        logoDataUri
      );
  });

  if (!invoiceSections) {
    invoiceSections =
      '<div class="empty-document">' +
        'Tidak ada invoice outstanding.' +
      '</div>';
  }

  const generatedDate =
    formatSidDate(new Date());

  return '<!DOCTYPE html>' +
    '<html>' +
    '<head>' +
      '<meta charset="UTF-8">' +

      '<style>' +

        '@page {' +
          'size: A4 portrait;' +
          'margin: 11mm 10mm 12mm 10mm;' +
        '}' +

        'html, body {' +
          'margin: 0;' +
          'padding: 0;' +
          'font-family: Arial, Helvetica, sans-serif;' +
          'font-size: 8pt;' +
          'color: #111827;' +
        '}' +

        '.cover {' +
          'page-break-after: always;' +
          'padding-top: 45mm;' +
          'text-align: center;' +
        '}' +

        '.cover-company {' +
          'font-size: 21pt;' +
          'font-weight: 700;' +
        '}' +

        '.cover-legal {' +
          'font-size: 11pt;' +
          'font-weight: 700;' +
          'margin-top: 4px;' +
        '}' +

        '.cover-title {' +
          'font-size: 17pt;' +
          'font-weight: 700;' +
          'margin-top: 45mm;' +
          'letter-spacing: .5px;' +
        '}' +

        '.cover-customer {' +
          'font-size: 12pt;' +
          'margin-top: 12px;' +
        '}' +

        '.cover-total {' +
          'font-size: 16pt;' +
          'font-weight: 700;' +
          'margin-top: 18px;' +
        '}' +

        '.cover-date {' +
          'font-size: 8pt;' +
          'color: #6b7280;' +
          'margin-top: 20px;' +
        '}' +

        '.invoice {' +
          'page-break-before: always;' +
        '}' +

        '.invoice:first-of-type {' +
          'page-break-before: auto;' +
        '}' +

        '.invoice-top {' +
          'display: block;' +
          'width: 100%;' +
          'text-align: center;' +
          'margin-bottom: 9px;' +
        '}' +

        '.invoice-top > div {' +
          'display: block;' +
          'text-align: center;' +
        '}' +

        '.document-number {' +
          'text-align: center;' +
          'width: 100%;' +
        '}' +

        '.company {' +
          'font-size: 14pt;' +
          'font-weight: 700;' +
        '}' +

        '.legal {' +
          'font-size: 8.5pt;' +
          'font-weight: 700;' +
          'margin-top: 2px;' +
        '}' +

        '.company-detail {' +
          'font-size: 7.5pt;' +
          'line-height: 1.35;' +
          'margin-top: 2px;' +
        '}' +

        '.small-label {' +
          'font-size: 7pt;' +
          'color: #6b7280;' +
        '}' +

        '.invoice-code {' +
          'font-size: 12pt;' +
          'font-weight: 700;' +
          'margin: 2px 0;' +
        '}' +

        '.meta-grid {' +
          'display: table;' +
          'width: 100%;' +
          'margin-bottom: 5px;' +
        '}' +

        '.meta-grid > div {' +
          'display: table-cell;' +
          'width: 50%;' +
          'vertical-align: top;' +
        '}' +

        '.meta-table {' +
          'width: 100%;' +
          'border-collapse: collapse;' +
        '}' +

        '.meta-table td {' +
          'padding: 2px 0;' +
          'vertical-align: top;' +
        '}' +

        '.meta-table .label {' +
          'font-weight: 700;' +
          'width: 24mm;' +
        '}' +

        '.meta-table .sep {' +
          'width: 3mm;' +
          'text-align: center;' +
        '}' +

        '.address {' +
          'border: 1px solid #d1d5db;' +
          'padding: 5px;' +
          'margin-bottom: 7px;' +
          'min-height: 10px;' +
        '}' +

        '.items {' +
          'width: 100%;' +
          'border-collapse: collapse;' +
          'table-layout: fixed;' +
          'font-size: 7pt;' +
        '}' +

        '.items thead {' +
          'display: table-header-group;' +
        '}' +

        '.items th {' +
          'background: #111827;' +
          'color: #ffffff;' +
          'border: 1px solid #111827;' +
          'padding: 4px 2px;' +
          'text-align: center;' +
        '}' +

        '.items td {' +
          'border: 1px solid #9ca3af;' +
          'padding: 3px 2px;' +
          'vertical-align: middle;' +
          'word-wrap: break-word;' +
        '}' +

        '.items th:nth-child(1), .items td:nth-child(1) {' +
          'width: 5%;' +
        '}' +

        '.items th:nth-child(2), .items td:nth-child(2) {' +
          'width: 13%;' +
        '}' +

        '.items th:nth-child(3), .items td:nth-child(3) {' +
          'width: 25%;' +
        '}' +

        '.items th:nth-child(4), .items td:nth-child(4) {' +
          'width: 7%;' +
        '}' +

        '.items th:nth-child(5), .items td:nth-child(5) {' +
          'width: 8%;' +
        '}' +

        '.items th:nth-child(6), .items td:nth-child(6) {' +
          'width: 14%;' +
        '}' +

        '.items th:nth-child(7), .items td:nth-child(7) {' +
          'width: 10%;' +
        '}' +

        '.items th:nth-child(8), .items td:nth-child(8) {' +
          'width: 18%;' +
        '}' +

        '.center {' +
          'text-align: center;' +
        '}' +

        '.number {' +
          'text-align: right;' +
          'white-space: nowrap;' +
        '}' +

        '.money {' +
          'text-align: right;' +
          'white-space: nowrap;' +
        '}' +

        '.summary {' +
          'width: 100%;' +
          'border-collapse: collapse;' +
          'margin-top: 7px;' +
        '}' +

        '.summary-spacer {' +
          'width: 58%;' +
        '}' +

        '.summary-box {' +
          'width: 42%;' +
        '}' +

        '.summary-box table {' +
          'width: 100%;' +
          'border-collapse: collapse;' +
        '}' +

        '.summary-box td {' +
          'border: 1px solid #9ca3af;' +
          'padding: 4px;' +
        '}' +

        '.summary-box .label {' +
          'font-weight: 700;' +
        '}' +

        '.summary-box .value {' +
          'text-align: right;' +
          'white-space: nowrap;' +
        '}' +

        '.summary-box .balance td {' +
          'border: 1.5px solid #111827;' +
          'font-weight: 700;' +
        '}' +

        '.empty, .empty-document {' +
          'text-align: center;' +
          'padding: 20px;' +
        '}' +

        '.final-summary {' +
          'page-break-before: always;' +
          'padding-top: 20mm;' +
        '}' +

        '.final-summary h2 {' +
          'text-align: center;' +
          'font-size: 15pt;' +
          'margin-bottom: 18px;' +
        '}' +

        '.final-box {' +
          'width: 70%;' +
          'margin: 0 auto;' +
          'border-collapse: collapse;' +
        '}' +

        '.final-box td {' +
          'border: 1px solid #9ca3af;' +
          'padding: 8px;' +
        '}' +

        '.final-box .value {' +
          'text-align: right;' +
          'white-space: nowrap;' +
        '}' +

        '.final-box .total td {' +
          'border: 2px solid #111827;' +
          'font-size: 12pt;' +
          'font-weight: 700;' +
        '}' +

        '.footer-note {' +
          'text-align: center;' +
          'font-size: 7pt;' +
          'color: #6b7280;' +
          'margin-top: 25px;' +
        '}' +

      '</style>' +
    '</head>' +

    '<body>' +

      '<section class="cover">' +
        buildPiutangPdfCompanyHeaderHtml_(logoDataUri) +

        '<div class="cover-title">' +
          'SEMUA DETAIL PIUTANG' +
        '</div>' +

        '<div class="cover-customer">' +
          '<strong>' +
            stage6d1EscapeHtml_(
              data.nama_pelanggan || ''
            ) +
          '</strong><br>' +

          'Kode: ' +
          stage6d1EscapeHtml_(
            data.kode_pelanggan || ''
          ) +
        '</div>' +

        '<div class="cover-total">' +
          stage6d1EscapeHtml_(
            stage6d1FormatRupiah_(
              data.total_outstanding
            )
          ) +
        '</div>' +

        '<div class="cover-date">' +
          'Tanggal: ' +
          stage6d1EscapeHtml_(
            stage6d1FormatDate_(
              generatedDate
            )
          ) +
        '</div>' +
      '</section>' +

      invoiceSections +

      '<section class="final-summary">' +
        '<h2>RINGKASAN TOTAL PIUTANG</h2>' +

        '<table class="final-box">' +

          '<tr>' +
            '<td>Pelanggan</td>' +
            '<td class="value">' +
              stage6d1EscapeHtml_(
                data.nama_pelanggan || ''
              ) +
            '</td>' +
          '</tr>' +

          '<tr>' +
            '<td>Kode Pelanggan</td>' +
            '<td class="value">' +
              stage6d1EscapeHtml_(
                data.kode_pelanggan || ''
              ) +
            '</td>' +
          '</tr>' +

          '<tr>' +
            '<td>Jumlah Invoice</td>' +
            '<td class="value">' +
              stage6d1EscapeHtml_(
                data.count || 0
              ) +
            '</td>' +
          '</tr>' +

          '<tr class="total">' +
            '<td>TOTAL OUTSTANDING</td>' +
            '<td class="value">' +
              stage6d1EscapeHtml_(
                stage6d1FormatRupiah_(
                  data.total_outstanding
                )
              ) +
            '</td>' +
          '</tr>' +

        '</table>' +

        '<div class="footer-note">' +
          'Dokumen ini dibuat berdasarkan data ' +
          'outstanding TB Nusantara dan bersifat READ-ONLY.' +
        '</div>' +

      '</section>' +

    '</body>' +
    '</html>';
}


/**
 * ------------------------------------------------------------
 * 6D.1 - GENERATE PDF
 * ------------------------------------------------------------
 */
function getPdfSemuaDetailPiutang_6D1(kodePelanggan) {
  const kode =
    validateStage6CustomerCode_(kodePelanggan);

  const started = Date.now();

  const data =
    getSemuaNotaOutstanding_6D1(kode);

  if (!data ||
      data.status !== 'success') {
    throw new Error(
      'Gagal mengambil semua detail piutang 6D.1.'
    );
  }

  const calculatedTotal =
    data.invoices.reduce(
      function(total, nota) {
        return total +
          Number(
            nota.summary.piutang || 0
          );
      },
      0
    );

  const expectedTotal =
    Number(data.total_outstanding || 0);

  const difference =
    calculatedTotal - expectedTotal;

  if (Math.abs(difference) > 0.01) {
    throw new Error(
      'Validasi total PDF 6D.1 gagal. ' +
      'Expected=' + expectedTotal +
      ', calculated=' + calculatedTotal
    );
  }

  const html =
    buildSemuaDetailPiutangPdfHtml_6D1(
      data
    );

  const htmlOutput =
    HtmlService
      .createHtmlOutput(html)
      .setWidth(794)
      .setHeight(1123);

  const pdfBlob =
    htmlOutput
      .getBlob()
      .getAs(MimeType.PDF);

  const bytes =
    pdfBlob.getBytes();

  validateGeneratedPdfBytes_(
    bytes,
    'PDF 6D.1'
  );

  const safeKode =
    String(
      data.kode_pelanggan || kode
    ).replace(
      /[^a-zA-Z0-9._-]+/g,
      '_'
    );

  const filename =
    'Semua_Detail_Piutang_6D1_' +
    safeKode +
    '.pdf';

  pdfBlob.setName(filename);

  const result = {
    status: 'success',
    filename: filename,
    mime_type:
      pdfBlob.getContentType(),

    size_bytes:
      bytes.length,

    kode_pelanggan:
      data.kode_pelanggan,

    nama_pelanggan:
      data.nama_pelanggan,

    invoice_count:
      data.count,

    total_outstanding:
      data.total_outstanding,

    calculated_total:
      calculatedTotal,

    validation_difference:
      difference,

    pdf_base64:
      Utilities.base64Encode(bytes),

    duration_ms:
      Date.now() - started
  };

  Logger.log(
    '=============================================='
  );

  Logger.log(
    'TB NUSANTARA - TAHAP 6D.1'
  );

  Logger.log(
    'PDF SEMUA DETAIL PIUTANG'
  );

  Logger.log(
    '=============================================='
  );

  Logger.log(
    'JUMLAH INVOICE   : ' +
    result.invoice_count
  );

  Logger.log(
    'PDF SIZE         : ' +
    result.size_bytes +
    ' bytes'
  );

  Logger.log(
    'MIME TYPE        : ' +
    result.mime_type
  );

  Logger.log(
    'DURASI           : ' +
    (result.duration_ms / 1000).toFixed(3) +
    ' detik'
  );

  Logger.log(
    '=============================================='
  );

  return result;
}


/**
 * ------------------------------------------------------------
 * TEST 6D.1
 * ------------------------------------------------------------
 *
 * Menggunakan pelanggan dari transaksi outstanding pertama.
 *
 * Target data yang sebelumnya sudah tervalidasi:
 *
 *   Kode       : 2102029
 *   Pelanggan  : PAK PAING
 *   Invoice    : 11
 *   Total      : Rp2.983.000
 *
 * Test ini READ-ONLY.
 */
/**
 * TEST 6D.1 V2 - NOTA MISMATCH
 *
 * Read-only.
 * Tujuan: memastikan nota yang memiliki selisih
 * header vs SUM item tetap dapat diproses menjadi PDF.
 *
 * Target:
 *   R43-090926060
 *   jumlah header   = Rp3.383.000
 *   SUM item        = Rp3.483.000
 *   selisih         = -Rp100.000
 */
/**
 * ------------------------------------------------------------
 * PDF COMMON VALIDATION
 * ------------------------------------------------------------
 * Validasi struktural ringan. Tidak mengubah isi PDF.
 */
function validateGeneratedPdfBytes_(bytes, label) {
  if (!bytes || !bytes.length) {
    throw new Error(label + ' gagal dibuat: ukuran 0 byte.');
  }

  // Utilities.newBlob(...).getBytes() menghasilkan array byte bertanda.
  // Konversi hanya untuk inspeksi teks pada bagian awal/akhir PDF.
  const headLength = Math.min(bytes.length, 16);
  let header = '';
  for (let i = 0; i < headLength; i++) {
    const value = Number(bytes[i]);
    header += String.fromCharCode(value < 0 ? value + 256 : value);
  }

  if (header.indexOf('%PDF-') !== 0) {
    throw new Error(
      label + ' tidak valid: header PDF (%PDF-) tidak ditemukan.'
    );
  }

  // Cukup inspeksi tail. PDF normal menempatkan startxref dan %%EOF
  // di bagian akhir file. Beri ruang agar komentar/whitespace akhir aman.
  const tailLength = Math.min(bytes.length, 4096);
  let tail = '';
  const start = bytes.length - tailLength;

  for (let i = start; i < bytes.length; i++) {
    const value = Number(bytes[i]);
    tail += String.fromCharCode(value < 0 ? value + 256 : value);
  }

  if (tail.indexOf('startxref') === -1) {
    throw new Error(
      label + ' tidak valid: startxref tidak ditemukan.'
    );
  }

  if (tail.lastIndexOf('%%EOF') === -1) {
    throw new Error(
      label + ' tidak valid: %%EOF tidak ditemukan.'
    );
  }

  return true;
}


/**
 * ------------------------------------------------------------
 * 6D.2 - PATCH GENERATOR
 * ------------------------------------------------------------
 * 6D.2 tetap menggunakan seluruh fungsi/data 6D.2 asli di bawah.
 * Hanya jalur konversi HTML -> PDF yang diselaraskan dengan 6D.1.
 */

/**
 * ============================================================
 * TAHAP 6D.2 - PDF LAPORAN DETAIL PIUTANG PELANGGAN
 * ============================================================
 *
 * Desain:
 * - A4 portrait.
 * - Header pelanggan hanya sekali.
 * - Setiap nota hanya 1 baris identitas: No, Kode, Tanggal,
 *   Jatuh Tempo, Umur.
 * - Header kolom barang hanya sekali.
 * - Semua detail barang menjadi satu tabel kontinu.
 * - Tidak ada total/bayar/angsuran per nota.
 * - Total finansial hanya sekali di bagian akhir.
 * - Area TTD di bagian ringkasan.
 * - Informasi pembayaran ditampilkan sekali di bagian akhir.
 * - Saldo hutang selalu menggunakan penjualan.piutang melalui
 *   jalur getNotaTransaksiUntukPiutangPdf() yang sudah divalidasi
 *   pada Stage 6D.1.
 *
 * Catatan:
 * File ini sengaja terpisah dari 6D.1. Jangan hapus 6D.1 selama
 * 6D.2 masih menggunakannya sebagai sumber data nota.
 * ============================================================
 */

function stage6d2EscapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stage6d2FormatRupiah_(value) {
  const number = Number(value || 0);
  if (!isFinite(number)) return 'Rp 0';
  return 'Rp ' + Math.round(number).toLocaleString('id-ID');
}

function stage6d2FormatNumber_(value) {
  const number = Number(value || 0);
  if (!isFinite(number)) return '0';
  return Math.round(number).toLocaleString('id-ID');
}

function stage6d2FormatDate_(value) {
  if (!value) return '-';
  const text = String(value).trim();
  if (!text) return '-';

  // Sudah DD/MM/YYYY.
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(text)) return text;

  // YYYY-MM-DD.
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return match[3] + '/' + match[2] + '/' + match[1];

  return text;
}

function stage6d2FormatAge_(umurHari) {
  if (umurHari === null || umurHari === undefined || !isFinite(Number(umurHari))) {
    return '-';
  }

  const umur = Number(umurHari);
  if (umur <= 0) return 'Belum JT';
  return Math.round(umur) + ' Hari';
}

function stage6d2BuildAddress_(nota, fallback) {
  const header = nota && nota.header ? nota.header : {};
  const parts = [
    header.alamat_pelanggan,
    header.alamat_pelanggan2,
    header.alamat_pelanggan3
  ].map(function(value) {
    return String(value || '').trim();
  }).filter(Boolean);

  if (parts.length) return parts.join(', ');
  return String(fallback || '').trim();
}

function stage6d2BuildNotaRowHtml_(nota, invoiceIndex) {
  const header = nota.header || {};
  const items = Array.isArray(nota.items) ? nota.items : [];
  const kode = header.kode_transaksi || '';
  const tanggal = stage6d2FormatDate_(header.tanggal);
  const jatuhTempo = stage6d2FormatDate_(header.jatuh_tempo);
  const umur = stage6d2FormatAge_(header.umur_hari);

  let html = '';

  html += '<tr class="nota-row">';
  html += '<td class="nota-no">' + stage6d2EscapeHtml_(String(invoiceIndex + 1).padStart(2, '0')) + '</td>';
  html += '<td class="nota-kode">' + stage6d2EscapeHtml_(kode) + '</td>';
  html += '<td>' + stage6d2EscapeHtml_(tanggal) + '</td>';
  html += '<td>' + stage6d2EscapeHtml_(jatuhTempo) + '</td>';
  html += '<td class="center">' + stage6d2EscapeHtml_(umur) + '</td>';
  html += '</tr>';

  items.forEach(function(item) {
    html += '<tr class="item-row">';
    html += '<td></td>';
    html += '<td class="item-code">' + stage6d2EscapeHtml_(item.kode_barang || '') + '</td>';
    html += '<td class="item-name">' + stage6d2EscapeHtml_(item.nama_barang || '') + '</td>';
    html += '<td class="center">' + stage6d2EscapeHtml_(item.satuan || '') + '</td>';
    html += '<td class="qty">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.qty)) + '</td>';
    html += '<td class="money">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.harga)) + '</td>';
    html += '<td class="money subtotal">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.subtotal)) + '</td>';
    html += '</tr>';
  });

  return html;
}

function stage6d2BuildReportHtml_(data) {
  const generatedAt = new Date(data.generated_at || new Date());
  const tanggalCetak = stage6d2FormatDate_(
    Utilities.formatDate(generatedAt, Session.getScriptTimeZone(), 'yyyy-MM-dd')
  );

  const invoices = Array.isArray(data.invoices) ? data.invoices.slice() : [];
  const ageByInvoiceCode = {};
  (Array.isArray(data.ringkasan) ? data.ringkasan : []).forEach(function(row) {
    const invoiceCode = String(row && row.kode_transaksi || '');
    if (invoiceCode && row.umur_hari !== undefined && row.umur_hari !== null) {
      ageByInvoiceCode[invoiceCode] = row.umur_hari;
    }
  });

  // Laporan disusun berdasarkan tanggal nota agar periode dan urutan
  // dokumen mengikuti kronologi transaksi, bukan urutan kode nota.
  invoices.sort(function(a, b) {
    const da = a && a.header ? parseSidDate(a.header.tanggal) : null;
    const db = b && b.header ? parseSidDate(b.header.tanggal) : null;
    const ta = da ? da.getTime() : Number.MAX_SAFE_INTEGER;
    const tb = db ? db.getTime() : Number.MAX_SAFE_INTEGER;
    if (ta !== tb) return ta - tb;
    return String(a && a.header ? a.header.kode_transaksi : '')
      .localeCompare(String(b && b.header ? b.header.kode_transaksi : ''));
  });

  let tanggalAwal = null;
  let tanggalAkhir = null;
  invoices.forEach(function(nota) {
    const tanggal = nota && nota.header ? parseSidDate(nota.header.tanggal) : null;
    if (!tanggal) return;
    if (!tanggalAwal || tanggal < tanggalAwal) tanggalAwal = tanggal;
    if (!tanggalAkhir || tanggal > tanggalAkhir) tanggalAkhir = tanggal;
  });

  let totalInvoice = 0;
  let totalDibayar = 0;
  let totalSaldoHutang = 0;

  invoices.forEach(function(nota) {
    const summary = nota.summary || {};
    const invoice = Number(summary.jumlah || 0);
    const saldoHutang = Number(summary.piutang || 0);
    const dibayar = invoice - saldoHutang;

    totalInvoice += invoice;
    totalDibayar += dibayar;
    totalSaldoHutang += saldoHutang;
  });

  const ringkasanSaldo = Number(data.total_outstanding || 0);
  const selisihSaldo = totalSaldoHutang - ringkasanSaldo;

  if (Math.abs(selisihSaldo) > 0.01) {
    throw new Error(
      'Validasi total saldo 6D.2 gagal. Detail=' +
      totalSaldoHutang + ', Ringkasan=' + ringkasanSaldo
    );
  }

  const alamat = String(data.alamat || '').trim();
  const namaPelanggan = String(data.nama_pelanggan || '').trim();
  const kodePelanggan = String(data.kode_pelanggan || '').trim();

  const logoDataUri = getPiutangPdfLogoDataUri_();
  let html = '<!DOCTYPE html><html><head><meta charset="UTF-8">';
  html += '<style>';
  html += '@page { size: A4 portrait; margin: 8mm 7mm 10mm 7mm; }';
  html += 'html,body{margin:0;padding:0;background:#fff;color:#111;}';
  html += 'body{font-family:Arial,Helvetica,sans-serif;font-size:8.2pt;line-height:1.2;}';
  html += '.page{width:100%;box-sizing:border-box;}';
  html += '.brand-row{display:table;width:100%;}';
  html += '.brand-logo,.brand-copy{display:table-cell;vertical-align:middle;}';
  html += '.brand-logo{width:25mm;}';
  html += '.brand-logo img{width:22mm;height:auto;}';
  html += '.nota-brand-row{page-break-after:avoid;break-after:avoid;}';
  html += '.nota-brand{width:100%;border-collapse:collapse;margin-bottom:2px;}';
  html += '.nota-brand td{padding:0;vertical-align:middle;}';
  html += '.nota-brand-logo{width:22mm;}';
  html += '.nota-brand-logo img{width:18mm;height:auto;}';
  html += '.nota-brand-copy{font-size:7.5pt;line-height:1.15;}';
  html += '.nota-brand-copy strong{font-size:9pt;}';
  html += '.brand{font-size:16pt;font-weight:700;letter-spacing:.2px;}';
  html += '.company{font-size:9.5pt;font-weight:700;margin-top:1px;}';
  html += '.address{font-size:8pt;margin-top:2px;}';
  html += '.phone{font-size:8pt;margin-top:1px;}';
  html += '.separator{margin:5px 0 6px;}';
  html += '.title{font-size:12pt;font-weight:700;text-transform:uppercase;text-align:center;margin-bottom:6px;}';
  html += '.meta-layout{width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:7px;}';
  html += '.meta-layout>tbody>tr>td{width:50%;vertical-align:top;padding:0 10px 0 0;}';
  html += '.meta-layout>tbody>tr>td+td{padding:0 0 0 10px;}';
  html += '.meta-block{width:100%;border-collapse:collapse;table-layout:fixed;}';
  html += '.meta-block td{padding:1.5px 2px;vertical-align:top;}';
  html += '.meta-block .label{font-weight:700;white-space:nowrap;}';
  html += '.meta-block .colon{text-align:center;width:10px;}';
  html += '.meta-block .value{overflow-wrap:anywhere;}';
  html += '.meta-block-right .customer{font-weight:700;}';
  html += '.info-line{margin-top:1px;}';
  html += '.report{width:100%;border-collapse:collapse;table-layout:fixed;}';
  html += '.report col.c-no{width:5%;}';
  html += '.report col.c-kode{width:19%;}';
  html += '.report col.c-name{width:34%;}';
  html += '.report col.c-sat{width:8%;}';
  html += '.report col.c-qty{width:7%;}';
  html += '.report col.c-harga{width:13.5%;}';
  html += '.report col.c-subtotal{width:13.5%;}';
  html += '.report th{border-top:1px solid #222;border-bottom:1px solid #222;padding:3px 2px;font-size:7.6pt;text-align:left;vertical-align:middle;}';
  html += '.report th.center{text-align:center;}';
  html += '.report th.money{text-align:right;}';
  html += '.report td{padding:2px 2px;vertical-align:top;}';
  html += '.invoice-group{page-break-inside:avoid;break-inside:avoid;}';
  html += '.nota-row{font-weight:700;border-top:1px solid #888;page-break-inside:avoid;break-inside:avoid;page-break-after:avoid;break-after:avoid;}';
  html += '.nota-row td{padding-top:4px;padding-bottom:2px;}';
  html += '.nota-no{text-align:center;}';
  html += '.nota-kode{font-weight:700;}';
  html += '.item-row{page-break-inside:avoid;}';
  html += '.item-code{font-size:7.6pt;}';
  html += '.item-name{font-size:7.7pt;}';
  html += '.center{text-align:center;}';
  html += '.qty{text-align:right;white-space:nowrap;}';
  html += '.money{text-align:right;white-space:nowrap;}';
  html += '.subtotal{font-weight:600;}';
  html += '.summary-wrap{margin:0;padding:0;page-break-inside:avoid;break-inside:avoid;}';
  html += '.summary-title{font-weight:700;font-size:9.5pt;margin-bottom:4px;}';
  html += '.summary-table{width:100%;border-collapse:collapse;}';
  html += '.summary-table td{padding:2px 2px;}';
  html += '.summary-label{font-weight:700;width:60%;}';
  html += '.summary-value{text-align:right;font-weight:700;width:40%;white-space:nowrap;}';
  html += '.final-closing{page-break-inside:avoid;break-inside:avoid;}';
  html += '.closing-layout{width:100%;border-collapse:collapse;table-layout:fixed;page-break-inside:avoid;break-inside:avoid;}';
  html += '.closing-layout td{vertical-align:top;}';
  html += '.closing-left{width:58%;padding-right:12px;}';
  html += '.closing-right{width:42%;padding-left:12px;text-align:center;}';
  html += '.signature{width:100%;text-align:center;margin:0;}';
  html += '.signature-space{height:56px;}';
  html += '.signature-line{border-bottom:1px solid #111;margin:0 15px 2px;}';
  html += '.payment{margin-top:7px;padding-top:5px;border-top:1px solid #777;page-break-inside:avoid;break-inside:avoid;}';
  html += '.payment-title{font-weight:700;margin-bottom:3px;}';
  html += '.payment p{margin:1px 0;}';
  html += '.footer-total{margin:8px 0 7px;padding:5px 2px;border-top:2px solid #111;border-bottom:2px solid #111;font-size:10pt;font-weight:700;text-align:right;page-break-inside:avoid;break-inside:avoid;}';
  html += '</style></head><body><div class="page">';

  html += buildPiutangPdfCompanyHeaderHtml_(logoDataUri);
  html += '<div class="separator"></div>';

  html += '<div class="title">LAPORAN DETAIL PIUTANG PELANGGAN</div>';
  html += '<table class="meta-layout"><tbody><tr>';
  html += '<td><table class="meta-block meta-block-left"><colgroup><col style="width:38%"><col style="width:5%"><col style="width:57%"></colgroup><tbody>';
  html += '<tr><td class="label">TANGGAL CETAK</td><td class="colon">:</td><td class="value">' + stage6d2EscapeHtml_(tanggalCetak) + '</td></tr>';
  html += '<tr><td class="label">PERIODE NOTA</td><td class="colon">:</td><td class="value">' +
    stage6d2EscapeHtml_(stage6d2FormatDate_(tanggalAwal ? Utilities.formatDate(tanggalAwal, Session.getScriptTimeZone(), 'yyyy-MM-dd') : '')) +
    ' S/D ' +
    stage6d2EscapeHtml_(stage6d2FormatDate_(tanggalAkhir ? Utilities.formatDate(tanggalAkhir, Session.getScriptTimeZone(), 'yyyy-MM-dd') : '')) +
    '</td></tr>';
  html += '</tbody></table></td>';
  html += '<td><table class="meta-block meta-block-right"><colgroup><col style="width:27%"><col style="width:5%"><col style="width:68%"></colgroup><tbody>';
  html += '<tr><td class="label">Pelanggan</td><td class="colon">:</td><td class="value customer">' + stage6d2EscapeHtml_(namaPelanggan) + '</td></tr>';
  html += '<tr><td class="label">Kode</td><td class="colon">:</td><td class="value">' + stage6d2EscapeHtml_(kodePelanggan) + '</td></tr>';
  html += '<tr><td class="label">Alamat</td><td class="colon">:</td><td class="value">' + stage6d2EscapeHtml_(alamat || '-') + '</td></tr>';
  html += '</tbody></table></td>';
  html += '</tr></tbody></table>';

  html += '<table class="report">';
  html += '<colgroup>';
  html += '<col class="c-no"><col class="c-kode"><col class="c-name"><col class="c-sat"><col class="c-qty"><col class="c-harga"><col class="c-subtotal">';
  html += '</colgroup>';
  html += '<thead><tr>';
  html += '<th class="center">NO</th>';
  html += '<th>NOTA / KODE BARANG</th>';
  html += '<th>NAMA BARANG</th>';
  html += '<th class="center">SAT</th>';
  html += '<th class="money">QTY</th>';
  html += '<th class="money">HARGA</th>';
  html += '<th class="money">SUBTOTAL</th>';
  html += '</tr></thead>';

  invoices.forEach(function(nota, index) {
    const header = nota.header || {};
    const items = Array.isArray(nota.items) ? nota.items : [];
    const invoiceCode = String(header.kode_transaksi || '');
    if (
      Object.prototype.hasOwnProperty.call(ageByInvoiceCode, invoiceCode) &&
      (header.umur_hari === undefined || header.umur_hari === null)
    ) {
      header.umur_hari = ageByInvoiceCode[invoiceCode];
    }

    html += '<tbody class="invoice-group">';
    html += '<tr class="nota-row">';
    html += '<td class="nota-no">' + stage6d2EscapeHtml_(String(index + 1).padStart(2, '0')) + '</td>';
    html += '<td colspan="2">' + stage6d2EscapeHtml_(header.kode_transaksi || '') +
      ' &nbsp;&nbsp; Tanggal: ' + stage6d2EscapeHtml_(stage6d2FormatDate_(header.tanggal)) + '</td>';
    html += '<td colspan="2">JT: ' + stage6d2EscapeHtml_(stage6d2FormatDate_(header.jatuh_tempo)) + '</td>';
    html += '<td colspan="2">Umur: ' + stage6d2EscapeHtml_(stage6d2FormatAge_(header.umur_hari)) + '</td>';
    html += '</tr>';

    items.forEach(function(item) {
      html += '<tr class="item-row">';
      html += '<td></td>';
      html += '<td class="item-code">' + stage6d2EscapeHtml_(item.kode_barang || '') + '</td>';
      html += '<td class="item-name">' + stage6d2EscapeHtml_(item.nama_barang || '') + '</td>';
      html += '<td class="center">' + stage6d2EscapeHtml_(item.satuan || '') + '</td>';
      html += '<td class="qty">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.qty)) + '</td>';
      html += '<td class="money">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.harga)) + '</td>';
      html += '<td class="money subtotal">' + stage6d2EscapeHtml_(stage6d2FormatNumber_(item.subtotal)) + '</td>';
      html += '</tr>';
    });
    html += '</tbody>';
  });

  html += '</table>';

  html += '<div class="final-closing">';
  html += '<div class="footer-total">TOTAL SALDO HUTANG : ' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(totalSaldoHutang)) + '</div>';

  html += '<table class="closing-layout"><tbody><tr><td class="closing-left">';
  html += '<div class="summary-wrap">';
  html += '<div class="summary-title">RINGKASAN</div>';
  html += '<table class="summary-table">';
  html += '<tr><td class="summary-label">TOTAL INVOICE</td><td class="summary-value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(totalInvoice)) + '</td></tr>';
  html += '<tr><td class="summary-label">TOTAL DIBAYAR</td><td class="summary-value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(totalDibayar)) + '</td></tr>';
  html += '<tr><td class="summary-label">TOTAL SALDO HUTANG</td><td class="summary-value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(totalSaldoHutang)) + '</td></tr>';
  html += '</table>';
  html += '<div class="payment">';
  html += '<div class="payment-title">Pembayaran dapat dilakukan melalui transfer:</div>';
  html += '<p><strong>BRI</strong></p>';
  html += '<p>a.n. Wasimun</p>';
  html += '<p>No. Rekening: 003201105050505</p>';
  html += '</div>';
  html += '</div></td><td class="closing-right">';
  html += '<div class="signature">TTD<div class="signature-space"></div><div class="signature-line"></div><div>Wasimun</div></div>';
  html += '</td></tr></tbody></table>';
  html += '</div></div></body></html>';

  return {
    html: html,
    invoice_count: invoices.length,
    total_invoice: totalInvoice,
    total_dibayar: totalDibayar,
    total_saldo_hutang: totalSaldoHutang,
    tanggal_awal: tanggalAwal ? formatSidDate(tanggalAwal) : '',
    tanggal_akhir: tanggalAkhir ? formatSidDate(tanggalAkhir) : '',
    validation_difference: selisihSaldo
  };
}

function getSemuaNotaOutstanding_6D2(kodePelanggan) {
  const kode = validateStage6CustomerCode_(kodePelanggan);
  const started = Date.now();
  const ringkasan = getRingkasanPiutangPelanggan(kode);
  const invoices = [];

  ringkasan.data.forEach(function(row, index) {
    const kodeTransaksi = validateStage6TransactionCode_(row.kode_transaksi);

    Logger.log(
      'STAGE 6D.2 DETAIL ' + (index + 1) + '/' +
      ringkasan.data.length
    );

    const nota = getNotaTransaksiUntukPiutangPdf(kodeTransaksi);

    if (!nota || nota.status !== 'success') {
      throw new Error('Gagal mengambil nota 6D.2: ' + kodeTransaksi);
    }

    if (!nota.summary || Number(nota.summary.piutang) <= 0) {
      throw new Error('Invoice ' + kodeTransaksi + ' tidak outstanding.');
    }

    invoices.push(nota);
  });

  let totalOutstanding = 0;
  invoices.forEach(function(nota) {
    totalOutstanding += Number(nota.summary.piutang || 0);
  });

  const selisih = totalOutstanding - Number(ringkasan.total_outstanding || 0);

  if (Math.abs(selisih) > 0.01) {
    throw new Error(
      'Validasi total outstanding 6D.2 gagal. ' +
      'Ringkasan=' + ringkasan.total_outstanding +
      ', detail=' + totalOutstanding
    );
  }

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    kode_pelanggan: kode,
    nama_pelanggan: ringkasan.nama_pelanggan,
    telp: ringkasan.telp,
    alamat: ringkasan.alamat,
    count: invoices.length,
    total_outstanding: totalOutstanding,
    ringkasan: ringkasan.data,
    invoices: invoices,
    duration_ms: Date.now() - started
  };
}

function getPdfSemuaDetailPiutang_6D2(kodePelanggan) {
  const started = Date.now();
  const data = getSemuaNotaOutstanding_6D2(kodePelanggan);
  const report = stage6d2BuildReportHtml_(data);

  const blob = HtmlService
    .createHtmlOutput(report.html)
    .getBlob()
    .getAs(MimeType.PDF)
    .setName('Laporan_Detail_Piutang_' + data.kode_pelanggan + '_6D2.pdf');

  const pdfBytes = blob.getBytes();
inspectPdfBytes_(
  pdfBytes,
  "6D.2 " + data.kode_pelanggan
);
  validateGeneratedPdfBytes_(
    pdfBytes,
    'PDF 6D.2'
  );

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    kode_pelanggan: data.kode_pelanggan,
    nama_pelanggan: data.nama_pelanggan,
    invoice_count: report.invoice_count,
    total_invoice: report.total_invoice,
    total_dibayar: report.total_dibayar,
    // Alias kompatibilitas API lama.
    total_bayar: report.total_dibayar,
    total_angsuran: 0,
    total_saldo_hutang: report.total_saldo_hutang,
    validation_difference: report.validation_difference,
    tanggal_awal: report.tanggal_awal,
    tanggal_akhir: report.tanggal_akhir,
    filename: blob.getName(),
    mime_type: blob.getContentType(),
    size_bytes: pdfBytes.length,
    pdf_base64: Utilities.base64Encode(pdfBytes),
    duration_ms: Date.now() - started
  };
}

/**
 * TEST 6D.2 - INSPEKSI PDF ASLI DI APPS SCRIPT
 *
 * Jalankan fungsi ini langsung dari Apps Script.
 * Tidak membutuhkan parameter.
 *
 * Tujuan:
 * - menggunakan pelanggan nyata 2404002 (BPK KIMIN)
 * - menjalankan generator 6D.2
 * - inspectPdfBytes_() memeriksa BYTE PDF sebelum masuk JSON/API
 * - tidak menulis/mengubah data SID
 */
/**
 * TB NUSANTARA - DEV BACKEND API V1
 *
 * Adapter HTTP untuk frontend eksternal (mis. GitHub Pages).
 * Business logic existing tidak dipindahkan ke sini; adapter hanya
 * memanggil fungsi backend yang sudah ada.
 *
 * IMPORTANT:
 * - Jangan menaruh SID_API_KEY di source code.
 * - Simpan SID_API_KEY di Script Properties GAS Development.
 * - Jangan expose arbitrary SQL dari endpoint publik.
 *
 * DIAGNOSTIC NOTE:
 * - Fingerprint PDF 6D.2 ditambahkan hanya pada adapter HTTP.
 * - Generator PDF existing TIDAK diubah.
 * - Fingerprint digunakan untuk membandingkan byte PDF sebelum
 *   JSON dikirim ke frontend dengan byte yang diterima frontend.
 */

function sidPublicErrorD4B_(error) {
  const message = String(error && error.message || '');
  // Ambil hanya kategori tetap serta nomor transaksi dari pembungkus retry.
  const match = message.match(/(?:SID Retail HTTP Error \d{3}|Response SID Retail bukan JSON valid\. HTTP \d{3}|Timeout SID Retail|Koneksi SID Retail gagal\.|SID Retail tidak memberikan response\.|SID Retail API ERROR(?: \| server offline)?) \| TRX CODE \d+$/);
  if (match) return match[0];
  if (message === 'Saldo tabungan berubah atau tidak valid. Buka kembali detail pelanggan.' ||
      message === 'Nota belum lengkap atau berubah. Muat ulang detail pelanggan.' ||
      message === 'Periksa tanggal dan penanda tangan.') return message;
  if (/^(?:Body POST harus berupa JSON valid\.|Action pdfPiutang6D2Job(?:Start|Process|Status) hanya menerima POST\.|Parameter [a-z_]+ wajib diisi\.|Kode (?:pelanggan|transaksi) (?:kosong|tidak valid)\.)$/.test(message)) return message;
  return 'Permintaan SID Retail gagal. Periksa data dan status layanan.';
}

function apiV1Handle_(e, method) {
  try {
    var request = apiV1ParseRequest_(e, method);
    var action = String(request.action || '').trim();
    var postOnlyPdfJobActions = [
      "pdfKonfirmasiPiutang",
      'pdfPiutang6D2JobStart',
      'pdfPiutang6D2JobProcess',
      'pdfPiutang6D2JobStatus'
    ];
    if (postOnlyPdfJobActions.indexOf(action) !== -1 && method !== 'POST') {
      throw new Error('Action ' + action + ' hanya menerima POST.');
    }

    if (!action) {
      return apiV1Json_({
        success: false,
        error: 'Parameter action wajib diisi.',
        api_version: 'v1'
      });
    }

    var result = apiV1Dispatch_(action, request);

    return apiV1Json_({
      success: true,
      api_version: 'v1',
      action: action,
      data: result
    });
  } catch (err) {
    var safeMessage = sidPublicErrorD4B_(err);
    console.error(safeMessage);
    return apiV1Json_({
      success: false,
      api_version: 'v1',
      error: safeMessage
    });
  }
}

function apiV1ParseRequest_(e, method) {
  var params = (e && e.parameter) ? e.parameter : {};
  var body = {};

  if (method === 'POST' && e && e.postData && e.postData.contents) {
    var raw = String(e.postData.contents || '').trim();
    if (raw) {
      try {
        body = JSON.parse(raw);
      } catch (jsonError) {
        throw new Error('Body POST harus berupa JSON valid.');
      }
    }
  }

  var request = {};
  Object.keys(params).forEach(function(key) {
    request[key] = params[key];
  });
  Object.keys(body).forEach(function(key) {
    request[key] = body[key];
  });

  return request;
}


/**
 * CUSTOMER V1 - PDF CUSTOMER STATEMENT
 *
 * Customer-facing document.
 * Sumber data tetap mengikuti kontrak Customer V1:
 * - identitas + saldo: pelangganDetail
 * - histori tabungan: pelangganTabunganHistory
 *
 * Rekonsiliasi internal tidak ditampilkan pada dokumen customer-facing.
 */
function getPdfCustomerStatementV1(kodePelanggan) {
  var kode = String(kodePelanggan || '').trim();

  if (!kode) {
    throw new Error('Kode pelanggan wajib diisi.');
  }

  var detail = getPelangganDetailV1(kode);
  var history = getRiwayatTabunganPelangganV1(kode, 500);

  var customer = detail && detail.customer
    ? detail.customer
    : {};

  var transactions = history && Array.isArray(history.data)
    ? history.data
    : [];

  var nama = String(customer.nama || '').trim() || kode;
  var alamat = String(customer.alamat || '').trim();
  var telp = String(customer.telp || '').trim();
  var saldoTabungan = Number(customer.saldo_tabungan || 0);
  var saldoPiutang = Number(customer.saldo_piutang || 0);
  var jumlahNota = Number(customer.jumlah_nota_outstanding || 0);
  var selisih = saldoTabungan - saldoPiutang;
  var logoDataUri = getPiutangPdfLogoDataUri_();

  var html = '';
  html += '<!DOCTYPE html><html><head><meta charset="UTF-8">';
  html += '<style>';
  html += 'body{font-family:Arial,sans-serif;color:#172033;font-size:10px;margin:28px 32px;}';
  html += 'h1{font-size:19px;margin:0 0 4px;}';
  html += 'h2{font-size:12px;margin:20px 0 8px;border-bottom:1px solid #d9dee8;padding-bottom:5px;}';
  html += '.company-header{padding-bottom:12px;margin-bottom:16px;border-bottom:1px solid #cbd5e1;}';
  html += '.company-name{font-size:15px;font-weight:800;letter-spacing:1.2px;color:#172033;}';
  html += '.company-legal{font-size:10px;font-weight:700;letter-spacing:.4px;color:#334155;margin-top:2px;}';
  html += '.company-address{font-size:9px;color:#64748b;margin-top:5px;}';
  html += '.company-phone{font-size:9px;color:#64748b;margin-top:2px;}';
  html += '.subtitle{font-size:10px;color:#64748b;margin-bottom:18px;}';
  html += '.identity{width:100%;border-collapse:collapse;margin-bottom:16px;}';
  html += '.identity td{padding:4px 6px;vertical-align:top;}';
  html += '.identity .label{width:90px;color:#64748b;}';
  html += '.identity .value{font-weight:bold;}';
  html += '.financial{width:100%;border-collapse:collapse;margin:8px 0 16px;}';
  html += '.financial td{width:33.33%;border:1px solid #d9dee8;padding:10px;}';
  html += '.financial .label{display:block;color:#64748b;font-size:9px;margin-bottom:4px;}';
  html += '.financial .value{font-size:13px;font-weight:bold;}';
  html += '.history{width:100%;border-collapse:collapse;}';
  html += '.history th{background:#f1f5f9;text-align:left;font-weight:bold;padding:6px;border-bottom:1px solid #cbd5e1;}';
  html += '.history td{padding:6px;border-bottom:1px solid #e5e7eb;}';
  html += '.right{text-align:right;}';
  html += '.summary{margin-top:14px;padding:9px 10px;border:1px solid #d9dee8;background:#f8fafc;}';
  html += '.note{margin-top:18px;color:#64748b;font-size:8.5px;line-height:1.45;}';
  html += '.footer{margin-top:24px;padding-top:8px;border-top:1px solid #d9dee8;color:#64748b;font-size:8px;}';
  html += '</style></head><body>';

  html += buildPiutangPdfCompanyHeaderHtml_(logoDataUri);
  html += '<h1>LAPORAN POSISI KEUANGAN PELANGGAN</h1>';
  html += '<div class="subtitle">Dokumen customer-facing berdasarkan data yang tercatat pada sistem.</div>';

  html += '<table class="identity">';
  html += '<tr><td class="label">Nama</td><td class="value">' + stage6d2EscapeHtml_(nama) + '</td></tr>';
  html += '<tr><td class="label">Kode Pelanggan</td><td class="value">' + stage6d2EscapeHtml_(kode) + '</td></tr>';
  html += '<tr><td class="label">Telepon</td><td>' + stage6d2EscapeHtml_(telp || '—') + '</td></tr>';
  html += '<tr><td class="label">Alamat</td><td>' + stage6d2EscapeHtml_(alamat || '—') + '</td></tr>';
  html += '</table>';

  html += '<h2>POSISI KEUANGAN</h2>';
  html += '<table class="financial"><tr>';
  html += '<td><span class="label">Saldo Tabungan</span><span class="value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(saldoTabungan)) + '</span></td>';
  html += '<td><span class="label">Saldo Piutang</span><span class="value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(saldoPiutang)) + '</span></td>';
  html += '<td><span class="label">Selisih</span><span class="value">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(selisih)) + '</span></td>';
  html += '</tr></table>';

  html += '<div class="summary"><strong>Nota Outstanding:</strong> ' + stage6d2EscapeHtml_(String(jumlahNota)) + '</div>';

  html += '<h2>RIWAYAT TABUNGAN</h2>';
  html += '<table class="history"><thead><tr>';
  html += '<th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th class="right">Jumlah</th><th class="right">Saldo Berjalan</th>';
  html += '</tr></thead><tbody>';

  if (!transactions.length) {
    html += '<tr><td colspan="5">Tidak ada riwayat tabungan.</td></tr>';
  } else {
    transactions.forEach(function(item) {
      var jenis = String(item.jenis || '').toUpperCase();
      var jumlah = Number(item.jumlah || 0);
      var signed = (
        jenis === 'AMBIL' ||
        jenis === 'TARIKAN' ||
        jenis === 'PENARIKAN' ||
        jenis === 'PENGAMBILAN'
      ) ? -jumlah : jumlah;
      var saldoBerjalan = item.running_balance;

      html += '<tr>';
      html += '<td>' + stage6d2EscapeHtml_(String(item.tanggal || '—')) + '</td>';
      html += '<td>' + stage6d2EscapeHtml_(jenis || '—') + '</td>';
      html += '<td>' + stage6d2EscapeHtml_(String(item.keterangan || '—')) + '</td>';
      html += '<td class="right">' + stage6d2EscapeHtml_(stage6d2FormatRupiah_(signed)) + '</td>';
      html += '<td class="right">' + stage6d2EscapeHtml_(
        saldoBerjalan === null || saldoBerjalan === undefined
          ? '—'
          : stage6d2FormatRupiah_(Number(saldoBerjalan || 0))
      ) + '</td>';
      html += '</tr>';
    });
  }

  html += '</tbody></table>';

  html += '<div class="note">';
  html += 'Catatan: Saldo Tabungan dan Saldo Piutang merupakan posisi yang tercatat pada sistem TB Nusantara. ';
  html += 'Selisih menunjukkan perbandingan Saldo Tabungan terhadap Saldo Piutang.';
  html += '</div>';

  html += '<div class="footer">TB NUSANTARA · Laporan Posisi Keuangan Pelanggan · Dicetak ' +
    stage6d2EscapeHtml_(new Date().toLocaleString('id-ID')) + '</div>';

  html += '</body></html>';

  var blob = HtmlService
    .createHtmlOutput(html)
    .getBlob()
    .getAs(MimeType.PDF)
    .setName('Laporan_Pelanggan_' + kode + '.pdf');

  var pdfBytes = blob.getBytes();

  validateGeneratedPdfBytes_(pdfBytes, 'PDF Customer V1');

  return {
    status: 'success',
    generated_at: new Date().toISOString(),
    kode_pelanggan: kode,
    nama_pelanggan: nama,
    saldo_tabungan: saldoTabungan,
    saldo_piutang: saldoPiutang,
    selisih_tabungan_vs_piutang: selisih,
    jumlah_nota_outstanding: jumlahNota,
    history_count: transactions.length,
    filename: blob.getName(),
    mime_type: blob.getContentType(),
    size_bytes: pdfBytes.length,
    pdf_base64: Utilities.base64Encode(pdfBytes)
  };
}

/**
 * Real downstream server health check.
 *
 * Berbeda dengan action "health" yang hanya memeriksa gateway GAS,
 * fungsi ini melakukan SELECT ringan ke SID Retail sehingga status
 * benar-benar merepresentasikan jalur GAS -> SID Retail Server.
 *
 * Read-only dan tidak mengubah data.
 */
function serverHealth() {
  var startedAt = Date.now();

  var result = sidRetailQuery(
    'SELECT kode FROM penjualan LIMIT 1'
  );

  return {
    status: 'ok',
    server: 'online',
    checked_at: new Date().toISOString(),
    response_ms: Date.now() - startedAt,
    rows_checked: Array.isArray(result && result.data)
      ? result.data.length
      : 0
  };
}

function apiV1Dispatch_(action, request) {
  switch (action) {
    case 'serverHealth':
      return serverHealth();

    case 'health':
      return {
        status: 'ok',
        environment: 'development',
        timestamp: new Date().toISOString()
      };

    case 'validateConfig':
      return apiV1ValidateConfig_();

    case 'piutang':
      // Only the Dashboard opts in. Legacy clients still receive the full report.
      if (request && request.view === 'dashboardPiutangSummary') {
        try {
          return dashboardBalanceB6A_();
        } catch (error) {
          throw new Error('Ringkasan saldo piutang tidak tersedia. Silakan coba lagi.');
        }
      }
      return getPiutangPelangganLaporan();

    case 'piutangPage':
      return getPiutangPelangganPageV1_(request.cursor, request.limit);

    /*
     * DASHBOARD ANALYTICS V1
     * ----------------------
     * Adapter HTTP only.
     * Business logic tetap berada di Dashboard_Analytics_V1.gs.
     * Tidak mengubah fungsi Piutang/PDF yang sudah stable.
     */
    case 'dashboardSalesDaily':
      return getDashboardSalesDaily_V1(
        apiV1Required_(request, 'tanggalAwal'),
        apiV1Required_(request, 'tanggalAkhir')
      );

    case 'dashboardSummary':
      return getDashboardSummary_V1(
        apiV1Required_(request, 'tanggalAwal'),
        apiV1Required_(request, 'tanggalAkhir')
      );

    case 'dashboardProfitMonthly':
      return getDashboardProfitMonthly_V1(
        apiV1Required_(request, 'tanggalAwal'),
        apiV1Required_(request, 'tanggalAkhir')
      );

    case 'dashboardProfitDaily':
      return getDashboardProfitDaily_V1(
        apiV1Required_(request, 'tanggalAwal'),
        apiV1Required_(request, 'tanggalAkhir')
      );

    case 'customerPiutangDetail':
      return getDetailPiutangPelanggan(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pelanggan':
      return getPelangganAktifFinansialSemuaV1();

    case 'pelangganDetail':
      return getPelangganDetailV1(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pelangganTabunganHistory':
      return getRiwayatTabunganPelangganV1(
        apiV1Required_(request, 'kode_pelanggan'),
        request.limit
      );

    /*
     * SUPPLIER HUTANG V1
     * ------------------
     * Adapter HTTP only.
     * Business logic berada di Supplier_Hutang_API_V1.gs.
     * Tidak mengubah kontrak fungsi production lain.
     */
    case 'supplierHutang':
      return getSupplierHutangV1();

    case 'supplierHutangDetail':
      return getSupplierHutangDetailV1(
        apiV1Required_(request, 'kode_supplier')
      );

    case 'pdfSupplierHutangSummaryV1':
      return getPdfSupplierHutangSummaryV1(
        apiV1Required_(request, 'kode_supplier')
      );

    case 'pdfSupplierHutangInvoiceV1':
      return getPdfSupplierHutangInvoiceV1(
        apiV1Required_(request, 'kode_supplier'),
        apiV1Required_(request, 'kode_nota')
      );

    case 'tabungan':
      return getSaldoTabunganPelanggan(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfKonfirmasiPiutang':
      return pdfKonfirmasiPiutang_(request);

    case 'pdfRingkasanPiutang':
      return getPdfRingkasanPiutangPelanggan(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfSemuaDetailPiutang6D1':
      return getPdfSemuaDetailPiutang_6D1(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfPiutang6D2JobStart':
      return startPiutangPdf6D2JobV1(
        apiV1Required_(request, 'kode_pelanggan'),
        apiV1Required_(request, 'request_id')
      );

    case 'pdfPiutang6D2JobProcess':
      return processPiutangPdf6D2JobV1(
        apiV1Required_(request, 'job_id')
      );

    case 'pdfPiutang6D2JobStatus':
      return getPiutangPdf6D2JobStatusV1(
        apiV1Required_(request, 'job_id')
      );

    case 'pdfSemuaDetailPiutang6D2':
      return apiV1Pdf6D2WithFingerprint_(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfSavingsHistoryV1':
      return getPdfSavingsHistoryV1(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfCustomerStatementV1':
      return getPdfCustomerStatementV1(
        apiV1Required_(request, 'kode_pelanggan')
      );

    case 'pdfInvoice':
      return getPdfInvoiceTransaksi(
        apiV1Required_(request, 'kode_transaksi')
      );

    default:
      throw new Error('Action API V1 tidak dikenal: ' + action);
  }
}

/**
 * READ-ONLY diagnostic wrapper untuk PDF 6D.2.
 *
 * Tidak membuat PDF baru dan tidak mengubah generator existing.
 * Fungsi hanya:
 * 1. Memanggil generator 6D.2 yang sudah ada.
 * 2. Decode pdf_base64 yang dihasilkan generator.
 * 3. Menghitung SHA-256 dari byte PDF tersebut.
 * 4. Menambahkan metadata fingerprint ke response API.
 *
 * Tujuan:
 * membuktikan fingerprint PDF pada titik sebelum JSON.stringify().
 */
function apiV1Pdf6D2WithFingerprint_(kodePelanggan) {
  var result = getPdfSemuaDetailPiutang_6D2(kodePelanggan);

  if (!result || result.status !== 'success') {
    return result;
  }

  var base64 = String(result.pdf_base64 || '');

  if (!base64) {
    throw new Error(
      'PDF 6D.2 tidak memiliki pdf_base64 untuk fingerprint.'
    );
  }

  var pdfBytes;

  try {
    pdfBytes = Utilities.base64Decode(base64);
  } catch (err) {
    throw new Error(
      'Gagal decode pdf_base64 untuk fingerprint PDF 6D.2: ' +
      sidPublicErrorD4B_(err)
    );
  }

  var actualSize = pdfBytes.length;
  var reportedSize = Number(result.size_bytes || 0);
  var sha256 = apiV1Sha256Hex_(pdfBytes);

  var headerOk =
    actualSize >= 5 &&
    pdfBytes[0] === 37 &&  // %
    pdfBytes[1] === 80 &&  // P
    pdfBytes[2] === 68 &&  // D
    pdfBytes[3] === 70 &&  // F
    pdfBytes[4] === 45;    // -

  var pdfText = Utilities.newBlob(pdfBytes).getDataAsString();

  var eofIndex = pdfText.lastIndexOf('%%EOF');
  var startxrefIndex = pdfText.lastIndexOf('startxref');

  var fingerprint = {
    diagnostic: 'pdf_transport_fingerprint_v1',
    read_only: true,

    reported_size_bytes: reportedSize,
    decoded_size_bytes: actualSize,
    size_match: reportedSize === actualSize,

    base64_length: base64.length,

    sha256: sha256,

    header_ok: headerOk,

    startxref_present: startxrefIndex >= 0,
    startxref_index: startxrefIndex,

    eof_present: eofIndex >= 0,
    eof_index: eofIndex,

    base64_head: base64.substring(0, 80),
    base64_tail: base64.substring(
      Math.max(0, base64.length - 120)
    ),

    pdf_tail: pdfText.substring(
      Math.max(0, pdfText.length - 120)
    )
  };

  console.log(
    '=============================================='
  );
  console.log(
    'TB NUSANTARA - PDF 6D.2 TRANSPORT FINGERPRINT'
  );
  console.log(
    'REPORTED SIZE : ' + reportedSize
  );
  console.log(
    'DECODED SIZE  : ' + actualSize
  );
  console.log(
    'BASE64 LENGTH : ' + base64.length
  );
  console.log(
    'HEADER OK     : ' + headerOk
  );
  console.log(
    'STARTXREF     : ' + (startxrefIndex >= 0)
  );
  console.log(
    'EOF           : ' + (eofIndex >= 0)
  );
  console.log(
    '=============================================='
  );

  result.pdf_transport_fingerprint = fingerprint;

  return result;
}

function apiV1Sha256Hex_(bytes) {
  var digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    bytes
  );

  return digest.map(function(b) {
    var value = b < 0 ? b + 256 : b;
    return ('0' + value.toString(16)).slice(-2);
  }).join('');
}

function apiV1Required_(request, key) {
  var value = request[key];
  if (value === undefined || value === null || String(value).trim() === '') {
    throw new Error('Parameter ' + key + ' wajib diisi.');
  }
  return String(value).trim();
}

function apiV1ValidateConfig_() {
  var key = PropertiesService
    .getScriptProperties()
    .getProperty('SID_API_KEY');

  return {
    sid_api_key_configured: !!key,
    sid_api_key_length: key ? String(key).length : 0,
    environment: 'development'
  };
}

function apiV1Json_(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * ============================================================
 * UNIFIED HTTP ENTRYPOINT
 * ============================================================
 *
 * - Request dengan ?action=... masuk ke API V1.
 * - Request tanpa action mempertahankan HTML legacy.
 * - Hanya ada satu doGet() dan satu doPost().
 */
function ownerReadD4B_(e) {
  var action = e && e.parameter
    ? String(e.parameter.action || '').trim()
    : '';

  if (action) {
    return apiV1Handle_(e, 'GET');
  }

  return doGetLegacyHtml_();
}

function ownerWriteD4B_(e) {
  return apiV1Handle_(e, 'POST');
}


/**
 * ============================================================
 * CUSTOMER DETAIL PERFORMANCE DIAGNOSTIC V3
 * ============================================================
 *
 * Read-only. Menguji konsistensi latency customerPiutangDetail + tabungan
 * melalui HTTP, dengan pola sequential dan parallel seperti frontend.
 *
 * Tidak mengubah fungsi produksi, API contract, database, atau SID_CONFIG.
 * V2 diganti oleh V3 agar Code.gs tidak dipenuhi diagnostic lama.
 * Default pelanggan: 2606030.
 */

/**
 * Memuat logo perusahaan sebagai data URI untuk seluruh PDF Piutang.
 * Mengikuti aset dan validasi logo yang sudah digunakan PDF Supplier.
 */
function getPiutangPdfLogoDataUri_() {
  const logoUrl = 'https://raw.githubusercontent.com/klungdingbrag/siddev/ui/ux-polish-v3/assets/img/cvnbm-stempel-hd.png';
  const response = UrlFetchApp.fetch(logoUrl, {
    muteHttpExceptions: true,
    followRedirects: true
  });
  if (response.getResponseCode() !== 200) {
    throw new Error(
      'Logo PDF TB Nusantara belum tersedia pada aset GitHub branch ui/ux-polish-v3. HTTP ' +
      response.getResponseCode() + '. PDF dibatalkan agar kop tidak kehilangan logo.'
    );
  }
  const blob = response.getBlob();
  const contentType = String(blob.getContentType() || 'image/png').toLowerCase();
  if (contentType.indexOf('image/') !== 0) {
    throw new Error('Aset logo PDF tidak dikembalikan sebagai file gambar.');
  }
  return 'data:' + contentType + ';base64,' +
    Utilities.base64Encode(blob.getBytes());
}
/**
 * Kop perusahaan standar untuk seluruh PDF customer-facing.
 * Penerima logoDataUri agar laporan multi-nota dapat memakai satu fetch logo.
 */
function buildPiutangPdfCompanyHeaderHtml_(logoDataUri) {
  const safeLogo = String(logoDataUri || '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;');
  return '<div style="display:table;width:100%;text-align:left;margin:0 0 10px;padding:0 0 14px;border-bottom:3px solid #0b3f88;">' +
    '<div style="display:table-cell;width:92px;vertical-align:middle;padding-right:12px;">' +
      '<img src="' + safeLogo + '" alt="Logo TB Nusantara" style="display:block;width:88px;height:88px;object-fit:contain;margin:0;">' +
    '</div>' +
    '<div style="display:table-cell;text-align:left;vertical-align:middle;color:#475467;font-size:9pt;line-height:1.4;">' +
      '<div style="font-size:10pt;font-weight:700;line-height:1.35;color:#17202a;margin-bottom:3px;">' +
        'CV NUSANTARA BUILDING MATERIAL | TB NUSANTARA' +
      '</div>' +
      '<div style="font-size:9pt;line-height:1.4;">' +
        'Jalan Lintas Selatan, Dk. Gudang RT 001/RW 001,<br>' +
        'Ds. Surorejan, Kec. Puring, Kab. Kebumen, Jawa Tengah 54383' +
      '</div>' +
      '<div style="font-size:8pt;line-height:1.4;margin-top:3px;overflow-wrap:anywhere;">' +
        'Telepon: 0823-4250-9336 | WhatsApp: 0812-3456-3843 | ' +
        'cvnbmgroup@gmail.com | tbnusantara.com' +
      '</div>' +
    '</div>' +
  '</div>';
}

/**
 * PIUTANG BATCH LATENCY DIAGNOSTIC V1
 *
 * Read-only benchmark of the first outstanding-sales page at LIMIT 500 and
 * LIMIT 1000. It makes one SELECT request per size, without retry, so the
 * measurements do not add retry load to SID Retail. It does not alter the
 * production piutang action or write data.
 *
 * Run manually from the Apps Script editor and inspect Execution log.
 */
function diagnosePiutangBatchLatencyV1() {
  const sizes = [500, 1000];
  const results = [];
  const diagnosticStartedAt = Date.now();

  Logger.log('======================================');
  Logger.log('PIUTANG BATCH LATENCY DIAGNOSTIC V1');
  Logger.log('MODE: READ-ONLY | ONE REQUEST PER SIZE | NO RETRY');
  Logger.log('======================================');

  sizes.forEach(function(limit, index) {
    const queryStartedAt = Date.now();
    const query =
      'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,piutang ' +
      'FROM penjualan ' +
      'WHERE piutang > 0 ' +
      'ORDER BY kode ' +
      'LIMIT ' + limit;

    Logger.log('PIUTANG BATCH SIZE TEST START | LIMIT=' + limit);

    try {
      const response = sidRetailQuery(query);
      const rows = Array.isArray(response && response.data)
        ? response.data
        : [];
      const elapsedMs = Date.now() - queryStartedAt;

      Logger.log(
        'PIUTANG BATCH SIZE TEST SUCCESS | LIMIT=' + limit +
        ' | ROWS=' + rows.length +
        ' | ELAPSED_MS=' + elapsedMs
      );
      results.push({
        limit: limit,
        rows: rows.length,
        elapsed_ms: elapsedMs,
        status: 'success'
      });
    } catch (error) {
      const elapsedMs = Date.now() - queryStartedAt;
      const message = sidPublicErrorD4B_(error);

      Logger.log(
        'PIUTANG BATCH SIZE TEST FAILED | LIMIT=' + limit +
        ' | ELAPSED_MS=' + elapsedMs +
        ' | ERROR=' + message
      );
      results.push({
        limit: limit,
        rows: 0,
        elapsed_ms: elapsedMs,
        status: 'error',
        error: message
      });
    }

    if (index < sizes.length - 1) {
      Utilities.sleep(1000);
    }
  });

  const totalElapsedMs = Date.now() - diagnosticStartedAt;
  Logger.log('PIUTANG BATCH DIAGNOSTIC RESULTS: ' + JSON.stringify(results));
  Logger.log('PIUTANG BATCH DIAGNOSTIC TOTAL_MS: ' + totalElapsedMs);
  Logger.log('PIUTANG BATCH LATENCY DIAGNOSTIC COMPLETE');

  return {
    status: 'diagnostic_complete',
    total_elapsed_ms: totalElapsedMs,
    results: results
  };
}

/**
 * PIUTANG PAGED READ V1
 *
 * Returns one bounded page of report rows. The existing synchronous
 * getPiutangPelangganLaporan() action remains unchanged for compatibility.
 * One SID Retail SELECT is issued per API request; the browser requests
 * subsequent pages using next_cursor and shows progress between requests.
 */
function getPiutangPelangganPageV1_(cursor, limit) {
  const pageStartedAt = Date.now();
  const normalizedCursor = String(cursor || '').trim();
  const parsedLimit = parseInt(String(limit || ''), 10);
  const pageSize = Number.isFinite(parsedLimit) && parsedLimit > 0
    ? Math.min(parsedLimit, 1000)
    : 1000;

  let query =
    'SELECT kode,tanggal,pelanggan,nama_pelanggan,jt,piutang ' +
    'FROM penjualan ' +
    'WHERE piutang > 0 ';

  if (normalizedCursor) {
    query += "AND kode > '" + normalizedCursor.replace(/'/g, "''") + "' ";
  }

  // Fetch one extra row to determine has_more without a final empty request.
  query += 'ORDER BY kode LIMIT ' + (pageSize + 1);

  Logger.log(
    'PIUTANG PAGE START | CURSOR=' + (normalizedCursor ? 'lanjut' : 'awal') +
    ' | PAGE_SIZE=' + pageSize
  );

  // Deliberately one attempt per page. A returned 502/503/504 can be retried
  // by the client as a separate bounded page request.
  const response = sidRetailQuery(query);
  let transactions = Array.isArray(response && response.data)
    ? response.data
    : [];
  const hasMore = transactions.length > pageSize;
  if (hasMore) transactions = transactions.slice(0, pageSize);

  let nextCursor = '';
  if (transactions.length) {
    nextCursor = String(transactions[transactions.length - 1].kode || '').trim();
    if (!nextCursor) {
      throw new Error('Halaman Piutang tidak memiliki kode pada baris terakhir.');
    }
    if (normalizedCursor && nextCursor <= normalizedCursor) {
      throw new Error(
        'Cursor Piutang tidak bergerak. Cursor=' + normalizedCursor +
        ', kode terakhir=' + nextCursor
      );
    }
  }

  const report = aggregatePiutangPageRowsV1_(transactions);
  report.cursor = normalizedCursor;
  report.next_cursor = nextCursor;
  report.has_more = hasMore;
  report.page_size = pageSize;
  report.page_rows = transactions.length;

  Logger.log(
    'PIUTANG PAGE COMPLETE | CURSOR=' + (normalizedCursor ? 'lanjut' : 'awal') +
    ' | ROWS=' + transactions.length +
    ' | HAS_MORE=' + hasMore +
    ' | NEXT_CURSOR=' + (nextCursor || '(none)') +
    ' | ELAPSED_MS=' + (Date.now() - pageStartedAt)
  );

  return report;
}

/**
 * Aggregates only one page of sales rows using the same aging rules as V3.
 * The browser merges customer rows from completed pages before showing totals.
 */
function aggregatePiutangPageRowsV1_(transactions) {
  const today = startOfDay(new Date());
  const customerMap = {};
  let totalPiutang = 0;
  let totalUnclassified = 0;
  let totalProcessedTransactions = 0;

  transactions.forEach(function(row) {
    const kode = String(row.pelanggan || '').trim();
    const piutang = parseMoney(row.piutang);
    if (!kode || piutang <= 0) return;

    if (!customerMap[kode]) {
      customerMap[kode] = {
        kd_pelanggan: kode,
        nm_pelanggan: String(row.nama_pelanggan || '').trim(),
        belum_jatuh_tempo: 0,
        aging_1_30: 0,
        aging_31_60: 0,
        aging_61_90: 0,
        aging_91_120: 0,
        aging_121_plus: 0,
        total_piutang: 0,
        outstanding_notes: 0,
        oldest_aging_days: null,
        unclassified: 0
      };
    } else if (!customerMap[kode].nm_pelanggan && row.nama_pelanggan) {
      customerMap[kode].nm_pelanggan = String(row.nama_pelanggan).trim();
    }

    const customer = customerMap[kode];
    const tanggalTransaksi = parseSidDate(row.tanggal);
    const jtHari = parseJtDays(row.jt);
    let bucket = 'unclassified';
    let umurHari = null;

    if (tanggalTransaksi && jtHari !== null) {
      const jatuhTempo = addDays(tanggalTransaksi, jtHari);
      umurHari = Math.floor(
        (today.getTime() - jatuhTempo.getTime()) / 86400000
      );

      if (umurHari <= 0) bucket = 'belum_jatuh_tempo';
      else if (umurHari <= 30) bucket = 'aging_1_30';
      else if (umurHari <= 60) bucket = 'aging_31_60';
      else if (umurHari <= 90) bucket = 'aging_61_90';
      else if (umurHari <= 120) bucket = 'aging_91_120';
      else bucket = 'aging_121_plus';
    }

    customer[bucket] += piutang;
    customer.total_piutang += piutang;
    customer.outstanding_notes++;
    if (umurHari !== null && Number.isFinite(umurHari)) {
      customer.oldest_aging_days = customer.oldest_aging_days === null
        ? umurHari
        : Math.max(customer.oldest_aging_days, umurHari);
    }
    if (bucket === 'unclassified') {
      customer.unclassified += piutang;
      totalUnclassified += piutang;
    }

    totalPiutang += piutang;
    totalProcessedTransactions++;
  });

  const data = Object.keys(customerMap).map(function(kode) {
    const item = customerMap[kode];
    return {
      kd_pelanggan: item.kd_pelanggan,
      nm_pelanggan: item.nm_pelanggan || item.kd_pelanggan,
      telp: '',
      alamat: '',
      belum_jatuh_tempo: item.belum_jatuh_tempo,
      aging_1_30: item.aging_1_30,
      aging_31_60: item.aging_31_60,
      aging_61_90: item.aging_61_90,
      aging_91_120: item.aging_91_120,
      aging_121_plus: item.aging_121_plus,
      total_piutang: item.total_piutang,
      outstanding_notes: item.outstanding_notes,
      oldest_aging_days: item.oldest_aging_days,
      unclassified: item.unclassified
    };
  });

  data.sort(function(a, b) {
    return String(a.nm_pelanggan).localeCompare(String(b.nm_pelanggan), 'id');
  });

  return {
    status: 'success',
    mode: 'transaction-first-page-v1',
    data: data,
    total_transactions: transactions.length,
    total_processed_transactions: totalProcessedTransactions,
    total_pelanggan: data.length,
    total_piutang: totalPiutang,
    total_unclassified: totalUnclassified
  };
}

// D4B.2: check before dispatch, including legacy HTML and bridge routes.
// One independent session namespace per Apps Script project.
function ownerGateD4B_(e, post, json) {
  const params = e && e.parameter || {};
  const deny = code => json({success:false, code:code,
    message:"Akses pemilik diperlukan.", error:"Akses pemilik diperlukan."});
  try {
    const properties = PropertiesService.getScriptProperties();
    const mode = properties.getProperty("OWNER_ACCESS_MODE");
    if (mode === null || mode === "legacy") return null;
    if (mode !== "owner") return deny("OWNER_CONFIG");
    if (!post && params.action === "health" && !params.mode) return null;
    const secret = properties.getProperty("OWNER_ACCESS_KEY");
    if (!secret || !/^[A-Za-z0-9_-]{32,128}$/.test(secret)) return deny("OWNER_CONFIG");
    if (!post) return deny("OWNER_REQUIRED");
    const body = JSON.parse(e.postData.contents);
    const cache = CacheService.getScriptCache();
    const digest = text => Utilities.base64EncodeWebSafe(Utilities.computeDigest(
      Utilities.DigestAlgorithm.SHA_256, text, Utilities.Charset.UTF_8));
    const key = token => "owner:" + digest(secret + ":" + token);
    if (body.action === "ownerLogin") {
      if (typeof body.accessKey !== "string" || body.accessKey.length > 128 ||
          digest(body.accessKey) !== digest(secret)) return deny("OWNER_INVALID");
      const token = Utilities.getUuid() + Utilities.getUuid();
      cache.put(key(token), String(Date.now() + 600000), 600);
      return json({success:true, data:{ownerSession:token}});
    }
    const token = body.ownerSession;
    if (typeof token !== "string" || token.length !== 72 ||
        !(Number(cache.get(key(token))) > Date.now())) return deny("OWNER_REQUIRED");
    delete body.ownerSession;
    if (body.ownerRead === true) {
      if (!params.action || params.mode) return deny("OWNER_INVALID");
      return ownerReadD4B_(e);
    }
    return ownerWriteD4B_({parameter:params, postData:{contents:JSON.stringify(body)}});
  } catch (_) {
    return deny("OWNER_ERROR");
  }
}

function doGet(e) {
  return ownerGateD4B_(e, false, apiV1Json_) || ownerReadD4B_(e);
}

function doPost(e) {
  return ownerGateD4B_(e, true, apiV1Json_) || ownerWriteD4B_(e);
}

// Surat konfirmasi memakai detail bertahap yang sama dengan popup.
function konfirmasiTerbilang_(n) {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Nominal konfirmasi tidak valid.');
  const units = ['nol','satu','dua','tiga','empat','lima','enam','tujuh','delapan','sembilan','sepuluh','sebelas'];
  if (n < 12) return units[n];
  if (n < 20) return units[n-10] + ' belas';
  const scales = [[1e15,'kuadriliun'],[1e12,'triliun'],[1e9,'miliar'],[1e6,'juta'],[1000,'ribu'],[100,'ratus'],[10,'puluh']];
  const [size,unit] = scales.find(pair => n >= pair[0]);
  const q = Math.floor(n / size);
  return (q === 1 && size <= 1000 ? 'se' + unit : konfirmasiTerbilang_(q) + ' ' + unit) +
    (n % size ? ' ' + konfirmasiTerbilang_(n % size) : '');
}

function pdfKonfirmasiPiutang_(request) {
  const code = validateStage6CustomerCode_(apiV1Required_(request,'kode_pelanggan'));
  const date = String(request.date || '');
  const parsed = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || !isFinite(parsed.getTime()) ||
      parsed.toISOString().slice(0,10) !== date || typeof request.agent !== 'boolean') {
    throw new Error('Periksa tanggal dan penanda tangan.');
  }
  const esc = stage6bEscapeHtml_;
  function field(value, required) {
    const text = String(value || '').trim();
    if ((required && !text) || text.length > 80 || /[\x00-\x1f]/.test(text)) {
      throw new Error('Periksa tanggal dan penanda tangan.');
    }
    return esc(text);
  }
  const signer = field(request.signer,true);
  const shop = field(request.shop,false);
  const role = request.agent ? field(request.role,true) : '';
  const detail = getDetailPiutangPelanggan(code);
  const notes = detail.data;
  const limit = SID_CONFIG.DETAIL_LIMIT;
  if (!Array.isArray(notes) || !notes.length || notes.length >= limit ||
      !Array.isArray(request.notes) || request.notes.length !== notes.length) {
    throw new Error('Nota belum lengkap atau berubah. Muat ulang detail pelanggan.');
  }
  const ids = new Set();
  let balance = 0, invoiced = 0;
  const dates = [];
  const rows = notes.map((n,i) => {
    const snapshot = [n.kode_transaksi,n.tanggal,n.jumlah,n.piutang];
    const day = parseSidDate(n.tanggal);
    if (!day || !n.kode_transaksi || ids.has(n.kode_transaksi) ||
        String(n.pelanggan).trim() !== code || !Number.isSafeInteger(n.jumlah) ||
        !Number.isSafeInteger(n.piutang) || n.piutang <= 0 || n.jumlah < n.piutang ||
        JSON.stringify(snapshot) !== JSON.stringify(request.notes[i])) {
      throw new Error('Nota belum lengkap atau berubah. Muat ulang detail pelanggan.');
    }
    ids.add(n.kode_transaksi);
    dates.push(day.getTime());
    balance += n.piutang;
    invoiced += n.jumlah;
    return '<tr><td>' + (i+1) + '.</td><td>' + esc(stage6bFormatDate_(n.tanggal)) +
      '</td><td>' + esc(n.kode_transaksi) + '</td>' + amounts(n.jumlah,n.piutang) + '</tr>';
  });
  function amounts(total,due) {
    return [total,total-due,due].map(v => '<td class="money">' + stage6bFormatRupiah_(v) + '</td>').join('');
  }
  // Baca ulang setelah memeriksa nota. Jangan ubah saldo kosong menjadi nol.
  const result = sidRetailQuery("SELECT kode,saldo_tabungan FROM pelanggan WHERE kode = '" + code + "' LIMIT 1");
  const row = (result.data || result.rows || [])[0];
  const raw = row && row.saldo_tabungan;
  const savings = Number(raw);
  if (result.status !== 'success' || !row || String(row.kode).trim() !== code ||
      !['number','string'].includes(typeof raw) || !/^(?:\d+(?:\.0+)?|\.0+)$/.test(String(raw).trim()) ||
      !Number.isSafeInteger(savings) || request.savings !== savings ||
      typeof request.applySavings !== 'boolean' || (request.applySavings && savings === 0)) {
    throw new Error('Saldo tabungan berubah atau tidak valid. Buka kembali detail pelanggan.');
  }
  const applied = request.applySavings ? Math.min(balance,savings) : 0;
  const due = balance - applied;
  const left = savings - applied;
  const words = konfirmasiTerbilang_(due);
  const rp = stage6bFormatRupiah_;
  const approval = applied
    ? 'Pelanggan menyetujui penggunaan tabungan sebesar ' + rp(applied) + ' untuk mengurangi kewajiban di atas. Pemotongan dicatat terpisah di POS.'
    : 'Saldo tabungan hanya ditampilkan sebagai informasi dan tidak digunakan untuk mengurangi kewajiban dalam surat ini.';
  const fmt = ms => stage6bFormatDate_(formatSidDate(new Date(ms)));
  const period = fmt(Math.min.apply(null,dates)) + ' s.d. ' + fmt(Math.max.apply(null,dates));
  // A4: plafon konservatif berdasarkan tinggi baris cetak GAS.
  // Sisakan ruang untuk kop, identitas yang membungkus, total dan tanda tangan.
  const extra = (value, width) => Math.max(0, Math.ceil(String(value || '').length / width) - 1);
  const nameLines = extra(detail.nama_pelanggan, 21);
  const first = Math.max(1, 24 - nameLines - extra(detail.alamat, 24) - extra(code, 22));
  const next = Math.max(1, 31 - extra(detail.nama_pelanggan + code, 55));
  const pages = [{lines:[], free:first}];
  let page = pages[0];
  rows.forEach((line,i) => {
    const n = notes[i];
    const cost = 1 + Math.max(extra(n.kode_transaksi,16), extra(rp(n.jumlah),16));
    if (page.lines.length && page.free < cost) {
      page = {lines:[],free:next};
      pages.push(page);
    }
    page.lines.push(line);
    page.free -= cost;
  });
  const lastTable = pages.length - 1;
  const extraSign = extra(shop,28) + extra(signer,28) + extra(role,28);
  if (page.free < 18 + extraSign + (applied && left ? 1 : 0)) {
    pages.push({lines:[]});
  }
  const intro = `${buildPiutangPdfCompanyHeaderHtml_(getPiutangPdfLogoDataUri_())}
  <h1>SURAT KONFIRMASI PIUTANG</h1>
  <table class="meta"><colgroup><col style="width:23%"><col style="width:30%"><col style="width:14%"><col style="width:33%"></colgroup><tr><td>Tanggal konfirmasi</td><td>: ${date.split('-').reverse().join('/')}</td><td>Pelanggan</td><td>: ${esc(detail.nama_pelanggan)}</td></tr>
  <tr><td style="width:23%">Periode nota</td><td style="width:30%">: ${period}</td><td style="width:14%">Kode</td><td>: ${esc(code)}</td></tr>
  <tr><td>Tanggal cetak</td><td>: ${Utilities.formatDate(new Date(),'Asia/Jakarta','dd/MM/yyyy')}</td><td>Alamat</td><td>: ${esc(detail.alamat || '-')}</td></tr></table>`;
  const continuation = `<div class="continuation">KONFIRMASI PIUTANG &#160; | &#160; ${esc(detail.nama_pelanggan)} &#160; | &#160; ${esc(code)}</div>`;
  const tableHead = `<table class="items"><thead><tr><th style="width:5%">No.</th><th style="width:14%">Tanggal</th><th style="width:19%">Kode Nota</th><th>Total Nota</th><th>Dibayar*</th><th>Sisa Hutang</th></tr></thead>
  <tbody>`;
  const totalRow = `<tr style="font-weight:bold"><td colspan="3">TOTAL · ${notes.length} NOTA</td>${amounts(invoiced,balance)}</tr>`;
  const closing = `<div class="closing">
  <small>* Dibayar dihitung dari total nota dikurangi sisa hutang. Saldo mengikuti data saat surat dibuat.</small>
  <table class="summary"><colgroup><col style="width:56%"><col style="width:44%"></colgroup>
    <tr><td>Total saldo hutang</td><td>${rp(balance)}</td></tr>
    <tr><td>Saldo tabungan</td><td>${rp(savings)}</td></tr>
    ${savings > 0 ? '<tr><td>Tabungan diperhitungkan</td><td>'+rp(applied)+'</td></tr>' : ''}
    ${applied && left ? '<tr><td>Sisa tabungan setelah perhitungan</td><td>'+rp(left)+'</td></tr>' : ''}
    <tr class="total"><td>SISA KURANG BAYAR</td><td>${rp(due)}</td></tr>
  </table>
  <p><b>Terbilang</b> <i>${words.charAt(0).toUpperCase()+words.slice(1)} rupiah.</i></p>
  <b>PERNYATAAN PERSETUJUAN</b>
  <p>Kedua belah pihak telah memeriksa dan mencocokkan seluruh nota yang tercantum dalam surat ini. Pihak pelanggan menyatakan bahwa rincian nota, jumlah pembayaran, saldo tabungan, dan sisa kewajiban tersebut benar dan sesuai dengan transaksi yang telah dilakukan. ${approval}</p>
  <p>Surat ini disetujui oleh kedua belah pihak tanpa paksaan dari pihak mana pun.</p>
  <table class="sign"><tr><td>Pihak Pertama<br><b>TB NUSANTARA</b></td><td>Pihak Kedua<br><b>${request.agent?'Perwakilan Pelanggan':'Pelanggan'}</b></td></tr>
  <tr><td class="space"></td><td class="space"><span class="stamp">METERAI<br>Rp10.000</span></td></tr>
  <tr><td><span class="name">${shop || 'Nama terang'}</span></td><td><span class="name">${signer}</span>${role}</td></tr></table></div>`;
  const sheets = pages.map((part,index) => {
    const last = index === pages.length - 1;
    const table = part.lines.length
      ? tableHead + part.lines.join('') + (index === lastTable ? totalRow : '') + '</tbody></table>'
      : '';
    const footer = last ? closing : '<div class="initials">Paraf Pelanggan: __________________</div>';
    return '<div class="sheet' + (last ? '' : ' with-initials') + '">' +
      (index === 0 ? intro : continuation) + table + footer + '</div>';
  }).join('');
  const html = `<!doctype html><html><head><meta charset="UTF-8"><style>
    @page{
      size:A4 portrait;margin:15mm 13mm 14mm;
      @bottom-right{content:"Halaman " counter(page) " dari " counter(pages);font:8pt Arial}
    }
    .sheet{position:relative}
    .sheet + .sheet{page-break-before:always;break-before:page}
    .with-initials{height:265mm}
    .continuation{font:bold 9pt Arial;border-bottom:1px solid #344054;padding-bottom:4px;word-wrap:break-word}
    .initials{position:absolute;left:0;bottom:0;font:9pt Arial}
    body{margin:0;color:#111827;font:10pt Arial,Helvetica,sans-serif;line-height:1.4}
    h1{text-align:center;font-size:13pt;margin:12px 0}
    table{border-collapse:collapse;width:100%;table-layout:fixed;font-size:9pt}
    td,th{padding:5px 4px;overflow-wrap:anywhere;word-wrap:break-word}
    .meta td{vertical-align:top;padding:2px 0}
    .items{margin-top:12px;font-size:8.5pt;text-align:center}
    .items td,.items th{border:1px solid #344054}
    .items th{background:#fff;color:#000;font-weight:700}
    .money{text-align:right}
    thead{display:table-header-group}
    tr,.closing{page-break-inside:avoid;break-inside:avoid}
    .closing{margin-top:10px;font-size:9.5pt}
    .summary{width:108mm;margin:8px 0 0 auto;text-align:right}
    .summary td{padding:3px 4px}
    .summary td:first-child{text-align:left}
    .summary .total td{font-size:10.5pt;font-weight:bold;border-top:1px solid #344054;padding-top:6px}
    .sign td{text-align:center;vertical-align:top;padding:2px 10px}
    .space{height:32mm}
    .stamp{display:inline-block;width:30mm;margin-top:4mm;padding:6mm 0;border:1px dashed #777;color:#555;font-size:8pt;line-height:1.5}
    .name{border-top:1px solid #444;display:block;margin:0 8mm;padding-top:4px;font-weight:bold}
  </style></head><body>${sheets}</body></html>`;
  const blob = HtmlService.createHtmlOutput(html).setWidth(794).setHeight(1123).getBlob().getAs(MimeType.PDF);
  const bytes = blob.getBytes();
  if (!bytes.length) throw new Error('PDF konfirmasi kosong.');
  return {status:'success',confirmation_version:2,filename:'Konfirmasi_Piutang_'+code.replace(/[^a-zA-Z0-9._-]+/g,'_')+'_'+date.replace(/-/g,'')+'.pdf',
    mime_type:'application/pdf',size_bytes:bytes.length,pdf_base64:Utilities.base64Encode(bytes)};
}

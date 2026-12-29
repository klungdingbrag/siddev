/**
 * SID RETAIL API COMPATIBILITY DIAGNOSTIC V1
 *
 * Read-only smoke check for SID Retail table/column contracts used by
 * ui/ux-polish-v3. Run manually in the Apps Script editor after SID server
 * updates. This is not exposed through doGet/doPost and does not write to SID tables.
 * The existing sidRetailQuery helper may update its last transaction code in GAS
 * Script Properties, just like other SID Retail read requests.
 *
 * Logs field names and row counts only; sample customer, supplier, and
 * transaction values are never written to the log.
 */

function runSidRetailApiCompatibilityDiagnosticV1() {
  var checks = [
    {
      id: 'penjualan_connectivity',
      table: 'penjualan',
      sql: 'SELECT kode FROM penjualan LIMIT 1',
      required: ['kode']
    },
    {
      id: 'penjualan_receivables_contract',
      table: 'penjualan',
      sql: 'SELECT kode,tanggal,pelanggan,nama_pelanggan,alamat_pelanggan,alamat_pelanggan2,alamat_pelanggan3,alamat_pengiriman,telp_pelanggan,jt,jumlah,bayar,angsuran,piutang FROM penjualan LIMIT 1',
      required: ['kode','tanggal','pelanggan','nama_pelanggan','alamat_pelanggan','alamat_pelanggan2','alamat_pelanggan3','alamat_pengiriman','telp_pelanggan','jt','jumlah','bayar','angsuran','piutang']
    },
    {
      id: 'itempenjualan_detail_contract',
      table: 'itempenjualan',
      sql: 'SELECT nourut,kode,kode_barang,nama_barang,satuan,qty,harga,diskon,diskon_rupiah,subtotal FROM itempenjualan LIMIT 1',
      required: ['nourut','kode','kode_barang','nama_barang','satuan','qty','harga','diskon','diskon_rupiah','subtotal']
    },
    {
      id: 'pelanggan_contact_savings_contract',
      table: 'pelanggan',
      sql: 'SELECT kode,nama,alamat,telp,saldo_tabungan FROM pelanggan LIMIT 1',
      required: ['kode','nama','alamat','telp','saldo_tabungan']
    },
    {
      id: 'labarugi_dashboard_contract',
      table: 'labarugi',
      sql: 'SELECT tanggal,labarugi FROM labarugi LIMIT 1',
      required: ['tanggal','labarugi']
    },
    {
      id: 'pembelian_supplier_contract',
      table: 'pembelian',
      sql: 'SELECT kode,tanggal,supplier,jumlah,hutang,hutang_ke,lunas,kekurangan_sdh_dibayar FROM pembelian LIMIT 1',
      required: ['kode','tanggal','supplier','jumlah','hutang','hutang_ke','lunas','kekurangan_sdh_dibayar']
    },
    {
      id: 'supplier_master_contract',
      table: 'supplier',
      sql: 'SELECT kode,nama FROM supplier LIMIT 1',
      required: ['kode','nama']
    },
    {
      id: 'itempembelian_detail_contract',
      table: 'itempembelian',
      sql: 'SELECT nourut,kode_barang,nama_barang,satuan,qty,harga_beli,harga_setelah_diskon,diskon,subtotal FROM itempembelian LIMIT 1',
      required: ['nourut','kode_barang','nama_barang','satuan','qty','harga_beli','harga_setelah_diskon','diskon','subtotal']
    }
  ];

  var startedAt = Date.now();
  var results = [];

  Logger.log('===== SID RETAIL API COMPATIBILITY DIAGNOSTIC V1 =====');
  Logger.log('MODE: READ ONLY | CHECKS: %s', checks.length);

  checks.forEach(function(check) {
    var checkStartedAt = Date.now();
    var result = {
      id: check.id,
      table: check.table,
      status: 'failed',
      duration_ms: 0,
      row_count: 0,
      required_fields: check.required.slice(),
      returned_fields: [],
      missing_fields: [],
      note: ''
    };

    try {
      var response = sidRetailQuery(check.sql);
      if (!response || String(response.status || '').toLowerCase() !== 'success') {
        throw new Error('SID Retail tidak mengembalikan status success.');
      }
      if (!Array.isArray(response.data)) {
        throw new Error('Format data SID Retail berubah; properti data bukan array.');
      }

      var rows = response.data;
      result.status = 'passed';
      result.row_count = rows.length;

      if (rows.length) {
        var fields = Object.keys(rows[0] || {});
        result.returned_fields = fields.filter(function(field) {
          return check.required.indexOf(field) !== -1;
        });
        result.missing_fields = check.required.filter(function(field) {
          return fields.indexOf(field) === -1;
        });
        if (result.missing_fields.length) result.status = 'mismatch';
      } else {
        // SQL berhasil diproses, tetapi belum ada row untuk memeriksa bentuk key.
        result.note = 'Query/kolom diterima; tabel tidak memiliki row sample.';
      }
    } catch (error) {
      result.status = 'failed';
      result.error = sidPublicErrorD4B_(error);
    }

    result.duration_ms = Date.now() - checkStartedAt;
    results.push(result);

    Logger.log(
      'SID COMPAT %s | %s | %s ms | ROWS=%s | MISSING=%s',
      result.id,
      result.status,
      result.duration_ms,
      result.row_count,
      result.missing_fields.join(',') || '-'
    );
    if (result.error) Logger.log('SID COMPAT ERROR %s | %s', result.id, result.error);
    if (result.returned_fields.length) {
      Logger.log('SID COMPAT FIELDS %s | %s', result.id, result.returned_fields.join(','));
    }
  });

  var failures = results.filter(function(result) {
    return result.status !== 'passed';
  });
  var output = {
    status: failures.length ? 'mismatch' : 'compatible',
    diagnostic: 'sid_retail_api_compatibility_v1',
    sid_data_read_only: true,
    gas_transaction_property_may_update: true,
    checked_at: new Date().toISOString(),
    duration_ms: Date.now() - startedAt,
    check_count: results.length,
    passed_count: results.length - failures.length,
    mismatch_count: failures.filter(function(result) {
      return result.status === 'mismatch';
    }).length,
    failed_count: failures.filter(function(result) {
      return result.status === 'failed';
    }).length,
    checks: results
  };

  Logger.log('SID COMPAT SUMMARY: %s', JSON.stringify(output));
  Logger.log('===== SID RETAIL API COMPATIBILITY DIAGNOSTIC SELESAI =====');
  return output;
}

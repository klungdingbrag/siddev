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

# SID Retail API Compatibility Baseline — 2026-11-30

## Hasil

- **Status:** compatible
- **Pemeriksaan lulus:** 8 dari 8
- **Mismatch:** 0
- **Gagal:** 0
- **Durasi keseluruhan:** 18.298 ms
- **Waktu eksekusi:** 2026-11-30 14:38:31 UTC (21:38:31 WIB)
- **Mode:** pemeriksaan baca saja terhadap tabel SID Retail

## Hasil per kontrak

| Pemeriksaan | Status | Durasi | Field terverifikasi |
|---|---:|---:|---|
| Konektivitas `penjualan` | Lulus | 1.322 ms | `kode` |
| Kontrak piutang `penjualan` | Lulus | 2.104 ms | `kode, tanggal, pelanggan, nama_pelanggan, alamat_pelanggan, alamat_pelanggan2, alamat_pelanggan3, alamat_pengiriman, telp_pelanggan, jt, jumlah, bayar, angsuran, piutang` |
| Rincian `itempenjualan` | Lulus | 2.013 ms | `nourut, kode, kode_barang, nama_barang, satuan, qty, harga, diskon, diskon_rupiah, subtotal` |
| Kontak dan tabungan `pelanggan` | Lulus | 2.334 ms | `kode, nama, alamat, telp, saldo_tabungan` |
| Dashboard `labarugi` | Lulus | 2.772 ms | `tanggal, labarugi` |
| Hutang `pembelian` | Lulus | 3.027 ms | `kode, tanggal, supplier, jumlah, hutang, hutang_ke, lunas, kekurangan_sdh_dibayar` |
| Master `supplier` | Lulus | 2.360 ms | `kode, nama` |
| Rincian `itempembelian` | Lulus | 2.347 ms | `nourut, kode_barang, nama_barang, satuan, qty, harga_beli, harga_setelah_diskon, diskon, subtotal` |

## Catatan interpretasi

Respons query pada eksekusi ini menggunakan HTTP 200 dengan `Content-Type: text/html; charset=UTF-8`, tetapi body berhasil dibaca sebagai JSON dengan `status: success`. Karena itu, MIME type tersebut tidak menunjukkan kegagalan pada pemeriksaan ini.

## Batas baseline

Baseline ini hanya membuktikan bahwa delapan query `SELECT ... LIMIT 1` dan field yang dikembalikan cocok pada waktu pemeriksaan. Ini bukan validasi seluruh action aplikasi, pagination, batas panjang respons, PDF, atau hasil bisnis. Jalankan kembali diagnostik jika server SID Retail diperbarui dan bandingkan hasilnya dengan baseline ini.

Panduan dan fungsi diagnostik: [SID Retail API Compatibility Check](../SID_RETAIL_API_COMPATIBILITY.md).

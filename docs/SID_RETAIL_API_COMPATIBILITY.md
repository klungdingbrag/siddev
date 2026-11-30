# SID Retail API Compatibility Check

## Tujuan

Gunakan pemeriksaan ini setelah ada perubahan atau pembaruan server SID Retail untuk cepat melihat apakah kontrak tabel, kolom, atau bentuk respons yang dipakai aplikasi masih cocok. SID Retail tidak menyediakan penanda versi skema yang dapat dipantau otomatis, jadi pemeriksaan ini dijalankan manual setelah ada kabar pembaruan atau ketika satu halaman mulai gagal.

## File dan cara menjalankan

Source diagnostik: `code/SidRetail_Api_Compatibility_Diagnostic_V1.gs`.

1. Salin file tersebut ke proyek Apps Script (GAS) SID Retail yang dipakai situs.
2. Di editor Apps Script, pilih fungsi `runSidRetailApiCompatibilityDiagnosticV1`, lalu klik **Run**.
3. Buka **Executions** atau log eksekusi dan cari `SID COMPAT SUMMARY`.
4. Simpan hasil ringkasan bersama catatan pembaruan SID Retail di GitHub.

Fungsi ini tidak dipanggil oleh `doGet`/`doPost`, tidak menambah endpoint aplikasi, dan tidak memerlukan deployment ulang untuk dijalankan dari editor. Seperti pemanggilan baca SID lainnya, helper `sidRetailQuery` dapat memperbarui kode transaksi terakhir di Script Properties GAS; diagnostik ini tidak menjalankan perintah tulis ke tabel SID Retail.

## Cakupan pemeriksaan

Pemeriksaan menjalankan delapan query kecil `SELECT ... LIMIT 1` terhadap kontrak yang dipakai cabang `ui/ux-polish-v3`:

- `penjualan`: konektivitas dan kolom nota/piutang.
- `itempenjualan`: kolom rincian barang nota.
- `pelanggan`: identitas, kontak, dan saldo tabungan.
- `labarugi`: data performa laba Dashboard.
- `pembelian` dan `supplier`: daftar serta rincian hutang supplier.
- `itempembelian`: rincian barang pembelian supplier.

Untuk setiap query, diagnostik mencatat durasi, jumlah baris, dan nama field respons; nilai pelanggan, supplier, dan transaksi tidak dicatat. Status akhir adalah `compatible` jika semua query berhasil, atau `mismatch` bila query gagal atau field respons berbeda.

Jika query berhasil tetapi tabel kosong, SQL telah diterima SID Retail namun diagnostik belum bisa membandingkan nama field pada row. Jalankan kembali saat tabel terkait berisi data jika bentuk respons perlu dipastikan.

## Kontrak respons yang diharapkan

- API SID Retail menerima query SQL melalui URL transaksi unik, sesuai helper `sidRetailQuery`.
- Respons SID Retail harus berisi JSON dengan `status: "success"` dan `data` berupa array. Periksa body JSON, bukan hanya `Content-Type`; server pernah mengirim body JSON dengan header `text/html`.
- Endpoint GAS untuk frontend membungkus hasilnya dalam envelope API V1: `success`, `api_version`, `action`, dan `data`. Diagnostik ini menguji sisi SID Retail dan kolom database, bukan seluruh endpoint frontend.

## Menangani mismatch

1. Catat ID check yang gagal, pesan error, waktu respons, dan hasil ringkasan. Jangan menyalin API key atau data pelanggan ke laporan.
2. Tentukan apakah server mengubah nama kolom, tabel, atau format respons. Bila perlu, minta konfirmasi dari penyedia server SID Retail.
3. Cocokkan kegagalan dengan action GAS yang memakai kontrak terkait.
4. Ubah hanya adapter/query yang terdampak setelah bentuk kontrak baru diketahui. Pertahankan query/action yang tidak terdampak.
5. Catat perubahan source GAS dan hasil pemeriksaan di branch ini; jalankan diagnostik lagi setelah source diperbarui di GAS.

## Batasan

Ini smoke check skema dengan delapan query `LIMIT 1`, bukan validasi semua action, seluruh isi data, pagination, batas panjang respons, atau hasil bisnis. Jika hanya satu action bermasalah—misalnya daftar Pelanggan atau PDF Detail Piutang—buat pemeriksaan khusus untuk query/action tersebut. Pemeriksaan ini tidak berjalan otomatis dan tidak dapat menjamin kompatibilitas perubahan SID Retail yang terjadi setelah pemeriksaan terakhir.

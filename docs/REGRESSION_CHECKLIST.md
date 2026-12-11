# Checklist Regresi UI/UX — SID Retail Pro

**Versi baseline:** v1.1.0  
**Branch stable/root hosting:** main  
**Branch pengembangan:** ui/ux-polish-v3  
**Terakhir diperbarui:** 11 Desember 2026

## Baseline v1.1.0 yang sudah ditinjau

Pengguna menetapkan main sebagai root hosting, mencoba fungsi aplikasi, dan melaporkan semuanya berjalan normal. GAS aktif: **Version 98**.

Validasi khusus yang dicatat:

- Detail Piutang pelanggan 2610041 dengan 12 nota dan pelanggan dengan 57 nota berhasil dimuat.
- Laporan Detail Piutang, Ringkasan Piutang, dan Invoice Piutang berhasil dibuat setelah perubahan keyset paging.

Checklist di bawah ini adalah panduan untuk perubahan berikutnya; baseline v1.1.0 tidak perlu diuji ulang hanya karena checklist diperbarui.

## Pemeriksaan otomatis

Jalankan dari root repository dengan Node.js:

```sh
npm test
```

Suite saat ini menguji normalisasi data Dashboard yang murni. Hasilnya tidak memverifikasi browser, data SID Retail, GAS aktif, PDF, atau deployment.

## Sebelum perubahan

- [ ] Catat branch, commit dasar, versi aplikasi, dan versi GAS yang dipakai.
- [ ] Petakan halaman, endpoint, file GAS, serta output yang mungkin terdampak.
- [ ] Simpan contoh kondisi/data pembanding untuk perubahan yang menyentuh angka atau laporan.
- [ ] Uji perubahan frontend di branch ui/ux-polish-v3 sebelum fast-forward ke main.
- [ ] Untuk perubahan backend, gunakan deployment uji yang sesuai bila tersedia; jangan menguji operasi tulis yang belum disetujui ke data produksi.

## Checklist browser

### Navigasi, data, dan cache

- [ ] Dashboard terbuka dan menampilkan ringkasan serta grafik.
- [ ] Pindah halaman lalu kembali ke Dashboard; cache dan status kesegaran data terlihat wajar.
- [ ] Refresh manual memuat ulang data pada halaman yang berubah.
- [ ] Pelanggan, Tabungan, Piutang, Hutang Supplier, Bonus Tukang, Price List Nippon Paint, Invoice, dan Kalkulator dapat dibuka sesuai ruang lingkup perubahan.
- [ ] Pencarian, filter, detail/modal, dan navigasi kembali berfungsi pada halaman terdampak.
- [ ] Error pada satu panel tidak membuat halaman lain kosong atau tidak bisa digunakan.
- [ ] Tidak ada error API, parse JSON, atau timeout baru di console browser/Execution log.

### Piutang dan PDF

- [ ] Detail pelanggan lebih dari 10 nota memuat seluruh nota dan jumlahnya sesuai; gunakan pelanggan pembanding yang aman.
- [ ] Laporan Detail Piutang berhasil dibuat.
- [ ] Ringkasan Piutang berhasil dibuat.
- [ ] Invoice Piutang berhasil dibuat.
- [ ] Hasil cetak/PDF tidak memotong informasi penting; logo, kop, tanggal, dan nominal terbaca.
- [ ] Share WhatsApp membuka pesan dengan karakter dan nominal yang benar.

### Invoice dan perhitungan pajak

- [ ] Draft invoice dapat dibuat, disimpan, dibuka kembali, dan diedit.
- [ ] Pratinjau invoice dan hasil PDF konsisten.
- [ ] Opsi Jumlah Yang Harus Dibayar serta opsi PPh tampil sesuai pengaturan.
- [ ] Kalkulator pajak include/exclude menghasilkan DPP, PPN, PPh, dan jumlah bersih sesuai input.

### Surat Jalan, tabungan, dan modul lain

- [ ] Surat Jalan tanpa harga memuat penerima dan item yang benar; layout A4 portrait/continous form tidak terpotong.
- [ ] Riwayat Tabungan dapat dibuka; PDF dan ringkasan WhatsApp benar jika perubahan menyentuhnya.
- [ ] Bonus Tukang menampilkan proyek, bonus layak/tertunda, dan aksi dengan benar.
- [ ] Price List Nippon Paint menampilkan harga pembelian dan perhitungan manual HPP warna dengan benar.
- [ ] Hutang Supplier menampilkan daftar, detail, cache, dan refresh sesuai perubahan.

### Tampilan dan aksesibilitas

- [ ] Desktop, tablet, dan mobile: sidebar, pencarian, kartu ringkasan, tabel, modal, dan tombol tidak bertumpuk atau terpotong.
- [ ] Kontrol utama dapat dicapai dengan keyboard; modal dapat ditutup dengan Escape bila relevan.
- [ ] Loading, data kosong, cache, dan kegagalan refresh dapat dibedakan.
- [ ] Cetak diperiksa pada pratinjau dan perangkat/kertas yang relevan bila perubahan menyentuh PDF/cetak.

## Sesudah pemeriksaan

- [ ] Bandingkan nominal, jumlah baris, dan dokumen dengan sumber.
- [ ] Catat skenario yang diuji, hasil, perangkat/tampilan, versi GAS, dan keterbatasan.
- [ ] Perbarui changelog dan buat commit yang jelas.
- [ ] Setelah review pengguna menyatakan aman, fast-forward ui/ux-polish-v3 ke main sesuai alur rilis.

## Jika ada kegagalan

Catat halaman/aksi, kode pelanggan atau transaksi yang aman dibagikan, waktu, pesan error, commit frontend, dan versi GAS. Jangan mengulang transaksi tulis hanya untuk diagnosis. Pertahankan cache dan log yang tersedia sampai penyebab dipahami.

# Tahap C · Audit konsistensi UI/UX

Acuan [9c30826](https://github.com/klungdingbrag/siddev/commit/9c30826c46f3ca643aadc96b73c7e1dbb179d8fe) di `ui/ux-polish-v3`. Pemilik menyetujui B7A. Audit dan urutan disetujui. C1, C2 dan C3 disetujui. C3A disetujui. C4 disetujui. C5 disetujui. C6 disetujui. C6A menunggu review pemilik. Setelah tiap perbaikan, catat commit, uji ulang dan tunggu review pemilik sebelum mencentang tahap.

## Cara pemeriksaan

Chrome menjalankan aset dari salinan bersih commit acuan dengan respons simulasi terisolasi. Sebelas halaman dibuka pada lebar 390, 768 dan 1440 px. Pemeriksaan khusus filter juga mencakup 640, 700, 820, 1024 dan 1100 px. Ukuran di bawah dalam piksel CSS. Sampel mencakup daftar kosong, produk bernama panjang, login dan minggu Payroll kosong, modal, animasi pemuatan, validasi serta cetak Invoice satu item. Tidak ada transaksi atau autentikasi produksi. Tidak ditemukan luapan horizontal seluruh dokumen pada tiga ukuran utama. Komponen yang terlalu tinggi dan error Escape tetap terjadi.

## Masalah yang dapat diulang

### C1 · Prioritas tinggi · Escape setelah keluar dari Piutang

**Implementasi [3f6c96e](https://github.com/klungdingbrag/siddev/commit/3f6c96ec0ef2cd13630d9a00460d63caac2df8cc)** — Escape aktif hanya selama detail terbuka. Bila lapisan aksi terlihat, Escape menutupnya lebih dahulu. Keluar dari Piutang melepas pendengar, memulihkan scroll dan mencegah respons detail lama mengubah halaman tujuan. Saat detail ditutup di Piutang, fokus kembali ke pemicu yang masih terpasang.

58 tes regresi lulus. [Uji Chrome](../tools/check-piutang-escape.cjs) dengan respons simulasi lulus pada lebar 390, 768 dan 1440 px. Uji mencakup kedua tombol tutup, backdrop, fokus, respons terlambat, keluar dan kembali, Invoice, Nippon dan Kalkulator. Lapisan aksi disimulasikan karena WhatsApp saat ini langsung membuka tautan. Untuk mengulang gunakan `node tools/check-piutang-escape.cjs` dengan Chrome dan playwright-core.

**Temuan pada versi awal** — Buka Piutang → Invoice → Buka Draft → Escape. Ulangi dengan Nippon → Tambah Produk, atau tekan Escape pada Kalkulator. Di ketiga lebar utama, Chrome mencatat `Cannot read properties of null (reading 'classList')`. Dialog Invoice dan Nippon tetap tertutup dan fokus kembali ke pemicu. Tidak ada bukti halaman blank.

[Piutang](../assets/js/pages/piutang.js#L165) memasang pendengar di document. [handleDetailEscape dan closeDetail](../assets/js/pages/piutang.js#L899) tetap dipanggil setelah elemen modal hilang. Baris 906 mengakses classList. Usulan pertama adalah membatasi penanganan Escape pada modal Piutang yang masih ada dan aktif, sebelum mengubah state atau kelas body. Uji juga modal aksi di atas detail, tutup dengan tombol, fokus, scroll dan pembukaan ulang. Pertahankan aturan backdrop dan alur PDF.

### C2 · Prioritas tinggi · Pencarian dan jarak vertikal

**Implementasi [5c7d3c9](https://github.com/klungdingbrag/siddev/commit/5c7d3c9398f6e6e7745d5250b49867528b75199b)** — Pada layar hingga 800 px, tiga pembungkus pencarian dan blok judul Bonus memakai tinggi konten saat tersusun vertikal. Perbaikan serupa diterapkan pada judul periode Bonus hingga 640 px. Aturan khusus layar, tanpa perubahan cetak.

[Uji Chrome](../tools/check-responsive-c2.cjs) memakai respons simulasi dan pencarian terisi. Jalankan `node tools/check-responsive-c2.cjs` dengan Chrome dan playwright-core. Sebelum perbaikan, tinggi 360 px muncul pada sampel 761–800 px untuk Tabungan dan Nippon serta 641–800 px untuk Bonus. Sesudahnya, 48 kombinasi (3 halaman × 16 lebar dari 390 hingga 1440 px) menghasilkan tinggi 45 px tanpa luapan horizontal dokumen. Jarak deskripsi ke tombol Bonus menjadi 12–16 px pada susunan vertikal. Jarak ke Atur Periode sekitar 14 px pada 390 dan 640 px. Semua 58 tes regresi serta uji Escape C1 pada tiga lebar lulus.

**Pengukuran awal sebelum perbaikan**

| Lebar | Tabungan | Nippon | Bonus Tukang | Pelanggan, Piutang, Supplier |
| --- | ---: | ---: | ---: | ---: |
| 390 dan 640 | 45 | 45 | 45 | 45 |
| 700 | 45 | 45 | 360 | 45 |
| 768 | 360 | 360 | 360 | 45 |
| 820, 1024, 1100 dan 1440 | 45 | 45 | 45 | 45 |

Tinggi diukur pada pembungkus pencarian. Di Bonus Tukang ada masalah terpisah. Jarak dari akhir deskripsi sampai awal blok tombol sekitar 283–287 px pada 390, 640, 700 dan 768 px. Tombol terdorong ke bawah sehingga isi utama perlu lebih banyak gulir.

Saat flex berubah menjadi kolom, basis 360 px bekerja pada tinggi. Lihat [Tabungan](../assets/css/tabungan-pelanggan.css#L7), [Nippon](../assets/css/nippon-price-list.css#L7), [pencarian Bonus](../assets/css/bonus-tukang.css#L153) dan [judul Bonus](../assets/css/bonus-tukang.css#L18). Usulan berupa penyesuaian lokal flex-basis saat arah kolom, dengan tinggi menyesuaikan isi. Pertahankan tata letak desktop. Uji juga tepat di sekitar 760 dan 768 px, pencarian aktif, tombol dan daftar panjang.

## Perbedaan desain untuk diputuskan

### C3A — Animasi tiga titik

Pemilik menyetujui C3 dan memilih opsi 3. [f6affcd](https://github.com/klungdingbrag/siddev/commit/f6affcdc2a65a2b886b886cc7830b17115c6debf) memakai CSS `refresh-c3a`. Tiga titik bergerak bergantian selama tombol Refresh menampilkan Memuat… di Dashboard, Pelanggan, Tabungan, Piutang, Hutang Supplier, Price List Nippon, Bonus Tukang dan Payroll. [735107f](https://github.com/klungdingbrag/siddev/commit/735107f5d66dd6d916bccfc62968e24921a0cb9e) memperbaiki titik diam pada mode pengurangan gerakan. CSS `refresh-c3a-v2` mengurangi jarak gerak dari 6 menjadi 3 px dan memperpanjang siklus dari 0,9 menjadi 1,2 detik pada mode tersebut. Ukuran, warna, JavaScript aplikasi, cache data dan GAS tetap. Uji simulasi Chrome lulus pada lebar 390, 768 dan 1440 px untuk kondisi sukses dan gagal. Semua 58 tes regresi lulus. Pemilik mengonfirmasi tiga titik bergerak normal.

### C3 · Refresh, ikon dan status sibuk

**Implementasi [8eddbcc](https://github.com/klungdingbrag/siddev/commit/8eddbcc9a13e48bdf1ac6b7d2248b32a285b70af)** — Delapan halaman menggunakan ikon panah SVG saat siap, label Refresh dan Memuat…, serta aria-busy. [Komponen bersama](../assets/js/pages/refresh-control.js) mengatur tampilan tujuh tombol biru 136 × 44 px dengan animasi infinity. Payroll mempertahankan rotasi SVG dan tombol putih 114 × 30 px. Lebar minimum mencegah perubahan ukuran saat memuat. Pengunci permintaan dan alur data tetap dikelola masing-masing halaman.

[Uji Chrome](../tools/check-refresh-c3.cjs) dengan respons simulasi lulus untuk 8 halaman × 3 lebar (390, 768, 1440 px). Jalankan `node tools/check-refresh-c3.cjs` dengan Chrome dan playwright-core. Uji memeriksa ukuran dan ikon, tombol nonaktif saat sibuk, pemulihan setelah sukses dan gagal, serta pengurangan gerakan. 58 tes regresi dan pengujian C1 serta C2 lulus.

**Kondisi awal**

Dashboard, Pelanggan, Tabungan, Piutang, Supplier, Nippon dan Bonus sudah seragam pada ukuran 136 × 44, latar #2563eb dan huruf 14 px berbobot 650. [Payroll](../assets/css/payroll.css#L210) memakai tombol putih lebih ringkas sekitar 114 × 30 dengan huruf 12 px pada toolbar status. Perbedaan ini tidak otomatis memerlukan penggantian ukuran atau warna.

Dashboard menampilkan Refresh, beberapa halaman memakai simbol ↻, Payroll memakai SVG dan Refresh data. Saat sibuk terdapat variasi Memuat dan Memperbarui. [Animasi umum](../assets/css/app.css#L1935) berbentuk infinity dan [Payroll](../assets/css/payroll.css#L70) memakai rotasi. Dashboard dan Payroll memiliki aria-busy. Tabungan juga mengaturnya saat pemuatan, tetapi belum pada markup awal. Lima tombol lainnya belum konsisten. Usulan awal adalah menyamakan label dan pemberitahuan status sibuk, mempertahankan pengunci klik, cache, reduced motion dan tata letak yang sudah stabil. Putuskan gaya animasi sebelum perubahan visual.

### C4 · Simpan dan notifikasi

[11f43ed](https://github.com/klungdingbrag/siddev/commit/11f43ed45a76a99afc89069871523a81a9c43c97) memakai aset `save-c4`. Invoice menampilkan hasil simpan di dekat tombol tanpa alert ganda. Nippon dan Bonus Tukang membedakan hasil simpan dari kegagalan memuat ulang daftar. Periksa data sebelum mencoba lagi jika hasil belum pasti. Payroll, GAS dan mekanisme pengiriman tetap.

[Uji Chrome](../tools/check-save-c4.cjs) menggunakan data simulasi pada 390 dan 1440 px. Sebanyak 22 skenario lulus untuk draf Invoice, produk Nippon dan formulir Tambah Tukang. Uji mencakup penolakan, koneksi terputus, sukses, dan kegagalan baca setelah simpan untuk kedua daftar. Tiap aksi mengirim satu permintaan simpan. Semua 58 tes regresi lulus. Tinjau pesan dan pemulihan tombol sebelum C5.

**Audit awal**

[Payroll](../assets/js/pages/payroll.js#L863) menggunakan is-saving dan spinner. [Invoice](../assets/js/pages/invoice.js#L150) memakai indikator formulir dan alert pada kegagalan. [Nippon](../assets/js/pages/nippon-price-list.js#L350) memakai teks tombol dan kesalahan di editor. [Bonus](../assets/js/pages/bonus-tukang.js#L550) memakai pesan formulir dan umpan balik halaman. Usulan berupa satu pesan utama per aksi, kesalahan tetap dekat input, sukses setelah server mengonfirmasi. Bedakan gagal dan hasil simpan belum pasti. Jangan hilangkan perlindungan B1, B4 dan B7A.

### C5 · Hierarki, kartu dan tabel

[c6d3b58](https://github.com/klungdingbrag/siddev/commit/c6d3b5848bf1b2b398e6fcb4e0ac8ecadd73e88d) merapikan kartu dan tabel Price List Nippon. Kemasan di bawah nama pada layar sampai 600 px, HPP rata kanan, serta Hitung HPP dan Edit sejajar di desktop. Pemilik mengonfirmasi C5 berjalan normal.

[Uji Chrome](../tools/check-layout-c5.cjs) memakai data simulasi berisi nama panjang, kemasan panjang, nominal 12 digit dan pencarian tanpa hasil. Pada 360 px ruang nama bertambah dari 83 ke 284 px. Pada 1101 dan 1200 px kedua tombol kini satu baris. Lulus 13 lebar layar per halaman untuk Nippon dan Tabungan serta 58 tes regresi. Tabungan menjadi pembanding tanpa perubahan. Data Barang masih halaman penanda sehingga judulnya dipertahankan. Perubahan tampilan terbatas pada CSS layar Nippon dengan kunci aset `layout-c5`. Tidak ada perubahan JavaScript aplikasi, GAS, cache data atau aturan cetak.

**Audit awal**

Judul yang diukur pada 10 halaman menggunakan Inter 28 px berbobot 700 di desktop. Barang memakai 26 px. Pertahankan palet dan font dasar. Periksa apakah Barang memang perlu diselaraskan. Dashboard menampilkan label dan waktu panel, sedangkan kartu daftar menggunakan status dan ringkasan berbeda. Pertahankan pembedaan nilai nol, data kosong, data lama dan kegagalan. Pada sampel Nippon, nama panjang membungkus dalam kartu ponsel. Di tablet, tinggi pencarian menggeser tabel ke bawah. Tinjau kolom nominal rata kanan, lebar aksi, angka panjang dan pencarian tanpa hasil dengan data simulasi berisi sebelum mengubah CSS bersama.

### C6A · Fokus dialog draf Invoice

[2b75955](https://github.com/klungdingbrag/siddev/commit/2b75955f52e079eb8ced7a9805ec8786be2ae66f) menjaga fokus Tab dan Shift+Tab di dialog Buka Draft Invoice. Menunggu review pemilik.

Pencarian menerima fokus saat dialog dibuka. Saat daftar kosong, sedang dimuat atau gagal, Tab menuju Tutup lalu kembali ke pencarian. Jika ada hasil, Tab melewati kartu draf sebelum kembali ke Tutup. Shift+Tab menelusuri arah sebaliknya. Respons daftar tidak mengambil alih fokus. Escape dan Tutup mengembalikan fokus ke Buka Draft. Alur pemilihan draf dan penyimpanan tetap.

[Regresi Chrome](../tools/check-regression-c6.cjs) lulus dengan data simulasi di 390, 768 dan 1440 px, termasuk daftar kosong, gagal, satu kartu, serta PDF Invoice satu halaman pada desktop. Lulus pula 58 tes otomatis, 22 skenario simpan dan Escape Piutang di tiga lebar. Kunci aset `invoice-focus-c6a`. Tidak ada perubahan GAS, CSS atau perhitungan.

### C6 · Regresi akhir

[3b5e6b4](https://github.com/klungdingbrag/siddev/commit/3b5e6b4da64cfd4d6282eed1a38216e4034d417d) menguji 11 rute pada 390, 768 dan 1440 px dengan data simulasi. Saat daftar draf Invoice kosong, Tab dari pencarian menghasilkan fokus BODY di Chrome. Pemilik menyetujui C6.

Acuan `f5cbc8f`. Tidak ada perubahan runtime atau GAS. Jalankan `node --test tests/*.cjs tests/*.js` dan setiap `tools/check-*.cjs` dengan Chrome dan playwright-core. [Skrip C6](../tools/check-regression-c6.cjs) mencegat seluruh permintaan halaman dan memakai data sintetis.

- 58 tes regresi lulus. Pengujian sebelumnya lulus kembali untuk Escape Piutang (3 lebar), toolbar (48 kombinasi), Refresh (24), simpan (22) dan kartu/tabel (26).
- 33 kombinasi rute dan lebar menampilkan konten tanpa halaman melebar atau error JavaScript tak tertangani. Barang tetap halaman penanda. Kalkulator memformat 111000 menjadi 111.000.
- Delapan tombol Refresh kembali aktif setelah simulasi respons gagal lalu percobaan manual dengan respons sukses. Jeda simulasi 260 ms. Uji ini tidak memvalidasi saldo produksi atau latensi SID Retail.
- Nippon membuka fokus di Tutup, Tab ke nama produk dan Tab dari Simpan kembali ke Tutup. Invoice berisi draf mengarahkan Tab dari pencarian ke kartu pertama. Pada daftar kosong, periksa apakah fokus berpindah ke kontrol browser. Escape mengembalikan fokus ke pemicu pada kedua dialog. Tidak ada perubahan pada navigasi keyboard.
- Invoice satu barang menghasilkan satu halaman PDF A4 potret. Tampilan media cetak memperlihatkan logo, kop, tabel, ringkasan, rekening dan dua garis tanda tangan sejajar. Belum diuji perangkat fisik, TM-U220B, Surat Jalan beberapa halaman, PDF GAS atau seluruh alur akun produksi.

**Rencana awal**

Ulangi 11 halaman, keyboard, modal, status kosong, lambat, gagal dan pemulihan. Di sampel awal, fokus Invoice masuk ke pencarian draf, Nippon ke tombol tutup. Periksa urutan fokus dan pengembalian fokus. PDF simulasi Invoice satu item menghasilkan satu halaman A4 potret. Kop, tabel, ringkasan dan area tanda tangan terlihat dalam mode cetak. Belum diuji cetak fisik, TM-U220B, Surat Jalan multipage, seluruh PDF GAS atau seluruh keadaan setelah login. Jangan mengubah CSS cetak sebagai bagian dari perapihan umum. Gunakan Vanilla CSS dan hindari perubahan aturan bisnis, GAS dan cache.

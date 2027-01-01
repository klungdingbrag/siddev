# Alur Branch dan Catatan Perubahan

## D4C.4 — Regresi cache tiga halaman

- [ ] Pengujian otomatis selesai pada `3ba40e1`. Menunggu review pemilik di situs pengembangan.
- Node lulus 10/10. Jalankan `node --test tests/customer-cache-d4c2.test.cjs tests/supplier-cache-d4c3.test.cjs`. Skenario meliputi cache segar dan kedaluwarsa, data kosong sah, respons rusak, gagal awal dan pemulihan.
- Chrome lokal melalui Playwright lulus 30 pemeriksaan dalam lima kunjungan ke Pelanggan, Tabungan, Pelanggan, Hutang Supplier dan Hutang Supplier. Simulasi memakai modul halaman dengan API tiruan dan sessionStorage browser. Diuji jumlah permintaan, isi tabel, pencarian, Refresh gagal dan pemulihan. Belum mencakup router situs, GAS aktif, PDF atau tampilan cetak.
- Review desktop dengan berpindah halaman dalam dua menit, lalu kembali setelah dua menit dan mencoba Refresh. Pastikan saldo, jumlah dan waktu pembaruan sesuai. Risiko daftar kosong atau parsial yang dibentuk di GAS tetap terbuka untuk audit terpisah.

## D4C.3 — Cache Hutang Supplier

- [x] Pemilik meninjau [D4C.3](https://github.com/klungdingbrag/siddev/commit/3ba40e1ba146ae32de7733da0b84d5e12a8dcc9f) dan melaporkan hasil normal.
- Modul `supplier-d4c3` memvalidasi baris, jumlah supplier dan total hutang sebelum memakai cache atau menggantinya. Respons rusak mempertahankan data dan waktu terakhir. Tanpa data valid, ringkasan menampilkan tanda pisah dan status Gagal. Daftar kosong sah menampilkan nol.
- Uji Node dengan data tiruan lulus 5/5 melalui `node --test tests/supplier-cache-d4c3.test.cjs`. TTL dua menit tetap. Detail, PDF dan GAS tidak diubah.
- Batas validasi frontend perlu ditinjau terpisah. Jika `getSupplierHutangV1` menerima respons tanpa array data, GAS dapat membentuk daftar kosong dengan ringkasan nol yang terlihat sah.

## D4C.2 — Cache Pelanggan dan Tabungan

- [x] Pemilik menyetujui D4C.2 setelah pengujian normal di `ui/ux-polish-v3` ([84ff20b](https://github.com/klungdingbrag/siddev/commit/84ff20bac4012185993e0e45079f9eb2d86c996d)). Validator bersama memeriksa bentuk daftar, kode, kedua saldo dan kecocokan total pagination bila tersedia. Daftar kosong sah tetap diterima. Saat pembaruan gagal, daftar valid dan waktu sebelumnya dipertahankan. Tanpa data valid, ringkasan menampilkan tanda pisah dan status Gagal.
- Uji Node dengan API, DOM dan penyimpanan tiruan lulus 5/5 melalui `node --test tests/customer-cache-d4c2.test.cjs`. Masa cache tetap dua menit. Versi modul `customer-d4c2`.
- Review desktop dengan membuka Pelanggan, berpindah ke Tabungan lalu kembali dalam dua menit, mencoba pencarian, detail dan Refresh di kedua halaman. Cocokkan saldo dan waktu pembaruan. Tidak perlu deployment GAS. Hasil parsial yang sudah dikemas GAS sebagai daftar sah tetap menjadi risiko terpisah.

## D4C.1 — Audit daftar dan cache

- [x] [Audit D4C.1](AUDIT_D4C1.md) disetujui pemilik. Pelanggan dan Hutang Supplier dapat menimpa cache dengan respons tidak dikenali. Tabungan berbagi cache Pelanggan. Risiko hasil parsial GAS dicatat terpisah. Belum ada perubahan aplikasi atau deployment. Aktivasi D4B.2 tetap ditunda.

## Konfirmasi Piutang — selesai

Pemilik menyetujui popup dan PDF setelah deployment GAS SID versi [04f312d](https://github.com/klungdingbrag/siddev/commit/04f312d19f724c0621ffccb988864912171d7f38). Catatan di bawah merekam tahapan sebelum persetujuan akhir. Aktivasi D4B.2 tetap ditunda.

## Konfirmasi Piutang — ringkasan tabungan disederhanakan

Identitas lanjutan dan paraf versi fa113ac telah ditinjau pada contoh satu dan tiga halaman. Popup dan PDF kini menampilkan satu baris tabungan sebelum sisa kurang bayar. Jika digunakan, tampilkan hanya jumlah pengurang. Jika tidak digunakan, beri keterangan pada saldo positif atau tampilkan Rp0 untuk saldo nol. Kelebihan tabungan ditampilkan setelah kurang bayar. Rumus, validasi, query dan pembagian halaman tetap.

## Konfirmasi Piutang — koreksi halaman lanjutan dan paraf

PDF GAS sebelumnya mencetak identitas lanjutan dan paraf di bawah kop pertama. Template kini membentuk lembar A4 secara eksplisit. Kop hanya di awal, nama dan kode pada lembar lanjutan, paraf di kiri bawah sebelum lembar tanda tangan. Nomor halaman tetap menggunakan penghitung cetak. Tidak ada perubahan rumus atau query.

## Penyempurnaan cetak Konfirmasi Piutang — menunggu review

Header tabel hitam tebal di atas putih, ringkasan lebih rapat di kanan, baris tabungan diperhitungkan disembunyikan hanya saat saldo nol, identitas pada halaman lanjutan, paraf kiri bawah sebelum halaman tanda tangan dan ruang meterai berlabel METERAI Rp10.000. Perubahan aplikasi hanya pada HTML/CSS surat di Code.gs SID. Perhitungan tetap sama.

## Konfirmasi Piutang dengan tabungan — menunggu review

Checkbox aktif secara bawaan untuk saldo positif, nonaktif pada saldo nol. Jika dilepas, tabungan hanya menjadi informasi. Nilai yang diperhitungkan dibatasi sebesar hutang. Terbilang mengikuti sisa kurang bayar. Sisa tabungan berlebih tampil terpisah. Persetujuan penggunaan hanya dicetak bila dipilih. Tidak ada perubahan transaksi, tabungan, atau pelunasan POS.

Perbarui hanya Code.gs GAS SID pada deployment yang sama. Saldo dibaca ulang sebelum PDF dibuat. Muat ulang detail bila nilai berubah. Frontend menolak PDF dari versi lama. Sembilan uji Node lulus dengan data tiruan, termasuk 120 nota dan saldo berubah. Uji cetak aktual serta tampilan mobile masih menunggu review. Aktivasi D4B.2 tetap ditunda.

## Konfirmasi Piutang PDF

Tombol terpisah di Detail Piutang, validasi ulang nota, tanggal WIB, penanda tangan langsung atau perwakilan. [Panduan pengujian](../README.md). D4B.2 tetap ditunda.

## D4B.2 — Akses pemilik

D4B.1 disetujui setelah deployment dan review pemilik pada ketiga proyek. [Petunjuk D4B.2](D4B.md) mencakup kontrol server SID dan Invoice, dialog di web yang juga dimuat APK, dan uji data tiruan. Tidak ada perubahan Payroll atau izin Drive. Belum ada aktivasi atau verifikasi perangkat.

## D4B.1 — Sanitasi log dan kesalahan

D4A disetujui. Pemilik mempertahankan kunci SID. [D4B](D4B.md) mencakup penanganan error tiga proyek GAS dan tes dengan data tiruan. Belum mengubah deployment maupun izin.

## D4A — Pemeriksaan akses

Pemilik menyetujui rencana D4. [Matriks D4A](AUDIT_D4A.md) mencatat versi aktif, cakupan verifikasi dan keputusan yang masih terbuka. Hanya dokumentasi. D4B belum dimulai.

## D4 — Rencana perbaikan untuk tinjauan pemilik

D3 disetujui. [Peta D4](RENCANA_D4.md) menggabungkan temuan D1–D3, kriteria penerimaan, kebutuhan deployment dan langkah pemulihan. Belum ada pelaksanaan D4.

## D3 — Audit GAS, diagnostik dan akses data

D2 disetujui pemilik. [Laporan D3](AUDIT_D3_GAS_AKSES.md) berdasarkan `e155722` mencakup tiga proyek dan 17 berkas GS. Hanya dokumentasi. Izin deployment aktual belum diverifikasi. Pemilik menyetujui hasil audit D3.

## D2 — Audit versi, aset dan cache

Pemilik menyetujui D1. [Laporan D2](AUDIT_D2_VERSI_ASET_CACHE.md) mengacu pada `215f79b`. Uji Chrome menggunakan data simulasi menemukan risiko pada validasi daftar, waktu cache dan versi impor. Audit D2 disetujui pemilik.

## D1 — Audit struktur frontend

[Audit D1](AUDIT_D1_ARSITEKTUR.md) disetujui pemilik. Perubahan tahap ini hanya dokumentasi. Acuan `c23377f`. Pemetaan 25 modul JavaScript dan 8 stylesheet mencakup duplikasi, perbedaan perilaku dan risiko perapihan.

## C6A — Fokus dialog draf Invoice dan penutupan tahap C

Pemilik menyetujui seluruh tahap C. Rilis v1.2.1 masih dalam pengembangan.

[2b75955](https://github.com/klungdingbrag/siddev/commit/2b75955f52e079eb8ced7a9805ec8786be2ae66f) menjaga fokus Tab dan Shift+Tab di dialog Buka Draft Invoice. Pemilik mengonfirmasi fokus keyboard berjalan normal. [Hasil pengujian](AUDIT_UI_UX_C.md).

## C6 — Regresi akhir

C5 disetujui. [3b5e6b4](https://github.com/klungdingbrag/siddev/commit/3b5e6b4da64cfd4d6282eed1a38216e4034d417d) menguji 11 rute pada 390, 768 dan 1440 px dengan data simulasi. Saat daftar draf Invoice kosong, Tab dari pencarian menghasilkan fokus BODY di Chrome. Pemilik menyetujui C6. [Hasil dan batas pengujian](AUDIT_UI_UX_C.md).

## C5 — Hierarki visual, kartu dan tabel

Pemilik menyetujui C4. [c6d3b58](https://github.com/klungdingbrag/siddev/commit/c6d3b5848bf1b2b398e6fcb4e0ac8ecadd73e88d) merapikan kartu dan tabel Price List Nippon. Kemasan di bawah nama pada layar sampai 600 px, HPP rata kanan, serta Hitung HPP dan Edit sejajar di desktop. Pemilik mengonfirmasi C5 berjalan normal.

[Uji Chrome](../tools/check-layout-c5.cjs) memakai data simulasi berisi nama panjang, kemasan panjang, nominal 12 digit dan pencarian tanpa hasil. Pada 360 px ruang nama bertambah dari 83 ke 284 px. Pada 1101 dan 1200 px kedua tombol kini satu baris. Lulus 13 lebar layar per halaman untuk Nippon dan Tabungan serta 58 tes regresi. Tabungan menjadi pembanding tanpa perubahan. Data Barang masih halaman penanda sehingga judulnya dipertahankan. Perubahan tampilan terbatas pada CSS layar Nippon dengan kunci aset `layout-c5`. Tidak ada perubahan JavaScript aplikasi, GAS, cache data atau aturan cetak.

## C4 — Tombol simpan dan notifikasi

C3A disetujui. [11f43ed](https://github.com/klungdingbrag/siddev/commit/11f43ed45a76a99afc89069871523a81a9c43c97) memakai aset `save-c4`. Invoice menampilkan hasil simpan di dekat tombol tanpa alert ganda. Nippon dan Bonus Tukang membedakan hasil simpan dari kegagalan memuat ulang daftar. Periksa data sebelum mencoba lagi jika hasil belum pasti. Payroll, GAS dan mekanisme pengiriman tetap.

[Uji Chrome](../tools/check-save-c4.cjs) menggunakan data simulasi pada 390 dan 1440 px. Sebanyak 22 skenario lulus untuk draf Invoice, produk Nippon dan formulir Tambah Tukang. Uji mencakup penolakan, koneksi terputus, sukses, dan kegagalan baca setelah simpan untuk kedua daftar. Tiap aksi mengirim satu permintaan simpan. Semua 58 tes regresi lulus. Tinjau pesan dan pemulihan tombol sebelum C5.

## C3A — Animasi tiga titik

Pemilik menyetujui C3 dan memilih opsi 3. [f6affcd](https://github.com/klungdingbrag/siddev/commit/f6affcdc2a65a2b886b886cc7830b17115c6debf) memakai CSS `refresh-c3a`. Tiga titik bergerak bergantian selama tombol Refresh menampilkan Memuat… di Dashboard, Pelanggan, Tabungan, Piutang, Hutang Supplier, Price List Nippon, Bonus Tukang dan Payroll. [735107f](https://github.com/klungdingbrag/siddev/commit/735107f5d66dd6d916bccfc62968e24921a0cb9e) memperbaiki titik diam pada mode pengurangan gerakan. CSS `refresh-c3a-v2` mengurangi jarak gerak dari 6 menjadi 3 px dan memperpanjang siklus dari 0,9 menjadi 1,2 detik pada mode tersebut. Ukuran, warna, JavaScript aplikasi, cache data dan GAS tetap. Uji simulasi Chrome lulus pada lebar 390, 768 dan 1440 px untuk kondisi sukses dan gagal. Semua 58 tes regresi lulus. Pemilik mengonfirmasi tiga titik bergerak normal.

## C3 — Konsistensi Refresh

Pemilik menyetujui C2. [8eddbcc](https://github.com/klungdingbrag/siddev/commit/8eddbcc9a13e48bdf1ac6b7d2248b32a285b70af) memakai aset `refresh-c3`. Tujuh halaman berbagi ikon dan tampilan status sibuk. Payroll mempertahankan tombol ringkas dengan lebar minimum 114 px. Tidak ada perubahan GAS, cache data atau alur penyimpanan. C3 disetujui pemilik.

## C2 — Pencarian tablet dan jarak vertikal Bonus Tukang

Pemilik menyetujui C1. [5c7d3c9](https://github.com/klungdingbrag/siddev/commit/5c7d3c9398f6e6e7745d5250b49867528b75199b) memakai aset `toolbar-c2` pada tiga stylesheet khusus halaman. Perbaikan terbatas pada layar hingga 800 px, termasuk bagian Atur Periode hingga 640 px. Tidak ada perubahan JavaScript aplikasi, GAS atau CSS cetak. C2 disetujui pemilik.

## C1 — Escape pada detail Piutang

[3f6c96e](https://github.com/klungdingbrag/siddev/commit/3f6c96ec0ef2cd13630d9a00460d63caac2df8cc) memakai aset `piutang-escape-c1`. Pendengar Escape hanya aktif saat detail terbuka. Perpindahan halaman melepaskan pendengar dan kunci scroll serta mengabaikan hasil detail yang terlambat. Saat menutup di halaman yang sama, fokus kembali ke tombol pemicu jika masih tersedia. Tidak ada perubahan API, GAS, PDF, WhatsApp atau CSS. C1 disetujui pemilik.

## Audit awal C

Pemilik menyetujui B7A. [Audit UI/UX](AUDIT_UI_UX_C.md) mengidentifikasi error Escape setelah keluar dari Piutang dan masalah tinggi komponen responsif. Tahap ini hanya mengubah dokumentasi. Urutan C1–C6 menunggu persetujuan.

## B7A — Sinkronisasi indikator Invoice

[4c224a2](https://github.com/klungdingbrag/siddev/commit/4c224a2cf3a20eb01091a0d79b977a9bc95f67c8) memakai aset `invoice-sync-b7a`. Formulir mengikuti hasil pemeriksaan layanan yang masih berlaku untuk Invoice. Pesan draf termasuk hasil simpan belum pasti tidak ditimpa pemeriksaan berkala. Pemilik meninjau B7A dan menyatakan hasil normal.

## Penutupan audit B

Pemilik menyetujui B7. [Audit penutup B](AUDIT_PENUTUP_B.md) atas f8b4fd4 mencatat 56 tes lulus, rekonsiliasi situs aktif dan satu masalah tampilan Invoice setelah Reconnect. Hanya dokumentasi berubah. Tahap C menunggu tindak lanjut.

## B7 — Status koneksi per layanan

B6A telah di-deploy dan dinyatakan normal oleh pemilik. [1bb931d](https://github.com/klungdingbrag/siddev/commit/1bb931d5b3772e3e0cda5bc8cca48242a62fd1b4) memakai aset `service-b7` pada branch pengembangan. Pemeriksaan sidebar mengikuti layanan aktif. Kondisi jaringan, timeout, layanan belum siap dan server SID offline dibedakan. Pemeriksaan awal Invoice digunakan bersama formulir dan sidebar. Sesi Payroll dan alur transaksi tidak diubah. B7 menunggu review.

## B6A — Integrasi saldo Dashboard

[3de283b](https://github.com/klungdingbrag/siddev/commit/3de283be71af801d4248267ddd48bebe6275ad72) setelah tiga hasil MATCH. Aset `balance-b6a` menggunakan opsi view pada GET piutang agar tetap kompatibel dengan deployment lama. Laporan standar, piutangPage dan PDF tetap pada jalur lama. Perlu deployment Code.gs SID Retail dan review pemilik. Lihat README untuk langkah dan hasil.

## B6A — Pembanding saldo Piutang

Pemilik menyetujui audit B6. [e45706f](https://github.com/klungdingbrag/siddev/commit/e45706f31abc2613f14b9517bdb8c8894f582c56) menambahkan fungsi manual `diagnoseDashboardPiutangB6A` di GAS SID Retail. Tidak ada rute baru, perubahan UI, deployment atau pengalihan sumber saldo. Uji SID dan review pemilik masih terbuka. Lihat README untuk langkah pengukuran.

## B6 — Pengukuran Dashboard dan Piutang

Pemilik menyetujui B5. [353e0a2](https://github.com/klungdingbrag/siddev/commit/353e0a2cf3c97a7459c6d924d578e7b744239de0) menambahkan alat ukur baca saja di luar suite tes rutin. Lihat tabel B6 di README untuk satu putaran Chrome terhadap layanan aktif. Ketiga pencocokan saldo berhasil dan 45 tes lokal lulus. Tidak ada perubahan aplikasi, GAS, durasi cache atau batas waktu. B6 menunggu review.

## B5 — Permintaan baca berulang

Pemilik menyetujui B4. [e2a326f](https://github.com/klungdingbrag/siddev/commit/e2a326fc4134a444db8ba69f14cb5b7a4b98698a) memakai aset `list-b5` di `ui/ux-polish-v3`. Klien berbagi GET daftar pelanggan dan supplier tanpa parameter hanya selama permintaan berlangsung. Supplier memakai satu pengunci saat memuat ulang. Nippon berbagi pembacaan daftar aktif, memeriksa tampilan tujuan, dan membatalkan penggunaan hasil lama setelah penyimpanan. Durasi cache, pengiriman POST dan GAS tetap sama. Review B5 masih terbuka.

## B4 — Koneksi GAS Invoice

Pemilik menyetujui B3. [4dd7976](https://github.com/klungdingbrag/siddev/commit/4dd79768f2d7f6b94689c38d7263169dbe47cf8d) memakai aset `invoice-b4` pada `ui/ux-polish-v3`. Tanpa perubahan GAS. Pemeriksaan awal Invoice yang gagal dapat diulang saat tindakan berikutnya. Invoice, Nippon dan Bonus berbagi batas waktu 30 detik untuk GET dan 60 detik untuk POST sampai isi respons terbaca. Pembatalan di browser tidak membatalkan penulisan di server. Jika hasil tidak pasti, cek draf atau Refresh daftar sebelum mengulang. Mekanisme ID pembayaran B1 tetap berlaku. Review B4 masih terbuka.

## B3 — Kesegaran Dashboard

Pemilik menyetujui B2. Implementasi B3 [b361b11](https://github.com/klungdingbrag/siddev/commit/b361b1127701f71328f04cc563b32fb67d8180a4) menunggu review di `ui/ux-polish-v3`. Aset `dashboard-freshness-b3`. Tanpa perubahan GAS.

Refresh manual menunggu saldo Piutang. Rp0 valid, respons kosong tidak mengganti saldo lama. Saat kembali atau mencoba lagi, hanya panel gagal, kosong atau kedaluwarsa yang diminta ulang. Waktu sukses masing-masing panel dipertahankan jika permintaan gagal. Pengujian lokal memakai data simulasi, 33 tes lulus.

## B2 — Pergantian periode Dashboard dan Bonus Tukang

B1 telah disetujui pemilik setelah deployment GAS Invoice. B2 hanya menyentuh frontend dan tes. Branch pengembangan memakai `app.js?v=period-b2`.

- Dashboard [15ea824](https://github.com/klungdingbrag/siddev/commit/15ea8244983538f9ba0ce393ede8f504cba4d0fe). Pergantian periode membangun ulang tampilan dengan fokus kembali ke pemilih. Respons panel, saldo Piutang susulan, pesan gagal dan pemulihan tombol diperiksa terhadap urutan permintaan. Kunci cache Dashboard naik ke v2 untuk menghindari pembacaan entri lama yang mungkin salah periode. Masa segar tetap lima menit.
- Bonus Tukang [fce9fe8](https://github.com/klungdingbrag/siddev/commit/fce9fe809bdac5d6d798e46ad59f772045284427). Pemuatan awal, Refresh dan pilihan periode memakai pemeriksaan urutan yang sama, termasuk saat cache langsung tersedia. Tolak data dengan ID periode berbeda. Sembunyikan angka serta baris lama selama periode baru belum tersedia. Cocokkan periode formulir realisasi bonus sebelum mengirim.
- `node --test` lulus 28/28. [Tes B2](../tests/period-selection.test.cjs) memakai DOM dan API tiruan, termasuk A → B → A, gagal lalu coba lagi, saldo terlambat, cache salah, periode kosong dan penolakan dialog lama. Pemeriksaan Chrome dengan API gagal mencakup 33 kombinasi halaman dan lebar layar. Tidak ada pengujian transaksi produksi. Permintaan yang sudah dikirim tetap dapat berjalan di server. B3 tentang kesegaran tiap panel tetap terpisah.

## B1 — Pembayaran nota Bonus Tukang

Implementasi [d93337d](https://github.com/klungdingbrag/siddev/commit/d93337db73af2df4da8c4d95086b44a70edb66d2) pada `ui/ux-polish-v3`. Cakupan terbatas pada pencatatan cicilan nota konsumen. Formula bonus, realisasi bonus tukang, Payroll dan POS tetap.

- Formulir menyimpan UUID dan rincian sementara di sessionStorage per nota sampai ada konfirmasi. Dua pengiriman serentak dari tab yang sama dibatasi. Saat respons hilang, periksa saldo terlebih dahulu. Percobaan ulang dengan rincian identik di tab yang sama menggunakan ID sebelumnya, termasuk setelah muat ulang. Jangan hapus penyimpanan sesi sebelum pemeriksaan.
- `saveBonusPaymentChecked` mewajibkan UUID dan memeriksa `payment_id` di BonusPembayaran dalam kunci skrip sebelum memeriksa sisa atau realisasi. Pengulangan yang cocok mengembalikan hasil lama. Konflik rincian ditolak. Pembayaran baru setelah sukses menggunakan UUID baru walau nominal sama.
- Batas perlindungan adalah ID operasi yang sama. Tab atau perangkat terpisah, sesi hilang, perubahan rincian yang dikonfirmasi sebagai transaksi baru dan klien lama dapat menghasilkan ID berbeda. Periksa saldo dan riwayat sebelum memasukkan ulang. Jalur lama `saveBonusPayment` tetap tersedia untuk kompatibilitas. Tidak ada perubahan histori maupun kolom.
- Salin hanya `code-invoice/Code.gs` ke proyek GAS Invoice, perbarui versi pada deployment yang sama dan cek build `invoice-bonus-payment-b1`. Frontend baru tidak mengirim ulang lewat aksi lama bila GAS belum diperbarui. Muat ulang semua tab. Untuk rollback, pulihkan frontend dulu karena GAS B1 tetap menerima klien lama.
- Jalankan `node --test`. Tujuh tes B1 mencakup respons hilang, dua cicilan identik yang sah, klik bersamaan, pelunasan, konflik ID, batas saldo lama, deployment lama dan kegagalan penyimpanan sesi. Lock dan Spreadsheet disimulasikan. Tidak ada uji tulis produksi.
- Review hanya dengan backend dan data uji. Gunakan nota Rp100.000, isi 20000 tanpa pemisah. Simulasikan respons hilang sesudah append, lalu ulang di tab yang sama dengan data identik. Harus tetap satu baris, sisa Rp80.000. Setelah konfirmasi, buat pembayaran baru Rp20.000. Harus dua ID dan sisa Rp60.000. Periksa kembali setelah refresh. Jangan membuat cicilan fiktif pada nota asli.

## Rilis v1.2.0 — Payroll

- Pengguna menyetujui regresi 9C pada `0b929f1`. Rilis mencakup absensi, penyesuaian, finalisasi tervalidasi, pencatatan pembayaran dan slip. Build GAS Payroll yang diuji adalah `payroll-finalize-v9a`.
- Tahap 9D memperbarui label versi dan cache entri aplikasi. Tidak ada perubahan GAS atau migrasi data pada tahap ini.
- Tujuan fast-forward adalah `main` dari [f59e930](https://github.com/klungdingbrag/siddev/commit/f59e930c3ba56750faba86be57aae16c5162b100). Pengembangan tetap di `ui/ux-polish-v3`. Tag rilis yang dituju adalah `v1.2.0`.
- Untuk pemulihan frontend, gunakan commit main sebelumnya pada branch pemulihan dan verifikasi sebelum publikasi. Pemulihan frontend tidak membatalkan mutasi Spreadsheet atau deployment GAS.

### Riwayat sebelum rilis

### Payroll — area cetak TM-U220B

- Pengguna melaporkan huruf buram dan sisi kiri terpotong. [Panduan Epson bagian 1.5.2.2](https://files.support.epson.com/pdf/pos/bulk/tm-u220_trg_en_std_revh.pdf#page=24).
- [x] Area isi 60 / 53,5 / 43,5 mm pada rol 76 / 69,5 / 57,5 mm. Pratinjau, pengukuran tinggi dan cetak memakai lebar yang sama. Font isi Arial tebal 14 px.
- [ ] Uji fisik ketajaman dan kedua tepi pada driver toko.
- Commit 2625d4a4, 724b6c1e, b4b90776, f97b28d1.

### Payroll — keterbacaan slip Epson TM-U220B

Pengguna melaporkan nota SID Retail tajam pada printer yang sama. Slip browser masih buram.

- [x] Pratinjau dan cetak menggunakan Courier New tebal 13 px, judul toko 16 px dan garis hitam. Nominal dapat pindah ke baris berikutnya pada kertas sempit.
- [x] Lebar dan margin dipertahankan. Commit bdd21730, fd346680.
- [ ] Periksa ketajaman fisik dan pemenggalan baris di TM-U220B.

### Payroll — rincian kehadiran pada slip TM-U220B

- [x] Pengguna mengonfirmasi ukuran cetak sebelumnya sudah sesuai.
- [x] Pratinjau dan cetak memakai tiga baris dengan titik dua sejajar untuk Hadir penuh, ½ hari, dan Tidak hadir.
- [x] Uji markup dengan kombinasi 7/0/0, 3/2/2 dan 0/0/7. Ukuran kertas, perhitungan dan WhatsApp tetap.
- [ ] Review visual cetak tiga baris.
- Commit db87cc53, 3d78a193, be6bcc92.

### Payroll — ukuran halaman slip TM-U220B

- [x] Ukuran halaman slip mengikuti lebar kertas dan tinggi konten. Aturan khusus slip menimpa ukuran A4 global selama pencetakan.
- [x] Simulasi JavaScript untuk 76, 69,5 dan 57,5 mm memeriksa markup, ukuran halaman dan pembersihan setelah cetak.
- [ ] Verifikasi PDF dan cetak fisik. Chrome lokal belum menghasilkan PDF uji.
- Commit di `ui/ux-polish-v3` — 0d202f84, 2d7f7413, b833a482.

### Slip Payroll — kesesuaian pratinjau dan cetak

- **Branch:** `ui/ux-polish-v3`.
- **Commit:** `0f22c79d` (renderer bersama), `ab2c2592` (CSS cetak), `fc5be65a` (versi aset).
- **Perbaikan:** Pratinjau dan cetak memakai markup yang sama, termasuk rincian jam dan sisa kasbon. Lebar cetak mengikuti pilihan kertas dengan margin 2 mm per sisi.
- **Batas:** Pengaturan ukuran kertas dan skala driver tetap memengaruhi hasil fisik. API dan perhitungan gaji tidak berubah.
- **Status:** Sintaks JavaScript diperiksa. Menunggu review cetak TM-U220B.

### Login Payroll — spinner mengikuti Simpan absensi

- **Branch:** `ui/ux-polish-v3`.
- **Commit:** `86d1536f` (markup), `453339e4` (animasi), `ed13bd49`, `a4c45552`, `1bdfeb1c` (versi aset).
- **Perubahan:** Tombol Masuk memakai ukuran, garis, dan animasi putar yang sama dengan spinner Simpan absensi. Spinner muncul selama login diproses.
- **Batas:** Autentikasi dan sesi GAS tidak berubah. Preferensi reduced motion tetap dihormati. Menunggu review visual.

### Login Payroll — perapihan dan animasi masuk

- **Branch:** `ui/ux-polish-v3`.
- **Commit:** `f80452d8` (markup), `f6c76991` (status login), `60c0448e` (CSS), `cd8e9ad4` dan `ca93e259` (versi aset).
- **Tampilan:** Label Akses terbatas dihapus. Judul, ikon, jarak, input, dan tombol login dirapikan.
- **Interaksi:** Tombol menampilkan spinner dan Memeriksa login… selama permintaan berlangsung. Tombol dipulihkan jika gagal; animasi menghormati reduced motion.
- **Batas:** Autentikasi GAS, sesi, dan data tidak diubah. Sintaks JS diperiksa; review visual menunggu pengguna.

### Insiden tampilan absensi kosong — pemeriksaan awal

- **Branch:** `ui/ux-polish-v3`.
- **Diagnostik:** `code-payroll/Attendance_Diagnostic.gs`, commit `8d367bbc`, membaca jumlah baris dan perbedaan tanggal zona waktu tanpa menulis data.
- **Temuan:** Perubahan bar Refresh tidak menghapus baris. Konversi Date Sheets ke GMT berpotensi menggeser tanggal; penyebab pada Spreadsheet aktif belum terkonfirmasi.
- **Review pengguna:** Setelah pemeriksaan ulang, tampilan absensi sudah normal. Kemungkinan tampilan belum selesai dirender saat diperiksa pertama kali; penyebab belum terkonfirmasi. Diagnostik disimpan untuk digunakan bila kejadian berulang.

### 2026-12-17 — Status dan Refresh data di atas Payroll

- **Branch:** `ui/ux-polish-v3`.
- **Commit:** `b1604bae` (posisi dan perlindungan input), `e1030e4c` (gaya), `d5568fa7` dan `e5bbdb03` (versi aset).
- **Tampilan:** Status sinkronisasi dan tombol **Refresh data** berada dalam baris ringkas di atas heading Payroll, mengikuti pola referensi WiFi dengan tema SID Retail.
- **Perilaku:** Refresh manual ditahan jika absensi memiliki perubahan yang belum disimpan. Input yang berubah selama refresh dipertahankan. Status sukses, memuat, dan gagal dibedakan.
- **Batas:** API GAS dan perhitungan gaji tidak diubah. Sintaks JS diperiksa. Review visual desktop/mobile dan pengujian nyata menunggu pengguna.

### 2026-12-17 — Koreksi pecahan jam Payroll

- **Branch:** `ui/ux-polish-v3`.
- **Commit GAS:** `61eb5879`.
- **Perbaikan:** Validasi jam mempertahankan kelipatan 0,25 jam saat disimpan. Rekap terlambat dan lembur mempertahankan pecahan jam. Pembulatan rupiah tetap berlaku.
- **Verifikasi lokal:** 0,25 / 0,5 / 0,75 / 1 / 1,5 jam lolos uji fungsi. Pengguna perlu memperbarui deployment GAS Payroll dan memeriksa data lama yang mungkin sudah dibulatkan.
- **Status:** Menunggu review di GAS aktif.

### 2026-12-17 — Penyederhanaan notifikasi Simpan Absensi

- **Branch:** `ui/ux-polish-v3`.
- **Commit:** `be370c3e` (alur simpan dan sinkronisasi latar belakang), `402dda92` dan `aae4d492` (versi aset).
- **Saat menyimpan:** Hanya tombol menampilkan spinner dan label **Menyimpan…**. Pesan pendamping dan notifikasi atas yang berulang dihapus.
- **Saat berhasil:** Satu notifikasi **Data absensi berhasil diperbarui.** tampil selama 4 detik. Data di layar tetap tersedia ketika sinkronisasi berlangsung di latar belakang.
- **Keamanan tampilan:** Perubahan input selama sinkronisasi dipertahankan. Jika penyegaran gagal, status cache memberi informasi tanpa menyatakan penyimpanan gagal.
- **Yang tidak berubah:** API GAS, data Spreadsheet, aturan absensi dan penggajian.
- **Verifikasi:** Sintaks JavaScript diperiksa. Review visual dan penyimpanan nyata menunggu pengguna.

### 2026-12-13 — Alur Refresh Payroll dengan gaya tombol yang sudah ada

- **Branch:** `ui/ux-polish-v3`
- **Commit alur:** `6d63817d` (markup dan perilaku).
- **Perubahan:** Refresh manual menonaktifkan tombol selama request, mengubah label menjadi **Memuat…**, memutar ikon, lalu memulihkan tombol saat request selesai atau gagal.
- **Koreksi visual:** Gradien/gaya tombol khusus sebelumnya menghilangkan sebagian isi `payroll.css`. Stylesheet lengkap dipulihkan dari commit `6d63817d`; tombol kembali memakai kelas `btn btn-light btn-sm` yang sudah digunakan aplikasi. CSS tambahan dibatasi pada ukuran dan animasi ikon.
- **Cache key pemulihan:** `20261213-payroll-refresh-v2` pada Payroll JS, app JS, dan stylesheet.
- **Yang tidak berubah:** Request/API, cache Payroll, dan aturan bisnis.
- **Status review:** Menunggu hard refresh dan pemeriksaan pengguna.
- **Status deployment:** Belum diterapkan ke hosting.

### 2026-12-13 — Peta audit UI/UX Payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit dokumen:** `bd40e918` (peta audit di `docs/EMPLOYEE_ATTENDANCE_PAYROLL_PLAN.md`).
- **Area:** tampilan Payroll: Absensi & Penggajian, Data Karyawan, ringkasan, dan cetak.
- **Perubahan:** Mencatat audit source serta checklist 7 tahap: tombol/interaksi, tanggal/navigasi, checkbox, input/search, tabel/aksi, kartu/warna/tipografi, dan pemeriksaan lintas layar/cetak. Setiap tahap memiliki kriteria selesai dan review desktop/tablet/mobile sebelum berpindah ke tahap berikutnya.
- **Status:** Pemetaan audit selesai; seluruh perbaikan belum dikerjakan. Tidak ada kode aplikasi atau GAS yang diubah.
- **Catatan:** Audit source belum menggantikan pemeriksaan visual pada perangkat pengguna.

### 2026-12-14 — Tahap 7 audit Payroll: aksesibilitas dan lintas layar

- **Branch:** `ui/ux-polish-v3`
- **Area:** navigasi Absensi/Data Karyawan, pemilih hari, fokus keyboard, reduced motion, breakpoint, dan gaya cetak.
- **Temuan/perbaikan:** Kontrol view dan tanggal sebelumnya memakai `role=tablist` tanpa kontrak tab lengkap. Keduanya kini dijelaskan sebagai grup tombol dengan `aria-pressed`; pemilih hari mengumumkan nama tanggal penuh. Focus ring untuk kedua grup disamakan dengan token UI. Source memastikan animasi spinner mengikuti `prefers-reduced-motion`.
- **Pemeriksaan:** Source breakpoint dan CSS cetak A4/slip ditinjau. Tampilan desktop Payroll (absensi dan pratinjau slip) diperiksa; tidak tampak tabrakan besar pada area yang terlihat. Tablet, mobile, dan hasil cetak fisik/PDF masih menunggu review pengguna.
- **Yang tidak berubah:** Endpoint/API, cache, data, perhitungan, finalisasi, pembayaran, dan GAS.
- **Cache key:** `20261214-payroll-accessibility-review-v1`.
- **Commit:** `6cfc39fb` (markup/ARIA), `394e34a9` (fokus), `abfca2ff` dan `0a673699` (cache key), `078a96ea` (checklist).
- **Status source:** Selesai. **Status review visual tahap akhir:** Menunggu pengguna memeriksa tablet, mobile, dan cetak. Tahap 7 belum dicentang selesai.

### 2026-12-14 — Tahap 6 audit Payroll: kartu, warna, dan tipografi

- **Branch:** `ui/ux-polish-v3`
- **Area:** kartu metrik, teks pendukung, status, pilihan aktif, dan label ringkasan.
- **Perubahan:** Teks pendukung/status layar dinaikkan dari 10 ke 11 px. Angka kartu memakai ukuran responsif 14–18 px, angka tabular, dan dapat membungkus bila kolom sempit. Warna netral/perhitungan dan warna pilihan aktif memakai token UI bersama; warna status berhasil/perlu ditinjau/error tetap dibedakan.
- **Yang tidak berubah:** Perhitungan nominal, isi status, data, API, cetak/PDF, dan aturan bisnis.
- **Cache key:** `20261214-payroll-visual-hierarchy-v1`.
- **Commit:** `911a6078` (CSS), `a3807f83` dan `3935787d` (cache key), `498c23d9` (checklist).
- **Status:** Source dan review pengguna selesai; kartu/warna/tipografi disetujui pada 14 Desember 2026.

### 2026-12-14 — Tahap 5 audit Payroll: tabel dan aksi baris

- **Branch:** `ui/ux-polish-v3`
- **Area:** tabel Karyawan, Absensi, Rekap, dan container scroll horizontal.
- **Perubahan:** Tombol aksi baris diberi tinggi kompak 32 px agar label Edit/Nonaktifkan tidak mendominasi tabel. Scroll tabel mempertahankan momentum sentuh dan membatasi efek scroll horizontal ke area tabel. Baris tabel mendapat hover tipis untuk membantu mengikuti baris.
- **Yang tidak berubah:** Struktur kolom, isi/status data, urutan aksi, handler, API, dan aturan payroll.
- **Cache key:** `20261214-payroll-table-density-v1`.
- **Commit:** `8e69712d` (CSS), `9c15f5da` dan `31ca0bb8` (cache key), `6c73603a` (checklist).
- **Status:** Source dan review pengguna selesai; tabel/aksi disetujui pengguna pada 14 Desember 2026.

### 2026-12-14 — Tahap 4 audit Payroll: input dan pencarian

- **Branch:** `ui/ux-polish-v3`
- **Area:** search box, formulir karyawan/login, input jam/bonus/kasbon, field tabel, dan dropdown.
- **Perubahan:** Search box diselaraskan ke tinggi 39 px dan font 13 px bersama kontrol formulir. Placeholder dibuat lebih lembut. Focus-visible memakai satu ring keyboard agar tidak menumpuk dengan bayangan fokus lama; kontrol disabled memakai latar dan kursor yang konsisten. Input tabel tetap kompak pada 34 px.
- **Yang tidak berubah:** Nilai/form data, validasi, API, cache, dan aturan bisnis.
- **Cache key:** `20261214-payroll-form-controls-v1`.
- **Commit:** `91ddeda0` (CSS), `97a8967c` dan `af03356e` (cache key), `edcb099a` (checklist).
- **Status:** Source dan review pengguna selesai; input/pencarian disetujui pengguna pada 14 Desember 2026.

### 2026-12-13 — Tahap 3 audit Payroll: checkbox absensi

- **Branch:** `ui/ux-polish-v3`
- **Area:** pilihan Hadir penuh dan Hadir ½ hari.
- **Perubahan:** Ukuran visual checkbox dinaikkan secara terbatas dari 12×12 menjadi 14×14 px; area label diperluas menjadi minimum 28 px tinggi dengan jarak lebih rapat. Warna terpilih tetap memakai token aksen; fokus keyboard terlihat dan hover label diberi latar sangat ringan. Pilihan dan aturan saling eksklusif tidak berubah.
- **Yang tidak berubah:** Logika absensi, penyimpanan, API, dan GAS.
- **Cache key:** `20261213-payroll-attendance-checkbox-v1`.
- **Commit:** `707522ba` (CSS), `3c355f7c` dan `2591b183` (cache key), `400b8657` (status checklist).
- **Status:** Source dan review pengguna selesai; checkbox disetujui pengguna pada 14 Desember 2026.

### 2026-12-13 — Tahap 2 audit Payroll: tanggal dan navigasi minggu

- **Branch:** `ui/ux-polish-v3`
- **Area:** pemilih Tanggal Absensi, tombol Minggu lalu/ini/depan, dan pilihan hari.
- **Temuan/perbaikan:** Aturan mobile `.payroll-toolbar button { width:100% }` juga mengenai tombol hari yang bersarang dan berisiko membuat masing-masing pilihan hari melebar. Selector dibatasi ke kontrol toolbar langsung. Focus ring pemilih tanggal, navigasi minggu, dan pilihan hari diperjelas; tanggal terpilih mendapat garis aksen yang lebih jelas.
- **Yang tidak berubah:** Nilai tanggal, navigasi periode, request API, cache, dan perhitungan payroll.
- **Cache key:** `20261213-payroll-date-controls-v1`.
- **Commit:** `cf0e7523` (CSS), `cea71f7a` dan `27a0f6e1` (cache key), `612aa2f2` (status checklist).
- **Status:** Source dan review pengguna selesai; tanggal/navigasi disetujui pengguna pada 13 Desember 2026.

### 2026-12-13 — Tahap 1 audit Payroll: tombol dan interaksi

- **Branch:** `ui/ux-polish-v3`
- **Area:** Tombol Refresh dan Keluar pada halaman Payroll.
- **Perubahan:** Tinggi Refresh dan Keluar diselaraskan menjadi 42 px dengan gaya tombol putih aplikasi yang sama. Refresh tetap mengunci tombol, menampilkan **Memuat…**, dan memutar ikon selama request. Keluar sekarang menampilkan **Keluar…** dengan spinner selama logout; bila logout gagal, tombol pulih dan pesan kesalahan ditampilkan. Timer kedaluwarsa sesi tetap aktif bila logout gagal. Fokus keyboard dan hover/active tetap mengikuti komponen tombol bersama.
- **Yang tidak berubah:** Endpoint, isi request, cache, aturan bisnis, dan GAS.
- **Cache key:** `20261213-payroll-controls-v1` untuk app JS dan CSS Payroll.
- **Status:** Source dan review pengguna selesai; tombol/interaksi disetujui pengguna pada 13 Desember 2026 di desktop, tablet, dan mobile.
- **Commit:** `30901f28`, `e620d9b9` (JS), `9539f2f2` (CSS), `dad896e7` dan `c73d7e80` (cache key), `c9c7ba14` (checklist tahap).

### 2026-12-14 — Feedback proses simpan Absensi Payroll

- **Branch:** `ui/ux-polish-v3`
- **Area:** tombol **Simpan absensi** dan notifikasi dalam halaman Payroll.
- **Perubahan:** Selama request tulis, tombol terkunci dan menampilkan spinner/label **Menyimpan…**; status di dekat tombol menyatakan bahwa Spreadsheet sedang menyimpan. Setelah GAS mengonfirmasi sukses, notifikasi menyatakan **Data telah diupdate di Spreadsheet.** Kegagalan menampilkan pesan error dan memulihkan tombol agar admin dapat mencoba lagi. Setelah sukses, alur lama membersihkan cache dan memuat ulang data tetap berjalan.
- **Yang tidak berubah:** Kontrak/API GAS, payload, aturan absensi, dan penyimpanan Spreadsheet.
- **Cache key:** `20261214-payroll-attendance-save-feedback-v1`.
- **Commit:** `0add2ea2` (JS), `1dd0cfdd` (CSS), `8d74bbce` dan `da57842f` (cache key), `251cb99f` (dokumentasi alur).
- **Status review:** Source selesai; menunggu pengguna meninjau proses Simpan Absensi pada halaman Payroll.
- **Status deployment:** Belum diterapkan melalui Codex.

### 2026-12-14 — Animasi notifikasi simpan Absensi Payroll

- **Branch:** `ui/ux-polish-v3`
- **Area:** notifikasi sukses/error setelah tombol Simpan Absensi.
- **Perubahan:** Status menyimpan tetap memakai spinner. Setelah GAS mengonfirmasi sukses, tanda centang muncul dengan transisi singkat, pesan sukses menutup otomatis setelah 4 detik, dan error tetap terlihat sampai aksi berikutnya. Animasi mengikuti `prefers-reduced-motion`.
- **Yang tidak berubah:** API/GAS, data, cache, dan aturan absensi.
- **Cache key:** `20261214-payroll-attendance-save-animation-v1`.
- **Commit:** `b71f9d7c` (JS), `a725db33` (CSS), `0b4093e7` dan `182644c3` (cache key), `a01a247a` (rencana), dokumentasi ini.
- **Status review:** Source selesai; menunggu pengguna meninjau animasi proses simpan.
- **Status deployment:** Belum diterapkan melalui Codex.

## Pembagian branch

- `main` adalah branch stabil yang menjadi acuan rilis aplikasi.
- `ui/ux-polish-v3` adalah branch aktif untuk pengembangan berikutnya.
- Pekerjaan baru dilakukan di `ui/ux-polish-v3`, bukan langsung di `main`.
- Setelah perubahan ditinjau dan dinyatakan stabil, integrasikan `ui/ux-polish-v3` ke `main` dengan fast-forward jika memungkinkan. Jika branch sudah menyimpang, gunakan Pull Request dan tinjau diff sebelum merge.
- Jangan force-push atau memindahkan pointer branch stabil tanpa permintaan eksplisit.

## Aturan pencatatan

Setiap perubahan fitur, perbaikan bug, refactor, atau penyesuaian UI yang masuk ke branch harus:

1. Memiliki commit Git yang jelas dan terpisah sesuai ruang lingkup.
2. Dicatat di dokumen Markdown ini pada bagian **Riwayat perubahan**.
3. Menjelaskan ringkas apa yang berubah, area yang terdampak, dan status review/deployment.
4. Memperbarui cache key aset bila perubahan frontend memerlukannya.

Eksperimen yang ditolak atau dibatalkan juga dicatat bila membantu menjelaskan keputusan, tetapi tidak dianggap sebagai perubahan yang masih aktif.

## Riwayat perubahan

### 2026-12-13 — Ekspor PDF ringkasan Payroll mingguan

- **Branch:** `ui/ux-polish-v3`
- **Commit source:** `0be4e9fd` (tombol dan renderer), `6a36b9f2` (layout cetak A4 landscape).
- **Commit cache:** `dd6e5ffd` dan `81b31c9d`.
- **Perubahan:** Menambahkan tombol **Cetak / Simpan PDF** untuk ringkasan gaji periode Minggu–Sabtu. Laporan mencakup kehadiran, upah pokok, lembur, bonus, total potongan, gaji bersih, serta status pembayaran. Periode belum final diberi tanda **DRAFT**; periode final dan pembayaran tetap ditampilkan terpisah.
- **Slip karyawan:** Aksi cetak slip tetap memakai dialog cetak, dengan label yang menjelaskan pengguna dapat mencetak atau menyimpan ke PDF.
- **Privasi dan data:** PDF dirender lokal dari data halaman Payroll yang sudah memerlukan sesi; tidak membuat link publik, file Drive, atau perubahan di GAS/Spreadsheet.
- **Status review:** Source selesai; hasil PDF perlu ditinjau pengguna, termasuk keterbacaan landscape dan halaman multi-karyawan.
- **Deployment:** Hosting belum di-deploy oleh Codex.


### 2026-12-13 — Ekspor PDF ringkasan Payroll mingguan

- **Branch:** `ui/ux-polish-v3`
- **Commit source:** `0be4e9fd` (tombol dan renderer), `6a36b9f2` (layout cetak A4 landscape).
- **Commit cache:** `dd6e5ffd` dan `81b31c9d`.
- **Perubahan:** Menambahkan tombol **Cetak / Simpan PDF** untuk ringkasan gaji periode Minggu–Sabtu. Laporan mencakup kehadiran, upah pokok, lembur, bonus, total potongan, gaji bersih, serta status pembayaran. Periode belum final diberi tanda **DRAFT**; periode final dan pembayaran tetap ditampilkan terpisah.
- **Slip karyawan:** Aksi cetak slip tetap memakai dialog cetak, dengan label yang menjelaskan pengguna dapat mencetak atau menyimpan ke PDF.
- **Privasi dan data:** PDF dirender lokal dari data halaman Payroll yang sudah memerlukan sesi; tidak membuat link publik, file Drive, atau perubahan di GAS/Spreadsheet.
- **Status review:** Source selesai; hasil PDF perlu ditinjau pengguna, termasuk keterbacaan landscape dan halaman multi-karyawan.
- **Deployment:** Hosting belum di-deploy oleh Codex.


### 2026-12-13 — Koreksi cascade checkbox absensi Payroll

- **Branch:** `ui/ux-polish-v3`
- **Temuan audit:** Aturan generik `.payroll-table input` muncul sesudah aturan checkbox dan menimpa tinggi/min-width checkbox. Deklarasi 13 px sebelumnya karena itu tidak terlihat; warna aksen juga identik dengan warna sebelumnya.
- **Perbaikan:** Checkbox absensi sekarang memakai selector yang lebih spesifik dan ditempatkan setelah aturan generik: 12 × 12 px, outline abu-abu, isian aksen biru saat tercentang, dan tanda centang putih. Label tetap menjadi area klik yang lebih besar; fokus keyboard tetap terlihat.
- **Cakupan:** Hanya dua pilihan absensi Penuh/½ hari. Tidak mengubah nilai/status, penyimpanan, atau data Payroll.
- **Cache asset:** Stylesheet memakai key `payroll-checkbox-cascade-v2`.
- **Status review:** Source diperbaiki; menunggu tinjauan pengguna pada layar Payroll setelah hard refresh.


### 2026-12-13 — Sesuaikan checkbox absensi Payroll

- **Branch:** `ui/ux-polish-v3`
- **Perubahan:** Checkbox Hadir penuh/½ hari diperkecil dari 15 px menjadi 13 px dan memakai token warna aksen aplikasi. Focus ring keyboard tetap terlihat.
- **Ruang lingkup:** Hanya kontrol absensi Payroll; status dan penyimpanan absensi tidak berubah.
- **Status review:** Menunggu tinjauan visual pengguna.
- **Cache:** Stylesheet Payroll diperbarui melalui asset key baru.


### 2026-12-13 — Batasi margin cetak 2 mm untuk slip Payroll

- **Branch:** `ui/ux-polish-v3`
- **Temuan:** `invoice.css` menetapkan margin halaman A4 12 mm. `payroll.css` dimuat setelahnya dan sebelumnya menerapkan `@page { margin: 2mm }` secara global, sehingga dapat mengubah margin cetak Invoice.
- **Perbaikan:** Aturan menjadi `@page payroll-slip { margin: 2mm }` dan hanya elemen slip Payroll yang memakai nama halaman tersebut. Margin Invoice tidak diubah.
- **Status review:** Pengguna mengonfirmasi margin Invoice sudah sesuai A4 setelah hard refresh. Margin 2 mm tetap khusus untuk slip Payroll, sehingga aturan cetak antarhalaman tidak bertumpuk.
- **Deployment:** Tidak ada deployment hosting atau GAS yang dilakukan.


### 2026-12-13 — Cache absensi satu minggu dan navigasi periode Payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit source:** `9ac334ba` (action GAS mingguan read-only), `bfb27887` (client API), `cb3db28d` (cache dan navigasi), `bbffd304` (tata letak tombol).
- **Commit aset/dokumentasi:** `36bc3316`, `79fe1258`, `4a707490`.
- **Perubahan:** Absensi tujuh hari dan ringkasan mingguan dimuat sebagai snapshot per minggu. Berpindah tanggal di minggu yang sama memakai cache tanpa layar loading atau request ulang. Navigasi minggu menyediakan **Minggu lalu**, **Minggu ini**, dan **Minggu depan**; pemilih tanggal tetap tersedia.
- **Backend:** Action `getAttendanceWeek` membaca daftar karyawan, absensi tujuh hari, dan status periode dalam satu request read-only. Tidak ada sheet, header, autentikasi, perhitungan, atau jalur tulis yang diubah. Jika deployment GAS lama belum memiliki action ini, frontend fallback ke tujuh request `getAttendance`; deploy source terbaru dari `code-payroll/Code.gs` untuk memakai satu request.
- **Status review:** Source selesai; perlu hard refresh dan review perpindahan tanggal serta tombol navigasi pada desktop/mobile.
- **Status deployment:** GAS source sudah dicatat di GitHub; pengguna perlu memperbarui deployment GAS Payroll agar endpoint mingguan satu-request aktif. Hosting belum dideploy oleh Codex.


### 2026-12-13 — Proteksi event Payroll dan diagnostik selector

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `57c8bc17` (handler defensif); cache asset dinaikkan ke `payroll-guard-v4`.
- **Temuan:** Browser masih melaporkan akses `addEventListener` pada elemen `null`. Pemeriksaan source menemukan satu handler bisa menghentikan seluruh render ketika kontrol yang diharapkan belum ada atau asset UI tidak serasi.
- **Perbaikan:** Semua pemasangan event pada elemen tunggal di halaman Payroll melewati pemeriksaan null. Bila kontrol hilang, halaman tidak lagi berhenti total dan konsol mencatat diagnostik `[Payroll]`; handler tetap dipasang normal ketika elemen tersedia. Tombol simpan absensi yang sebelumnya hilang sudah dikembalikan.
- **Status:** Belum diverifikasi ulang pada sesi login pengguna; mohon hard refresh dan lihat apakah halaman terbuka. Jika kontrol masih hilang, pesan konsol `[Payroll]` akan membantu mengidentifikasi selector yang belum cocok.
- **Batas:** Tidak mengubah autentikasi, API/GAS, payload, maupun aturan penggajian.


### 2026-12-13 — Pemulihan tombol simpan absensi Payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `8ae1b210` (tombol simpan absensi); cache asset dinaikkan ke `payroll-preview-v3`.
- **Temuan:** Handler halaman memasang event pada `#save-attendance`, tetapi tombolnya tidak ikut dirender setelah layout diselaraskan dengan mockup. Browser melempar `Cannot read properties of null (reading 'addEventListener')` sehingga render halaman berhenti.
- **Perbaikan:** Tombol **Simpan absensi** dikembalikan di footer tabel, dan dinonaktifkan saat periode tidak dapat diedit. Handler penyimpanan yang sudah ada tetap dipakai.
- **Yang tidak berubah:** Payload, API/GAS, validasi, dan aturan pencatatan absensi.
- **Status:** Source diperbaiki dan cache key diperbarui. Perlu hard refresh untuk memuat build baru.
- **Deployment:** Tidak ada deployment GAS atau hosting manual.


### 2026-12-13 — Halaman Payroll diselaraskan dengan pratinjau

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `affd40de` (layout dan data halaman), `ab7f2c10` (koreksi pratinjau upah).
- **Commit cache asset:** `ce808dae` (import halaman), `70e93a05` (stylesheet dan entry point).
- **Area:** `assets/js/pages/payroll.js`, `assets/js/app.js`, dan `index.html`.
- **Perubahan:** Halaman Absensi & Penggajian menyatukan absensi harian, ringkasan mingguan, ringkasan total, input bonus/kasbon, dan pratinjau slip TM-U220B sesuai mockup. Status pembayaran ditampilkan terpisah dari status absensi. Data Karyawan mendapat kartu ringkasan dan pencarian.
- **Perbaikan perilaku:** Pengambilan data halaman absensi dikurangi dari tiga request menjadi dua; daftar karyawan untuk penyesuaian diambil dari ringkasan periode. Status final `FINALIZED` tidak lagi keliru ditandai sebagai `REVIEW_REQUIRED`. Estimasi upah harian mencegah nilai negatif.
- **Yang tidak berubah:** Kontrak/API GAS, struktur Spreadsheet, autentikasi, rumus finalisasi dan pembayaran.
- **Status review:** Source mengikuti susunan pratinjau; pengguna perlu meninjau kembali halaman Payroll di desktop dan perangkat kecil, termasuk checkbox, ringkasan pembayaran, dan pratinjau slip.
- **Status deployment:** Tidak ada deployment hosting atau GAS. Asset key diperbarui agar browser meminta file terbaru.


### 2026-12-13 — Selaraskan absensi dengan mockup Payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `698877f4` (kontrol absensi), `b927b7e4` (CSS), `8d8c2a58` dan `6522819f` (cache key).
- **Area:** halaman Absensi & Penggajian.
- **Perubahan:** Dropdown status diganti dua checkbox terpisah, Hadir penuh dan Hadir ½ hari, yang saling eksklusif. Baris tanpa centang tetap menunjukkan perbedaan antara belum dicatat dan tidak hadir; penyimpanan baris yang belum dicatat tanpa centang meminta konfirmasi dan mencatatnya sebagai tidak hadir. Ditambahkan keterangan status, pratinjau upah harian, pencarian, dan tombol Tandai semua hadir sesuai mockup.
- **Yang tidak berubah:** API GAS, rumus penggajian, skema Spreadsheet, dan aturan finalisasi.
- **Status review:** Source diperbarui untuk mengikuti rancangan; review visual pengguna masih menunggu.
- **Status deployment:** Frontend belum ditinjau pada situs setelah build terbaru. Tidak ada perubahan/deployment GAS.


### 2026-12-12 — Halaman Absensi & Penggajian terhubung ke GAS

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `7180edf7` (API client), `5746646c` (halaman), `de1775d9` (CSS), `8278776c` (route), `93d7b010` (stylesheet), `385cc5c7` dan `378a20eb` (aksi slip/cache), `bc2f7f9e` (README), `ed9738f3` (status rancangan), `50c6c1d2` (versi pengembangan), `707b69cf` dan `15dee37a` (cache key versi), `a83e786c`, `b8f8bb60`, `12c1d48f`, `67cb5b2d`, `ecd2ed0b`, `143d25ad`, `fd8d82a0`, `f678e002` (lock layar saat sesi berakhir/ditolak server dan cache key), `455b9a9d`, `5c860ddc`, `912ec778`, `a4ff588a`, `035a679d` (cache memori, refresh, dan cache key).
- **Area:** `assets/js/api/payroll-client.js`, `assets/js/pages/payroll.js`, `assets/css/payroll.css`, `app.js`, `index.html`, dokumentasi Payroll.
- **Versi pengembangan:** `v1.2.0-dev`; baseline stabil sebelumnya `v1.1.0`.
- **Perubahan:** Menambahkan halaman login Payroll dengan token sesi di sessionStorage dengan layar dikunci saat masa sesi habis, cache memori 2 menit untuk karyawan/absensi/ringkasan dengan refresh manual dan invalidasi setelah perubahan, daftar/edit/nonaktifkan karyawan, absensi penuh/½ hari/tidak hadir, jam terlambat/lembur, ringkasan mingguan, bonus/kasbon, finalisasi, pencatatan pembayaran, WhatsApp, dan cetak slip. Frontend memakai URL GAS Payroll terpisah yang diberikan pengguna; setiap action data tetap memerlukan sesi.
- **Verifikasi endpoint:** Pengguna mengonfirmasi health check, login, dan `listEmployees` berhasil; daftar berisi 0 karyawan. Tidak ada data karyawan contoh yang dibuat.
- **Status review:** Source terhubung; review visual halaman dan uji simpan absensi, karyawan, finalisasi, pembayaran, WhatsApp, serta cetak TM-U220B masih menunggu pengguna. Source GAS yang diubah perlu disalin/deploy ulang hanya bila perubahan backend dilakukan.
- **Batas operasional:** Finalisasi gaji masih dikunci sampai `PAYROLL_MAX_DEDUCTION_PERCENT` ditetapkan. Halaman hosting belum di-deploy oleh Codex.


### 2026-12-12 — Source awal GAS payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit source:** `c7e6c011` (Setup.gs), `42127ef5` (Code.gs), `b2d266f4` (README).
- **Area:** folder baru `code-payroll/`.
- **Perubahan:** Menambahkan setup tab Payroll yang aman/idempoten, API JSON POST dengan autentikasi username/sesi 10 menit, pengelolaan karyawan, absensi penuh/½ hari/tidak hadir, penyesuaian bonus/kasbon, ringkasan/finalisasi, dan pencatatan pembayaran penuh. Setup memerlukan PAYROLL_SPREADSHEET_ID, password owner melalui Script Properties, serta batas potongan yang dikonfigurasi sebelum finalisasi.
- **Status source:** Dibuat untuk review; belum dikonfigurasi, dipasang ke proyek GAS pengguna, atau diuji di GAS.
- **Status deployment:** Tidak ada deployment GAS atau perubahan Spreadsheet. Frontend belum tersambung.
- **Catatan keamanan:** Username standar admin; kata sandi admin tidak ditanam atau dijadikan default. Sesi yang hilang dari CacheService dianggap tidak sah.


### 2026-12-12 — Parameter awal login payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `e67571ae54`; **commit mockup:** `1d63128fac`.
- **Area:** rancangan autentikasi payroll dan layar login mockup.
- **Keputusan:** Username standar `admin`; masa sesi maksimal 10 menit sejak login tanpa perpanjangan aktivitas. Kata sandi umum `admin` tidak dipakai sebagai kredensial aktif; owner menetapkan kata sandi kuat dan unik di Script Properties sebelum deployment.
- **Status:** Rancangan saja. Kredensial, endpoint autentikasi, dan deployment belum dibuat.


### 2026-12-12 — Rancangan login sederhana melalui GAS payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `83c5cedd09`; **commit mockup:** `b9b5be980f`.
- **Area:** rancangan Absensi/Penggajian dan mockup HTML.
- **Perubahan:** Preferensi login dialihkan ke akun owner/admin unik yang diverifikasi oleh GAS payroll. Rencana mencakup verifier kredensial di Script Properties, token sesi berumur terbatas, pemeriksaan token pada setiap action, logout, serta pembatasan percobaan gagal. Semua action payroll akan memakai POST agar token sesi tidak masuk query URL. Mockup menampilkan field pengguna/kata sandi hanya sebagai simulasi.
- **Status review:** Konsep login GAS disetujui untuk rancangan; daftar akun, masa sesi, ambang lockout, dan prosedur reset perlu disepakati sebelum coding.
- **Status deployment:** Dokumen dan mockup saja; belum ada login nyata atau perubahan aplikasi/GAS/Spreadsheet.


### 2026-12-12 — Pratinjau gerbang login khusus payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `1672df40f3`; **commit mockup:** `dc01788d22`.
- **Area:** rancangan Absensi/Penggajian dan mockup HTML.
- **Perubahan:** Menambahkan rancangan layar login khusus owner/admin sebelum halaman payroll, dengan tombol keluar. Mockup login ditandai simulasi dan tidak memverifikasi identitas. Setiap request tetap direncanakan memakai autentikasi server-side; pilihan penyedia login Google Sign-In atau Cloudflare Access belum dikunci.
- **Status review:** Rancangan login disetujui untuk dipertimbangkan; mekanisme autentikasi sebenarnya masih perlu dipilih dan diuji.
- **Status deployment:** Dokumen dan mockup saja; tidak ada perubahan autentikasi aplikasi, GAS, Spreadsheet, atau deployment.


### 2026-12-12 — Audit autentikasi untuk API payroll

- **Branch:** `ui/ux-polish-v3`
- **Commit dokumen:** `a8aaec0a6e`.
- **Area:** `assets/js/app.js`, koneksi Invoice, dan rancangan Absensi/Penggajian.
- **Temuan:** Source yang ditinjau tidak menunjukkan login/session aplikasi; dokumentasi Invoice mengonfirmasi fetch langsung tidak menyediakan autentikasi dan URL API bukan rahasia. Endpoint GAS payroll anonim karena itu belum aman untuk data gaji.
- **Tindak lanjut:** Tentukan/validasi autentikasi owner/admin atau gateway server-side sebelum membuat atau membuka endpoint payroll. Tidak ada kode aplikasi/GAS/Spreadsheet yang diubah.
- **Status:** Audit awal selesai; metode autentikasi dan akun yang diizinkan masih perlu diputuskan.


### 2026-12-12 — Rancangan koneksi fetch GAS penggajian

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `fe4a2c5aa4`.
- **Area:** `docs/EMPLOYEE_ATTENDANCE_PAYROLL_PLAN.md`.
- **Perubahan:** Menetapkan arah proyek GAS dan deployment payroll terpisah, kontrak fetch GET/POST tersendiri dengan URL payroll terpisah, serta validasi akses server-side. Mencatat bahwa pola fetch Invoice sendiri tidak menyediakan autentikasi dan bahwa akses/identitas deployment Apps Script harus diuji sebelum endpoint sensitif dibuka. Spreadsheet Invoice hanya dapat digunakan bersama jika akses seluruh workbook dibatasi.
- **Status review:** Rancangan koneksi disetujui untuk ditinjau; metode autentikasi owner/admin dan keputusan Spreadsheet masih perlu dikonfirmasi sebelum implementasi.
- **Status deployment:** Dokumentasi saja; tidak ada kode, Spreadsheet, GAS, atau deployment yang diubah.


### 2026-12-12 — Tambahan rancangan cetak slip payroll TM-U220B

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `8c95a174a5`; **commit mockup:** `2a198f3471`.
- **Area:** `docs/EMPLOYEE_ATTENDANCE_PAYROLL_PLAN.md` dan `docs/mockups/employee-attendance-payroll-preview.html`.
- **Perubahan:** Pengguna mengonfirmasi printer Epson TM-U220B. Rancangan menambahkan slip ringkas dot matrix terpisah dari PDF A4, pilihan lebar gulungan 76/69,5/57,5 mm, serta jalur awal melalui dialog cetak dan driver OS. Lebar gulungan aktual masih perlu dicocokkan sebelum uji cetak.
- **Status review:** Target printer sudah dikonfirmasi; mockup cetak dan lebar gulungan menunggu tinjauan.
- **Status deployment:** Dokumen dan mockup saja; tidak ada perubahan aplikasi, Spreadsheet, atau GAS.


### 2026-12-12 — Rancangan Absensi dan Penggajian Karyawan

- **Branch:** `ui/ux-polish-v3`
- **Commit rancangan:** `1317b48e36`; **commit pratinjau:** `857af67778`.
- **Area:** `docs/EMPLOYEE_ATTENDANCE_PAYROLL_PLAN.md` dan `docs/mockups/employee-attendance-payroll-preview.html`.
- **Perubahan:** Mencatat rencana halaman absensi/penggajian mingguan, data karyawan, input bonus dan kasbon, pencatatan status pembayaran manual, slip PDF/WhatsApp, batas akses payroll GAS, serta tahapan sebelum implementasi. Mockup memperlihatkan pilihan hadir penuh dan hadir ½ hari yang saling eksklusif; asumsi upah ½ hari sebesar 50% ditandai untuk konfirmasi.
- **Status review:** Rancangan awal disetujui untuk dicatat; menunggu review khusus opsi setengah hari dan keamanan/akses sebelum implementasi.
- **Status deployment:** Tidak ada perubahan aplikasi, Spreadsheet, atau GAS. Dokumen dan mockup saja.


### 2026-12-11 — Checklist regresi v1.1.0

- **Branch:** main dan ui/ux-polish-v3.
- **Area:** docs/REGRESSION_CHECKLIST.md, docs/RELEASE_AND_ROLLBACK.md, dan catatan branch.
- **Perubahan:** Checklist browser lintas halaman diperbarui dengan baseline v1.1.0, Piutang keyset 12/57 nota, PDF Piutang, Invoice, pajak, Tabungan, Bonus Tukang, Price List Nippon, responsive, dan pemeriksaan GAS. Suite npm test yang sudah ada tetap dicatat; suite itu hanya mencakup normalisasi data Dashboard dan tidak membuktikan integrasi browser/GAS/PDF.
- **Status checklist:** Source dokumentasi sudah diperbarui. npm test tidak dijalankan dalam perubahan dokumentasi ini.
- **Tag rilis:** Pengguna membuat dan mengirim tag v1.1.0 dari clone terautentikasi. Remote ref terverifikasi menunjuk commit rilis b0ee6779f54ef46d105b3956ba6445b1130b7f73.

### 2026-12-11 — Rilis v1.1.0: perbaikan timeout detail Piutang

### 2026-12-11 — Rilis v1.1.0: perbaikan timeout detail Piutang

- **Branch:** ui/ux-polish-v3
- **Versi aplikasi:** v1.1.0 (label v1.1.0-dev ditutup setelah review pengguna).
- **Commit versi:** 6155891095e05ffe6a79ab8d55ea935c1a811ddc.
- **Commit implementasi:** cc535f3be6a49156c0394f603f247c8f942c84ca
- **Commit dokumentasi diagnosis:** a95514fc499ede7efd8abf3a74e87b12adfa20ad.
- **Fast-forward main:** dari d8f0d87751ead16e2b68bd0b59391d6f93690575 ke b0ee6779f54ef46d105b3956ba6445b1130b7f73; metadata rilis dicatat pada commit main 6e9e50ed1bc8805e7043c252062689faa6407709.
- **Area:** code/Code.gs, docs/DIAGNOSTIC_CUSTOMER_PIUTANG_DETAIL_2610041.md, dan catatan branch.
- **Perubahan:** getDetailPiutangPelanggan mengganti satu query lebar dengan keyset paging ORDER BY kode LIMIT 10. Semua halaman digabung sebelum respons, dengan batas lama DETAIL_LIMIT=500. Transformasi, pengurutan, lookup kontak, dispatcher, dan bentuk respons frontend dipertahankan.
- **Audit ZIP GAS aktif:** Ketujuh isi file GS yang diunggah cocok dengan source branch setelah menormalkan newline akhir; konten V4 keyset pada ZIP memakai nama file berbeda dari nama source di repo. Perubahan produksi hanya menyentuh Code.gs.
- **Status review:** Pengguna mengonfirmasi detail 2610041 (12 nota) dan pelanggan dengan 57 nota berhasil dimuat normal. Laporan_Detail_Piutang, Ringkasan_Piutang, dan Invoice juga berhasil dibuat setelah perubahan. Source disetujui untuk menjadi baseline stabil v1.1.0.
- **Status deployment:** Pengguna menetapkan main sebagai root hosting dan telah mencoba semua fungsi; semuanya berjalan normal. GAS aktif Version 98; detail dan tiga jenis PDF terverifikasi berhasil.
- **Catatan batas:** Endpoint masih mengembalikan seluruh detail dalam satu respons; waktu total pelanggan dengan banyak halaman belum diukur.

### 2026-12-10 — Diagnosa read-only timeout detail Piutang pelanggan 2610041

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `192f62b3` (diagnosa tahap), `510f3839` (query shape), `4b32158e` (isolasi kolom/filter), `07ccff9b` (batas hasil bertahap), `99738bc6` (catat SID offline), `3c375cf7` (hasil limit awal), `288c26d0` (hasil limit berulang), `2227a366` (keyset pages), `e7fefea4` (hasil keyset pending), `959640b4` (satu nota posted), `aa26a7e9`, `cf09a33c`, `8b80a55b`, `e678a6c2`, `4c7363e7` (panduan).
- **Area:** File diagnosa GAS terpisah di `code/` dan panduan investigasi.
- **Perubahan/temuan:** Query detail produksi lama menerima HTTP 504 sekitar 61 detik; lookup kontak berhasil 1.317 ms. Probe LIMIT 1 sukses. LIMIT 10 sukses, sedangkan LIMIT 25 menerima HTTP 504. Saat dua nota terakhir pending, V4 menemukan 10 nota. Saat seluruh 12 nota posted, V4 berhasil mengambil 10 baris (1.546 ms) dan 2 baris di halaman berikutnya (2.041 ms). Ini mendukung paging kecil sebagai jalur baca yang berhasil untuk kasus tersebut; tidak membuktikan adanya baris/produk rusak.
- **Batas dampak:** Fungsi manual tidak didaftarkan ke `doGet`/`doPost` dan tidak mengubah fungsi produksi maupun tabel SID Retail. Request baca menggunakan generator TRX normal yang memperbarui counter di Script Properties.
- **Cara menjalankan:** [Panduan diagnosa](DIAGNOSTIC_CUSTOMER_PIUTANG_DETAIL_2610041.md). Salin file V3 ke proyek GAS yang sama dan jalankan dari editor; tidak perlu deploy ulang Web App.
- **Status review:** Diagnosis V4 selesai. Implementasi produksi keyset dicatat pada entri 11 Desember; menunggu review pengguna dan validasi setelah disalin ke GAS.
- **Status deployment:** Source belum diterapkan atau di-deploy ke GAS.


### 2026-12-10 — Ekstraksi alur PDF Piutang

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `e22af0e6` (modul PDF), `3bad847e` (integrasi), `55fc9177`, `fed7ddb2` (cache key), `6bb63459` (peta batas modul).
- **Area:** `assets/js/pages/piutang.js`, modul baru `assets/js/pages/piutang/pdf-actions.js`, dan dokumentasi.
- **Perubahan:** Handler invoice PDF, ringkasan PDF, dan laporan detail PDF dipindah sebagai satu rangkaian ke factory `createPiutangPdfActions({ api, escapeHtml, showToast })`. Event delegation tetap di halaman Piutang; dependency lintas modul diberikan eksplisit.
- **Yang dipertahankan:** Isi dan urutan request, API/GAS, polling/resume job, retry, jeda, cache job di sessionStorage, validasi PDF, fallback unduh, dialog Drive privat, rumus/data, dan perilaku tampilan hasil.
- **Cache key:** Import modul Piutang dan app diperbarui agar browser meminta source baru.
- **Validasi source:** Modul memiliki satu titik integrasi untuk `data-pdf-action`; tiga jenis action tetap memanggil endpoint yang sama. Tidak ada test suite atau PDF produksi yang dijalankan.
- **Status review:** Pengguna telah meninjau PDF invoice, ringkasan, dan laporan detail; seluruh fungsi berhasil pada 10 Desember 2026.
- **Status deployment:** Tidak ada deployment hosting/GAS yang dilakukan.
- **Dokumentasi:** [Batas modul PDF Piutang](PIUTANG_PDF_MODULE.md).


### 2026-12-10 — Audit kebijakan cache lintas halaman

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `043b480f`, `87af250a` (status cache Pelanggan), `32af164f`, `e3c6e118` (cache key), `90b21e3f` (peta kebijakan cache).
- **Area:** halaman Pelanggan, cache halaman baca-saja, dan dokumentasi.
- **Audit:** Pelanggan, Tabungan, Piutang, Hutang Supplier, Bonus Tukang, dan Price List Nippon memakai cache browser 2 menit; Dashboard memakai 5 menit dan key per periode; Invoice mengambil daftar/detail draft dari GAS saat dibuka. Variasi TTL dan invalidasi pada halaman yang bisa mengubah data dipertahankan karena sesuai kebutuhan datanya.
- **Perbaikan:** Kartu status Pelanggan sekarang menyatakan cache, pembaruan berlangsung, data terkini, atau refresh gagal. Refresh gagal mempertahankan tabel yang sudah dimuat.
- **Dokumentasi:** `docs/CACHE_POLICY.md` mencatat kontrak cache, peta halaman, alasan perbedaan, dan checklist untuk perubahan berikutnya.
- **Yang tidak berubah:** API, perhitungan saldo, aturan bisnis, dan penyimpanan invoice.
- **Status review:** Pengguna telah memeriksa hasil pada 10 Desember 2026 dan mengonfirmasi cache berjalan berhasil.
- **Status deployment:** Belum diterapkan ke hosting.


### 2026-12-10 — Cache Tabungan Pelanggan saat kembali ke halaman

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `97aa2923`, `be83e860` (cache fresh dan fallback saat refresh gagal), `f3236617`, `4c0bdc23` (cache key module dan app).
- **Area:** `assets/js/pages/tabungan-pelanggan.js`, `assets/js/app.js`, dan `index.html`.
- **Temuan:** Halaman sudah menyimpan cache dua menit, tetapi setiap render tetap memanggil API; parameter cache sebelumnya hanya menentukan tampilan fallback saat gagal.
- **Perubahan:** Cache berumur kurang dari dua menit sekarang ditampilkan tanpa request API. Cache kedaluwarsa ditampilkan terlebih dahulu lalu diperbarui di latar belakang. Tombol Refresh tetap meminta data terbaru, dan jika refresh gagal data terakhir tetap terlihat.
- **Yang tidak berubah:** Endpoint, pemfilteran saldo positif, rincian riwayat, serta perhitungan total tabungan.
- **Status review:** Menunggu pengguna menguji perpindahan halaman ke Tabungan dan tombol Refresh.
- **Status deployment:** Belum diterapkan ke hosting.


### 2026-12-10 — Tahap 5 QA: aksi PDF popup Piutang di mobile

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `9172ceb5` (CSS), `da037855` (cache key).
- **Temuan:** Pada lebar ponsel, dua tombol laporan PDF di footer detail Piutang dapat melampaui lebar modal karena ukuran minimum teks tombol lebih besar dari kolom grid.
- **Perubahan:** Kolom aksi memakai `minmax(0, 1fr)`; tombol dibatasi ke lebar kolom dan label boleh membungkus. Handler PDF, urutan aksi, dan data tidak diubah.
- **QA:** Geometri footer pada situs saat ini menunjukkan konten lebih lebar dari ruang modal. Source branch mengonfirmasi aturan grid yang sama berpotensi meluber. Situs yang diperiksa masih menyajikan cache aset bertanggal 6 Desember 2026, bukan asset key branch terbaru 10 Desember; karena itu hasil visual branch setelah perubahan belum dapat diverifikasi di situs.
- **Status review:** Menunggu pengguna meninjau popup detail Piutang pada ponsel setelah build branch dimuat.
- **Status deployment:** Tidak ada deployment hosting/GAS yang dilakukan.


### 2026-12-10 — Tahap 4 audit UX: hapus duplikasi CSS yang terverifikasi

- **Branch:** `ui/ux-polish-v3`
- **Commit:** `1f2e8607` (CSS), `29e13c3b` (cache key).
- **Area:** `assets/css/ui-polish.css` dan referensinya di `index.html`.
- **Perubahan:** Menghapus 14 deklarasi yang identik dengan `app.css` pada selector dan konteks breakpoint yang sama. Deklarasi yang berbeda, selector dengan aturan khusus, serta CSS Invoice, Kalkulator, dan cetak tetap dipertahankan.
- **Status review:** Pengguna telah meninjau hasil dan menyatakan tampilan normal pada 10 Desember 2026.
- **Status deployment:** Belum diverifikasi pada build situs.

### 2026-12-10 — Pemulihan Dashboard setelah regresi pemisahan helper

- **Branch:** `ui/ux-polish-v3`
- **Commit pemulihan:** `6015223d` (mengembalikan modul Dashboard), `c094e411` dan `8b77be1b` (cache), `f0f16838` (menghapus modul ekstraksi).
- **Temuan:** Percobaan memisahkan helper normalisasi menghasilkan deklarasi `export` yang terputus dan memotong deklarasi shell Dashboard. Kesalahan sintaks menghentikan pemuatan modul halaman, sehingga area konten tampil kosong.
- **Pemulihan:** Modul Dashboard dikembalikan ke versi sebelum pemisahan helper. Modul `data.js` dihapus dan cache key dikembalikan ke versi grafik yang telah disetujui. Perbaikan keterbacaan label grafik tetap dipertahankan.
- **Status review:** Pengguna telah mengonfirmasi Dashboard dan halaman lain tampil normal kembali pada 10 Desember 2026.
- **Status deployment:** Branch sudah diperbarui; pemulihan pada situs menunggu build/deploy hosting.

### 2026-12-10 — Keterbacaan label grafik Dashboard

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `5721bf51`, `5dd179ed`, `fa751c16`, `3f56c344`, `2f7b8ee4`.
- **Area:** Grafik omzet, laba bulanan, dan laba harian pada Dashboard.
- **Perubahan:** Ukuran label sumbu SVG dinaikkan dari 10 px menjadi 12 px. Area koordinat grafik laba harian disesuaikan dari lebar 700 menjadi 500 agar label tetap terbaca di panel lebih sempit; garis bantu nilai dikurangi dari lima menjadi empat. Cache key aset terkait diperbarui. Data, rumus, tooltip, dan interaksi grafik tidak diubah.
- **Status review:** Pengguna meninjau dashboard desktop dan menyatakan hasilnya sesuai pada 10 Desember 2026.
- **Status deployment:** Belum diterapkan.

### 2026-12-10 — Audit kartu/panel dan koreksi cascade Dashboard

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `33c21e9b` (penegasan tinggi header Dashboard desktop di akhir stylesheet), `2b662b6b` (cache key).
- **Area:** kartu/panel lintas halaman dan header grafik Dashboard desktop.
- **Audit kartu:** Kartu ringkasan/panel bersama sudah berbagi radius dan bayangan; kartu data, dialog, serta kartu khusus halaman memakai variasi lokal sesuai kepadatan dan fungsi kontennya. Tidak ada nilai yang diseragamkan karena perubahan akan menghapus pembedaan tersebut tanpa manfaat yang terbukti.
- **Koreksi cascade:** Audit urutan source menemukan deklarasi lama 74 px pada `.dashboard-panel-head` berada setelah aturan desktop tahap 1, sehingga menang pada cascade. Penegasan 68 px kini ditempatkan setelah override legacy dan dibatasi ke Dashboard desktop di atas 1100 px. Ukuran grafik dan konten tidak berubah pada koreksi ini.
- **Status review visual:** Menunggu pengguna memeriksa hasil Dashboard desktop setelah koreksi cascade.
- **Status deployment:** Tidak ada deployment hosting/GAS manual.

### 2026-12-10 — Tahap 3 audit UX: konsistensi ukuran Refresh

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `12736cc2` (menyamakan minimum lebar Refresh Piutang), `2aa9e2f7` (cache key app.css).
- **Area:** Tombol Refresh Piutang pada layar sampai 800 px.
- **Temuan source:** Komponen bersama menetapkan Refresh berukuran 136 × 44 px, sedangkan override Piutang mobile menetapkan minimum lebar 140 px.
- **Perubahan:** Minimum lebar khusus Piutang disamakan ke 136 px. Alignment tengah tetap dipertahankan; warna, ukuran, dan state Refresh lintas halaman tetap menggunakan aturan bersama yang sudah ada.
- **Yang tidak berubah:** Handler, teks, status loading, API, dan aturan bisnis.
- **Status review visual:** Menunggu pengguna meninjau ukuran Refresh Piutang bersama tombol Refresh di halaman lain pada mobile/tablet.
- **Status deployment:** Belum ada deployment hosting/GAS manual.

### 2026-12-10 — Tahap 2 audit UX: responsivitas Dashboard

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `634828dd` (tinggi panel Laba Harian pada breakpoint tablet/mobile), `4f5059da` (cache key stylesheet).
- **Area:** Dashboard pada viewport sampai dengan 1100 px.
- **Temuan source:** `.dashboard-chart-wrap-profit-daily` mempertahankan `min-height: 300px`, sedangkan chart lain pada breakpoint tersebut memakai 270 px.
- **Perubahan:** Minimum tinggi area Laba Harian disamakan ke 270 px pada tablet/mobile agar tidak menyisakan ruang vertikal tambahan.
- **Yang tidak berubah:** Data/API, chart renderer dan tooltip, ukuran KPI, urutan widget, dan layout halaman lain.
- **Status review visual:** Pengguna meninjau dan menyatakan hasil sementara aman pada 10 Desember 2026.
- **Status deployment:** Tidak ada deployment hosting/GAS manual yang dijalankan.

### 2026-12-10 — Tahap 1 audit UX: komposisi Dashboard

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `53a300eb` (aturan layout Dashboard desktop), `ec5c6120` (cache key stylesheet).
- **Area:** Dashboard pada lebar layar desktop di atas 1100 px.
- **Perubahan:** Mengurangi tinggi minimum header panel menjadi 68 px, tinggi minimum area grafik menjadi 244 px, tinggi grafik menjadi 226 px, dan tinggi minimum empty state menjadi 216 px. Override dibatasi ke Dashboard desktop.
- **Yang tidak berubah:** Data/API, bentuk/jenis grafik, urutan widget, interaksi tooltip, aturan tablet/mobile, Invoice, Piutang, dan fungsi backend.
- **Status source:** Implementasi dan cache key sudah dicatat di branch.
- **Status review:** Pengguna meminta dilanjutkan ke tahap berikutnya pada 10 Desember 2026; checkpoint tahap 1 diterima. Tidak ada catatan temuan visual tambahan.
- **Status deployment:** Belum diterapkan ke hosting.

### 2026-12-10 — Baseline versi dan rollback

- **Branch pengembangan:** `ui/ux-polish-v3`
- **Baseline kode:** commit `d8f0d87751ead16e2b68bd0b59391d6f93690575` pada `main`, disalin ke branch `release/v1.0.0`.
- **Versi stabil kode:** `v1.0.0`; versi hosting aktif belum dicocokkan dengan SHA.
- **Versi pengembangan:** `v1.1.0-dev`, ditetapkan pada commit `4f7fc229f3a8affe542be8d36aa890d1709931b6`.
- **Dokumentasi:** [Versi Rilis dan Pemulihan](RELEASE_AND_ROLLBACK.md) mencatat alur rilis frontend, pencatatan deployment GAS terpisah, dan prosedur pemulihan.
- **Status review:** Perubahan label versi dan dokumentasi belum menjadi rilis; halaman tetap perlu ditinjau pengguna.
- **Status deployment:** Tidak ada deployment hosting atau GAS yang dilakukan pada tahap ini.
- **Catatan:** Branch baseline mencatat snapshot Git yang diketahui, bukan bukti bahwa snapshot tersebut sedang dilayani situs.

### 2026-12-09 — Opsi tampilan Jumlah Yang Harus Dibayar di Invoice

- **Branch:** `ui/ux-polish-v3`
- **Commit source:** `8f31990c`, `f51d1740`, `50dafa65`, `8ff928ae`, `4eac9989`, `e12a5ebf`
- **Area:** halaman Invoice, API GAS Invoice, skema tab `Invoices`, dan dokumentasi migrasi.
- **Perubahan:** Pengguna dapat mengatur tampilan baris **Jumlah Yang Harus Dibayar** per invoice, termasuk menghilangkannya dari teks ringkasan WhatsApp saat opsi mati. Nilai tersimpan di draft; draft lama secara default tetap menampilkan jumlah. Perhitungan DPP, PPN, PPh, serta total payable tidak berubah. Fungsi migrasi hanya menambahkan kolom `show_total_payable` setelah memvalidasi header lama; baris data lama tidak ditulis ulang.
- **Status review:** Source sudah dicatat; belum diuji pengguna.
- **Status deployment:** Belum diterapkan ke GAS maupun hosting. Migrasi kolom dan deployment versi GAS baru diperlukan sebelum fitur dipakai.

### 2026-12-09 — APK diuji di perangkat dan tahap ditutup sementara

- **Branch:** `ui/ux-polish-v3`
- **Area:** Proyek Android di folder `android/`.
- **Perubahan:** README diperbarui untuk mencatat bahwa APK sudah dibangun, dipasang, dan dicoba di ponsel; pengguna melaporkan aplikasi berjalan normal. Tahap Android saat ini telah sampai pada APK yang berjalan di perangkat.
- **Status review:** Pengguna telah meninjau pemakaian APK dan menyatakan berjalan normal.
- **Status deployment:** APK sudah dipasang pada perangkat pengguna. Pengembangan APK ditutup sementara; perubahan berikutnya tetap melalui branch ini dan memerlukan build APK baru.

### 2026-12-07 — Perbaikan pembukaan PDF di APK Android

- **Branch:** `ui/ux-polish-v3`
- **Commit implementasi:** `d19ab14e`, `3c20b0dd`, `e67eeb40`, `db145e96`, `0330b980`, `809a2201`, `d3d7c1c1`, `ca88a91a`
- **Area:** `android/app/src/main/java/com/tbnusantara/sidretailpro/MainActivity.java`, `android/app/src/main/assets/android-pdf-bridge.js`, `android/app/src/main/AndroidManifest.xml`, `android/app/src/main/java/com/tbnusantara/sidretailpro/PdfFileProvider.java`, dan `android/README.md`.
- **Perubahan:** APK menangkap PDF Blob dari WebView, mengirimnya per potongan, memvalidasi signature PDF, menyimpan file di direktori privat aplikasi, dan membuka chooser Android dengan content URI read-only. Jalur website, API, dan GAS tidak diubah.
- **Status review:** Source sudah ditinjau; belum dibangun ulang atau diuji pada perangkat setelah perubahan ini.
- **Status deployment:** Belum dipasang sebagai APK baru. Pengguna perlu pull branch, build APK debug baru, instal, lalu menguji PDF.

### 2026-12-07 — Scaffold Android WebView (tahap 1)

- **Branch:** `ui/ux-polish-v3`
- **Status review:** Source scaffold selesai; belum dibuild atau diuji di perangkat.
- **Status deployment:** Belum ada APK rilis.
- **Area:** Folder baru `android/`; file web dan backend/API tidak diubah.
- **Perubahan:** Proyek Android native Java/WebView untuk membuka `https://admin.tbnusantara.com/`, dengan allowlist navigasi, tautan luar ke aplikasi Android, popup, ikon, serta panduan Android Studio.
- **Konfigurasi:** AGP 8.13.2, Gradle 8.13, Java 17, min API 24, target API 34.
- **Commit scaffold:** `5386175c`, `cedfc4e0`, `ca1249f0`, `7e0d2f16`, `27b9fca7`, `9f84b350`, `705e0cd6`, `75123711`, `2ea0d15d`, `81d04213`, `9d206bce`, `28d89d6f`, `e6437f7e`.
- **Catatan:** Penanganan PDF Blob ditambahkan pada perubahan terpisah di atas.

### 2026-12-06 — Sinkronisasi versi stabil

- **Branch sumber:** `ui/ux-polish-v3`
- **Branch tujuan:** `main`
- **Status:** Ditinjau pengguna dan berjalan normal; disinkronkan ke `main` setelah catatan ini dibuat.
- **Dashboard:** Mempertahankan perbaikan posisi tombol Refresh yang sejajar dengan dropdown Bulan/Tahun.
- **Grafik penjualan:** Percobaan grafik omzet bulanan/30 hari setelah commit `116767d466df558758f57efc4eea0e0b04573ca5` tidak disetujui. Source dikembalikan ke keadaan commit tersebut; grafik tambahan percobaan tidak menjadi bagian versi stabil.
- **Catatan:** Riwayat commit tetap dipertahankan, sementara isi file kembali sesuai snapshot yang telah disetujui.

## Templat catatan perubahan berikutnya

Salin bagian ini untuk setiap perubahan yang diterima:

```md
### YYYY-MM-DD — Judul singkat
- **Commit:** `<short-sha>`
- **Area:** <halaman/modul/file>
- **Perubahan:** <ringkasan konkret>
- **Status review:** <belum ditinjau / disetujui>
- **Status deployment:** <belum diterapkan / diterapkan dan diverifikasi>
```

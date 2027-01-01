# TB NUSANTARA — SID Retail Development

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

- [x] [Audit D4C.1](docs/AUDIT_D4C1.md) disetujui pemilik. Pelanggan dan Hutang Supplier dapat menimpa cache dengan respons tidak dikenali. Tabungan berbagi cache Pelanggan. Risiko hasil parsial GAS dicatat terpisah. Belum ada perubahan aplikasi atau deployment. Aktivasi D4B.2 tetap ditunda.

## Konfirmasi Piutang — selesai

- [x] Pemilik sudah memperbarui deployment GAS SID dan menyetujui tampilan popup serta PDF pada versi [04f312d](https://github.com/klungdingbrag/siddev/commit/04f312d19f724c0621ffccb988864912171d7f38).
- [x] Surat A4 dengan kop Ringkasan, rincian nota, terbilang, persetujuan, dua tanda tangan dan ruang meterai. Surat beberapa halaman memuat identitas lanjutan serta paraf sebelum halaman tanda tangan.
- [x] Ringkasan menampilkan satu baris tabungan sesuai pilihan. Kelebihan tabungan tampil setelah sisa kurang bayar.

Buka **Piutang → Detail Pelanggan → Konfirmasi Piutang PDF**. Tanggal awal mengikuti WIB. Nama pelanggan terisi otomatis dan dapat disunting untuk tanda tangan. Jika diwakilkan, isi nama dan jabatan atau hubungan perwakilan. Nama penanda tangan toko boleh dikosongkan.

Tabungan positif dicentang secara bawaan. Lepas centang untuk menampilkannya sebagai informasi saja. Pengurangan maksimal sebesar hutang. Terbilang mengikuti sisa kurang bayar. Surat tidak mencatat pembayaran atau mengubah saldo di POS. Nama penanda tangan tidak disimpan di POS.

Tanggal konfirmasi tidak menghitung ulang saldo historis. GAS memeriksa ulang nota dan saldo sebelum membuat PDF. Muat ulang detail jika data berubah. Pembuatan dihentikan jika nota kosong, nominal tidak bulat atau jumlah nota mencapai batas 500 yang belum menjamin kelengkapan.

Uji terakhir `node --test tests/piutang-confirmation.test.cjs` lulus 12/12 dengan data tiruan. Lihat [riwayat perubahan](docs/BRANCH_AND_CHANGELOG.md). Aktivasi D4B.2 tetap ditunda.

> **Project:** TB Nusantara SID Retail  
> **Repository:** `klungdingbrag/siddev`  
> **Current milestone:** v1.2.0 — Payroll  
> **Stable branch:** `main`  
> **Active development branch:** `ui/ux-polish-v3`  
> **Status:** `main` holds the accepted stable version; ongoing reviewed work is developed and documented on `ui/ux-polish-v3`.  
> **Branch and change log:** [docs/BRANCH_AND_CHANGELOG.md](docs/BRANCH_AND_CHANGELOG.md)
> **Payroll:** [Audit arsitektur, tombol dan pengujian](#audit-arsitektur-payroll)  
> **Android APK scaffold:** [android/README.md](android/README.md)

---

## Roadmap setelah v1.2.0

- [x] Rilis [v1.2.0](https://github.com/klungdingbrag/siddev/tree/v1.2.0) dan tahap 9D selesai. [Deployment produksi](https://github.com/klungdingbrag/siddev/actions/runs/52208803059) berhasil dari `main` pada folder `/ (root)`.
- [x] Pemilik menyetujui urutan pengembangan berikut. Target versi dapat ditinjau kembali sesuai hasil audit.

| Target | Fokus | Prioritas |
|---|---|---|
| v1.2.1 | Stabilitas, performa dan konsistensi UI/UX | Tinggi |
| v1.3.0 | Dashboard pemantauan bisnis | Tinggi |
| v1.4.0 | Manajemen piutang dan penagihan | Tinggi |
| v1.5.0 | Payroll dan operasional karyawan | Menengah |
| v1.6.0 | Manajemen stok dan pembelian | Menengah |
| v2.0.0 | Autentikasi dan hak akses terintegrasi | Jangka panjang |

### v1.2.1 — urutan kerja

**A. Review melalui GitHub Pages pada domain yang sama**

- [x] Pemilik memilih `admin.tbnusantara.com` untuk review tanpa subdomain baru atau localhost. Branch `main` tetap menjadi acuan stabil.
- [x] Settings → Pages terverifikasi pada `ui/ux-polish-v3` dan `/ (root)`. Deployment `65049c6` berhasil.
- [ ] Selama review, setiap deployment yang berhasil dari branch pengembangan terlihat oleh seluruh pengguna situs. Periksa versi yang tampil sebelum menilai perubahan. Jika ada gangguan, kembalikan Pages ke `main` dan verifikasi pemulihan.
- [ ] Pergantian branch tidak memisahkan GAS atau Spreadsheet. Gunakan data dan backend uji terpisah untuk simulasi penulisan.

- [ ] Siapkan label `v1.2.1-dev` saat implementasi dimulai. Label aplikasi saat penyusunan rencana tetap `v1.2.0`.

**B. Audit performa dan keandalan**

[Hasil audit dan usulan B1–B7](#audit-b--performa-dan-keandalan-v121) · B1–B7 termasuk B6A disetujui. [Audit penutup B](docs/AUDIT_PENUTUP_B.md) mencatat satu temuan Invoice. B7A disetujui pemilik.

- [x] Petakan cache segar, kedaluwarsa, refresh manual, kegagalan dan waktu pembaruan setiap halaman.
- [x] Periksa permintaan ganda, respons terlambat dan perpindahan halaman saat data dimuat.
- [x] Uji SID Retail offline dan timeout. Pertahankan data terakhir yang valid dengan penanda waktu dan cegah halaman kosong.

**C. Konsistensi UI/UX**

[Audit awal tahap C](docs/AUDIT_UI_UX_C.md) selesai pada 9c30826. Pemeriksaan memakai data simulasi. Urutan disetujui. **Tahap C ditutup.** Pemilik menyetujui C1–C6 termasuk C3A dan C6A. Tahap berikutnya adalah audit arsitektur dan pemeliharaan (D).

- [x] Bandingkan Refresh dengan pola Payroll, animasi tombol simpan serta notifikasi sukses, gagal dan peringatan.
- [x] Audit font, ikon, kartu, tabel, jarak, indikator pemuatan dan tampilan ketika data kosong.
- [x] Tinjau desktop, tablet, ponsel, modal dan contoh cetak Invoice. Cetak fisik belum diuji. Pertahankan Vanilla CSS dan perilaku yang sudah disetujui.

Urutan perbaikan yang disetujui, dicentang setelah review pemilik

- [x] C1 — Escape setelah pindah dari Piutang. [3f6c96e](https://github.com/klungdingbrag/siddev/commit/3f6c96ec0ef2cd13630d9a00460d63caac2df8cc) ditinjau pemilik dan dinyatakan normal. [Hasil tes](docs/AUDIT_UI_UX_C.md).
- [x] C2 — Tinggi pencarian tablet dan ruang kosong Bonus Tukang. [5c7d3c9](https://github.com/klungdingbrag/siddev/commit/5c7d3c9398f6e6e7745d5250b49867528b75199b) sudah ditinjau pemilik dan dinyatakan normal.
- [x] C3 — Refresh, ikon dan status sibuk. [8eddbcc](https://github.com/klungdingbrag/siddev/commit/8eddbcc9a13e48bdf1ac6b7d2248b32a285b70af) sudah ditinjau dan berfungsi normal. Pemilik memilih opsi 3 untuk animasi.
- [x] C3A — [f6affcd](https://github.com/klungdingbrag/siddev/commit/f6affcdc2a65a2b886b886cc7830b17115c6debf) memakai CSS `refresh-c3a`. Tiga titik bergerak bergantian selama tombol Refresh menampilkan Memuat… di Dashboard, Pelanggan, Tabungan, Piutang, Hutang Supplier, Price List Nippon, Bonus Tukang dan Payroll. [735107f](https://github.com/klungdingbrag/siddev/commit/735107f5d66dd6d916bccfc62968e24921a0cb9e) memperbaiki titik diam pada mode pengurangan gerakan. CSS `refresh-c3a-v2` mengurangi jarak gerak dari 6 menjadi 3 px dan memperpanjang siklus dari 0,9 menjadi 1,2 detik pada mode tersebut. Ukuran, warna, JavaScript aplikasi, cache data dan GAS tetap. Uji simulasi Chrome lulus pada lebar 390, 768 dan 1440 px untuk kondisi sukses dan gagal. Semua 58 tes regresi lulus. Pemilik mengonfirmasi tiga titik bergerak normal.
- [x] C4 — Tombol simpan dan notifikasi. [11f43ed](https://github.com/klungdingbrag/siddev/commit/11f43ed45a76a99afc89069871523a81a9c43c97) memakai aset `save-c4`. Invoice menampilkan hasil simpan di dekat tombol tanpa alert ganda. Nippon dan Bonus Tukang membedakan hasil simpan dari kegagalan memuat ulang daftar. Periksa data sebelum mencoba lagi jika hasil belum pasti. Payroll, GAS dan mekanisme pengiriman tetap. Pemilik mengonfirmasi hasil normal.
- [x] C5 — Hierarki visual, kartu dan tabel. [c6d3b58](https://github.com/klungdingbrag/siddev/commit/c6d3b5848bf1b2b398e6fcb4e0ac8ecadd73e88d) merapikan kartu dan tabel Price List Nippon. Kemasan di bawah nama pada layar sampai 600 px, HPP rata kanan, serta Hitung HPP dan Edit sejajar di desktop. Pemilik mengonfirmasi C5 berjalan normal.
- [x] C6 — Regresi responsif, modal dan cetak. [3b5e6b4](https://github.com/klungdingbrag/siddev/commit/3b5e6b4da64cfd4d6282eed1a38216e4034d417d) menguji 11 rute pada 390, 768 dan 1440 px dengan data simulasi. Saat daftar draf Invoice kosong, Tab dari pencarian menghasilkan fokus BODY di Chrome. Pemilik menyetujui C6.
- [x] C6A — [2b75955](https://github.com/klungdingbrag/siddev/commit/2b75955f52e079eb8ced7a9805ec8786be2ae66f) menjaga fokus Tab dan Shift+Tab di dialog Buka Draft Invoice. Pemilik mengonfirmasi fokus keyboard berjalan normal.

**D. Arsitektur dan pemeliharaan**

[Audit D1](docs/AUDIT_D1_ARSITEKTUR.md) disetujui pemilik. [Audit D2](docs/AUDIT_D2_VERSI_ASET_CACHE.md) disetujui pemilik. [Audit D3](docs/AUDIT_D3_GAS_AKSES.md) disetujui pemilik. [Peta D4](docs/RENCANA_D4.md) disetujui pemilik. [Verifikasi D4A](docs/AUDIT_D4A.md) disetujui pemilik.

- [x] D1 — Peta modul dan prioritas duplikasi JS/CSS disetujui pemilik.
- [x] D2 — Versi, aset, impor dan cache. Prioritas pertama adalah mencegah respons tak dikenal mengganti cache Pelanggan dan Hutang Supplier. Belum ada perubahan aplikasi.
- [x] D3 — Audit GAS, diagnostik, perlindungan kredensial dan akses data disetujui pemilik. Izin aktual masih perlu diverifikasi.
- [x] D4 — [Peta prioritas D4A–D4I](docs/RENCANA_D4.md) disetujui. Subtahap ditinjau terpisah.
- [x] D4A — [Matriks akses](docs/AUDIT_D4A.md) disetujui. Pemilik mempertahankan API key SID saat ini dan akan menggantinya jika ada indikasi penyalahgunaan. Risiko paparan lama tetap ada.
- [x] D4B.1 — Pemilik sudah deploy ketiga GAS dan melaporkan hasil normal.
- [ ] D4B.2 — [Akses pemilik web dan APK](docs/D4B.md). Kode siap diuji. Aktivasi SID dan Invoice terpisah. Payroll tetap.
- [ ] D4B.3 — Rotasi kunci SID ditunda sesuai keputusan pemilik.
- [ ] D5 — Lengkapi pengujian otomatis fungsi penting.
- [ ] D6 — Jalankan [checklist regresi](docs/REGRESSION_CHECKLIST.md) dan tinjau kesiapan rilis v1.2.1.

### Audit B — performa dan keandalan v1.2.1

**Status** — audit dan urutan tindakan disetujui pemilik. B1–B7 termasuk B6A disetujui pemilik. Lihat [audit penutup](docs/AUDIT_PENUTUP_B.md) untuk hasil terbaru dan tindak lanjut.

**Acuan audit awal** — [deployment 65049c6](https://github.com/klungdingbrag/siddev/actions/runs/52213816353) berhasil dari `ui/ux-polish-v3` / `(root)`. [Perbandingan dengan v1.2.0](https://github.com/klungdingbrag/siddev/compare/04f4808...65049c6) hanya mengubah README. Kode yang diuji berasal dari 04f4808.

#### Peta 11 halaman

Waktu berikut adalah masa cache yang dianggap segar. Periksa usia saat membuka kembali halaman. Kedaluwarsa tidak berarti data otomatis dihapus atau diambil setiap dua menit. Untuk daftar dengan cache, refresh manual meminta data terbaru.

| Halaman | Penyimpanan dan perilaku penting |
|---|---|
| Dashboard | 5 menit per panel per periode di sessionStorage dan cadangan memori. Saldo Piutang terpisah lintas periode. Refresh manual meminta semua panel termasuk Piutang. Lihat B2 dan B3. |
| Pelanggan | 2 menit, kunci bersama Tabungan. Cache kedaluwarsa tampil sambil dimuat ulang. Ada pemeriksaan halaman aktif, status pembaruan dan penanganan gagal. |
| Tabungan Pelanggan | 2 menit dari sumber Pelanggan. Filter saldo positif. Saat gagal mempertahankan baris yang ada dan waktu awal. Daftar kosong perlu dibedakan dari belum dimuat. |
| Piutang | 2 menit. Ambil maksimal 1.000 transaksi per halaman, batas 100 halaman dan pemeriksaan cursor. Cache ditulis setelah hasil lengkap. Refresh gagal mempertahankan data, pemberitahuan sementara. |
| Hutang Supplier | 2 menit. Data lama dan status gagal tersedia. Refresh otomatis dan manual memakai pengunci yang sama sejak B5. |
| Invoice dan Surat Jalan | Health saat halaman dibuka. Draf diambil sesuai kebutuhan, pencarian ditunda 250 ms dan hasil lama disaring berdasarkan urutan. Cetak dari data formulir. |
| Price List Nippon | 2 menit di sessionStorage. Status cache dan kegagalan tersedia. Pengambilan daftar meminta batas 500. Periksa respons lama saat keluar dan kembali. |
| Bonus Tukang | 2 menit di sessionStorage untuk periode terpilih. Data lama dapat bertahan jika refresh gagal. Periksa pembayaran nota serta pergantian periode secara terpisah. |
| Payroll | 2 menit dalam memori per tampilan, sesi 10 menit. Permintaan yang cocok dapat digunakan bersama. Finalisasi memeriksa kesegaran dan versi rekap. Pengujian sesi nyata belum dilakukan. |
| Data Barang | Halaman informasi, modul belum aktif. Tidak ada permintaan daftar barang. |
| Kalkulator | Perhitungan lokal tanpa permintaan data bisnis. Pemeriksaan koneksi global tetap berjalan. |

#### B1 — verifikasi pembayaran nota Bonus Tukang

- [x] Implementasi [d93337d](https://github.com/klungdingbrag/siddev/commit/d93337db73af2df4da8c4d95086b44a70edb66d2) dan tujuh tes B1. Seluruh 20 tes Node lulus dengan layanan tiruan.
- [x] Deployment GAS Invoice terkonfirmasi melalui health check `invoice-bonus-payment-b1` dengan `saveBonusPaymentChecked`.
- [x] Pemilik menyatakan hasil review B1 normal. [Prosedur dan batas perlindungan](docs/BRANCH_AND_CHANGELOG.md#b1--pembayaran-nota-bonus-tukang).

#### B2 — review pergantian periode

- [x] Dashboard [15ea824](https://github.com/klungdingbrag/siddev/commit/15ea8244983538f9ba0ce393ede8f504cba4d0fe) dan Bonus Tukang [fce9fe8](https://github.com/klungdingbrag/siddev/commit/fce9fe809bdac5d6d798e46ad59f772045284427). Aset frontend `period-b2`, tanpa perubahan GAS.
- [x] Delapan tes periode dan 20 tes sebelumnya lulus. Pemeriksaan awal 11 halaman pada 390, 768 dan 1440 px dengan simulasi API gagal tidak menemukan halaman utama kosong.
- [x] Pemilik meninjau B2 dan menyatakan hasil normal. Pengujian ulang dapat mengikuti skenario pergantian periode di bawah.

#### B3 — Kesegaran Dashboard

- [x] [b361b11](https://github.com/klungdingbrag/siddev/commit/b361b1127701f71328f04cc563b32fb67d8180a4) — Refresh memperbarui saldo Piutang dan empat panel periode. Setiap panel menyimpan waktu sukses sendiri. Kegagalan mempertahankan nilai dan waktu terakhir dengan penanda gagal. Cache baru diisi saat pertama kali dibuka. GAS tetap sama.
- [x] 33 tes lulus. Simulasi API gagal pada 11 halaman di tiga lebar layar tidak menemukan halaman utama kosong.
- [x] Pemilik meninjau B3 dan menyatakan hasil normal. Saat uji regresi, cek waktu tiap panel setelah Refresh, navigasi dalam lima menit dan Coba lagi saat satu panel gagal.

#### B4 — Koneksi GAS Invoice

- [x] [4dd7976](https://github.com/klungdingbrag/siddev/commit/4dd79768f2d7f6b94689c38d7263169dbe47cf8d) — Invoice memeriksa ulang koneksi yang gagal saat tindakan berikutnya tanpa mereset formulir. Batas waktu Invoice, Price List Nippon dan Bonus Tukang mencakup isi respons. Baca 30 detik, simpan 60 detik. Tidak ada pengiriman ulang otomatis.
- [x] 39 tes lokal lulus termasuk simulasi putus, pulih dan respons menggantung. Pemeriksaan Chrome dengan API simulasi mencakup 11 halaman pada tiga lebar layar.
- [x] Pemilik meninjau B4 dan menyatakan hasil normal. Untuk regresi, periksa isian saat membuka daftar draf serta Refresh Nippon dan Bonus Tukang.

#### B5 — Permintaan baca berulang

- [x] [e2a326f](https://github.com/klungdingbrag/siddev/commit/e2a326fc4134a444db8ba69f14cb5b7a4b98698a) — Pelanggan dan Tabungan berbagi pembacaan daftar yang sedang berlangsung. Supplier mengunci Refresh saat pembaruan otomatis. Nippon mengabaikan respons yang sudah tidak berlaku setelah navigasi atau penyimpanan. Masa cache tetap sama.
- [x] 45 tes lokal lulus termasuk enam tes B5. Pemeriksaan Chrome pada 11 halaman dengan API simulasi lulus di tiga lebar layar.
- [x] Pemilik meninjau B5 dan menyatakan hasil normal. Untuk regresi, uji perpindahan cepat Pelanggan–Tabungan, Refresh Supplier dengan cache lama dan kunjungan ulang Nippon.

#### B6 — Pengukuran Dashboard dan Piutang

- [x] [Alat ukur](tools/measure-dashboard-b6.cjs) [353e0a2](https://github.com/klungdingbrag/siddev/commit/353e0a2cf3c97a7459c6d924d578e7b744239de0) dijalankan terpisah di Chrome terhadap situs aktif dengan aset `list-b5`. Tidak ada perubahan frontend atau GAS.
- [x] Saldo mentah Dashboard sama dengan total laporan bertahap dan penjumlahan saldo pelanggan hingga dua desimal pada ketiga kondisi. Tidak ada nominal atau data pelanggan yang dicatat di repo.

| Cache | Dashboard · permintaan / byte / detik | Piutang · permintaan / byte / detik |
| --- | ---: | ---: |
| Kosong | 5 / 87.616 / 16,289 | 3 / 143.608 / 12,046 |
| Segar | 0 / 0 / — | 0 / 0 / — |
| Kedaluwarsa | 5 / 87.616 / 16,557 | 3 / 143.608 / 11,073 |

Satu putaran lengkap, bukan rata-rata. Waktu diukur dari awal permintaan laporan pertama sampai isi respons terakhir terbaca. Ukuran adalah byte UTF-8 isi JSON setelah dekompresi. Aset, pemeriksaan server, render dan permintaan lain tidak dihitung. Cache segar memakai hasil sebelumnya. Kedaluwarsa disimulasikan dengan memajukan Date.now enam menit dalam tab uji terisolasi. Respons tetap berasal dari GAS aktif.

Dashboard memulai permintaan piutang setelah empat panel selesai. Respons piutang 80.983 byte (92,4% dari total) memerlukan 8,668 detik saat kosong dan 9,684 detik saat kedaluwarsa. Tiga halaman Piutang secara keseluruhan lebih besar. Usulan terpisah berikutnya adalah menguji ringkasan saldo dengan aturan yang sama dan membandingkan waktu serta nominal sebelum mengganti sumber Dashboard. Respons lebih kecil belum menjamin proses server lebih cepat.

Untuk mengulang secara manual, sediakan Chrome dan `playwright-core` untuk Node, lalu jalankan `node tools/measure-dashboard-b6.cjs`. Ini membaca layanan aktif. Saat transaksi berubah di antara dua pembacaan, cek kembali pada periode tenang.

- [x] Pemilik menyetujui hasil audit B6 dan pengujian B6A.

#### B6A — Uji ringkasan saldo Dashboard

- [x] [e45706f](https://github.com/klungdingbrag/siddev/commit/e45706f31abc2613f14b9517bdb8c8894f582c56) menambahkan [Dashboard_Piutang_B6A.gs](code/Dashboard_Piutang_B6A.gs) dan tes terpisah. Pada tahap diagnostik, jalur produksi belum berubah.
- [x] 49 tes lokal lulus, termasuk empat tes pembanding dengan fungsi laporan asli dan respons tiruan. SQL diuji terpisah di SQLite dengan data contoh. Kompatibilitas SID perlu diuji di GAS.
- [x] Tiga eksekusi GAS oleh pemilik menghasilkan MATCH untuk saldo, akumulasi per pelanggan dan jumlah nota. Ketiganya memakai saldo serta jumlah nota yang sama dalam rentang sekitar dua menit.
- [x] Integrasi [3de283b](https://github.com/klungdingbrag/siddev/commit/3de283be71af801d4248267ddd48bebe6275ad72) pada `ui/ux-polish-v3`. 51 tes lokal lulus. Hanya Dashboard yang meminta `action=piutang&view=dashboardPiutangSummary`. GAS lama mengabaikan view. GAS baru memanggil fungsi ringkasan. Kegagalan memakai penanganan B3. Cache tetap lima menit.
- [x] Pemilik telah memperbarui deployment GAS SID Retail dan meninjau B6A. Hasil dinyatakan normal. Deployment GAS lama tetap kompatibel.

| Uji | Ringkasan (ms) | Laporan (ms) | Selisih (ms) |
| --- | ---: | ---: | ---: |
| 1 | 2362 | 5296 | 2934 |
| 2 | 2156 | 7160 | 5004 |
| 3 | 1608 | 5387 | 3779 |

JSON hasil GAS berukuran 64 byte dibanding 79.769 byte di setiap uji. Durasi rata-rata turun dari 5,948 menjadi 2,042 detik. Ini pengukuran di GAS, bukan waktu muat seluruh Dashboard.

Ringkasan memakai satu SELECT agregat. Pembanding memanggil laporan penuh setelah ringkasan. Durasi mencakup pemanggilan backend dari GAS, tanpa waktu browser. Ukuran adalah byte JSON objek hasil sebelum dibungkus respons web. Nilai saved_ms positif berarti ringkasan lebih cepat pada percobaan itu. Angka ini tidak langsung sebanding dengan waktu browser di B6.

#### B7 — Status koneksi per layanan

- [x] [1bb931d](https://github.com/klungdingbrag/siddev/commit/1bb931d5b3772e3e0cda5bc8cca48242a62fd1b4) — [Pemantau koneksi](assets/js/api/service-status.js) memeriksa layanan halaman aktif. Invoice, Nippon dan Bonus Tukang memakai GAS Invoice dengan pemeriksaan kesiapan masing-masing. Payroll memakai GET health tanpa token. Halaman lainnya menampilkan status SID. Status online menunjukkan kesehatan layanan, bukan keberhasilan suatu transaksi atau validitas sesi.
- [x] Satu pemeriksaan berjalan per layanan. Interval normal 30 detik, jeda kegagalan bertambah sampai 5 menit. Tab tersembunyi menghentikan penjadwalan. Hasil lama diabaikan. Reconnect hanya memeriksa koneksi dan tidak mengirim ulang transaksi.
- [x] 56 tes lokal lulus. Chrome memeriksa 11 halaman pada tiga ukuran dengan simulasi kegagalan. Uji terpisah pada frontend lokal dengan endpoint aktif menunjukkan Invoice, Payroll dan SID online. Tanpa perubahan GAS.
- [x] Pemilik meninjau B7 dan menyatakan hasil normal.
- [x] Audit penutup tahap B selesai. 56 tes lulus dan saldo situs aktif cocok. [Temuan status Invoice setelah Reconnect](docs/AUDIT_PENUTUP_B.md) ditangani di B7A.

#### B7A — Sinkronisasi koneksi Invoice

- [x] [4c224a2](https://github.com/klungdingbrag/siddev/commit/4c224a2cf3a20eb01091a0d79b977a9bc95f67c8) — indikator formulir mengikuti hasil pemeriksaan layanan Invoice pada halaman aktif. Status penyimpanan draf tetap diprioritaskan. Tidak ada perubahan GAS.
- [x] 58 tes lulus. Di Chrome dengan GAS simulasi, Reconnect memulihkan kedua indikator tanpa POST dan tanpa mengubah nama penerima atau deskripsi barang. Setelah konfirmasi simpan hilang, pemulihan jaringan mempertahankan peringatan tanpa pengiriman ulang.
- [x] Pemilik telah meninjau B7A dan menyatakan hasil normal.

#### Urutan perbaikan yang diusulkan

Kotak dicentang setelah implementasi, pengujian dan persetujuan pemilik. Rujukan baris mengacu pada kode saat audit.

- [x] **B1 · Tinggi · Pembayaran nota konsumen Bonus Tukang.** Simulasi [saveBonusPayment](code-invoice/Code.gs#L928) dengan nota Rp100.000 dan dua pengiriman identik Rp20.000 menghasilkan dua baris dengan ID berbeda. Kunci menserialkan penulisan dan mencegah kelebihan bayar, tetapi belum mengenali pengiriman ulang transaksi yang sama. Ini berbeda dari pembayaran bonus ke tukang. Gunakan ID operasi yang tetap saat mencoba ulang dan validasi di GAS dalam kunci. Uji respons hilang setelah tersimpan, pengiriman ulang harus menghasilkan satu baris. Dua pembayaran sah bernominal sama dengan ID berbeda harus tetap diterima. Gunakan Spreadsheet uji.
- [x] **B2 · Tinggi · Respons salah periode.** Pada simulasi [Dashboard](assets/js/pages/dashboard.js#L408), pilih Februari saat Januari masih dimuat. Permintaan baru dilewati karena loading, lalu hasil Januari ditulis ke kunci Februari. Pada [Bonus Tukang](assets/js/pages/bonus-tukang.js#L84), pilihan B dapat tersimpan bersama data A. Pisahkan pengerjaan kedua halaman. Kaitkan hasil ke periode dan urutan permintaan asal, pastikan pilihan terbaru dimuat. Uji A → B → A, kegagalan dan kunjungan ulang. Jangan izinkan aksi atas periode yang tidak sesuai.
- [x] **B3 · Tinggi · Kesegaran angka Dashboard.** Dalam simulasi dua pemuatan paksa pada periode sama, [piutang](assets/js/pages/dashboard.js#L615) hanya diminta sekali. Simulasi gagal laba harian mempertahankan nilai lama dengan usia cache gabungan kembali nol. Permintaan piutang yang gagal juga dapat meninggalkan kartu kosong hingga pengambilan berikutnya. Pisahkan waktu sukses per panel, pertahankan peringatan setelah navigasi dan uji refresh manual ketika saldo berubah. Jangan menyamakan waktu sukses panel lain dengan waktu pembaruan saldo.
- [x] **B4 · Sedang · Koneksi GAS Invoice.** [Invoice](assets/js/pages/invoice.js#L53) memakai kembali hasil health pertama yang gagal sampai halaman dibuka ulang. Fetch Invoice, Nippon dan Bonus tidak memiliki batas waktu aplikasi untuk menunggu respons dan isi. Usulkan pemulihan koneksi tanpa kehilangan formulir, batas waktu dan status hasil simpan belum pasti. Dilarang mengulang tulisan otomatis saat hasil belum diketahui. Uji koneksi putus, pulih dan respons menggantung.
- [x] **B5 · Sedang · Permintaan baca berulang.** Dua panggilan serentak pelanggan pada [klien](assets/js/api/client.js#L177) menghasilkan dua fetch tiruan. Cache bersama baru membantu setelah respons tersedia. [Supplier](assets/js/pages/supplier-hutang.js#L93) memulai pembaruan cache lama tanpa pengunci yang sama dengan refresh manual. [Nippon](assets/js/pages/nippon-price-list.js#L218) memeriksa keberadaan halaman tanpa membedakan kunjungan lama dan baru. Uji navigasi cepat dengan respons terbalik. Gabungkan hanya pembacaan identik yang sedang berjalan dan abaikan hasil usang.
- [x] **B6 · Sedang · Beban dan waktu tunggu.** [Dashboard](assets/js/pages/dashboard.js#L618) menggunakan laporan piutang penuh untuk satu angka, halaman Piutang memakai jalur bertahap. Empat panel Dashboard menunggu panel terlama. Batas permintaan piutang penuh 45 detik, per halaman 35 detik. Ukur durasi, ukuran respons dan jumlah permintaan saat cache kosong, segar dan kedaluwarsa sebelum mempertimbangkan ringkasan khusus. Cocokkan nominal terhadap laporan lengkap.
- [x] **B7 · Sedang · Status koneksi.** [Pemeriksaan global](assets/js/app.js#L249) berjalan setiap 30 detik saat aktif, mundur hingga 5 menit setelah gagal dan dilewati saat tab tersembunyi. Pemulihan fokus dan Reconnect bisa beririsan dengan pemeriksaan berjalan. Timeout dan kegagalan jaringan juga menjadi Server Offline. Bedakan koneksi SID, Invoice dan Payroll. Uji perpindahan tab, putus dan pulih tanpa status lama menimpa hasil baru.

#### Bukti dan batas audit

- Node menjalankan 13 tes, semuanya lulus. Tes tersebut mencakup normalisasi Dashboard dan finalisasi Payroll.
- Chrome dengan API gagal tersimulasi pada lebar 390, 768 dan 1440 px. Sebelas menu menghasilkan 33 tampilan utama berisi, tanpa exception halaman yang tidak tertangani, aset lokal hilang atau luapan horizontal dokumen. Ini pemeriksaan awal tampilan, bukan bukti seluruh data benar.
- Simulasi fungsi terisolasi memakai respons, DOM dan penyimpanan tiruan untuk B1–B3 dan dua pembacaan pelanggan. Batas waktu klien SID dipercepat menjadi 20 ms hanya dalam simulasi. Pembacaan isi respons menggantung dibatalkan setelah satu permintaan. Skenario lainnya merupakan temuan kode yang perlu diuji lebih lanjut.
- Belum mengukur latensi jaringan nyata, kuota GAS, sesi admin aktif, pencetakan atau menyimulasikan gangguan pada server asli. Tidak ada pembayaran riil yang dinyatakan ganda. Jangan mengubah data historis berdasarkan simulasi ini.

### v1.3.0 — kandidat widget Dashboard

- [ ] Bandingkan omzet dan laba bulan berjalan dengan bulan sebelumnya.
- [ ] Tampilkan piutang dan hutang supplier yang jatuh tempo hari ini.
- [ ] Tinjau estimasi beban gaji mingguan dengan memperhatikan izin akses Payroll.
- [ ] Tinjau 10 pelanggan dengan penjualan terbesar, produk terlaris dan status server.

Periksa ketersediaan data dan beban API setiap widget. Tinjau rancangan visual bersama pemilik sebelum implementasi. Rincian v1.4.0 sampai v2.0.0 ditentukan menjelang setiap tahap.

### Cara menutup setiap tahap

1. Audit kode aktual dan catat temuan, prioritas, risiko serta kriteria penerimaan dalam Markdown.
2. Kerjakan satu tahap di `ui/ux-polish-v3`. Catat tautan commit, hasil uji dan batas verifikasi di [riwayat perubahan](docs/BRANCH_AND_CHANGELOG.md).
3. Tunggu review pemilik. Centang tahap yang disetujui di README sebelum melanjutkan.
4. Jalankan audit penutup dan regresi. Setelah persetujuan rilis, gabungkan ke `main`, buat tag, kembalikan sumber Pages ke `main` dengan folder `/ (root)` dan verifikasi deployment serta versi situs.

---

## 1. Tentang Proyek

Repository ini adalah bagian dari pengembangan sistem internal **TB Nusantara SID Retail**.

Tujuan utamanya adalah memisahkan **frontend/UI** dari **backend/business logic** tanpa mengganti SID Retail sebagai sumber data transaksi.

Arsitektur yang digunakan:

```text
                    TB NUSANTARA
                         |
                         v
                +------------------+
                |     FRONTEND     |
                |      GitHub      |
                |                  |
                | UI / UX          |
                | Dashboard        |
                | Piutang          |
                | Pelanggan*       |
                | Data Barang*     |
                +--------+---------+
                         |
                         | HTTPS / API
                         v
                +------------------+
                |     BACKEND      |
                | Google Apps      |
                | Script (GAS)     |
                |                  |
                | API Router       |
                | Business Logic   |
                | PDF Generator    |
                | Accounting Rule  |
                +--------+---------+
                         |
                         | SID API / SQL
                         v
                +------------------+
                |    SID RETAIL    |
                |                  |
                | Transaction Data |
                | Customer Data    |
                | Piutang          |
                | Inventory        |
                +------------------+

* modul berikutnya / belum menjadi milestone stable saat ini
```

**Prinsip utama:** frontend tidak mengakses database secara langsung. Frontend meminta data melalui backend API.

---

## 2. Production vs Development

Project ini menggunakan pemisahan yang tegas antara Production dan Development.

### Production

Production diperlakukan sebagai sistem yang sudah berjalan dan **frozen**.

```text
PRODUCTION
    |
    +-- FROZEN
    |
    +-- Tidak menjadi tempat eksperimen
    |
    +-- Perubahan hanya untuk bug fix yang benar-benar diperlukan
```

### Development

Development adalah tempat pengembangan dan pengujian:

```text
GitHub Frontend
       |
       +---- Development GAS
                    |
                    +---- SID Retail
```

Perubahan fitur baru harus diuji di Development terlebih dahulu.

---

## 3. Status Milestone 2026-10-02

Milestone ini menyatakan bahwa fondasi frontend/backend dan modul yang sudah diuji telah mencapai kondisi stabil.

### Sudah berhasil

- Frontend terpisah dari backend.
- Frontend dapat berjalan dari repository GitHub.
- Development Google Apps Script dapat menjadi API backend.
- API router Development berjalan.
- Koneksi backend ke SID Retail berhasil.
- Validasi konfigurasi Development berhasil.
- Data Piutang dapat diambil dari backend.
- Daftar pelanggan dengan piutang dapat ditampilkan.
- Detail piutang pelanggan dapat ditampilkan.
- Data tabungan pelanggan dapat diintegrasikan pada detail pelanggan.
- PDF Ringkasan Piutang tersedia.
- PDF seluruh detail piutang 6D.1 tersedia.
- PDF seluruh detail piutang 6D.2 tersedia.
- PDF Invoice tersedia.
- Transport PDF dari backend ke frontend sudah diperbaiki dan divalidasi.
- WhatsApp customer tersedia.
- Loading state dan feedback UI telah dipoles.
- Modal detail pelanggan telah diperbaiki.
- Piutang menggunakan caching **Stale-While-Revalidate (SWR)** di frontend.
- Production tidak digunakan sebagai tempat eksperimen untuk milestone ini.

### Yang dimaksud "Stable"

Stable berarti komponen yang termasuk milestone ini telah diuji dan dinyatakan layak menjadi fondasi pengembangan berikutnya.

Stable **bukan berarti seluruh aplikasi sudah selesai**.

---

## 4. Accounting Contract

SID Retail tetap menjadi sumber kebenaran transaksi.

Untuk laporan piutang:

```text
Total Invoice
= penjualan.jumlah

Saldo Hutang
= penjualan.piutang

Total Dibayar
= Total Invoice - Saldo Hutang
```

`itempiutang` digunakan sebagai **validation / cross-check**, bukan sebagai sumber utama untuk merekonstruksi saldo hutang pelanggan.

Prinsip ini harus dipertahankan pada:

- PDF Invoice
- PDF 6D.1
- PDF 6D.2
- Ringkasan Piutang
- WhatsApp Invoice
- Modul lain yang menggunakan informasi saldo transaksi

Jika diperlukan perubahan terhadap accounting logic, perubahan tersebut harus melalui audit dan pengujian terlebih dahulu.

---

## 5. Backend API

Backend Development menyediakan API terkontrol untuk frontend.

API V1 yang telah digunakan dalam milestone ini mencakup:

- `health`
- `validateConfig`
- `piutang`
- `customerPiutangDetail`
- `tabungan`
- `pdfRingkasanPiutang`
- `pdfSemuaDetailPiutang6D1`
- `pdfSemuaDetailPiutang6D2`
- `pdfInvoice`

Terdapat juga pengujian koneksi SID Retail melalui backend untuk memastikan jalur:

```text
Frontend
  -> GAS API
  -> SID API
  -> SQL / SID response
  -> GAS
  -> Frontend
```

berfungsi sebagaimana mestinya.

Frontend tidak diperbolehkan membuat query SQL langsung ke SID Retail.

---

## 6. PDF Architecture

PDF dibuat di backend dan dikirim ke frontend sebagai data yang dapat ditransport melalui API.

Komponen PDF yang telah diuji:

### PDF Invoice

Untuk satu transaksi/invoice.

### PDF Ringkasan Piutang

Untuk ringkasan piutang pelanggan.

### PDF 6D.1

Laporan detail piutang dengan jalur generator 6D.1 yang telah ditetapkan sebagai bagian dari backend stable.

### PDF 6D.2

Laporan detail piutang dengan accounting summary yang menggunakan:

```text
Total Invoice
Total Dibayar
Total Saldo Hutang
```

Transport PDF frontend telah diperkuat dengan validasi byte PDF sehingga masalah data PDF yang terpotong dapat dideteksi sebelum file digunakan.

---

## 7. WhatsApp

WhatsApp digunakan sebagai jalur komunikasi customer-facing.

Untuk informasi invoice, prinsip data mengikuti accounting contract:

```text
Total Invoice
Sudah Dibayar
Saldo Hutang
```

WhatsApp tidak boleh membuat perhitungan saldo sendiri yang bertentangan dengan data server.

---

## 8. Frontend Architecture

Struktur frontend saat ini:

```text
siddev/
├── index.html
├── README.md
└── assets/
    ├── css/
    │   ├── app.css
    │   └── ui-polish.css
    ├── img/
    │   └── .gitkeep
    └── js/
        ├── app.js
        ├── config.js
        ├── ui-polish.js
        ├── api/
        │   ├── client.js
        │   └── endpoints.js
        └── pages/
            ├── dashboard.js
            └── piutang.js
```

### Tanggung jawab

**`app.js`**

Routing halaman frontend.

**`api/client.js`**

Transport dan komunikasi HTTP dengan backend.

**`api/endpoints.js`**

Daftar endpoint yang digunakan frontend.

**`pages/piutang.js`**

UI, state, filtering, pagination, detail pelanggan, PDF action, dan WhatsApp action untuk modul Piutang.

**`ui-polish.js` / `ui-polish.css`**

Feedback visual, loading state, interaction, responsive behavior, modal, button state, dan polish UI.

---

## 9. Caching Piutang

Modul Piutang menggunakan pola:

**Stale-While-Revalidate (SWR)**

Cache disimpan di `sessionStorage`.

TTL saat ini:

```text
2 menit
```

Perilaku:

```text
                    Buka Piutang
                         |
              +----------+----------+
              |                     |
          Cache ada?            Cache tidak ada
              |                     |
        +-----+-----+               |
        |           |               |
      Fresh       Stale             |
      < 2 min     > 2 min            |
        |           |                |
        v           v                v
     Tampilkan   Tampilkan       Fetch backend
     langsung    cache           + tampilkan
                    |
                    v
             Background refresh
```

### Tujuan

- Mengurangi request backend berulang.
- Membuat perpindahan Dashboard → Piutang lebih cepat.
- Tetap memungkinkan data diperbarui.
- Menyediakan tombol **Refresh** untuk memaksa pengambilan data terbaru.

Cache adalah optimasi frontend. Cache tidak menjadi sumber kebenaran accounting.

Jika refresh background gagal tetapi cache tersedia, data terakhir tetap dapat ditampilkan.

---

## 9A. Dashboard Analytics V1

Dashboard Analytics V1 kini dikonsolidasikan menjadi satu file backend:

`code/Dashboard_Analytics_V1.gs`

File ini memuat dua kelompok fungsi:

### Analytics

- `getDashboardSalesDaily_V1()`
- `getDashboardSummary_V1()`
- `inspectDashboardProfitSource_V1()`
- `testDashboardAnalytics_V1()`

### Audit / Rekonsiliasi

- `testDashboardSalesMapping()`
- `testDashboardProfitMapping()`
- `testDashboardAnalyticsAudit()`
- `auditDashboardProfitSeptember_V1()`

Mapping Dashboard yang telah direkonsiliasi dengan SID Retail untuk September 2026:

```text
Omzet harian
    -> penjualan.jumlah

Laba bulanan
    -> SUM(labarugi.labarugi)
```

Grafik Laba POS September 2026 menghasilkan **Rp84.787.006,74**, sama dengan hasil `SUM(labarugi.labarugi)` pada periode yang sama.

Fungsi audit dipertahankan sebagai alat validasi dan tidak menjadi sumber business logic baru. Penggabungan file hanya merapikan organisasi source code; fungsi yang telah berhasil diuji tidak dihapus atau diubah perilakunya.

---

## 9B. Dashboard Sales View Roadmap (Planned)

Pengembangan berikutnya yang **direncanakan, tetapi belum menjadi pekerjaan aktif**, adalah memperluas grafik **Aktivitas Penjualan / Omzet** agar dapat melihat data pada beberapa tingkat waktu.

Konsep yang disimpan sebagai roadmap:

```text
Aktivitas Penjualan
        |
        +-- Harian
        |     +-- default: bulan berjalan
        |     +-- bulan sebelumnya / pilih bulan
        |
        +-- Bulanan
        |     +-- 3 bulan
        |     +-- 6 bulan
        |     +-- 12 bulan
        |
        +-- Tahunan
              +-- beberapa tahun
```

### Rencana backend

Fungsi yang sudah ada dan telah diuji:

- `getDashboardSalesDaily_V1()` — tetap menjadi sumber untuk tampilan harian.

Jika roadmap ini direalisasikan, pendekatan yang direncanakan adalah menambahkan fungsi terpisah:

- `getDashboardSalesMonthly_V1()`
- `getDashboardSalesYearly_V1()`

Beserta endpoint API yang sesuai.

**Fungsi `getDashboardSalesDaily_V1()` tidak perlu diganti.** Tampilan 3 bulan, 6 bulan, atau 12 bulan dapat menggunakan agregasi bulanan; tidak perlu membuat fungsi khusus untuk setiap jumlah bulan.

### Prinsip implementasi

- Tidak mengubah definisi omzet yang sudah diaudit.
- Tidak mengubah accounting logic.
- Tidak mengganggu Dashboard harian yang sudah stabil.
- Backend tetap menjadi tempat agregasi data.
- Frontend hanya memilih periode dan menampilkan hasil.
- Implementasi hanya dilakukan jika kebutuhan bisnisnya sudah jelas dan memang diperlukan.

Roadmap ini **belum merupakan commitment implementasi**. Untuk saat ini Dashboard yang sudah stabil tetap dipertahankan tanpa penambahan fungsi tersebut.

---

## 9B. Dashboard Architecture V1

Dashboard diperlakukan sebagai modul SPA yang memiliki state, cache, lifecycle, dan asynchronous request isolation sendiri.

### Data Dashboard

    Dashboard
       |
       +-- Omzet Harian
       |      |
       |      +-- penjualan.jumlah
       |      +-- jumlah transaksi
       |
       +-- Laba Bulanan
       |      |
       |      +-- SUM(labarugi.labarugi)
       |
       +-- Piutang Berjalan
              |
              +-- API Piutang V1

Frontend menggunakan endpoint:
- dashboardSalesDaily
- dashboardProfitMonthly
- dashboardSummary

Backend implementation berada di:
code/Dashboard_Analytics_V1.gs

Omzet harian menggunakan bulan yang sedang dipilih. Laba bulanan menggunakan rentang Januari sampai bulan terpilih pada tahun yang dipilih.

Grafik omzet harian memiliki hover/pointer interaction, vertical crosshair, focus point, tooltip tanggal, nilai omzet, dan jumlah transaksi. Chart dibangun di frontend tanpa library chart eksternal.

---

## 9C. Dashboard Cache

Dashboard menggunakan cache sessionStorage dengan TTL 5 menit.

Cache disimpan per periode:

    sidretail:dashboard:v1:YYYY-MM

Contoh:

    sidretail:dashboard:v1:2026-09

Perilaku:

    Masuk Dashboard
           |
           v
       Ada cache?
        /       \
      Tidak      Ya
       |          |
       |       Umur < 5 menit?
       |        /        \
       |      Ya          Tidak
       |       |            |
       |   Render cepat   Render cache
       |                  + refresh
       v
    Fetch backend
       |
       v
    Render + cache

Tombol Refresh selalu memaksa request backend terbaru.

Cache tidak pernah menjadi source of truth. Ia hanya mempercepat UX dan mengurangi request berulang.

---

## 9D. SPA Lifecycle dan Stale Request Protection

Aplikasi menggunakan satu #page-content sebagai mount point untuk halaman.

Karena request backend bersifat asynchronous, request dari halaman lama dapat selesai setelah user sudah pindah halaman.

Contoh masalah yang pernah terjadi:

    Piutang dibuka
          |
          +---- api.piutang() berjalan
          |
          v
    User pindah ke Dashboard
          |
          v
    DOM Piutang sudah dihancurkan
          |
          v
    Request Piutang selesai
          |
          v
    Kode lama mencoba:
    #sum-customers.textContent = ...
          |
          X
    Cannot set properties of null

### Solusi

Setiap mount Piutang mendapatkan mount ID.

Sebelum hasil asynchronous request digunakan, frontend memeriksa apakah request tersebut masih berasal dari halaman yang aktif.

Konsep:

    const mountId = piutangMountId;

    const result = await api.piutang();

    if (!isPiutangMounted(mountId)) return;

Dengan demikian request lama tidak boleh memodifikasi DOM halaman baru.

Dashboard juga memiliki dashboardIsMounted() dan helper setDashboardText(selector, value) untuk mencegah akses langsung ke elemen DOM yang sudah tidak tersedia.

### Lifecycle rule

    Async request
         |
         v
    Apakah halaman masih aktif?
         |
       +---+---+
       |       |
      Ya     Tidak
       |       |
       v       v
    Render   Ignore

Ini adalah bagian arsitektur SPA, bukan sekadar workaround error.

---

## 9E. Route Isolation

Routing frontend dikendalikan oleh app.js.

Route saat ini:

    #dashboard
    #piutang
    #pelanggan
    #barang
    #kalkulator

Setiap route memiliki renderer sendiri:

    #dashboard  -> renderDashboardPage()
    #piutang    -> renderPiutangPage()
    #pelanggan  -> coming soon
    #barang     -> coming soon
    #kalkulator -> coming soon

Halaman yang belum aktif tidak menjalankan request Dashboard atau Piutang.

Module halaman tidak boleh menganggap DOM halaman lain masih tersedia.

Untuk operasi DOM asynchronous, gunakan null guard. Untuk request yang lebih kompleks, gunakan mount/lifecycle guard.

---

## 9F. Piutang Cache + Refresh Architecture

Piutang menggunakan SWR dengan TTL 2 menit.

### Automatic/background refresh

    Cache stale
       |
       +-- tampilkan cache
       |
       +-- request backend di background
       |
       +-- berhasil -> update
       |
       +-- gagal -> pertahankan data lama + toast

### Manual Refresh

Tombol Refresh selalu meminta data terbaru dari backend.

Data lama tetap dipertahankan selama proses refresh sehingga UI tidak perlu kembali kosong.

---

## 9G. Prinsip Asynchronous UI

Semua halaman yang melakukan request asynchronous harus mempertimbangkan:

1. Request masih berjalan.
2. User berpindah halaman.
3. Request selesai setelah DOM berubah.

Pattern:

    START REQUEST
         |
         v
    REQUEST RUNNING
         |
         +---- route berubah ----> OLD REQUEST
         |                            |
         |                            v
         |                       IGNORE RESULT
         |
         v
    REQUEST SELESAI
         |
         v
    CHECK MOUNT
         |
         v
       RENDER

Tujuannya mencegah:
- Cannot set properties of null
- stale data masuk ke halaman lain
- loading state halaman lama memengaruhi halaman baru
- response lama menimpa state baru

---

## 9H. Frontend State vs Backend Source of Truth

Frontend mempunyai state sementara seperti dashboardState, state Piutang, sessionStorage cache, loading state, filter state, dan pagination state.

Semua state tersebut bukan sumber kebenaran transaksi.

    SID Retail
        |
        | source of truth
        v
    GAS Backend
        |
        | API contract
        v
    Frontend State
        |
        v
    UI / Cache

Jika cache dan server berbeda, server tetap menjadi referensi utama.

---

## 9I. Riwayat Perbaikan Frontend Penting

| Masalah | Solusi |
|---|---|
| Dashboard tampil pada route lain | Route isolation di app.js |
| Response Dashboard terlambat menyentuh halaman lain | Dashboard mount guard |
| textContent Dashboard pada elemen yang sudah hilang | Safe DOM setter |
| Piutang selalu request ulang | SWR cache |
| Refresh Piutang tidak selalu memaksa request | Manual refresh path |
| Loading spinner tidak terlihat/berputar | Dedicated spinner CSS |
| Icon action tampil sebagai karakter kotak | Inline SVG |
| Modal detail tertutup ketika backdrop diklik | Close hanya melalui tombol |
| Loading detail tidak berputar | Dedicated detail spinner |
| Request Piutang lama menyentuh Dashboard setelah route berubah | Piutang mount ID / stale request guard |

Perbaikan terakhir untuk stale Piutang request:

    0d2390f742a583642f40419ce25b0f5c28cc3c52

Commit:

    fix: isolate stale piutang requests across routes

---

## 9J. Development Pattern yang Sekarang Dipakai

Untuk membuat halaman baru:

    1. Route
       |
    2. Page renderer
       |
    3. Page state
       |
    4. API endpoint
       |
    5. Loading state
       |
    6. Async request
       |
    7. Mount/lifecycle guard
       |
    8. Render result
       |
    9. Error state
       |
    10. Cache bila diperlukan

Jangan langsung membuat pola request asynchronous yang mengasumsikan elemen DOM pasti masih ada setelah await.

---

## 9K. Responsive UI Foundation V1

Responsive behavior menggunakan **DOM dan route yang sama** untuk desktop dan mobile. Tidak dibuat aplikasi mobile terpisah.

### Desktop

Sidebar bersifat persistent:

    Sidebar
       |
       +---- App Shell
                |
                +---- Topbar
                +---- Page Content

### Mobile

Sidebar berubah menjadi **off-canvas navigation drawer**:

    Mobile Topbar
       |
       +-- Menu button
       |
       v
    Navigation Drawer
       |
       +-- Dashboard
       +-- Pelanggan
       +-- Piutang
       +-- Data Barang
       +-- Kalkulator

Drawer dapat ditutup melalui:
- tombol X,
- overlay,
- pemilihan menu,
- tombol Escape.

### Prinsip responsive

Responsive bukan sekadar mengecilkan ukuran desktop.

Yang berubah pada mobile adalah **interaction model**, sementara halaman, route, state, dan API tetap sama.

    Desktop
    Persistent Sidebar
          |
          v
       Content

    Mobile
    Menu Button
          |
          v
    Temporary Drawer
          |
          v
       Content

### Komponen yang sudah dipersiapkan

- mobile navigation drawer,
- mobile topbar,
- touch-friendly navigation,
- responsive KPI cards,
- responsive Dashboard controls,
- responsive Dashboard charts,
- responsive Piutang cards,
- responsive modal,
- responsive search/filter,
- touch target minimum sekitar 44px pada kontrol utama,
- pencegahan horizontal overflow pada app shell,
- reduced-motion support.

### Prinsip kompatibilitas

Perubahan responsive tidak mengubah:

- API contract,
- accounting logic,
- PDF generation,
- WhatsApp behavior,
- Piutang caching,
- Dashboard caching,
- route architecture,
- backend GAS.

Responsive layer hanya mengubah presentasi dan interaction shell.

---

## 9L. Deployment dan Custom Domain

Frontend pada GitHub Pages telah dikonfigurasi menggunakan **custom domain**:

```text
admin.tbnusantara.com
```

Domain tersebut digunakan sebagai alamat akses frontend/admin SID Retail yang dipublikasikan melalui GitHub Pages.

Arsitektur deployment:

```text
User / Browser
      |
      v
admin.tbnusantara.com
      |
      v
GitHub Pages
      |
      v
Frontend SID Retail
      |
      | HTTPS / API
      v
Development GAS Backend
      |
      v
SID Retail API / POS Server
```

### Prinsip

- Custom domain merupakan alamat publik untuk frontend.
- GitHub Pages berfungsi sebagai host frontend/static application.
- Custom domain tidak menggantikan backend GAS.
- Frontend tetap berkomunikasi dengan backend melalui API.
- Perubahan domain/hosting tidak boleh mengubah accounting logic atau source of truth.
- Konfigurasi domain harus dipisahkan dari credential dan secret backend.

### Status

```text
Custom domain
    admin.tbnusantara.com
          |
          v
      GitHub Pages
          |
          v
   SID Retail Frontend
```

**Status: sudah dikonfigurasi dan digunakan.**


---

## Audit arsitektur Payroll

**Acuan** — branch `ui/ux-polish-v3`, setelah [perubahan slip TM-U220B](https://github.com/klungdingbrag/siddev/commit/c1240d778a1eb14efa9e34a7533d357da6df0d3b). Audit statis terhadap source GitHub. Versi GAS yang terpasang, data riil dan hasil cetak fisik belum diverifikasi dalam audit ini.

**Navigasi** — [Peta kode](#peta-kode-payroll) · [Tombol](#tombol-dan-interaksi-payroll) · [Cache](#cache-dan-sinkronisasi-payroll) · [Data dan perhitungan](#data-dan-perhitungan-payroll) · [Temuan](#temuan-audit-payroll) · [Checklist](#checklist-pengembangan-payroll)

### Peta kode Payroll

Payroll memiliki proyek GAS dan Spreadsheet tersendiri. UI berbagi navigasi dengan SID Retail. Permintaan Payroll tidak melewati API POS atau GAS Invoice.

| Lokasi | Tanggung jawab dan titik masuk |
|---|---|
| [index.html](index.html) → [app.js](assets/js/app.js) | Memuat CSS dan modul utama. Menu Absensi & Penggajian mengarah ke `#payroll`, lalu router memanggil `renderPayrollPage()`. |
| [payroll.js](assets/js/pages/payroll.js) | State modul, login, shell, tab, pemuatan data, form, peristiwa tombol, rekap, WhatsApp dan cetak. |
| [payroll-client.js](assets/js/api/payroll-client.js) | HTML login, URL deployment, sesi dan pemetaan metode `payrollApi` ke action GAS. |
| [payroll.css](assets/css/payroll.css) | Tata letak, tabel, fokus, animasi, breakpoint dan aturan cetak. Periksa juga aturan global dari app, ui-polish dan invoice. |
| [Code.gs](code-payroll/Code.gs) | `doGet`, `doPost`, autentikasi, `payrollDispatch_`, validasi, perhitungan, penyimpanan dan audit. |
| [Setup.gs](code-payroll/Setup.gs) | Skema tab, pemilihan Spreadsheet, setup dan reset admin. |
| [Rancangan](docs/EMPLOYEE_ATTENDANCE_PAYROLL_PLAN.md) · [Riwayat](docs/BRANCH_AND_CHANGELOG.md) | Keputusan awal dan perubahan per commit. Gunakan jalur aktif di bawah saat mengubah tampilan. |

```text
#payroll → renderPayrollPage()
  tanpa sesi → renderPayrollLogin() → submit → payrollApi.login()
  dengan sesi → renderShell() → loadView() → renderCurrentView()
    attendance → showAttendance() → absensi + penyesuaian + rekap + slip
    employees  → showEmployees()  → profil + daftar karyawan
  akses data → payrollApi → post() → doPost → pemeriksaan sesi
             → payrollDispatch_ → Sheets → JSON → cache → tampilan
```

Rekap aktif berada di `showAttendance()`. `getPayrollDetail` tersedia di GAS.

### Tombol dan interaksi Payroll

`renderShell()` membuat kontrol atas. `showAttendance()` dan `showEmployees()` mengganti isi `#payroll-workspace` dengan `innerHTML`, kemudian memasang listener pada elemen baru. `bindPayrollEvent()` mencatat elemen yang hilang di console dan melewati pemasangan listener. Tombol berulang memakai `querySelectorAll` dan atribut `data-*`. Saat menambah kontrol, pasang listener setelah markup terbentuk dan pastikan ID unik. Jangan menyimpan referensi elemen lama setelah render ulang.

| Kontrol atau selector | Mekanisme | Dampak dan batas |
|---|---|---|
| Masuk · `#payroll-login-form` | Submit termasuk Enter, cegah submit ganda, panggil `login`. | Spinner selama permintaan. Gagal memulihkan tombol dan menampilkan pesan. Berhasil membuka shell. |
| Keluar · `[data-logout]` | Animasi, bersihkan cache, panggil `logout`, hapus sesi lokal. | Kembali ke login. Jika jaringan gagal saat logout, sesi server mungkin masih berlaku sampai kedaluwarsa. |
| Refresh data · `[data-refresh-current]` | Di atas heading. Bandingkan input dengan `attendanceBaseline`, lalu `loadView(root, {force:true, ...})`. | Menolak refresh manual bila absensi berubah. Tombol terkunci selama permintaan, pulih melalui `finally`. Coba lagi memakai `[data-retry]` saat gagal tanpa cache. |
| Tab · `[data-view]` | Ubah `view` dan panggil kembali `renderPayrollPage()`. | Membuat ulang shell. Perhatikan input yang belum disimpan. |
| Tanggal · `#payroll-period-picker`, `[data-day]` | Ubah `selectedDate`, lalu `loadView`. | Minggu lalu/depan menggeser tujuh hari, Minggu ini memilih hari ini. |
| Cari karyawan · `#attendance-search`, `#employee-search` | Filter lokal dengan menyembunyikan baris. | Tandai hanya hasil terlihat. Simpan tetap mencakup seluruh daftar dengan konfirmasi jika ada baris tersembunyi. |
| Penuh / ½ hari · `.att-full`, `.att-half` | Saling menonaktifkan centang. `updateAttendanceRow()` memperbarui status, jam dan estimasi lokal. | Belum dicatat berbeda dari tidak hadir. Jam hanya aktif untuk kehadiran yang dapat diedit. |
| Tandai semua hadir · `#mark-all-present` | Mengubah baris yang terlihat menjadi hadir penuh di browser. | Belum ada penulisan sampai Simpan absensi. |
| Simpan absensi · `#save-attendance` | Konfirmasi baris baru tanpa centang. Kirim tanggal, baris berubah atau belum tercatat serta nilai awal `original` melalui `saveAttendanceChecked`. | Status `FULL_DAY`, `HALF_DAY` atau `ABSENT`. Maksimal 200 entri per request. Detail sinkronisasi di bawah. |
| Karyawan Baru / Edit / Simpan | `#emp-clear` mereset form, `[data-edit]` mengisi form, submit `#employee-form` memanggil `saveEmployee`. | Tanpa ID membuat profil, dengan ID memperbarui. Form mengirim status ACTIVE. |
| Nonaktifkan · `[data-deactivate]` | Konfirmasi lalu `deactivateEmployee`. | Riwayat dipertahankan. Periksa rentang tanggal aktif. |
| Bonus dan kasbon | Edit langsung pada daftar karyawan. `savePayrollAdjustments` mengirim baris berubah beserta `original`. | Periksa konflik sebelum menyimpan ulang. |
| Finalisasi gaji · `#payroll-finalize` | Konfirmasi rekap lalu `finalize` → `finalizePayrollChecked` dengan `reviewVersion`. Jika versi berbeda, refresh dan tinjau ulang. | GAS memeriksa kebijakan, kelengkapan absensi, status review, karyawan dan periode. Setelah final, absensi serta penyesuaian terkunci. |
| Catat pembayaran · `[data-pay]` | Konfirmasi nominal penuh, pilih CASH atau BANK_TRANSFER. `recordPayment` → `recordPayrollPayment`. | Mencatat pembayaran yang sudah dilakukan. GAS menolak duplikat, nominal berbeda dan periode belum final. Tidak memindahkan uang. |
| WhatsApp · `[data-share-slip]` | `slipLines()` → `shareSlipWhatsApp()` → wa.me dengan teks terenkode. | Membuka pilihan penerima. Periksa penerima dan isi gaji sebelum mengirim. |
| Cetak per baris / pilihan | `[data-print-slip]` atau `#payroll-print-selected` → `printPayrollSlip`. | Slip final. Pilihan karyawan dan lebar kertas memperbarui pratinjau lokal. |
| Ringkasan PDF · `#payroll-export-summary-pdf` | `printPayrollSummary()` membuat tabel A4 landscape dengan status periode. | Dialog cetak browser, termasuk untuk draf. |

**Pola animasi.** Masuk, Simpan penyesuaian dan Simpan absensi memakai `.payroll-save-spinner` dengan status `.is-loading` atau `.is-saving`. Refresh dan Keluar memakai ikon SVG serta `.loading`. Saat mengembangkan tombol, ikuti durasi Promise, gunakan `disabled`, `aria-busy`, label yang jelas dan `prefers-reduced-motion`. Pulihkan kontrol saat gagal. Konfirmasi pengguna dan pengunci di server tetap diperlukan untuk aksi sensitif.

### Cache dan sinkronisasi Payroll

- Cache memori `payrollViewCache` berupa Map dengan kunci `employees:all` dan `attendance-week:YYYY-MM-DD` untuk hari Minggu. Masa segar 120 detik. Data hilang saat reload penuh. Token sesi berada terpisah di sessionStorage.
- `fetchCurrentView()` mengambil `listEmployees(true)` untuk tab karyawan. Untuk periode, `getAttendanceWeek` dan `getPayrollSummary` berjalan paralel. Hanya error `ACTION_NOT_ALLOWED` memicu tujuh panggilan harian `getAttendance`. Hasil dipetakan menurut tanggal.
- Cache segar langsung digunakan. Cache lama dapat tampil sambil diperbarui. Tanpa cache, tampil indikator pemuatan. Gagal dengan cache mempertahankan data lama dan waktu terakhir. Jika sesi berakhir, hapus sesi dan cache.
- `payrollCacheRevision` dan pengecekan kunci menyaring respons lama. Setelah simpan absensi berhasil, cache dikosongkan, revisi dinaikkan, satu notifikasi sukses tampil sekitar empat detik. `refreshAfterAttendanceSave()` membaca ulang di latar belakang. Tanggal, snapshot input dan kondisi tombol diperiksa sebelum render. Jika pembacaan gagal, bedakan dari kegagalan penyimpanan.
- Perubahan profil, penyesuaian, finalisasi dan pembayaran umumnya memakai `clearPayrollCache()` lalu `loadView()`. Jangan melakukan retry otomatis atas operasi tulis setelah timeout. Periksa hasil di server lebih dahulu.

### Data dan perhitungan Payroll

**Koneksi.** `GET health` hanya memastikan Web App menjawab. Untuk memeriksa akses Spreadsheet, gunakan login dan pembacaan daftar karyawan. Klien mengirim JSON melalui POST `text/plain;charset=utf-8`, tanpa cache HTTP, dengan AbortController 30 detik. Respons sukses berisi `success: true, data`. Gagal berisi `success: false, code, message`. Token sesi dikirim dalam body untuk action data. Jangan menyertakan token, sandi atau informasi gaji dalam log dan commit.

**Sesi.** Login dibatasi lima kegagalan dengan jendela 900 detik. Sesi maksimal 600 detik. GAS memvalidasi sesi untuk action data. Klien menangani `SESSION_EXPIRED` dan `SESSION_REQUIRED`. `setupPayrollAuth()` menggunakan properti sementara `PAYROLL_INITIAL_PASSWORD`. `resetPayrollAdminPassword()` adalah operasi manual pemilik yang membatalkan sesi aktif. Jangan menjalankannya untuk pengujian rutin.

**Penyimpanan.** `payrollGetSpreadsheet_()` memakai `PAYROLL_SPREADSHEET_ID` atau Spreadsheet aktif jika properti kosong. Cocokkan tujuan sebelum setup. `setupPayrollSheets()` untuk inisialisasi. `payrollReadySpreadsheet_()` memeriksa urutan dan jumlah header seluruh tab. Perubahan satu header dapat memengaruhi pembacaan modul lain.

| Tab | Isi dan relasi |
|---|---|
| PayrollEmployees | Profil dan upah harian menurut employee_id, tanggal mulai dan berakhir. |
| PayrollAttendance | Satu catatan logis per tanggal dan karyawan. Penulisan memakai attendance_id. |
| PayrollAdjustments | Bonus, kasbon baru dan catatan per week_start dan employee_id. |
| PayrollPeriods | Periode Minggu–Sabtu. Status DRAFT → FINALIZED → PAID. |
| PayrollDetails | Rincian final per karyawan dan periode. Menjadi acuan gaji final dan saldo kasbon berikutnya. |
| PayrollPayments | Nominal, tanggal dan metode pembayaran. Periode menjadi PAID setelah seluruh rincian tercatat dibayar. |
| PayrollAuditLog | Jejak aksi admin. Gunakan untuk menelusuri perubahan bersama catatan sumber. |

**Perhitungan di GAS.** `payrollBuildSummary_()` menghitung draf. `payrollBuildFinalizedSummary_()` membaca rincian final. Estimasi per baris di browser perlu diuji berpasangan dengan hasil GAS.

- Upah pokok = upah harian × (hari penuh + 0,5 × hari setengah). Hari tanpa catatan menghambat finalisasi. ABSENT bernilai nol dan tidak boleh menyertakan jam lembur atau terlambat.
- Jam dalam kelipatan 0,25. Batas input harian terlambat 8 jam dan lembur 24 jam. Pertahankan pecahan jam. `payrollMoney_` hanya untuk nominal rupiah.
- Pendapatan kotor = upah pokok + jam lembur × Rp20.000 + bonus. Potongan terlambat = jam terlambat × Rp10.000.
- Kasbon jatuh tempo = saldo penutup rincian final sebelumnya + kasbon baru. `PAYROLL_MAX_DEDUCTION_PERCENT` berupa pecahan 0 sampai 1. Periksa kebijakan dan hasil review sebelum finalisasi. Potongan kasbon dibatasi sisa pendapatan dan ruang potongan setelah keterlambatan. Sisanya dibawa ke periode berikutnya.
- Gaji bersih = maksimum antara nol dan pendapatan kotor dikurangi keterlambatan serta kasbon yang dipotong.

**Cetak.** `renderPayrollReceipt()` dipakai pratinjau dan cetak. `printPayrollSlip()` mengukur salinan tersembunyi untuk tinggi halaman, membuat aturan sementara `@page payroll-slip`, lalu membersihkan elemen pada `afterprint`. Pilihan rol 76 / 69,5 / 57,5 mm memiliki lebar isi rancangan 60 / 53,5 / 43,5 mm. Periksa ukuran driver dan skala 100%. Jalur ini menggunakan `window.print()`. ESC/POS langsung belum diterapkan. Uji juga A4 Invoice dan ringkasan setelah mengubah aturan halaman.

### Temuan audit Payroll

Tabel di bawah merekam kondisi awal. Centang setiap tahap hanya setelah review pengguna, lalu lanjutkan sesuai urutan.

- [x] 1. Penyimpanan sebagian — pengguna telah menyalin Code.gs, menambahkan layanan Sheets dan melaporkan hasil normal.
- [x] 2. Cakupan Tandai semua dan Simpan saat pencarian aktif — pengguna meninjau dan melaporkan hasil normal.
- [x] 3. Perlindungan input saat navigasi — disetujui pengguna.
- [x] 4. Validasi respons kosong atau tidak lengkap — disetujui pengguna.
- [ ] 5. Pertahankan catatan bonus dan kasbon — implementasi selesai, menunggu review pengguna.
- [ ] 5B. Sinkronisasi setelah penyimpanan — implementasi selesai, menunggu review pengguna.
- [x] 5C. Tabel bonus dan kasbon mingguan — pengguna mengonfirmasi pembaruan GAS, deployment dan hasil berhasil.
- [x] 6A. Catat Bayar dan rekonsiliasi — deployment dan diagnostik dikonfirmasi. Pembayaran riil berikutnya tetap dipantau.
- [x] 6B. Permintaan bersamaan — pengguna meninjau dan melaporkan hasil normal.
- [x] 6C. Siklus sesi — pengguna meninjau dan melaporkan hasil normal.
- [x] 6D. Perlindungan konflik absensi terpasang. Pengguna mengonfirmasi build dan meminta tahap berikutnya. Uji dua tab masih terpisah.

- [x] 7A. Kesinambungan saldo kasbon — deployment dan review normal dikonfirmasi pengguna.

- [x] 7B. Optimasi Spreadsheet dan tanggal — deployment dan review pengguna normal.

- [x] 8A. Konsistensi PDF, slip dan WhatsApp — review pengguna normal.
- [x] 8B. Perapihan kode dan konsistensi tarif — pengguna melaporkan hasil review normal.

#### Tahap 9A — verifikasi sebelum finalisasi

- [x] GAS memberi versi konten draf dan versi absensi mingguan. Klien memeriksa kesesuaian dua pembacaan dan menolak konfirmasi jika ada edit, pembaruan aktif atau gagal, cache kedaluwarsa, atau versi hilang.
- [x] Saat finalisasi, GAS menghitung ulang versi di dalam kunci skrip. Versi mencakup periode, daftar karyawan, rincian harian, tarif, kebijakan, penyesuaian dan hasil per karyawan. Perbedaan membatalkan seluruh finalisasi sebelum batch. Kunci berlaku untuk penulisan lewat proyek GAS yang sama, bukan edit manual langsung di Sheets.
- [x] Sembilan uji Node lulus menggunakan GAS dan penyimpanan tiruan termasuk kasus jumlah total tetap. Jalankan `node --test tests/payroll-finalization.test.cjs`. Simulasi terpisah memeriksa tombol, status refresh, konflik dan larangan mencoba ulang sebelum refresh.
- [x] Deployment dan review 9A dikonfirmasi pengguna. Health check menunjukkan `payroll-finalize-v9a`, hasil tinjauan normal.

Commit GAS `89b9133`, tes `8963da3`, klien `5af8f8f`, UI `45af8f8`, cache `99a818e` dan `65f1709`. Merge masih menunggu verifikasi rilis.

#### Tahap 9B — dokumentasi Payroll

- [x] Sesuaikan [panduan backend](code-payroll/README.md) dengan konfigurasi Sheets v4, versi deployment, kontrak absensi, penyesuaian dan finalisasi. Commit panduan `8bd3b3d`.
- [x] Perbarui peta interaksi di README. Tidak ada perubahan runtime, Spreadsheet atau deployment.
- [x] Review pengguna 9B selesai. Pengguna mengonfirmasi hasil normal.
- [x] 9C — pengguna meninjau dan mengonfirmasi hasil normal. Rincian pengujian khusus yang belum dilaporkan terpisah tetap menjadi catatan pemantauan.
- [x] 9D — rilis stabil [v1.2.0](https://github.com/klungdingbrag/siddev/tree/v1.2.0) selesai. Tag dan `main` saat rilis terverifikasi pada [04f4808](https://github.com/klungdingbrag/siddev/commit/04f480814109c8cf3842f06bb7f4e8b0ab585578). GAS Payroll tetap `payroll-finalize-v9a`.

Pemilik mengonfirmasi pengaturan GitHub Pages ke `main` / `(root)`. Berkas `index.html`, `assets/js/app.js` dan `assets/js/config.js` di [situs produksi](https://admin.tbnusantara.com/) identik dengan commit rilis. Pengembangan berlanjut di `ui/ux-polish-v3`. Lihat [catatan rilis](docs/BRANCH_AND_CHANGELOG.md) untuk acuan pemulihan.

#### Tahap 9C — hasil regresi dan batas verifikasi

Acuan `ui/ux-polish-v3` pada [75d87aa](https://github.com/klungdingbrag/siddev/commit/75d87aa14737e1d0a3b2d9b485eac454027a1d8a). Pengujian lokal tanpa kredensial atau permintaan ke layanan produksi.

- [x] Node 24.22.3, `node --test` lulus 13/13 (4 normalisasi Dashboard dan 9 finalisasi Payroll). `node --check` lulus untuk 22 file JS di assets/js.
- [x] Chrome dengan respons API gagal yang disimulasikan. Buka Dashboard lalu navigasikan seluruh menu pada lebar 390, 768 dan 1440 px dengan tinggi 900 px. Semua 33 kombinasi menampilkan isi utama, tanpa exception halaman yang tidak tertangani, aset lokal hilang atau luapan horizontal dokumen. Pengujian ini tidak memeriksa isi tiap tabel atau kebenaran data langsung.
- [x] Menu yang diperiksa meliputi Dashboard, Pelanggan, Tabungan Pelanggan, Piutang, Hutang Supplier, Invoice, Price List Nippon, Bonus Tukang, Payroll, Barang dan Kalkulator.
- [x] Login Payroll dengan respons gagal yang ditunda di tiga lebar layar. Tombol terkunci, spinner aktif melalui Web Animations, pesan kesalahan muncul dan tombol kembali aktif.

**Pemantauan lanjutan 9C** — catat hasil atau pengecualian yang disetujui secara terpisah. Gunakan [checklist regresi](docs/REGRESSION_CHECKLIST.md) untuk alur aplikasi lainnya.

- [ ] 5 dan 5B — pada data uji, pastikan catatan bonus/kasbon tetap ada setelah edit nominal dan buka ulang. Simpan absensi, periksa notifikasi tunggal, tanggal tetap dan hasil setelah refresh.
- [ ] 6D — pada dua tab dengan draf uji yang sama, pastikan perubahan kedua pada baris yang sama ditolak dan perubahan karyawan berbeda tetap aman.
- [ ] Setelah login, periksa tabel di layar sempit, rekap, pratinjau PDF, WhatsApp tanpa mengirim, dan keterbacaan serta batas kiri slip cetak fisik TM-U220B.
- [ ] 6A — pantau pembayaran sebenarnya berikutnya tanpa membuat transaksi fiktif. Cocokkan status dan nominal setelah refresh.
- [ ] Tinjau pemuatan data nyata dan fungsi utama halaman lain sesuai checklist. Hasil lokal tidak memvalidasi koneksi GAS, POS atau printer.

#### Audit penutup Payroll sebelum merge ke main

**Catatan sebelum 9A.** Konflik finalisasi sudah ditangani di tahap 9A. Review pengguna 8B tetap selesai. Audit ini tidak mengubah kode aplikasi, deployment atau versi rilis.

Acuan [a2c2247](https://github.com/klungdingbrag/siddev/commit/a2c22478649a98092c6f1ceb51a3a2f05f912da9) dibanding [main f59e930](https://github.com/klungdingbrag/siddev/commit/f59e930c3ba56750faba86be57aae16c5162b100). Saat pemeriksaan, branch pengembangan unggul 318 commit, tertinggal 0, 15 file berbeda. Riwayat memungkinkan fast-forward jika main tetap sama. Periksa ulang sebelum merge. Perubahan bersama mencakup navigasi dan penjagaan rute Payroll di app.js, label versi di config.js dan pemuatan aset di index.html. Tidak ada perubahan di GAS SID Retail, GAS Invoice atau Android dalam perbandingan ini.

**P1 — finalisasi draf yang sudah berubah.** Tombol finalisasi memeriksa edit lokal dan sebagian status cache. Klien mengirim weekStart tanpa bukti versi rekap yang telah ditinjau. GAS membangun ulang rekap di dalam kunci skrip dan menyimpan hasil terbaru. Kunci tersebut tidak mencakup selang waktu antara pengguna membaca dan mengonfirmasi. Tidak ada bukti bahwa perbedaan berikut terjadi pada data produksi.

| Simulasi dua admin | Karyawan A | Karyawan B | Total |
|---|---:|---:|---:|
| Dilihat admin pertama | 503.000 | 503.006 | 1.006.006 |
| Difinalisasi setelah perubahan bonus admin kedua | 508.000 | 498.006 | 1.006.006 |

Tindak lanjut audit sebelum rilis (lihat hasil 9A di atas):

- [x] Ikat konfirmasi ke versi rekap yang tampil. Bandingkan kembali di GAS di dalam kunci sebelum penulisan, termasuk daftar karyawan, kehadiran, tarif, bonus, kasbon, potongan dan gaji bersih per orang. Total saja tidak cukup.
- [x] Jika versi berbeda atau tidak tersedia, tolak tanpa menulis dan minta refresh serta tinjauan ulang. Cegah finalisasi saat refresh belum selesai, gagal, atau tampilan tertinggal dari cache. Uji dua admin dengan total sama serta kasus normal tanpa perubahan.
- [x] Selaraskan panduan code-payroll/README.md dengan aksi saveAttendanceChecked, savePayrollAdjustments, layanan Sheets dan versi deployment aktif. Label frontend v1.2.0 ditetapkan pada 9D.
- [x] Pengecualian dicatat pada 9C. Masih perlu verifikasi untuk 5/5B, uji dua tab 6D, layar sempit dan cetak fisik TM-U220B. Pantau pembayaran riil berikutnya sesuai 6A tanpa transaksi fiktif.

**Cakupan verifikasi.** Pemeriksaan statis lima file JS dan tiga file GAS, tujuh simbol impor antarmodul yang berubah, 13 nama aksi klien dikenali GAS. Simulasi lokal memeriksa finalisasi, kesinambungan kasbon, deteksi data tiruan tidak konsisten, PDF, slip dan WhatsApp. GitHub tidak melaporkan workflow run atau status CI untuk commit acuan. Belum ada pengujian ulang langsung di situs, printer atau Spreadsheet produksi pada audit penutup ini.

#### Tahap 8B — estimasi upah dan tabel penyesuaian

Frontend menggunakan `summary.rates` dari GAS untuk tarif draf, interval jam, label dan estimasi harian. Tarif draf yang tidak lengkap ditolak sebelum cache diganti. Untuk periode final, estimasi menggunakan upah harian tersimpan dan rasio nominal terhadap jumlah jam final per karyawan. Jika riwayat tidak mendukung estimasi, tampil tanda pisah. Nilai final dan rumus GAS tetap. Renderer lokal `showSummary` yang tidak lagi dipanggil sudah dihapus. Jalur cetak dan WhatsApp tahap 8A tetap.

Pada browser dengan dukungan container queries, panel bonus/kasbon di bawah 710 px menata isian per karyawan, dengan satu kolom pada lebar paling banyak 300 px. Aturan dibatasi ke media layar.

- [x] Simulasi 360 kombinasi tarif standar, upah, hadir penuh atau setengah hari dan jam pecahan cocok dengan versi sebelumnya. Uji tarif draf alternatif, pencarian dengan perubahan tersembunyi dan tombol simpan serta regresi keluaran 8A lulus dengan data tiruan.
- [x] Review umum 8B dikonfirmasi pengguna. Uji layar sempit dan cetak fisik TM-U220B belum dikonfirmasi secara terpisah.

Persetujuan 8A `c2ea0f8`. Kode `7b9a5e4`, CSS `0a68588`, cache `8efa185` dan `ece5ec2`. GAS tetap `payroll-calendar-v7b`.

#### Tahap 8A — pemeriksaan sebelum cetak dan berbagi

Frontend memeriksa sesi, periode, perubahan lokal, konflik, proses simpan dan sinkronisasi, kegagalan refresh serta kecocokan rekap yang tampil dengan cache. Jika cache berumur 120 detik atau lebih, klik Refresh data lebih dulu. Pemeriksaan memakai hasil sinkronisasi terakhir tanpa permintaan GAS tambahan. Perubahan perangkat lain dalam jendela tersebut baru terlihat setelah refresh.

Ringkasan draf tersimpan tetap bisa dicetak dengan label draf. Cetak slip dan WhatsApp hanya untuk periode FINALIZED atau PAID. Pengecekan diulang sebelum dialog cetak, dan permintaan cetak terbaru menggantikan permintaan yang masih menunggu.

- [x] Simulasi dengan DOM, cetak dan WhatsApp tiruan. Draf, periode final, periode dibayar, perubahan belum disimpan, sesi kedaluwarsa, konflik, pembaruan berjalan atau gagal, cache lama, perbedaan tampilan, perubahan selama jeda cetak dan klik beruntun.
- [x] Pengguna mengonfirmasi review desktop tahap 8A normal.
- Commit 7B `15035b3`. Tahap 8A `794e82b`, `0c69d8e`, `cf13462`. Cache key `payroll-output-v8a`. GAS tetap `payroll-calendar-v7b`.

#### Tahap 7B — pembacaan Spreadsheet dan tanggal

GAS memeriksa header ketujuh sheet satu kali per eksekusi. Rekap draf mencari saldo penutup final terakhir sebelum minggu terpilih melalui satu pembacaan PayrollDetails untuk seluruh karyawan aktif. Tidak ada cache baris gaji lintas eksekusi. Kalender operasional mengikuti Asia/Jakarta. Perhitungan hari menggunakan UTC untuk tanggal kalender. Sel bertipe tanggal dibaca sesuai zona Spreadsheet untuk mempertahankan tanggal yang terlihat di sheet. Tidak ada migrasi data.

- [x] Simulasi rekap draf 0, 1, 4, 30 karyawan menghasilkan keluaran identik dengan 7A untuk data bertanggal ISO. Pada 30 karyawan, pembacaan PayrollDetails 30 menjadi 1, pembacaan seluruh tabel data 34 menjadi 5, pemeriksaan header 238 menjadi 7. Ini jumlah pemanggilan dalam simulasi, bukan pengukuran latensi produksi.
- [x] Simulasi Sabtu malam ke Minggu WIB, lintas tahun, 29 Februari, sel tanggal serta regresi kesinambungan kasbon 7A.
- [x] Uji perubahan tarif master. Kenaikan Rp10.000 pada draf 5,5 hari menaikkan upah pokok Rp55.000. Draf masih memakai tarif master saat rekap dibuat untuk seluruh hari. Tarif efektif per tanggal perlu keputusan pemilik sebelum perubahan rumus.
- [x] Health check `payroll-calendar-v7b` dikonfirmasi dan pengguna melaporkan hasil review normal.

Commit persetujuan 7A `b7a6948`, implementasi `b141c33`, `6734e92`, `e6a038e`, `1db851c`.

#### Tahap 7A — kesinambungan saldo kasbon

[Code.gs 4e4e6a1](https://github.com/klungdingbrag/siddev/commit/4e4e6a1bb7cb361eaf3be8235d17f50ea23e04c5). Persetujuan lanjut setelah deployment 6D dicatat di `b85a47c`.

Finalisasi memeriksa urutan di dalam kunci skrip. Minggu sebelum periode FINALIZED atau PAID terakhir tidak dapat dikunci belakangan. Setelah periode final terakhir, minggu dengan kasbon baru positif harus diselesaikan lebih dulu. Minggu kosong boleh dilewati. Kasbon positif ganda atau tidak terwakili dalam rekap minggu yang dipilih menghentikan finalisasi. Rumus potongan dan struktur sheet tetap.

- [x] Simulasi dua minggu lintas tahun dengan satu minggu kosong, saldo Rp150.000 dibawa, penolakan finalisasi mundur untuk kedua status, kasbon yang terlewat dan karyawan di luar rekap. Audit data tiruan mendeteksi saldo berbeda tanpa menulis.
- [x] Audit 7A dari pengguna memeriksa 2 periode dan 8 detail tanpa temuan.
- [x] Pengguna mengonfirmasi deployment 7A dan hasil normal.

Jika ada temuan, tunda finalisasi terkait. Cocokkan saldo penutup terakhir per karyawan dengan saldo pembuka berikutnya (OPENING_MISMATCH), cek saldo awal + kasbon baru − potongan = saldo akhir (BALANCE_MISMATCH), serta periksa kasbon minggu terlewat (SKIPPED_ADVANCE). Untuk masalah detail, cocokkan ID periode dan karyawan di PayrollPeriods, PayrollDetails dan PayrollAdjustments. Perbaiki hanya draf yang masih terbuka setelah verifikasi bukti. Untuk riwayat final, dokumentasikan selisih dan minta persetujuan pemilik atas koreksi terpisah. Tidak ada pembukaan ulang, koreksi otomatis atau penambahan ulang kasbon lama. Audit tidak memblokir otomatis semua finalisasi karena temuan historis.

#### Tahap 6D — perlindungan absensi

Frontend mengirim baris berubah dan belum dicatat melalui saveAttendanceChecked. Baris baru tanpa centang tetap menjadi tidak hadir setelah konfirmasi. Pencarian tidak membatasi cakupan simpan. Dua admin dapat memperbarui karyawan berbeda yang sudah tercatat. Pada hari baru, baris yang sama-sama belum tercatat juga bisa menimbulkan konflik.

GAS membandingkan status, jam terlambat, jam lembur dan waktu simpan awal di dalam kunci skrip. Jika satu baris sudah berubah, seluruh kiriman ditolak sebelum batch. Catatan di Spreadsheet tetap dipertahankan. Kunci berlaku untuk penyimpanan lewat proyek GAS ini, bukan edit langsung di Sheets.

- [x] Simulasi lokal dengan data tiruan meliputi konflik satu baris di tengah batch, dua admin, jam pecahan, catatan, pengiriman ulang, periode final dan dibayar, filter pencarian serta refresh gagal atau mendapat edit baru.
- [x] Health check pengguna mengonfirmasi deployment `payroll-attendance-v6d`.
- [ ] Uji pada tanggal draf yang sudah lengkap dengan data uji. Buka dua tab sebelum menyimpan, ubah karyawan yang sama di keduanya, simpan tab pertama lalu kedua. Tab kedua harus menampilkan konflik. Catat draf sebelum menyetujui Refresh data, karena tindakan ini mengganti absensi dan penyesuaian lokal jika pemuatan berhasil. Periksa juga dua karyawan berbeda dan catatan lama.

Commit persetujuan 6C `5050ac2`. GAS `76831fc`, klien `5b23e08`, halaman `77eabd7`, cache `f0ba8bc` dan `b7e6fb5`.

#### Tahap 6C — siklus sesi Payroll

Durasi tetap 10 menit sesuai kedaluwarsa dari GAS. Klien memeriksa identitas sesi sebelum menggunakan respons. Login yang selesai setelah formulir ditinggalkan tidak menyimpan sesi lokal. Keluar menghapus sesi lokal dan isi panel sebelum menunggu GAS. Jika jaringan gagal saat keluar, sesi server bisa tetap berlaku sampai masa aktifnya habis. Timer lama tidak boleh mengakhiri sesi baru. Render login hanya berlaku di #payroll.

- [x] Simulasi lokal dengan respons, timer dan DOM tiruan. Login terbalik, login ditinggalkan, sesi tidak valid, logout terlambat, dua respons kedaluwarsa, timer lama, serta Dashboard dan Invoice tetap aktif saat Payroll kedaluwarsa.
- [x] Review desktop tahap 6C dikonfirmasi normal oleh pengguna.
- Commit persetujuan 6B `95cfc63`. Tahap 6C `30efd78`, `9562fc3`, `37f7c45`, `573bb37`. Cache key `payroll-session-v6c`.

#### Tahap 6B — urutan respons Payroll

Frontend saja. `payrollReads` melacak pembacaan per minggu atau daftar karyawan. Pindah hari dalam minggu yang sama memakai pembacaan yang masih berlangsung. Refresh manual dapat menggantikan pembacaan otomatis, tetapi mengikuti sinkronisasi sesudah simpan. Hanya pemanggil terakhir untuk kunci tersebut yang boleh memperbarui cache atau menangani hasil di panel. Perubahan revisi membatalkan pengaruh hasil lama tanpa membatalkan proses GAS. TTL tetap 120 detik.

- [x] Simulasi fungsi loadView dengan respons tiruan lulus untuk urutan terbalik, kesalahan lama, cache segar, pembacaan bersama, pergantian minggu, perlindungan draf, invalidasi setelah simpan, kegagalan dan percobaan ulang.
- [x] Review desktop tahap 6B dikonfirmasi normal oleh pengguna.
- Commit 6A `a210d8b`. Implementasi 6B `02ae35a`, `d98e161`, `625b10f`. Cache key `payroll-reads-v6b`. Penanganan sesi lintas halaman tetap masuk 6C.
- [x] 7. Tanggal dan performa Spreadsheet (7A–7B).
- [x] 8. Renderer lama dan konsistensi tarif (8A–8B).

#### Tahap 6A — Catat Bayar

[Commit f0977a6](https://github.com/klungdingbrag/siddev/commit/f0977a603f9a4cfa373d203a65f1c0dfba23b079) hanya mengubah `code-payroll/Code.gs`. Di dalam kunci skrip, GAS memeriksa periode, rincian dan pembayaran berdasarkan ID karyawan. Satu batch Sheets mencatat pembayaran dan audit, termasuk perubahan status menjadi PAID hanya pada pembayaran terakhir. Kontrak frontend dan rumus tetap. Tidak ada transfer bank otomatis.

- [x] Simulasi dengan Sheets tiruan menggunakan pembentuk batch GAS. Nominal salah dan pembayaran ulang ditolak. Pembayaran pertama tetap FINALIZED. Jika batch terakhir ditolak, simulasi tidak menulis apa pun. Jika respons hilang sesudah komit, klik ulang ditolak dan hanya satu pembayaran per karyawan tersimpan.
- [x] Simulasi riwayat lama dengan status belum diperbarui dan audit hilang mendeteksi PERIOD_STATUS dan MISSING_AUDIT tanpa mengubah data.
- [x] Hasil auditPayrollPayments6A dari pengguna menunjukkan 2 periode diperiksa, 0 terdampak dan findings kosong.
- [x] Health check dari pengguna mengonfirmasi build `payroll-payments-v6a` aktif.
- [ ] Pemantauan terpisah saat pembayaran riil berikutnya. Cocokkan PayrollPayments, PayrollPeriods dan PayrollAuditLog. Health check tidak menguji pembayaran.
- [x] Pengguna meminta lanjut ke 6B.

#### Audit ulang Payroll sesudah 5C

Acuan kode `e8f4fba` pada `ui/ux-polish-v3`. Pemeriksaan sumber frontend, CSS, klien, GAS dan Setup, serta simulasi terisolasi tanpa data toko. Belum menguji antarmuka login langsung, perangkat seluler atau printer fisik. Keberhasilan 5C dilaporkan pengguna. Status 5 dan 5B tetap terpisah. Daftar ini adalah usulan urutan uji dan perbaikan, belum diterapkan.

**Alur saat ini.** Router di [app.js](assets/js/app.js) memanggil [payroll.js](assets/js/pages/payroll.js). [Klien](assets/js/api/payroll-client.js) menyimpan sesi per tab, mengirim POST dengan batas 30 detik dan meneruskan kejadian sesi berakhir. Cache tampilan 120 detik. Absensi seminggu dan rekap diminta paralel. [Editor penyesuaian](assets/js/pages/payroll-adjustments.js) mengirim baris berubah beserta nilai awal. [GAS](code-payroll/Code.gs) memvalidasi sesi, memeriksa periode dan menjalankan penulisan terkunci. Absensi, penyesuaian dan finalisasi masing-masing sudah memakai batch bersama log. Pembayaran memiliki jalur tersendiri. PDF, slip dot matrix dan pesan WhatsApp dibentuk di browser.

| Prioritas | Temuan dan bukti | Kriteria verifikasi sebelum dicentang |
|---|---|---|
| [ ] 6A · Tinggi | `payrollRecordPayment_` menambah pembayaran, memperbarui periode dan mencatat audit terpisah. Simulasi satu karyawan dengan kegagalan penulisan periode menghasilkan satu pembayaran, periode FINALIZED, nol audit dan PAYMENT_ALREADY_RECORDED saat dicoba ulang. | Satukan pembayaran, status dan log dalam satu batch. Uji kegagalan, pembayaran terakhir, klik ulang dan respons hilang. Periksa ketidaksesuaian lama secara baca saja. |
| [x] 6B · Tinggi | `loadView` tidak membedakan dua pembacaan untuk kunci dan revisi sama. Simulasi respons kedua selesai dahulu menghasilkan tampilan dan cache berisi respons pertama. | Gabungkan permintaan identik atau batasi penerapan ke hasil terbaru. Uji pindah hari dan refresh bersamaan. |
| [x] 6C · Tinggi | `payroll-session-expired` memanggil render tanpa memeriksa halaman aktif. Respons lama juga dapat menghapus sesi baru. | Uji keluar halaman saat request tertunda, login ulang dan sesi 10 menit. Respons sesi lama tidak boleh mengganti halaman atau menghapus sesi lain. |
| [x] 6D · Tinggi | Simpan Absensi mengirim seluruh baris tanpa nilai awal. Dua admin bisa saling menimpa. Input .att-note tidak dirender tetapi string kosong selalu dikirim dan ditulis. | Uji dua tab, tolak konflik dan pertahankan catatan absensi lama bila tidak diedit. Pertahankan aturan belum dicentang dan konfirmasi baris tersembunyi. |
| [x] 7A · Tinggi | `payrollPreviousAdvanceBalance_` mengambil saldo final terdahulu. Finalisasi tidak memeriksa keberadaan minggu final yang lebih baru. Mengunci minggu lama belakangan bisa memutus kesinambungan kasbon. | Simulasikan dua minggu tidak berurutan dengan sisa kasbon. Tentukan prosedur koreksi eksplisit tanpa mengubah periode final otomatis. |
| [x] 7B · Sedang | Rekap membaca PayrollDetails per karyawan. Upah draf mengikuti tarif master saat ini. Tanggal hari ini mengikuti zona perangkat di web dan zona proyek di GAS. | Ukur jumlah baca sebelum dan sesudah pengelompokan, uji Sabtu–Minggu dan perubahan tarif di tengah periode. Sepakati tanggal efektif tarif sebelum perubahan rumus. |
| [x] 8A · Sedang | Ekspor ringkasan memakai data saat panel dibentuk, termasuk ketika ada edit yang belum disimpan. Peringatan draf belum membedakan edit lokal. | Peringatkan bila belum disimpan atau sinkronisasi gagal. Cocokkan nilai rekap, PDF, slip dan WhatsApp. |
| [x] 8B · Pemeliharaan | `showSummary` lama masih ada di samping `showAttendance`. Tarif 10000 dan 20000 ditulis langsung di tampilan sementara GAS menyediakan tarif. Tabel penyesuaian memiliki lebar minimum 710 px. | Pastikan jalur lama tidak dipakai, cocokkan pratinjau dengan tarif GAS, uji pencarian dan tombol simpan pada layar sempit serta cetak TM-U220B. |

#### Tahap 5C — tabel bonus dan kasbon

- [x] 5C.1 Audit. Daftar mengikuti karyawan dalam rekap periode. Gunakan kembali PayrollAdjustments dan PayrollAuditLog.
- [x] 5C.2 GAS. savePayrollAdjustments memeriksa sesi, periode, karyawan, nominal, duplikasi dan konflik nilai awal di dalam alur simpan. Satu payrollCommitBatch_ untuk perubahan dan audit. Endpoint lama dipertahankan.
- [x] 5C.3 Tabel mengganti dropdown pada editor mingguan. Periode final hanya menampilkan nominal terkunci karena rekaman final tidak memuat catatan.
- [x] 5C.4 Total mencakup semua baris. Pencarian tidak membuang perubahan tersembunyi. Isi 0 untuk membatalkan nominal, kosongkan catatan untuk menghapusnya.
- [x] 5C.5 Satu submit untuk baris yang berubah, notifikasi dan sinkronisasi 5B.
- [x] 5C.6 Simulasi lokal lulus. Pengguna melaporkan deployment dan review berhasil.

Salin `code-payroll/Code.gs` ke GAS Payroll dan buat versi baru pada deployment yang sama. Pertahankan layanan Google Sheets API. Tidak perlu setup ulang. Health check harus menampilkan `payroll-adjustments-v5c`. Uji pada draf dengan dua karyawan, sembunyikan satu melalui pencarian, periksa total dan konfirmasi, simpan lalu buka kembali. Periksa baris yang tidak diedit dan kunci periode final tanpa melakukan finalisasi baru.

Commit `829d901`, `9fc1678`, `7186608`, `ce270d0`, `4c6af32`, `bfe6b34`, `e8f4fba`.

#### Tahap 5B — sinkronisasi setelah penyimpanan

Koreksi login (`4927f72`, `c8d3abe`, `49c6a86`). Saat Memeriksa…, Web Animations API memutar ikon 800 ms per putaran hingga permintaan selesai. CSS menjadi cadangan. Pengaturan pengurangan gerakan tetap dihormati. Simulasi alur lulus, putaran visual masih perlu dikonfirmasi di desktop.

Tombol Masuk, Simpan absensi dan Simpan penyesuaian memakai kelas dasar yang sama, lebar 168 px dibatasi ruang tersedia, serta spinner `is-saving`. Masuk menampilkan “Memeriksa…” selama autentikasi. Simulasi sukses, gagal dan pencegahan submit ganda lulus. Review visual desktop dan seluler masih menunggu. Commit `e42f420`, `6307bfe`, `ba67dc8`, `83b1cc9`, `19b83e0`.

Tambahan Simpan Penyesuaian (`b0e1be7`, `58e45c3`, `742b540`). Tombol memakai kelas dan spinner Simpan Absensi, label Menyimpan… dan notifikasi yang sama. Submit ganda diabaikan. Simulasi sukses dan gagal lulus. Periksa animasi dan hasil simpan di desktop sebelum mencentang tahap ini.

Frontend saja. Setelah konfirmasi GAS, panel tetap terlihat selama data diperbarui. Absensi yang berhasil disimpan diperbarui di cache harian dalam minggu tersebut. Perubahan baru tidak ditimpa. Untuk karyawan, penyesuaian, finalisasi dan pembayaran, panel hanya bisa dibaca sampai sinkronisasi berhasil. Jika gagal, gunakan Refresh data di atas tanpa mengulang pembayaran.

- Simulasi lokal lulus untuk simpan absensi, simpan dengan panel terkunci, gagal sinkron, edit baru dan respons usang.
- Review desktop dengan data uji. Periksa pencarian, pilihan karyawan dan tanggal setelah simpan. Pastikan nominal serta status terbaru muncul dan tidak ada layar loading penuh setelah simpan.
- Commit `5718021`, `7de4dfc`, `ceca25c`. Cache key `payroll-sync-v5b`.

#### Tahap 5 — catatan bonus dan kasbon

Ringkasan draf mengembalikan `adjustmentNote` per karyawan dan minggu. Saat hanya nominal berubah, GAS mempertahankan catatan terbaru di Spreadsheet. Mengosongkan catatan yang sebelumnya tampil mengirim `clearNote` bernilai true. Perhitungan gaji dan struktur sheet tetap.

- Salin `code-payroll/Code.gs` ke GAS Payroll dan perbarui versi deployment yang sama. Muat ulang halaman.
- Uji catatan setelah pindah karyawan dan kembali, ubah nominal saja, lalu uji edit dan hapus catatan pada draf uji.
- Uji simulasi penyimpanan lulus untuk catatan tidak dikirim, kosong dari klien lama, diubah, dan dihapus eksplisit. Review langsung masih menunggu.
- Commit tahap 4 disetujui `b62cf3f`. Tahap 5 mencakup `527e1ca`, `d2bea87`, `6632a61`, `2df3c63`, `5e400b8`.

#### Tahap 4 — validasi sebelum cache

Commit c70d29a8, e01c7fc1, da1eb52b. Frontend memeriksa daftar karyawan, tujuh tanggal unik sesuai minggu, status periode, kolom numerik, identitas karyawan dan total gaji bersih. Rekap kehadiran draf harus cocok dengan hitungan harian. Periode final memakai rincian historis. Daftar kosong dengan struktur valid tetap diperbolehkan.

Respons gagal tidak menggantikan cache. Tanpa cache, gunakan Coba lagi. Setelah Simpan absensi, kegagalan pembacaan ulang ditandai terpisah dari keberhasilan simpan. Bila data berubah di antara dua pembacaan, ulangi Refresh setelah penulisan selesai.

Simulasi dengan data contoh dan fungsi GAS repo menerima minggu kosong, karyawan mulai di tengah minggu, periode final dan lunas. Tujuh kasus respons bermasalah ditolak. Uji cache karyawan mempertahankan data lama saat respons tidak lengkap. Review desktop mencakup Data Karyawan, pindah minggu, Refresh, rekap dan slip periode lama. Tidak perlu deploy GAS.

#### Tahap 3 — perubahan yang belum disimpan

Commit 458eb484, 00c9ce6a, 7442a527. Frontend saja. Perbandingan dengan nilai awal dilakukan di memori. Pindah hari, minggu, tab, halaman atau keluar memerlukan konfirmasi jika ada edit. Batal mempertahankan isian. Saat mengganti penerima bonus, Batal memulihkan pilihan karyawan. Refresh manual dan finalisasi menunggu perubahan disimpan. Jika absensi dan penyesuaian sama-sama berubah, simpan absensi dahulu. Saat penulisan berjalan, area kerja dikunci sementara.

Simulasi lokal menguji form bersih, batal, buang, nilai kembali seperti semula, perubahan absensi dan pemulihan setelah gagal menulis. Untuk review desktop, ubah satu nilai tanpa menyimpan, coba navigasi lalu pilih Batal. Periksa juga pilihan karyawan, Refresh dan tombol Kembali browser. Peringatan saat reload bergantung pada browser. Sesi habis tetap menghapus akses dan tidak menyimpan draf permanen.

#### Tahap 2 — cakupan absensi saat mencari

Commit fba2952b, 7010d96c, 5a8d2ddb. Frontend saja. Tanpa pencarian, Tandai semua hadir tetap berlaku pada semua karyawan. Saat mencari, tombol Tandai hanya mengubah hasil yang terlihat. Simpan tetap mengirim semua baris agar edit di luar filter ikut tersimpan. Konfirmasi menampilkan jumlah tersembunyi dan peringatan absen dalam satu dialog. Hasil kosong atau periode terkunci menonaktifkan kedua tombol.

Simulasi lokal lulus. Untuk review, cari satu nama pada data uji, tandai hadir dan batalkan konfirmasi simpan. Kosongkan pencarian dan pastikan karyawan lain tetap seperti semula. Uji juga pencarian tanpa hasil dan periode final. Tahap 2 disetujui pengguna.

#### Tahap 1 — absensi dan finalisasi

Commit `3f4ccfc4` di [Code.gs](code-payroll/Code.gs). Semua entri absensi diperiksa sebelum menulis. Dalam pengunci script, `payrollCommitBatch_` mengirim satu [Sheets batchUpdate](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets/batchUpdate) per aksi. Absensi dan log disimpan bersama. Finalisasi menyimpan rincian, periode dan log bersama. Jika layanan tidak tersedia, aksi berhenti tanpa kembali ke penulisan per baris. Perubahan ini tidak mencakup pencatatan pembayaran, profil atau penyesuaian.

1. Gunakan salinan proyek dan Spreadsheet berisi data contoh. Periksa PAYROLL_SPREADSHEET_ID agar menunjuk salinan. Catat versi deployment sebelumnya.
2. Sebelum deployment tambahkan [Google Sheets API](https://developers.google.com/apps-script/guides/services/advanced) v4 dengan identifier Sheets melalui Services (+) di GAS Payroll. Untuk proyek Cloud standar, aktifkan API juga di Cloud Console. Perbarui Code.gs dan selesaikan otorisasi yang diperlukan. Skema dan Setup.gs tidak berubah.
3. Simulasi lokal dengan layanan tiruan sudah memeriksa ID ganda, jam tidak valid, absen dengan lembur, gabungan baris baru dan lama, pecahan jam dan penolakan batch finalisasi. Pengguna melaporkan hasil normal di GAS. Pengujian kegagalan yang disengaja pada Sheets aktif tidak dikonfirmasi.
4. Di salinan, uji entri terakhir tidak valid dan pastikan semua baris lama tetap. Simpan 0,5 jam terlambat serta 0,75 jam lembur, muat ulang dan cocokkan log. Finalisasi periode contoh lengkap, periksa detail dan periode terkunci. Jangan finalisasi periode nyata untuk tes. Jika timeout, cek data dan audit sebelum mengulang. Jika perlu, kembalikan deployment sebelumnya dan tinjau data terpisah.
5. Setelah lolos uji, aktifkan layanan yang sama di proyek tujuan sebelum memperbarui deployment yang dipakai aplikasi.

**Tambahan UI terpisah** — menunggu review. Masuk menggunakan kelas btn-sm dan aturan bersama Simpan absensi untuk jarak, status sibuk dan spinner. Tombol dipusatkan. Uji Enter, klik ganda, login gagal dan berhasil. Commit 80aecf08, 7b3cbf8a, f5c67298, 97f3ba97, 5a8b3798.

| Prioritas | Bukti dari kode dan risiko | Langkah yang disarankan |
|---|---|---|
| Tinggi | `payrollSaveAttendance_` memvalidasi dan menulis di dalam loop. `payrollFinalize_` menulis rincian sebelum periode. Lock mencegah penulis bersamaan tetapi tidak membatalkan baris yang sudah tersimpan jika proses gagal. | Validasi semua entri dahulu. Uji kegagalan sebagian dan prosedur rekonsiliasi pada salinan Spreadsheet. |
| Tinggi | Pencarian menyembunyikan baris, sedangkan pemilihan dan penyimpanan memakai semua `[data-att-row]`. | Tampilkan jumlah baris terdampak dan bedakan aksi seluruh daftar dari hasil filter sebelum mengubah perilaku. |
| Tinggi | Refresh utama memeriksa snapshot absensi. Pergantian hari, tab, minggu dan aksi render ulang lain belum memiliki perlindungan seragam. Form bonus dan profil juga tidak termasuk snapshot. | Uji input belum disimpan dan beri pilihan sebelum meninggalkan form. Lindungi juga perubahan yang terjadi selama request. |
| Tinggi | `result.days || []` serta fallback `rows: []` dapat membuat respons tidak lengkap tampak seperti daftar kosong. | Validasi tujuh tanggal, identitas periode dan struktur baris sebelum mengganti cache. Bedakan kosong valid dari data gagal dimuat. |
| Sedang | `updateAdjustmentFields()` mengosongkan catatan dan submit mengirim isi kolom itu. Catatan lama berisiko tertimpa. | Uji buka kembali penyesuaian lalu ubah nominal saja. Pertahankan catatan saat tidak diedit. |
| Sedang | Tombol Refresh mengunci dirinya sendiri. Belum ada penggabungan request aktif per kunci dan revisi. Timer sesi juga dapat memanggil render setelah perpindahan route. | Uji jaringan lambat, navigasi cepat, kedaluwarsa sesi di halaman lain dan respons yang kembali terlambat. |
| Sedang | `payrollDateKey_` memakai GMT untuk objek Date dari Sheets. Pembacaan `PayrollDetails` berulang untuk saldo kasbon dan pencarian seluruh sheet per penulisan berpotensi lambat. | Bandingkan tanggal lokal dengan hasil GAS di batas minggu. Ukur durasi sebelum optimasi. Pergeseran tanggal pada data aktif belum terbukti. |
| Pemeliharaan | `showSummary()` dan handler lama masih ada. Tarif juga muncul pada estimasi frontend dan konstanta GAS. | Hindari perubahan ganda pada renderer yang tidak aktif. Tambahkan uji kesetaraan tarif sebelum memisahkan modul. |

### Checklist pengembangan Payroll

1. Tentukan apakah perubahan menyentuh UI, kontrak API, logika GAS atau skema. Catat commit acuan dan versi deployment yang sedang digunakan. Gunakan data sintetis untuk pengujian tulis.
2. Untuk tombol baru, tentukan lokasi render, selector, kondisi aktif, validasi, konfirmasi, status proses, penanganan gagal dan cache yang harus diperbarui. Untuk action data baru, hubungkan metode klien ke dispatcher GAS yang memeriksa sesi. Validasi kembali di server.
3. Jika modul berubah, perbarui versi impor klien di payroll.js bila perlu, versi impor halaman di app.js, lalu versi app.js dan CSS yang berubah di index.html. Perubahan README tidak memerlukan deployment GAS.
4. Untuk perubahan backend, uji di salinan terpisah sebelum deployment Payroll. Jangan menjalankan setup ulang untuk perubahan tampilan. Catat perubahan di [changelog](docs/BRANCH_AND_CHANGELOG.md) dan hasil review sebelum promosi ke main.

**Daftar uji untuk setiap rilis** — centang setelah pengujian aktual pada versi yang akan dirilis.

- [ ] Login sukses, gagal, Enter, klik ganda, logout, sesi habis dan pindah route.
- [ ] Cache segar, cache kedaluwarsa, timeout, respons tidak lengkap, refresh bersamaan dan input belum disimpan.
- [ ] Karyawan baru, edit, nonaktif, upah harian, perubahan di tengah minggu dan periode lampau.
- [ ] Penuh, setengah hari, absen, filter aktif, simpan dan buka kembali. Uji 0,5 jam lembur = Rp10.000 dan 0,75 jam terlambat = Rp7.500.
- [ ] Bonus, catatan, kasbon melebihi ruang potongan, saldo minggu berikutnya dan batas potongan.
- [ ] Pada data uji, periksa finalisasi ditolak saat belum lengkap, penguncian setelah final, nominal salah, pembayaran ganda dan status lunas.
- [ ] Desktop dan mobile, pratinjau WhatsApp tanpa mengirim, PDF ringkasan, tiga ukuran slip, teks panjang, ketajaman dan tepi kiri TM-U220B.

## 10. Prinsip Data

Beberapa prinsip yang harus dijaga:

1. **SID Retail adalah source of truth untuk transaksi.**
2. Backend menjadi lapisan akses dan business logic.
3. Frontend bertanggung jawab atas presentasi dan interaksi.
4. Frontend tidak boleh menggantikan accounting logic backend.
5. Cache tidak boleh dianggap sebagai data permanen atau sumber kebenaran.
6. Perubahan terhadap struktur API harus dipertimbangkan terhadap seluruh consumer frontend.
7. Data anomaly harus dibedakan dari bug program dan tidak boleh diperbaiki secara asumtif.

---

## 11. Git Workflow

GitHub digunakan sebagai **historical record** proyek.

Alur perubahan:

```text
IDEA
  |
  v
BRANCH
  |
  v
CODE
  |
  v
TEST
  |
  v
COMMIT
  |
  v
REVIEW
  |
  v
MERGE
```

Perubahan tidak dilakukan dengan pola copy-paste manual sebagai sumber sejarah utama.

Setiap perubahan penting harus mempunyai commit yang dapat dilacak.

### Branch penting

- `main` — branch utama repository.
- `stable/2026-10-02` — baseline stable untuk milestone 2026-10-02.
- `ui/ux-polish-v1` — pengembangan UI/UX dan caching saat ini.
- `dev/frontend-v1` — pengembangan frontend V1.
- `fix/pdf-transport-v2` — pekerjaan hardening transport PDF.
- `backend/gas-development-source-v1` — sumber backend Development yang disimpan di repository.

Branch dapat berkembang, tetapi baseline stable tidak boleh dianggap berubah hanya karena development berlanjut.

---

## 12. Change Control

Setelah sebuah komponen dinyatakan stable:

### Jangan

- Mengubah accounting logic hanya untuk kebutuhan UI.
- Mengganti SQL yang sudah tervalidasi tanpa audit.
- Menguji eksperimen langsung di Production.
- Menghapus fungsi lama hanya karena belum digunakan frontend baru tanpa pemeriksaan dependency.
- Membuat ulang API yang sudah stabil tanpa alasan.
- Menyimpan credential atau API key ke repository.

### Lakukan

- Buat branch baru untuk perubahan.
- Buat commit yang jelas.
- Test di Development.
- Review diff.
- Pastikan fitur lama tidak rusak.
- Baru pertimbangkan merge ke baseline berikutnya.

---

## 13. Security

Credential, API key, Script ID sensitif, dan konfigurasi rahasia **tidak boleh dimasukkan ke repository publik**.

Gunakan:

- Google Apps Script Script Properties
- konfigurasi Development yang aman
- template configuration untuk dokumentasi

File credential lokal atau secret tidak boleh menjadi bagian dari source control.

---

## 14. Development Rules

Beberapa aturan kerja yang telah disepakati:

### Backend GAS

Production function yang sudah stable dianggap frozen kecuali terdapat bug yang benar-benar perlu diperbaiki.

Perubahan backend harus terisolasi dan jelas.

Fungsi GAS baru yang dibuat untuk penggunaan/manual testing tidak menggunakan suffix trailing underscore `_`, karena fungsi tersebut perlu dapat terlihat pada Run dropdown GAS.

### Frontend

Perubahan UI dilakukan melalui branch GitHub.

Frontend dapat dikembangkan lebih cepat tanpa mengubah backend selama API contract tetap sama.

---

## 15. Testing Philosophy

Testing tidak hanya memeriksa apakah halaman muncul.

Yang harus diperiksa:

```text
UI
 |
 v
API
 |
 v
Backend
 |
 v
SID Retail
 |
 v
Accounting
 |
 v
Output
```

Untuk fitur accounting/customer-facing, keberhasilan harus mencakup:

- data benar,
- perhitungan benar,
- output benar,
- transport benar,
- UI menampilkan hasil yang benar.

Contoh penting: PDF yang berhasil dibuat tetapi byte PDF rusak tetap dianggap gagal. Demikian juga UI yang tampil tetapi angka accounting salah tetap dianggap gagal.

---

## 16. Current Project Map

### Stable / Completed in Current Milestone

| Area | Status |
|---|---|
| Frontend GitHub | Stable |
| Development GAS API | Stable |
| SID Retail connection | Tested |
| Dashboard Analytics V1 | Audited / mapped |
| Piutang | Stable |
| Customer Piutang Detail | Stable |
| Tabungan integration | Stable |
| PDF Invoice | Tested |
| PDF Ringkasan Piutang | Tested |
| PDF 6D.1 | Tested |
| PDF 6D.2 | Tested |
| PDF transport | Hardened |
| WhatsApp | Tested |
| UI loading/feedback | Polished |
| Piutang SWR cache | Implemented |

### Next Phase

```text
Pelanggan
    |
    +-- customer master
    +-- customer information
    +-- customer-related views

Data Barang
    |
    +-- product master
    +-- inventory-related views
    +-- product information
```

Detail teknis modul berikutnya belum dianggap final sampai API contract dan implementasinya diuji.

---

## 17. What This Project Is — and Is Not

### Project ini adalah

- frontend application untuk TB Nusantara SID Retail,
- lapisan UI modern yang menggunakan backend Development,
- pengembangan bertahap dengan Git sebagai historical record,
- sistem yang mempertahankan SID Retail sebagai sumber data transaksi.

### Project ini bukan

- pengganti database SID Retail,
- sistem accounting baru,
- tempat eksperimen langsung Production,
- alasan untuk mengubah business logic yang sudah tervalidasi tanpa audit.

---

## 18. Definition of Success

Milestone ini dapat disebut berhasil apabila:

- frontend dapat berkomunikasi dengan Development backend,
- backend dapat berkomunikasi dengan SID Retail,
- data Piutang dapat ditampilkan,
- detail customer dapat ditampilkan,
- PDF dapat dibuat dan ditransport dengan benar,
- accounting summary mengikuti server source of truth,
- WhatsApp menggunakan data transaksi yang benar,
- UX utama berjalan,
- caching mengurangi request berulang,
- Production tetap aman,
- seluruh perubahan dapat ditelusuri melalui Git.

**Milestone 2026-10-02 memenuhi tujuan tersebut berdasarkan pengujian yang telah dilakukan selama pengembangan.**

---

## 19. Baseline Statement

```text
TB NUSANTARA SID RETAIL
PROJECT BASELINE
2026-10-02
```

Baseline ini berarti:

> **Fondasi arsitektur, integrasi backend Development, modul Piutang, PDF, WhatsApp, dan UX yang tercakup dalam milestone ini telah mencapai kondisi stabil dan menjadi dasar untuk pengembangan berikutnya.**

Pengembangan setelah baseline ini harus diperlakukan sebagai **fase baru**, bukan alasan untuk menganggap ulang seluruh fondasi yang telah diuji.

---

## 20. Next Development Principle

Fase berikutnya sebaiknya mengikuti pola:

```text
                    STABLE FOUNDATION
                           |
             +-------------+-------------+
             |                           |
             v                           v
         PELANGGAN                  DATA BARANG
             |                           |
             v                           v
        API Contract                API Contract
             |                           |
             v                           v
        Frontend UI                 Frontend UI
             |                           |
             +-------------+-------------+
                           |
                           v
                         TEST
                           |
                           v
                        REVIEW
                           |
                           v
                       NEW BASELINE
```

Kita tidak perlu membongkar modul stable untuk membangun modul berikutnya kecuali terdapat alasan teknis yang benar-benar terbukti.

---

## 21. Final Project Note

Repository ini bukan sekadar kumpulan source code.

Ia menjadi catatan evolusi sistem TB Nusantara:

```text
Legacy / Existing SID Retail
             |
             v
Development Backend
             |
             v
API Contract
             |
             v
GitHub Frontend
             |
             v
Stable Foundation
             |
             +----> Pelanggan
             |
             +----> Data Barang
             |
             +----> Modul berikutnya
```

**Tujuan utama pengembangan adalah membangun sistem yang dapat berkembang tanpa kehilangan kontrol terhadap data, accounting logic, keamanan, dan sejarah perubahan kode.**

---

## 22. Piutang Aging Bucket Optimization — Catatan / Planned

**Status: CATATAN SAJA — BELUM DIKERJAKAN**

Ada usulan untuk menyederhanakan kolom aging pada halaman **Piutang**.

### Tampilan saat ini

    Pelanggan | Belum Jatuh Tempo | 1–30 | 31–60 | 61–90 | 91–120 | ≥121 | Total Piutang | Aksi

### Usulan tampilan

    Pelanggan | Belum Jatuh Tempo | 1–30 | 31–60 | 61–90 | ≥91 | Total Piutang | Aksi

> Catatan: `≥91` digunakan sebagai interpretasi yang konsisten apabila bucket `91–120` dan `≥121` digabung. Jika pada implementasi final ternyata yang diinginkan adalah `≥100`, bucket `91–99` harus ditentukan secara eksplisit terlebih dahulu.

### Tujuan yang ingin diperiksa

Bukan sekadar mengurangi jumlah kolom UI, tetapi mengetahui apakah penggabungan bucket aging dapat:

- mengurangi pekerjaan perhitungan di backend,
- mengurangi ukuran response API,
- mengurangi request atau query yang diperlukan,
- membuat pengambilan data Piutang lebih ringan,
- atau sebenarnya hanya mengubah tampilan tanpa memberikan keuntungan performa.

### Urutan pekerjaan yang disepakati

**Belum mengubah kode.**

Audit terlebih dahulu pada Google Apps Script (GAS):

1. Periksa endpoint/fungsi API Piutang.
2. Periksa query yang mengambil data Piutang.
3. Tentukan di mana aging bucket dihitung: SID Retail/database, GAS, atau frontend.
4. Periksa apakah setiap bucket saat ini benar-benar memerlukan data/perhitungan terpisah.
5. Hitung jumlah request dan ukuran/struktur response.
6. Baru setelah audit, tentukan apakah penggabungan bucket memberikan keuntungan performa yang nyata.

### Prinsip

    AUDIT GAS
       ↓
    PAHAMI QUERY & API CONTRACT
       ↓
    UKUR BEBAN / REQUEST
       ↓
    PUTUSKAN OPTIMASI
       ↓
    BARU IMPLEMENTASI JIKA TERBUKTI BERMANFAAT

**Untuk saat ini halaman Piutang tidak diubah.** Ini hanya menjadi catatan roadmap/optimasi untuk audit berikutnya.

---

## 23. Customer V1 — Arsitektur Data dan Scope

**Status: DOKUMENTASI ARSITEKTUR / HASIL AUDIT — LOGIC PRODUCTION TIDAK DIUBAH**

Modul Customer V1 menggunakan **master pelanggan** sebagai population utama customer.

Sumber data yang dipakai:

```text
Frontend Customer
       |
       v
GAS API
       |
       +------------------------------+
       |                              |
       v                              v
pelanggan                        penjualan
(master customer)               (transaction piutang)
       |                              |
       +--------------+---------------+
                      |
                      v
              Customer Financial
```

### 23.1 Definisi Customer Aktif Finansial

Customer V1 menganggap pelanggan aktif finansial apabila memenuhi:

```text
saldo_tabungan > 0
OR
saldo_piutang > 0
```

Dengan klasifikasi:

```text
A = Tabungan saja
    saldo_tabungan > 0
    saldo_piutang = 0

B = Piutang saja
    saldo_tabungan = 0
    saldo_piutang > 0

C = Keduanya
    saldo_tabungan > 0
    saldo_piutang > 0

D = Tidak keduanya
    saldo_tabungan = 0
    saldo_piutang = 0
```

Maka:

```text
Customer Aktif Finansial = A + B + C

Customer Memiliki Tabungan = A + C

Customer Memiliki Piutang dari master = B + C
```

Hasil audit pada Development:

```text
Master pelanggan              = 1.730
A — Tabungan saja             =     8
B — Piutang saja              =   216
C — Keduanya                  =    24
D — Tidak keduanya            = 1.482

Aktif Finansial
= 8 + 216 + 24
= 248 pelanggan
```

Tidak terdapat duplicate customer code pada master berdasarkan diagnostic yang dijalankan.

### 23.2 Mengapa Piutang Menampilkan 256 Sedangkan Customer 248?

Perbedaan **248 vs 256 bukan bug Customer V1**.

Laporan Piutang bersifat **transaction-first** dan menghitung unique `penjualan.pelanggan` yang memiliki:

```text
piutang > 0
```

Hasil audit:

```text
Piutang customer yang cocok dengan master
= B + C
= 216 + 24
= 240

Kode piutang yang tidak terdapat di master
= 16

Total unique customer/kode pada laporan Piutang
= 240 + 16
= 256
```

Dengan demikian kedua angka tersebut mempunyai **scope/population yang berbeda**.

```text
CUSTOMER V1
    |
    +-- berangkat dari master pelanggan
    +-- hanya customer master
    +-- aktif finansial = tabungan OR piutang
    +-- hasil audit = 248

PIUTANG
    |
    +-- berangkat dari transaksi penjualan
    +-- transaction-first
    +-- mencakup kode customer yang muncul pada transaksi
    +-- hasil audit = 256
```

### 23.3 Kode Piutang Tanpa Master — Expected Data Scope

Diagnostic menemukan 16 kode yang tidak memiliki pasangan pada `pelanggan.kode`.

Setelah diverifikasi terhadap arsitektur POS Server, kode tersebut bukan alasan untuk mengubah Customer V1.

Ada dua kelompok:

#### A. Transaksi sementara / held transaction

Kode dengan prefix:

```text
____2207004
____2510022
____2609029
```

Kode tersebut merupakan transaksi yang **masih ditahan sementara di backend POS Server**, antara lain untuk memungkinkan tambahan barang dimasukkan sebelum transaksi diselesaikan.

Kode tersebut **tidak diperlakukan sebagai customer master** pada Customer V1.

#### B. Data cabang

Kode berikut berasal dari data cabang yang memang mempunyai piutang:

```text
AJI
BJAYA
FBR
HENDRA
ITHENG
KUKUH
KURNIA
MIRYA
RHD
RIMBAL
SUMA
TB BEJA
WENDY
```

Data tersebut valid dalam scope laporan transaksi Piutang karena transaksi dan piutangnya memang terdapat pada POS Server.

**Kesimpulan:** keberadaan kode tersebut pada laporan Piutang tidak berarti master customer utama harus diubah untuk memasukkan semuanya.

### 23.4 Contract Antar-Modul

Jangan menyamakan population Customer dan Piutang secara otomatis.

```text
Customer V1
    = master pelanggan
    + saldo tabungan master
    + saldo piutang transaction-first yang
      dapat direkonsiliasi dengan customer master

Piutang
    = transaksi penjualan outstanding
    + seluruh customer/kode transaksi yang
      berada dalam scope laporan Piutang
```

Karena itu:

```text
Customer Aktif Finansial = 248
Piutang Customer/Kode     = 256
```

**keduanya dapat benar secara bersamaan.**

Perbedaan jumlah tidak boleh dianggap sebagai bug hanya karena angka Piutang lebih besar. Yang harus diperiksa terlebih dahulu adalah **scope dan sumber population** masing-masing laporan.

### 23.5 Prinsip Data Quality

Diagnostic overlap dipertahankan sebagai alat audit read-only.

Jika pada masa depan muncul kembali perbedaan angka Customer dan Piutang, langkah pertama adalah:

```text
1. Identifikasi population masing-masing endpoint
2. Bandingkan source table
3. Identifikasi customer/kode yang tidak overlap
4. Bedakan:
      - master customer
      - data cabang
      - transaksi sementara
      - data legacy
      - anomaly nyata
5. Baru tentukan apakah perlu perubahan kode
```

**Jangan memperbaiki anomaly data dengan mengubah business logic sebelum struktur data sumber dipahami.**

### 23.6 Customer V1 — Backend Contract Saat Ini

Endpoint Customer V1 utama:

```text
pelanggan
    -> getPelangganAktifFinansialSemuaV1()

pelangganDetail
    -> getPelangganDetailV1(kode_pelanggan)

pelangganTabunganHistory
    -> getRiwayatTabunganPelangganV1(kode_pelanggan, limit)
```

Customer list menggunakan **full dataset load** dan pagination dilakukan di frontend.

Customer list tidak menggunakan cursor pagination production sebagai mekanisme utama.

Detail customer mengambil posisi finansial customer dan riwayat tabungan secara terpisah.

### 23.7 Customer Cache Contract

Customer list menggunakan cache frontend:

```text
sessionStorage
key:
sidretail:customer:v1

TTL:
2 menit
```

Perilaku:

```text
Cache fresh
    -> tampilkan langsung
    -> tidak perlu request backend

Cache stale
    -> tampilkan cache lama
    -> refresh backend di background

Tidak ada cache
    -> request backend

Manual Refresh
    -> paksa request backend
```

Detail customer dan history **tidak dianggap sama dengan cache customer list** dan tetap mengambil data sesuai kebutuhan detail.

Cache hanya optimasi UX. Source of truth tetap berada di backend/SID Retail.

### 23.8 Prinsip Arsitektur Customer

```text
                    SID RETAIL
                        |
             +----------+----------+
             |                     |
             v                     v
         pelanggan             penjualan
         master                 transaksi
             |                     |
             |                     |
             +----------+----------+
                        |
                        v
                  GAS Backend
                        |
                  Customer API
                        |
                        v
                 GitHub Frontend
                        |
             +----------+----------+
             |                     |
             v                     v
        Customer List          Customer Detail
             |                     |
         local search          posisi finansial
         pagination            + history tabungan
         2m cache
```

Prinsip yang harus dipertahankan:

1. **SID Retail tetap source of truth.**
2. **Customer V1 menggunakan master customer sebagai population utama.**
3. **Piutang menggunakan transaction-first population.**
4. Data cabang dan transaksi sementara tidak boleh dipaksa menjadi customer master tanpa kebutuhan bisnis yang terbukti.
5. Cache frontend bukan source of truth.
6. Data anomaly harus diaudit berdasarkan source dan scope sebelum business logic diubah.
7. Perubahan Customer V1 tetap melalui Development → test → review → baseline baru.
8. Production/stable tidak menjadi tempat eksperimen.

---

## 24. Customer V1 — Audit Status

Hasil audit Customer V1 yang sudah dilakukan:

| Item | Status |
|---|---|
| Customer active financial formula | Valid |
| A/B/C/D classification | Valid |
| Master duplicate customer code | 0 ditemukan |
| Piutang master overlap | 240 |
| Piutang transaction-first population | 256 |
| Orphan/extended transaction codes | Explained by data architecture |
| 248 vs 256 | **RESOLVED / EXPECTED BEHAVIOR** |
| Production business logic change | **Tidak diperlukan** |
| Customer cache | Implemented, browser validation tetap diperlukan |

Kesimpulan audit:

> **248 pada Customer V1 dan 256 pada Piutang bukan dua angka yang harus dipaksa menjadi sama. Keduanya merepresentasikan population yang berbeda dan keduanya valid berdasarkan arsitektur data yang telah diverifikasi.**

---

## 25. Baseline / Development Discipline

Setelah arsitektur dan contract suatu modul dipahami, pengembangan berikutnya harus mengikuti:

```text
AUDIT
  |
  v
UNDERSTAND DATA SCOPE
  |
  v
DEFINE API CONTRACT
  |
  v
IMPLEMENT
  |
  v
TEST DEVELOPMENT
  |
  v
REVIEW
  |
  v
NEW BASELINE
```

Untuk Customer V1, hasil audit data scope di atas menjadi referensi sebelum dilakukan perubahan berikutnya terhadap Customer, Piutang, PDF customer, WhatsApp customer, atau modul yang menggunakan data pelanggan.

---

## 26. Final Project Note

Repository ini bukan sekadar kumpulan source code.

Ia menjadi catatan evolusi sistem TB Nusantara:

```text
Legacy / Existing SID Retail
             |
             v
Development Backend
             |
             v
API Contract
             |
             v
GitHub Frontend
             |
             v
Stable Foundation
             |
             +----> Pelanggan
             |
             +----> Data Barang
             |
             +----> Modul berikutnya
```

**Tujuan utama pengembangan adalah membangun sistem yang dapat berkembang tanpa kehilangan kontrol terhadap data, accounting logic, keamanan, dan sejarah perubahan kode.**

---


---

## 12. Baseline 2026-10-05 — GAS Production Cleanup

**Baseline:** `stable/2026-10-05`  
**Source:** `cleanup/gas-production-2026-10-05`  
**Tested source commit:** `c9e72a8faa788b58ed9df113c7371ded4937e330`

Baseline ini dikunci setelah seluruh smoke test Development dinyatakan **PASS**.

### Smoke Test Final

| Area | Hasil |
|---|---|
| Dashboard — data omzet | PASS |
| Dashboard — laba bulanan | PASS |
| Dashboard — summary | PASS |
| Customer — refresh/cache | PASS |
| Tabungan — saldo | PASS |
| Tabungan — riwayat | PASS |
| PDF customer dengan customer lain | PASS |
| PDF customer tanpa riwayat tabungan | PASS |
| Customer hanya tabungan | PASS |
| Customer hanya piutang | PASS |
| API `health` | PASS |
| API `validateConfig` | PASS |
| FIKA customer `2606030` — detail, riwayat, PDF | PASS |

### GAS Production Structure

Folder `code/` pada baseline ini dipertahankan sebagai source production yang telah diaudit:

```text
code/
├── Code.gs
├── Customer_API_V1.gs
├── Dashboard_Analytics_V1.gs
└── Production_Tabungan_V1.gs
```

File diagnostic/test obsolete yang dihapus dari source production:

- `Diagnostic_Customer_Financial_Overlap_V1.gs`
- `Diagnostic_Fika_Tabungan.gs`
- `Invoice_WhatsApp_V2.gs`

`vik.gs` juga tidak termasuk source production baseline apabila masih terdapat pada project GAS Development.

### Production Functions Preserved

Cleanup dilakukan dengan prinsip **tidak mengubah atau menghapus fungsi production yang masih menjadi dependency**.

Dependency Stage 6 yang sempat teridentifikasi dan dipulihkan:

- `validateStage6CustomerCode_`
- `validateStage6TransactionCode_`
- `getRingkasanPiutangPelanggan`
- `stage6AgeLabel_`
- `inspectPdfBytes_`
- `apiV1Pdf6D2WithFingerprint_`
- `apiV1Sha256Hex_`

Syntax production `getSemuaNotaOutstanding()` juga dipulihkan ke deklarasi fungsi yang benar.

### Customer V1

Customer V1 menggunakan pendekatan master-customer oriented untuk daftar customer aktif secara finansial.

Kontrak penting:

- saldo tabungan berasal dari `pelanggan.saldo_tabungan`
- saldo piutang berasal dari transaksi `penjualan.piutang`
- riwayat tabungan berasal dari tabel `tabungan`
- Customer V1 tidak memaksa seluruh kode transaksi piutang yang tidak terdapat pada master customer masuk ke daftar customer master

Kondisi customer yang telah diuji mencakup:

- hanya tabungan
- hanya piutang
- tabungan dan piutang
- tanpa riwayat tabungan
- PDF customer

### Recovery Point

Baseline sebelumnya **tetap dipertahankan dan tidak diubah**:

```text
stable/2026-10-04
29664e947f39dba74f83df18e7b784a455db06a2
```

Baseline baru:

```text
stable/2026-10-05
```

Aturan pengembangan berikutnya:

```text
stable/2026-10-05
       |
       +---- baseline / recovery point
       |
       +---- feature branch
       |
       +---- development GAS
       |
       +---- smoke test
       |
       +---- review
       |
       +---- baseline berikutnya
```

**Baseline ini tidak boleh diperlakukan sebagai tempat eksperimen langsung.** Perubahan berikutnya harus dimulai dari branch development/feature baru dan melewati pengujian sebelum menjadi baseline berikutnya.

### Cleanup Documentation

Audit dan keputusan cleanup lengkap dicatat pada:

`docs/GAS_CLEANUP_2026-10-05.md`

Status akhir:

**CLEANUP + SMOKE TEST: PASS — BASELINE 2026-10-05 READY**

---

## 27. Git Branch & Deployment Discipline

Mulai 2026-10-05, repository menggunakan aturan branch berikut sebagai **aturan kerja resmi**.

### Peran Branch

```text
main
 |
 +-- Source code aktif untuk admin.tbnusantara.com
 |
 +-- Versi utama yang sedang digunakan / dikembangkan
 |
 +-- Bukan tempat eksperimen sembarangan
 |
 +-- Perubahan masuk setelah melalui development, testing, dan review


stable/2026-10-05
 |
 +-- Baseline resmi
 |
 +-- Recovery point
 |
 +-- Tidak digunakan sebagai tempat eksperimen
 |
 +-- Tidak diubah setelah dikunci


stable/2026-10-04
 |
 +-- Recovery point lama
 |
 +-- Dipertahankan untuk historical recovery
```

### Branch Utama

**`main` adalah source utama untuk `admin.tbnusantara.com`.**

Commit yang berada pada `main` merepresentasikan versi aplikasi yang sedang dijadikan acuan utama untuk deployment/admin frontend.

Baseline resmi saat aturan ini ditetapkan:

```text
main
    = 94c5257c243e6ba54959c799ad7261f48091b2f6

stable/2026-10-05
    = 94c5257c243e6ba54959c799ad7261f48091b2f6
```

Kedua branch tersebut sengaja berada pada commit yang sama pada saat baseline 2026-10-05 ditetapkan.

### Aturan Pengembangan Fitur

Fitur baru **tidak dikerjakan langsung pada `main`** apabila masih bersifat eksperimen atau belum tervalidasi.

Alur standar:

```text
                  main
                   |
                   v
          feature/<nama-fitur>
                   |
                   v
          Development GAS
                   |
                   v
              Testing
                   |
                   v
               Review
                   |
                   v
              main
                   |
                   v
          Stable / Release
```

Contoh:

```text
main
 |
 +-- feature/customer-v2
 |
 +-- feature/dashboard-v2
 |
 +-- fix/pdf-transport-v3
```

Branch feature/fix digunakan untuk pekerjaan yang sedang dikembangkan. Setelah selesai dan terbukti aman, perubahan dapat diintegrasikan ke `main`.

### Aturan Baseline

Setelah `main` mencapai kondisi yang dianggap stabil dan telah melewati pengujian yang diperlukan, buat baseline baru:

```text
stable/YYYY-MM-DD
```

Contoh:

```text
stable/2026-10-05
stable/2026-10-15
stable/2026-11-01
```

Baseline adalah **checkpoint yang dapat digunakan untuk recovery**.

Baseline yang sudah dikunci tidak boleh diperlakukan sebagai branch eksperimen.

### Prinsip Recovery

Jika perubahan pada `main` menyebabkan masalah:

```text
main
 |
 X  masalah
 |
 v
stable/<baseline-terakhir>
 |
 v
recovery / rollback / diagnosis
```

Tujuannya agar pengembangan tidak menghilangkan versi terakhir yang sudah terbukti stabil.

### Aturan Penting

1. **`main` = source utama `admin.tbnusantara.com`.**
2. **`stable/*` = baseline/recovery, bukan tempat eksperimen.**
3. Fitur baru dibuat pada branch `feature/*` dari `main`.
4. Bug fix terisolasi dapat menggunakan branch `fix/*`.
5. Pengembangan backend tetap dilakukan dan diuji pada **Development GAS** sebelum dianggap siap.
6. Perubahan yang menyentuh accounting logic, API contract, PDF, atau business logic harus melalui testing dan review.
7. Jangan mengubah baseline lama hanya untuk mengikuti perkembangan fitur baru.
8. Setelah versi stabil baru tercapai, buat baseline baru.
9. Setiap perubahan harus dapat ditelusuri melalui commit Git.
10. Jika ada keraguan terhadap kondisi repository, **baseline terakhir yang sudah teruji menjadi titik referensi**, bukan asumsi dari percakapan lama.

### Rule: No Manual Code Changes

Untuk menjaga **traceability** dan audit trail repository, perubahan source code tidak boleh dilakukan dengan cara menambahkan atau mengubah kode secara manual di luar branch pekerjaan yang sedang dibahas.

Aturan ini berlaku bahkan untuk perubahan kecil, termasuk:

- menambah fungsi test;
- memperbaiki typo;
- mengubah satu baris JavaScript/CSS/GAS;
- menambah field API;
- perubahan dokumentasi yang menjelaskan perubahan code.

Semua perubahan harus:

1. dilakukan pada **branch development/feature/fix yang sedang aktif**;
2. ditulis ke repository melalui commit Git;
3. memiliki commit message yang menjelaskan tujuan perubahan;
4. dapat ditelusuri kembali ke file, commit, dan konteks pekerjaan;
5. diuji setelah perubahan bila perubahan tersebut memengaruhi runtime atau API.

ChatGPT tidak boleh meminta user untuk menyalin-tempel kode hasil perubahan secara manual sebagai bagian dari workflow normal. Jika perubahan repository memang diperlukan, perubahan tersebut harus dilakukan langsung pada branch yang sedang dibahas melalui GitHub/repository workflow.

Tujuannya bukan sekadar kerapian Git, tetapi menjaga **audit trail** sehingga perubahan sekecil apa pun dapat diketahui:

```text
Permintaan / Keputusan
        ↓
Branch aktif
        ↓
File yang diubah
        ↓
Commit
        ↓
Test / Review
        ↓
Baseline atau Merge
```

Pengecualian hanya untuk tindakan yang memang secara eksplisit membutuhkan input manual pada sistem eksternal, misalnya menjalankan test di Google Apps Script Development atau melakukan deployment Web App. Hasil tindakan tersebut tetap harus dicatat kembali di repository melalui dokumentasi/commit yang relevan.

### Tujuan Aturan Ini

README ini sengaja mencatat branch discipline agar konteks proyek tetap dapat dipahami walaupun pengembangan dilanjutkan pada percakapan ChatGPT yang berbeda.

Dengan demikian, percakapan baru tidak perlu menebak:

- branch mana yang aktif,
- branch mana yang menjadi baseline,
- branch mana yang boleh diubah,
- branch mana yang digunakan oleh `admin.tbnusantara.com`,
- atau dari mana pengembangan fitur baru harus dimulai.

**Rule of thumb:**

```text
ADMIN AKTIF
    -> main

BASELINE / RECOVERY
    -> stable/YYYY-MM-DD

FITUR BARU
    -> feature/<nama>

BUG FIX TERISOLASI
    -> fix/<nama>

SEBELUM MASUK main
    -> Development -> Test -> Review

SETELAH STABIL
    -> New Baseline
```


---

## UI/UX Polish V3 — Audit & Architecture Direction

**Branch:** `ui/ux-polish-v3`  
**Baseline:** `855992dd340720695a7abb164d06fa77110b2488`  
**Audit status:** COMPLETED — IMPLEMENTATION NOT STARTED

V3 is an incremental UI/UX and architecture refinement, **not a redesign from zero**.

### Objectives

- professional and consistent visual language,
- cleaner and more comfortable UX,
- compact executive-style Dashboard,
- clearer frontend module ownership,
- maintainable code structure,
- changes that remain understandable for future updates and feature development.

### Current architectural direction

```
index.html
   |
   v
assets/js/app.js
   |
   +-- api/
   |    +-- client.js
   |    +-- endpoints.js
   |
   +-- pages/
   |    +-- dashboard.js
   |    +-- pelanggan.js
   |    +-- piutang.js
   |
   +-- ui-polish.js
   |
   +-- components/
        (reserved for genuinely reusable UI components)
```

Current audit found that the foundation is good, but `dashboard.js` carries too many responsibilities: state, cache, normalization, shell rendering, calendar, charts, interaction and orchestration.

The agreed approach is **incremental extraction**, not a large rewrite.

### Dashboard V3 priorities

1. Omzet Penjualan
2. Laba Bulanan
3. Piutang Berjalan
4. Transaksi
5. Omzet Harian
6. Laba Harian
7. Kalender operasional
8. Source of truth

The main visual issue identified is excessive vertical space in some Dashboard chart compositions, especially around Omzet Harian. V3 will reduce this without changing the underlying data contract.

### CSS ownership direction

- `app.css` → application foundation, global layout and primitives.
- `ui-polish.css` → visual refinement layer.
- Future page-specific styling should have clear ownership.
- Avoid uncontrolled accumulation of unrelated CSS fixes.

### Business safety boundary

V3 must not silently alter:

- accounting logic,
- Piutang aging,
- Collection Priority,
- API contracts,
- SID Retail source-of-truth definitions,
- production GAS behavior,
- Piutang locked scope.

### Documentation rule

Meaningful V3 changes are recorded through:

1. Git commit history,
2. README for architecture, behavior, baseline and development rules,
3. `docs/` for detailed technical audits and decisions.

Detailed audit:

`docs/UI_UX_POLISH_V3_AUDIT.md`

### V3 workflow

```
AUDIT
  ↓
DESIGN
  ↓
IMPLEMENT
  ↓
VISUAL / FUNCTIONAL TEST
  ↓
REVIEW
  ↓
DOCUMENT
  ↓
COMMIT / PR
  ↓
MAIN
  ↓
NEW BASELINE
```

**Current decision:** no production/business logic was changed by the audit. The first implementation target is Dashboard composition, followed by responsive refinement, cross-page consistency, selective architecture cleanup, QA, and documentation.


## Dashboard V3 — Design Contract

Dashboard V3 has an approved design contract before implementation begins. The goal is a compact executive-style Dashboard with clear visual hierarchy and no change to accounting/API/business contracts.

Key composition:

- 4 compact KPI cards
- Desktop sales section approximately 70/30: Omzet Harian + Kalender
- Desktop profit section 50/50: Laba Bulanan + Laba Harian
- Source of Truth has lower visual priority
- Tablet/mobile progressively collapse to readable single-column sections
- Avoid excessive vertical whitespace

### Refresh / Loading UX

The Dashboard Refresh action is treated as an explicit interaction contract:

- disable the button while the request is running;
- preserve button dimensions to prevent layout shift;
- show a subtle rotating loading indicator and calm `Memuat…` state;
- keep dashboard-level loading feedback visible;
- restore the normal Refresh state after completion;
- respect `prefers-reduced-motion`.

This is visual/interaction behavior only and does not alter the Dashboard API or business logic.

Detailed contract:

`docs/DASHBOARD_V3_DESIGN_CONTRACT.md`


### Dashboard V3 — Phase 1 Composition Implemented

Phase 1 applies the approved composition contract without changing Dashboard data or API behavior.

Desktop layout is now explicitly organized as:

```
+---------------------------+-------------+
|       Omzet Harian        |  Kalender   |
|          ~70%             |    ~30%     |
+---------------------------+-------------+
|    Laba Bulanan           | Laba Harian |
+---------------------------+-------------+
|             Source of Truth             |
+-----------------------------------------+
```

The previous `grid-row: span 2` composition was removed because it made Omzet Harian inherit excessive vertical height from the panels beside it.

Spacing was tightened by reducing chart/header geometry while preserving readable interaction areas.

Responsive behavior:

- desktop: sales 70/30 + profit 50/50;
- tablet: single-column sections when the two-column layout becomes cramped;
- mobile: KPI remains 2 × 2 and dashboard sections stack vertically;
- no horizontal scrolling is introduced.

This phase is **visual/layout only**. No accounting, API, Piutang, Collection Priority, or backend contract was changed.

Implementation commit:

`7d2fdc81e5a4837b35e8256f52d1f6ad6bd14617`


### Dashboard V3 — Laba Bulanan Tooltip Polish (Thin Interaction Layer)

Setelah eksperimen tooltip sebelumnya di-rollback demi stabilitas, interaksi Laba Bulanan diterapkan kembali dengan pendekatan yang lebih kecil dan terisolasi.

Prinsip implementasi:

- **struktur SVG/chart tetap sama**;
- **perhitungan dan data rows tetap sama**;
- tidak mengubah API, accounting logic, sorting, skala, atau source of truth;
- tooltip hanya ditambahkan sebagai **interaction layer** setelah SVG selesai dirender;
- desktop: hover pada batang menampilkan tooltip;
- mobile: tap pada batang menampilkan tooltip;
- tooltip diposisikan relatif terhadap batang dan dibatasi agar tetap berada di dalam area chart;
- jika interaction layer gagal, SVG dasar tetap tampil dan native SVG `<title>` tetap menjadi fallback.

Implementation commits:

- `08bf7d21f5b761392126ba46db34330baa58ff95` — thin interaction layer
- `6fce4d321955a551fdc217e0ccb16f3792cc9236` — tooltip visual polish

Status:

**STABLE BASE CHART + ISOLATED TOOLTIP INTERACTION — PENDING USER VISUAL TEST**


## Supplier Hutang V1 — Frontend Integration

**Branch:** ui/ux-polish-v3  
**Status:** Backend/API HTTP contract PASS → frontend implementation started

Supplier Hutang V1 is integrated as a separate frontend page at #hutang-supplier.

### Frontend contract

- api.supplierHutang() → action=supplierHutang
- api.supplierHutangDetail(kodeSupplier) → action=supplierHutangDetail + kode_supplier

The frontend displays the tested backend contract and does not recalculate supplier balances in JavaScript.

Source contract:
- supplier code: pembelian.supplier
- supplier name: supplier.nama via supplier.kode
- outstanding: pembelian.hutang
- scope: pembelian.hutang_ke = supplier AND pembelian.hutang > 0

### UI behavior

- Supplier list is loaded once per page render.
- Search and pagination run in the browser.
- Detail is loaded on demand.
- Desktop uses a table; mobile uses supplier cards.
- Detail uses a modal with invoice-level outstanding balances.
- Refresh explicitly reloads the supplier list.
- No Customer, Piutang, Dashboard, Tabungan, PDF, or other business logic was changed by this integration.

### QA next step

1. Open #hutang-supplier.
2. Confirm 85 suppliers and total Rp1.181.540.221,79.
3. Search JAYA.
4. Open JAYA detail and confirm 30 invoices / Rp116.471.175,60.
5. Open AHE detail and confirm Rp12.105.000 invoice / Rp10.105.000 outstanding.
6. Test Refresh.
7. Test desktop and mobile layout.
8. Test API-offline behavior.

## Supplier Hutang V1 — Frontend Cache

**Status:** IMPLEMENTED — session cache mengikuti pola halaman Piutang/Customer.

Halaman Supplier Hutang sekarang menggunakan cache browser berbasis `sessionStorage` untuk daftar supplier.

### Contract

- cache key: `sidretail:supplier-hutang:v1`
- TTL: **2 menit**
- scope: daftar Supplier Hutang, bukan detail invoice
- cache hanya optimasi frontend; backend tetap source of truth

### Behavior

1. **Cache fresh (< 2 menit)**  
   Halaman langsung menggunakan data cache dan tidak meminta ulang daftar supplier ke backend.

2. **Cache stale (≥ 2 menit)**  
   Data cache tetap ditampilkan terlebih dahulu, kemudian frontend melakukan refresh dari backend di background.

3. **Manual Refresh**  
   Tombol Refresh selalu memaksa request terbaru ke backend dan memperbarui cache.

4. **Cache gagal dibaca/ditulis**  
   Aplikasi tetap berjalan normal dan menggunakan backend seperti biasa.

Detail supplier/aging tetap diambil on-demand melalui `supplierHutangDetail`; cache daftar tidak mencampur data detail.

### QA

Minimal test:

- buka Hutang Supplier setelah Piutang → tidak ada request daftar ulang jika cache masih fresh;
- tunggu/melewati TTL → data lama tampil lalu background refresh;
- klik Refresh → request backend benar-benar terjadi;
- pindah halaman/pencarian/pagination tetap bekerja dari data cache;
- buka Detail supplier tetap mengambil detail sesuai kebutuhan;
- refresh gagal saat cache tersedia tidak menghilangkan data yang sedang tampil.

## Supplier Hutang V1 — Umur Hutang (Aging)

**Status:** CONTRACT V1 APPROVED — backend implementation + deterministic contract test PASS + actual-data test PASS; HTTP test ready

Supplier Hutang V1 now has an explicit aging contract based only on verified SID Retail fields.

### Definition

The official term is **Umur Hutang / Aging**, not jatuh tempo.

Source fields:

- invoice date: `pembelian.tanggal`
- outstanding balance: `pembelian.hutang`
- supplier scope: `pembelian.hutang_ke = 'supplier'`
- outstanding filter: `pembelian.hutang > 0`

Audit V1 verified the observed invoice date format as `DD/MM/YYYY`.

### Aging Contract

| Umur Hutang | Bucket |
|---:|---|
| 0–30 hari | Normal |
| 31–60 hari | Perlu Perhatian |
| 61–120 hari | Tinggi |
| ≥121 hari | Urgent |

Calculation:

`umur_hari = tanggal_acuan - tanggal_nota`

The backend is responsible for calculating aging. The frontend only displays the API result.

### Important Boundary

Aging is **not** a due-date calculation.

No verified supplier payment-term or due-date field has been established. Therefore V1 does not invent:

- termin pembayaran,
- tanggal jatuh tempo,
- payment term per supplier,
- or other credit assumptions.

The existing `pembelian.hutang` remains the source of truth for the outstanding balance. Aging only adds a time dimension to that existing balance.

Detailed contract:

`docs/SUPPLIER_HUTANG_AGING_V1_CONTRACT.md`

### Implementation Status

Backend Supplier Hutang V1 sekarang sudah menghitung dan mengembalikan:

- `umur_hari`
- `aging_bucket`

Perhitungan dilakukan di backend berdasarkan kontrak yang telah disetujui.

Contract test dengan tanggal referensi deterministic sudah **PASS**, termasuk boundary 30, 60, dan 121 hari.

Actual-data validation terhadap data Supplier Hutang nyata sudah **PASS**. Test read-only yang digunakan:

`testSupplierHutangAgingDataV1()`

Default supplier test: `JAYA`.

Test ini memeriksa:

- detail aktual berhasil dibaca;
- setiap nota memiliki `umur_hari` dan `aging_bucket`;
- total `sisa_hutang` dari detail tetap sama dengan summary API;
- distribusi bucket dapat diamati.

Hasil actual-data test JAYA:

- 30 nota outstanding;
- total hutang Rp116.471.175,60;
- balance match: PASS;
- fields complete: PASS;
- bucket: Normal 7, Perlu Perhatian 9, Tinggi 13, Urgent 1.

HTTP validation read-only sekarang tersedia melalui:

`testSupplierHutangAgingHttpV1()`

Test ini memvalidasi jalur Web App Development penuh dari `doGet` sampai payload `supplierHutangDetail`, termasuk HTTP 2xx, API success, field aging, konsistensi total, dan keberadaan source contract aging.

**Next manual test:** jalankan `testSupplierHutangAgingHttpV1()` pada deployment Web App Development. Hasil HTTP test harus PASS sebelum frontend mulai menampilkan aging.

### Development Workflow

Tahap berikutnya tetap mengikuti:

`CONTRACT → BACKEND → ACTUAL DATA TEST → HTTP TEST → FRONTEND → UI/UX → QA → DOCUMENTATION`

Tidak ada perubahan accounting logic atau perhitungan saldo Supplier Hutang yang dilakukan oleh aging.



## Supplier Hutang V1 — Single Scroll Detail Popup

**Branch:** `ui/ux-polish-v3`

Popup detail Supplier Hutang menggunakan satu area scroll untuk tabel nota. Panel popup tidak lagi membuat scrollbar kedua di luar area daftar nota.

### UI behavior

- Header popup dan ringkasan saldo tetap berada di atas.
- Area tabel nota menangani scroll vertikal dan horizontal.
- Scrollbar tabel dibatasi pada area daftar nota, dengan batas tinggi responsif.
- Perubahan hanya pada CSS frontend; data, aging, API, dan perhitungan saldo tidak berubah.

### QA manual

- Buka Hutang Supplier → Detail supplier dengan banyak nota.
- Pastikan hanya area daftar nota yang bisa digulir.
- Pastikan header dan ringkasan tetap terlihat saat daftar nota digulir.
- Uji scroll horizontal bila tabel lebih lebar dari popup.
- Uji desktop dan mobile.


### Supplier Hutang V1 — Detail Scroll Aligned with Piutang

Perbaikan scroll popup Hutang Supplier mengikuti pola yang sudah digunakan popup Detail Piutang:

- panel popup dibatasi tinggi maksimum;
- `.modal-body` menjadi satu-satunya area scroll vertikal;
- tabel nota hanya menangani overflow horizontal;
- header popup dan ringkasan ikut berada dalam area konten yang digulir, sama seperti pola Detail Piutang;
- batas tinggi mobile mengikuti tinggi viewport.

Dengan demikian, tidak ada lagi area scroll vertikal terpisah pada tabel nota. Perubahan hanya pada CSS; API, saldo, dan perhitungan aging tidak berubah.

**QA browser tetap diperlukan** untuk memastikan perilaku sesuai pada desktop dan mobile.

---

## Handoff untuk Chat Baru — PDF Hutang Supplier

Untuk melanjutkan pekerjaan PDF Hutang Supplier dari chat baru, baca dokumen handoff berikut sebelum mengubah kode:

- [`docs/HANDOFF_SUPPLIER_HUTANG_PDF.md`](docs/HANDOFF_SUPPLIER_HUTANG_PDF.md)

Dokumen tersebut mencatat keputusan desain, pilihan logo utama, temuan audit backend, kondisi implementasi saat ini, batasan Production/Development, rencana kerja, kriteria pengujian, dan prompt untuk memulai chat baru. **Status saat dicatat: PDF Hutang Supplier belum diimplementasikan dan belum diuji.**



## Supplier Hutang PDF — Source Audit (2026-10-10)

Source-code audit recorded in [`docs/SUPPLIER_HUTANG_PDF_SOURCE_AUDIT_2026-10-10.md`](docs/SUPPLIER_HUTANG_PDF_SOURCE_AUDIT_2026-10-10.md).

Confirmed source contract remains `pembelian.hutang` for outstanding balance, filtered by `pembelian.hutang_ke = 'supplier'` and `pembelian.hutang > 0`. Current supplier detail source returns invoice header fields only; purchase item-detail fields have not been verified. PDF supplier endpoints are not yet implemented. The selected blue/orange/gray logo is not present in `assets/img/` (only `.gitkeep` exists), so logo integration remains blocked pending a usable asset.

**Status:** source-code audit complete; Development HTTP/browser tests pending; supplier PDF features not implemented. Production/stable branches remain untouched.


## 9B. Audit Snapshot GAS — Supplier Hutang PDF (2026-10-12)

Snapshot GAS dari pengguna telah diperiksa secara statis tanpa mengubah fungsi produksi atau deployment. Laporan lengkap: [`docs/GAS_SNAPSHOT_AUDIT_SUPPLIER_HUTANG_PDF_2026-10-12.md`](docs/GAS_SNAPSHOT_AUDIT_SUPPLIER_HUTANG_PDF_2026-10-12.md).

Temuan utama:
- `Code.gs` sudah mendaftarkan action `supplierHutang` dan `supplierHutangDetail`; endpoint PDF supplier belum ada.
- Endpoint PDF piutang pelanggan tidak boleh digunakan untuk hutang supplier.
- `getSupplierHutangDetailV1()` membatasi hasil ke 500 nota tanpa indikator truncation. Summary detail dihitung dari baris yang dikembalikan, sehingga berpotensi tidak lengkap.
- `summary.total_nilai_nota` pada detail mencakup nilai nota outstanding yang dikembalikan, bukan seluruh histori supplier.
- Payload detail belum menyertakan nama supplier atau rincian item pembelian yang terverifikasi.
- Modul audit supplier bersifat read-only menurut source; audit runtime Development tetap diperlukan.
- Deployment GAS Development belum diverifikasi terhadap snapshot ini. Implementasi PDF dan pengujian browser masih pending.

Commit dokumentasi audit: [`35eb112`](https://github.com/klungdingbrag/siddev/commit/35eb1123e8e2aceb48eb21ac7a04d2299400a77f).


## Supplier Hutang PDF — Development Data Test (2026-10-12)

Read-only tests `testSupplierHutangV1()` and `testSupplierHutangDetailV1('JAYA')` were run directly in Apps Script. Both completed successfully and received HTTP 200 / API status `success` from SID Retail.

JAYA reconciliation:
- List aggregation: 30 outstanding notes, Rp116.471.175,60.
- Detail response: 30 outstanding notes; `summary.total_nilai_nota` and `summary.total_hutang` both Rp116.471.175,60.
- The oldest returned invoice is 128 days old and classified `Urgent`.

This is an actual-data reconciliation for JAYA only. The pasted list log was truncated, so it does not independently verify the entire supplier count or global total. These were direct Apps Script function tests, not a complete Web App dispatcher/browser test. PDF supplier remains unimplemented and untested. The 500-note detail limit still requires a completeness guard/strategy before reports can be considered complete for every supplier.

See `docs/GAS_SNAPSHOT_AUDIT_SUPPLIER_HUTANG_PDF_2026-10-12.md` and `docs/HANDOFF_SUPPLIER_HUTANG_PDF.md` for details.


---

## Supplier Hutang PDF V1 — Implementation Draft (2026-10-12)

Two new Development-only feature actions are being prepared on `ui/ux-polish-v3`:

- `pdfSupplierHutangSummaryV1` — summary and complete outstanding-note list for one supplier.
- `pdfSupplierHutangInvoiceV1` — one selected outstanding supplier note.

New backend file: `code/Supplier_Hutang_PDF_V1.gs`. The existing `supplierHutang`, `supplierHutangDetail`, and customer PDF generators are not rewritten. The supplier PDF source contract remains `pembelian.hutang`, with scope `pembelian.hutang_ke = 'supplier'` and `pembelian.hutang > 0`. The invoice PDF is a generated debt-position report, not the supplier's original invoice; item-level details are omitted until a source contract is verified.

The frontend now has a Ringkasan PDF button and PDF action for each outstanding note, with PDF byte checks before opening/downloading. The summary query rejects output at its 5,000-row safety cap instead of silently treating a potentially truncated list as complete.

**Status: implementation draft, not runtime-accepted.** Static syntax checks passed, but no Development Web App PDF request or browser download test has been completed. The generator requires the selected blue/orange/gray logo at `assets/img/logo-cv-nusantara.png`; the exact PNG has not yet been committed at that path. Do not deploy to Production or mark the feature complete until the logo is committed and both PDF actions pass Development/browser tests.

Detailed progress, limitations, and next tests: [Supplier Hutang PDF handoff](docs/HANDOFF_SUPPLIER_HUTANG_PDF.md).


### Development error follow-up — dispatcher action not recognized (2026-10-12)

User reported: `Action API V1 tidak dikenal: pdfSupplierHutangSummaryV1`.

Inspection of the current GitHub branch `ui/ux-polish-v3` confirms:
- `code/Code.gs` contains `case 'pdfSupplierHutangSummaryV1'` and calls `getPdfSupplierHutangSummaryV1(...)`.
- It also contains `case 'pdfSupplierHutangInvoiceV1'`.
- `assets/js/api/endpoints.js` sends the exact action name `pdfSupplierHutangSummaryV1`.

Therefore, the error is consistent with the active GAS Web App deployment executing an older/different `Code.gs` (or a different GAS project/deployment), not with the action name missing from the current GitHub source. This diagnosis is based on source comparison; the active deployment identity/version has not yet been independently verified.

**Next safe action:** in the Development GAS project only, synchronize the dispatcher from this branch's `code/Code.gs` and ensure `Supplier_Hutang_PDF_V1.gs` is present in the same project; save and create a new Development deployment version (or update the existing Development deployment to a new version). Then re-test the summary action. Do not change Production/stable. If the same error persists, verify the frontend's configured Web App URL points to that Development deployment and inspect its deployed version. This step is required before testing logo/PDF generation.


### Logo asset path correction (2026-10-12)

The selected logo has now been committed in `assets/img/CV. NUSANTARA BUILDING MATERIAL LOGO.png` (alongside `assets/img/Stempel TB Nusantara.png`). The PDF generator previously requested the nonexistent `assets/img/logo-cv-nusantara.png`, which caused HTTP 404. Commit `3e1237fc5ac2a20b7807da91525ccc87af2d9fba` updates `SUPPLIER_HUTANG_PDF_V1.logoUrl` to the existing logo path, URL-encoded for spaces. This fixes the path mismatch in GitHub source; it does **not** prove the GAS Development deployment has received the update or that PDF generation passes. Re-sync this file to Development GAS, deploy a new Development version, then test both PDF actions. Do not touch Production/stable.


### Supplier PDF logo cache size error fix (2026-10-12)

Development GAS reported `Exception: Argument too large: value` at `Supplier_Hutang_PDF_V1.gs:183`. The cause was caching the full base64-encoded logo data URI in `CacheService`, whose per-value limit can be exceeded by an image. Commit `da66e019d0cdf739c5480d7ff88d788e9c3b89f5` removes caching of the data URI and fetches the logo for each PDF request instead. This avoids the oversized cache value without changing supplier balances, existing API behavior, or Production/stable. The fix is committed to `ui/ux-polish-v3`; it must still be synchronized to Development GAS and tested at runtime before acceptance.


### Supplier Hutang PDF — Totals and Signature Layout (2026-10-12)

The supplier PDF layout now places the totals **after the note table**, followed by two blank signature areas: **Supplier / Penerima** and **TB Nusantara**. The earlier summary KPI cards above the table were removed so the total is visible directly after the listed notes.

Implementation commit on `ui/ux-polish-v3`: `4e26c65fa8bb70ce479279075a786fef90a3979c`.

This is a presentation-only change; supplier SQL, balance source (`pembelian.hutang`), dispatcher actions, and production/stable branches are unchanged. Runtime verification is pending: sync the updated `code/Supplier_Hutang_PDF_V1.gs` to GAS Development, generate both PDFs, and inspect the total row and signature placement, including the multi-page summary PDF.


### Supplier PDF — audit detail barang pembelian (2026-10-12)

Audit kode menunjukkan PDF per nota supplier saat ini hanya membaca header `pembelian` (`kode`, `tanggal`, `jumlah`, `hutang`), sehingga nama barang, qty, satuan, harga dan subtotal memang belum diambil.

Fungsi nota pelanggan `getNotaTransaksi()` di `code/Code.gs` menggunakan `itempenjualan`, tetapi itu bukan bukti bahwa supplier purchase items menggunakan tabel/kontrak serupa. `itempembelian` baru merupakan hipotesis kandidat, belum terverifikasi dari database Development.

Diagnostic read-only ditambahkan: `code/Supplier_Purchase_Items_Audit_V1.gs`, commit `3f0a9f1aea9fda2c01eb8dbca92aa301ad6f84f2`. Jalankan `auditSupplierPurchaseItemsV1()` pada GAS Development setelah menyalin file dari branch. Fungsi ini memeriksa header sampel `BARU / R21-071026001` dan mencoba `SELECT * FROM itempembelian WHERE kode = ... LIMIT 20`; hasilnya harus ditinjau sebelum menganggap nama tabel/kolom sebagai kontrak valid.

Handoff lengkap dan langkah uji tercatat di `docs/HANDOFF_SUPPLIER_HUTANG_PDF.md`. Audit ini tidak mengubah generator PDF, query hutang, dispatcher, atau production/stable. Implementasi rincian barang ditahan sampai output database Development membuktikan sumber data dan rekonsiliasi nota.

### Supplier purchase item audit (Development only)

A read-only diagnostic is available on branch `ui/ux-polish-v3`: [`code/Supplier_Purchase_Items_Audit_V1.gs`](https://github.com/klungdingbrag/siddev/blob/ui/ux-polish-v3/code/Supplier_Purchase_Items_Audit_V1.gs). Run `auditSupplierPurchaseMultiItemV1()` in GAS Development to find and reconcile a multi-item supplier purchase note, or pass a known supplier and invoice code. This is an audit only; it does not change PDF output or production. See [the supplier PDF handoff](docs/HANDOFF_SUPPLIER_HUTANG_PDF.md) for steps and limitations.

### Supplier invoice PDF item-detail draft

Read-only Development audit confirmed that `itempembelian` returned two item rows for sample invoice `R21-020722001` and their subtotals reconciled to the header total (Rp3.985.000). Commit `4bae10ee244259d2fc80af2985642e18ef74269d` adds item-detail rendering to the isolated supplier invoice PDF source on `ui/ux-polish-v3`. This is a source draft, not yet runtime-accepted: sync to GAS Development and test a multi-item invoice with outstanding debt before claiming success. See [handoff](docs/HANDOFF_SUPPLIER_HUTANG_PDF.md).

The multi-item diagnostic now searches for invoices that also have outstanding debt (`p.hutang > 0`) so the next runtime test can exercise the actual supplier-hutang PDF path. Commit: `70ab9f3f9cccaac11ab75e1d573f609e3b045735`. Runtime test remains pending.


### Supplier Hutang PDF — Invoice totals layout update (2026-10-12)

Approved layout for the per-invoice PDF places a right-aligned, vertically stacked **Total Nota**, **Bayar**, and **Sisa Hutang** block immediately below **Total Subtotal Barang** and above the signature areas. **Sisa Hutang** is emphasized with bold text and a pale-blue background/blue rule. Source commit: [4e7b531a4ba37f25ba147529c7d5fda3481e4702](https://github.com/klungdingbrag/siddev/commit/4e7b531a4ba37f25ba147529c7d5fda3481e4702) on `ui/ux-polish-v3`. The displayed Bayar is currently inferred as `max(0, Total Nota - Sisa Hutang)`; verify partial-payment cases in GAS Development before accepting. This is source-only until runtime PDF/browser validation is complete. Production/stable is untouched.


### Supplier Hutang PDF — ringkasan pembayaran pada PDF ringkasan (2026-10-12)

Atas permintaan pengguna, PDF Ringkasan Hutang Supplier juga menampilkan blok nominal di bawah tabel nota dan di atas tanda tangan: **Total Nota**, **Bayar**, dan **Sisa Hutang**. Total Nota dan Sisa Hutang menggunakan agregat nota outstanding pada laporan; Bayar ditampilkan sebagai `max(0, totalNota - totalHutang)`. Baris Sisa Hutang menggunakan penekanan visual yang sama seperti PDF per nota. Source commit: [150a775a39f0cf492edf66ff0c1e80559409eccb](https://github.com/klungdingbrag/siddev/commit/150a775a39f0cf492edf66ff0c1e80559409eccb), branch `ui/ux-polish-v3`.

**Status:** source-only, belum divalidasi melalui PDF yang dihasilkan GAS Development. Nilai Bayar adalah selisih agregat Total Nota dan Sisa Hutang, bukan rekonstruksi transaksi pembayaran terpisah. Uji output PDF dan rekonsiliasi nominal sebelum menerima perubahan. Production/stable tidak disentuh.


## Supplier Global Payment — Planning

**Status: planning only. No payment UI or write path is active.** The supplied SID Retail API examples show a URL pattern of `/api/{api-key}/{transaction-code}/{command}`, with MySQL-style commands. The examples demonstrate `SELECT` and `DELETE`, but do not define an approved supplier-payment procedure. They do not establish support for `INSERT`/`UPDATE`, atomic transactions/rollback, duplicate protection, partial-failure recovery, or the required cash-ledger effects. A successful read or a generic SQL endpoint is not sufficient evidence to write payment records safely.

The user currently has only the API key and the GAS project, not the POS server handler or a documented write contract. Therefore, do not issue write commands or enable payment storage against Production. Before implementation, obtain and verify the POS provider's supported supplier-payment command/endpoint and its transaction, idempotency, and failure-handling behavior, preferably in an isolated Development environment.

Planned product behavior, once that write contract is confirmed:

- A dedicated supplier-payment UI, separate from the existing read-only Supplier Hutang view.
- One supplier and one entered global payment amount; preview allocation FIFO by oldest invoice date, with a deterministic invoice-code tie-breaker.
- Partial payment per invoice is allowed; reject an amount exceeding that supplier's total open balance.
- Persist only through the verified supported write mechanism. Do not blindly retry payment writes.
- Offer a WhatsApp share link only after the server confirms the payment was recorded; build the message from the confirmed transaction.
- Returns are excluded from this feature because they are handled by the POS server.

The read-only V1–V7 supplier-payment diagnostic GAS scripts have been removed from the current source tree after the audit. Their execution findings and limitations remain documented in [Diagnostic V6](docs/SUPPLIER_PAYMENT_GLOBAL_V1_DIAGNOSTIC_V6.md) and [Diagnostic V7](docs/SUPPLIER_PAYMENT_GLOBAL_V1_DIAGNOSTIC_V7.md), and in Git history. These diagnostics did not authorize or perform payment writes.


## UI/UX Stabilization — 2026-10-15

Frontend-only refinements on `feature/supplier-payment-global-v1`:

- Supplier Hutang currency display now preserves up to two decimal places when the source contains fractional values.
- Supplier Hutang distinguishes server-refreshed data, cached data, refresh-in-progress, and unavailable data. A failed refresh keeps the existing cached totals visible and identifies the failed refresh.
- SPA navigation announces the active page with `aria-current`, updates the document title, and moves focus to the main content after route changes. The mobile drawer is removed from keyboard navigation while closed and returns focus to its menu button when dismissed with Escape or the backdrop.
- Modal focus handling now detects visibility changes on modal wrappers, so opening/closing the detail dialogs can move and restore focus.
- API health polling pauses while the page is hidden and backs off up to five minutes after repeated failures. Failure of an unrelated API action no longer marks the global server status offline.
- UI asset query versions were updated so browsers request the refined files.

These changes do not modify SID Retail queries, accounting rules, GAS endpoints, or Production. Status: source changes are committed; perform browser review on Development before accepting the visual result.

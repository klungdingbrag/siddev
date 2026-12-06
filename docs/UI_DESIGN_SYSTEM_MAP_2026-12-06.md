# Peta Token dan Komponen UI — 2026-12-06

**Branch:** `ui/ux-polish-v3`  
**Status tahap:** **SELESAI — pemetaan source-level**  
**Perubahan runtime/CSS:** tidak ada. Dokumen ini hanya mencatat kondisi source dan urutan kerja berikutnya.  
**Batas visual:** snapshot browser yang tersedia pada audit ini adalah halaman Tabungan Pelanggan pada viewport sempit. Halaman lain, desktop/tablet, modal, dan cetak belum diperiksa visual secara menyeluruh pada sesi ini.

## Ringkasan

Aplikasi menggunakan vanilla CSS, bukan Tailwind. Font utama adalah Inter dengan fallback system UI. Tampilan memakai dasar netral terang, biru sebagai warna aksi utama, dan warna semantik untuk sukses, peringatan, serta error.

Pola visualnya sudah cukup konsisten, tetapi implementasinya tersebar dalam dua lapisan global dan beberapa stylesheet khusus halaman. Variasi lama dan baru berjalan berdampingan. Ini bukan alasan untuk melakukan migrasi besar; peta ini menjadi acuan agar perapihan berikutnya sempit dan bisa ditinjau per tahap.

## Urutan stylesheet

Dari `index.html`:

1. `assets/css/app.css` — fondasi tipografi, shell, navigasi, heading, tombol dasar, panel, kartu ringkasan, toolbar, tabel, modal, layout Dashboard, dan breakpoint umum.
2. `assets/css/ui-polish.css` — token `--ui-*`, fokus dan hover, ikon aksi, spinner, penyempurnaan visual, tema sidebar terang, serta override responsif untuk komponen bersama.
3. `assets/css/invoice.css` — editor dan pratinjau Invoice, detail dokumen, serta aturan print A4. Banyak penyesuaian historis ditambahkan bertahap.
4. `assets/css/calculator.css` — kalkulator pajak dan kontrol input.
5. `assets/css/tabungan-pelanggan.css` — daftar/kartu tabungan, riwayat, modal, dan status.
6. `assets/css/nippon-price-list.css` — daftar harga Nippon Paint, kalkulator HPP warna, serta status cache.
7. `assets/css/bonus-tukang.css` — periode, ringkasan, tabel/kartu tukang, detail proyek, dialog, dan status cache.

Urutan muat adalah bagian dari cascade. Kesamaan selector tidak cukup untuk menyatakan duplikat; aturan yang datang belakangan dapat menjadi override yang disengaja.

## Peta token

### Fondasi `app.css`

| Token | Nilai | Peran |
| --- | --- | --- |
| `--bg` | `#f4f6f8` | Latar aplikasi |
| `--surface` | `#ffffff` | Permukaan kartu/panel |
| `--surface-soft` | `#f8fafc` | Permukaan sekunder |
| `--border` | `#e4e8ed` | Garis pemisah |
| `--text` | `#17202a` | Teks utama |
| `--muted` | `#6b7280` | Teks sekunder |
| `--accent` | `#1f6feb` | Aksen/aksi utama dasar |
| `--accent-soft` | `#eaf2ff` | Latar aksen lembut |
| `--success` | `#15803d` | Keberhasilan |
| `--sidebar` | `#101828` | Nilai awal sidebar; kemudian ditimpa tema terang |
| `--sidebar-muted` | `#98a2b3` | Teks sidebar awal |
| `--radius` | `16px` | Radius kartu umum |
| `--shadow` | `0 8px 30px rgba(16,24,40,.06)` | Bayangan kartu umum |

### Lapisan `ui-polish.css`

Token yang terlihat pada deklarasi `:root`:

| Token | Nilai | Peran |
| --- | --- | --- |
| `--ui-primary` / `--ui-primary-dark` | `#2563eb` / `#1d4ed8` | Aksi biru dan hover |
| `--ui-success` / `--ui-success-dark` | `#16a34a` / `#15803d` | Status/aksi hijau |
| `--ui-danger` | `#dc2626` | Error/destruktif |
| `--ui-warning` | `#d97706` | Peringatan |
| `--ui-focus` | `rgba(37,99,235,.18)` | Cincin fokus |
| `--ui-shadow-soft` / `--ui-shadow-action` | `0 8px 24px rgba(16,24,40,.07)` / `0 5px 14px rgba(16,24,40,.10)` | Elevasi lembut/aksi |

Dokumentasi audit terdahulu mencatat token UI tambahan yang juga didefinisikan di file ini: `--ui-surface-raised`, `--ui-surface-subtle`, `--ui-border-soft`, `--ui-border-strong`, `--ui-text-strong`, `--ui-text-body`, `--ui-text-muted`, `--ui-primary-soft`, `--ui-success-soft`, `--ui-danger-soft`, `--ui-warning-soft`, `--ui-radius-sm/md/lg`, dan `--ui-shadow-card/hover`.

### Token halaman dan nilai langsung

- Beberapa halaman memakai token global, tetapi juga mengandalkan alias seperti `--text-muted`, `--text-color`, `--border-color`, `--primary`, dan `--ui-border-soft` dengan fallback.
- Invoice, Kalkulator, Bonus Tukang, dan sebagian status halaman memiliki nilai warna langsung (misalnya navy kop Invoice, warna status, atau latar khusus). Nilai ini berfungsi sebagai aksen/semantik lokal, tetapi belum seluruhnya menjadi alias token.
- Perbedaan biru `#1f6feb` dan `#2563eb` adalah dua nilai aksen yang sama-sama hidup. Belum ada bukti visual bahwa perbedaan ini merusak halaman; konsolidasi nilai perlu dilakukan hanya setelah pemetaan pemakaian dan tinjauan cascade.
- Status sukses, warning, dan error memakai beberapa gradasi yang berbeda antarhalaman. Pertahankan warna khusus yang memiliki makna atau kebutuhan kontras sebelum menyamakan nilainya.

## Peta tipografi dan angka

| Area | Pola source saat ini | Catatan |
| --- | --- | --- |
| Font aplikasi | Inter, ui-sans-serif, system-ui, Segoe UI, sans-serif | Dideklarasikan pada `html, body` di `app.css`; kontrol form mewarisi font |
| Hierarki halaman | eyebrow kecil uppercase, heading halaman, deskripsi muted | Pola umum ada, ukuran tertentu diatur ulang di stylesheet halaman |
| Form | Label tebal kecil, bantuan lebih kecil dan muted | Kalkulator dan halaman lain memiliki ukuran lokal |
| Data angka | `font-variant-numeric: tabular-nums` pada banyak nominal/jumlah | Baik untuk perataan angka; belum universal di setiap angka tabel |
| Invoice cetak | Ukuran eksplisit dalam pt pada media print | Tetap lokal agar hasil cetak tidak terkena skala layar |

Belum ada satu skala tipografi bernama seperti `--font-size-*` atau `--line-height-*` yang dipakai lintas halaman. Nilai px/rem/pt campuran di halaman khusus merupakan kebutuhan berbeda, terutama untuk cetak.

## Peta komponen

| Komponen | Selector/pola utama | Pemilik utama | Status konsistensi |
| --- | --- | --- | --- |
| Shell dan sidebar | `#app`, `.sidebar`, `.app-shell`, `.nav-item`, `.brand` | `app.css`, tema/override `ui-polish.css` | Layout dasar dan warna dipisah; sidebar akhir bertema terang |
| Heading halaman | `.page-heading`, `.eyebrow`, `.page-description` dan modifier halaman | `app.css` + halaman | Pola sama, alignment/breakpoint bervariasi secara disengaja |
| Tombol umum | `.btn`, `.btn-primary`, `.btn-light` | `app.css`, diperhalus `ui-polish.css` | Basis bersama ada; tombol khusus masih memiliki styling lokal |
| Aksi kecil | `.icon-btn`, `.mini-action`, `.action-icon` | `app.css`, `ui-polish.css` | SVG action icon memiliki ukuran stabil; beberapa kontrol tetap memakai karakter/glyph |
| Panel/kartu | `.card.panel`, `.summary-card`, `.stat-card`, kartu halaman | `app.css` + CSS halaman | Permukaan netral dan border serupa; radius, padding, shadow bervariasi |
| Toolbar/pencarian | `.toolbar`, `.search-box`, `.page-size` | `app.css` + breakpoint/halaman | Desktop dan tablet mendapat susunan berbeda; perlu diuji sebelum standardisasi |
| Tabel | `.data-table` dan tabel khusus halaman | `app.css` + CSS halaman | Header/angka memakai pola umum; grid kolom harus lokal karena jumlah/isi kolom berbeda |
| Kartu data responsif | `.mobile-data-cards`, `.savings-data-card`, `.bonus-worker-card`, kartu Nippon | CSS global/halaman | Strategi responsif serupa, struktur markup dan breakpoint tidak sepenuhnya sama |
| Dialog/modal | `.modal`, `.modal-panel`, dialog khusus invoice/bonus/Nippon | `app.css` + `ui-polish.css` + halaman | Overlay/fondasi bersama; ukuran dan scroll berbeda menurut konten |
| Status/loading | `.table-state`, spinner, badge cache/status, feedback halaman | `ui-polish.css` + halaman | Makna serupa tetapi nama, warna, dan markup lokal |
| Input/select | `input/select`, `.contact-input`, `.calculator-field`, field halaman | `app.css` + halaman | Fokus dasar bersama; beberapa halaman menetapkan ring, border, dan tinggi lokal |
| Cetak/PDF | aturan `@media print`, khususnya Invoice; PDF lain dari GAS | `invoice.css` dan GAS | Jangan gabungkan dengan aturan layar; PDF GAS tidak diatur CSS halaman biasa |

## Istilah UI yang perlu dijaga

| Konsep | Bentuk yang disarankan | Aturan pemakaian |
| --- | --- | --- |
| Dokumen penjualan dari POS | **Nota** | Gunakan untuk nomor/riwayat transaksi POS |
| Dokumen yang dibuat melalui halaman Invoice | **Invoice** | Gunakan untuk fitur dan dokumen Invoice |
| Nilai uang yang masih menjadi kewajiban pelanggan | **Piutang** atau **Saldo Piutang** | Pilih sesuai konteks ringkasan vs nilai akun |
| Nilai uang pelanggan yang disimpan | **Tabungan** atau **Saldo Tabungan** | Gunakan “Saldo Tabungan” untuk nilai nominal |
| Informasi kesegaran hasil | **Status Data** + waktu pembaruan | Bedakan “Siap”, “Menggunakan cache”, “Memperbarui”, dan “Gagal” secara konsisten |
| Aksi perbarui data | **Refresh** atau **Muat ulang** | Pilih satu istilah UI; kode boleh tetap menggunakan identifier teknis |

Ini adalah panduan konsistensi untuk perubahan berikutnya, bukan instruksi mengganti seluruh tulisan tanpa pengecekan konteks.

## Titik perhatian yang dipetakan

1. `app.css` dan `ui-polish.css` sama-sama menyentuh komponen bersama. Override warna dan breakpoint sering disengaja; jangan hapus hanya karena nama selector sama.
2. Token dasar dan `--ui-*` belum seluruhnya terhubung satu sama lain. Ini kandidat konsolidasi bertahap setelah pemakaian alias diperiksa.
3. CSS halaman memiliki tingkat pengelompokan berbeda. `invoice.css` dan `bonus-tukang.css` memuat banyak penyesuaian bertahap; jangan format ulang besar-besaran bersamaan dengan perubahan visual.
4. Radius kartu umum berpusat sekitar 12–16px, tetapi terdapat variasi lokal. Shadow juga lokal di beberapa kartu.
5. Aksi tombol utama/sekunder dapat dikenali, tetapi ada tombol halaman dengan styling mandiri. Jangan mengubah semantic/warna tombol sebelum semua state (normal, hover, focus, disabled, loading) ditinjau.
6. Ukuran breakpoint tidak tunggal: terlihat batas 420, 520, 640, 700, 760, 800, 900, 1100, 1200, 1260, dan 1400px di stylesheet. Sebagian adalah kebutuhan komponen; evaluasi per komponen, bukan menyamakan angka secara menyeluruh.
7. Pemeriksaan visual audit ini hanya mengamati satu halaman Tabungan pada viewport sempit. Tampilan lain membutuhkan pemeriksaan browser pada tahap validasi sebelum perubahan stylesheet.

## Tahapan dan status

| Tahap | Hasil yang diharapkan | Status |
| --- | --- | --- |
| 1. Peta token dan komponen | Inventaris warna, tipografi, pola komponen, pemilik CSS, istilah, dan batas pemeriksaan | **SELESAI** |
| 2. Klasifikasi duplikasi aman | Tandai duplikat identik per selector, deklarasi, urutan, dan media query; jangan hapus override yang berdampak | **SELESAI — source-level** |
| 3. Pembersihan duplikat source | Hapus pengulangan identik yang selector-nya tunggal; pertahankan deklarasi terakhir | **SELESAI — 46 deklarasi identik dibersihkan** |
| 4. Pertahankan batas stylesheet | Invoice, Kalkulator, PDF, serta breakpoint khusus tetap terpisah tanpa alasan teknis untuk menggabungkan | **DIJAGA — tidak digabung** |
| 5. Pemeriksaan tampilan | Desktop, tablet, mobile, modal, serta cetak | **SELESAI — pengguna melaporkan normal (2026-12-06)** |
| 6. Konsolidasi token/alias | Alias exact-equivalent diarahkan ke token dasar; nilai berbeda dipertahankan | **SELESAI — 3 alias setara** |
| 7. Audit selector gabungan | Tinjau deklarasi berulang yang berada dalam selector-list | **SELESAI — aturan tabel dibersihkan; fokus dipertahankan** |
| 8. Verifikasi pasca-cleanup | Pastikan root memuat cache key terbaru dan tetap normal | **SELESAI — halaman tampil; API memakai fallback cache** |

### Kriteria penyelesaian tahap 2

Sebuah aturan hanya boleh disebut duplikat aman jika selector, deklarasi, konteks media, urutan cascade, dan pengaruh computed style sudah dibandingkan. Catat duplikat yang dihapus, file/selector, serta bukti bahwa nilai akhir cascade tetap sama. Perubahan visual dan pembersihan source harus menjadi kelompok terpisah bila memungkinkan.

## Referensi source

- [index.html](../index.html)
- [app.css](../assets/css/app.css)
- [ui-polish.css](../assets/css/ui-polish.css)
- [invoice.css](../assets/css/invoice.css)
- [calculator.css](../assets/css/calculator.css)
- [tabungan-pelanggan.css](../assets/css/tabungan-pelanggan.css)
- [nippon-price-list.css](../assets/css/nippon-price-list.css)
- [bonus-tukang.css](../assets/css/bonus-tukang.css)
- [Audit cascade sebelumnya](CSS_AUDIT_AND_CLEANUP_2026-10-25.md)


## Catatan hasil tahap 2 — 2026-12-06

Pemeriksaan source terbaru mengambil tujuh stylesheet yang dimuat dari `index.html`, membaca 4.718 deklarasi, lalu mengelompokkan pengulangan dengan kunci file + konteks media + selector + properti + nilai yang sama.

| File | Kelompok deklarasi identik berulang |
| --- | ---: |
| `app.css` | 21 |
| `ui-polish.css` | 7 |
| `invoice.css` | 6 |
| `calculator.css` | 0 |
| `tabungan-pelanggan.css` | 1 |
| `nippon-price-list.css` | 0 |
| `bonus-tukang.css` | 20 |
| **Total** | **55** |

Klasifikasi ini menandai kandidat duplikasi pada source yang selector, properti, nilai, dan konteks media-nya sama di dalam file yang sama. Pengulangan dengan nilai berbeda, breakpoint berbeda, atau stylesheet berbeda tidak dihitung sebagai duplikat aman dan tetap dipertahankan sebagai kemungkinan override. Contoh kelompok yang terdeteksi antara lain aturan detail pelanggan/tabel di `app.css`, kontrol tombol/fokus di `ui-polish.css`, beberapa aturan ringkasan dan tanda tangan di `invoice.css`, serta aturan tabel/periode di `bonus-tukang.css`.

Tahap 2 selesai sebagai **klasifikasi source-level**, bukan sebagai bukti visual. Temuan dari tahap ini menjadi dasar pembersihan source yang dicatat di bagian berikutnya. Aturan Invoice/PDF dan layout halaman tetap dipisah.


## Catatan hasil pembersihan source — 2026-12-06

Pembersihan dibatasi pada aturan yang memiliki selector tunggal dan deklarasi identik berulang dalam stylesheet/konteks media yang sama. Di setiap kelompok, deklarasi terakhir dipertahankan; aturan berbeda nilainya dan aturan lintas stylesheet tidak disentuh.

| File | Deklarasi pengulangan yang dihapus |
| --- | ---: |
| `app.css` | 17 |
| `ui-polish.css` | 4 |
| `invoice.css` | 6 |
| `tabungan-pelanggan.css` | 1 |
| `bonus-tukang.css` | 18 |
| **Total** | **46** |

Pemeriksaan awal menemukan pengulangan yang sama pada beberapa selector-list. Audit lanjutan menemukan deklarasi tabel detail yang identik pada blok selector-list yang sama; empat deklarasi berulang dan satu blok kosong dibersihkan dengan mempertahankan padding awal serta seluruh aturan akhir. Dua selector fokus yang berulang (`input:focus-visible` dan `select:focus-visible`) masih berbagi deklarasi di dua kelompok aksesibilitas yang berbeda, sehingga dipertahankan.

Perubahan source di atas tidak dimaksudkan mengubah hasil cascade; setiap deklarasi identik menyisakan salinan terakhir pada selector tunggal dan konteks media yang sama. Tidak ada penggabungan token, perubahan warna, breakpoint, font, layout, fungsi, atau markup. Tinjauan visual pada seluruh halaman tetap menjadi langkah verifikasi tersendiri; user mengonfirmasi `ui/ux-polish-v3` kini menjadi branch root dan halaman berjalan normal.


## Kelanjutan rencana

Pengguna mengonfirmasi pada 2026-12-06 bahwa branch `ui/ux-polish-v3` kini menjadi root dan hasil tinjauan sementara berjalan normal. Snapshot visual yang saya amati sendiri tetap terbatas pada halaman Tabungan Pelanggan pada viewport sempit.

Audit nilai token menemukan tiga pasangan dengan nilai literal sama persis. Ketiganya sekarang menggunakan alias ke token dasar:

| Alias UI | Token dasar | Nilai computed sebelum/sesudah |
| --- | --- | --- |
| `--ui-surface-raised` | `--surface` | `#ffffff` |
| `--ui-success-dark` | `--success` | `#15803d` |
| `--ui-radius-lg` | `--radius` | `16px` |

Tidak ada penyamaan untuk token yang nilainya berbeda. Contoh: `--accent: #1f6feb` tetap berbeda dari `--ui-primary: #2563eb`; nilai border, teks muted, shadow, dan permukaan lembut juga dipertahankan. Tiga alias di atas menunjuk ke nilai computed yang sama.

Cache key stylesheet diperbarui pada `index.html` menjadi `20261206-token-alias-v1` agar browser mengambil CSS terkini. Cache key untuk seluruh stylesheet yang berubah telah diperbarui di `index.html`. Langkah berikutnya adalah memastikan root telah memuat build terbaru dan tetap normal. Dua aturan focus-visible tetap dipertahankan demi aksesibilitas.


## Hasil verifikasi root setelah cleanup — 2026-12-06

Setelah reload pada root `https://admin.tbnusantara.com/#tabungan-pelanggan`, halaman, ringkasan, pencarian, dan daftar kartu tetap tampil. UI menunjukkan status **Cache** dengan pesan “Pembaruan gagal · menampilkan data tersimpan” dan waktu data tersimpan 06/12/26, 08.13. Ini menunjukkan fallback cache merender data saat refresh API gagal.

Pembersihan terakhir hanya mengubah CSS deklarasi identik dan cache key stylesheet; tidak mengubah fetch, endpoint, atau perilaku API. Karena itu, status cache dicatat terpisah sebagai temuan konektivitas/API, bukan regresi visual yang terbukti disebabkan CSS. Data terbaru dari server belum terverifikasi pada snapshot ini.


Klarifikasi alur Tabungan: `renderTabunganPelangganPage()` menerapkan cache lebih dulu bila tersedia, kemudian memanggil `loadData(mountId, Boolean(cached))` pada setiap mount halaman. Karena itu, tombol Refresh otomatis masuk status memuat saat halaman dibuka. TTL 2 menit saat ini mengatur label kesegaran cache, bukan melewati permintaan API ketika cache masih baru. Saat permintaan gagal, data tersimpan ditampilkan kembali dan status menjadi **Cache**.

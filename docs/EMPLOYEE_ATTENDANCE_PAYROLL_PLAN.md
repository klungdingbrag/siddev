# Rancangan Absensi dan Penggajian Karyawan

**Status:** GAS Payroll terpisah sudah dikonfigurasi dan di-deploy pengguna. Health check, login admin, dan `listEmployees` berhasil; belum ada karyawan yang didaftarkan. Frontend kini mengikuti susunan mockup dan menunggu review visual/fungsional pengguna.  
**Branch:** `ui/ux-polish-v3`  
**Pratinjau HTML:** [employee-attendance-payroll-preview.html](mockups/employee-attendance-payroll-preview.html)

## Tujuan dan batas tahap

Menyediakan halaman untuk owner/admin mencatat absensi harian, menghitung upah mingguan, mencatat bonus dan kasbon, menandai pembayaran yang benar-benar telah dilakukan, lalu membagikan atau mencetak slip gaji. Absensi mandiri karyawan, transfer bank otomatis, dan integrasi transaksi ke SID Retail tidak termasuk rancangan tahap awal.

Payroll dirancang memakai proyek Apps Script dan deployment Web App tersendiri agar source, URL, versi, dan risiko perubahan terpisah dari GAS Invoice. Spreadsheet Invoice hanya akan dipakai bersama jika izin seluruh workbook memang terbatas kepada owner/admin; jika tidak, data payroll perlu Spreadsheet tersendiri. Fungsi dan deployment Invoice tidak disentuh.

## Aturan kerja yang sudah disepakati

- Absensi diinput owner/admin. Hari kerja terjadwal Minggu sampai Sabtu; belum ada hari libur rutin.
- Periode gaji berjalan Minggu–Sabtu dan pembayaran dijadwalkan setiap Sabtu.
- Upah ditetapkan per hari di Data Karyawan. Hari tidak hadir (termasuk izin/libur) tidak memperoleh upah hari itu.
- Untuk satu tanggal, admin memilih salah satu status kehadiran: **Hadir penuh**, **Hadir ½ hari**, atau tidak hadir. Dua pilihan hadir saling eksklusif; keduanya tidak dapat aktif bersamaan.
- **Hadir ½ hari:** dibayar 50% dari upah harian.
- Absensi yang belum dicatat dibedakan dari tidak hadir. Periode tidak dapat difinalkan selama ada tanggal/karyawan yang belum dicatat.
- Jam kerja acuan 08.00–16.00. Keterlambatan dan lembur dimasukkan manual dalam jam pecahan kelipatan 0,25 jam (15 menit).
- Nilai rancangan: potongan terlambat Rp10.000/jam dan lembur Rp20.000/jam; nilai serta kebijakan penerapannya perlu divalidasi sebelum penggunaan produksi.
- Bonus dimasukkan manual untuk tiap karyawan pada tiap periode mingguan.
- Kasbon baru dicatat manual. Sisa kasbon lama dihitung dan dibawa sebagai saldo ke periode berikutnya. Saldo kasbon harus dapat ditelusuri per karyawan.
- Perhitungan yang menghasilkan potongan melebihi upah tersedia atau kasus yang melampaui batas kebijakan ditandai **Perlu ditinjau**; sistem tidak membuat gaji bersih negatif dan tidak boleh mengubah denda keterlambatan menjadi utang kasbon secara otomatis.
- Status pembayaran dicatat terpisah dari absensi dan perhitungan. Aksi **Catat pembayaran** hanya merekam pembayaran manual yang sudah benar-benar dilakukan; aplikasi tidak mengirim transfer.
- Slip gaji dapat dicetak sebagai PDF, dibagikan melalui WhatsApp, dan dicetak ke printer dot matrix Epson TM-U220B. Slip printer adalah format ringkas terpisah dari PDF A4; rincian meliputi upah, kehadiran, lembur, bonus, potongan, kasbon, periode, dan status pembayaran.

## Ekspor PDF dan Excel

- **PDF ringkasan mingguan:** tersedia dari halaman Absensi & Penggajian melalui dialog cetak browser, lalu pilih simpan sebagai PDF. Laporan memakai A4 landscape dan menampilkan periode, kehadiran, rincian penghasilan/potongan, gaji bersih, serta status pembayaran.
- **Status dokumen:** Periode yang belum difinalisasi harus jelas bertanda **DRAFT**. Slip atau ringkasan untuk periode final memakai snapshot final; status pembayaran tetap dibedakan dari status finalisasi.
- **Slip per karyawan:** cetak slip yang ada dapat diarahkan ke printer TM-U220B atau disimpan sebagai PDF melalui dialog cetak.
- **Excel tahap berikutnya:** rekap mingguan untuk owner, idealnya sheet Ringkasan Gaji dan Absensi Harian, hanya untuk rekonsiliasi. Excel tidak mengubah data Payroll.
- **Akses:** ekspor dibuat di browser setelah login Payroll, tanpa tautan publik atau penyimpanan Drive otomatis.
- **Status:** PDF ringkasan sudah tersedia di source branch dan menunggu review cetak pengguna. Excel belum diimplementasikan.

## Cache halaman Payroll

- Data karyawan memakai cache memori dua menit. Halaman absensi menyimpan satu snapshot tujuh tanggal dan ringkasan untuk tiap minggu selama dua menit.
- Saat memilih tanggal lain dalam minggu yang sama, halaman mengambil data dari cache minggu dan tidak menampilkan loading atau mengulang request. Pada deployment GAS terbaru, membuka minggu berbeda membaca tujuh tanggal dalam satu action read-only. Deployment lama didukung melalui fallback tujuh request `getAttendance` sampai `Code.gs` diperbarui. Cache kedaluwarsa ditampilkan dahulu sambil diperbarui; kegagalan refresh mempertahankan cache terakhir.
- Navigasi menyediakan **Minggu lalu**, **Minggu ini**, dan **Minggu depan**. Pemilih tanggal tetap memilih satu hari di dalam periode aktif.
- Tombol Refresh meminta data terbaru secara manual.
- Cache dihapus setelah perubahan data, logout, atau sesi kedaluwarsa. Cache tidak disimpan di localStorage/sessionStorage karena berisi data gaji; hanya token sesi yang disimpan sementara di sessionStorage.
- Navigasi dan cache bersifat sementara selama tab situs tetap terbuka; reload penuh halaman memuat ulang data.

## Alur halaman

### 1. Data Karyawan

Daftar karyawan menampilkan nama, alamat/kontak, tanggal mulai, upah harian, dan status aktif. Owner/admin dapat menambah, mengedit, atau menonaktifkan/menghapus karyawan. Riwayat periode lama harus tetap dapat dibaca; mengubah atau menonaktifkan profil tidak boleh mengubah slip/perhitungan yang sudah difinalkan.

### 2. Absensi harian

- Pilih periode Minggu–Sabtu, lalu pilih tanggal.
- Tampilkan satu baris per karyawan aktif pada tanggal tersebut.
- Pilih **Hadir penuh** atau **Hadir ½ hari**; jika tidak hadir, keduanya tidak dipilih dan admin menyimpan status tidak hadir. Sebelum disimpan, status kosong ditampilkan sebagai belum dicatat.
- Masukkan jam terlambat/lembur bila ada.
- Simpan harian; perubahan tersimpan mencatat siapa dan kapan yang mengubahnya.
- Tombol tandai semua hadir hanya mengisi pilihan di layar dan tetap memerlukan penyimpanan serta pemeriksaan.

### 3. Penyesuaian mingguan

Pada periode yang sama, pilih karyawan untuk memasukkan bonus manual dan kasbon baru serta catatan opsional. Ringkasan gaji memperlihatkan kasbon periode berjalan, saldo lama, jumlah yang dipotong, dan sisa saldo yang dibawa ke depan.

### 4. Tinjau dan finalisasi gaji

Rincian per karyawan menampilkan jumlah hari hadir penuh/½ hari/tidak hadir, upah pokok, hitungan keterlambatan dan lembur, bonus, kasbon, potongan, gaji bersih, dan peringatan. Periode hanya dapat difinalkan setelah absensi lengkap dan semua peringatan diselesaikan. Finalisasi membekukan snapshot perhitungan; koreksi setelah finalisasi harus menjadi revisi tercatat, bukan mengubah diam-diam catatan lama.

### 5. Catat pembayaran dan slip

Untuk gaji yang sudah difinalkan, admin mencatat tanggal pembayaran, metode (tunai/transfer), nominal aktual, dan referensi/catatan. Status awal **Belum dibayar** berubah menjadi **Sudah dibayar** setelah pencatatan sesuai jumlah final. Rancangan awal tidak memasukkan pembayaran sebagian; bila dibutuhkan, perlu keputusan terpisah. Slip PDF dan pesan WhatsApp dibuat dari snapshot periode yang sama.

## Rancangan cetak dot matrix TM-U220B\n\n- Printer sasaran yang dikonfirmasi pengguna: **Epson TM-U220B**.\n- Sediakan format slip teks ringkas dengan lebar kertas yang dapat dipilih: 76 mm, 69,5 mm, atau 57,5 mm. Lebar gulungan aktual perlu dikonfirmasi dari kertas/setting printer sebelum uji cetak; lebar area cetak lebih kecil daripada lebar kertas.\n- Slip memuat identitas usaha dan karyawan, periode Minggu–Sabtu, jumlah hari penuh/½ hari, upah pokok, lembur, bonus, potongan terlambat/kasbon, gaji bersih, tanggal serta status pembayaran. Hindari tata letak lebar, logo bitmap besar, dan kolom tabel seperti PDF A4.\n- Tahap pertama menggunakan layout HTML/CSS cetak melalui dialog printer/driver OS, setelah TM-U220B terpasang pada komputer. Tidak mengasumsikan browser dapat mengirim ESC/POS langsung ke printer; koneksi langsung/native bridge adalah opsi terpisah jika nanti dibutuhkan.\n- Pertahankan PDF A4 sebagai pilihan arsip/berbagi; cetak TM-U220B merupakan opsi tambahan dan harus diuji dengan gulungan serta driver yang benar.\n\n
## Rancangan koneksi frontend dan GAS

- Frontend tetap berada di situs admin dan menggunakan pola komunikasi `fetch` seperti halaman Invoice, tetapi URL deployment payroll berdiri sendiri dan disimpan sebagai konfigurasi endpoint publik (URL bukan rahasia).
- Kode browser direncanakan memakai modul API payroll khusus. GET untuk health, data karyawan, absensi, dan ringkasan periode; POST JSON untuk menyimpan absensi/penyesuaian, finalisasi, serta pencatatan pembayaran. Bentuk POST dapat memakai `Content-Type: text/plain;charset=utf-8` seperti kontrak fetch Invoice, lalu membaca body teks dan memvalidasi JSON.
- Source GAS payroll berada di folder repo tersendiri `code-payroll/` (`Code.gs`, `Setup.gs`, `README.md`). Source awal sekarang memiliki dispatcher `doGet`/`doPost`, login/session, action payroll, serta setup tab yang memvalidasi header tanpa mengosongkan data. Deployment dan URL payroll tidak menggantikan deployment Invoice.
- Kontrak awal: GET hanya untuk `health` minimal yang tidak membocorkan data payroll. POST berisi action `login`, `logout`, `listEmployees`, `getAttendance`, `getPayrollPeriod`, `getPayrollDetail`, `saveEmployee`, `saveAttendance`, `savePayrollAdjustment`, `finalizePayroll`, dan `recordPayrollPayment`. Action data mewajibkan sesi sah dalam body; semua endpoint mengembalikan JSON sukses/error konsisten.
- Login khusus payroll dikelola oleh GAS payroll: owner membuat akun unik bagi tiap admin, GAS memverifikasi kredensial, menerbitkan token sesi singkat, dan memeriksa sesi pada setiap action data. Login di browser saja tidak memberi akses; setiap endpoint data wajib menolak token yang hilang, salah, atau kedaluwarsa.
- Preferensi login GAS sederhana sudah disetujui untuk dirancang. Karena frontend tidak memiliki autentikasi saat ini, endpoint login harus membatasi percobaan dan endpoint data harus memerlukan sesi server-side; jangan menaruh password/token master di JavaScript. Apps Script dapat berjalan sebagai pemilik atau pengguna yang mengakses, sehingga akses Deployment tetap harus dievaluasi sebelum data payroll dibuka. Rujukan: [Apps Script Web Apps](https://developers.google.com/apps-script/guides/web).
- Setiap request tulis divalidasi ulang di GAS: action yang diizinkan, identitas pemanggil, ID karyawan/periode, rentang jam/nominal, keadaan periode, serta pencegahan pengiriman ganda. Jangan mengandalkan validasi UI.

### Hasil audit awal akses aplikasi (12 Desember 2026)

- Pemeriksaan `assets/js/app.js`, modul Invoice, dan pencarian source terkait login/session/token tidak menemukan alur autentikasi aplikasi yang dapat dipakai untuk payroll.
- `code-invoice/README.md` menyatakan pola fetch langsung Invoice tidak menyediakan autentikasi aplikasi; URL endpoint terlihat di browser dan CORS bukan kontrol akses.
- Karena itu, frontend payroll belum boleh memanggil endpoint GAS anonim untuk membaca/menulis data gaji. Keputusan autentikasi server-side menjadi prasyarat sebelum endpoint dibuka.
- Jalur berikutnya: pastikan apakah situs sudah memiliki Cloudflare Access atau penyedia login lain; jika belum, rancang gateway/API yang dapat memverifikasi owner/admin sebelum meneruskan request ke GAS. Jangan menaruh shared secret di JavaScript.
- Deployment GAS, konfigurasi Spreadsheet, dan kode produksi belum diubah.

## Rancangan data Spreadsheet

Nama tab final mengikuti konvensi workbook Invoice yang sudah ada setelah audit skemanya. Secara konsep diperlukan:

- Tab PayrollEmployees — ID, nama, alamat/kontak, tanggal mulai/berhenti, upah harian, status.
- Tab PayrollAttendance — tanggal/periode, ID karyawan, status hadir penuh/½ hari/tidak hadir, jam terlambat/lembur, catatan, editor, waktu simpan.
- Tab PayrollAdjustments — bonus mingguan, kasbon baru, catatan, dan pencatat.
- Tab PayrollPeriods dan PayrollDetails — status periode serta snapshot final rincian/perhitungan per karyawan.
- Tab PayrollPayments — catatan pembayaran aktual setelah finalisasi.
- Tab PayrollAuditLog — aksi tambah/edit/nonaktif/finalisasi/pembayaran dan aktor/waktu.

Skema tersebut adalah rancangan, bukan keputusan kolom final. Sebelum implementasi, audit perlu memastikan tab existing, ID unik, penanganan edit bersamaan, dan kompatibilitas dengan GAS Invoice saat ini.

## Keamanan dan batas arsitektur

- Gunakan proyek dan deployment GAS payroll tersendiri. Spreadsheet dapat sama dengan Invoice hanya jika izin seluruh workbook dibatasi kepada owner/admin.
- Tambahkan tindakan payroll sebagai API tersendiri; jangan mengubah kontrak API Invoice.
- Halaman payroll menampilkan gerbang login khusus sebelum konten gaji dibuka. Layar ini hanya UX; otorisasi owner/admin tetap harus diverifikasi server-side untuk setiap baca/tulis dan tidak boleh hanya mengandalkan status login pada browser.
- Akun standar menggunakan username `admin`. Owner menetapkan kata sandi kuat dan unik langsung pada Script Properties sebelum deployment; jangan memakai `admin` sebagai kata sandi/default aktif. Kredensial tidak disimpan di source frontend atau Spreadsheet. Reset hanya dilakukan owner melalui pengaturan server.
- Setelah login, GAS menerbitkan token acak dengan masa berlaku maksimal **10 menit sejak login**; aktivitas tidak memperpanjang masa berlaku. Frontend menyimpan token hanya dalam `sessionStorage`; semua action data dikirim melalui POST dengan token di body, bukan query URL. Logout mencabut sesi.
- Jika sesi menggunakan CacheService dan entri hilang sebelum waktunya, perlakukan token sebagai tidak sah dan minta login kembali; cache tidak menjadi sumber izin permanen. Dokumentasi Apps Script menyatakan cache dapat hilang sebelum waktu kedaluwarsanya.
- Terapkan batas percobaan gagal dan jeda/lockout sementara. Gunakan LockService saat memperbarui penghitung agar request bersamaan tidak saling menimpa; catat waktu/akun/hasil tanpa mencatat password atau token.
- Jangan mengirim data gaji ke endpoint publik atau menyimpan kredensial akses di JavaScript browser.
- Pastikan ada pencatatan perubahan dan validasi input nominal/jam di GAS.

## Komponen UI pada pratinjau

Pratinjau memuat layar login khusus payroll (simulasi), navigasi **Absensi & Penggajian** dan **Data Karyawan**, kartu ringkasan periode, pemilih tanggal mingguan, dua opsi hadir yang saling eksklusif, input jam, panel bonus/kasbon, ringkasan gaji, status pembayaran, serta aksi pencatatan pembayaran. Login, data contoh, dan interaksi pratinjau tidak terhubung ke autentikasi nyata, GAS, atau Spreadsheet.


## Status source GAS awal

Source awal tersedia di `code-payroll/` dan dibuat sebagai baseline yang belum terhubung ke akun/Spreadsheet pengguna. API mempunyai health umum, login username `admin`, sesi maksimal 10 menit, rate limit lima kegagalan dalam 15 menit, dan action POST untuk data. Password awal harus diatur owner melalui Script Property PAYROLL_INITIAL_PASSWORD sebelum menjalankan setup auth; tidak ada password tetap di repository. Jika CacheService menghapus sesi lebih cepat, server menolak token dan meminta login ulang.

Setup.gs menyiapkan tab Payroll* hanya jika belum ada serta berhenti bila header tab yang sudah ada berbeda. Source memerlukan PAYROLL_SPREADSHEET_ID. Finalisasi juga menolak request sampai owner menetapkan PAYROLL_MAX_DEDUCTION_PERCENT setelah kebijakan potongan ditinjau. Tidak ada proses delete tab, pengosongan data, pembukaan deployment, atau integrasi frontend pada tahap ini.

Source awal ini perlu code review dan uji di proyek GAS terpisah sebelum data payroll nyata dimasukkan. Custom login sederhana bukan pengganti autentikasi terkelola dan memerlukan pengamanan akun Google pemilik serta pembatasan editor proyek.

## Hal yang perlu ditinjau sebelum implementasi

1. Konfirmasi bahwa hadir ½ hari dibayar 50% dari upah harian.
2. Konfirmasi penanganan pembayaran sebagian (tidak termasuk rancangan awal).
3. Siapkan username `admin`, atur kata sandi kuat di Script Properties sebelum deployment, masa sesi 10 menit, batas percobaan gagal, dan prosedur reset; pastikan request tanpa sesi/bertoken salah/kedaluwarsa ditolak GAS.
4. Konfirmasi lebar gulungan TM-U220B yang digunakan dan uji margin/feeding pada komputer yang terhubung.\n5. Validasi aturan potongan dan lembur sebelum mengaktifkannya sebagai hitungan produksi.

## Tahapan setelah rancangan disetujui

1. Review mockup dan aturan bisnis; selesaikan empat keputusan di atas.
2. Audit struktur Spreadsheet dan konfigurasi akses/deployment GAS Invoice tanpa perubahan.
3. Setujui skema tab/kolom dan kontrak API payroll.
4. Implementasikan penyimpanan dan validasi GAS secara terisolasi.
5. Implementasikan halaman UI, slip PDF/WhatsApp, dan tampilan cetak ringkas TM-U220B.
6. Uji akses owner/admin, periode lengkap/tidak lengkap, setengah hari, bonus, kasbon berjalan, finalisasi, dan pencatatan pembayaran sebelum rilis.


## Peta Audit UI/UX Payroll — 13 Desember 2026

**Branch:** `ui/ux-polish-v3`  
**Cara kerja:** kerjakan satu tahap, periksa desktop/tablet/mobile, minta review pengguna, lalu centang tahap yang disetujui sebelum mulai tahap berikutnya. Audit ini memetakan source; tampilan akhir pada perangkat pengguna tetap perlu diperiksa saat review.

### Status

- [x] Audit source CSS, markup, kontrol, dan breakpoint selesai.
- [x] Tahap 1 — implementasi dan review pengguna selesai; tombol/interaksi disetujui pada 13 Desember 2026.
- [x] Tahap 2 — implementasi dan review pengguna selesai; tanggal/navigasi disetujui pada 13 Desember 2026.
- [x] Tahap 3 — implementasi dan review pengguna selesai; checkbox disetujui pada 14 Desember 2026.
- [x] Tahap 4 — implementasi dan review pengguna selesai; input/pencarian disetujui pada 14 Desember 2026.
- [x] Tahap 5 — implementasi dan review pengguna selesai; tabel/aksi disetujui pada 14 Desember 2026.
- [x] Tahap 6 — implementasi dan review pengguna selesai; kartu/warna/tipografi disetujui pada 14 Desember 2026.
- [x] Tahap 7 — pemeriksaan source dan desktop selesai; perbaikan aksesibilitas diterapkan; review visual tablet/mobile/cetak menunggu pengguna.
- [ ] Tahap 7 disetujui setelah review pengguna.

### Urutan pengerjaan

| Tahap | Fokus | Temuan yang dipetakan | Syarat selesai sebelum lanjut |
|---|---|---|---|
| 1 | Tombol dan interaksi | Samakan skala/posisi Refresh dan Keluar. Tinjau hover, tekan, fokus keyboard, disabled, dan loading. Refresh mempertahankan animasi selama request; Keluar diberi feedback hanya selama proses logout. | **Selesai dan disetujui 13 Desember 2026.** Tombol terlihat satu keluarga; aksi/request tetap. |
| 2 | Tanggal dan navigasi minggu | Tinjau focus ring tanggal absensi, keadaan tanggal terpilih, tombol Minggu lalu/ini/depan, serta tab hari. Perbaiki aturan mobile agar tombol tab hari tidak ikut melebar 100%. | **Selesai dan disetujui 13 Desember 2026.** Fokus dan tanggal aktif jelas; aturan mobile dibatasi ke kontrol toolbar langsung. |
| 3 | Checkbox absensi | Evaluasi ukuran kotak 12×12 px, warna terpilih, kontras, jarak antarpilihan, serta target sentuh label. | **Selesai dan disetujui 14 Desember 2026.** Kotak tetap ringkas; label mudah disentuh; logika pilihan tidak berubah. |
| 4 | Input dan pencarian | Selaraskan tinggi, font, border, placeholder, dan fokus pada search box, formulir karyawan, bonus/kasbon, jam, serta pilihan dropdown. Fokus tanggal ditangani pada tahap 2. | **Selesai dan disetujui 14 Desember 2026.** Kontrol utama sejajar dan state fokus konsisten; fungsi input tetap. |
| 5 | Tabel dan aksi baris | Tinjau ukuran font/spacing, lebar kolom, tombol aksi, status, serta scroll horizontal tabel Absensi, Karyawan, dan Rekap. | **Selesai dan disetujui 14 Desember 2026.** Aksi baris ringkas, scroll nyaman, struktur dan fungsi tetap. |
| 6 | Kartu, warna, dan tipografi | Selaraskan skala heading, teks isi, teks bantu, nominal; petakan warna lokal ke token bersama hanya jika hasil visual tetap tepat. Periksa kartu metrik dan nominal panjang pada layar sempit. | **Selesai dan disetujui 14 Desember 2026.** Hierarki dan token ditinjau; warna status tetap dibedakan. |
| 7 | Pemeriksaan lintas layar dan cetak | Tinjau keseluruhan halaman Absensi, Data Karyawan, ringkasan PDF/slip, breakpoint, reduced motion, serta atribut aksesibilitas tab/kontrol. | Source dan tampilan desktop diperiksa; tablet, mobile, dan output cetak menunggu review pengguna. Tidak ada perubahan kontrak GAS atau aturan bisnis. |

### Checklist per tahap

Untuk setiap tahap, isi setelah implementasi dan review selesai:

- **Source:** [ ] selesai
- **Desktop:** [ ] ditinjau pengguna
- **Tablet:** [ ] ditinjau pengguna
- **Mobile:** [ ] ditinjau pengguna
- **Cetak (jika terdampak):** [ ] ditinjau pengguna
- **Hasil:** [ ] disetujui — catat commit dan tanggal review di changelog

**Batas perubahan:** rapikan CSS/markup Payroll secara terisolasi. Jangan mengubah endpoint, bentuk data, cache, perhitungan upah, aturan absensi/finalisasi/pembayaran, atau fungsi GAS. Animasi harus singkat dan mengikuti `prefers-reduced-motion`.


## Notifikasi simpan absensi

- Saat admin menekan **Simpan absensi**, tombol terkunci dan menampilkan spinner serta **Menyimpan…** selama request tulis GAS berlangsung.
- Area status di dekat tombol menyatakan bahwa Spreadsheet sedang menyimpan. Setelah GAS mengonfirmasi sukses, status mengatakan **Data telah diupdate di Spreadsheet.** Cache dibersihkan dan tampilan absensi dimuat ulang seperti alur sebelumnya.
- Jika request gagal, status menampilkan pesan error, tombol kembali dapat digunakan, dan absensi dapat dicoba lagi.

- **Animasi notifikasi:** Saat sukses, spinner diganti tanda centang dan notifikasi masuk dengan transisi singkat lalu menutup otomatis setelah 4 detik. Pesan error masuk dengan transisi yang sama dan tetap terlihat sampai tindakan berikutnya. Animasi berhenti saat preferensi `prefers-reduced-motion` aktif.
- Perubahan hanya pada UI Payroll; kontrak GAS, format data, dan aturan absensi tidak berubah.

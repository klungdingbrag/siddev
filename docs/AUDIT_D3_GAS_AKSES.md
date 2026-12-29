# D3 — Audit GAS, diagnostik dan akses data

**Audit kode selesai, menunggu tinjauan pemilik.** Acuan [e155722](https://github.com/klungdingbrag/siddev/commit/e1557226957827af9b66b0a5720b77101617d441) pada `ui/ux-polish-v3`. Tiga proyek terpisah. Pemeriksaan statis mencakup 17 berkas GS, Bridge.html dan dokumentasi Invoice serta Payroll. Tidak ada panggilan ke deployment GAS, SID, Spreadsheet atau Drive. Tidak ada diagnostik yang dijalankan.

## Peta layanan

| Proyek | Jalur dan data | Pengendalian yang terlihat di kode |
|---|---|---|
| [SID Retail](../code/Code.gs#L5867) · 12 GS | GET dan POST melalui [dispatcher](../code/Code.gs#L5526). Dashboard, Pelanggan, Piutang, Tabungan, Supplier dan PDF. GET tanpa aksi memakai HTML lama. | Daftar aksi ditentukan di server. Tiga aksi pekerjaan PDF harus POST. Kunci SID di Script Properties. Tidak ditemukan pemeriksaan sesi pengguna pada dispatcher. Label development pada health dan validasi konfigurasi tertulis tetap. |
| [Invoice](../code-invoice/Code.gs#L20) · 2 GS dan Bridge | GET untuk health, daftar dan detail. POST menulis Invoice, Nippon dan Bonus ke Spreadsheet. Build sumber `invoice-bonus-payment-b1`. | Validasi input dan kunci penulisan. [Bridge](../code-invoice/Bridge.html#L35) memeriksa origin dan nonce untuk pesan iframe. Fetch langsung tidak melewati pemeriksaan Bridge. Tidak ditemukan sesi aplikasi pada jalur data langsung. |
| [Payroll](../code-payroll/Code.gs#L16) · 3 GS | GET untuk health. POST untuk login, logout dan operasi karyawan, absensi, rekap, finalisasi serta pembayaran. Build sumber `payroll-finalize-v9a`. | Sesi diwajibkan sebelum dispatch data. TTL 600 detik, batas 5 kegagalan dalam jendela 900 detik. Pemeriksaan waktu kedaluwarsa dan generasi sesi. Setup mensyaratkan kata sandi minimal 16 karakter dan menghapus properti awal setelah konfigurasi. |

Jumlah berkas adalah inventaris repositori, bukan jumlah yang harus disalin ke editor. Build sumber tidak membuktikan versi yang sedang dilayani. Identitas eksekusi dan siapa yang diizinkan membuka web app perlu diperiksa di pengaturan masing-masing deployment. Lihat [panduan web app Google](https://developers.google.com/apps-script/guides/web).

## Temuan dan urutan penanganan

1. **Prioritas tinggi, bergantung pada izin aktual — akses data SID dan Invoice.** Jika akses anonim diaktifkan, jalur langsung tidak memiliki pemeriksaan identitas pengguna tambahan yang terlihat dalam kode. Ini mencakup data finansial dan tindakan tulis Invoice, Nippon dan Bonus. Tidak ada bukti akses tanpa izin. Sebelum mengubah akses, inventarisasi siapa yang membutuhkan baca dan tulis, termasuk situs dan APK. Uji akses yang diizinkan dan ditolak pada salinan terisolasi. Jangan memutus integrasi produksi atau menganggap nama domain sebagai autentikasi.
2. **Prioritas tinggi — data pada log dan pesan kesalahan.** [SID L102–112](../code/Code.gs#L102) membentuk URL dengan kredensial server dan mencatat query lengkap. [Penanganan kesalahan](../code/Code.gs#L5302) mencatat stack serta meneruskan pesan exception. Log timeout lama yang diberikan pemilik pernah memuat URL lengkap. Pratinjau JSON rusak sudah menyamarkan sebagian nilai, tetapi tidak melindungi seluruh jalur. [Diagnostik kompatibilitas](../code/SidRetail_Api_Compatibility_Diagnostic_V1.gs#L110) juga menyimpan pesan mentah. Usulan pertama untuk kode GAS adalah mencatat aksi, ID korelasi, status, durasi dan jumlah baris saja. Uji timeout, 504, non-JSON dan kegagalan API dengan data tiruan. Pastikan log dan browser bebas dari URL berkunci, SQL mentah, kontak dan isi respons. Batasi akses log. Bila kunci lama masih aktif, koordinasikan penggantian dengan vendor disertai rencana validasi layanan. Lihat [panduan logging Google](https://developers.google.com/apps-script/guides/logging).
3. **Prioritas tinggi untuk keutuhan draf — penyimpanan Invoice bertahap.** [saveInvoice](../code-invoice/Code.gs#L361) memakai lock, memeriksa duplikasi nomor, menulis header, menghapus item lama lalu menulis item pengganti. Tidak terlihat pemulihan otomatis jika proses berhenti di tengah. Ini risiko analisis kode, bukan bukti kehilangan data. Uji gangguan pada salinan Spreadsheet setelah setiap langkah. Syarat penerimaan adalah draf lama tetap utuh atau versi baru lengkap tanpa baris hilang maupun ganda. Pertahankan pesan hasil belum pasti dan hindari pengiriman ulang otomatis.
4. **Prioritas menengah — retensi dan akses Drive.** [Job PDF](../code/Piutang_Pdf_Job_V1.gs#L315) memeriksa induk manifest. Alur selesai membersihkan sebagian data manifest dan mencoba memindahkan berkas sementara ke sampah. Berkas akhir dan manifest dipertahankan. Diagnostik terpisah juga membuat berkas dan mencatat tautan. Nama folder privat tidak memastikan izin efektif. Periksa anggota folder, tautan, keluaran lama dan job terputus. Tetapkan kebijakan retensi bersama pemilik sebelum penghapusan apa pun.
5. **Prioritas menengah — kompatibilitas pembayaran Bonus.** [Router](../code-invoice/Code.gs#L75) mempertahankan dua aksi. Jalur Checked mewajibkan ID operasi. [Implementasi](../code-invoice/Code.gs#L938) memeriksa pengulangan dan kecocokan isi jika ID tersedia. Jalur lama masih menerima permintaan tanpa ID. Verifikasi seluruh klien sebelum perubahan. Uji ID sama dengan data sama dan berbeda, serta batas saldo.
6. **Prioritas pemeliharaan — pemisahan diagnostik dan informasi versi.** Label development tetap pada [health](../code/Code.gs#L5529) dan [validasi](../code/Code.gs#L5839) tidak bisa dijadikan bukti lingkungan aktif. Validasi mengembalikan keberadaan dan panjang kunci, bukan nilainya. Tinjau kebutuhan metadata sebelum menyelaraskan label dengan D2.

## Inventaris diagnostik

| Kelompok | Dampak dan keputusan |
|---|---|
| Lima berkas CustomerPiutang*Diagnostic* dalam [code](../code) | Pemeriksaan detail, bentuk query, kondisi, ukuran hasil dan halaman keyset untuk satu kasus lama. Kandidat arsip. Jangan menghapus fungsi paging produksi Customer_API_V1.gs. |
| [Kompatibilitas SID](../code/SidRetail_Api_Compatibility_Diagnostic_V1.gs), [B6A](../code/Dashboard_Piutang_B6A.gs), [latensi](../code/Code.gs#L5959) | Membaca SID dan menambah permintaan. Helper bersama memperbarui kode transaksi di Script Properties. B6A juga memuat fungsi produksi. Jangan menghapus seluruh berkas. |
| [PDF 6D2](../code/Code.gs#L5660) dan [job PDF](../code/Piutang_Pdf_Job_V1.gs#L433) | Wrapper fingerprint masih dipanggil dispatcher. Diagnostik manual PDF membaca SID tetapi menulis manifest, data sementara dan PDF ke Drive. Pisahkan dari job aktif hanya setelah memetakan dependensi. |
| [Payroll tanggal](../code-payroll/Attendance_Diagnostic.gs), [audit kasbon](../code-payroll/Code.gs#L1026) dan [audit pembayaran](../code-payroll/Code.gs#L1195) | Pemeriksaan manual. Pertahankan untuk rekonsiliasi. Bagikan hitungan agregat saja. Setup, reset admin dan finalisasi bukan diagnostik. |

## Perlindungan yang harus dipertahankan

- [Payroll](../code-payroll/Code.gs#L178) memeriksa token di server. [Absensi](../code-payroll/Code.gs#L662) memeriksa data asal, [finalisasi](../code-payroll/Code.gs#L1087) memeriksa versi rekap. Pertahankan lock, batch Sheets, jejak audit, masa sesi dan reset generasi sesi. Tidak ada uji login atau transaksi langsung dalam D3.
- Jangan mengubah posting SID, saldo, hak berbagi, kunci, trigger, deployment, atau menghapus data berdasarkan audit ini. Status persetujuan D3 dipisahkan dari status penyelesaian temuan.

## Verifikasi sebelum D4

- [ ] Cocokkan versi deploy, Execute as dan Who has access untuk tiga proyek. Dokumentasikan hanya pengaturan, tanpa URL rahasia atau kredensial.
- [ ] Periksa izin Spreadsheet, folder Drive, editor proyek, pembaca log dan trigger dari akun pengelola. Status aktual belum diverifikasi.
- [ ] Jadwalkan perbaikan terbatas per commit. Pertahankan prioritas D2 untuk validasi respons daftar. Tinjau pembatasan akses dan penyamaran log secara terpisah sebelum perubahan GAS. Uji penyimpanan pada salinan tanpa data pelanggan asli.

# D4B — Akses dan log

D4A disetujui. Acuan sebelum perubahan `8fef9a5`. Pemilik telah menerapkan D4B.1 pada tiga deployment dan menyatakan hasilnya normal.

## D4B.1 — Selesai

Salin sesuai proyek, satu proyek per pengujian. Simpan versi aktif untuk pemulihan. Jangan menukar berkas Code.gs antarproyek.

| Proyek dan versi acuan D4A | Sumber yang diperbarui | Verifikasi setelah deployment |
|---|---|---|
| SID Retail 99 | [Code.gs](../code/Code.gs), [diagnostik](../code/SidRetail_Api_Compatibility_Diagnostic_V1.gs), [pekerjaan PDF](../code/Piutang_Pdf_Job_V1.gs) | Jalankan serverHealth. Periksa TRX CODE, HTTP CODE, status dan ELAPSED_MS. Buka Dashboard, Pelanggan dan detail Piutang. Pastikan laporan privat tetap dapat dibuka dari aplikasi. |
| Invoice 23 | [Code.gs](../code-invoice/Code.gs) | Cek daftar draf, Nippon dan Bonus. Uji simpan dan validasi pembayaran hanya pada salinan uji. |
| Payroll 17 | [Code.gs](../code-payroll/Code.gs) | Cek login, pergantian minggu dan berakhirnya sesi. Uji konflik dan finalisasi pada salinan uji. |

SID tidak lagi mencatat SQL atau cuplikan respons di sidRetailQuery. Error jaringan dan API memakai kategori tetap. Frasa untuk retry JSON rusak dipertahankan. Log PDF yang ditinjau tidak menampilkan identitas, tautan, potongan PDF atau saldo. Diagnostik kompatibilitas hanya menampilkan nama kolom yang diharapkan. Sebagian pesan teknis menjadi umum. Invoice membedakan validasi dari exception internal. Payroll mempertahankan kode kesalahan dan meringkas dua log audit tanpa mengubah nilai balik diagnostik.

Uji Node pada salinan terisolasi dengan data tiruan, 17/17 lulus. Jalankan `node --test tests/d4b-sid.test.cjs tests/bonus-payment.test.cjs tests/payroll-finalization.test.cjs`. Termasuk timeout, HTTP 504, JSON rusak, offline, respons kosong, data sukses, diagnostik dan kegagalan simulasi pembayaran. Tidak menguji data produksi, izin nyata, PDF fisik atau APK. Tidak menjamin seluruh log historis dan log platform bersih.

Jika gagal, hentikan perluasan, catat kategori dan ID tanpa data pribadi. Pulihkan versi terakhir yang dinilai aman pada proyek terdampak. Versi lama dapat kembali mencatat informasi sensitif.

## D4B.2 — Akses pemilik, menunggu aktivasi dan review

Hanya pemilik yang diberi akses SID, PDF, Invoice, Nippon dan Bonus. Bila kelak ada admin operasional, pemilik menghendaki seluruh fitur operasional termasuk Nippon dan Bonus. Belum ada akun admin baru. Akun Payroll, hak finalisasi dan pembayaran tetap seperti sebelumnya.

### Cara kerja

Web dan WebView APK memakai situs yang sama. GAS menolak akses sebelum menjalankan aksi bisnis. Status health tetap terbuka dan serverHealth SID memerlukan sesi. HTML lama SID dan Bridge Invoice dinonaktifkan dalam mode owner. Pembacaan bersesi dibungkus POST agar token tidak berada di URL. Setelah penolakan OWNER_REQUIRED, klien meminta kunci satu kali untuk permintaan bersamaan pada proyek yang sama. Token tersimpan dalam memori halaman, maksimal 10 menit dan dapat hilang lebih cepat dari cache GAS. Muat ulang meminta login lagi saat mengakses data.

Kepemilikan ditentukan oleh pengetahuan kunci khusus masing-masing proyek. Siapa pun yang memegangnya dapat masuk. Tidak ada verifikasi identitas Google atau pembatasan jumlah percobaan pada lapisan ini. Gunakan kunci acak kuat dan perangkat pribadi. Data yang sudah tampil, cache lokal, berkas unduhan, akses editor, pembaca log, izin Drive dan deployment lain tidak otomatis terkunci. Periksa terpisah. Jangan membagikan kunci atau memasukkannya ke GitHub.

### Aktivasi bertahap

1. Pastikan situs pengembangan sudah memuat `owner-access.js?v=d4b2` dan klien terbaru. Simpan nomor versi GAS D4B.1 untuk pemulihan. Jangan ubah URL atau pengaturan akses deployment Google.
2. Mulai dari [Code.gs Invoice](../code-invoice/Code.gs). Perbarui deployment yang sama dengan versi baru. Tanpa properti mode, perilaku akses lama tetap berlaku. Pastikan daftar draf tetap dapat dibuka.
3. Dalam Project Settings → Script Properties, tambahkan `OWNER_ACCESS_KEY` dengan 48 karakter acak dari pengelola sandi memakai huruf dan angka. Simpan aman. Gunakan nilai berbeda di setiap proyek, terpisah dari API key SID dan sandi Payroll. Tambahkan `OWNER_ACCESS_MODE` bernilai `owner` untuk mengaktifkan kontrol. Pengaturan ini berlaku langsung pada versi yang membaca properti tersebut.
4. Buka tab baru. Uji batal, kunci salah, kunci benar, daftar draf, Nippon dan Bonus. Cek sesi setelah 10 menit dan ulangi pada APK. Uji tulis hanya pada salinan data uji. Saat koneksi terputus periksa data dahulu sebelum mengulang.
5. Jika sesuai, ulangi dengan [Code.gs SID](../code/Code.gs) dan kunci berbeda. Uji Dashboard, Pelanggan, Tabungan, Supplier, Piutang dan PDF di web serta APK. Jika dialog dibiarkan sampai timeout, tutup lalu Refresh. Pastikan Payroll tetap bisa diakses dengan akun lama.
6. Bila gagal, hentikan perluasan. Periksa build dan kunci. Mode owner dengan kunci kosong atau tidak valid menolak akses. Mode `legacy` mengembalikan akses lama yang lebih luas, hanya gunakan jika pemilik menerima risikonya. Jangan menghapus properti mode untuk mengunci layanan. Mengganti kunci akan membatalkan sesi lama selama kunci lama tidak dipakai kembali.

### Bukti pengujian

22/22 lulus dengan data tiruan melalui `node --test tests/owner-access.test.cjs tests/d4b-sid.test.cjs tests/bonus-payment.test.cjs tests/payroll-finalization.test.cjs`. Mencakup sesi kosong, salah, kedaluwarsa, login bersamaan, baca dan tulis melalui dispatcher, regresi pembayaran dan finalisasi. Browser, APK, deployment dan izin aktual belum diuji untuk D4B.2. Jangan menandai selesai sebelum review pemilik.

## D4B.3 — Rotasi ditunda

Pemilik mempertahankan kunci SID dan akan menggantinya jika muncul indikasi penyalahgunaan. Paparan lama tetap berisiko. Tidak ada rotasi atau penghapusan log pada tahap ini.

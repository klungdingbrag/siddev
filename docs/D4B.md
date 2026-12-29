# D4B — Akses dan log

D4A disetujui. Acuan sebelum perubahan `8fef9a5`. Tidak ada perubahan frontend, izin, sesi, kunci maupun deployment aktif.

## D4B.1 — Menunggu review

Salin sesuai proyek, satu proyek per pengujian. Simpan versi aktif untuk pemulihan. Jangan menukar berkas Code.gs antarproyek.

| Proyek dan versi acuan D4A | Sumber yang diperbarui | Verifikasi setelah deployment |
|---|---|---|
| SID Retail 99 | [Code.gs](../code/Code.gs), [diagnostik](../code/SidRetail_Api_Compatibility_Diagnostic_V1.gs), [pekerjaan PDF](../code/Piutang_Pdf_Job_V1.gs) | Jalankan serverHealth. Periksa TRX CODE, HTTP CODE, status dan ELAPSED_MS. Buka Dashboard, Pelanggan dan detail Piutang. Pastikan laporan privat tetap dapat dibuka dari aplikasi. |
| Invoice 23 | [Code.gs](../code-invoice/Code.gs) | Cek daftar draf, Nippon dan Bonus. Uji simpan dan validasi pembayaran hanya pada salinan uji. |
| Payroll 17 | [Code.gs](../code-payroll/Code.gs) | Cek login, pergantian minggu dan berakhirnya sesi. Uji konflik dan finalisasi pada salinan uji. |

SID tidak lagi mencatat SQL atau cuplikan respons di sidRetailQuery. Error jaringan dan API memakai kategori tetap. Frasa untuk retry JSON rusak dipertahankan. Log PDF yang ditinjau tidak menampilkan identitas, tautan, potongan PDF atau saldo. Diagnostik kompatibilitas hanya menampilkan nama kolom yang diharapkan. Sebagian pesan teknis menjadi umum. Invoice membedakan validasi dari exception internal. Payroll mempertahankan kode kesalahan dan meringkas dua log audit tanpa mengubah nilai balik diagnostik.

Uji Node pada salinan terisolasi dengan data tiruan, 17/17 lulus. Jalankan `node --test tests/d4b-sid.test.cjs tests/bonus-payment.test.cjs tests/payroll-finalization.test.cjs`. Termasuk timeout, HTTP 504, JSON rusak, offline, respons kosong, data sukses, diagnostik dan kegagalan simulasi pembayaran. Tidak menguji data produksi, izin nyata, PDF fisik atau APK. Tidak menjamin seluruh log historis dan log platform bersih.

Jika gagal, hentikan perluasan, catat kategori dan ID tanpa data pribadi. Pulihkan versi terakhir yang dinilai aman pada proyek terdampak. Versi lama dapat kembali mencatat informasi sensitif.

## D4B.2 — Usulan akses, belum diterapkan

| Peran | Usulan untuk web dan APK |
|---|---|
| Pemilik | Pengelolaan deployment, editor, log, kunci dan hak pengguna. |
| Admin operasional | Hanya baca laporan SID yang diperlukan. Konfirmasi apakah boleh mengunduh PDF dan menulis Invoice, Nippon atau Bonus per modul. |
| Admin Payroll | Sesi Payroll tersendiri. Konfirmasi siapa yang boleh memfinalkan dan mencatat pembayaran. |
| Tanpa otorisasi | Hanya status minimum, tanpa akses data atau transaksi. |

Pemilik perlu mengonfirmasi matriks, editor, pembaca log dan penyimpanan aktual. Uji pengguna diizinkan dan ditolak di web dan APK sebelum mengubah izin produksi. Hentikan jika alur yang disetujui terganggu.

## D4B.3 — Rotasi ditunda

Pemilik mempertahankan kunci SID dan akan menggantinya jika muncul indikasi penyalahgunaan. Paparan lama tetap berisiko. Tidak ada rotasi atau penghapusan log pada tahap ini.

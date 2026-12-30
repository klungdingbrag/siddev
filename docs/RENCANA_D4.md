# D4 — Peta perbaikan v1.2.1

**Rencana disetujui pemilik. [D4A](AUDIT_D4A.md) disetujui. D4B.1 disetujui. [D4B.2](D4B.md) menunggu aktivasi dan review.** Acuan [fcff71a](https://github.com/klungdingbrag/siddev/commit/fcff71af039e2a375a0804161fbd6630c39fd717) di `ui/ux-polish-v3`. Sumber temuan [D1](AUDIT_D1_ARSITEKTUR.md), [D2](AUDIT_D2_VERSI_ASET_CACHE.md) dan [D3](AUDIT_D3_GAS_AKSES.md). Persetujuan audit tidak otomatis menyetujui perubahan izin, deployment, data atau kredensial.

## Urutan keputusan

D4A memeriksa kondisi akses yang belum diketahui tanpa mengubah layanan. Jika ada akses di luar kebutuhan atau kunci yang pernah terpapar masih aktif, dahulukan penanganan D4B bersama pemilik. Jika tidak, D4C menjadi perubahan aplikasi pertama karena masalahnya sudah direproduksi. D4D membutuhkan salinan data uji dan rencana pemulihan. D4H–D4I dapat ditunda bila manfaatnya belum sebanding dengan risiko.

| Urutan | Prioritas dan sumber | Hasil yang diharapkan | Dampak deployment |
|---|---|---|---|
| D4A | Mendesak · D3.1, D3.4, D3.6 | Peta akses dan versi aktif untuk tiga proyek | Pemeriksaan saja |
| D4B | Tinggi · D3.1–2 | Batasi paparan data dalam log dan akses di luar kebutuhan | GAS per proyek jika kode berubah. Izin dan rotasi terpisah |
| D4C | Tinggi · D2.1 | Data valid tidak tergantikan oleh respons yang tidak dikenali | Frontend |
| D4D | Tinggi · D3.3 | Draf Invoice tetap lengkap saat penyimpanan terputus | GAS Invoice, uji terisolasi terlebih dahulu |
| D4E | Menengah · D2.2, D2.4 | Cache masa depan dan format tidak cocok tidak dianggap terkini | Frontend per modul |
| D4F | Menengah · D3.5 | Cegah pembayaran Bonus ganda tanpa memutus klien lama | Inventaris klien, lalu GAS Invoice jika diperlukan |
| D4G | Menengah · D2.3, D3.6 | Versi aplikasi dapat dilacak dan URL impor konsisten | Frontend. Metadata GAS terpisah bila diperlukan |
| D4H | Pemeliharaan · D3.4, D3.6 | Pisahkan diagnostik lama dan rencanakan retensi Drive | Dokumentasi dahulu. Perubahan GAS atau Drive terpisah |
| D4I | Selektif · D1.1–5 | Kurangi duplikasi tanpa mengubah tampilan dan alur transaksi | Frontend per perubahan kecil |

## Checklist review per langkah

- [x] **D4A — Verifikasi lingkungan.** Catat versi aktif, identitas eksekusi, cakupan pengguna, editor, trigger, izin Spreadsheet, folder laporan dan pembaca log. Bedakan kebutuhan owner, admin, web dan APK. Verifikasi status kunci bersama pemilik tanpa menyalinnya. Bukti cukup berupa matriks akses yang disamarkan. Tandai hal yang belum terverifikasi. Tidak ada perubahan untuk dipulihkan.
- [ ] **D4B — Akses dan log.** Pisahkan D4B.1 penyamaran log dan pesan error, D4B.2 pembatasan akses berdasarkan matriks, D4B.3 koordinasi rotasi kunci bila perlu. Uji skenario timeout, HTTP 504, respons rusak dan kegagalan pembayaran pada lingkungan uji. ID korelasi dan durasi tetap tersedia tanpa URL berkunci, query mentah atau identitas pelanggan. Uji pengguna yang boleh dan tidak boleh mengakses, termasuk integrasi web dan APK. Jika integrasi gagal, hentikan perluasan dan pulihkan konfigurasi aman terakhir. Jangan mengaktifkan kembali kredensial yang terpapar.
- [ ] **D4C — Pelanggan dahulu, lalu Hutang Supplier.** Uji daftar berisi, daftar kosong sah, format lama yang didukung, field hilang, respons salah dan pemulihan. Saat struktur salah, pertahankan data valid serta waktu pembaruan sebelumnya. Tanpa cache valid, tampilkan gagal. Jangan tampilkan nol atau Terkini palsu. Periksa kembali perpindahan Pelanggan–Tabungan dan Refresh manual. Batalkan commit halaman terkait bila terjadi regresi.
- [ ] **D4D — Integritas Invoice.** Petakan penulisan header dan item di bawah lock. Bandingkan satu operasi tulis atomik dengan pemulihan versi lama sebelum memilih pendekatan. Simulasikan gangguan di setiap langkah pada Spreadsheet uji, termasuk simpan baru, edit, nomor ganda dan koneksi terputus. Buka ulang draf dan cocokkan item serta total. Hanya versi lama lengkap atau versi baru lengkap yang boleh terlihat. Jangan kirim ulang otomatis. Bila gagal, hentikan penulisan terkait, pulihkan versi GAS aman dan rekonsiliasi draf terdampak sebelum melanjutkan. Rollback kode tidak membatalkan perubahan data.
- [ ] **D4E — Waktu dan skema cache.** Mulai dari kunci bersama Pelanggan–Tabungan. Uji jam mundur, batas tepat TTL, versi lama, cache rusak dan jaringan gagal. Pertahankan TTL per modul. Jangan menghapus sesi, progres PDF atau ID operasi pembayaran. Tinjau Payroll terpisah karena berkaitan dengan finalisasi dan cetak. Pulihkan pembaca cache lama per modul jika perlu.
- [ ] **D4F — Pembayaran Bonus.** Konfirmasi pemakai jalur lama sebelum usulan penghentian. Uji pada salinan dengan ID sama dan isi sama, ID sama dengan isi berbeda, batas saldo, dua klik dan keterlambatan konfirmasi. Pastikan pembayaran hanya dicatat sekali. Pertahankan kompatibilitas sampai migrasi terverifikasi. Jika hasil belum pasti, rekonsiliasi berdasarkan ID operasi sebelum mencoba kembali.
- [ ] **D4G — Aset dan versi.** Catat label pengembangan yang direncanakan `v1.2.1-dev` secara terpisah dari tag stabil. Selaraskan URL setiap modul config, client dan endpoints dari pemanggil sampai index. Periksa 11 rute, URL modul pada sesi baru dan lama, muat ulang biasa serta versi footer. Jangan mengubah endpoint dari label development. Pulihkan satu rangkaian aset yang kompatibel jika ditemukan halaman kosong.
- [ ] **D4H — Diagnostik dan Drive.** Klasifikasikan lima diagnostik kasus pelanggan lama sebagai kandidat arsip setelah pemeriksaan dependensi. Pertahankan fungsi produksi B6A, job PDF, pemeriksaan kompatibilitas dan rekonsiliasi Payroll. Petakan manifest, berkas sementara, laporan akhir serta pekerjaan terputus. Usulkan masa simpan untuk keputusan pemilik. Tidak ada penghapusan file, trigger atau data dalam langkah inventaris. Jika kelak ada pemindahan, siapkan daftar pemulihan dan salinan dahulu.
- [ ] **D4I — Struktur dan CSS.** Mulai dari perbandingan gaya fokus checkbox Payroll dan spinner lama Dashboard. Uji keyboard, animasi tiga titik, breakpoint dan cetak. Untuk parser nominal dan validasi PDF, tulis uji kesetaraan dahulu. Jangan gabungkan aturan durasi Payroll, logika pembayaran atau validasi dokumen yang berbeda. Tinjau listener Escape dan modul besar hanya jika ada masalah terukur. Batalkan perubahan per komponen jika perilaku berbeda.

## Tata cara pelaksanaan setelah disetujui

1. Satu sublangkah dalam satu waktu. Catat acuan sebelum perubahan, manfaat, risiko, berkas dan kebutuhan deployment. Root Pages pengembangan dapat terlihat oleh pengguna. Uji operasi tulis pada salinan terisolasi.
2. Catat pengujian sebelum dan sesudah, tautan commit, hasil deployment bila ada, cara pemulihan dan hal yang belum diperiksa. Pisahkan perubahan frontend dari GAS bila bisa diuji sendiri.
3. Pemilik meninjau hasil sebelum checklist dicentang dan sebelum melanjutkan. Catat alasan bila langkah bersyarat tidak berlaku atau ditunda.
4. D5 melengkapi tes otomatis lintas modul. D6 mengulang [regresi](REGRESSION_CHECKLIST.md) dan menilai kesiapan rilis. Penggabungan ke main dan tag rilis tetap keputusan berikutnya.

# D4A — Verifikasi lingkungan dan akses

Menunggu tinjauan pemilik. Acuan `fe72a95` di `ui/ux-polish-v3` dan [audit kode D3](AUDIT_D3_GAS_AKSES.md).

## Bukti pemeriksaan

Deployment dicocokkan dengan konfigurasi frontend melalui Manage deployments. Ketiga pemeriksaan status tanpa login mengembalikan ok. Nomor versi berasal dari konsol. Label build tidak membuktikan kesamaan seluruh kode dengan GitHub.

| Layanan | Versi GAS | Eksekusi | Akses web app | Trigger terlihat oleh pemilik | Kontrol pada kode yang ditinjau |
|---|---:|---|---|---:|---|
| SID Retail | 99 | Me | Anyone | 0 | Belum terlihat login aplikasi untuk data dan laporan |
| Invoice, Nippon dan Bonus Tukang | 23 | Me | Anyone | 0 | Belum terlihat login aplikasi untuk baca dan simpan |
| Payroll | 17 | Me | Anyone | 0 | Sesi server 10 menit untuk data payroll |

Status SID memakai label development. Invoice melaporkan `invoice-bonus-payment-b1` dan Payroll `payroll-finalize-v9a`. Hanya status layanan yang diuji. Tidak ada permintaan data bisnis, transaksi, login Payroll atau pengujian APK.

Ketiga Spreadsheet hasil pencarian nama proyek dan folder yang cocok dengan nama folder laporan Piutang menunjukkan Restricted dengan hanya pemilik terlihat. Pemetaan setiap berkas ke ID penyimpanan aktif, izin PDF individual, editor proyek secara terpisah, trigger akun lain dan pembaca log Cloud belum terverifikasi. Identitas dan kredensial tidak dicatat.

## Keputusan sebelum D4B

[Web app yang berjalan sebagai pemilik](https://developers.google.com/apps-script/guides/web#permissions) dapat menjalankan fungsi dengan hak pemilik. Izin Drive saja tidak membatasi pemanggil aplikasi. Prioritaskan peninjauan operasi tulis Invoice dan akses data SID. Hasil ini tidak membuktikan penyalahgunaan.

- [ ] Pemilik mengonfirmasi apakah kunci SID yang pernah muncul di log sudah diganti dan kunci lama dinonaktifkan. Cukup status, tanpa nilai kunci.
- [ ] Pemilik menentukan layanan yang boleh dibaca dan diubah oleh admin. Usulan awal, pengelolaan deployment, kunci dan izin tetap pada pemilik. Akses Payroll diberikan tersendiri.
- [ ] Konfirmasi kebutuhan web dan APK termasuk akses laporan. Terapkan aturan per peran yang sama pada kedua klien jika disetujui.
- [ ] Cocokkan penyimpanan dan hak editor serta pembaca log secara privat sebelum menyimpulkan akses sudah sesuai.

Tidak ada perubahan kode, izin, deployment atau data yang perlu dipulihkan. Tunggu persetujuan pemilik sebelum tahap berikutnya.

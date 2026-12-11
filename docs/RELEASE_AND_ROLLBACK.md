# Versi Rilis dan Pemulihan

**Terakhir diperbarui:** 11 Desember 2026

## Tujuan

Menjaga versi stabil yang dapat dipulihkan tanpa memindahkan pointer main secara paksa, sambil memberi nomor yang jelas pada pekerjaan di ui/ux-polish-v3.

## Baseline yang sudah dicatat

| Peran | Ref | Commit | Arti |
| --- | --- | --- | --- |
| Baseline rollback | release/v1.0.0 | d8f0d87751ead16e2b68bd0b59391d6f93690575 | Snapshot stabil sebelum rilis v1.1.0 |
| Stabil saat ini | main | b0ee6779f54ef46d105b3956ba6445b1130b7f73 | Source stabil v1.1.0 setelah fast-forward |
| Pengembangan berikutnya | ui/ux-polish-v3 | b0ee6779f54ef46d105b3956ba6445b1130b7f73 | Titik awal pengembangan setelah rilis |
| Versi aplikasi | APP_CONFIG.version | v1.1.0 | Label versi frontend pada assets/js/config.js; commit label 6155891095e05ffe6a79ab8d55ea935c1a811ddc |

Baseline menunjukkan keadaan source Git. Ini belum membuktikan commit mana yang sedang dilayani hosting admin.tbnusantara.com; deployment frontend mengikuti konfigurasi hosting. Deployment GAS juga dikelola terpisah.

## Rilis v1.1.0 — 11 Desember 2026

- Branch pengembangan di-fast-forward ke main dari baseline d8f0d87751ead16e2b68bd0b59391d6f93690575 ke b0ee6779f54ef46d105b3956ba6445b1130b7f73.
- Pengguna memverifikasi detail Piutang pelanggan 2610041 (12 nota), pelanggan dengan 57 nota, Laporan Detail Piutang, Ringkasan Piutang, dan Invoice.
- Pengguna menyalin Code.gs ke GAS dan men-deploy versi baru; alur detail dan PDF dilaporkan berhasil.
- Pengguna menetapkan branch main sebagai root hosting dan telah mencoba semua fungsi; seluruhnya berjalan normal.
- GAS aktif pada Version 98.
- Tag Git v1.1.0 belum ada di remote. Target rilisnya commit b0ee6779f54ef46d105b3956ba6445b1130b7f73; pembuatan tag lokal berhasil, tetapi push ke GitHub dari sesi ini gagal karena tidak tersedia autentikasi Git.

Checklist regresi: [docs/REGRESSION_CHECKLIST.md](REGRESSION_CHECKLIST.md).

## Aturan versi

- APP_CONFIG.version menunjukkan label build frontend. Saat pengembangan aktif gunakan akhiran -dev, misalnya v1.1.0-dev.
- Patch kecil yang telah diterima dan tetap kompatibel menaikkan patch, misalnya v1.1.0 menjadi v1.1.1.
- Fitur baru yang kompatibel menaikkan minor, misalnya v1.0.0 menjadi v1.1.0.
- Perubahan yang memutus kontrak atau perilaku penting baru menaikkan major setelah ditinjau.
- Nomor GAS dicatat terpisah dari versi frontend karena GAS mempunyai deployment dan jadwal aktivasi sendiri.
- Jangan menandai versi sebagai rilis sampai pengguna meninjau hasilnya dan status hosting/GAS yang relevan sudah dicatat.

## Alur rilis

1. Kerjakan perubahan kecil dan terisolasi di ui/ux-polish-v3.
2. Untuk setiap tahap, catat file/area, alasan, hasil pemeriksaan, dan status review di docs/BRANCH_AND_CHANGELOG.md.
3. Pengguna meninjau perubahan pada desktop (serta tablet/mobile/modal/cetak bila area tersebut terdampak).
4. Setelah disetujui, naikkan label dari -dev ke nomor rilis, commit perubahan, lalu integrasikan branch ke main dengan fast-forward atau PR yang ditinjau.
5. Catat SHA hasil rilis dan deployment frontend. Jika perubahan menyentuh GAS, catat versi deployment GAS secara terpisah.
6. Setelah rilis berhasil diverifikasi, buat tag Git versi rilis pada commit yang benar. Tag belum dibuat pada tahap ini.

## Pemulihan

- Jika masalah hanya pada frontend dan rilis lama harus dipulihkan, gunakan commit/tag rilis yang tercatat untuk menerbitkan ulang snapshot tersebut melalui sumber hosting yang dikonfigurasi.
- Jangan force-reset atau force-push main. Gunakan deployment ulang dari snapshot rilis atau revert yang ditinjau.
- Jika masalah berasal dari GAS, pulihkan versi deployment GAS sebelumnya secara terpisah; mengganti frontend saja tidak mengembalikan GAS.
- Setelah pemulihan, catat versi/commit frontend, deployment GAS, waktu, gejala, dan hasil verifikasi di changelog.

## Status rollout saat ini

- main berada pada source rilis v1.1.0, commit b0ee6779f54ef46d105b3956ba6445b1130b7f73.
- release/v1.0.0 tetap menunjuk pada baseline rollback d8f0d87751ead16e2b68bd0b59391d6f93690575.
- ui/ux-polish-v3 disinkronkan ke baseline v1.1.0 sebagai titik awal pengembangan berikutnya.
- Pengguna telah men-deploy Code.gs terbaru dan mengonfirmasi detail serta tiga jenis PDF berhasil. Deployment aktif GAS: Version 98.
- Pengguna mengonfirmasi root hosting adalah main dan seluruh fungsi pada situs berjalan normal setelah rilis.
- Tag Git v1.1.0 belum ada di remote; target rilis b0ee6779f54ef46d105b3956ba6445b1130b7f73.

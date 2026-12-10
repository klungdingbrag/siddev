# Versi Rilis dan Pemulihan

**Terakhir diperbarui:** 10 Desember 2026

## Tujuan

Menjaga versi stabil yang dapat dipulihkan tanpa memindahkan pointer main secara paksa, sambil memberi nomor yang jelas pada pekerjaan di ui/ux-polish-v3.

## Baseline yang sudah dicatat

| Peran | Ref | Commit | Arti |
| --- | --- | --- | --- |
| Baseline stabil kode | release/v1.0.0 | d8f0d87751ead16e2b68bd0b59391d6f93690575 | Salinan permanen dari HEAD main saat baseline dibuat |
| Stabil saat ini | main | d8f0d87751ead16e2b68bd0b59391d6f93690575 | Acuan stabil repository |
| Pengembangan berikutnya | ui/ux-polish-v3 | lihat HEAD branch | Area pengerjaan dan review |
| Label pengembangan aplikasi | v1.1.0-dev | diperkenalkan pada commit 4f7fc229f3a8affe542be8d36aa890d1709931b6 | Calon minor release; belum dinyatakan rilis |

Baseline ini membuktikan keadaan kode Git saja. Ini belum membuktikan commit mana yang sedang dilayani hosting admin.tbnusantara.com, dan bukan snapshot deployment Google Apps Script.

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

- main dan release/v1.0.0 menunjuk pada commit yang sama.
- ui/ux-polish-v3 berisi pekerjaan yang belum seluruhnya disetujui atau diterapkan.
- Hosting dan versi GAS aktif belum dicocokkan dengan SHA/deployment dari sumber otoritatif.
- Audit dan perbaikan bertahap belum dianggap selesai hanya karena baseline versi sudah dicatat.
# Alur Branch dan Catatan Perubahan

**Terakhir diperbarui:** 6 Desember 2026

## Pembagian branch

- `main` adalah branch stabil yang menjadi acuan rilis aplikasi.
- `ui/ux-polish-v3` adalah branch aktif untuk pengembangan berikutnya.
- Pekerjaan baru dilakukan di `ui/ux-polish-v3`, bukan langsung di `main`.
- Setelah perubahan ditinjau dan dinyatakan stabil, integrasikan `ui/ux-polish-v3` ke `main` dengan fast-forward jika memungkinkan. Jika branch sudah menyimpang, gunakan Pull Request dan tinjau diff sebelum merge.
- Jangan force-push atau memindahkan pointer branch stabil tanpa permintaan eksplisit.

## Aturan pencatatan

Setiap perubahan fitur, perbaikan bug, refactor, atau penyesuaian UI yang masuk ke branch harus:

1. Memiliki commit Git yang jelas dan terpisah sesuai ruang lingkup.
2. Dicatat di dokumen Markdown ini pada bagian **Riwayat perubahan**.
3. Menjelaskan ringkas apa yang berubah, area yang terdampak, dan status review/deployment.
4. Memperbarui cache key aset bila perubahan frontend memerlukannya.

Eksperimen yang ditolak atau dibatalkan juga dicatat bila membantu menjelaskan keputusan, tetapi tidak dianggap sebagai perubahan yang masih aktif.

## Riwayat perubahan

### 2026-12-06 — Sinkronisasi versi stabil

- **Branch sumber:** `ui/ux-polish-v3`
- **Branch tujuan:** `main`
- **Status:** Ditinjau pengguna dan berjalan normal; disinkronkan ke `main` setelah catatan ini dibuat.
- **Dashboard:** Mempertahankan perbaikan posisi tombol Refresh yang sejajar dengan dropdown Bulan/Tahun.
- **Grafik penjualan:** Percobaan grafik omzet bulanan/30 hari setelah commit `116767d466df558758f57efc4eea0e0b04573ca5` tidak disetujui. Source dikembalikan ke keadaan commit tersebut; grafik tambahan percobaan tidak menjadi bagian versi stabil.
- **Catatan:** Riwayat commit tetap dipertahankan, sementara isi file kembali sesuai snapshot yang telah disetujui.

## Templat catatan perubahan berikutnya

Salin bagian ini untuk setiap perubahan yang diterima:

```md
### YYYY-MM-DD — Judul singkat
- **Commit:** `<short-sha>`
- **Area:** <halaman/modul/file>
- **Perubahan:** <ringkasan konkret>
- **Status review:** <belum ditinjau / disetujui>
- **Status deployment:** <belum diterapkan / diterapkan dan diverifikasi>
```

# Alur Branch dan Catatan Perubahan

**Terakhir diperbarui:** 7 Desember 2026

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

### 2026-12-07 — Scaffold Android WebView (tahap 1)

- **Branch:** `ui/ux-polish-v3`
- **Status review:** Source scaffold selesai; belum dibuild atau diuji di perangkat.
- **Status deployment:** Belum ada APK rilis.
- **Area:** Folder baru `android/`; file web dan backend/API tidak diubah.
- **Perubahan:** Proyek Android native Java/WebView untuk membuka `https://admin.tbnusantara.com/`, dengan allowlist navigasi, tautan luar ke aplikasi Android, popup dasar, ikon, serta panduan Android Studio.
- **Konfigurasi:** AGP 8.13.2, Gradle 8.13, Java 17, min API 24, target API 34.
- **Batas uji berikutnya:** PDF Blob dari laporan dan tautan eksternal perlu diuji pada perangkat; jangan membagikan APK sebagai rilis sebelum alur tersebut ditinjau.
- **Commit scaffold:** `5386175c`, `cedfc4e0`, `ca1249f0`, `7e0d2f16`, `27b9fca7`, `9f84b350`, `705e0cd6`, `75123711`, `2ea0d15d`, `81d04213`, `9d206bce`, `28d89d6f`, `e6437f7e`.
- **Langkah berikutnya:** Open folder `android/` di Android Studio, lakukan Gradle Sync/build debug, lalu uji pada perangkat Android.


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

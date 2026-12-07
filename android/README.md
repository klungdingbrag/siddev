# SID Retail Pro Android

Proyek Android ini adalah wadah WebView untuk membuka aplikasi yang sudah berjalan di:

`https://admin.tbnusantara.com/`

Kode web, API GAS, dan aturan transaksi tidak disalin atau diubah oleh proyek ini. APK memerlukan koneksi internet untuk memuat situs dan mengambil data.

## Membuka di Android Studio

1. Ambil/sinkronkan branch `ui/ux-polish-v3`.
2. Di Android Studio, pilih **Open** lalu buka folder `android/`.
3. Setujui Gradle Sync dan instal Android SDK 36 jika diminta.
4. Pilih konfigurasi `app`, jalankan pada emulator atau perangkat Android.

Versi source saat ini memakai Android Gradle Plugin 8.13.2, Gradle 8.13, Java 17, minimum Android API 24, dan target API 34.

## Ruang lingkup tahap pertama

- Memuat domain aplikasi utama di dalam WebView.
- Membuka tautan luar melalui aplikasi Android yang sesuai.
- Mendukung navigasi kembali dan popup halaman.
- Menolak koneksi HTTP biasa serta mengabaikan sertifikat TLS yang tidak valid.
- Tidak menyimpan API key atau credential di aplikasi Android.

## Validasi sebelum APK dibagikan

Uji pada perangkat Android:

- Login dan navigasi seluruh halaman yang dipakai.
- Pemilihan file jika diperlukan, tautan WhatsApp, dan link Google Drive.
- Pembuatan serta penyimpanan PDF, terutama laporan PDF yang dibuat dari Blob browser.
- Perilaku tombol Back, rotasi layar, dan koneksi terputus.

PDF Blob dan semua tautan eksternal belum dinyatakan lolos uji pada tahap scaffold ini. Jika PDF Blob tidak dapat disimpan dari WebView, kita akan menambahkan penanganan khusus Android setelah hasil uji perangkat terlihat, tanpa mengubah alur web produksi.

## Build APK rilis

Setelah uji perangkat dan review selesai, gunakan **Build > Generate Signed Bundle / APK > APK**. Simpan keystore di lokasi privat yang dicadangkan dan jangan commit file keystore, password, atau konfigurasi signing ke repository.

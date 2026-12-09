# SID Retail Pro Android

Proyek Android ini adalah wadah WebView untuk membuka aplikasi yang sudah berjalan di:

`https://admin.tbnusantara.com/`

Kode web, API GAS, dan aturan transaksi tidak disalin atau diubah oleh proyek ini. APK memerlukan koneksi internet untuk memuat situs dan mengambil data.

## Status tahap APK

APK sudah dibangun, dipasang, dan dicoba di ponsel. Pengguna melaporkan aplikasi berjalan normal, termasuk setelah perbaikan alur PDF Android. Tahap pengembangan Android saat ini sudah mencapai APK yang berjalan di perangkat dan ditutup sementara.

Jika pengembangan APK dilanjutkan nanti, perubahan tetap dicatat di branch `ui/ux-polish-v3`, lalu APK perlu dibangun ulang untuk menerima perubahan tersebut.

## Membuka di Android Studio

1. Ambil/sinkronkan branch `ui/ux-polish-v3`.
2. Di Android Studio, pilih **Open** lalu buka folder `android/`.
3. Setujui Gradle Sync dan instal Android SDK 36 jika diminta.
4. Pilih konfigurasi `app`, jalankan pada emulator atau perangkat Android.

Versi source saat ini memakai Android Gradle Plugin 8.13.2, Gradle 8.13, Java 17, minimum Android API 24, dan target API 34.

## Fitur Android

- Memuat domain aplikasi utama di dalam WebView.
- Membuka tautan luar melalui aplikasi Android.
- Mendukung navigasi kembali dan popup halaman.
- Menangani PDF Blob dari halaman: APK menerima data PDF, menyimpan salinan app-specific, lalu menampilkan pilihan aplikasi untuk membuka atau membagikannya.
- Membatasi PDF yang diterima hingga 50 MB dan memvalidasi header PDF sebelum dibuka.
- Menolak koneksi HTTP biasa serta mengabaikan sertifikat TLS yang tidak valid.
- Tidak menyimpan API key atau credential di aplikasi Android.

PDF disimpan dalam direktori privat khusus aplikasi di perangkat. Akses ke aplikasi pembuka diberikan melalui content URI read-only; file tidak dibuat publik ke penyimpanan bersama.

## Catatan validasi perangkat

Pengujian APK yang dilaporkan pengguna menunjukkan aplikasi berjalan normal. Untuk perubahan Android berikutnya, ulangi pemeriksaan perangkat berikut:

- Login dan navigasi seluruh halaman yang dipakai.
- Unduh/buka PDF dari Piutang, Pelanggan, Tabungan, Invoice, dan Surat Jalan.
- Pastikan chooser Android menawarkan aplikasi PDF atau opsi berbagi, lalu verifikasi file dapat dibuka.
- Tautan WhatsApp dan Google Drive, tombol Back, rotasi layar, serta koneksi terputus.

## Build APK

Di Android Studio pilih **Build > Build Bundle(s) / APK(s) > Build APK(s)** untuk membuat APK debug. Setelah uji perangkat dan review selesai, gunakan **Build > Generate Signed Bundle / APK > APK** untuk rilis. Simpan keystore di lokasi privat yang dicadangkan dan jangan commit file keystore, password, atau konfigurasi signing ke repository.

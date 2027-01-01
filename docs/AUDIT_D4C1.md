# D4C.1 — Audit ulang keandalan daftar dan cache

Acuan [2efce96](https://github.com/klungdingbrag/siddev/tree/2efce96be9eb143e5aed3d41fb636ec3c143cc6a) pada `ui/ux-polish-v3`. Hasil audit disetujui pemilik. Lihat [rencana D4](RENCANA_D4.md).

## Reproduksi terisolasi

Simulasi menjalankan fungsi refresh dan getRows dari sumber acuan dengan data sintetis, state awal berisi data, API tiruan, serta pencatat panggilan tulis cache. Render dan penyimpanan browser diganti fungsi tiruan. Setiap sel menunjukkan apakah fungsi tulis dipanggil. Tidak ada permintaan ke SID atau deployment GAS.

| Hasil API setelah pembungkus dilepas | Pelanggan | Tabungan | Hutang Supplier |
|---|---|---|---|
| `{data:[{kode:"TEST"}]}` | Ya | Ya | Ya |
| `{data:[]}` | Ya | Ya | Ya |
| `{unexpected:true}` | Ya | Tidak | Ya |
| `{data:[{}]}` | Ya | Ya | Ya |
| API melempar error | Tidak | Tidak | Tidak |

## Temuan

1. **Tinggi — sukses semu.** `assets/js/api/client.js` baris 120–145 melepas pembungkus respons. Di `assets/js/pages/pelanggan.js` baris 132–146 dan 303–320 serta `supplier-hutang.js` baris 13–24 dan 105–119, getRows mengembalikan daftar kosong untuk struktur asing. Pemeriksaan Array.isArray selalu lolos. Waktu dan isi cache dapat terganti, lalu halaman menampilkan data seolah baru. Supplier juga bisa menampilkan nol saat summary hilang (baris 202–211).
2. **Tinggi — daftar parsial dari GAS.** Simulasi fungsi getPelangganAktifFinansialSemuaV1 dengan sidRetailQuery tiruan di `code/Customer_API_V1.gs` baris 113–127 menghasilkan success dengan 0 baris ketika halaman pertama hanya memuat status success. Setelah 50 baris sintetis, respons yang sama pada halaman kedua menghasilkan success dengan 50 baris. Frontend tidak dapat membedakan hasil ini dari akhir daftar yang sah. Periksa kontrak respons kosong SID sebelum mengubah GAS.
3. **Sedang — cache bersama.** Pelanggan dan Tabungan memakai `sidretail:customer:v1` selama dua menit. Di `tabungan-pelanggan.js` baris 37–58 dan 139–186, struktur asing ditolak, tetapi baris kosong dapat tersimpan lalu tersaring. Jika rows dan data hadir bersamaan, prioritas kedua halaman berbeda. Saat refresh gagal, panjang daftar tampilan tidak membedakan cache sah tanpa penabung dari belum ada data.

## Urutan usulan per review

- [x] D4C.2 — Disetujui pemilik. Validasi Pelanggan dan Tabungan saat membaca serta sebelum menulis cache. Pertahankan semua format lama yang sah, termasuk daftar kosong dan saldo nol. Jika gagal, pertahankan data valid dan waktu semula atau tampilkan gagal bila data belum tersedia.
- [x] D4C.3 — Hasil normal, disetujui pemilik. Validasi daftar dan ringkasan Hutang Supplier sebelum mengubah state. Uji ringkasan hilang, angka tidak valid, dan nol sah.
- [ ] D4C.4 — Uji regresi cache segar, kedaluwarsa, refresh manual, perpindahan halaman, respons salah dan pemulihan. Uji otomatis di Chrome dengan data tiruan lulus. Menunggu review pemilik di situs.
- [ ] Tinjau GAS secara terpisah sebelum menutup risiko hasil parsial. Uji halaman pertama, lanjutan, akhir kosong sah dan format lama data/rows. Jangan menerapkan perubahan GAS tanpa review.

Simulasi membuktikan jalur kegagalan yang mungkin terjadi. Frekuensi kejadian pada layanan aktif belum diukur. Audit ini tidak mengubah saldo, fungsi aplikasi, konfigurasi akses atau branch main.

# Kebijakan Cache Frontend

**Branch:** `ui/ux-polish-v3`  
**Terakhir diperbarui:** 10 Desember 2026

Dokumen ini menetapkan perilaku cache data halaman. Cache hanya mempercepat tampilan dan mengurangi request; cache bukan sumber data permanen dan tidak mengubah data backend.

## Aturan perilaku

1. **Cache segar:** tampilkan data cache segera tanpa request ulang selama TTL halaman belum habis.
2. **Cache kedaluwarsa:** tampilkan data cache yang tersedia terlebih dahulu, lalu minta data terbaru di latar belakang.
3. **Refresh manual:** melewati cache dan meminta data terbaru dari backend.
4. **Refresh gagal:** pertahankan data terakhir yang valid dan tampilkan status bahwa pembaruan gagal serta waktu data terakhir diperbarui.
5. **Belum ada cache:** tampilkan status memuat; jika request gagal, tampilkan error yang bisa dipahami pengguna.
6. **Data berubah:** setelah penyimpanan berhasil, hapus atau perbarui cache yang terdampak sebelum tampilan berikutnya.
7. Cache harus memiliki key dan versi skema yang jelas. Kegagalan membaca/menulis cache tidak boleh menggagalkan halaman.

## Peta perilaku saat ini

| Halaman | Penyimpanan dan masa cache | Cache segar / kedaluwarsa | Refresh dan perubahan data |
|---|---|---|---|
| Pelanggan | `sessionStorage`, key `sidretail:customer:v1`, 2 menit | Segar tanpa request; kedaluwarsa tampil dahulu lalu refresh | Refresh manual memaksa request. Status cache, memuat, terkini, dan gagal ditampilkan pada kartu status. |
| Tabungan Pelanggan | Memakai key Pelanggan yang sama karena sumber dan endpoint `api.pelanggan()` sama; 2 menit | Segar tanpa request; kedaluwarsa tampil dahulu lalu refresh | Refresh manual memaksa request. Saldo tabungan disaring dari respons yang sama; halaman hanya-baca. |
| Piutang | `sessionStorage`, key `sidretail:piutang:v1`, 2 menit | Segar tanpa request; cache lama tetap tampil selama refresh | Refresh manual memaksa pemuatan laporan. Ada cache terpisah untuk sebagian detail/progres PDF; jangan campurkan dengan cache daftar. |
| Hutang Supplier | `sessionStorage`, key `sidretail:supplier-hutang:v1`, 2 menit | Segar tanpa request; cache lama tetap tampil selama refresh | Refresh manual memaksa request. Halaman hanya-baca. |
| Bonus Tukang | `sessionStorage`, key `sidretail:bonus-tukang:v1`, 2 menit | Cache memuat dashboard/periode; data lama tetap tersedia saat pembaruan | Perubahan berhasil menginvalidasi cache. Cache periodik karena periode aktif ikut menentukan tampilan. |
| Price List Nippon | `sessionStorage`, key `sidretail:nippon-price-list:v1`, 2 menit | Segar tanpa request; cache lama tetap tampil saat pembaruan | Setelah perubahan produk berhasil, cache diinvalidasi. Request GAS memakai `cache: "no-store"` untuk menghindari cache HTTP browser. |
| Dashboard | `sessionStorage`, key terpisah per tahun-bulan, 5 menit | Segar tanpa request; data periode yang sama dipulihkan sebelum refresh jika kedaluwarsa | Refresh manual memaksa pemuatan ulang. TTL lebih lama dan key per periode disengaja agar dashboard tidak meminta ulang data setiap navigasi. |
| Invoice | Tidak memakai cache halaman untuk daftar draft/detail | Daftar draft dan detail invoice diminta dari GAS saat dibuka | Daftar perlu mencerminkan perubahan terbaru; draft disimpan di Spreadsheet/GAS. `cache: "no-store"` berlaku pada request storage. |

## Perbedaan yang disengaja

- TTL tidak harus seragam: Dashboard menampilkan agregasi per periode dan dapat memakai TTL lebih panjang; daftar operasional memakai TTL 2 menit.
- Halaman dengan perubahan data harus menginvalidasi cache setelah penyimpanan, sedangkan halaman baca-saja tidak memerlukan invalidasi dari halaman itu sendiri.
- Invoice meminta daftar/detail draft terbaru karena data dapat berubah dari penyimpanan terpisah.
- Cache Piutang untuk daftar pelanggan berbeda dari cache khusus proses detail/PDF.
- Implementasi tetap berada di modul halaman masing-masing untuk saat ini. Keseragaman yang diwajibkan adalah perilaku pengguna, bukan memaksa satu utilitas atau satu TTL sebelum refactor diuji.

## Status audit dan perubahan

- Audit menemukan Tabungan Pelanggan sebelumnya tetap meminta API saat render walaupun cache masih segar. Sudah diperbaiki pada commit `97aa2923` dan `be83e860`.
- Audit menemukan halaman Pelanggan menyimpan data cache dan mempertahankannya saat refresh gagal, tetapi status kartu tidak menjelaskan keadaan cache tersebut. Status cache, terkini, memuat, dan gagal sekarang diperbarui oleh modul halaman Pelanggan.
- Cache tetap berada di sisi browser. Penutupan sesi/tab dapat menghapus `sessionStorage`; perubahan di server tidak terlihat sebelum TTL habis atau pengguna memilih Refresh manual.
- Kebijakan ini tidak membuktikan deployment hosting saat ini sama dengan source branch. Perubahan frontend perlu dimuat oleh build terbaru sebelum diverifikasi secara visual.

## Checklist untuk perubahan cache berikutnya

- Apakah cache segar menghindari request yang tidak diperlukan?
- Apakah data lama tetap terlihat selama refresh?
- Apakah kegagalan refresh terlihat tanpa menyembunyikan data valid?
- Apakah tombol Refresh melewati cache?
- Apakah perubahan data menginvalidasi key yang tepat?
- Apakah key/version dan cache key aset diperbarui jika source berubah?

# Audit UX/UI Tablet — 2026-12-03

Branch yang diperiksa: `ui/ux-polish-v3`

## Metode

Pemeriksaan baca-saja pada aplikasi live menggunakan viewport tablet portrait 768×1024 dan landscape 1024×768. Halaman yang ditinjau: Piutang, Pelanggan, Tabungan Pelanggan, dan Hutang Supplier. Pemeriksaan mencakup navigasi, ringkasan, pencarian/filter, daftar kartu, dan popup detail Piutang. Tidak ada data yang diubah.

## Temuan

### Baik / dipertahankan

- Navigasi tablet memakai tombol menu dan drawer dengan backdrop; alur kembali ke halaman terasa jelas.
- Piutang dan Pelanggan mengubah tabel desktop menjadi kartu pada lebar tablet, sehingga konten tidak memaksa scroll horizontal.
- Ringkasan Piutang, Pelanggan, Tabungan, dan Hutang Supplier tersusun dalam dua kolom pada viewport tablet.
- Pencarian tetap mudah ditemukan. Filter Piutang tersusun vertikal pada lebar yang lebih sempit sehingga label dan pilihannya masih bisa dibaca.
- Popup detail Piutang tampil sebagai panel lebar dengan area isi yang dapat discroll; tabel transaksi dan tombol tindakan tetap tersedia.

### Perlu dirapikan

1. **Tabungan Pelanggan — kartu daftar belum memiliki hierarki yang cukup.** Pada viewport tablet, nama dan kode tampil berdempetan pada baris yang sama, dan batas kartu kurang terlihat. Pemeriksaan CSS branch menemukan `.savings-data-card` hanya memberi jarak dalam, sedangkan `.data-card-heading` belum memiliki aturan layout khusus. Rekomendasi: beri header kartu layout fleksibel dengan jarak yang eksplisit, dan berikan kartu latar, border, radius, serta padding yang konsisten.
2. **Pelanggan — tombol Refresh membungkus ikon dan teks.** Pada tablet landscape, ikon dan kata “Refresh” jatuh ke dua baris. Rekomendasi: jaga isi tombol tetap satu baris dengan lebar minimum dan `white-space: nowrap`.
3. **Piutang — filter mengambil ruang vertikal di portrait.** Search tetap lebar penuh dan filter terbaca, tetapi empat kontrol yang ditumpuk membuat pengguna harus scroll lebih jauh sebelum mencapai daftar. Rekomendasi: uji susunan filter dua kolom pada tablet portrait; pertahankan susunan satu kolom jika ruang kontrol menjadi terlalu sempit.
4. **Hutang Supplier — hasil daftar belum dapat dinilai tuntas pada sesi live.** Saat screenshot diambil, API masih memuat data. Ringkasan dan pencarian terlihat, tetapi daftar kartu belum tampil untuk diperiksa. Periksa ulang bagian ini setelah data berhasil dimuat.
5. **Verifikasi versi live.** Pada tab Piutang yang dipakai selama audit, halaman masih menampilkan label lama “Development backend” dan indikator waktu pembaruan belum tampak di accessibility tree. Pengguna melaporkan indikator sudah tampil. Perbedaan ini kemungkinan berasal dari tab/bundle browser yang belum diperbarui; lakukan hard refresh pada saat verifikasi rilis berikutnya.

## Urutan perbaikan yang disarankan

1. Rapikan kartu Tabungan pada breakpoint tablet.
2. Jaga tombol Refresh tetap satu baris di halaman yang membungkus teks.
3. Uji susunan filter Piutang di portrait tanpa menyembunyikan filter penting.
4. Ulangi pemeriksaan kartu Hutang Supplier setelah data berhasil dimuat dan pastikan bundle live sama dengan branch.

Audit ini hanya menghasilkan temuan dan rekomendasi. Tidak ada perubahan CSS, JavaScript, endpoint, query, atau aturan bisnis yang dibuat.

## Follow-up: Tabungan cards

Implemented the first audit item in `assets/css/tabungan-pelanggan.css`: savings cards now have a visible surface and border, and the name/code header has explicit spacing and wrapping for long names. Bumped the stylesheet version in `index.html` so the browser fetches the updated CSS. No data, API, or business logic changed. CSS source was reviewed; visual confirmation remains pending until the frontend is published and checked on tablet.

Follow-up refinement: changed the savings card header from space-between to a fixed 12 px gap, so the code stays next to the name on wide cards instead of being pushed to the far edge. The name remains shrinkable and wraps on narrow cards. Stylesheet URL is now `20261203-savings-tablet-card-v2`.

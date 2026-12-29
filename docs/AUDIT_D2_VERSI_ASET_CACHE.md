# D2 — Versi aplikasi, aset dan cache

**Audit selesai, menunggu tinjauan pemilik.** Acuan [215f79b](https://github.com/klungdingbrag/siddev/commit/215f79bc7bea1c22ee2ceb0725cea7c186c005f4) di `ui/ux-polish-v3`. Hanya dokumentasi. Tidak mengubah versi, URL impor, cache, GAS, aplikasi Android atau data toko.

## Kesimpulan dan urutan usulan

| Prioritas | Temuan | Kriteria perbaikan setelah persetujuan |
|---|---|---|
| 1 · Tinggi | Respons sukses dengan struktur tak dikenal dapat mengganti daftar Pelanggan dan Hutang Supplier yang valid dengan tampilan kosong berstatus Terkini. | Bedakan daftar kosong yang sah dari struktur salah. Saat salah, pertahankan data dan waktu pembaruan terakhir, tampilkan peringatan, atau status gagal bila belum ada data. |
| 2 · Menengah | Waktu simpan di masa depan bisa terbaca sebagai data segar meski jam perangkat mundur. | Tolak umur negatif untuk penentuan kesegaran. Uji jam mundur, batas TTL, gagal dan pulih. Jangan menghapus semua cache atau mengubah aturan pembayaran. |
| 3 · Menengah | Tiga modul memiliki beberapa URL impor. Versi aplikasi masih sama dengan rilis stabil. | Satukan URL per berkas, lalu uji seluruh pemanggil. Tentukan label pengembangan dan periksa aset yang benar-benar dimuat sebelum promosi. |
| 4 · Pencegahan | Pemeriksaan versi skema cache daftar belum seragam. | Dokumentasikan skema dan kompatibilitas data lama. Jika format berubah, batalkan hanya entri yang tidak cocok. |

## Uji respons dan cache

Chrome lokal menggunakan sumber GitHub yang dicocokkan dengan salinan uji setelah normalisasi akhir baris. Semua permintaan jaringan halaman dicegat dan dijawab dengan data sintetis. Tidak ada pengujian data produksi, header CDN, waktu nyata GAS, cache browser pengguna atau instalasi APK.

1. Muat Pelanggan dengan satu baris. Pindah ke Tabungan sebelum dua menit. Jumlah permintaan aksi pelanggan tetap satu. Dengan umur 121 detik terjadi pembacaan baru. Refresh manual juga memicu pembacaan baru.
2. Muat masing-masing daftar dengan satu baris valid. Pada Refresh, berikan respons simulasi `{"success":true,"data":{"unknown":true}}`. Kedua halaman menyimpan objek yang salah ke sessionStorage dan menampilkan Terkini. Pelanggan turun dari satu menjadi nol. Ini berbeda dari respons resmi dengan daftar kosong. Tidak ada bukti bahwa server produksi mengirim struktur tersebut.
3. [Pelanggan](../assets/js/pages/pelanggan.js#L132) dan [Supplier](../assets/js/pages/supplier-hutang.js#L18) mengembalikan array kosong sebagai nilai pengganti saat bentuk data tidak dikenal. Pemeriksaan Array.isArray sesudahnya selalu menerima array. Lihat juga [penyimpanan Pelanggan](../assets/js/pages/pelanggan.js#L303) dan [Supplier](../assets/js/pages/supplier-hutang.js#L105). Pertahankan semua bentuk respons lama yang sah. Uji array kosong, field hilang, objek tak dikenal dan keberhasilan berikutnya.
4. Isi cache pelanggan dengan result yang bentuknya salah. Pelanggan memakainya, sedangkan [Tabungan](../assets/js/pages/tabungan-pelanggan.js#L37) meminta data baru. Jika dua daftar tersedia sekaligus, prioritas pembacaan juga berbeda. Tentukan kontrak bersama sebelum menyatukan helper.
5. Simulasikan savedAt satu jam di masa depan. Pelanggan dan Tabungan menggunakan data tersebut tanpa membaca ulang. Pelanggan menjepit umur negatif ke nol, Tabungan membandingkan selisih langsung dengan TTL. Pola serupa terlihat di Piutang, Supplier, Nippon dan Bonus dari inspeksi kode. Dashboard sudah menolak umur negatif. Uji Payroll secara terpisah karena umur data ikut menentukan kesiapan finalisasi dan cetak.

## Peta cache data

TTL di bawah adalah batas kesegaran. Data lama bisa tetap tersedia untuk ditampilkan dengan penanda saat pembaruan gagal.

| Halaman | Penyimpanan dan kesegaran | Catatan |
|---|---|---|
| Dashboard | sessionStorage, dashboard:v3, 5 menit per panel | Tahun dan bulan untuk seri, saldo Piutang terpisah. Panel gagal perlu diperbarui. |
| Pelanggan dan Tabungan | sessionStorage, customer:v1 bersama, 2 menit | Sumber daftar sama. Tabungan menyaring saldo positif. |
| Piutang | sessionStorage, piutang:v1, 2 menit | Daftar diambil per halaman. Progres pekerjaan PDF bukan cache daftar. |
| Hutang Supplier | sessionStorage, supplier-hutang:v1, 2 menit | Periksa data dan ringkasan sebelum menampilkan total. |
| Price List Nippon | sessionStorage, nippon-price-list:v1, 2 menit | Pemeriksaan versi internal 1. Invalidasi setelah simpan dan saat hasil tulis belum pasti. |
| Bonus Tukang | sessionStorage, bonus-tukang:v1, 2 menit | Versi internal 1 dan kecocokan periode. Pertahankan penanda pembayaran tertunda. |
| Payroll | Map dalam memori, 2 menit | Kunci data karyawan dan minggu absensi. Data tampilan dibersihkan saat sesi berakhir. Sesi terpisah dari data tampilan. |
| Invoice | Status koneksi di halaman dan permintaan health yang sedang berlangsung | Daftar draf diminta ketika dibuka atau dicari. Tidak menggunakan TTL daftar pelanggan. |
| Kalkulator dan Barang | Tidak ada cache daftar | Perhitungan lokal dan halaman penanda. |

Kunci sessionStorage daftar di atas diawali `sidretail:`. Nippon dan Bonus memeriksa field version, sedangkan Pelanggan, Tabungan, Piutang dan Supplier lebih mengandalkan akhiran kunci, bentuk data dan waktu simpan. [Klien SID](../assets/js/api/client.js#L177) berbagi permintaan daftar Pelanggan dan Supplier tanpa parameter selama masih berjalan. Pengaturan no-store pada fetch API tidak membersihkan sessionStorage. Jangan samakan semua TTL.

## Versi dan rantai aset

- [config.js](../assets/js/config.js) menyatakan v1.2.0 yang dipakai footer. [README](../README.md) menargetkan v1.2.1 dan label v1.2.1-dev masih tertunda. package.json tidak mendefinisikan versi. Perubahan label merupakan pekerjaan terpisah.
- [index.html](../index.html) memanggil delapan CSS dan dua modul masuk dengan parameter versi. Rantai index → app.js → invoice.js memakai invoice-focus-c6a. Kunci fitur berbeda antarberkas tidak otomatis berarti aset kedaluwarsa.
- Pemuatan awal Pelanggan di Chrome mencatat **29 URL JS untuk 25 berkas**. Empat URL tambahan tidak sama dengan empat panggilan GAS. Pengujian tidak mengukur jumlah byte yang dilayani CDN.

| Berkas | URL yang ditemukan |
|---|---|
| config.js | app.js memakai release-v1.2.0, api/client.js tanpa parameter |
| api/client.js | app.js tanpa parameter, api/endpoints.js memakai list-b5 |
| api/endpoints.js | Dashboard memakai balance-b6a, Piutang memakai 20261203-piutang-paged-v1, Pelanggan/Tabungan/Supplier memakai list-b5 |

Perbedaan URL memungkinkan instans modul berbeda. Kedua pemanggil daftar pelanggan saat ini memakai jalur list-b5 yang sama sehingga audit tidak membuktikan permintaan daftar ganda. Jika modul anak berubah, perbarui URL impornya di setiap pemanggil dan lanjutkan sampai titik masuk HTML. Verifikasi dengan navigasi biasa dan muat ulang, termasuk pengembalian versi sebelumnya. Tambahkan pemeriksaan otomatis untuk URL ganda pada D5.

## Keputusan berikutnya

Setelah persetujuan D2, lanjutkan audit D3 atas GAS, diagnostik dan akses data. Prioritaskan perlindungan daftar pada D4 dan lakukan regresi per perubahan. Audit ini tidak menyatakan v1.2.1 siap rilis.

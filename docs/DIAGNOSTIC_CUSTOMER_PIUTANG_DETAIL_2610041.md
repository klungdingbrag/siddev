# Diagnosa timeout detail Piutang — pelanggan 2610041

## Tujuan

Mengukur jalur baca yang dipakai fungsi produksi `getDetailPiutangPelanggan` tanpa memanggil atau mengubah handler produksinya. Diagnosa menjalankan dua query SELECT:

1. Query nota outstanding pelanggan dengan kolom, filter, dan `DETAIL_LIMIT` yang sama dengan fungsi produksi.
2. Query kontak pelanggan dengan struktur yang sama dengan `getCustomerContactOnDemand`.

Diagnosa juga mengukur waktu transformasi/pengurutan di Apps Script, jumlah baris, apakah batas 500 baris tercapai, jumlah tanggal/JT yang tidak dapat diparse, dan ukuran respons dalam karakter. Log tidak mencetak nama, telepon, alamat, atau nominal saldo.

## File source

`code/CustomerPiutangDetail_Diagnostic_2610041.gs`

Fungsi manual:

```js
diagnoseCustomerPiutangDetail2610041()
```

Fungsi tidak didaftarkan pada `doGet` atau `doPost`; menambahkan file ini ke proyek GAS tidak menambah endpoint web publik dan tidak mengubah handler `customerPiutangDetail`. Jalankan hanya dari editor Apps Script.

## Cara menjalankan di proyek GAS yang sedang dipakai

1. Buka proyek Apps Script yang sama dengan deployment SID Retail.
2. Tambahkan file script baru, misalnya `CustomerPiutangDetail_Diagnostic_2610041.gs`.
3. Salin isi file source dari branch `ui/ux-polish-v3` ke file baru dan simpan.
4. Dari dropdown fungsi editor, pilih `diagnoseCustomerPiutangDetail2610041`, lalu tekan **Run**.
5. Jika diminta, setujui izin Apps Script yang diperlukan untuk request URL.
6. Buka **Executions** atau **Execution log** dan kirimkan baris `DETAIL QUERY`, `DETAIL TRANSFORM + SORT`, `CONTACT QUERY`, dan `TOTAL DIAGNOSTIC MS`.

Tidak perlu deploy ulang Web App untuk menjalankan fungsi editor ini. Fungsi memakai `sidRetailQuery` dan Script Properties yang sudah ada pada proyek yang sama. Seperti query baca lainnya, generator TRX akan memperbarui counter kode TRX di Script Properties; tidak ada penulisan ke tabel SID Retail.

## Probe query lanjutan

Karena query nota mencapai HTTP 504, source juga menyediakan fungsi kedua di `code/CustomerPiutangQueryShape_Diagnostic_2610041.gs`:

```js
diagnoseCustomerPiutangQueryShape2610041()
```

Tambahkan file ini secara terpisah ke proyek GAS yang sama, lalu jalankan dari editor. Probe menguji secara berurutan: pencarian kode pelanggan dengan satu kolom, filter piutang outstanding, kolom lengkap produksi dengan LIMIT 1, lalu kolom lengkap dengan LIMIT 25 dan LIMIT 100. Probe berikutnya dilewati jika sebuah query error atau selesai dalam 15 detik atau lebih. Batas 15 detik hanya menghentikan probe berikutnya setelah request aktif selesai; ia tidak membatalkan request yang sedang berjalan.

Interpretasi awal: bila query key-only cepat tetapi filter outstanding lambat, masalah terkait kondisi/filter pada tabel transaksi; bila LIMIT 1 cepat dan limit lebih besar melambat, waktu bertambah bersama volume data/response. Hasil ini memberi arah, bukan bukti langsung tentang indeks atau struktur internal server.

## Probe isolasi kolom dan filter

Log query-shape V1 menunjukkan `SELECT kode ... LIMIT 1` berhasil dalam 4.109 ms. Probe berikutnya yang memilih `kode,piutang` sekaligus menambahkan kondisi `piutang > 0` gagal dengan UrlFetch timeout dalam 8.266 ms. Karena dua unsur berubah sekaligus, hasil V1 belum membuktikan unsur mana yang menyebabkan timeout.

Untuk memisahkannya, tambahkan file `code/CustomerPiutangPredicate_Diagnostic_2610041_V2.gs` ke proyek GAS yang sama dan jalankan fungsi:

```js
diagnoseCustomerPiutangPredicate2610041V2()
```

Fungsi ini menjalankan empat query `LIMIT 1`: kolom `piutang` tanpa filter, filter `piutang > 0` dengan kolom `kode` saja, seluruh kolom detail tanpa filter, dan bentuk kolom + filter yang sama dengan produksi. Setiap probe dicatat terpisah dan probe berikutnya tetap berjalan walau satu gagal, supaya pembanding tetap tersedia. Fungsi hanya membaca data, tanpa retry, dan tidak mencatat isi baris. Total maksimal empat request.

Interpretasi: jika pemilihan kolom `piutang` tanpa filter gagal, proyeksi kolom perlu diperiksa; jika filter gagal meskipun hanya memilih `kode`, kondisi/filter menjadi tersangka utama; jika dua query terpisah berhasil tetapi bentuk gabungannya gagal, interaksi kondisi + proyeksi perlu ditelusuri lebih lanjut. Hasil menunjukkan arah investigasi, bukan detail indeks internal SID Retail.

## Probe jumlah baris bertahap

Hasil pengguna untuk isolasi V2: keempat query `LIMIT 1` berhasil dalam 2.017–3.059 ms, termasuk bentuk query produksi dengan filter `piutang > 0`. Ini menunjukkan kolom dan kondisi filter tidak menyebabkan timeout pada satu baris. Perbedaan yang tersisa adalah ukuran hasil yang diminta; tes ini belum membuktikan bahwa ukuran saja penyebabnya.

Source menyediakan fungsi ketiga di `code/CustomerPiutangLimit_Diagnostic_2610041_V3.gs`:

```js
diagnoseCustomerPiutangLimit2610041V3()
```

Fungsi memakai SELECT dan WHERE produksi yang sama, dengan LIMIT bertahap 10, 25, 50, dan 100. Tidak mencoba ulang dan berhenti memulai probe berikutnya setelah error atau durasi 15 detik. Nilai baris dan ukuran respons yang dicatat hanya berupa jumlah dan panjang karakter, bukan isi data.

Jalankan dari editor GAS, lalu kirim baris `LIMIT PROBE SUCCESS/FAILED`. Batas 100 dipilih agar pengukuran bertahap tidak langsung mengulangi query LIMIT 500 yang sebelumnya menerima HTTP 504.

## Hasil probe V3 — 11 Desember 2026

Pengguna menjalankan query bertahap dan memperoleh:

- `LIMIT 10`: sukses, 10 baris, 1.436 ms, response 1.694 karakter.
- `LIMIT 25`: HTTP 504 setelah 60.970 ms.
- `LIMIT 50` dan `LIMIT 100`: tidak dijalankan karena probe berhenti setelah error.

Dengan bukti ini, batas 10 baris menjadi titik awal yang terukur untuk desain paging. Ini belum membuktikan bahwa ukuran payload karakter adalah penyebab; API gagal saat limit dinaikkan, sehingga kemungkinan terkait pemrosesan query/hasil di SID Retail masih perlu dibedakan. Jangan menurunkan `DETAIL_LIMIT` produksi menjadi 10 karena itu akan memotong riwayat pelanggan. Perbaikan yang aman perlu mengambil halaman kecil berurutan dan menggabungkan hasilnya di UI sebelum menampilkan daftar lengkap.

## Pengulangan setelah penyimpanan ulang — 11 Desember 2026

Pengguna menyimpan ulang satu produk pada transaksi terakhir lalu menjalankan probe yang sama:

- `LIMIT 10`: sukses, 10 baris, 1.963 ms, response 1.694 karakter.
- `LIMIT 25`: HTTP 504 setelah 60.990 ms.
- `LIMIT 50` dan `LIMIT 100`: dilewati setelah error.

Hasil ini mengulangi pola run sebelumnya (LIMIT 10 sukses, LIMIT 25 504). Penyimpanan ulang satu produk tidak mengubah pola query. Query detail produksi hanya mengambil header nota, bukan rincian produk, sehingga perubahan produk tersebut bukan jalur yang relevan untuk timeout ini.

## Temuan tambahan — dua nota terakhir di-pending

Pengguna melaporkan bahwa tanpa perubahan kode GAS, detail berhasil dimuat setelah dua nota terakhir pelanggan ini diubah ke status pending. Ini menguatkan bahwa query dipengaruhi himpunan nota outstanding setelah transaksi diposting. Masih ada dua kemungkinan yang perlu dipisahkan: jumlah hasil turun di bawah ambang yang lambat, atau salah satu dari dua nota tersebut memiliki karakteristik data yang membuat query melambat.

Gunakan `diagnoseCustomerPiutangKeysetPages2610041V4()` saat status server yang memang menampilkan detail berhasil. Catat jumlah baris pada tiap halaman dan apakah halaman terakhir berisi kurang dari 10. Jangan mengubah status nota hanya untuk pengujian. Jika hasil aktual pending sudah terdokumentasi, bandingkan dengan log saat nota diposting yang sudah tersedia; tidak perlu membuat transaksi baru.

## Pengamatan transaksi ditahan vs dikirim/dicetak dan probe keyset

Pada 11 Desember, pengguna melaporkan popup detail dapat dimuat saat transaksi pelanggan ditahan sementara, tetapi gagal setelah transaksi dikirim atau dicetak. Ini mengarahkan pemeriksaan ke data yang muncul pada jalur nota outstanding setelah transaksi diposting, tetapi belum membuktikan apakah penyebabnya jumlah hasil atau transaksi tertentu.

Untuk membedakannya, source menyediakan `code/CustomerPiutangKeyset_Diagnostic_2610041_V4.gs` dengan fungsi:

```js
diagnoseCustomerPiutangKeysetPages2610041V4()
```

Probe mengambil paling banyak tiga halaman berurutan, masing-masing 10 nota, menggunakan `ORDER BY kode` dan cursor `kode > cursor`. Jika semua halaman kecil berhasil, itu mendukung desain paging. Jika halaman tertentu gagal, cursor halaman sebelumnya membantu mengisolasi rentang transaksi. Probe tidak mengubah endpoint produksi dan mencatat jumlah baris/durasi, bukan isi baris.

## Hasil keyset V4 — keadaan dua nota pending

Pada run pengguna tanggal 11 Desember:

- Halaman 1, `LIMIT 10`, tanpa cursor: berhasil, 10 baris dalam 1.369 ms; kode terakhir yang dicatat log adalah `R43-311026016`.
- Halaman 2, `kode > 'R43-311026016'`, `LIMIT 10`: berhasil, 0 baris dalam 2.043 ms.

Dalam keadaan server tersebut, query berurutan menemukan tepat 10 nota outstanding. Ini konsisten dengan laporan bahwa detail dapat dimuat saat dua nota terakhir pending. Untuk membedakan jumlah hasil dari data dua nota itu sendiri, perbandingan terkuat adalah menjalankan fungsi yang sama saat nota kembali berada pada status posted dalam proses operasional yang memang normal. Jika itu tidak dapat dilakukan tanpa mengubah status bisnis, jangan ubah status hanya untuk diagnosis; kita dapat memakai kode nota spesifik dari log operasional dan mengujinya dengan SELECT read-only terarah.

## Hasil keyset V4 — semua 12 nota posted (11 Desember 2026)

Pengguna menjalankan `diagnoseCustomerPiutangKeysetPages2610041V4()` ketika seluruh 12 nota berstatus posted:

- Halaman 1, `ORDER BY kode LIMIT 10`: 10 baris dalam 1.546 ms; cursor terakhir `R43-281026070`.
- Halaman 2, `kode > 'R43-281026070' ORDER BY kode LIMIT 10`: 2 baris dalam 2.041 ms.
- Total dua query: 3.594 ms.

Dua belas nota dapat dibaca dengan sukses melalui keyset. Ini tidak menunjukkan adanya satu baris nota yang selalu gagal dibaca. Dibanding query produksi lama `LIMIT 500` yang menerima HTTP 504, hasil ini mendukung bahwa bentuk/ukuran query sekaligus menjadi pemicu. Hasilnya tidak membuktikan detail internal indeks atau query planner SID Retail.

## Perbaikan produksi di branch — keyset paging

Pada 11 Desember 2026, hanya cara pengambilan data di `getDetailPiutangPelanggan(kodePelanggan)` yang diubah:

- Mengambil data dengan `ORDER BY kode LIMIT 10`, lalu melanjutkan memakai `kode > cursor`.
- Menggabungkan halaman secara berurutan hingga halaman terakhir atau batas lama `SID_CONFIG.DETAIL_LIMIT` (500 baris).
- Transformasi umur/jatuh tempo, pengurutan akhir, lookup kontak, dispatcher `customerPiutangDetail`, dan bentuk respons `{status, kode_pelanggan, nama_pelanggan, telp, alamat, count, data}` tetap dipertahankan.
- Tidak ada perubahan pada UI, handler `doGet`/`doPost`, query tulis, atau tabel SID Retail.

Source ada di `code/Code.gs`, commit `cc535f3be6a49156c0394f603f247c8f942c84ca`. Ini baru ada di branch dan **belum diterapkan ke GAS atau di-deploy**. Untuk kasus 12 nota, pola dua halaman sesuai dengan probe V4. Pelanggan dengan lebih banyak dari 10 nota akan memerlukan lebih banyak request serial; waktu total untuk pelanggan besar belum diverifikasi dan tetap tunduk pada batas request frontend.

## Cara validasi setelah source disalin

1. Bandingkan fungsi `getDetailPiutangPelanggan` di GAS dengan versi pada commit `cc535f3`; jangan menimpa file aktif lain.
2. Deploy versi GAS baru sesuai prosedur deployment yang digunakan situs.
3. Buka detail pelanggan 2610041 dan pastikan 12 nota tampil, urutannya tetap berdasarkan umur/tanggal seperti sebelumnya, serta ringkasan dan PDF yang menggunakan detail tersebut tetap berfungsi.
4. Periksa Execution log. Untuk 12 nota diharapkan ada dua baris `CUSTOMER PIUTANG DETAIL PAGE SUCCESS` dengan jumlah 10 lalu 2, kemudian `CUSTOMER PIUTANG DETAIL PAGES COMPLETE`.
5. Periksa satu pelanggan normal dan satu pelanggan dengan lebih dari 10 nota sebelum menyatakan perubahan stabil. (Validasi pengguna pada 11 Desember mencakup pelanggan 2610041 dengan 12 nota dan pelanggan lain dengan 57 nota.)

## Hasil validasi pengguna — 11 Desember 2026

Pengguna telah menyalin perubahan Code.gs ke GAS dan men-deploy versi baru. Hasil review:

- Detail Piutang pelanggan 2610041 (12 nota) berhasil dimuat normal.
- Detail pelanggan dengan 57 nota juga berhasil dimuat normal.
- Pengguna belum menyelesaikan review fungsi PDF; hasil PDF belum dicatat sebagai tervalidasi.

Dengan hasil ini, keyset paging dinyatakan berhasil untuk daftar detail setidaknya sampai 57 nota. Review PDF tetap menjadi langkah terpisah.

## Membaca hasil

- **Halaman pertama sukses, halaman berikutnya sukses:** seluruh halaman dibaca dan digabung; untuk kasus 2610041 hasilnya 10 + 2 nota.
- **Satu halaman gagal atau timeout:** catat nomor halaman, cursor, dan waktu dari Execution log; detail tidak dikembalikan sebagai sukses parsial.
- **Semua halaman sukses tetapi lookup kontak lambat/gagal:** pemeriksaan berikutnya ada pada lookup master pelanggan. Lookup kontak tetap non-fatal sesuai perilaku sebelumnya.
- **Jumlah data mencapai DETAIL_LIMIT=500:** perilaku batas data lama tetap berlaku; hasil tidak melebihi 500 nota.
- **Banyak halaman:** total waktu tetap meningkat karena request serial. Ukur pelanggan ber-volume lebih besar sebelum menyatakan batas waktu aman.

Diagnosis menggunakan SELECT read-only. Fungsi produksi kini memakai paging internal; endpoint dan timeout UI tetap sama. Belum ada deployment atau verifikasi pengguna atas perubahan tersebut.

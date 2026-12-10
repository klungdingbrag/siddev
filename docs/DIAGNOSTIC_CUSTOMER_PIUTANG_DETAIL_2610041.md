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

## Membaca hasil

- **DETAIL QUERY lama/gagal:** waktu ada pada request daftar nota di SID Retail.
- **DETAIL QUERY cepat, CONTACT QUERY lama/gagal:** perlambatan ada pada lookup master pelanggan.
- **Kedua query cepat, transform + sort lama:** beban berada di pemrosesan Apps Script; ini tidak diharapkan untuk batas 500 baris dan perlu dibandingkan dengan `ROWS`.
- **LIMIT_REACHED=true:** query mencapai batas 500; berarti data mungkin terpotong oleh kontrak detail saat ini. Ini bukan bukti timeout dengan sendirinya.
- **Kedua query sukses dan total jauh di bawah 30 detik:** timeout bisa bersifat intermittent atau berasal dari lapisan lain; ulangi satu kali pada waktu berbeda sebelum mengubah kode produksi.

Diagnosa tidak menjalankan ulang seluruh handler setelah pengukuran agar tidak menggandakan query. Tidak ada perubahan pada endpoint, timeout UI, maupun fungsi produksi sampai hasil log dianalisis.

# D1 — Audit struktur frontend v1.2.1

**Audit selesai, menunggu tinjauan pemilik.** Acuan [c23377f](https://github.com/klungdingbrag/siddev/commit/c23377f03443ca3f72810b845f184f29b9176f12) di `ui/ux-polish-v3`. Perubahan D1 hanya dokumentasi. Tidak ada permintaan ke GAS atau perubahan data toko.

## Peta tanggung jawab

`index.html` memuat delapan stylesheet, `app.js` dan `ui-polish.js`. [app.js](../assets/js/app.js) mengimpor modul halaman secara statis dan memilih tampilan berdasarkan hash. Sepuluh halaman aktif dan satu penanda Data Barang. Kegagalan impor dapat memengaruhi seluruh aplikasi. Pertahankan uji pembukaan semua rute pada setiap ekstraksi.

| Modul di assets/js | Baris | Tanggung jawab dan batas yang disarankan |
|---|---:|---|
| [pages/payroll.js](../assets/js/pages/payroll.js) | 1.199 | Sesi, penulisan, cache mingguan, formulir, absensi, penyesuaian dan slip. Pertahankan pengunci dan sinkronisasi di modul utama. Jika slip perlu diubah, uji pembentuk teks mulai baris 1037 secara terpisah dahulu. |
| [pages/pelanggan.js](../assets/js/pages/pelanggan.js) | 1.012 | Daftar dan cache, detail mulai 497, PDF 689–960, WhatsApp 961. Kandidat pertama untuk pemisahan fungsi validasi PDF murni. |
| [pages/piutang.js](../assets/js/pages/piutang.js) | 948 | Pengambilan halaman, penggabungan saldo, prioritas, detail dan WhatsApp. Renderer daftar dan aksi PDF sudah terpisah. Pertahankan kontrol request dan pembatalan detail di sini. |
| [pages/dashboard.js](../assets/js/pages/dashboard.js) | 679 | Periode, cache, normalisasi seri, status panel dan pemuatan. Kalender dan grafik sudah terpisah. Jangan samakan data kosong dengan nilai nol. |
| [pages/bonus-tukang.js](../assets/js/pages/bonus-tukang.js) | 589 | Periode, pekerja, nota dan pembayaran. Pertahankan pemeriksaan periode dan perlindungan pembayaran ulang di 476–589. |
| [pages/invoice.js](../assets/js/pages/invoice.js) | 250 | Formulir, pratinjau, simpan, draf dan cetak. Template panjang dalam satu baris membuat jumlah baris kurang mewakili kompleksitas. Surat jalan dan transport sudah terpisah. |

Jalur data terpisah untuk SID Retail (api/client.js dan endpoints.js), Invoice/Nippon/Bonus (pages/invoice-transport.js), dan Payroll (api/payroll-client.js). Hindari satu mekanisme pengulangan permintaan untuk semua jalur. Operasi tulis yang belum terkonfirmasi perlu diperiksa sebelum dicoba lagi.

## Temuan dan urutan usulan untuk D4

Risiko berikut adalah risiko jika kode diubah. Belum ada bukti kesalahan transaksi dari temuan ini.

| Prioritas | Bukti | Manfaat, risiko dan uji penerimaan |
|---|---|---|
| 1 | [payroll.css L55](../assets/css/payroll.css#L55) dan L112 mengulang outline dan offset yang sama untuk fokus checkbox. [ui-polish.css L2508](../assets/css/ui-polish.css#L2508) masih memuat spinner Dashboard lama tanpa pemanggil di JS yang diperiksa. | Risiko rendah. Bandingkan computed style fokus sebelum menghapus deklarasi awal. Verifikasi pemanggil dinamis sebelum menghapus spinner. Pertahankan aturan disabled, tiga titik dan reduced motion. |
| 2 | [Bonus L17](../assets/js/pages/bonus-tukang.js#L17), [Nippon L14](../assets/js/pages/nippon-price-list.js#L14) dan [Invoice L41](../assets/js/pages/invoice.js#L41) menormalisasi nominal secara terpisah. | Risiko sedang. Tambah tes sebelum menyatukan parser. Pertahankan validasi masing-masing formulir dan jangan gunakan helper ini untuk durasi Payroll. |
| 3 | [Pelanggan L798](../assets/js/pages/pelanggan.js#L798) dan [Piutang L251](../assets/js/pages/piutang/pdf-actions.js#L251) mengulang dekode Base64 dan pemeriksaan PDF. Supplier L337 dan Tabungan L354 punya jalur berbeda. | Risiko sedang hingga tinggi. Uji data kosong, Base64 rusak, awalan data URI, header, startxref dan EOF. Pisahkan hanya fungsi murni yang setara. Pertahankan unduhan, tautan Drive dan alur progres per halaman. |
| 4 | Pelanggan L249, Tabungan L132, Nippon L129 dan Bonus L101 memasang listener Escape di document dan menggantinya saat modul dibuka ulang. Fungsi penutup memeriksa keberadaan modal. | Risiko sedang. Belum terbukti ada kebocoran. Uji perpindahan berulang, Escape, posisi fokus dan penguncian scroll sebelum mengubah siklus listener. Pertahankan perilaku dialog native Invoice C6A. |
| 5 | [bonus-tukang.css](../assets/css/bonus-tukang.css) L7, 154, 202, 222 memberi min-width tabel berbeda. Payroll L862 dan L932 mengulang status sibuk tetapi menyimpan jenis data berbeda. | Risiko tinggi jika digabung otomatis. Pertahankan dahulu. Uji tombol aksi Bonus pada batas kartu/tabel dan pemulihan tombol Payroll setelah gagal sebelum perapihan. |

## Cara pemeriksaan dan batas

- Cocokkan 25 berkas JS (8.059 baris), 8 CSS (6.157 baris) dan index.html dengan sumber GitHub. Hitungan baris termasuk komentar dan baris kosong. Tidak mencakup Android, GAS atau berkas tes.
- Bandingkan potongan enam baris JS sesudah memangkas spasi di kedua ujung, minimal 120 karakter. Periksa manual konteks dan implementasi yang mirip. Metode ini tidak mendeteksi semua duplikasi semantik.
- Baca CSSOM Chrome per stylesheet. Dari 1.825 aturan dengan selektor, 204 kelompok mengulang selector dalam konteks at-rule yang sama. Hanya satu kelompok memiliki deklarasi identik menurut serialisasi Chrome. Urutan cascade, specificity dan media tetap perlu diuji. Tidak ada dasar menghapus seluruh pengulangan.
- Jalankan tiga parser nominal secara lokal. Hasil ketiganya sama untuk sembilan input. Kosong dan `1,2,3` menghasilkan 0, `1234` dan `1.234` menghasilkan 1234, `1.234,50` menghasilkan 1234,5, `0.75` menghasilkan 0,75, `Rp 2.500` menghasilkan 2500, `-2.000` menghasilkan -2000, `1234.56` menghasilkan 1234,56. Kesamaan sampel belum membuktikan semua kasus setara.
- D1 tidak mengulang regresi C6A. Setelah tinjauan pemilik, lanjut D2 untuk memeriksa versi aplikasi, rantai impor, kunci aset dan cache data. D3 mencakup GAS dan akses data. Perubahan kode menunggu persetujuan tersendiri.

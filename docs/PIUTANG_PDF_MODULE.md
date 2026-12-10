# Modul PDF Piutang

**Branch:** `ui/ux-polish-v3`  
**Status:** Source dipisahkan dan pengguna telah memeriksa ketiga jenis PDF; seluruhnya berhasil pada 10 Desember 2026.

## Batas modul

`assets/js/pages/piutang/pdf-actions.js` menangani tiga action yang dipicu oleh tombol pada halaman Piutang:

- `invoice`: meminta PDF invoice lewat `api.pdfInvoice`.
- `summary`: meminta ringkasan PDF lewat `api.pdfRingkasanPiutang`.
- `detail`: memulai atau melanjutkan job laporan detail, mengambil batch secara bertahap, memantau status job, dan menampilkan tautan file Drive privat.

Modul juga memuat helper yang hanya dipakai oleh alur PDF: validasi payload dan byte PDF, konversi Base64 ke Blob, unduhan fallback jika popup diblokir, overlay progres/hasil, dialog hasil Drive, serta pembuatan request ID job.

## Kontrak dengan halaman Piutang

Halaman membuat handler melalui:

```js
createPiutangPdfActions({ api, escapeHtml, showToast })
```

- `api`: endpoint yang sudah ada pada `assets/js/api/endpoints.js`.
- `escapeHtml`: helper escaping halaman untuk nama file dan URL pada dialog Drive.
- `showToast`: notifikasi halaman yang sudah ada.
- Modul mengembalikan `handlePdfAction(type, code)`; event delegation dan tombol tetap dimiliki halaman Piutang.
- Modul tidak menerima atau mengubah state daftar, saldo, filter, detail pelanggan, atau transaksi.

Detail job sementara disimpan pada key `sidretail:piutang:detail-pdf-job:<kode-pelanggan>` di `sessionStorage`, sama seperti sebelum ekstraksi. Nama endpoint, parameter, polling, jumlah retry, jeda, validasi berkas, dan perilaku pembukaan hasil tetap dipertahankan.

## Batas perubahan

Perubahan ini hanya memindahkan fungsi dari `piutang.js` ke modul tersendiri dan menyuntikkan dependency halaman yang sebelumnya diakses dari scope modul. Tidak ada perubahan pada API/GAS, struktur data, urutan request, rumus piutang, isi laporan, atau penanganan retry.

## Checklist review pengguna

Setelah build branch terbaru tersedia, tinjau satu per satu:

1. PDF invoice: terbuka di tab baru atau fallback unduh jika popup diblokir.
2. PDF ringkasan: hasil tetap sesuai dan indikator selesai/gagal tampil benar.
3. PDF laporan detail: progres batch, pemulihan/resume job, dialog Drive privat, dan tautan buka PDF.
4. Tutup dialog hasil dan kembali ke Piutang tanpa halaman terganti atau data hilang.

Review pengguna pada 10 Desember 2026 menyatakan ketiga alur PDF berhasil.

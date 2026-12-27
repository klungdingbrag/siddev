# Payroll GAS Backend

Source untuk proyek Google Apps Script penggajian yang terpisah dari GAS Invoice. Backend GAS tidak menyimpan password atau Spreadsheet ID di Git. URL Web App yang bersifat publik dipakai oleh `assets/js/api/payroll-client.js`; URL saja tidak memberi akses karena semua action data memerlukan sesi admin.

## Berkas

- Code.gs: API health, login/sesi, data karyawan, absensi, ringkasan/finalisasi payroll, dan pencatatan pembayaran.
- Setup.gs: pembuatan tab payroll yang aman dan bootstrap/reset kredensial admin.
- README.md: petunjuk konfigurasi, kontrak API, dan batasan deployment.

## Persyaratan konfigurasi sebelum menjalankan

Buat proyek Apps Script standalone dan tambahkan source Code.gs serta Setup.gs. Atur Script Properties pada proyek GAS:

- PAYROLL_SPREADSHEET_ID: ID Spreadsheet yang dipakai payroll. Spreadsheet Invoice boleh digunakan hanya bila akses seluruh workbook memang terbatas ke owner/admin.
- PAYROLL_ADMIN_USERNAME: opsional; nilai bawaan adalah admin.
- PAYROLL_INITIAL_PASSWORD: kata sandi kuat dan unik minimal 16 karakter, hanya untuk bootstrap/reset. Nilai ini dihapus oleh fungsi setup setelah verifier disimpan.
- PAYROLL_MAX_DEDUCTION_PERCENT: wajib diisi sebelum finalisasi periode, angka 0 sampai 1. Contoh format 0.5 berarti 50%; tentukan nilainya setelah kebijakan potongan diverifikasi. Tidak ada nilai bawaan dan finalisasi akan ditolak selama properti ini belum disiapkan.

Jangan menyimpan nilai Script Properties dalam source Git, README publik, atau JavaScript browser.

## Layanan wajib

Di editor GAS, buka Services → + → Google Sheets API v4 dengan identifier `Sheets`. Kode menggunakan `Sheets.Spreadsheets.batchUpdate` untuk penulisan berkelompok. Health check tidak menguji izin ini.

## Setup awal

1. Pastikan source Code.gs dan Setup.gs sudah ada di proyek GAS baru.
2. Isi PAYROLL_SPREADSHEET_ID.
3. Isi PAYROLL_INITIAL_PASSWORD dengan passphrase kuat; jangan gunakan admin sebagai password.
4. Jalankan setupPayrollSheets() dari editor GAS. Fungsi hanya membuat tujuh tab Payroll yang hilang. Header tab yang ada diperiksa; jika tidak cocok, setup berhenti tanpa mengosongkan atau menimpa data.
5. Jalankan setupPayrollAuth() dari editor GAS. Fungsi menyimpan salted verifier, menghapus PAYROLL_INITIAL_PASSWORD, dan memulai generasi sesi baru. Password tidak dicetak ke log.
6. Isi PAYROLL_MAX_DEDUCTION_PERCENT setelah batas kebijakan potongan sudah ditentukan.
7. Deploy sebagai Web App Payroll tersendiri. Cocokkan URL /exec dengan PAYROLL_GAS_URL di assets/js/api/payroll-client.js. Batasi akses Spreadsheet dan proyek ke pengelola yang berwenang.

## Pembaruan deployment yang sudah berjalan

Untuk perubahan GAS, perbarui deployment yang sama dengan versi baru agar URL tetap. Jangan ulangi setup atau reset sandi. Muat ulang semua tab setelah perubahan klien. Untuk dokumentasi 9B tidak diperlukan deployment.

Acuan 9A yang dikonfirmasi pengguna melalui GET /exec adalah service `payroll-api`, build `payroll-finalize-v9a`, status `ok`. Periksa login, listEmployees dan rekap untuk memastikan data terbaca. Tinjau dialog finalisasi lalu batalkan tanpa membuat transaksi uji produksi.

Reset password dilakukan oleh owner: isi ulang PAYROLL_INITIAL_PASSWORD di Script Properties, lalu jalankan resetPayrollAdminPassword(). Semua sesi lama menjadi tidak berlaku. Source project harus dibatasi kepada editor yang dipercaya.

## Login dan keamanan sesi

Login username/password hanya diterima oleh action POST login. Setelah berhasil, server mengembalikan token sesi acak yang berlaku maksimal 10 menit sejak login; aktivitas tidak memperpanjang masa berlaku. Frontend harus menyimpan token hanya di sessionStorage dan mengirimkannya dalam body setiap action Payroll. Action logout mencabut sesi.

CacheService menyimpan status sesi di server. Cache dapat terhapus sebelum masa kedaluwarsa; jika itu terjadi, server menolak token dan meminta login ulang. Cache tidak menjadi sumber izin permanen.

Setelah lima percobaan gagal dalam jendela 15 menit, login ditahan sementara selama 15 menit. Semua kegagalan menggunakan pesan umum agar tidak mengungkap apakah username atau password yang salah. Password dan token tidak pernah ditulis ke AuditLog.

Endpoint login harus dapat dipanggil browser, tetapi semua action data Payroll menolak request tanpa token sesi yang valid. GET hanya mengembalikan health check umum. CORS bukan autentikasi, URL deployment bukan rahasia, dan login form pada frontend saja tidak melindungi data. GAS sebagai custom username/password adalah kontrol aplikasi sederhana untuk owner/admin; batasi editor proyek, gunakan password kuat, dan tinjau deployment sebelum menyimpan data gaji nyata.

## Kontrak API

Semua request selain GET health menggunakan POST JSON dengan Content-Type text/plain;charset=utf-8, mengikuti pola fetch Invoice. Payload POST menyertakan action. Setelah login, setiap action selain login/logout wajib menyertakan sessionToken pada body. Jangan letakkan token di query URL.

Sukses: object JSON dengan success true dan data. Gagal: success false, code, dan message. Health GET tidak memerlukan sesi dan tidak membaca isi sheet.

### Action POST

- login: username dan password; menghasilkan sessionToken dan expiresAt.
- logout: sessionToken; mencabut sesi jika masih tersedia.
- listEmployees: opsional includeInactive true.
- saveEmployee: employeeId opsional, name, address, phone, startDate YYYY-MM-DD, endDate opsional, dailyWage rupiah bulat, status opsional.
- deactivateEmployee: employeeId dan endDate opsional. Ini menonaktifkan profil, bukan menghapus histori.
- getAttendance: date YYYY-MM-DD.
- getAttendanceWeek menerima weekStart (Minggu, YYYY-MM-DD) dan menghasilkan days serta attendanceVersion. Gunakan periode Minggu–Sabtu WIB.
- saveAttendanceChecked menerima date dan entries (1–200). Setiap baris membawa employeeId, status FULL_DAY/HALF_DAY/ABSENT, lateHours, overtimeHours dan original berisi status, lateHours, overtimeHours, savedAt dari pembacaan awal. UNRECORDED menandakan status awal yang belum dicatat. Konfirmasi baris baru tanpa centang sebelum mencatat ABSENT.
- getPayrollSummary menerima weekStart. Gunakan attendanceVersion untuk mencocokkan absensi dan reviewVersion dari draf yang ditinjau untuk finalisasi.
- getPayrollDetail menerima weekStart dan employeeId opsional.
- savePayrollAdjustments menerima weekStart dan entries yang berubah. Setiap baris memuat employeeId, bonusAmount, advanceAmount, note serta original berisi bonusAmount, advanceAmount, note sebelum diedit. Angka 0 menghapus nominal dan string kosong mengosongkan catatan.
- finalizePayrollChecked menerima weekStart dan reviewVersion. GAS menghitung kembali rekap di dalam kunci sebelum menulis. Versi kosong (PAYROLL_REVIEW_MISSING) atau berbeda (PAYROLL_REVIEW_CONFLICT) membatalkan penulisan. Refresh dan tinjau ulang tiap karyawan meskipun total sama. Absensi harus lengkap dan kebijakan potongan harus siap.
- Jalur kompatibilitas saveAttendance dan finalizePayroll juga memerlukan original dan reviewVersion masing-masing. savePayrollAdjustment untuk satu karyawan menerima weekStart, employeeId, bonusAmount, advanceAmount, note dan clearNote untuk menghapus catatan.
- recordPayrollPayment: weekStart, employeeId, amount yang sama dengan gaji final, method CASH/BANK_TRANSFER, paidAt opsional, reference opsional. Pembayaran sebagian belum didukung.

Semua data yang dibaca atau ditulis tetap memerlukan sessionToken sah, termasuk GET-like actions yang dikirim sebagai POST.

## Tab Spreadsheet

Setup membuat tab PayrollEmployees, PayrollAttendance, PayrollAdjustments, PayrollPeriods, PayrollDetails, PayrollPayments, dan PayrollAuditLog. Nama dan urutan header didefinisikan di Setup.gs. Jika tab bernama sama sudah ada dengan header berbeda, setup berhenti; jangan mengedit header manual tanpa memperbarui skema dan migrasi yang ditinjau.

Employee dinonaktifkan secara soft-delete agar histori tetap tersedia. Finalisasi menyimpan snapshot PayrollDetails yang tidak dapat ditimpa lewat action normal. Pembayaran direkam terpisah dan penuh; status periode berubah PAID setelah semua detail karyawan memiliki pembayaran tercatat.

## Aturan perhitungan yang diterapkan

- Periode dimulai Minggu dan berakhir Sabtu. weekStart harus tanggal Minggu.
- Upah pokok: upah harian dikali hari hadir penuh ditambah setengah upah untuk setiap hari hadir 1/2.
- Jam input harus kelipatan 0,25. Keterlambatan bernilai Rp10.000/jam dan lembur Rp20.000/jam.
- Bonus mingguan dan kasbon baru dimasukkan manual per karyawan.
- Saldo kasbon dari snapshot periode final sebelumnya ditambah kasbon baru. Pembayaran kasbon dipotong dari sisa yang tersedia sesuai PAYROLL_MAX_DEDUCTION_PERCENT; saldo yang belum tertutup dibawa ke periode berikutnya.
- Jika absensi belum lengkap, potongan keterlambatan melebihi pendapatan, atau melampaui batas potongan terkonfigurasi, finalisasi ditolak untuk ditinjau. Net pay tidak pernah negatif.
- Batas potongan ditentukan owner setelah kebijakan yang berlaku ditinjau; source tidak menetapkan angka hukum otomatis.

## Status implementasi

URL publik tercantum di klien. Perubahan GitHub tidak otomatis memperbarui GAS. Jika respons tulis terputus, periksa ulang data sebelum mencoba lagi. recordPayrollPayment mencatat pembayaran yang sudah dilakukan dan tidak mengirim uang. Untuk pemeriksaan tanpa perubahan data, jalankan auditPayrollPayments6A() dan auditPayrollAdvances7A() dari editor GAS.

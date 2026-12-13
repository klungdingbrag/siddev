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

## Setup awal

1. Pastikan source Code.gs dan Setup.gs sudah ada di proyek GAS baru.
2. Isi PAYROLL_SPREADSHEET_ID.
3. Isi PAYROLL_INITIAL_PASSWORD dengan passphrase kuat; jangan gunakan admin sebagai password.
4. Jalankan setupPayrollSheets() dari editor GAS. Fungsi hanya membuat tujuh tab Payroll yang hilang. Header tab yang ada diperiksa; jika tidak cocok, setup berhenti tanpa mengosongkan atau menimpa data.
5. Jalankan setupPayrollAuth() dari editor GAS. Fungsi menyimpan salted verifier, menghapus PAYROLL_INITIAL_PASSWORD, dan memulai generasi sesi baru. Password tidak dicetak ke log.
6. Isi PAYROLL_MAX_DEDUCTION_PERCENT setelah batas kebijakan potongan sudah ditentukan.
7. Deployment Web App terpisah sudah dibuat oleh pengguna. Health check, login admin, dan `listEmployees` berhasil diuji; daftar karyawan saat pengujian masih kosong. Untuk perubahan source berikutnya, salin versi branch yang ditinjau ke proyek GAS lalu buat deployment version baru.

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
- getAttendanceWeek: weekStart tanggal hari Minggu; mengembalikan absensi tujuh tanggal dengan satu request read-only.
- saveAttendance: date dan entries array berisi employeeId, status FULL_DAY/HALF_DAY/ABSENT, lateHours, overtimeHours, note. Status tidak hadir harus dicatat eksplisit; baris yang belum ada tetap UNRECORDED.
- getPayrollSummary: weekStart tanggal hari Minggu.
- getPayrollDetail: weekStart, employeeId opsional.
- savePayrollAdjustment: weekStart, employeeId, bonusAmount, advanceAmount, note.
- finalizePayroll: weekStart. Menolak periode dengan absensi belum lengkap, kebijakan batas potongan yang belum diatur, atau kondisi potongan yang perlu ditinjau.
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

Source GAS ada di repository; kredensial, Spreadsheet ID, dan URL deployment tetap berada di Script Properties/proyek GAS pengguna. Perubahan source di repo tidak otomatis memperbarui deployment Web App.

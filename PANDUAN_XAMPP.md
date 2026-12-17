# Menjalankan Master Ban dengan XAMPP

## 1. Salin berkas aplikasi ke `htdocs`

Jangan salin seluruh folder proyek karena berisi dokumen penelitian. Salin hanya:

- `kode_program.html`
- `app.css`
- `app.js`
- `data.js`
- `index.php`
- folder `api`

Pada instalasi XAMPP yang terdeteksi di komputer ini, letakkan semuanya di `C:\xamp_backup\htdocs\master_ban_app\`. Jika lokasi XAMPP Anda berbeda, sesuaikan foldernya.
Salin isi folder `api` termasuk `.htaccess`. Jangan letakkan `database.sql` di dalam `htdocs`.

## 2. Buat database

Di phpMyAdmin (`http://localhost/phpmyadmin`), impor file `database.sql`. File ini membuat database `Masterban_metro`, tabel produk, akun, transaksi, dan mengisi katalog contoh. Impor hanya ditujukan untuk database baru tersebut.

Jika database `Masterban_metro` sudah digunakan, jangan impor ulang file utama. Jalankan `database_catalogs_migration.sql` satu kali melalui phpMyAdmin untuk menambahkan tabel katalog oli, aki, dan servis tanpa menghapus data lama. Ketiga katalog baru dimulai kosong, tanpa produk contoh.

Jika database tersebut dibuat dengan skema lama, ekspor/cadangkan database terlebih dahulu, lalu jalankan `database_primary_keys_migration.sql` satu kali melalui phpMyAdmin sebelum memperbarui berkas aplikasi. Migrasi ini mengganti nama PK/FK menjadi `id_<nama_tabel>` tanpa mengubah nilai data. Jangan jalankan migrasi ini pada database yang sudah memakai nama kolom baru atau jalankan lebih dari sekali.

## 3. Atur koneksi

Koneksi default pada `api/config.php` memakai host `127.0.0.1`, port `3306`, database `Masterban_metro`, user `root`, dan password kosong (sesuai XAMPP yang terdeteksi). Jika instalasi Anda memakai nilai lain, ubah environment variable `MASTER_BAN_DB_HOST`, `MASTER_BAN_DB_PORT`, `MASTER_BAN_DB_NAME`, `MASTER_BAN_DB_USER`, dan `MASTER_BAN_DB_PASS`, atau sesuaikan konfigurasi lokal. Jangan unggah kata sandi database ke repositori.

## 4. Buat admin pertama

Buka Command Prompt, lalu jalankan:

```bat
C:\xamp_backup\php\php.exe C:\xamp_backup\htdocs\master_ban_app\api\create_admin.php
```

Skrip meminta username, nama, dan password admin tanpa membuat kredensial bawaan. Jalankan hanya dari komputer lokal. Setelah admin tersedia, akun pengguna dapat dibuat melalui tombol **Buat akun** pada halaman masuk; pendaftaran publik selalu mendapat role pengguna, bukan admin.

## 5. Buka aplikasi

Pastikan Apache dan MySQL aktif di XAMPP, lalu buka `http://localhost/master_ban_app/`.

Produk dan stok, autentikasi, serta transaksi tersimpan di MariaDB. Rekomendasi SAW dihitung di browser memakai data produk dari database. Alamat outlet dan profil masih disimpan di berkas frontend. Pembayaran QRIS dan pengiriman bukti WhatsApp belum menjadi bagian dari API ini.

## 6. Kelola katalog oli, aki, dan servis

Dari menu **Layanan**, buka **Lihat oli**, **Lihat aki**, atau **Lihat servis**. Admin dapat menambah, mengubah, dan menonaktifkan data dari halaman katalog masing-masing. Pengunjung hanya melihat data aktif. Pastikan menjalankan migrasi katalog di atas sebelum membuka fitur ini pada database lama.

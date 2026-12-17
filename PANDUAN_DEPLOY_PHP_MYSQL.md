# Menyiapkan backend PHP/MySQL untuk Vercel

Vercel menayangkan frontend dan fungsi proxy Node.js; Vercel tidak menjalankan API PHP pada proyek ini. API PHP dan database harus dipasang pada hosting PHP/MySQL tersendiri. Sampai URL backend HTTPS valid dipasang, Vercel sengaja memakai mode pratinjau dan tidak menyimpan login atau transaksi.

## 1. Siapkan hosting PHP

Pilih hosting yang menyediakan:

- PHP 8.1 atau lebih baru dengan ekstensi `mysqli`;
- MySQL/MariaDB, HTTPS aktif, dan PHP sessions;
- akses environment variables untuk konfigurasi database (atau cara aman menyimpan konfigurasi rahasia di luar Git);
- akses CLI/SSH untuk menjalankan `api/create_admin.php` bila perlu membuat admin.

Gunakan subdomain atau URL HTTPS yang benar-benar aktif, misalnya `https://api.nama-domain-anda.com`. Jangan gunakan `masterban.com` (domain tersebut sedang dijual) atau alamat contoh.

## 2. Buat database hosting

Di panel hosting, buat database dan pengguna database, lalu berikan pengguna tersebut akses ke database. Buka phpMyAdmin hosting, pilih database yang baru dibuat, lalu impor `database.sql`.

Sebagian hosting tidak mengizinkan perintah `CREATE DATABASE` atau `USE` dari berkas SQL. Jika impor gagal pada perintah tersebut, hapus hanya dua perintah pembuka itu dari salinan lokal `database.sql`, pilih database hosting terlebih dahulu di phpMyAdmin, lalu impor salinannya. Jangan mengubah perintah pembuatan tabel atau data.

Jangan gunakan kredensial XAMPP (`root` tanpa kata sandi) pada server publik.

## 3. Unggah API PHP

Unggah isi folder `api/` ke folder `api/` pada hosting PHP. Pastikan endpoint akhirnya dapat diakses melalui HTTPS, misalnya:

`https://api.nama-domain-anda.com/api/index.php?route=me`

Jangan unggah dokumen penelitian atau seluruh folder proyek ke `public_html`. Atur variabel lingkungan PHP berikut pada panel hosting:

- `MASTER_BAN_DB_HOST`
- `MASTER_BAN_DB_PORT`
- `MASTER_BAN_DB_NAME`
- `MASTER_BAN_DB_USER`
- `MASTER_BAN_DB_PASS`

Nilainya harus sesuai informasi database dari hosting. Simpan kata sandi hanya di panel hosting, bukan di Git atau chat. Buat admin pertama melalui CLI hosting dengan `api/create_admin.php`; jangan membuka skrip tersebut melalui browser.

## 4. Sambungkan Vercel

Pastikan Root Directory proyek Vercel adalah root repositori. Di **Project Settings → Environment Variables**, tambahkan:

- Nama: `MASTER_BAN_PHP_API_URL`
- Nilai: URL endpoint API HTTPS lengkap, berakhir dengan `/api/index.php`
- Environment: Production dan Preview

Contoh format: `https://api.nama-domain-anda.com/api/index.php`. Tambahkan URL asli hanya setelah endpoint PHP benar-benar aktif. Fungsi `api/proxy.js` meneruskan permintaan dan cookie sesi secara same-origin, jadi frontend tetap memakai endpoint `/api/index.php`.

Setelah menyimpan variabel, lakukan redeploy. Jika variabel valid saat build, banner pratinjau tidak ditambahkan dan login, admin, serta transaksi menggunakan backend PHP. Jika belum ada, situs tetap masuk mode pratinjau.

## 5. Uji sebelum dipakai

1. Pastikan endpoint `?route=me` mengembalikan JSON melalui HTTPS.
2. Pastikan login, pembuatan sesi, dan token CSRF berfungsi dari domain Vercel.
3. Uji pembaruan stok dan penyimpanan transaksi dengan akun uji.
4. Periksa log PHP hosting dan Vercel Function bila ada respons 502/503.

Data lokal XAMPP tidak otomatis disalin ke hosting. Ekspor database lokal terlebih dahulu jika ingin memindahkan data yang sudah ada.

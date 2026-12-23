# Menyiapkan backend PHP/MySQL untuk Vercel

Vercel menayangkan frontend dan fungsi proxy Node.js; API PHP dan database harus dipasang pada hosting PHP/MySQL terpisah. Tanpa URL backend HTTPS, aplikasi menampilkan pemberitahuan bahwa backend belum dikonfigurasi dan tidak menyediakan akun atau transaksi lokal.

Arsitektur repo adalah frontend SPA yang berkomunikasi dengan PHP API di `api/`, bukan MVC PHP murni. File skema dan seed SQL berada di root repo dan diimpor terpisah.

## 1. Siapkan hosting PHP

Gunakan hosting yang menyediakan PHP 8.1+ dengan ekstensi `pdo_mysql`, MySQL/MariaDB, HTTPS, PHP sessions, environment variables, dan akses CLI/SSH untuk membuat admin. Pastikan API berada di alamat HTTPS yang benar-benar aktif.

## 2. Buat database

Pada database baru, impor `database.sql`, lalu `database_product_seed.sql`. Jika hosting menolak perintah `CREATE DATABASE` atau `USE`, hapus hanya dua perintah pembuka itu dari salinan lokal `database.sql`, pilih database target di phpMyAdmin, lalu impor salinannya.

Untuk produksi baru, gunakan skema dan seed katalog tersebut lalu buat admin melalui CLI. Jangan dump/restore tabel `users`, `orders`, `order_items`, atau `payments` dari database XAMPP yang berisi akun dan transaksi uji. Akun serta nomor transaksi uji lokal tidak tercantum di file SQL seed.

Untuk database lama, buat backup terlebih dahulu. Jika masih memakai nama primary key terdahulu, jalankan `database_primary_keys_migration.sql` satu kali. Berikutnya, jalankan `database_saw_payment_migration.sql`, lalu `database_roles_criteria_migration.sql` satu kali untuk menambahkan role staf serta konfigurasi kriteria/sub-kriteria, kemudian `database_product_seed.sql` dan `database_stock_payment_migration.sql`. Migrasi pembayaran membuat catatan pending untuk transaksi lama yang belum memilikinya. Migrasi struktur tidak boleh dijalankan berulang.

Data katalog lama selain ban tidak dihapus otomatis agar data historis tidak hilang. Aplikasi dan API baru hanya mengekspos produk ban dengan kode `BAN-xxx`.

## 3. Unggah API PHP

Unggah isi folder `api/` ke hosting. Endpoint harus berakhir dengan `/api/index.php`, misalnya:

`https://api.nama-domain-anda.com/api/index.php?route=me`

Atur `APP_ENV=production` dan environment variable `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASS` pada panel hosting. Alias `MASTER_BAN_DB_HOST`, `MASTER_BAN_DB_PORT`, `MASTER_BAN_DB_NAME`, `MASTER_BAN_DB_USER`, dan `MASTER_BAN_DB_PASS` juga didukung. Konfigurasi produksi menolak fallback `root`/password kosong dan mengharuskan cookie sesi `Secure`; akses API harus melalui HTTPS. Jangan memakai kredensial XAMPP di server publik, dan jangan menyimpan password database di Git atau chat.

Buat admin pertama dengan menjalankan `api/create_admin.php` melalui CLI hosting. Jangan membuka skrip tersebut melalui browser.

## 4. Sambungkan Vercel

Atur Root Directory proyek Vercel ke root repositori. Halaman login dan pendaftaran pelanggan tersedia terpisah di `/login` dan `/register`. Di **Project Settings → Environment Variables**, tambahkan:

- Nama: `MASTER_BAN_PHP_API_URL`
- Nilai: URL endpoint API HTTPS lengkap yang berakhir dengan `/api/index.php`
- Environment: Production dan Preview

Lakukan redeploy setelah menyimpan nilai. Proxy same-origin pada `api/proxy.js` meneruskan sesi dan token CSRF ke backend. Tanpa variable tersebut, situs menolak login dan menampilkan bahwa backend belum dikonfigurasi; tidak ada mode lokal.

## 5. Uji sebelum digunakan

1. Pastikan `?route=me` mengembalikan JSON dan cookie sesi HTTPS bekerja.
2. Pastikan `/login` dan `/register` terbuka sebagai halaman terpisah.
3. Verifikasi 147 produk ban serta distribusi ring 12/13/14/17.
4. Buat admin pertama melalui CLI. Admin dapat membuat akun teknisi/kasir; pendaftaran publik hanya membuat pelanggan. Uji register, login, tombol tampil/sembunyi password, dan akses sesuai peran.
5. Atur stok aktual setiap ban melalui formulir manajemen produk sebelum membuka checkout. Buat pesanan dan verifikasi stok berkurang bersamaan dengan order serta catatan pembayaran pending.
6. Pastikan pelanggan hanya melihat pesanannya sendiri; hanya kasir/admin yang dapat memverifikasi status pembayaran pending menjadi paid/failed. Pembayaran gagal mengembalikan stok dalam transaksi yang sama.
7. Pastikan status pending/paid/failed tersimpan dan UI tetap menjelaskan bahwa pembayaran adalah simulasi, bukan gateway nyata.
8. Konfirmasikan harga Corsa R46 dan duplikasi FDR yang ditandai sebelum menggunakan peringkat sebagai rekomendasi pembelian.

Harga dan ketersediaan harus dikonfirmasi ke outlet. Checkout aplikasi mengurangi stok secara atomik dan mencatat pembayaran simulasi; aplikasi tidak memproses uang atau terhubung ke gateway nyata. QRIS yang ditampilkan diberi penanda simulasi dan tidak boleh dipindai sebagai kode pembayaran.

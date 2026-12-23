# Menjalankan Master Ban dengan XAMPP

## 1. Salin berkas aplikasi

Salin berkas berikut ke folder aplikasi di `htdocs`:

- `kode_program.html`, `app.css`, `app.js`, `saw.js`, dan `data.js`
- `index.php` dan `.htaccess`
- `qris-dana.png` dan `pembayaran-berhasil.mp3`
- folder `api` beserta seluruh isinya

Jangan salin dokumen penelitian atau berkas database SQL ke `htdocs`. Aplikasi memerlukan API PHP dan MySQL yang aktif; build frontend statis tanpa backend tidak menyediakan akun maupun penyimpanan pesanan.

## 2. Buat atau perbarui database

### Database baru

Di phpMyAdmin (`http://localhost/phpmyadmin`), impor berurutan:

1. `database.sql` untuk membuat skema Master Ban.
2. `database_product_seed.sql` untuk mengisi 147 ban dari daftar harga.

Katalog terdiri atas Ring 12 (17 produk), Ring 13 (27), Ring 14 (75), dan Ring 17 (28). Import seed aman diulang untuk menyelaraskan data dengan daftar harga.

### Database lama

Cadangkan database terlebih dahulu. Jika skema lama masih menggunakan nama primary key terdahulu, jalankan `database_primary_keys_migration.sql` satu kali. Setelah skema memakai nama PK/FK `id_*`, jalankan:

1. `database_saw_payment_migration.sql` satu kali untuk memperpanjang username dan menambahkan status/metode pembayaran serta bobot SAW.
2. `database_roles_criteria_migration.sql` satu kali untuk role pelanggan/teknisi/kasir dan tabel kriteria/sub-kriteria.
3. `database_product_seed.sql` untuk mengimpor daftar 147 ban.
4. `database_stock_payment_migration.sql` satu kali untuk membuat catatan pembayaran dan mengisi catatan bagi pesanan lama.

Jangan jalankan ulang migrasi struktur. Tabel/katalog lama selain ban tidak dihapus dari database; API baru tidak mengekspos atau memakai katalog oli, aki, dan servis. Ini mencegah penghapusan data lama tanpa persetujuan.

## 3. Atur koneksi dan buat admin

Konfigurasi default `api/config.php` memakai host `127.0.0.1`, port `3306`, database `Masterban_metro`, user `root`, dan password kosong. Pastikan PHP mengaktifkan ekstensi `pdo_mysql`. Sesuaikan environment variable `MASTER_BAN_DB_HOST`, `MASTER_BAN_DB_PORT`, `MASTER_BAN_DB_NAME`, `MASTER_BAN_DB_USER`, dan `MASTER_BAN_DB_PASS` bila instalasi Anda berbeda; alias `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, dan `DB_PASS` juga didukung. Jangan unggah kata sandi database ke repositori.

Untuk perintah CLI lokal, jalankan perintah berikut dari folder proyek melalui XAMPP Shell atau terminal yang dapat menjalankan PHP:

```bat
set APP_ENV=local
php api\create_admin.php
```

Skrip meminta username, nama, dan password tanpa kredensial bawaan. Pendaftaran publik hanya membuat akun pelanggan; admin dapat membuat akun teknisi/kasir. Teknisi dan admin dapat mengelola produk serta konfigurasi SAW, sedangkan kasir dapat memverifikasi status pembayaran dan melihat/cetak struk.

## 4. Jalankan dan gunakan aplikasi

Pastikan Apache dan MySQL aktif. Login tersedia di `http://localhost/master-ban/login` dan pendaftaran pelanggan di `http://localhost/master-ban/register`. Untuk hosting online, set `APP_ENV=production` dan kredensial database melalui environment variables; konfigurasi menolak fallback lokal.

- Katalog hanya menampilkan ban motor, dengan pencarian, filter Ring 12/13/14/17, jenis, dan urutan harga.
- SAW menggunakan Harga (COST), Jenis Ban (BENEFIT), dan Ukuran (BENEFIT). Bobot awal 0,40/0,35/0,25. Skala awal Tubeless 5, Tube Type 3, ukuran sesuai pilihan 5, dan ukuran lain pada ring terpilih 3; skala ini merupakan asumsi proposal yang dapat ditinjau, bukan kesimpulan skripsi final.
- Halaman menandai harga Corsa R46 Rp106.000 dan dua baris FDR FlemmO yang identik sebagai data sumber yang perlu dikonfirmasi. Keduanya tidak diubah atau dihapus; peringkat SAW memakai data Excel apa adanya.
- Hasil awal menampilkan Top 5 dan menyediakan matriks keputusan, normalisasi, kontribusi bobot, dan nilai preferensi seluruh kandidat pada ring terpilih.
- Keranjang, checkout, dan QRIS/Virtual Account/E-Wallet adalah simulasi. Stok dikurangi secara atomik saat checkout dan dikembalikan jika kasir menandai pembayaran gagal. Admin/teknisi mengatur stok pada formulir produk. QR yang ditampilkan diburamkan dan diberi tanda jangan dipindai.
- Login wajib untuk masuk ke aplikasi. Pesanan dan catatan pembayaran tersimpan di database; status pembayaran berhasil/gagal hanya dapat diverifikasi kasir/admin. Tidak ada akun atau transaksi contoh bawaan dan tidak ada gateway nyata.

Harga dan ketersediaan dapat berubah; konfirmasi ukuran, kecocokan kendaraan, harga, dan stok kepada outlet sebelum membeli.

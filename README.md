# Master Ban

## Jalankan secara lokal

Jalankan Apache dan MySQL melalui XAMPP, lalu buka `http://localhost/<nama-folder-proyek>/`. API PHP dan data transaksi menggunakan database MySQL lokal. Panduan lengkap ada di [PANDUAN_XAMPP.md](./PANDUAN_XAMPP.md).

## Deploy ke Vercel

`vercel.json` membangun situs statis ke folder `public/`. Pastikan **Root Directory** Vercel menunjuk ke root repositori (bukan `public/`), lalu deploy ulang setelah perubahan ini masuk ke branch yang terhubung. Entry point Vercel menampilkan katalog, halaman layanan, dan rekomendasi SAW dengan data contoh.

Vercel tidak menjalankan backend PHP/MySQL pada konfigurasi ini. Login, pengelolaan admin, dan penyimpanan transaksi tetap memerlukan backend PHP serta database yang di-host terpisah; mode pratinjau akan memberi tahu pengguna dan tidak mengaku menyimpan transaksi.

Untuk menyiapkan backend tersebut dan menghubungkannya ke Vercel, ikuti [PANDUAN_DEPLOY_PHP_MYSQL.md](./PANDUAN_DEPLOY_PHP_MYSQL.md).

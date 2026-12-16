# Public entry point

Buka `/public/` untuk pintu masuk alternatif ke aplikasi. Entry point ini membaca halaman utama yang sudah ada dan menambahkan base URL agar CSS, JavaScript, gambar, dan endpoint API tetap memakai lokasi proyek yang sama.

Untuk menjaga kompatibilitas XAMPP, document root tetap folder proyek dan cara lama (`/` atau `/kode_program.html`) tetap berlaku. Jangan mengatur `public/` sebagai document root tanpa migrasi terpisah karena aset dan API saat ini berada di root proyek.

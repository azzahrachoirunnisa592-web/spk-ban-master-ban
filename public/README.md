# Vercel static output

Vercel menggunakan folder ini sebagai output statis. `scripts/build-vercel.js` menyalin halaman, CSS, JavaScript, data contoh, dan gambar ke sini saat build. Jangan mengedit salinan hasil build; ubah sumber di root proyek.

Frontend disajikan sebagai file statis dan `/api/index.php` diteruskan ke fungsi proxy Node.js di `api/proxy.js`. Jika `MASTER_BAN_PHP_API_URL` belum diatur, halaman berjalan dalam mode pratinjau. Jika URL HTTPS backend PHP/MySQL sudah diatur di Vercel, fungsi login dan transaksi memakai API tersebut.

Aplikasi XAMPP tetap berjalan dari berkas sumber di root proyek.

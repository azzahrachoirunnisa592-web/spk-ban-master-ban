# Routes

`web.php` menangani pintu masuk halaman web lokal:

- `index.php` di root tetap mengalihkan ke `kode_program.html` seperti sebelumnya.

Endpoint API tetap ditangani oleh `api/index.php` dan dipanggil frontend melalui `api/index.php?route=...`. Logika API tidak digandakan di folder ini.

Untuk Vercel, `scripts/build-vercel.js` menghasilkan situs statis ke `public/`, sedangkan `vercel.json` meneruskan `/api/index.php` ke fungsi proxy Node.js `api/proxy.js`. Proxy tersebut menghubungi API PHP sesuai environment variable `MASTER_BAN_PHP_API_URL`; endpoint PHP lokal tidak disalin sebagai file yang dapat dieksekusi.

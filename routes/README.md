# Routes

`web.php` menangani pintu masuk halaman web:

- `index.php` di root tetap mengalihkan ke `kode_program.html` seperti sebelumnya.
- `public/index.php` menyajikan halaman yang sama sebagai pintu masuk alternatif di `/public/`.

Endpoint API tetap ditangani oleh `api/index.php` dan dipanggil frontend melalui `api/index.php?route=...`. Logika API tidak digandakan di folder ini.

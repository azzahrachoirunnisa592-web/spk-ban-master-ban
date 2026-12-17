# Resources Master Ban

Folder ini mencatat konteks kebutuhan aplikasi dan batasannya. Berkas sumber penelitian tidak dipindahkan atau diubah:

- `BAB I fiks terfiksss.pdf`
- `TABEL WAWANCARA PT MASTER BAN CABANG KOTA METRO.pdf`

## Kebutuhan yang menjadi acuan

Bab I mengarahkan penelitian pada penyampaian informasi ban motor melalui web dan bantuan pemilihan produk. Tabel wawancara menjelaskan pelanggan menyampaikan kebutuhan serta informasi kendaraan, teknisi menerangkan pilihan ban beserta spesifikasi dan harga, pelanggan berkonsultasi, lalu ban pilihan dapat dipasang dan transaksi diselesaikan di kasir.

Karena itu, aplikasi saat ini berpusat pada:

- katalog ban dengan merek, ukuran, tipe, harga, dan stok;
- konsultasi serta rekomendasi SAW dengan kriteria harga, daya tahan, kenyamanan, dan cengkeraman;
- keranjang dan pencatatan transaksi, serta pengelolaan produk oleh admin.

Tabel wawancara menyebut 147 data ban. Angka tersebut adalah konteks dari dokumen, bukan jumlah data seed aplikasi; data katalog aktual perlu berasal dari database atau daftar produk resmi.

## Peta berkas saat ini

- Halaman: `kode_program.html`
- Gaya dan antarmuka: `app.css`, `app.js`, `data.js`
- Gambar publik: `assets/`
- API dan koneksi: `api/`
- Skema dan migrasi: `database.sql`, `database_*_migration.sql`
- Pintu masuk URL lama: `index.php`
- Output situs statis Vercel: `public/` (dibuat saat build)

Struktur ini mengikuti aplikasi PHP native yang sudah ada. Folder `app/`, `storage/`, atau `tests/` tidak dibuat sebagai folder kosong karena proyek belum memakai arsitektur MVC, penyimpanan file aplikasi, atau runner pengujian khusus.

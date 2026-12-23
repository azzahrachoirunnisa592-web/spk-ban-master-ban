# Catatan Pemahaman Bahan Penelitian

## Status telaah

Catatan diperbarui pada 23 Desember 2026 setelah menelaah seluruh 5 lembar kerja pada `daftar harga data master ban.xlsx` dan isi teks 82 halaman `Full skripsi bisma otw sempro.pdf`, serta membandingkannya dengan catatan dan bahan penelitian yang sudah ada.

**Penting:** meskipun nama berkas menyebut “Full skripsi”, halaman sampul PDF menyebut **Proposal Skripsi** dan berisi tahun 2026. PDF memuat Bab I–III, daftar literatur, dan lampiran; naskah Bab IV hasil/pembahasan dan Bab V kesimpulan yang disebut dalam sistematika belum ada di berkas ini. Karena itu, isinya diperlakukan sebagai proposal/draf, bukan skripsi final atau bukti sistem sudah dibangun dan diuji.

Catatan ini hanya merangkum bahan untuk rujukan. Tidak ada kode, sistem, basis data, atau data sumber yang diubah maupun dijalankan.

## Skripsi/proposal terbaru

- **Berkas:** `Full skripsi bisma otw sempro.pdf` (82 halaman PDF).
- **Judul pada sampul:** *Sistem Pendukung Keputusan Rekomendasi Jenis Ban Sepeda Motor Menggunakan Metode Simple Additive Weighting (SAW) pada PT Master Ban*.
- **Identitas pada sampul:** Ma’ruf Bismar Saputra, NPM 23430127; Program Studi S1 Ilmu Komputer, Fakultas Ilmu Komputer, Universitas Muhammadiyah Metro; 2026.
- **Lokasi penelitian:** PT Master Ban Imam Bonjol, Jl. Imam Bonjol No. 109–121, Hadimulyo Barat, Metro Pusat, Kota Metro, Lampung.
- **Masalah yang diangkat:** pemilihan ban masih mengandalkan konsultasi langsung dengan teknisi. Banyak pilihan merek, ukuran, jenis, kualitas, dan harga membuat pelanggan kesulitan membandingkan produk serta berisiko memilih ban yang tidak sesuai dengan kendaraan atau kebutuhannya.
- **Alur layanan saat ini:** pelanggan menyampaikan kebutuhan/kendaraan kepada teknisi; teknisi menjelaskan opsi dan spesifikasinya; pelanggan berkonsultasi dan memilih; teknisi menyiapkan serta memasang bila diminta; kasir memproses pembayaran dan memberikan bukti transaksi.
- **Tujuan dan rancangan solusi:** SPK berbasis web yang mengelola data ban, kriteria, bobot, menghitung dan mengurutkan alternatif, lalu menyajikan rekomendasi untuk membantu teknisi dan pelanggan. Kasir disebut sebagai pengguna dalam alur transaksi, tetapi ruang lingkup inti yang dinyatakan adalah rekomendasi ban—jangan langsung menganggap proposal menetapkan sistem kasir/POS lengkap.
- **Metode pengembangan:** Waterfall dengan pendekatan OOP; teknologi yang direncanakan adalah PHP, Laravel, MySQL, XAMPP, Visual Studio Code, dan Google Chrome. Pengujian yang direncanakan: Black Box Testing dan Beta Testing. Pernyataan tersebut adalah rancangan proposal, bukan hasil implementasi atau pengujian yang telah terbukti.
- **Garis besar SAW:** menentukan alternatif, kriteria, tipe atribut dan bobot; memberi rating; membentuk matriks keputusan; normalisasi benefit/cost; menghitung nilai preferensi berbobot; kemudian memberi peringkat berdasarkan nilai tertinggi.
- **Batas penting untuk rancangan kriteria:** dokumen belum menetapkan satu set kriteria dan bobot final untuk produk ban. Kriteria disebut berbeda-beda:
  - Bab I menyebut harga, jenis, dan ukuran ban.
  - Uraian pengumpulan dokumentasi menyebut harga, ketahanan, kenyamanan, dan daya cengkeram.
  - Bab III menyebut harga, jenis, ukuran, serta di bagian kendala menyebut merek, ukuran, dan kualitas.
  - Jawaban wawancara pada lampiran menyebut harga, merek, jenis, dan ukuran.
- Contoh hitung SAW pada Bab II memakai **contoh pemilihan sepeda motor** (harga, merek, volume mesin, kapasitas tangki; bobot 5, 3, 4, 2). Itu contoh dari literatur, **bukan** kriteria/bobot yang ditetapkan untuk rekomendasi ban di PT Master Ban.
- **Data dan wawancara dalam proposal:** dokumen data produk harga ban dinyatakan sebagai sumber alternatif; isi yang disebut adalah ring velg, nama/seri, ukuran, jenis, dan harga. Wawancara dengan Nur Hadiyanto (Kepala Kantor) bertanggal 1 Desember 2026 dan menyebut 147 data ban.
- **Isi aktual berkas:** setelah teori dan pembahasan organisasi/alur yang berjalan, PDF berlanjut ke daftar literatur dan lampiran. Lampiran mencakup data produk harga ban, bukti transaksi, tabel wawancara, dokumentasi, dan kartu bimbingan. Tidak ditemukan bab hasil perhitungan SAW untuk produk ban, hasil implementasi, hasil Black Box/Beta, kesimpulan, ataupun saran pada PDF ini.

## Daftar harga Excel

- **Berkas:** `daftar harga data master ban.xlsx`.
- **Susunan:** 5 lembar kerja: `TOTAL SEMUA BAN`, `12`, `13`, `14`, dan `17`. Lembar pertama adalah daftar utama; empat lainnya merupakan daftar menurut ring.
- **Kolom:** nomor, ring velg, nama & seri ban, ukuran, jenis ban, dan harga.
- **Jumlah dan cakupan:** 147 baris produk pada daftar utama, dengan rincian ring 12 = 17, ring 13 = 27, ring 14 = 75, dan ring 17 = 28. Jumlah setiap lembar ring cocok dengan jumlah produk pada daftar utama; tidak ditemukan sel kosong pada data produk yang diperiksa, dan ukuran tidak menunjukkan ketidakcocokan dengan ring.
- **Jenis ban:** 135 Tubeless dan 12 Tube Type.
- **Merek pada nama produk:** FDR 52, Michelin 25, Corsa 23, Aspira 13, AHM 12, IRC 10, Maxxis 8, dan Pirelli 4.
- **Rentang harga tertulis:** Rp106.000–Rp1.116.000. Harga terendah tercatat untuk `BL CORSA 100/80-14 R46 TL`; tertinggi untuk `BL PIRELLI 150/60-17 DIABLO ROSSO SPORT`. Harga terendah tampak menyimpang dibanding banyak harga lain, tetapi belum boleh dianggap salah tanpa konfirmasi sumber.
- **Duplikasi yang perlu diverifikasi:** `BL FDR 80/90-14 FLEMMO TL`, ukuran 80/90-14, Tubeless, Rp299.000 muncul dua kali dengan data yang sama pada daftar utama. Tidak dihapus atau digabung.
- Harga tersimpan/ditampilkan sebagai teks berformat rupiah. Berkas tidak menunjukkan tanggal efektif harga, stok/ketersediaan, maupun bobot penilaian. Jadi daftar ini cukup untuk atribut produk dan harga yang terlihat, tetapi tidak membuktikan stok terkini atau masa berlaku harga.
- Nama beberapa lembar mengandung spasi di awal/akhir. Perhatikan hal itu bila kelak nama lembar dipakai sebagai kunci atau diimpor otomatis.

## Catatan terdahulu dan bahan pendukung

### `BAB I fiks terfiksss.pdf`

Catatan lama menelaah sebagian awal Bab I. Konteks lokasi dan alur layanan sejalan secara umum dengan proposal terbaru, tetapi catatan lama menyebut **3 cabang resmi di Lampung**, sedangkan proposal terbaru menyebut **9 cabang**. Perbedaan ini belum diverifikasi dan tidak boleh dipilih salah satunya sebagai fakta final tanpa konfirmasi. Proposal terbaru merinci alamat outlet Imam Bonjol sebagai Jl. Imam Bonjol No. 109–121.

### `TABEL WAWANCARA PT MASTER BAN CABANG KOTA METRO.pdf`

Tabel wawancara mendukung alur pelanggan–teknisi–kasir yang dirangkum di atas dan menyebut 147 data ban. Angka tersebut konsisten dengan jumlah baris produk pada Excel, tetapi sumber dan tanggal berlaku daftar harga tetap perlu dikonfirmasi.

### Foto pendukung

- `WhatsApp Image 2026-12-06 at 16.08.17 (1).jpeg`: fasad/tanda nama Master Ban dan spanduk promosi.
- `WhatsApp Image 2026-12-06 at 16.08.17.jpeg`: ban berlabel merek/ukuran serta label harga rak.
- `WhatsApp Image 2026-12-06 at 16.08.18.jpeg`: area layanan, rak produk, dan peralatan bengkel.
- `WhatsApp Image 2026-12-06 at 16.10.16.jpeg`: layar aplikasi transaksi/inventori; kolom yang terbaca mencakup kode produk, jumlah stok, harga member, dan rak. Foto ini hanya bukti visual, bukan spesifikasi lengkap sistem.

## Hal yang perlu dikonfirmasi sebelum dipakai untuk implementasi/analisis

1. Pastikan kriteria SAW final, definisi skala setiap kriteria, tipe benefit/cost, sumber rating, dan bobot yang disetujui pihak PT Master Ban. Jangan memakai bobot dari contoh sepeda motor pada Bab II.
2. Konfirmasi apakah produk duplikat FDR FlemmO dan harga Corsa R46 Rp106.000 memang benar pada sumber data.
3. Konfirmasi tanggal berlaku harga dan cara memeriksa stok/ketersediaan; keduanya tidak tersedia di workbook.
4. Verifikasi perbedaan jumlah cabang (3 pada Bab I lama, 9 pada proposal terbaru) dan sumber informasi yang paling mutakhir.
5. Minta naskah skripsi final/bab hasil bila yang dibutuhkan adalah perhitungan rekomendasi nyata atau bukti implementasi dan pengujian; PDF yang tersedia masih berstatus proposal dan tidak memuat hasil tersebut.

# Marketingku v1 · Metaverse Koper

Aplikasi kerja untuk meriset topik, menyusun konten, menetapkan tugas produksi, dan mencatat hasil aktual dalam satu alur. Data awal berisi 155 rencana konten Desember 2026 untuk TikTok, Instagram, Shopee, Google Business, dan website.

## Jalankan aplikasi dan database dari satu repo

Gunakan Node.js 24. Dari folder `content-studio` di repo, atau folder aplikasi hasil ekstraksi ZIP, jalankan satu perintah di terminal.

```sh
npm start
```

Pada instalasi baru, terminal meminta password untuk **Vanza** dan **Reva** masing-masing dua kali. Ketikan disembunyikan. Gunakan 16–512 karakter. Server menyiapkan akun, kalender, dan database SQLite sebelum panel dibuka di **http://localhost:3000**. Pada pemakaian berikutnya jalankan perintah yang sama. Untuk proses tanpa terminal interaktif, isi kedua variabel password di environment privat atau file `.env` dalam folder aplikasi saat inisialisasi pertama.

**Unduhan** · [Paket Marketingku v1 dengan server dan SQLite](./downloads/Marketingku-v1.zip?raw=true)

## Alur kerja

1. Di **Riset**, buat hipotesis, isi sumber, dan catat temuan. Klik **Buat konten** dari editor riset untuk membawa relasinya ke brief.
2. Di **Kalender**, tentukan tanggal, format, platform, hook, CTA, PIC, dan KPI. Ubah status dari **Ide** sampai **Tayang** sesuai progres.
3. Vanza membuka **Tugas** atau **Strategi Marketing**, klik **Tugaskan ke Reva**, lalu isi tenggat dan instruksi. Reva dapat memperbarui status serta mengirim laporan hasil.
4. Di **Performa**, isi hasil aktual dan catat sumber serta periode pelaporannya. ROAS adalah omzet dibagi biaya iklan untuk entri dengan kedua angka. KPI utama dapat dicatat per konten termasuk metrik seperti simpan, bagikan, atau waktu tonton dalam satuan yang dijelaskan dalam catatan.
5. Klik **Ekspor CSV** untuk mengunduh seluruh kalender dan hasil per konten.

Materi awal adalah rancangan. Status jadwal dan tenggat adalah contoh alur produksi. Konfirmasi periode, SKU, dan syarat voucher BYEBYE2026 sebelum publikasi. Laporan TikTok, Meta, marketplace, dan website dimasukkan manual. Data contoh tidak menyertakan hasil aktual.

## Penyimpanan dan akses

Akun tersimpan di tabel `accounts` dengan salt dan hash scrypt per pengguna. Database `data/marketingku.sqlite` juga menyimpan tugas, laporan, kalender, dan sesi. Untuk berpindah komputer, hentikan server lalu salin direktori `data` melalui media privat. Arahkan `CONTENT_STUDIO_DATA` ke direktori persisten saat menjalankan aplikasi pada server sendiri. Akses tim melalui HTTPS di belakang reverse proxy dan gunakan `HOST` dan `PORT` untuk menentukan alamat server.

Jika direktori data lama berisi `studio.json`, startup pertama mengimpor akun, tugas, laporan, dan sesi ke SQLite dalam satu transaksi. Database SQLite yang sudah terisi digunakan pada setiap startup berikutnya. Data privat berada di luar Git dan paket ZIP.

## Kalender lima konten per hari

Paket Desember 2026 berisi 155 konten. Slot WIB yang digunakan adalah 09.00 untuk interaksi, 11.30 untuk edukasi, 14.00 untuk sketsa humor, 17.00 untuk demo produk, dan 20.00 untuk konten lanjutan atau konversi. Jadwal dapat diubah sesuai hasil dan kapasitas tim. Filter **Humor** di Kalender menampilkan 31 sketsa. Pada data versi awal, jadwal baru ditambahkan tanpa menimpa judul, laporan, atau keputusan pengguna atas entri lama.

## Deploy ke Vercel

Vercel Functions memerlukan database persisten lintas instans. Deployment yang sudah terhubung ke Redis memakai data tim yang sama setelah pembaruan aplikasi.

1. Pada proyek GitHub yang sudah terhubung, gunakan branch `video-download` dan Root Directory `content-studio`. Gunakan Node.js 24. Folder `public` berisi aset frontend dan `api/studio.js` melayani API serta halaman awal.
2. Di proyek yang sama, buka **Storage → Connect Database** lalu hubungkan satu database Upstash Redis melalui Vercel Marketplace atau sediakan kredensial REST dari database yang sudah ada. Set `UPSTASH_REDIS_REST_URL` dan `UPSTASH_REDIS_REST_TOKEN` per environment. Nama variabel `KV_REST_API_URL` dan `KV_REST_API_TOKEN` juga didukung. Untuk memisahkan data Preview dan Production bila keduanya menggunakan database yang sama, atur nilai `CONTENT_STUDIO_REDIS_KEY` yang berbeda.
3. Set `STUDIO_VANZA_PASSWORD` dan `STUDIO_REVA_PASSWORD` pada Environment Variables proyek, masing-masing 16–512 karakter. Nama pengguna login adalah `Vanza` dan `Reva` (huruf besar/kecil diterima). Setiap akun memiliki salt, hash, dan role sendiri, termasuk ketika password awalnya sama. Siapa pun yang mengetahui password bersama dapat masuk dengan kedua nama pengguna. Pada Vercel, login pertama masing-masing akun menyiapkan hash dan role akun itu di database. Jika login menampilkan nama variabel beserta pesan kosong atau panjang tidak sesuai, perbaiki nilai variabel tersebut di environment deployment lalu redeploy. Sesi menggunakan cookie HttpOnly. Untuk rotasi password, ubah kedua variabel password sesuai kebutuhan dan naikkan nilai `STUDIO_ACCOUNT_REVISION`, lalu redeploy. Sesi lama akan dibatalkan.
4. Jalankan deployment Production dari dashboard atau `npx vercel deploy --prod`. Cek dashboard dan coba satu perubahan dari dua browser. Layanan server menyimpan data tim di Redis dan menguji perubahan bersamaan agar penyimpanan dari satu permintaan tidak menimpa perubahan permintaan lain.

Penyimpanan lokal dan Redis menggunakan data awal yang sama. Versi HTML menggunakan penyimpanan browser; versi Vercel menggunakan Redis bersama. Data aktual dari platform iklan tetap diisi manual di versi ini.


## Akses Vanza dan Reva

- **Vanza**, Head of Sales Marketing & Creative, dapat memberi tugas kepada Reva, mengedit instruksi dan tenggat, serta mengelola kalender strategi privat. Menu **Laporan VIP** menampilkan tugas yang dilaporkan selesai oleh Reva, ringkasan hasil, tautan bukti jika tersedia, waktu penyelesaian (WIB), dan laporan performa Reva.
- **Reva**, Digital Marketing, adalah PIC konten dan tugas awal. Reva bisa memperbarui status dan hasil tugasnya serta mencatat performa kontennya. Untuk menandai tugas selesai, isi ringkasan hasil. Nama pelapor dan waktu dicatat oleh server.
- **Demo HTML offline** memiliki pemilih **Peran demo** dan menggunakan penyimpanan browser sendiri. Panel server mewajibkan login, termasuk di localhost. Setelah inisialisasi, login menggunakan hash di database privat.
- Jika mencoba dua akun pada server yang sama, klik **Keluar** sebelum berganti akun, atau gunakan dua profil browser.


## Kalender strategi marketing

Vanza mengakses kalender strategi melalui **Strategi Marketing**. Pilih Desember 2026 atau bulan 2027 dan gunakan filter kategori. Setiap momentum memuat tujuan, channel, KPI, tanggal mulai persiapan, dan langkah kerja yang dapat diubah. Klik **Tugaskan ke Reva** dari detail momentum untuk membawa instruksi dan tanggal persiapan ke form tugas.

Kalender memuat 81 momentum dari sheet **Master Calendar** pada `Calendar Marketing Indonesia 2027.xlsx`. Nama peringatan, kategori, peluang, catatan, dan sumber mengikuti workbook. Sumber eksternal yang dicatat dalam workbook belum diverifikasi ulang dalam proyek ini. Sepuluh momentum Desember 2026 dipetakan dari content plan Metaverse Koper dan brief brand. Jadwal promo marketplace tetap perlu dikonfirmasi di Seller Center.

## Riset konten dan tren

Buka **Riset → Pantau tren**. Pilih sumber dan cari topik di daftar. **Jadikan riset** membuka draf untuk Reva dengan tautan asli, metrik yang tersedia, serta waktu pengambilan. Lengkapi segmen audiens, sudut konten untuk koper, dan KPI. Di **Riset tersimpan**, buka catatan lalu pilih **Buat konten** untuk meneruskan brief ke kalender. Vanza dapat memantau tren dan membaca riset tim. Demo HTML menyediakan pustaka riset lokal.

| Sumber | Cakupan dan akses |
|---|---|
| [Google Trends](https://trends.google.com/trending?geo=ID) | Feed RSS pencarian yang meningkat di Indonesia. Angka volume merupakan estimasi. |
| [YouTube Data API v3](https://developers.google.com/youtube/v3/docs/videos/list) | Chart `mostPopular` dengan `regionCode=ID`. Jumlah tayangan merupakan total video. Di Google Cloud aktifkan YouTube Data API v3, buat API key dengan pembatasan ke API tersebut, lalu simpan sebagai `YOUTUBE_API_KEY` di environment server. Untuk Vercel pilih Production dan redeploy. |
| [Bluesky](https://docs.bsky.app/docs/api/app-bsky-unspecced-get-trending-topics) | Topik global dari endpoint publik getTrendingTopics. Ketersediaan dan cakupan ditentukan platform. |
| [TikTok oEmbed](https://developers.tiktok.com/doc/embed-videos/) | Temukan referensi di Creative Center, lalu tempel URL lengkap video publik dari TikTok untuk mengambil judul dan kreator. Penilaian relevansi serta pemilihan video dilakukan oleh tim. |

Panel memuat data saat tab tren dibuka. Respons sukses disimpan sementara selama 15 menit per instans server. Jika sumber gagal, aplikasi menandai hasil terakhir dengan waktu aslinya hingga 24 jam jika masih tersedia di instans tersebut. Sumber lain tetap dapat digunakan. API key hanya dibaca oleh server.

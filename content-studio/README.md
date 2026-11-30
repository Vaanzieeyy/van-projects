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


## Alur kerja tim

Dari beranda, buka Feed untuk memeriksa contoh unggahan, susun brief dan jadwal di Kalender, lalu bagikan pekerjaan melalui Tugas. Tracker konten menghubungkan setiap judul dengan PIC, tahap produksi, tugas, dan hasil. Buka Performa untuk mencatat atau menyinkronkan metrik.

Di versi server, menu Log aktivitas khusus Vanza menampilkan login berhasil, akses ruang kerja, serta perubahan yang tersimpan. Server mengambil identitas dari sesi. Di Vercel, IP diambil dari header platform. Server mandiri memakai alamat koneksi langsung sehingga proxy dapat terlihat sebagai IP pengguna. Riwayat menampilkan hingga 500 peristiwa selama 30 hari. Catatan lama dibersihkan saat aktivitas berikutnya disimpan. Akses berulang dengan akun dan IP yang sama dirangkum selama sepuluh menit. Aktivitas sebelum fitur dipasang tidak tersedia.

## Akses Vanza dan Reva

- **Vanza**, Head of Sales Marketing & Creative, mengelola riset, seluruh konten, tugas, strategi, dan laporan performa. Saat Vanza mengedit konten, PIC tetap sama kecuali diganti di kolom PIC. Menu **Laporan VIP** menampilkan tugas yang dilaporkan selesai oleh Reva, ringkasan hasil, tautan bukti jika tersedia, waktu penyelesaian (WIB), dan laporan performa Reva.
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

## Tren sosial, kompetitor dan pelacakan publikasi

Di **Riset → Cari tren**, pilih TikTok (keyword) atau Instagram (hashtag), kemudian rentang 24 jam, 7 hari, atau 30 hari. Daftar menampilkan hasil pencarian yang berada dalam periode itu. TikTok diurutkan berdasarkan tayangan per jam sejak terbit dan Instagram berdasarkan komentar per jam. Pembagi minimal satu jam. Peringkat berlaku dalam sampel hasil platform. Tombol perbarui otomatis mengambil data setiap 60 detik selama halaman riset terlihat. Akurasi waktu mengikuti pembaruan provider. Pencarian yang sama berbagi cache satu menit per instans. Untuk menghentikan permintaan berikutnya, matikan centang pembaruan.

**Feed kompetitor** menyediakan kartu Roaming, Hanke, dan Danke. Vanza menggunakan **Kelola brand** untuk memasukkan handle yang telah dikonfirmasi atau menambahkan brand. Brand dengan handle menampilkan feed akun. Tanpa handle, aplikasi mencari penyebutan dengan nama brand dan kata “koper”. Reva bisa menyimpan temuan, sumber, serta angka yang tersedia ke pustaka riset. Tautan “Buka … di TikTok/Instagram” juga tersedia jika integrasi belum diaktifkan.

### Aktifkan integrasi di Vercel

Gunakan **marketingkuv1 → Environment Variables → Production**, simpan variabel berikut, lalu deploy ulang. Nama variabel dan status pengisian dapat dilihat di **Riset → Cari tren → Koneksi platform**. Status “Kredensial tersedia” berarti variabel sudah diisi. Permintaan pertama ke platform memeriksa izin sebenarnya.

| Kegunaan | Variabel dan akses |
|---|---|
| Pencarian video TikTok dan feed publik kompetitor | `TIKAPI_KEY` dari akun [TikAPI](https://tikapi.io/). Penyedia pihak ketiga ini mendukung public search, profil, dan posts. Pencarian dan pembaruan otomatis menggunakan kuota paket provider. |
| Metrik video TikTok milik brand | `TIKTOK_ACCESS_TOKEN`, user access token untuk akun brand dari aplikasi [TikTok Display API](https://developers.tiktok.com/doc/display-api-overview/). Aktifkan izin `video.list` dan dapatkan persetujuan pemilik akun melalui Login Kit. Ganti atau perbarui token sebelum kedaluwarsa. |
| Instagram hashtag, profil bisnis kompetitor dan insight brand | `META_ACCESS_TOKEN` dan `INSTAGRAM_BUSINESS_ID`. Gunakan [Instagram API with Facebook Login](https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/) untuk akun profesional yang terhubung ke Facebook Page. Gunakan user token dengan akses ke Page, `instagram_basic`, `pages_read_engagement`, dan `instagram_manage_insights` untuk insight. Pencarian hashtag publik membutuhkan persetujuan fitur Instagram Public Content Access sesuai penggunaan dan mode aplikasi. Perhatikan batas pencarian hashtag unik Meta. ID adalah IG User ID numerik. Versi Graph default v23.0 dapat diatur melalui `META_GRAPH_VERSION`. |

**Performa → Unggahan tayang** menampilkan konten TikTok dan Instagram berstatus Tayang. Reva memilih **Tautkan unggahan → Pilih dari akun brand** atau memasukkan ID media. Klik **Sinkronkan metrik** untuk menyimpan jumlah tayangan, suka, komentar, bagikan dan simpan yang dikembalikan API. TikTok Display API menyediakan tayangan, suka, komentar dan bagikan. Instagram bergantung pada jenis media dan izin insight. Sel yang tidak tersedia ditampilkan sebagai tanda pisah. Sinkronisasi dilakukan atas permintaan. Sistem menyimpan snapshot terakhir per tanggal WIB hingga 30 tanggal pengambilan. Manual dan API memiliki kolom terpisah di CSV. Mengganti unggahan akan memulai riwayat baru. Vanza dapat meninjau angka dan riwayatnya.

Dashboard memakai bukti yang tersedia untuk menyarankan tindak lanjut, misalnya menguji variasi video dengan rasio bagikan per 1.000 tayangan tertinggi pada platform yang sama. Tombol pada rekomendasi membuka data asal. **Performa → Buat tautan kampanye (UTM)** menyiapkan URL untuk mengukur sumber, medium, dan kampanye di alat analitik tujuan.

Setelah ada dua pengambilan berbeda pada pencarian aktif, pilih **Kenaikan sejak pembaruan terakhir** untuk mengurutkan selisih tayangan TikTok atau komentar Instagram. Kartu menunjukkan besarnya perubahan dan jarak waktu pengamatan. Berganti kata kunci, akun, atau periode memulai pengamatan baru.

### Pantau percakapan koper

Di **Feed**, pilih TikTok, Threads, X, atau Instagram. Feed memeriksa hasil pencarian baru setiap 60 detik ketika halaman terbuka dan aktif. Gulir untuk memuat halaman berikutnya jika sumber menyediakan kursor. Waktu munculnya unggahan bergantung pada pengindeksan dan kuota platform. Saat membaca unggahan lama, klik pemberitahuan unggahan baru untuk kembali ke atas.

Untuk Threads, simpan token pengguna dengan izin `threads_keyword_search` sebagai `THREADS_ACCESS_TOKEN`. Untuk X, simpan bearer token dari proyek dengan akses recent search sebagai `X_BEARER_TOKEN`. Untuk TikTok, gunakan `TIKAPI_KEY`. Simpan di environment Production dan redeploy setelah perubahan. Tautan pencarian asli tersedia di setiap platform.

### Shayla

Buka Dashboard → Tanya Shayla. Tugas dan jadwal diambil dari data yang boleh dilihat akun aktif. Pesan chat disimpan dalam memori tab hingga pengguna keluar atau memilih Percakapan baru.

Untuk memakai OpenAI, simpan `OPENAI_API_KEY` di Environment Variables Vercel untuk Production, lalu redeploy. Model bawaan adalah `gpt-4o-mini`. Atur `OPENAI_MODEL` untuk memakai model Chat Completions lain yang mendukung pemanggilan fungsi. Shayla dapat menghitung ROAS dan biaya per pesanan dari angka yang diberikan pengguna. Server membatasi setiap akun hingga 10 permintaan model per menit.

Sebagai alternatif, kosongkan `OPENAI_API_KEY` lalu hubungkan gateway model chat milik tim yang mendukung OpenAI Chat Completions. Pada Vercel Production, isi `SHAYLA_BASE_URL` dengan URL HTTPS gateway termasuk prefix API (misalnya `https://gateway.example.com/v1`), `SHAYLA_MODEL` dengan ID model yang dilayani (default `hermes-agent`), serta `SHAYLA_API_KEY` jika gateway memakai autentikasi. Redeploy setelah mengubah konfigurasi. Gunakan endpoint chat tanpa tool eksekusi untuk Shayla. Mode lokal tersedia tanpa kredensial. Pertanyaan bebas dan konteks percakapan dikirim ke gateway yang dikonfigurasi.

Di halaman kerja, klik **Tanya Shayla** untuk membuka percakapan tanpa berpindah halaman. Pilih **Hermes di perangkat → Aktifkan Hermes 3** untuk mengunduh model Hermes 3 Llama 3.2 3B dari katalog WebLLM. Fitur ini membutuhkan WebGPU, koneksi untuk unduhan pertama dan sekitar 3 GB memori GPU. Pertanyaan jadwal tetap diperiksa terhadap izin akun. Untuk produksi tanpa GPU di perangkat pengguna, tersedia opsi gateway server di atas.

Di **Tools marketing → Studio video**, pilih video mentah dan, bila ada, video referensi. Editor mengambil sampel perubahan visual referensi setiap seperempat detik hingga durasi maksimal pilihan, mencari bagian mentah dengan warna serupa dan menyusun hasil mengikuti urutan sumber. Hasil memakai rasio referensi, potongan tengah, dan audio mentah. Referensi tetap berada di browser.

### Penugasan melalui Shayla

Dengan OpenAI aktif, Vanza dapat menulis “Tugaskan Reva membuat brief video koper Nova, tenggat 4 Desember 2026”. Reva dapat meminta “Ubah status tugas Buat brief video koper Nova menjadi Dikerjakan” dengan judul persis seperti di daftar. Untuk menyelesaikan tugas, sertakan ringkasan hasil. Server menyimpan perubahan dan log aktivitas dalam transaksi yang sama. Tautan di balasan membuka daftar tugas. Mode offline dan Hermes di perangkat menyediakan percakapan tanpa menjalankan tindakan ini.

Panduan mendapatkan token per platform, mengaktifkan deployment otomatis, dan memeriksa hasilnya tersedia di [Panduan Vercel](PANDUAN-VERCEL.md).

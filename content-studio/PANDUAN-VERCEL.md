# Menjalankan Marketingku v1 di Vercel

## Preview otomatis

Gunakan integrasi Git Vercel pada proyek `marketingkuv1` dengan repositori `Vaanzieeyy/van-projects`, Root Directory `content-studio`, framework Other dan Node.js 24.x. Push ke branch pengembangan memicu Vercel Preview setelah integrasi aktif. Pastikan branch pengembangan berbeda dari Production Branch di dashboard. Perubahan ke branch Production memerlukan ACC Vanza.

Di Environment Variables, pilih Preview atau branch pengujian yang tepat. Gunakan Upstash pengujian dan set `CONTENT_STUDIO_REDIS_KEY` ke namespace khusus, misalnya `metaverse:content-studio:preview:zernio`. Vercel menjalankan pemeriksaan konfigurasi saat build. API juga menolak membuka penyimpanan Preview jika namespace atau variabel wajib belum valid.

| Variabel Preview | Pengaturan |
| --- | --- |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Koneksi Upstash pengujian. Kode juga mendukung pasangan lama `KV_REST_API_URL`, `KV_REST_API_TOKEN`. |
| `STUDIO_VANZA_PASSWORD`, `STUDIO_REVA_PASSWORD` | Dua password pengujian yang berbeda, masing-masing minimal 16 karakter. |
| `STUDIO_ACCOUNT_REVISION` | Pertahankan nilai untuk akun Preview yang sudah berjalan. |
| `ZERNIO_LOGS_ENABLED`, `ZERNIO_API_KEY` | Mulai dengan `false`, lalu aktifkan setelah isolasi dan akses baca Zernio terverifikasi. |
| `CRON_SECRET` | Secret minimal 32 karakter untuk menguji rute cron. |

`npm run env:check -- --preview` hanya mencetak nama dan status variabel. `npm run zernio:check` menjalankan satu GET ke API logs dan melaporkan jumlah aktivitas tanpa menampilkan isi respons. Untuk pengembangan lokal, simpan konfigurasi di `.env` yang diabaikan Git dan gunakan `CONTENT_STUDIO_DATA=./data-preview`.

Setelah fitur aktif, akun Head menautkan ID unggahan lewat Tracker Konten dan dapat menjalankan **Sinkronkan Zernio** di Log Aktivitas. Minta Shayla **Status publikasi Zernio** untuk memeriksa hasil terakhir dalam cakupan akun aktif. Tracker menyimpan tahap kerja dan status publikasi per platform secara terpisah.

Konfigurasi cron menetapkan pukul 09.00 WIB. Vercel hanya menjalankan scheduler di Production. Di Preview, Head dapat menjalankan sinkronisasi manual. Tier Hobby menjalankan jadwal harian dalam rentang jam tersebut. [Integrasi Git Vercel](https://vercel.com/docs/git/vercel-for-github) · [Cron Vercel](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)

## Token layanan

Aktifkan layanan yang diperlukan. Simpan nilai rahasia langsung di Project Settings → Environment Variables pada proyek marketingkuv1. Pilih Production. Jika perlu menguji Preview, gunakan kredensial pengujian tersendiri.

| Layanan | Cara mendapatkannya | Nama di Vercel |
| --- | --- | --- |
| Shayla / OpenAI | Masuk ke [OpenAI Platform](https://platform.openai.com/), pilih project, aktifkan billing API dan atur anggaran. Buka [API keys](https://platform.openai.com/api-keys), pilih **Create new secret key**, beri nama Marketingku Production, salin saat ditampilkan. Jika memakai restricted key, beri izin menulis Chat Completions. | OPENAI_API_KEY. Opsional OPENAI_MODEL, pilihan awal gpt-6.2-sol dengan fallback gpt-4o-mini jika model tidak tersedia. |
| Threads | Buat aplikasi di [Meta for Developers](https://developers.facebook.com/apps/), tambahkan use case Threads, siapkan akun uji dan URL redirect OAuth yang cocok dengan aplikasi. Minta akses threads_basic serta threads_keyword_search. Otorisasi akun Threads melalui alur OAuth, tukarkan authorization code dengan user access token di server, lalu tukarkan dengan long-lived token. Ikuti App Review / akses lanjutan yang diminta untuk akun produksi. Periksa kedaluwarsa dan refresh sebelum habis. [Panduan Threads](https://developers.facebook.com/docs/threads/) | THREADS_ACCESS_TOKEN |
| Instagram | Hubungkan akun Instagram Business/Creator ke Facebook Page yang Anda kelola. Di aplikasi Meta, gunakan **Instagram API with Facebook Login**, sesuai endpoint graph.facebook.com yang digunakan aplikasi. Lewat Graph API Explorer pilih aplikasi sendiri, buat user token dengan instagram_basic, pages_show_list dan pages_read_engagement serta izin tambahan yang disyaratkan endpoint. Jalankan GET /me/accounts?fields=id,name,instagram_business_account untuk menemukan ID akun Instagram. Gunakan token berumur panjang yang sesuai. Untuk hashtag dan konten publik, periksa akses Instagram Public Content Access/App Review sebelum dipakai produksi. [Panduan Instagram](https://developers.facebook.com/docs/instagram-platform/) | META_ACCESS_TOKEN dan INSTAGRAM_BUSINESS_ID |
| X | Masuk ke [X Developer Console](https://console.x.com/), pilih project dan app yang punya akses Recent Search, buka *Keys and tokens*, lalu generate **Bearer Token**. Pastikan paket atau kredit mengizinkan endpoint pencarian. | X_BEARER_TOKEN |
| TikTok pencarian | Buat akun di [TikAPI](https://tikapi.io/), aktifkan paket yang mencakup public video search, ambil API key di dashboard. | TIKAPI_KEY |
| TikTok metrik akun sendiri | Di [TikTok for Developers](https://developers.tiktok.com/), buat aplikasi, atur redirect URI, tambahkan Login Kit/Display API dan izin video.list. Setelah pemilik akun menyetujui OAuth, tukarkan code di server dengan user access token. Perbarui saat token hampir habis. | TIKTOK_ACCESS_TOKEN |

Marketingku membaca token dari server. Pembaruan token lewat OAuth belum dijadwalkan oleh aplikasi. Simpan refresh token dan client secret di pengelola rahasia Anda. Saat mengganti nilai di Vercel, lakukan redeploy.

Akun Head dapat membuka **Riset → Koneksi platform → Periksa key TikAPI**. Pemeriksaan memberi tahu apakah TikAPI menerima key, langganan tidak aktif, atau kuota sedang terbatas. Setelah key diterima, jalankan pencarian TikTok untuk memeriksa akses ke hasil video. Metrik akun brand memakai izin TikTok resmi dan variabel `TIKTOK_ACCESS_TOKEN` tersendiri.

## Deployment otomatis

1. Buka proyek Vercel **marketingkuv1**. Pada Settings → Git, periksa repositori **Vaanzieeyy/van-projects**. Di Settings → Environments → Production, pastikan branch produksi **video-download**.
2. Pada Build and Deployment, periksa Root Directory **content-studio**, Node.js **24.x**, dan framework **Other**. Konfigurasi vercel.json sudah menunjuk folder public dan fungsi api/studio.js.
3. Pertahankan koneksi Upstash Redis dan variabel login yang sudah bekerja. Tambahkan token layanan yang dipakai ke Production. Simpan sebagai Sensitive bila tersedia.
4. Setelah mengganti variabel, buka Deployments, pilih deployment Production terbaru, lalu **Redeploy**. Untuk revisi kode berikutnya, push atau merge ke video-download akan memicu deployment otomatis selama integrasi Git aktif.
5. Setelah Ready, buka domain produksi. Di Shayla, periksa label OpenAI dan kirim pertanyaan lanjutan. Di Riset → Cari tren, pilih Threads atau Instagram, cari topik/hashtag yang relevan, lalu periksa hasil dan tautan asli. Status kredensial hanya memastikan variabel terisi.
6. Jika terjadi masalah, lihat Runtime Logs setelah mengulang tindakan. HTTP 401 dapat berarti sesi aplikasi habis. Penolakan provider dapat muncul di aplikasi sebagai 502. Periksa izin token, status review, masa berlaku, dan paket. Untuk 429, cek kuota atau tunggu batas permintaan pulih. Jika revisi menyebabkan regresi, gunakan deployment Production terakhir yang berhasil sebagai rollback.

Feed memeriksa pembaruan tiap 60 detik selama halamannya aktif. Deployment otomatis, pembaruan feed saat dibuka, dan masa berlaku token mengikuti mekanisme yang berbeda.

Untuk mode **Cari di web** pada bubble Shayla, project OpenAI memerlukan akses ke Responses API dan alat web_search. Model pencarian bawaan gpt-4.1 dapat diubah melalui OPENAI_WEB_MODEL. Pencarian mengirim teks pertanyaan yang diketik saat mode web dipilih dan dapat menimbulkan biaya penggunaan OpenAI. Tombol perbandingan performa memakai laporan internal dan dapat digunakan tanpa token OpenAI.

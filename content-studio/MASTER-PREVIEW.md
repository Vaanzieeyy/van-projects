# Marketingku V1 · uji penerimaan Studio Video

Basis b90bfc9 mengandung Studio Video dari PR #3 dan integrasi monitoring pada 715a73f. PR #4 bercabang dari 5537e7f. Implementasi monitoring sudah terdapat di basis yang dipakai, sementara riwayat kedua branch belum digabung. Production diperiksa pada 9dd83d8. Root Vercel tetap content-studio. Node 24, vanilla JS, Redis REST pada deployment, SQLite pada host persisten.

## Alur operator

1. Reva membuka Tools Marketing → Studio video. Editor dasar dan ruang produksi tersedia dalam satu menu. Isi brief, pilih konten/tugas, durasi, format dan resolusi. Pilih file referensi serta footage MP4 yang haknya dimiliki.
2. Saat worker FFmpeg aktif, tombol **Edit dengan FFmpeg** mengantrekan timeline baru. Teks video dapat diubah sebelum render revisi. Gunakan **Perbarui status** atau kembali ke proyek setelah refresh. Pembatalan menghentikan finalisasi dan dievaluasi di antara tahapan. Worker memakai tempo transisi referensi dan batas scene sumber, mempertahankan seluruh frame dengan padding, serta menyiapkan trek audio senyap bila sumber tidak memiliki audio.
3. Putar versi dan periksa produk, suara, teks dan framing. Vanza dapat meminta revisi atau menyetujui versi dengan tujuan, caption dan tanggal WIB. Catatan baru mencabut ACC aktif. Tracker dan Shayla membaca status dari proyek yang sama. Contoh pertanyaan: “Apa status render video saya?” dan “Apa panduan merek?”
4. Gunakan **Uji jadwal tanpa publikasi**. Snapshot menyimpan digest file, waktu, tujuan dan identitas persetujuan. Output ber-watermark Shotstack stage tidak bisa dikirim ke Zernio melalui Studio.

## Menjalankan worker

- Untuk uji lokal, pasang ffmpeg dan ffprobe dengan libx264, AAC, drawtext. Jalankan npm ci dan npm start dengan VIDEO_LOCAL_WORKER=true, direktori CONTENT_STUDIO_DATA privat dan persisten, serta dua akun uji. Server lokal menjalankan satu job pada satu waktu. FFmpeg tidak ikut didistribusikan dalam Vercel Function.
- Untuk worker Preview eksternal, siapkan host yang diotorisasi, direktori scratch privat, binary yang sama, Node 24, dan jalankan npm run worker:preview pada commit yang sama dengan API. Pasang VIDEO_FFMPEG_WORKER_ENABLED=true di kedua proses setelah worker hidup. Worker memerlukan VERCEL_ENV=preview, Redis khusus preview, CONTENT_STUDIO_REDIS_KEY dengan format metaverse:content-studio:preview:<nama>, dan bucket/identitas S3 khusus preview (VIDEO_S3_BUCKET, VIDEO_S3_REGION). Jangan membagikan password panel atau kredensial publishing ke worker. Secret harus diberikan lewat secret manager.
- Lease job 3 menit, diperpanjang antar tahap. Tiap subprocess dibatasi 120 detik. Setelah tiga percobaan terputus, job ditandai gagal. ID versi dan token lease diperiksa ketika menyimpan hasil. Upload dan hasil yang yatim di bucket memerlukan kebijakan retensi yang disetujui.
- Webhook POST /api/zernio/webhook nonaktif secara default. Jika diotorisasi, pasang ZERNIO_WEBHOOK_ENABLED=true dan ZERNIO_WEBHOOK_SECRET. Verifikasi HMAC-SHA256 hex pada raw body, maksimal 64 KiB. Notifikasi untuk ID posting yang dikenal hanya memicu lookup terautentikasi. Riwayat digest per intent dibatasi 150. Kontrak signature diperiksa di zernio-dev/chat-sdk-adapter, commit 2dfca6668d6c013f97fb9bb76e4b1092099c4621. Pengujian provider eksternal dan akses webhook melalui Deployment Protection perlu otorisasi pemilik. Pertahankan protection saat memakai polling.
- Untuk rollback, nonaktifkan enqueue, hentikan worker (SIGTERM menunggu job berjalan), catat job/intent aktif, cocokkan status provider sebelum retry. Pilih deployment sebelumnya dan verifikasi login/Tracker/editor. Namespace lama tidak dihapus. Rollback aplikasi tidak membatalkan jadwal di provider.

## Batas bukti rilis

Rute lokal /api/video/projects mempertahankan sesi, ownership dan proteksi perubahan yang sama, dengan action ingest, queue (202), cancel, revision, approve dan simulate. Pemutaran file lokal membutuhkan sesi+izin proyek di /api/video/file/{project}/{asset}. Jalur hosted memakai izin singkat S3. Durasi unggahan dan hak sumber tetap dibatasi. Verifikasi otomatis FFmpeg meliputi decode, H.264, audio presence, dimensi dan durasi ±500 ms. Pemeriksaan otomatis mencatat frame gelap, freeze ≥2 detik, dan peak audio mendekati 0 dBFS; output yang gelap sepanjang durasi ditolak. Interpretasi frame statis, clipping aktual, keterbacaan teks dan sinkronisasi suara tetap memerlukan peninjauan manusia. Batas akhir release juga mencakup Safari/iOS, sandbox provider, isolasi fisik Redis/bucket, delivery callback dan akses Preview terproteksi. Jangan aktifkan publikasi atau operasi berbayar sebagai bagian dari tes ini.

## Laporan operasional Head

Cron Vercel yang sudah ada memanggil /api/zernio/cron dengan CRON_SECRET pada 02.00 UTC (09.00 WIB). Ketepatan menit bergantung pada paket Vercel. Dashboard Head menampilkan tujuh laporan terakhir dari maksimal tiga puluh laporan harian. Laporan merangkum kondisi antrean video, persetujuan dan publikasi saat pemeriksaan berjalan. Pemeriksaan ini tidak memanggil model AI.

Email hanya aktif di Production jika MAINTENANCE_MAIL_ENABLED=true, RESEND_API_KEY, MAINTENANCE_FROM (pengirim terverifikasi) dan MAINTENANCE_HEAD_EMAIL terpasang. Kunci idempotensi per tanggal WIB mencegah kirim ganda saat permintaan diulang. Lakukan uji pengiriman terotorisasi sebelum mengandalkan notifikasi.

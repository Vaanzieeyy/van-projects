# Ruang produksi video
Masuk dengan akun preview, kemudian buka **Tools Marketing → Studio video → Buka ruang produksi video**. Ruang produksi juga tersedia di `/produksi.html`.

1. Reva membuat proyek dan memilih tugas atau konten kalender. Masukkan target 15 atau 30 detik. Konfirmasi izin pemrosesan footage sebelum mengunggah.
2. Unggah satu referensi dan minimal tiga footage MP4. Batas preview 3 MiB dan tiga menit per file, 12 MiB per analisis. Analisis mengirim video ke Gemini. Periksa hasil potongan atau daftar pengambilan gambar susulan.
3. Ajukan render sandbox. Klik **Periksa hasil render** untuk mengambil status dan menyalin MP4 jadi ke penyimpanan privat. Gunakan **Putar** untuk memeriksa tiap versi. Bila ID render tak diterima, periksa dashboard Shotstack untuk menghindari pengajuan ganda.
4. Reva menambahkan komentar beserta detik. Versi revisi dapat diunggah sebagai MP4 final. Komentar baru dan versi baru membatalkan persetujuan aktif.
5. Vanza meninjau video terbaru, mengisi caption, akun dan waktu WIB, lalu menyetujui versi. **Uji jadwal** menyimpan simulasi lokal. Integrasi publikasi Zernio, perbandingan visual antarrevisi, delegasi reviewer dan sinkronisasi analytics masih dalam pengembangan.

## Pengaturan khusus Preview di Vercel
- Pasang kredensial Upstash dan kedua password akun khusus Preview. Nama key Redis dipisah per branch. Gunakan database Preview tersendiri untuk isolasi akses fisik.
- Sediakan bucket privat AWS S3 khusus preview dengan Block Public Access dan versioning. Isi `VIDEO_S3_BUCKET`, `VIDEO_S3_REGION`, dan kredensial IAM server dengan akses GetObject, GetObjectVersion dan PutObject hanya di prefix marketingku/preview/ pada bucket tersebut. Batasi CORS PUT ke origin preview, izinkan content-type, if-none-match dan x-amz-checksum-sha256. Terapkan lifecycle untuk materi uji sesuai kebijakan perusahaan.
- Di Google AI Studio, buat key proyek yang mengizinkan video input. Isi `GEMINI_API_KEY` dan ID model yang tersedia di `GEMINI_MODEL`. Atur kuota proyek. Aktifkan `VIDEO_ANALYSIS_ENABLED=true` setelah anggaran disetujui.
- Gunakan key sandbox dari dashboard Shotstack. Isi `SHOTSTACK_API_KEY`, `SHOTSTACK_ENV=stage`, dan `VIDEO_RENDER_ENABLED=true` setelah otorisasi. Render stage dapat menyertakan watermark. Maksimal lima pengajuan per proyek.
- Redeploy branch setelah mengubah environment. Lakukan uji dengan aset berizin. Waktu respons dan biaya aktual bergantung pada durasi, ukuran, model, paket provider dan biaya penyimpanan/transfer. Belum ada sampel pemakaian untuk estimasi bulanan.
- Untuk membatalkan pengujian, nonaktifkan kedua flag dan redeploy preview. Snapshot Redis dan cadangkan bucket sebelum migrasi production.

[Google AI Studio](https://aistudio.google.com/) · [Shotstack](https://shotstack.io/docs/api/) · [Amazon S3](https://aws.amazon.com/s3/pricing/)

## Setup dari laptop
Diperlukan Python 3. Dengan terminal interaktif di folder `content-studio`, jalankan `python setup/preview.py` untuk melihat nama konfigurasi yang tersedia. Buat token Vercel yang bisa mengelola environment preview dan deployment untuk tim marketing-josjis melalui https://vercel.com/account/tokens. Masukkan langsung di terminal. Skrip memeriksa nama proyek dan repo, serta menyembunyikan input key dan password.

Untuk mengisi environment dari akun vendor yang sudah disiapkan dan membuat preview baru, jalankan `python setup/preview.py --apply login redis s3 gemini shotstack --deploy`. Di Windows perintah `py -3` juga bisa menggantikan `python`. Gunakan password dan database khusus preview. Enter melewati isian. Nilai yang sudah ada khusus branch dipertahankan. Periksa flag yang sudah tersimpan di Vercel bila perlu mengaktifkannya. Pembuatan deployment bersifat asinkron. Status tersedia di halaman Deployments. Untuk retry setelah koneksi terputus, jalankan mode pemeriksaan terlebih dahulu.

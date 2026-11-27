import { importedEvents } from './marketing-events.mjs';

const playbook = {
  sale:{goal:'Konversi', channels:'TikTok Shop · Shopee · Website', kpi:'Pesanan, ROAS, margin kontribusi', lead:10,
    work:'Pilih SKU dan stok, hitung batas diskon, uji PDP dan voucher, lalu susun teaser, LIVE, dan retargeting. Konfirmasi periode di Seller Center.'},
  travel:{goal:'Pertimbangan', channels:'Instagram · TikTok · Website', kpi:'Simpan panduan, klik produk', lead:14,
    work:'Susun checklist sesuai durasi perjalanan, tunjukkan ukuran koper asli, lalu sematkan tautan ke koleksi sesuai kebutuhan.'},
  culture:{goal:'Relevansi brand', channels:'Instagram · TikTok', kpi:'Jangkauan, bagikan', lead:7,
    work:'Siapkan konten yang menghormati konteks budaya. Tinjau bahasa dan visual sebelum tayang. Pisahkan promo dari ucapan atau konten ibadah.'},
  observance:{goal:'Awareness', channels:'Instagram · TikTok', kpi:'Jangkauan, simpan', lead:7,
    work:'Pilih sudut cerita yang relevan dengan travel, lalu validasi nama peringatan, pesan, dan sumber sebelum produksi.'},
  science:{goal:'Edukasi', channels:'Instagram · TikTok', kpi:'Simpan, retensi video', lead:14,
    work:'Tinjau informasi BMKG mengenai waktu dan wilayah. Buat ide perjalanan atau edukasi hanya jika relevan dan informasinya terverifikasi.'}
};

function minusDays(day, days) {
  const date = new Date(day+'T00:00:00Z');
  date.setUTCDate(date.getUTCDate()-days);
  return date.toISOString().slice(0,10);
}

const strategy = category => {
  const codes=category.split(';').map(code=>code.trim());
  if (codes.includes('SL')) return playbook.sale;
  if (codes.includes('AS')) return playbook.science;
  if (codes.includes('RK')) return playbook.culture;
  if (codes.some(code=>['TV','LN','CB'].includes(code))) return playbook.travel;
  return playbook.observance;
};

const december = [
  ['01','Kampanye Perjalanan Akhir Tahun','TV','Pertimbangan','Instagram · TikTok','Simpan, klik produk','Buka seri berbasis durasi perjalanan. Kaitkan panduan ukuran dengan lini konten harian Desember.','Rencana internal'],
  ['03','Demo packing tiga hari','TV','Pertimbangan','TikTok · Instagram','Retensi, klik produk','Rekam packing dari atas, tampilkan dimensi asli, dan gunakan potongan video untuk Story serta PDP.','Rencana internal'],
  ['08','Teaser 12.12 dan cek kesiapan','SL','Konversi','TikTok Shop · Shopee','Klik produk, tambah ke keranjang','Finalisasi SKU dan stok, cek margin setelah biaya platform, dan konfirmasi jadwal promo di Seller Center.','Usulan internal; jadwal platform perlu dicek'],
  ['10','Aktivasi website BYEBYE2026','SL','Konversi','Website · Instagram','Penggunaan kode, pesanan, ROAS','Uji potongan Rp100.000 berdasarkan brief brand. Konfirmasi periode dan SKU, pasang UTM, dan tes checkout sebelum publikasi.','Rencana internal; Rp100.000 sesuai brief brand'],
  ['12','12.12 dan demo TikTok LIVE','SL','Konversi','TikTok Shop · Shopee','Pesanan, CPA, margin kontribusi','Siapkan rundown demo, moderator, kartu produk, dan stok. Pantau margin serta ketersediaan sepanjang sesi.','Tanggal kembar; program dan mekanisme platform perlu dicek'],
  ['15','Persiapan perjalanan Nataru','TV','Pertimbangan','Instagram · TikTok · Website','Simpan, klik produk','Dorong checklist packing dan panduan kabin/bagasi. Tampilkan jam layanan dan estimasi pengiriman berdasarkan informasi operasional terbaru.','Rencana internal'],
  ['24','Pengecekan stok dan layanan libur','TV','Layanan','Google Business · Website · Instagram','Klik kontak, pertanyaan terjawab','Perbarui jam buka dan estimasi pengiriman. Pisahkan konten layanan dari ucapan hari raya.','Rencana internal; bukan penetapan cuti bersama'],
  ['25','Natal dan persiapan payday','RK; SL','Relevansi dan konversi','Instagram · TikTok Shop · Shopee','Jangkauan ucapan, pesanan promo','Publikasikan ucapan yang wajar. Jalankan materi payday terpisah setelah konfirmasi jadwal, stok, dan margin.','Natal 25 Desember; payday mengikuti jadwal platform'],
  ['29','Recap dan koleksi perjalanan berikutnya','TV','Retensi','Website · Instagram','Klik koleksi, pesanan ulang','Gunakan konten Desember dengan hasil terbaik untuk rekomendasi ukuran koper. Evaluasi pesanan, biaya iklan, dan margin.','Rencana internal'],
  ['31','Review kampanye dan persiapan Januari','TV','Evaluasi','Dashboard · Website','Pesanan teratribusi, ROAS, margin','Rekonsiliasi penjualan dan biaya per channel. Catat dua format dan dua hook untuk uji Januari.','Rencana internal']
];

const imported = importedEvents.map(event=>{
  const plan = strategy(event.category);
  return {...event,...plan,start:minusDays(event.date,plan.lead)};
});
const internal = december.map(([day,title,category,goal,channels,kpi,work,note],index)=>{
  const date='2026-12-'+day;
  return {id:'moment-2026-'+day,date,title,category,goal,channels,kpi,work,note,
    start:minusDays(date,index===0?4:strategy(category).lead),status:'Belum mulai',theme:'Perjalanan Akhir Tahun',
    source:'Content plan Metaverse Koper Desember 2026 dan brief brand',opportunity:title};
});

export const marketingPlan = [...internal,...imported];

import { dailyPlan } from './daily-plan.mjs';
import { marketingPlan } from './marketing-plan.mjs';

const plans = [
  ['12/01','Panduan pilih ukuran koper','Instagram','Carousel','Edukasi','Terjadwal','Tim Social','Bingung pilih koper untuk 3 hari atau seminggu? Cek panduan ini.','Simpan panduannya','Tampilkan tiga durasi perjalanan dan ukur bodi, roda, serta handle.','Simpan'],
  ['12/03','Packing 3 hari dalam satu koper','TikTok','Video pendek','Edukasi','Produksi','Tim Creative','Tiga hari, satu koper. Ini cara saya packing.','Cek ukuran koper','Rekam packing dari atas. Perlihatkan isi, kompartemen, dan hasil setelah ditutup.','Klik produk'],
  ['12/05','Detail koper biru dari dekat','Instagram','Reels','Produk','Review','Tim Creative','Lihat bodi, pengunci, dan roda koper ini dari dekat.','Lihat detail produk','Gunakan foto produk asli dan rekam detail tanpa mengubah warna.','Klik produk'],
  ['12/08','Koper kabin atau bagasi?','TikTok','Video pendek','Edukasi','Brief','Tim Social','Kabin atau bagasi? Mulai dari rute dan barang bawaan.','Simpan video','Gunakan ukuran aktual. Arahkan calon pembeli untuk cek aturan maskapai masing-masing.','Simpan'],
  ['12/10','Cara pakai BYEBYE2026','Website','Banner','Promo','Produksi','Tim Performance','Belanja koper di website dengan potongan Rp100.000.','Pilih koper','Tunjukkan alur checkout dan kolom voucher. Uji kode BYEBYE2026 serta konfirmasi periode dan SKU sebelum tayang.','Pesanan'],
  ['12/12','Demo koper dan tanya ukuran','TikTok','LIVE','Produk','Brief','Tim Sales','Tanya ukuran koper langsung saat LIVE.','Gabung LIVE','Siapkan tiga SKU, meteran, dan daftar stok. Tunjukkan ukuran dan fungsi secara langsung.','Pesanan'],
  ['12/15','Packing untuk liburan akhir tahun','Instagram','Carousel','Edukasi','Ide','Tim Social','Checklist packing akhir tahun yang bisa kamu simpan.','Simpan checklist','Susun daftar bawaan berdasarkan durasi perjalanan dan ruang koper.','Simpan'],
  ['12/17','Lihat gerak roda di tiga permukaan','TikTok','Video pendek','Produk','Brief','Tim Creative','Bagaimana roda koper bergerak di lantai, ubin, dan karpet?','Lihat detail produk','Rekam satu unit yang sama di tiga permukaan dengan beban yang sama.','Waktu tonton'],
  ['12/19','Kenali detail koper sebelum checkout','Shopee','Video produk','Produk','Ide','Tim Creative','Yang perlu dicek sebelum pilih koper secara online.','Lihat variasi','Tunjukkan dimensi, bagian dalam, kunci, dan roda dari unit sebenarnya.','Klik produk'],
  ['12/22','Checklist perjalanan bersama keluarga','Instagram','Carousel','Edukasi','Ide','Tim Social','Satu checklist untuk bantu bagi barang bawaan keluarga.','Bagikan ke teman perjalanan','Susun per orang dan kelompok barang. Tambahkan tips penanda koper.','Bagikan'],
  ['12/26','Tanya harga dan stok sebelum datang','Google Business','Post','Toko','Ide','Tim Sales','Mau lihat koper langsung? Cek jam buka dan stok di toko.','Hubungi toko','Gunakan foto toko dan jam buka aktual, terutama saat libur.','Telepon'],
  ['12/29','Pilih koper untuk perjalanan berikutnya','Website','Banner','Promo','Ide','Tim Performance','Sudah punya agenda perjalanan berikutnya?','Lihat koleksi','Arahkan ke halaman koleksi dan tandai tautan dengan UTM.','Pesanan']
];
const legacy = plans.map(([date,title,channel,format,pillar,status,owner,hook,cta,brief,kpi],i) => ({
  id: `konten-${i+1}`, date: `2026-${date.replace('/','-')}`, title, channel, format, pillar, status, owner, hook, cta, brief, kpi, researchId: ['riset-1','riset-2','riset-2','riset-1','riset-3','riset-1','riset-1','riset-2','riset-2','riset-1','','riset-3'][i], metrics: null
}));
const tasks = [
  ['konten-1','Cek dimensi setiap varian','Tim Sales','2026-11-30','Terbuka'],
  ['konten-2','Rekam packing dan close-up','Tim Creative','2026-12-01','Dikerjakan'],
  ['konten-3','Review detail warna dan hardware','Tim Creative','2026-12-03','Dikerjakan'],
  ['konten-5','Uji voucher dan konfirmasi SKU','Tim Performance','2026-12-08','Terbuka'],
  ['konten-6','Siapkan produk dan rundown LIVE','Tim Sales','2026-12-10','Terbuka'],
  ['konten-8','Siapkan lokasi tes roda','Tim Creative','2026-12-15','Terbuka']
].map(([contentId,title,owner,due,status],i) => ({id:`tugas-${i+1}`,contentId,title,owner,due,status}));
const research = [
  {id:'riset-1',title:'Cara pembeli memilih ukuran koper',channel:'TikTok',status:'Hipotesis',source:'',notes:'Kumpulkan pertanyaan tentang dimensi dari chat toko, lalu catat pola pertanyaan yang berulang. Uji konten perbandingan berdasarkan durasi perjalanan.'},
  {id:'riset-2',title:'Demo produk dalam video singkat',channel:'Instagram',status:'Hipotesis',source:'',notes:'Bandingkan retensi, klik produk, dan pertanyaan yang masuk untuk demo packing versus close-up hardware. Gunakan SKU dan CTA yang sama.'},
  {id:'riset-3',title:'Alur checkout voucher website',channel:'Website',status:'Perlu validasi',source:'',notes:'Uji voucher BYEBYE2026 dengan potongan Rp100.000 di cart. Simpan hasil uji dan syarat program sebelum publikasi.'}
];
research.push({
  id:'riset-4',title:'Humor keseharian traveler',channel:'TikTok',status:'Hipotesis',source:'',
  notes:'Uji sketsa 12–18 detik tentang packing, transit, dan oleh-oleh. Bandingkan rasio bagikan serta retensi. Hindari mempermalukan pelanggan atau petugas.'
});
const sessions = [
  {time:'09:00',channel:'Instagram',format:'Story',pillar:'Interaksi',owner:'Tim Social',kpi:'Respons',researchId:'riset-1'},
  {time:'11:30',channel:'Instagram',format:'Carousel',pillar:'Edukasi',owner:'Tim Creative',kpi:'Simpan',researchId:'riset-1'},
  {time:'14:00',channel:'TikTok',format:'Video pendek',pillar:'Humor',owner:'Tim Creative',kpi:'Bagikan',researchId:'riset-4'},
  {time:'17:00',channel:'Shopee',format:'Video produk',pillar:'Produk',owner:'Tim Creative',kpi:'Klik produk',researchId:'riset-2'},
  {time:'20:00',channel:'TikTok',format:'Video pendek',pillar:'Produk',owner:'Tim Social',kpi:'Klik produk',researchId:'riset-2'}
];
const featured = new Map([[10,4],[12,4],[19,3],[26,4],[29,4]]);
const web = new Set([4,10,18,29,31]);
const live = new Set([12,19,27]);
const content = dailyPlan.flatMap(([theme,question,guide,joke,demo,offer],index)=>{
  const day=index+1;
  const date='2026-12-'+String(day).padStart(2,'0');
  const original=legacy.find(item=>item.date===date);
  return sessions.map((session,slot)=>{
    const plan={...session,date,id:'des-'+day+'-'+(slot+1),status:'Ide',metrics:null};
    if (slot===0) Object.assign(plan,{title:'Story · '+theme,hook:question,cta:'Jawab polling',brief:'Buat dua frame. Frame pertama gunakan pertanyaan, frame kedua tampilkan polling atau kotak tanggapan. Ringkas jawaban untuk ide konten berikutnya.'});
    if (slot===1) Object.assign(plan,{title:guide,hook:guide,cta:'Simpan panduan',brief:'Mulai dari satu keputusan yang perlu diambil audiens. Buat 4–6 slide dengan contoh dan foto aktual. Tutup dengan ringkasan satu slide.'});
    if (slot===2) Object.assign(plan,{title:'Sketsa · '+theme,hook:joke,cta:'Bagikan ke teman perjalanan',brief:'Rekam sketsa 12–18 detik. Buka dengan situasi di hook, tampilkan reaksi atau kejutan, lalu tutup dengan punchline visual. Gunakan koper sebagai properti.'});
    if (slot===3) Object.assign(plan,{title:'Demo · '+theme,hook:demo,cta:'Cek detail produk',brief:demo+' Perlihatkan unit asli, ukuran atau fitur yang bisa dibuktikan, dan varian aktual pada kartu produk.'});
    if (slot===4) {
      Object.assign(plan,{title:offer,hook:offer,cta:'Lihat pilihan koper',brief:'Tampilkan kebutuhan pembeli, contoh produk yang sesuai, dan ajakan yang mengarah ke tujuan kampanye. Validasi spesifikasi dan stok.'});
      if (web.has(day)) Object.assign(plan,{channel:'Website',format:'Banner',pillar:'Promo',owner:'Tim Performance',kpi:'Pesanan',researchId:'riset-3',cta:'Lihat koleksi',brief:'Arahkan ke halaman koleksi atau produk yang relevan. Pasang UTM dan uji tautan serta alur checkout.'});
      if (live.has(day)) Object.assign(plan,{channel:'TikTok',format:'LIVE',owner:'Tim Sales',kpi:'Pesanan',cta:'Gabung LIVE',brief:'Siapkan unit, meteran, rundown, moderator, dan kartu produk. Cek stok lalu jawab pertanyaan penonton secara langsung.'});
    }
    if (original && slot===(featured.get(day) ?? (original.channel==='Instagram' && original.format==='Carousel'?1:3))) return {...original,time:session.time};
    return plan;
  });
});
for (const item of [...content,...tasks]) item.owner = 'Reva';
export const seed = {planVersion:4,content,tasks,research,marketing:marketingPlan};

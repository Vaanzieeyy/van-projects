export function answerWorkspace(prompt,workspace,now){
  const today=new Date(now.getTime()+7*3600000).toISOString().slice(0,10);
  if(/\b(tugas|deadline tugas)\b/i.test(prompt)){
    const tasks=workspace.tasks.filter(t=>t.status!=='Selesai').sort((a,b)=>a.due.localeCompare(b.due));
    return tasks.length?`Ada ${tasks.length} tugas aktif. Tenggat terdekat:\n`+tasks.slice(0,5).map(t=>`• ${t.title} — ${t.owner}, ${t.due}`).join('\n'):'Belum ada tugas aktif di ruang kerja Anda.';
  }
  if(/\b(jadwal|agenda)\b/i.test(prompt)){
    const onlyToday=/hari ini/i.test(prompt);
    const items=workspace.content.filter(c=>c.status!=='Tayang'&&(onlyToday?c.date===today:c.date>=today)).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
    return items.length?'Jadwal konten '+(onlyToday?'hari ini':'terdekat')+' (WIB):\n'+items.slice(0,5).map(c=>`• ${c.date} ${c.time||''} · ${c.title}`).join('\n'):'Belum ada konten terjadwal untuk periode itu.';
  }
  if(/^(hai|halo|hi|pagi|siang|malam)[!. ]*$/i.test(prompt))return 'Halo, saya Shayla. Mau cek tugas, lihat agenda hari ini, atau membahas ide konten koper?';
  if(/\b(roas)\b/i.test(prompt)&&/apa|hitung|rumus/i.test(prompt))return 'ROAS = omzet dari iklan ÷ biaya iklan. Contoh: omzet Rp3 juta dari biaya Rp1 juta menghasilkan ROAS 3×. Gunakan angka dari periode yang sama di Tools marketing.';
  if(/ide konten|ide video/i.test(prompt))return 'Coba rekam proses packing untuk perjalanan tiga hari. Mulai dengan semua barang di atas meja, tunjukkan cara menatanya, lalu tutup koper di depan kamera. Cantumkan ukuran koper yang benar-benar dipakai.';
  if(/^(tools marketing|cara pakai tools)[?!. ]*$/i.test(prompt))return 'Buka Dashboard → Tools marketing. Di sana Anda bisa membuat highlight video, menambahkan UTM ke tautan kampanye, dan menghitung ROAS serta biaya per pesanan.';
  return null;
}

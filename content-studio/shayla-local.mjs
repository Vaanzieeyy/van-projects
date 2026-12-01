export function answerWorkspace(prompt,workspace,now){
  const today=new Date(now.getTime()+7*3600000).toISOString().slice(0,10);
  const dateLabel=value=>new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T00:00:00Z'));
  if(/\b(tugas|deadline tugas)\b/i.test(prompt)){
    const tasks=workspace.tasks.filter(t=>t.status!=='Selesai').sort((a,b)=>a.due.localeCompare(b.due));
    return tasks.length?`Ada ${tasks.length} tugas aktif. Saya urutkan dari tenggat terdekat.\n\n`+tasks.slice(0,5).map(t=>`• ${t.title} — ${t.owner}, ${dateLabel(t.due)}`).join('\n'):'Saat ini belum ada tugas aktif.';
  }
  if(/\b(jadwal|agenda)\b/i.test(prompt)){
    const onlyToday=/hari ini/i.test(prompt);
    const items=workspace.content.filter(c=>c.status!=='Tayang'&&(onlyToday?c.date===today:c.date>=today)).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')));
    return items.length?'Jadwal konten '+(onlyToday?'hari ini':'terdekat')+' (WIB):\n'+items.slice(0,5).map(c=>`• ${c.title} — ${dateLabel(c.date)}${c.time?', pukul '+c.time:''}`).join('\n'):'Belum ada konten terjadwal untuk periode itu.';
  }
  if(/^(hai|halo|hi|pagi|siang|malam)[!. ]*$/i.test(prompt))return 'Halo! Lagi mau cek agenda tim atau cari ide konten koper?';
  if(/\b(roas)\b/i.test(prompt)&&/apa|hitung|rumus/i.test(prompt))return 'ROAS = omzet dari iklan ÷ biaya iklan. Contoh: omzet Rp3 juta dari biaya Rp1 juta menghasilkan ROAS 3×. Gunakan angka dari periode yang sama di Tools marketing.';
  if(/ide konten|ide video/i.test(prompt))return 'Coba buka videonya dengan pertanyaan, “Baju buat tiga hari muat di koper kabin ini?”\n\nSusun barang di atas meja, rekam saat semuanya masuk, lalu tutup koper dalam satu pengambilan gambar. Tulis ukuran koper yang dipakai supaya penonton bisa membandingkannya dengan milik mereka.';
  if(/^(tools marketing|cara pakai tools)[?!. ]*$/i.test(prompt))return 'Buka Dashboard → Tools marketing. Di sana Anda bisa membuat highlight video, menambahkan UTM ke tautan kampanye, dan menghitung ROAS serta biaya per pesanan.';
  return null;
}

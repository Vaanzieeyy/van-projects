const fail=(message,status)=>Object.assign(new Error(message),{status});

export async function answerShayla(payload,workspace,{env=process.env,request=fetch,now=new Date()}={}){
  const turns=payload?.messages;
  if(!Array.isArray(turns)||!turns.length||turns.length>10||turns.at(-1)?.role!=='user'||
    turns.some(t=>!['user','assistant'].includes(t?.role)||typeof t.content!=='string'||!t.content.trim()||t.content.length>2400)){
    throw fail('Kirim pesan sepanjang 1–2.400 karakter.',400);
  }
  const prompt=turns.at(-1).content.trim();
  const local=answerWorkspace(prompt,workspace,now);
  if(local)return {text:local,source:'Ruang kerja'};
  if(payload.localOnly || !env.SHAYLA_BASE_URL)return {text:'Mode lokal aktif. Saya bisa menjawab soal tugas, jadwal konten, dan cara memakai tools marketing. Untuk chat bebas, pilih Hermes di perangkat lalu Aktifkan Hermes 3.',source:'Bantuan lokal'};
  const base=new URL(env.SHAYLA_BASE_URL);
  if(base.protocol!=='https:' && !(base.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(base.hostname)))throw fail('Periksa alamat layanan Shayla di server.',503);
  const headers={'Content-Type':'application/json'};
  if(env.SHAYLA_API_KEY)headers.Authorization='Bearer '+env.SHAYLA_API_KEY;
  let result;
  try{
    const response=await request(base.href.replace(/\/$/,'')+'/chat/completions',{method:'POST',headers,redirect:'error',signal:AbortSignal.timeout(25000),body:JSON.stringify({
      model:env.SHAYLA_MODEL||'hermes-agent',stream:false,max_tokens:450,
      messages:[{role:'system',content:'Kamu Shayla, asisten percakapan tim Metaverse Koper. Jawab singkat dalam bahasa pengguna. Untuk pertanyaan pemasaran beri contoh konkret tentang koper. Hindari slogan, pujian pembuka, dan klaim hasil tanpa angka dari pengguna. Kamu hanya menerima percakapan, tidak memiliki akses operasional, data privat tim, atau data real-time. Jangan mengaku telah menjalankan tindakan.'},...turns.map(({role,content})=>({role,content}))]
    })});
    if(!response.ok)throw Error();
    result=(await response.json()).choices?.[0]?.message?.content;
  }catch{throw fail('Layanan model Shayla belum merespons. Coba lagi atau tanyakan jadwal tim.',503);}
  if(typeof result!=='string'||!result.trim())throw fail('Layanan model memberikan jawaban kosong.',502);
  return {text:result.trim().slice(0,2400),source:'Model AI'};
}

// Workspace questions are answered without sending workspace records to a model.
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

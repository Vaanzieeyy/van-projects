import {videoTools,useVideoTool} from './shayla-video-tools.mjs';
import {brand} from './video-workflow.mjs';
import {performanceReport} from './shayla-performance.mjs';
import {searchWeb} from './shayla-web.mjs';
import {taskTools} from './shayla-tasks.mjs';
import {answerWorkspace} from './shayla-local.mjs';
const fail=(message,status)=>Object.assign(new Error(message),{status});

const campaignTool={type:'function',function:{
  name:'hitung_iklan',description:'Hitung ROAS dan biaya per pesanan hanya dari tiga angka yang diberikan pengguna untuk periode yang sama. Tanyakan angka yang belum diberikan.',
  parameters:{type:'object',properties:{spend:{type:'number',description:'Biaya iklan dalam rupiah'},revenue:{type:'number',description:'Omzet yang diatribusikan ke iklan dalam rupiah'},orders:{type:'integer',description:'Pesanan dari iklan'}},required:['spend','revenue','orders'],additionalProperties:false}
}};
const PROMPT='Kamu Shayla, asisten percakapan tim Metaverse Koper. Jawab dalam bahasa pengguna. Tulis seperti rekan marketing yang paham pekerjaan pengguna. Mulai dari jawaban atau usulan konkretnya. Gunakan bahasa Indonesia sehari-hari yang sopan jika pengguna berbahasa Indonesia. Ikuti tingkat keakraban pengguna secara wajar, tanpa meniru slang berlebihan. Jangan mengawali setiap balasan dengan sapaan, mengulang pertanyaan, atau menutup dengan tawaran bantuan generik. Untuk pertanyaan sederhana, cukup satu atau dua kalimat. Saat memberi ide konten, tuliskan contoh hook atau adegan yang bisa direkam. Saat mengevaluasi, sebut temuan, dasar angkanya, lalu satu tindakan yang bisa dicoba. Gunakan paragraf pendek atau daftar bila memang membantu. Di bubble yang sempit, utamakan daftar daripada tabel. Tanyakan satu hal spesifik hanya jika jawabannya memengaruhi saran. Layani pertanyaan umum maupun pemasaran, ikuti konteks percakapan dan format yang diminta. Berikan jawaban ringkas atau terperinci sesuai kebutuhan. Bantu tim marketing koper Indonesia menyusun brief kreatif, memilih audiens dan kanal, merancang uji konten TikTok atau Instagram, serta mengevaluasi iklan dan penjualan. Hubungkan saran dengan tujuan kampanye. Saat menilai hasil, bedakan omzet, margin, biaya iklan, dan periode atribusi. Minta angka yang kurang dan sebutkan asumsi. Hindari slogan, pujian pembuka, dan klaim hasil tanpa angka dari pengguna. Untuk sapaan, jawab hangat dan langsung. Untuk tindakan, pahami maksud pengguna dan tanyakan hanya detail yang kurang. Jalankan alat tugas hanya bila pengguna meminta tindakan nyata, bukan meminta contoh, simulasi, diskusi atau draft. Jangan mengarang tenggat, hasil kerja, atau menyatakan tugas sudah tersimpan tanpa bukti server. Jika beberapa perubahan diminta sekaligus, minta pengguna memilih satu dulu.';

export async function answerShayla(payload,workspace,{env=process.env,request=fetch,now=new Date(),reserve=async()=>{},receive=async()=>{},act,searchPosts,publicationReport}={}){
  const turns=payload?.messages;
  if(!Array.isArray(turns)||!turns.length||turns.length>10||turns.at(-1)?.role!=='user'||
    turns.some(t=>!['user','assistant'].includes(t?.role)||typeof t.content!=='string'||!t.content.trim()||t.content.length>2400)){
    throw fail('Kirim pesan sepanjang 1–2.400 karakter.',400);
  }
  const prompt=turns.at(-1).content.trim();
  await receive(prompt);
  if(/panduan (brand|merek)|brand guideline|aturan merek/i.test(prompt))return {source:'Panduan merek · '+brand.version,text:brand.rules.join('\n')+'\nSumber: '+brand.version};
  if(/status (studio|video|render|revisi)|antrean video/i.test(prompt)){
    const rows=workspace.videoWorkflow||[];
    return {source:'Studio video',text:rows.length?rows.slice(0,15).map(r=>r.title+' · '+r.status+' · '+r.count+' versi · '+r.updated+' ['+r.id+']').join('\n'):'Belum ada proyek video dalam ruang kerja Anda.'};
  }
  if(publicationReport && /\bzernio\b|\bstatus (?:publikasi|tayang|unggahan)\b/i.test(prompt)){
    return {source:'Ruang kerja',text:publicationReport()};
  }
  if(payload.web===true){await reserve();return searchWeb(prompt,{env,request});}
  const preset=/^Bandingkan performa (7|30) hari$/i.exec(prompt);
  if(preset)return {source:'Ruang kerja',text:performanceReport(workspace.content,{days:Number(preset[1])},now)};
  const local=answerWorkspace(prompt,workspace,now);
  const useOpenAI=Boolean(env.OPENAI_API_KEY);
  const hasProvider=useOpenAI || Boolean(env.SHAYLA_BASE_URL);
  if(local && (!hasProvider || payload.localOnly || /^(tugas aktif|jadwal hari ini|agenda hari ini)[?!. ]*$/i.test(prompt)))return {text:local,source:'Ruang kerja'};
  if(payload.localOnly || !hasProvider)return {text:'Saya bisa bantu cek tugas dan jadwal konten tim. Untuk membahas topik ini lebih lanjut, admin perlu menghubungkan layanan AI Shayla.',source:'Bantuan lokal'};
  const base=new URL(useOpenAI?'https://api.openai.com/v1':env.SHAYLA_BASE_URL);
  if(base.protocol!=='https:' && !(base.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(base.hostname)))throw fail('Periksa alamat layanan Shayla di server.',503);
  const headers={'Content-Type':'application/json'};
  const key=useOpenAI?env.OPENAI_API_KEY:env.SHAYLA_API_KEY;
  if(key)headers.Authorization='Bearer '+key;
  await reserve();
  const researchTool={type:'function',function:{name:'analisis_konten',description:'Riset dari catatan tim dan laporan konten akun aktif untuk rekomendasi, evaluasi, dan ide. Termasuk jumlah data dan sampel aktual. Jangan menyatakan tren live.',parameters:{type:'object',properties:{keyword:{type:'string',description:'Kosong untuk semua topik'}},required:['keyword'],additionalProperties:false}}};
  const searchTool={type:'function',function:{name:'riset_unggahan',description:'Cari unggahan publik terkait koper untuk riset referensi konten. Gunakan untuk permintaan pencarian referensi aktual. Sertakan tautan sumber dan jelaskan bila tidak ada hasil.',parameters:{type:'object',properties:{keyword:{type:'string'}},required:['keyword'],additionalProperties:false}}};
  const reportTool={type:'function',function:{name:'bandingkan_performa',description:'Bandingkan performa konten, kanal, pesanan dan ROAS dari laporan internal dengan periode sebelumnya yang sama panjang. Gunakan untuk pertanyaan evaluasi yang memerlukan angka aktual.',parameters:{type:'object',properties:{days:{type:'integer',minimum:1,maximum:366},channel:{type:'string',description:'Nama kanal, kosong untuk semua kanal'},end:{type:'string',description:'Tanggal akhir YYYY-MM-DD jika diberikan, default hari ini WIB'}},required:['days'],additionalProperties:false}}};
  const scopedVideoTools=videoTools(workspace);
  const tools=[...scopedVideoTools,reportTool,campaignTool,researchTool,...(searchPosts?[searchTool]:[]),...(act?taskTools(workspace.profile):[])];
  const dateWib=new Date(now.getTime()+7*3600000).toISOString().slice(0,10);
  const messages=[{role:'system',content:PROMPT+' Tanggal hari ini di Jakarta '+dateWib+'. Akun aktif '+(workspace.profile?.name||'tim')+'.'},...turns.map(({role,content})=>({role,content}))];
  const signal=AbortSignal.timeout(25000);
  let model=useOpenAI?(env.OPENAI_MODEL||'gpt-6.2-sol'):(env.SHAYLA_MODEL||'hermes-agent');
  async function complete(options={}){
    async function callModel(){
      const budget=useOpenAI?{max_completion_tokens:800}:{max_tokens:800};
      return request(base.href.replace(/\/$/,'')+'/chat/completions',{
        method:'POST',headers,redirect:'error',signal,
        body:JSON.stringify({model,messages,stream:false,...budget,...options})
      });
    }
    let response=await callModel();
    if(useOpenAI && !env.OPENAI_MODEL && model==='gpt-6.2-sol' && [400,403,404].includes(response.status)){
      const reason=(await response.clone().json().catch(()=>null))?.error?.code;
      if(reason==='model_not_found'){
        model='gpt-4o-mini';
        response=await callModel();
      }
    }
    if(!response.ok)throw Error();
    return (await response.json()).choices?.[0]?.message;
  }
  let result;
  try{
    let reply=await complete(useOpenAI?{tools,parallel_tool_calls:false}:{});
    if(useOpenAI && reply?.tool_calls?.length){
      const call=reply.tool_calls[0];
      if(reply.tool_calls.length!==1 || !tools.some(t=>t.function.name===call.function?.name) || !call.id)throw Error();
      if(scopedVideoTools.some(t=>t.function.name===call.function.name))return {source:'Ruang kerja',text:useVideoTool(call.function.name,JSON.parse(call.function.arguments),workspace,publicationReport)};
      if(call.function.name==='bandingkan_performa')return {source:'Ruang kerja',text:performanceReport(workspace.content,JSON.parse(call.function.arguments),now)};
      if(call.function.name==='cari_tugas'){
        const {keyword}=JSON.parse(call.function.arguments);
        if(typeof keyword!=='string')throw Error();
        const query=keyword.trim().toLowerCase();
        const tasks=workspace.tasks.filter(t=>query?t.title.toLowerCase().includes(query):t.status!=='Selesai').sort((a,b)=>a.due.localeCompare(b.due));
        return {source:'OpenAI',text:tasks.length?`Ditemukan ${tasks.length} tugas.
`+tasks.slice(0,8).map(t=>`• ${t.title} · ${t.owner} · ${t.status} · ${t.due}`).join('\n'):'Belum ada tugas yang sesuai.'};
      }
      if(call.function.name==='riset_unggahan'){
        const {keyword}=JSON.parse(call.function.arguments);
        if(typeof keyword!=='string'||!keyword.trim()||keyword.length>80)throw Error();
        const data=await searchPosts(keyword);
        messages.push({role:'assistant',content:null,tool_calls:[call]},{role:'tool',tool_call_id:call.id,content:JSON.stringify(data)});
        reply=await complete();
        if(!reply?.content)throw Error();
        return {source:'OpenAI',model,text:reply.content.trim()};
      }
      if(call.function.name==='analisis_konten'){
        const term=String(JSON.parse(call.function.arguments).keyword||'').trim().toLowerCase();
        const matches=item=>String(item.title||'').toLowerCase().includes(term);
        const notes=(workspace.research||[]).filter(matches).slice(-8).map(r=>({judul:r.title,temuan:r.notes?.slice(0,350)}));
        const records=(workspace.content||[]).filter(matches);
        const reports=records.filter(r=>r.metrics).slice(-10).map(r=>({judul:r.title,kanal:r.channel,tanggal:r.date,tayangan:r.metrics.views,pesanan:r.metrics.orders}));
        messages.push({role:'assistant',content:null,tool_calls:[call]},{role:'tool',tool_call_id:call.id,content:JSON.stringify({jumlahKonten:records.length,catatanRiset:notes,laporan:reports})});
        reply=await complete();
        if(!reply?.content)throw Error();
        return {source:'OpenAI',model,text:reply.content.trim()};
      }
      if(call.function.name!=='hitung_iklan')return await act(call.function.name,JSON.parse(call.function.arguments));
      const {spend,revenue,orders}=JSON.parse(call.function.arguments);
      const valid=[spend,revenue,orders].every(n=>Number.isFinite(n)&&n>=0)&&Number.isSafeInteger(orders);
      const figures=valid?{roas:spend>0?revenue/spend:null,costPerOrder:orders>0?spend/orders:null}:{error:'Angka tidak valid.'};
      messages.push({role:'assistant',content:null,tool_calls:[call]},{role:'tool',tool_call_id:call.id,content:JSON.stringify(figures)});
      reply=await complete();
    }
    result=reply?.content;
  }catch(error){if(error.status)throw error;throw fail('Layanan model Shayla belum merespons. Coba lagi atau tanyakan jadwal tim.',503);}
  if(typeof result!=='string'||!result.trim())throw fail('Layanan model memberikan jawaban kosong.',502);
  return {text:result.trim(),source:useOpenAI?'OpenAI':'Gateway tim',model};
}

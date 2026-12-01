export async function searchWeb(query,{env,request}){
  function fail(message,status){return Object.assign(new Error(message),{status});}
  if(!env.OPENAI_API_KEY)throw fail('Admin perlu menghubungkan OpenAI untuk pencarian web.',503);
  let response;
  try{
    response=await request('https://api.openai.com/v1/responses',{
      method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model:env.OPENAI_WEB_MODEL||'gpt-4.1',store:false,tools:[{type:'web_search'}],tool_choice:'required',
        instructions:'Cari sumber publik untuk pertanyaan ini. Jawab ringkas dalam bahasa Indonesia dengan sitasi pada klaim faktual. Utamakan sumber primer. Sebut waktu dan batasan data jika relevan.',input:query})
    });
  }catch{throw fail('Pencarian web belum merespons. Coba lagi sebentar.',503);}
  if(!response.ok)throw fail(response.status===429?'Kuota pencarian web sedang dibatasi.':'Periksa akses model dan izin web search pada project OpenAI.',response.status===429?429:503);
  const {output=[]}=await response.json();
  const parts=output.filter(o=>o.type==='message').flatMap(o=>o.content||[]).filter(p=>p.type==='output_text');
  const links=new Map();
  for(const p of parts)for(const a of p.annotations||[]){
    const u=URL.parse(a.url);
    if(a.type==='url_citation' && u && ['https:','http:'].includes(u.protocol))links.set(u.href,{url:u.href,title:String(a.title||u.hostname).slice(0,180)});
  }
  if(!links.size||!parts.some(p=>p.text?.trim()))return {source:'Web',text:'Saya belum mendapat hasil dengan sumber yang bisa diperiksa. Coba tambahkan nama brand, negara, atau tahun pada pencarian.'};
  return {source:'Web',text:parts.map(p=>p.text).join('\n\n'),links:[...links.values()]};
}

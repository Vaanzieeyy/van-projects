const el=id=>document.getElementById(id);
const sessionHeaders={'x-marketing-tab':localStorage.getItem('marketingku.browser')||''};
let projects=[],current,head=false,busy=false;
async function api(input){
  const r=await fetch('/api/video/projects',input?{method:'POST',headers:{...sessionHeaders,'Content-Type':'application/json','x-content-studio':'1'},body:JSON.stringify(input)}:{headers:sessionHeaders});
  const result=await r.json();
  if(r.status===401){location.replace('/');throw Error('Masuk untuk membuka proyek.');}
  if(!r.ok)throw Error(result.error||'Permintaan gagal. Coba lagi.');
  return result;
}
function render(){
  current=projects.find(p=>p.id===el('projects').value);
  el('detail').hidden=!current;
  el('player').pause();el('player').removeAttribute('src');el('player').load();el('player').hidden=true;
  if(!current)return;
  el('title').textContent=current.title;el('brief').textContent=current.brief;
  el('assets').replaceChildren();
  for(const asset of current.assets.filter(a=>a.ready)){
    const row=document.createElement('li'),play=document.createElement('button');
    play.type='button';play.textContent='Putar';play.dataset.play=asset.id;
    row.append(asset.name+' · '+(asset.ms/1000).toFixed(1)+' detik ',play);el('assets').append(row);
  }
  const analysis=current.analysis;
  el('analysis').textContent=[analysis?.missing?.join(' · ')||analysis?.cuts?.map(c=>c.start/1000+'–'+c.end/1000+' dtk').join(' / '),current.render?.status].filter(Boolean).join(' · ');
  const version=current.versions.at(-1);
  el('review').hidden=!version;el('head').hidden=!head;
  el('version').textContent=version?'Versi '+current.versions.length+' · '+(version.ms/1000)+' detik':'';
  el('comments').replaceChildren(...(version?.comments||[]).map(c=>{const li=document.createElement('li');li.textContent=c.ms/1000+' dtk · '+c.by+' · '+c.note;return li;}));
  el('approval').textContent=current.approval?'Disetujui untuk '+current.approval.destination+(current.lastSimulation?.at&&current.lastSimulation.version===version.id&&current.lastSimulation.schedule===current.approval.schedule&&current.lastSimulation.caption===current.approval.caption&&current.lastSimulation.destination===current.approval.destination?' · Simulasi tersimpan':''):'Menunggu persetujuan.';
}
async function load(selected){
  const data=await api();projects=data.projects;head=data.head;
  el('connections').hidden=!head;
  el('providers').replaceChildren(...(data.integrations||[]).map(i=>{const li=document.createElement('li');li.textContent=i.name+' · '+(i.configured?'Konfigurasi terisi, koneksi belum diuji':'Menunggu konfigurasi');return li;}));
  el('projects').replaceChildren(...projects.map(p=>new Option(p.title,p.id)));
  if(selected&&projects.some(p=>p.id===selected))el('projects').value=selected;
  render();el('workspace').hidden=false;
}
async function run(task){
  if(busy)return;busy=true;el('workspace').inert=true;el('notice').textContent='Memproses…';
  try{el('notice').textContent=await task()||'Tersimpan.';}catch(e){el('notice').textContent=e.message;}finally{busy=false;el('workspace').inert=false;}
}
async function duration(file){
  const video=document.createElement('video'),url=URL.createObjectURL(file);
  try{
    const seconds=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Durasi MP4 tidak terbaca.')),8000);
      video.onloadedmetadata=()=>{clearTimeout(timer);resolve(video.duration);};
      video.onerror=()=>{clearTimeout(timer);reject(Error('File MP4 tidak dapat dibaca.'));};video.src=url;
    });
    return Math.round(seconds*1000);
  }finally{video.removeAttribute('src');video.load();URL.revokeObjectURL(url);}
}
el('projects').onchange=render;
document.addEventListener('submit',e=>{
  e.preventDefault();const form=e.target,data=Object.fromEntries(new FormData(form)),action=form.id,id=current?.id;
  run(async()=>{
    if(action==='create'){const {id}=await api({...data,action,duration:Number(data.duration)});await load(id);}
    else if(action==='upload'){
      for(const file of form.elements.file.files){
        if(file.size>3*1024*1024)throw Error('Ukuran '+file.name+' melebihi 3 MiB.');
        el('notice').textContent='Mengunggah '+file.name+'…';
        const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
        const request=await api({action,project:id,type:data.type,bytes:file.size,ms:await duration(file),name:file.name,rights:true,sha256:[...hash].map(b=>b.toString(16).padStart(2,'0')).join('')});
        const r=await fetch(request.url,{method:'PUT',headers:request.headers,body:file});
        if(!r.ok)throw Error('Penyimpanan menolak unggahan. Coba kembali.');
        await api({action:'confirm',project:id,asset:request.id});await load(id);
      }
    }else{
      await api({...data,action,project:id,version:current.versions.at(-1)?.id,ms:Math.round(Number(data.sec)*1000),checked:form.checkValidity(),schedule:data.schedule?data.schedule+':00+07:00':undefined});
      await load(id);
    }
    form.reset();
  });
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||(!b.dataset.act&&!b.dataset.play))return;
  run(async()=>{
    if(b.dataset.play){
      const {url}=await api({action:'play',project:current.id,asset:b.dataset.play});el('player').src=url;el('player').hidden=false;await el('player').play();return 'Memutar materi proyek.';
    }
    await api({action:b.dataset.act,project:current.id,version:current.versions.at(-1)?.id});await load(current.id);return b.dataset.act==='simulate'?'Simulasi selesai. Belum ada kiriman ke platform.':'Status proyek diperbarui.';
  });
});
run(async()=>{
  await load();
  const response=await fetch('/api/state',{headers:sessionHeaders});if(response.ok){
    const state=await response.json();
    for(const row of [...(state.tasks||[]),...(state.content||[])])el('create').elements.link.add(new Option(row.title,row.id));
  }
  return projects.length?'Pilih proyek untuk melanjutkan.':'Belum ada proyek. Buka formulir untuk memulai.';
});

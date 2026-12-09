import {panel} from './production-panel.js';
class ProductionStudio extends HTMLElement {
  connectedCallback(){
    const root=this.shadowRoot||this.attachShadow({mode:'open'});
    root.innerHTML=panel;
    const timers=[];
    const repeat=(fn,ms)=>timers.push(setInterval(fn,ms));
    this.cleanup=mount(this,root,repeat,timers);
  }
  disconnectedCallback(){this.cleanup?.();}
}
function mount(host,root,repeat,timers){
const el=id=>root.getElementById(id);
const sessionHeaders={'x-marketing-tab':localStorage.getItem('marketingku.browser')||''};
let queueEnabled=false,localWorker=false,localUrl=null;
let projects=[],current,head=false,busy=false,zReady=false,live=false;
let accounts=[],reading=false,readAt=0,accountAttempt=0;
const approvalForm=el('approve');
async function chooseAccount(){
  const account=accounts.find(a=>a.id===approvalForm.elements.account.value);
  el('local-target').hidden=Boolean(account);
  approvalForm.elements.destination.required=!account;
  const tik=account?.platform==='tiktok', field=el('tiktok-controls');
  field.hidden=!tik;field.disabled=!tik;
  if(!tik)return;
  const privacy=approvalForm.elements.privacy;
  privacy.required=true;approvalForm.elements.commercial.required=true;approvalForm.elements.musicConsent.required=true;
  privacy.replaceChildren(new Option('Pilih privasi',''));
  const settings=await api({action:'ztiktok',account:account.id});
  if(approvalForm.elements.account.value!==account.id)return;
  if(!settings.canPost)throw Error('Akun TikTok sudah mencapai batas posting.');
  for(const level of settings.levels)privacy.add(new Option(level,level));
  for(const [name,fieldName] of [['allowComment','allow_comment'],['allowDuet','allow_duet'],['allowStitch','allow_stitch']]){
    const box=approvalForm.elements[name];box.checked=false;box.disabled=settings.allowed[fieldName]?.enabled!==true;
  }
}
approvalForm.elements.account.onchange=()=>chooseAccount().catch(e=>el('notice').textContent=e.message);
let logNext=null,logEnd,logBusy=false,logAttempt=0;
async function refreshLogs(more=false){
  if(!head||!zReady||logBusy||document.hidden)return;
  logBusy=true;logAttempt=Date.now();
  el('z-log-refresh').disabled=true;el('z-log-more').disabled=true;
  try{
    const page=await api(more?{action:'zlogs',skip:logNext,to:logEnd}:{action:'zlogs'});
    const list=el('z-log-list');
    if(!more)list.replaceChildren();
    for(const row of page.rows){
      const item=document.createElement('li');
      const failed=row.status==='failed'||row.http>=400;
      const label=failed?'Gagal':({success:'Berhasil',pending:'Menunggu',skipped:'Dilewati'})[row.status]||'Status belum tersedia';
      const time=new Date(row.at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'short',timeStyle:'short'});
      item.textContent=[time+' WIB',row.action,row.platform,label,row.http?'HTTP '+row.http:''].filter(Boolean).join(' · ');
      if(failed)item.classList.add('log-failed');
      list.append(item);
    }
    logNext=page.next;logEnd=page.to;
    el('z-log-more').hidden=logNext===null;
    el('z-log-note').textContent=list.children.length?'Aktivitas 24 jam hingga '+new Date(logEnd).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB.':'Belum ada aktivitas dalam periode 24 jam ini.';
  }catch(e){el('z-log-note').textContent='Log belum dapat diperbarui. '+e.message;}
  finally{logBusy=false;el('z-log-refresh').disabled=false;el('z-log-more').disabled=false;}
}
el('z-log-refresh').onclick=()=>refreshLogs();
el('z-log-more').onclick=()=>refreshLogs(true);
repeat(()=>{if(Date.now()-logAttempt>=300000&&el('z-log-list').children.length<=50)refreshLogs();},60000);
async function refreshReport(){
  if(!head||!zReady||reading||document.hidden)return;
  reading=true;
  try{
    const report=await api({action:'zreport'});
    el('z-info').textContent=report.at?'Maksimal 50 postingan terbaru · Diperiksa '+new Date(report.at).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB':'Menunggu sinkronisasi pertama.';
    if(report.lastError)el('z-info').textContent+=' '+report.lastError;
    const results=el('z-results');results.replaceChildren();
    if(!report.rows.length)results.textContent='Belum ada metrik posting untuk profil ini.';
    for(const row of report.rows){
      const article=document.createElement('article'),title=document.createElement('strong'),description=document.createElement('p'),metrics=document.createElement('small');
      title.textContent=row.platform+' · '+row.title;description.textContent=[row.account,row.status].filter(Boolean).join(' · ');
      metrics.textContent=Object.entries({views:'Tayangan video',likes:'Suka',comments:'Komentar',shares:'Bagikan',saves:'Simpan',reach:'Jangkauan',impressions:'Impresi'}).map(([key,label])=>label+' '+(row.metrics[key]?.toLocaleString('id-ID')??'—')).join(' · ');
      article.append(title,description,metrics);results.append(article);
    }
    readAt=Date.now();
  }catch(e){el('z-info').textContent=e.message;}finally{reading=false;}
}
el('z-refresh').onclick=refreshReport;
repeat(()=>{if(Date.now()-readAt>=300000)refreshReport();},60000);
async function api(input){
  const r=await fetch('/api/video/projects',input?{method:'POST',headers:{...sessionHeaders,'Content-Type':'application/json','x-content-studio':'1'},body:JSON.stringify(input)}:{headers:sessionHeaders});
  const result=await r.json();
  if(r.status===401){host.isConnected&&location.reload();throw Error('Masuk untuk membuka proyek.');}
  if(!host.isConnected)throw Error('Studio sudah ditutup.');
  if(!r.ok)throw Error(result.error||'Permintaan gagal. Coba lagi.');
  return result;
}
function render(){
  current=projects.find(p=>p.id===el('projects').value);
  el('detail').hidden=!current;
  el('player').pause();el('player').removeAttribute('src');el('player').load();el('player').hidden=true;
  if(localUrl){URL.revokeObjectURL(localUrl);localUrl=null;}
  if(!current)return;
  el('local-actions').hidden=!queueEnabled;
  el('edit-subtitle').value=current.subtitle||'';
  const state=current.job?.state;
  const labels={queued:'Dalam antrean',running:'Sedang mengedit',done:'Selesai',failed:'Gagal',cancelled:'Dibatalkan'};
  el('job-state').textContent=[labels[state],current.job?.error].filter(Boolean).join(' · ');
  root.querySelector('[data-act="cancel"]').disabled=!['running','queued'].includes(state);
  root.querySelector('[data-act="queue"]').disabled=['running','queued'].includes(state);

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
  el('schedule-live').hidden=!head||!live||!current.approval?.account||!!current.publication;
  el('schedule-status').hidden=!head||!current.publication;
  el('posting-status').textContent=current.publication?'Status pengiriman · '+current.publication.status:'';
  el('review').hidden=!version;el('head').hidden=!head;
  el('version').textContent=version?'Versi '+current.versions.length+' · '+(version.ms/1000)+' detik · '+(version.review||'Menunggu ACC'):'';
  el('quality').textContent=version?.qc?[version.qc.decode?'Decode MP4 lulus':'',...(version.qc.warnings||[])].filter(Boolean).join(' · '):'';
  el('comments').replaceChildren(...(version?.comments||[]).map(c=>{const li=document.createElement('li');li.textContent=c.ms/1000+' dtk · '+c.by+' · '+c.note;return li;}));
  el('approval').textContent=current.approval?'Disetujui untuk '+current.approval.destination+(current.lastSimulation?.at&&current.lastSimulation.version===version.id&&current.lastSimulation.schedule===current.approval.schedule&&current.lastSimulation.caption===current.approval.caption&&current.lastSimulation.destination===current.approval.destination?' · Simulasi tersimpan':''):'Menunggu persetujuan.';
}
async function load(selected){
  const data=await api();projects=data.projects;localWorker=data.localWorker;queueEnabled=data.queueEnabled;head=data.head;live=data.canPublish;zReady=data.zReady;
  el('z-log-panel').hidden=!head;el('z-log-refresh').disabled=!zReady;
  if(head&&zReady&&!logAttempt)refreshLogs();
  if(head&&!zReady)el('z-log-note').textContent='Hubungkan Zernio untuk melihat aktivitas profil brand.';
  el('z-report').hidden=!head;
  if(head&&zReady&&Date.now()-accountAttempt>60000){
    accountAttempt=Date.now();
    try{
      accounts=(await api({action:'zaccounts'})).accounts;
      approvalForm.elements.account.replaceChildren(new Option('Simulasi lokal',''),...accounts.map(a=>new Option(a.platform+' · '+a.label,a.id)));
      await chooseAccount();
    }catch(e){el('posting-status').textContent=e.message;el('z-info').textContent=e.message;}
    refreshReport();
  }else if(head&&!zReady)el('z-info').textContent='Hubungkan profil Zernio untuk membaca performa postingan.';
  el('z-refresh').disabled=!zReady;
  el('connections').hidden=!head;
  const providerLabels={configured:'Konfigurasi terpasang, koneksi belum diuji',missing:'Koneksi belum dipasang',disabled:'Fitur dinonaktifkan di environment ini'};
  el('providers').replaceChildren(...(data.integrations||[]).map(i=>{
    const row=document.createElement('li');
    row.textContent=i.name+' · '+providerLabels[i.state??(i.configured?'configured':'missing')];
    return row;
  }));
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
root.addEventListener('submit',e=>{
  e.preventDefault();const form=e.target,data=Object.fromEntries(new FormData(form)),action=form.id,id=current?.id;
  run(async()=>{
    if(action==='create'){const {id}=await api({...data,action,duration:Number(data.duration)});await load(id);}
    else if(action==='upload'){
      for(const file of form.elements.file.files){
        if(file.size>3*1024*1024)throw Error('Ukuran '+file.name+' melebihi 3 MiB.');
        el('notice').textContent='Mengunggah '+file.name+'…';
        if(localWorker){
          const encoded=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(Error('File tidak terbaca.'));reader.readAsDataURL(file);});
          await api({action:'ingest',project:id,data:encoded,type:data.type,name:file.name,rights:true});await load(id);continue;
        }
        const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()));
        const request=await api({action,project:id,type:data.type,bytes:file.size,ms:await duration(file),name:file.name,rights:true,sha256:[...hash].map(b=>b.toString(16).padStart(2,'0')).join('')});
        const r=await fetch(request.url,{method:'PUT',headers:request.headers,body:file});
        if(!host.isConnected)throw Error('Studio sudah ditutup.');
  if(!r.ok)throw Error('Penyimpanan menolak unggahan. Coba kembali.');
        await api({action:'confirm',project:id,asset:request.id});await load(id);
      }
    }else{
      await api({...data,action,project:id,version:current.versions.at(-1)?.id,reviewRevision:current.versions.at(-1)?.reviewRevision||0,ms:Math.round(Number(data.sec)*1000),checked:form.checkValidity(),tiktok:{privacyLevel:data.privacy,commercialContentType:data.commercial,consent:!!data.musicConsent,allowComment:!!data.allowComment,allowDuet:!!data.allowDuet,allowStitch:!!data.allowStitch},schedule:data.schedule?data.schedule+':00+07:00':undefined});
      await load(id);
    }
    form.reset();if(action==='approve')await chooseAccount();
  });
});
root.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b||(!b.dataset.act&&!b.dataset.play))return;
  run(async()=>{
    if(b.dataset.play){
      let url;
      if(current.assets.find(a=>a.id===b.dataset.play)?.local){
        const response=await fetch('/api/video/file/'+current.id+'/'+b.dataset.play,{headers:sessionHeaders});
        if(!response.ok)throw Error('File tidak tersedia untuk akun ini.');
        if(localUrl)URL.revokeObjectURL(localUrl);
        url=localUrl=URL.createObjectURL(await response.blob());
      }else{({url}=await api({action:'play',project:current.id,asset:b.dataset.play}));}
      el('player').src=url;el('player').hidden=false;await el('player').play();return 'Memutar materi proyek.';
    }
    if(b.dataset.act==='refresh'){await load(current.id);return 'Status diperbarui.';}
    if(b.dataset.act==='zschedule'&&!confirm('Program pengiriman ke '+current.approval.destination+' pada '+new Date(current.approval.schedule).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB?'))return 'Penjadwalan dibatalkan.';
    await api({action:b.dataset.act,subtitle:el('edit-subtitle').value,job:current.job?.id,project:current.id,approvedAt:current.approval?.at,version:current.versions.at(-1)?.id});await load(current.id);return b.dataset.act==='simulate'?'Simulasi selesai. Belum ada kiriman ke platform.':'Status proyek diperbarui.';
  });
});
run(async()=>{
  await load(new URLSearchParams(location.hash.split('?')[1]).get('project'));
  const response=await fetch('/api/state',{headers:sessionHeaders});if(response.ok){
    const state=await response.json();
    for(const row of [...(state.tasks||[]),...(state.content||[])])el('create').elements.link.add(new Option(row.title,row.id));
  }
  return projects.length?'Pilih proyek untuk melanjutkan.':'Belum ada proyek. Buka formulir untuk memulai.';
});

  return ()=>{
    timers.forEach(clearInterval);
    if(localUrl)URL.revokeObjectURL(localUrl);
    el('player').pause();
  };
}
customElements.define('production-studio',ProductionStudio);

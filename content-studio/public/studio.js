const paths = {
  chat:'<path d="M21 12a8 8 0 0 1-8 8H5l-3 2 1-6a8 8 0 1 1 18-4Z"/>',
  tools:'<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M8 7V4h8v3M2 12h20m-10 0v3"/>',
  video:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18m-12-5-3 5m10-5-3 5"/>',
  link:'<path d="m10 14 4-4m-5 5-2 2a3.5 3.5 0 0 1-5-5l4-4a3.5 3.5 0 0 1 5 0m2 1 2-2a3.5 3.5 0 0 1 5 5l-4 4a3.5 3.5 0 0 1-5 0"/>',
  box:'<path d="m12 2 9 5v10l-9 5-9-5V7Zm-9 5 9 5 9-5m-9 5v10"/>',

  dashboard:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  search:'<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  tasks:'<rect x="4" y="4" width="16" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/>',
  bars:'<path d="M4 19h16M7 15v-4m5 4V5m5 10V8"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', right:'<path d="m9 6 6 6-6 6"/>', left:'<path d="m15 6-6 6 6 6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>', spark:'<path d="M12 3v18M3 12h18M6 6l12 12m0-12L6 18"/>'
};
const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
const pages = {
  dashboard:{title:'Dashboard',icon:'dashboard',description:'Pantau rencana konten, progres produksi, dan hasil kampanye.'},
  feed:{title:'Feed',icon:'search'},
  riset:{title:'Riset',icon:'search',description:'Dokumentasikan sumber, temuan, dan hipotesis sebelum membuat brief.'},
  kalender:{title:'Kalender',icon:'calendar',description:'Atur jadwal tayang, platform, dan brief setiap konten.'},
  tugas:{title:'Tugas',icon:'tasks',description:'Lihat penugasan, tenggat, instruksi, dan progres Reva.'},
  strategi:{title:'Strategi Marketing',icon:'calendar',description:'Petakan momentum, target, channel, KPI, dan tugas Reva.'},
  vip:{title:'Laporan VIP',icon:'spark',description:'Tinjau tugas selesai dan laporan performa yang dikirim oleh Reva.'},
  profil:{title:'Profil saya',icon:'dashboard'},
  tools:{title:'Tools marketing',icon:'tools'},
  pengingat:{title:'Pengingat',icon:'calendar'},
  tracker:{title:'Tracker konten',icon:'tasks'},
  aktivitas:{title:'Log aktivitas',icon:'bars'},
  performa:{title:'Performa',icon:'bars',description:'Catat hasil aktual per konten dari laporan platform atau website.'}
};
const channels = ['Instagram','TikTok','YouTube','Website','Shopee','Tokopedia','Google Business'];
const formats = ['Video pendek','Reels','Carousel','Banner','LIVE','Post','Video produk','Story'];
const pillars = ['Edukasi','Produk','Promo','Toko','Humor','Interaksi'];
const stages = ['Ide','Brief','Produksi','Review','Terjadwal','Tayang'];
const taskStages = ['Terbuka','Dikerjakan','Selesai'];
const researchStages = ['Hipotesis','Perlu validasi','Tervalidasi'];
const statusColors = {Produksi:'blue',Review:'violet',Terjadwal:'teal',Tayang:'teal',Brief:'amber',Dikerjakan:'blue',Selesai:'teal',Tervalidasi:'teal','Perlu validasi':'amber',Instagram:'violet',TikTok:'blue',Website:'teal',Shopee:'amber'};
const labels = {content:'konten',tasks:'tugas',marketing:'strategi',research:'riset',metrics:'metrik'};
const number = new Intl.NumberFormat('id-ID');
const currency = n => 'Rp' + number.format(n);
const briefDate = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',timeZone:'UTC'});
const reportDate = new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'});
const monthName = new Intl.DateTimeFormat('id-ID',{month:'long',year:'numeric',timeZone:'UTC'});
const dateObj = date => new Date(date + 'T00:00:00Z');
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = (value,fallback='—') => esc(value || fallback);
const tag = value => `<span class="tag ${statusColors[value] || ''}"><i></i>${text(value)}</span>`;
const action = (kind,id,title) => `<button type="button" class="row-button" data-edit="${kind}" data-id="${esc(id)}">${esc(title)}</button>`;
const app = document.querySelector('#app');
const editor = document.querySelector('#editor');
let db;
const demoRole = document.querySelector('#demo-role');
const editable = () => Boolean(db?.profile?.canEdit);
const assignable = () => Boolean(db?.profile?.canAssign);
const privatePage = name => ['vip','strategi','aktivitas'].includes(name);
const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const logoutButton = document.querySelector('#logout');
let strategyMonth='2026-12';
let strategyCategory='';
let strategyQuery='';
let month = '2026-12';
let tableMode = false;
let filter = {channel:'',status:'',pillar:'',query:''};

function page() { const value = location.hash.startsWith("#tools/") ? "tools" : location.hash.slice(1); return Object.hasOwn(pages,value) && (!privatePage(value) || assignable()) ? value : 'dashboard'; }
function button(label,kind) { return (kind==='tasks'?assignable():editable()) ? `<button type="button" class="button primary" data-edit="${kind}">${icon('plus')} ${label}</button>` : ''; }
function heading(title,description,cta='') { return `<div class="page-head"><div><h1>${title}</h1><p>${description}</p></div>${cta}</div>`; }
function stat(label,value,note,symbol,tone='') { return `<article class="stat"><div class="stat-top"><span>${label}</span><span class="stat-icon ${tone}">${icon(symbol)}</span></div><strong class="stat-value">${value}</strong><span class="stat-note">${note}</span></article>`; }
function panelHead(title,subtitle,link,titleLink) { return `<div class="panel-head"><div><h2>${title}</h2><p>${subtitle}</p></div>${link ? `<a class="text-link" href="#${link}">${titleLink} ${icon('right')}</a>` : ''}</div>`; }
function table(headers,rows,empty='Belum ada data.') {
  if (!rows.length) return `<p class="empty">${empty}</p>`;
  return `<div class="table-wrap"><table><thead><tr>${headers.map(title=>`<th scope="col">${title}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(value=>`<td>${value}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function sorted(items,key) { return [...items].sort((a,b)=>a[key].localeCompare(b[key]) || (key==='date' ? (a.time || '').localeCompare(b.time || '') : 0)); }
function linkedTitle(id) { return db.content.find(item=>item.id===id)?.title; }
function projectStats() {
  const items = db.content.filter(item=>item.metrics);
  const sum = key => items.some(i=>i.metrics[key] != null) ? items.reduce((n,i)=>n+(i.metrics[key] ?? 0),0) : null;
  const eligible = items.filter(i=>i.metrics.revenue != null && i.metrics.spend != null);
  const spend = eligible.reduce((n,i)=>n+i.metrics.spend,0);
  const revenue = eligible.reduce((n,i)=>n+i.metrics.revenue,0);
  const views=db.content.map(i=>i.tracking?.views ?? i.metrics?.views).filter(v=>v!=null);
  return {count:items.length,views:views.length?views.reduce((a,b)=>a+b,0):null,orders:sum('orders'),revenue:sum('revenue'),roas:spend>0 ? revenue/spend : null};
}
const strategyCodes = [['LN','Libur nasional'],['CB','Cuti bersama'],['SL','Sale'],['TV','Travel'],['RK','Keagamaan'],['HN','Nasional'],['HI','Internasional'],['AS','Astronomi']];
function marketingResults() {
  const items=sorted(db.marketing,'date').filter(i=>i.date.startsWith(strategyMonth) &&
    (!strategyCategory || i.category.split(';').some(code=>code.trim()===strategyCategory)) &&
    (!strategyQuery || (i.title+' '+i.theme+' '+i.channels).toLowerCase().includes(strategyQuery.toLowerCase())));
  const first=dateObj(strategyMonth+'-01');
  const offset=(first.getUTCDay()+6)%7;
  const count=new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const cells=Array.from({length:Math.ceil((offset+count)/7)*7},(_,index)=>{
    const day=index-offset+1;
    if(day<1||day>count) return '<div class="strategy-day off" aria-hidden="true"></div>';
    const matches=items.filter(i=>Number(i.date.slice(-2))===day);
    return `<div class="strategy-day"><strong>${day}</strong>${matches.map(i=>`<button class="cal-item" data-edit="marketing" data-id="${esc(i.id)}" title="${esc(i.title)}">${esc(i.title)}</button>`).join('')}</div>`;
  });
  return `<div class="calendar-scroll"><div class="calendar">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day=>`<div class="cal-label">${day}</div>`).join('')}${cells.join('')}</div></div>
    <div class="panel-head"><div><h2>Mapping strategi</h2><p>${number.format(items.length)} momentum pada bulan terpilih.</p></div></div>`+
    table(['Momentum','Mulai','Tanggal','Channel','KPI','Status'],items.map(i=>[
      action('marketing',i.id,i.title)+`<span class="subline">${text(i.category)} · ${text(i.goal)}</span>`,
      briefDate.format(dateObj(i.start)),briefDate.format(dateObj(i.date)),text(i.channels),text(i.kpi),tag(i.status)
    ]),'Tidak ada momentum yang cocok.');
}
function marketing() {
  return heading('Kalender Strategi Marketing',pages.strategi.description)+
    `<section class="panel">
      <div class="toolbar"><button class="button icon" data-strategy-step="-1" aria-label="Bulan strategi sebelumnya">${icon('left')}</button>
      <input type="month" id="strategy-month" value="${esc(strategyMonth)}" aria-label="Bulan strategi">
      <button class="button icon" data-strategy-step="1" aria-label="Bulan strategi berikutnya">${icon('right')}</button>
      <button class="button" type="button" data-strategy-period="2026-12">Des 2026</button><button class="button" type="button" data-strategy-period="2027-01">Jan 2027</button>
      <select id="strategy-category" aria-label="Kategori momentum">${options(strategyCodes,strategyCategory,'Semua kategori')}</select>
      <input id="strategy-query" type="search" placeholder="Cari momentum" aria-label="Cari momentum" value="${esc(strategyQuery)}"></div>
      <div id="strategy-results">${marketingResults()}</div>
    </section>`;
}
function contentRows(items, compact=false) {
  return items.map(i=>[
    `<span class="row-title">${action('content',i.id,i.title)}</span><span class="subline">${text(i.format)} · ${text(i.pillar)}</span>`,
    tag(i.channel),briefDate.format(dateObj(i.date))+(i.time?' · '+esc(i.time):''),tag(i.status),
    ...(!compact ? [text(i.owner),text(i.kpi)] : [])
  ]);
}
function recommendationPanel() {
  const published=db.content.filter(i=>i.status==='Tayang' && ['TikTok','Instagram'].includes(i.channel));
  const tracked=published.filter(i=>i.tracking);
  const cards=[];
  for(const platform of ['TikTok','Instagram']){
    const usable=tracked.filter(i=>i.channel===platform && i.tracking.views>0 && i.tracking.shares!=null);
    if(usable.length<2)continue;
    const rate=i=>1000*i.tracking.shares/i.tracking.views;
    usable.sort((a,b)=>rate(b)-rate(a));
    const best=usable[0];
    if(rate(best)<=rate(usable.at(-1)))continue;
    cards.push(`<article><strong>Uji lanjutan di ${platform}</strong><p>${esc(best.title)} memperoleh ${number.format(best.tracking.shares)} bagikan dari ${number.format(best.tracking.views)} tayangan. Rasio ${number.format(Number(rate(best).toFixed(1)))} bagikan per 1.000 tayangan tertinggi di antara ${usable.length} unggahan terukur. Uji topik yang sama dengan pembuka baru.</p>${action('content',best.id,'Buka brief asal')}</article>`);
  }
  const unanswered=[...tracked].filter(i=>i.tracking.comments>0).sort((a,b)=>b.tracking.comments-a.tracking.comments)[0];
  if(unanswered)cards.push(`<article><strong>Temukan pertanyaan untuk konten berikutnya</strong><p>“${esc(unanswered.title)}” mencatat ${number.format(unanswered.tracking.comments)} komentar. Baca pertanyaan yang berulang dan gunakan satu pertanyaan sebagai hook video balasan.</p>${action('metrics',unanswered.id,'Lihat unggahan dan metrik')}</article>`);
  if(published.length>tracked.length)cards.push(`<article><strong>Lengkapi pengukuran</strong><p>${published.length-tracked.length} dari ${published.length} konten sosial tayang belum ditautkan ke unggahan platform.</p><a class="text-link" href="#performa">Buka performa</a></article>`);
  if(!cards.length)cards.push(`<article><strong>${published.length?'Kumpulkan pembanding':'Mulai dari hipotesis konten'}</strong><p>${published.length?'Sinkronkan konten tayang untuk membandingkan interaksi di platform yang sama.':'Cari topik seputar bagasi kabin atau cara packing. Pilih satu unggahan, catat pendekatannya, lalu buat brief untuk menguji respons audiens.'}</p><a class="text-link" href="#riset">Buka riset konten</a></article>`);
  return `<section class="panel decision-panel">${panelHead('Rekomendasi tim','Berdasarkan unggahan tayang dan metrik platform terakhir yang tersimpan.')}<div class="decision-grid">${cards.join('')}</div></section>`;
}
function trackingSummary(item) {
  const t=item.tracking;
  if(!t)return '<p class="dialog-note">Hubungkan unggahan untuk mulai mencatat metrik platform.</p>';
  const ht=t.history||[];
  const delta=ht.length>1 && t.views!=null && ht.at(-2).views!=null?t.views-ht.at(-2).views:null;
  return `<div class="dialog-note instructions"><strong>${esc(t.platform)} · ${completedDate(t.capturedAt)}</strong>
    <p>${[['Tayangan',t.views],['Suka',t.likes],['Komentar',t.comments],['Bagikan',t.shares],['Simpan',t.saves]].map(([k,v])=>k+' '+metricText(v)).join(' · ')}</p>
    ${delta==null?'':`<p>Perubahan tayangan sejak ${esc(ht.at(-2).day)} · ${delta>0?'+':''}${metricText(delta)}</p>`}
    ${safeEvidence(t.url)?`<a class="text-link" href="${esc(t.url)}" target="_blank" rel="noopener noreferrer">Buka unggahan</a>`:''}
    ${ht.length>1?`<details><summary>Riwayat harian WIB</summary>${table(['Tanggal','Tayangan','Komentar','Bagikan'],ht.slice().reverse().map(h=>[esc(h.day),metricText(h.views),metricText(h.comments),metricText(h.shares)]))}</details>`:''}</div>`;
}
function openTracking(item) {
  if(!item || !editable() || db.demo)return;
  editor.innerHTML=`<form><div class="dialog-head"><h2>Lacak unggahan ${esc(item.channel)}</h2></div><fieldset class="dialog-fields">
    <p class="dialog-note">${esc(item.title)}</p>${field('mediaId','ID media dari platform',item.tracking?.mediaId,{required:true,wide:true})}
    <button class="button" type="button" data-list-uploads>Pilih dari akun brand</button><div class="wide" id="upload-options"></div>${trackingSummary(item)}
    <p class="dialog-error" role="status" hidden></p></fieldset><div class="dialog-footer"><button class="button" type="button" data-cancel>Tutup</button><button class="button primary">Sinkronkan metrik</button></div></form>`;
  const form=editor.querySelector('form');
  const status=editor.querySelector('[role=status]');
  const message=s=>{status.textContent=s;status.hidden=!s;};
  editor.querySelector('[data-cancel]').onclick=()=>editor.close();
  editor.querySelector('[data-list-uploads]').onclick=async e=>{
    const btn=e.currentTarget;btn.disabled=true;message('Mengambil unggahan…');
    try{
      const rows=await api('/api/social/uploads','POST',{platform:item.channel});
      const slot=form.querySelector('#upload-options');
      slot.innerHTML=rows.length?`<label class="form-field">Unggahan terbaru<select>${options(rows.map(r=>[r.id,r.title]),'','Pilih unggahan')}</select></label>`:'';
      if(rows.length)slot.querySelector('select').onchange=ev=>form.elements.mediaId.value=ev.target.value;
      message(rows.length?'':'Belum ada unggahan yang tersedia.');
    }catch(error){message(error.message);}finally{btn.disabled=false;}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const mediaId=form.elements.mediaId.value.trim();
    if(item.tracking && item.tracking.mediaId!==mediaId && !confirm('Ganti unggahan dan mulai riwayat baru untuk konten ini?'))return;
    const btn=e.submitter;btn.disabled=true;message('Menyinkronkan…');
    try{await api('/api/social/sync','POST',{id:item.id,mediaId});await refresh();editor.close();notify('Metrik platform tersimpan.');}
    catch(error){message(error.message);}finally{btn.disabled=false;}
  };
  editor.showModal();
}
const clockFormat=new Intl.DateTimeFormat('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23',timeZone:'Asia/Jakarta'});
let lastMinute=-1,videoJob,downloadUrl;
function scheduleWarnings(now){
  const day=new Date(now+7*3600000).toISOString().slice(0,10);
  const rows=[];
  for(const [group,items,done] of [['content',db.content,'Tayang'],['marketing',db.marketing,'Selesai']]){
    for(const item of items){
      if(item.status===done)continue;
      const days=(Date.parse(item.date)-Date.parse(day))/86400000;
      if(!Number.isFinite(days)||days>3)continue;
      const late=days<0 || (days===0 && item.time && Date.parse(item.date+'T'+item.time+':00+07:00')<now);
      rows.push({group,item,label:late?'Terlewat':days===0?'Hari ini':'H−'+days,late});
    }
  }
  return rows.sort((a,b)=>a.item.date.localeCompare(b.item.date)||String(a.item.time||'').localeCompare(String(b.item.time||'')));
}
function reminderRows(rows){
  return table(['Peringatan','Jadwal WIB','Jenis','Pekerjaan'],rows.map(({group,item,label,late})=>[
    `<strong class="${late?'warn-late':'warn-soon'}">${label}</strong>`,text(item.date+' '+(item.time||'')),group==='content'?'Konten':'Kampanye',action(group,item.id,item.title)
  ]),'Tidak ada jadwal yang terlewat atau jatuh tempo dalam tiga hari ke depan.');
}
function reminderPage(){
  return heading('Pengingat jadwal','Jadwal aktif mulai H−3. Konten yang sudah tayang dan kampanye selesai keluar dari daftar.')+'<section class="panel" id="reminder-table">'+reminderRows(scheduleWarnings(Date.now()))+'</section>';
}
function tickClock(force=false){
  const now=Date.now();
  document.querySelector('#wib-clock').textContent=clockFormat.format(now)+' WIB';
  if(!db || (!force && lastMinute===Math.floor(now/60000)))return;
  lastMinute=Math.floor(now/60000);
  const rows=scheduleWarnings(now),late=rows.filter(r=>r.late).length;
  const link=document.querySelector('#deadline-count');
  link.textContent=rows.length?`${late} terlewat · ${rows.length-late} mendekati jadwal`:'Jadwal aman';
  link.classList.toggle('warn-late',late>0);
  const slot=document.querySelector('#reminder-table');if(slot)slot.innerHTML=reminderRows(rows);
}
setInterval(tickClock,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)tickClock(true);});
function marketingDesk(){
  const tools=[
    ['video','Studio video','Edit video, kelola proyek, dan siapkan materi untuk review.','video'],
    ['vloggers','Database vlogger travel','Kelola kreator, kontak, dan tindak lanjut outreach.','tasks'],
    ['engagement','Evaluasi interaksi','Hitung persentase interaksi terhadap tayangan.','bars'],
    ['utm','Tautan kampanye','Tandai sumber kunjungan dengan parameter UTM.','link'],
    ['iklan','Kalkulator hasil iklan','Hitung ROAS dan biaya per pesanan.','bars']
  ];
  const headTools=assignable()?[['margin','Margin promo','Hitung laba per varian dan simpan harga per bulan.','bars'],['sales','Ringkasan hasil kampanye','Tinjau omzet dan biaya dari laporan konten dengan data lengkap.','bars']]:[];
  const selected=[...tools,...headTools].find(([slug])=>'#tools/'+slug===location.hash);
  const menu=tools=>`<nav class="panel tool-list" aria-label="Daftar alat">${tools.map(([slug,title,description,glyph])=>
      `<a href="#tools/${slug}">${icon(glyph)}<span><strong>${title}</strong><small>${description}</small></span>${icon('right')}</a>`).join('')}</nav>`;
  if(!selected)return heading('Tools marketing','Pilih alat untuk pekerjaan Anda.')+menu(tools)+(headTools.length?'<h2>Head of Sales Marketing</h2>'+menu(headTools):'');
  const header=`<a class="tool-back" href="#tools">${icon('left')} Semua alat</a>`+heading(selected[1],selected[2]);
  if(['sales','vloggers','margin'].includes(selected[0])){
    const slug=selected[0];queueMicrotask(()=>loadMarketingData(slug));
    return header+'<section class="panel desk-tool" id="marketing-data" role="region">Memuat data…</section>';
  }
  if(selected[0]==='engagement')return header+'<form class="panel desk-tool" id="engagement-form"><label class="form-field">Tayangan<input name="views" type="number" min="1" required></label><label class="form-field">Total interaksi<input name="actions" type="number" min="0" required></label><button class="button">Hitung</button><output></output></form>';
  if(selected[0]==='utm')return header+utmBuilder(true);
  if(selected[0]==='video')return header+`<details class="panel desk-tool studio-editor"><summary>Editor dasar</summary><p>Susun highlight dari video mentah. Tambahkan referensi untuk mengikuti ritme potongan dan rasio layarnya. Gambar dipotong dari tengah dan audio berasal dari video mentah.</p>
  <form id="highlight-form"><label class="form-field">Video mentah<input name="clip" type="file" accept="video/*" required></label><label class="form-field">Referensi (opsional)<input name="reference" type="file" accept="video/*"></label><label class="form-field">Durasi maksimal<select name="duration"><option value="15">15 detik</option><option value="30">30 detik</option></select></label>
  <button class="button primary">Buat highlight</button><button type="button" class="button" data-cancel-video hidden>Batalkan</button></form>
  <p id="video-progress" role="status"></p><div id="video-output"></div></details>
  ${db.demo?'':'<div id="video-production-mount"><p class="empty" role="status">Memuat ruang produksi…</p></div>'}
  `;
  return header+`<section class="panel desk-tool"><p>Gunakan angka dari periode dan kampanye yang sama.</p><form id="ads-calc">
  ${[['spend','Biaya iklan (Rp)'],['revenue','Omzet dari iklan (Rp)'],['orders','Pesanan dari iklan']].map(([k,l])=>`<label class="form-field">${l}<input type="number" min="${k==='spend'?1:0}" step="1" required name="${k}"></label>`).join('')}
  <button class="button">Hitung</button></form><output id="ads-result" aria-live="polite"></output></section>`;
}
let vloggerGroup='creators';
const groupNames={creators:'Kreator',outreach:'Log outreach',contacts:'Kontak & tim'};
async function loadMarketingData(slug){
  const slot=document.querySelector('#marketing-data');
  if(!slot || location.hash!=='#tools/'+slug)return;
  if(db.demo){slot.textContent='Buka versi server dan masuk dengan akun tim untuk memakai alat ini.';return;}
  try{
    if(slug==='margin'){const {openPromo}=await import('/promo.js');await openPromo(slot,api,esc);return;}
    if(slug==='sales'){
      const r=await api('/api/head-sales');
      const rp=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n);
      slot.innerHTML=r.count?`<p>${r.count} laporan dengan omzet dan biaya iklan.</p><dl><dt>Omzet</dt><dd>${rp(r.revenue)}</dd><dt>Biaya iklan</dt><dd>${rp(r.spend)}</dd><dt>ROAS gabungan</dt><dd>${r.spend?(r.revenue/r.spend).toFixed(2)+'×':'—'}</dd></dl>`:'Belum ada laporan dengan omzet dan biaya iklan.';return;
    }
    const view=await api('/api/vloggers');if(!slot.isConnected)return;
    const draw=()=>{
      const group=vloggerGroup,fields=view.fields[group],rows=view.tables?.[group]??[];
      slot.innerHTML=(assignable()?`<details><summary>Izin pengelolaan</summary><label><input type="checkbox" data-permission ${view.authorized?'checked':''}> Izinkan Reva menambah dan mengedit data</label></details>`:'')+
        (!view.tables?(assignable()?'<form id="import-vloggers"><label class="form-field">Aktifkan database dengan file Excel asli<input type="file" name="book" accept=".xlsx" required></label><button class="button">Impor database</button></form>':'Database menunggu impor oleh Vanza.'):`<div class="chat-actions">${Object.entries(groupNames).map(([k,n])=>`<button class="button" data-group="${k}" aria-pressed="${group===k}">${n}</button>`).join('')}</div><h2>${groupNames[group]} · ${rows.length}</h2>${view.edit?'<button class="button" data-add>Tambah baris</button>':''}<div class="vlogger-scroll"><table><thead><tr>${view.edit?'<th>Aksi</th>':''}${fields.map(f=>'<th>'+esc(f)+'</th>').join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${view.edit?`<td><button class="button" data-row="${esc(row.id)}">Edit</button></td>`:''}${row.cells.map((v,i)=>'<td>'+esc(group==='creators' && i===15 && v!==''?(Number(v)*100).toLocaleString('id-ID',{maximumFractionDigits:2})+'%':v||'—')+'</td>').join('')}</tr>`).join('')}</tbody></table></div>`);
    };
    draw();
    async function save(payload){
      const updated=await api('/api/vloggers','POST',payload);
      if(slot.isConnected){Object.assign(view,updated);draw();notify('Tersimpan.');}
    }
    slot.onchange=async e=>{if(e.target.matches('[data-permission]'))try{await save({action:'permission',allow:e.target.checked});}catch(err){draw();notify(err.message);}};
    slot.onclick=e=>{
      const btn=e.target.closest('button');if(!btn)return;
      if(btn.dataset.group){vloggerGroup=btn.dataset.group;draw();return;}
      if(btn.hasAttribute('data-cancel-row')){draw();return;}
      if(!btn.hasAttribute('data-add')&&!btn.dataset.row)return;
      const group=vloggerGroup,row=view.tables[group].find(r=>r.id===btn.dataset.row);
      slot.innerHTML=`<form id="vlogger-row" data-id="${esc(row?.id||'')}" data-version="${row?.version||0}"><h2>${row?'Edit':'Tambah'} · ${groupNames[group]}</h2><div class="vlogger-fields">${view.fields[group].map((f,i)=>`<label class="form-field">${esc(f)}<input name="c${i}" maxlength="2000" ${group==='creators' && [0,10,11,12,15,17].includes(i)?'readonly':''} value="${esc(row?.cells[i]||'')}"></label>`).join('')}</div><button class="button primary">Simpan</button><button type="button" class="button" data-cancel-row>Batal</button></form>`;
    };
    slot.onsubmit=async e=>{
      e.preventDefault();const form=e.target,btn=form.querySelector('button');btn.disabled=true;
      try{
        if(form.id==='import-vloggers'){
          const file=form.elements.book.files[0];
          const {readVloggers}=await import('/vlogger-xlsx.js');
          await save({action:'import',tables:await readVloggers(file,view.fields)});
        }else{
          const group=vloggerGroup;
          await save({group,id:form.dataset.id,version:Number(form.dataset.version),cells:view.fields[group].map((_,i)=>form.elements['c'+i].value.trim())});
        }
      }catch(err){notify(err.message);}finally{btn.disabled=false;}
    };
  }catch(err){slot.textContent=err.message;}
}

async function runHighlight(form){
  if(videoJob)return;
  const job=videoJob=new AbortController(),values=new FormData(form);
  const button=form.querySelector('button'),cancel=form.querySelector('[data-cancel-video]'),progress=document.querySelector('#video-progress'),out=document.querySelector('#video-output');
  button.disabled=true;cancel.hidden=false;out.replaceChildren();
  if(downloadUrl){URL.revokeObjectURL(downloadUrl);downloadUrl=null;}
  try{
    const {blob,cuts,ext}=await createHighlight(values.get('clip'),Number(values.get('duration')),msg=>progress.textContent=msg,job.signal,values.get('reference'));
    if(!form.isConnected)return;
    downloadUrl=URL.createObjectURL(blob);
    progress.textContent=cuts+' potongan siap ditinjau.';
    out.innerHTML=`<video controls playsinline src="${downloadUrl}"></video><a class="button primary" href="${downloadUrl}" download="Marketingku-highlight.${ext}">Unduh video</a>`;
  }catch(error){progress.textContent=job.signal.aborted?'Ekspor dibatalkan.':error.message;}
  finally{if(videoJob===job)videoJob=null;button.disabled=false;cancel.hidden=true;}
}
function clearVideoTool(){
  videoJob?.abort();if(downloadUrl){URL.revokeObjectURL(downloadUrl);downloadUrl=null;}
}

let shaylaTurns=[],shaylaBusy=false,shaylaEpoch=0;
const chatTime=new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Jakarta'});
function formatReplyInline(line){
  const tokens=/\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|`([^`\n]+)`/g;
  let html='',start=0;
  for(const match of line.matchAll(tokens)){
    html+=esc(line.slice(start,match.index));
    if(match[1])html+='<strong>'+esc(match[1])+'</strong>';
    else if(match[4])html+='<code>'+esc(match[4])+'</code>';
    else html+='<a href="'+esc(match[3])+'" target="_blank" rel="noopener noreferrer">'+esc(match[2])+'</a>';
    start=match.index+match[0].length;
  }
  return html+esc(line.slice(start));
}
function formatReply(content){
  const parts=[];
  let list='',paragraph=[];
  function flush(){
    if(paragraph.length){parts.push('<p>'+paragraph.join('<br>')+'</p>');paragraph=[];}
    if(list){parts.push('</'+list+'>');list='';}
  }
  for(const raw of content.split(/\r?\n/)){
    const line=raw.trim();
    if(!line || /^(?:---+|\*\*\*+)$/.test(line)){flush();continue;}
    const item=/^(?:(\d{1,3})[.)]|[-*•])\s+(.+)$/.exec(line);
    if(item){
      const tag=item[1]?'ol':'ul';
      if(list!==tag){flush();parts.push(tag==='ol'?'<ol start="'+Number(item[1])+'">':'<ul>');list=tag;}
      parts.push('<li>'+formatReplyInline(item[2])+'</li>');continue;
    }
    if(list)flush();
    const title=/^#{1,6}\s+(.+)$/.exec(line);
    if(title){flush();parts.push('<h3>'+formatReplyInline(title[1])+'</h3>');}
    else paragraph.push(formatReplyInline(line));
  }
  flush();return '<div class="reply-body">'+parts.join('')+'</div>';
}
function chatMessages(){
  return shaylaTurns.map(t=>`<article class="chat-turn ${t.role}"><strong>${t.role==='user'?'Anda':'Shayla · Assistant Marketing'}</strong>${t.role==='user'?'<p>'+esc(t.content)+'</p>':formatReply(t.content)}${t.links?.length?`<ul class="web-sources" aria-label="Sumber web">${t.links.filter(link=>/^https?:\/\//i.test(link.url)).map(link=>`<li><a target="_blank" rel="noopener noreferrer" href="${esc(link.url)}">${esc(link.title)}</a></li>`).join('')}</ul>`:''}${t.taskId?'<a class="text-link" href="#tugas">Lihat daftar tugas</a>':''}<time datetime="${t.at}">${chatTime.format(new Date(t.at))} WIB</time></article>`).join('')+(shaylaBusy?'<p class="waiting-response" role="status">Shayla sedang menjawab…</p>':'');
}
function chatPanel(){
  return `<section class="panel shayla-chat"><p class="chat-provider">Assistant Marketing</p><div class="chat-actions">${['Bandingkan performa 7 hari','Bandingkan performa 30 hari','Riset konten koper','Rekomendasikan konten berikutnya',assignable()?'Bantu buat tugas untuk Reva':'Bantu perbarui status tugas'].map(q=>`<button class="button" data-ask-shayla="${q}">${q}</button>`).join('')}<button class="button" data-show-archive>Arsip saya</button><button class="button" data-clear-shayla>Hapus riwayat</button></div>
    <div class="shayla-log" role="log" aria-live="polite">${chatMessages()}</div><form class="shayla-form">${db?.demo?'':'<label class="web-toggle"><input type="checkbox" name="web"> Cari di web</label>'}<label class="form-field">Pesan untuk Shayla<input name="prompt" maxlength="2400" required autocomplete="off" placeholder="Tanya Shayla…"></label><button class="button primary" ${shaylaBusy?'disabled':''}>Kirim</button></form></section>`;
}

async function openArchive(){
  const body=document.querySelector('#chat-float-body');
  body.innerHTML='<section class="archive"><button class="button" data-back-chat>Kembali ke chat</button><h2>Arsip pesan saya</h2><div data-archive-list role="status">Memuat pesan…</div></section>';
  const slot=body.querySelector('[data-archive-list]');
  try{
    const {messages}=await api('/api/shayla/archive');
    if(!slot.isConnected)return;
    slot.innerHTML=messages.length?`<p>Hingga 200 pesan terakhir dari akun Anda.</p><button class="button" data-delete-archive>Hapus semua arsip</button>`+
      messages.map(row=>`<article><time>${chatTime.format(new Date(row.at))} WIB</time><p>${esc(row.content)}</p></article>`).join(''):'Belum ada pesan yang diarsipkan.';
  }catch(error){if(error.status===401)showLogin();else slot.textContent=error.message;}
}
function updateChat(){
  for(const panel of document.querySelectorAll('.shayla-chat')){
    const log=panel.querySelector('.shayla-log');
    log.innerHTML=chatMessages();log.scrollTop=log.scrollHeight;
    panel.querySelector('.shayla-form button').disabled=shaylaBusy;
    panel.querySelector('[data-clear-shayla]').disabled=!shaylaTurns.length;
  }
}
async function askShayla(message,web=false){
  if(!message||shaylaBusy)return;
  const epoch=shaylaEpoch;
  shaylaBusy=true;shaylaTurns.push({at:new Date().toISOString(),role:'user',content:message});
  shaylaTurns=shaylaTurns.slice(-50);updateChat();
  try{
    const messages=[];
    const sources=['OpenAI','Gateway tim','Ruang kerja'];
    for(let i=1;i<shaylaTurns.length-1;i++){
      const response=shaylaTurns[i],question=shaylaTurns[i-1];
      if(sources.includes(response.source) && question.role==='user')messages.push({role:'user',content:question.content},{role:'assistant',content:response.content.slice(0,2400)});
    }
    messages.splice(0,Math.max(0,messages.length-8));messages.push({role:'user',content:message});
    let result=await api('/api/shayla','POST',{requestId:crypto.randomUUID(),messages:web?messages.slice(-1):messages,web});
    if(epoch!==shaylaEpoch)return;
    if(epoch===shaylaEpoch)shaylaTurns.push({at:new Date().toISOString(),role:'assistant',content:result.text,source:result.source,links:result.links,taskId:result.taskId});
    if(result.taskId && epoch===shaylaEpoch)await refresh();
  }catch(error){
    if(epoch!==shaylaEpoch)return;
    if(error.status===401)showLogin();else shaylaTurns.push({at:new Date().toISOString(),role:'assistant',content:error.message,source:'Status layanan'});
  }finally{if(epoch===shaylaEpoch){shaylaBusy=false;updateChat();}}
}
function clearChat(){shaylaEpoch++;shaylaBusy=false;shaylaTurns=[];updateChat();}

function dashboard() {
  const upcoming = sorted(db.content,'date').filter(i=>i.status!=='Tayang');
  const deadlines = sorted(db.tasks,'due').filter(i=>i.status!=='Selesai');
  const analytics = projectStats();
  return heading('Dashboard Konten','Ruang kerja tim marketing Metaverse Koper.',editable()?button('Konten baru','content'):`<a class="button primary" href="#vip">${icon('spark')} Laporan VIP</a>`) +
    `<section class="workspace-banner" aria-labelledby="banner-title"><div class="banner-copy"><small>Metaverse Koper</small><h2 id="banner-title">Ruang kerja marketing</h2><p>Marketingku menyatukan riset, jadwal konten, penugasan, dan laporan kampanye. Tim bisa melihat siapa yang mengerjakan setiap brief, kapan konten harus tayang, dan bagaimana hasilnya setelah terbit.</p><a class="button" href="#tracker">Buka tracker konten ${icon('right')}</a></div><div class="collection-photo" role="img" aria-label="Empat koper Metaverse berwarna navy, hitam, abu-abu, dan merah muda"></div></section>
     <nav class="workflow-links" aria-label="Alur kerja marketing">${[['feed','Riset kompetitor'],['kalender','Jadwal konten'],['tugas','Penugasan'],['tools','Tools marketing'],['tracker','Progres konten'],['performa','Evaluasi hasil'],['pengingat','Pengingat']].map(([route,label])=>`<a href="#${route}">${icon(pages[route].icon)}<span>${label}</span></a>`).join('')}</nav>
     ${recommendationPanel()}<section class="stats" aria-label="Ringkasan">
       ${stat('Rencana konten',number.format(db.content.length),'Seluruh konten terdaftar','calendar')}
       ${stat('Dalam produksi',number.format(db.content.filter(i=>['Produksi','Review'].includes(i.status)).length),'Produksi dan review','video','violet')}
       ${stat('Tugas aktif',number.format(deadlines.length),'Menunggu atau dikerjakan','tasks','amber')}
       ${stat('Pesanan tercatat',analytics.orders==null?'—':number.format(analytics.orders),analytics.count ? `${analytics.count} konten dengan laporan` : 'Belum ada laporan aktual','box','teal')}
     </section>
     <div class="grid"><section class="panel">${panelHead('Agenda konten','Jadwal tayang terdekat','kalender','Kalender')}
       ${table(['Konten','Platform','Tanggal','Status'],contentRows(upcoming.slice(0,5),true),'Belum ada konten yang menunggu tayang.')}
     </section><section class="panel">${panelHead('Tenggat produksi','Tugas yang masih aktif','tugas','Semua tugas')}
       ${deadlines.length ? deadlines.slice(0,5).map(i=>{const [day,name]=briefDate.format(dateObj(i.due)).split(' ');return `<div class="deadline"><div class="date-box"><strong>${day}</strong><small>${name}</small></div><div>${action('tasks',i.id,i.title)}<span class="subline">${text(i.owner)} · ${text(i.status)}</span></div></div>`;}).join('') : '<p class="empty">Semua tugas sudah selesai.</p>'}
     </section></div>`;
}
function options(values,current,placeholder='') {
  return (placeholder ? `<option value="">${placeholder}</option>` : '')+values.map(value=>{
    const [id,label] = Array.isArray(value) ? value : [value,value];
    return `<option value="${esc(id)}"${id===current?' selected':''}>${esc(label)}</option>`;
  }).join('');
}
function calendarItems() {
  return sorted(db.content,'date').filter(i=>i.date.startsWith(month) && (!filter.channel || filter.channel===i.channel) && (!filter.status || filter.status===i.status) && (!filter.pillar || filter.pillar===i.pillar) && (!filter.query || i.title.toLowerCase().includes(filter.query.toLowerCase())));
}
function calendarView(entries) {
  if (tableMode) return table(['Konten','Platform','Tanggal','Status','PIC','KPI utama'],contentRows(entries),'Tidak ada konten yang cocok pada bulan ini.');
  const first=dateObj(month+'-01');
  const offset=(first.getUTCDay()+6)%7;
  const count = new Date(Date.UTC(first.getUTCFullYear(),first.getUTCMonth()+1,0)).getUTCDate();
  const cells = [];
  for (let index=0;index<Math.ceil((offset+count)/7)*7;index++) {
    const day=index-offset+1;
    if(day<1 || day>count) { cells.push('<div class="cal-day off" aria-hidden="true"></div>'); continue; }
    const matches=entries.filter(i=>Number(i.date.slice(-2))===day);
    cells.push(`<div class="cal-day"><strong>${day}</strong>${matches.map(i=>`<button class="cal-item" data-edit="content" data-id="${esc(i.id)}" title="${esc(i.channel)} · ${esc(i.title)}">${i.time?`<time>${esc(i.time)}</time> `:' '}${esc(i.title)}</button>`).join('')}</div>`);
  }
  return '<div class="calendar-scroll"><div class="calendar">'+['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(day=>`<div class="cal-label">${day}</div>`).join('')+cells.join('')+'</div></div>';
}
function calendar() {
  return heading('Kalender Konten',pages.kalender.description,button('Konten baru','content'))+
    `<section class="panel"><div class="toolbar">
      <button class="button icon" data-month="-1" aria-label="Bulan sebelumnya">${icon('left')}</button>
      <strong>${monthName.format(dateObj(month+'-01'))}</strong>
      <button class="button icon" data-month="1" aria-label="Bulan berikutnya">${icon('right')}</button>
      <select id="channel-filter" aria-label="Filter platform">${options(channels,filter.channel,'Semua platform')}</select>
      <select id="status-filter" aria-label="Filter status">${options(stages,filter.status,'Semua status')}</select>
      <select id="pillar-filter" aria-label="Filter pilar">${options(pillars,filter.pillar,'Semua pilar')}</select>
      <input id="query-filter" type="search" placeholder="Cari konten" aria-label="Cari konten" value="${esc(filter.query)}">
      <span class="spacer"></span><button class="button" data-layout>${tableMode?'Lihat kalender':'Lihat daftar'}</button>
    </div><div id="calendar-results">${calendarView(calendarItems())}</div></section>`;
}
const sources = {
  google:{name:'Google Trends',region:'Indonesia',url:'https://trends.google.com/trending?geo=ID'},
  youtube:{name:'YouTube',region:'Indonesia',url:'https://www.youtube.com/feed/charts'},

};
let researchTab = 'social';
let trendSource = 'google';
let trendQuery = '';
let trendGroups;
let trendLoading = false;
let trendError = '';
let tiktokVideo;
let tiktokMessage = '';
let tiktokUrl = '';
let tiktokBusy = false;

async function loadTrends() {
  if (trendLoading || db?.demo) return;
  trendLoading = true;
  trendError = '';
  if (db && page()==='riset') render();
  try {
    trendGroups = await api('/api/trends');
  } catch (error) {
    if (error.status===401) { showLogin(); return; }
    trendError = 'Gagal mengambil daftar tren. Periksa koneksi lalu coba lagi.';
  } finally {
    trendLoading = false;
    if (db && page()==='riset') render();
  }
}

function trendList() {
  const source = sources[trendSource];
  const group = trendGroups?.find(item=>item.id===trendSource);
  if (!group) return '<p class="empty" role="status">'+(trendLoading?'Mengambil data dari sumber…':esc(trendError || 'Data belum dimuat.'))+'</p>';
  const items = group.items.map((item,index)=>({item,index})).filter(({item})=>(item.title+' '+item.detail).toLocaleLowerCase('id').includes(trendQuery.toLocaleLowerCase('id')));
  const info = group.fetchedAt ? 'Diambil '+completedDate(group.fetchedAt) : '';
  return `<div class="feed-meta"><strong>${source.name} · ${source.region}</strong><span>${esc(info)}</span></div>
    ${group.message?'<p class="feed-notice" role="status">'+esc(group.message)+'</p>':''}
    ${items.length ? '<ol class="trend-list">'+items.map(({item,index})=>{
      const saved = db.research.find(r=>r.source===item.url);
      return `<li><span class="trend-rank">${index+1}</span><div><a class="trend-title" target="_blank" rel="noopener noreferrer" href="${esc(item.url)}">${esc(item.title)}</a><div class="subline">${esc(item.detail)}</div></div>
        ${saved?action('research',saved.id,'Lihat riset'):editable()?`<button type="button" class="button" data-trend-index="${index}">Jadikan riset</button>`:''}</li>`;
    }).join('')+'</ol>': ['ready','stale'].includes(group.status)?'<p class="empty">'+(trendQuery?'Tidak ada judul yang cocok.':'Sumber belum menampilkan topik.')+'</p>':''}`;
}

function tiktokPanel() {
  return `<aside class="panel reference-panel"><div class="reference-type">TikTok</div><h2>Referensi video</h2>
    <p>Telusuri hashtag di Creative Center, pilih Indonesia, lalu tempel tautan video yang ingin dibahas.</p>
    <a class="text-link" href="https://ads.tiktok.com/business/creativecenter/inspiration/popular/hashtag/pc/en" target="_blank" rel="noopener noreferrer">Buka Creative Center ${icon('right')}</a>
    <form id="tiktok-import"><label class="form-field"><span>URL video TikTok</span><input type="url" required name="url" value="${esc(tiktokUrl)}" placeholder="https://www.tiktok.com/@…/video/…"></label><button class="button" ${tiktokBusy?'disabled':''}>${tiktokBusy?'Mengambil video…':'Ambil referensi'}</button></form>
    <div aria-live="polite">${tiktokMessage?'<p class="feed-notice">'+esc(tiktokMessage)+'</p>':''}
    ${tiktokVideo?`<div class="video-reference"><a class="trend-title" target="_blank" rel="noopener noreferrer" href="${esc(tiktokVideo.url)}">${esc(tiktokVideo.title)}</a><p>Kreator · ${esc(tiktokVideo.detail)}</p>${editable()?'<button class="button" data-tiktok-save>Jadikan riset</button>':''}</div>`:''}</div></aside>`;
}

function playerUrl(raw,platform){
  let link;
  try{link=new URL(raw);}catch{return '';}
  if(link.protocol!=='https:' || link.port || link.username || link.password)return '';
  if(['www.tiktok.com','tiktok.com','m.tiktok.com'].includes(link.hostname)){
    const id=/^\/@[\w.-]+\/video\/(\d{5,24})\/?$/.exec(link.pathname)?.[1];
    return id?'https://www.tiktok.com/player/v1/'+id+'?autoplay=1&muted=1':'';
  }
  const id=/^\/videos\/watch\/([a-f0-9-]{36})$/i.exec(link.pathname)?.[1];
  return platform==='PeerTube' && id?link.origin+'/videos/embed/'+id+'?autoplay=1&muted=1':'';
}
function postGallery(post){
  const slides=post.album;
  if(!slides?.length)return '';
  return `<div class="post-album" tabindex="0" aria-label="Geser isi album">${slides.map((slide,i)=>
    `<figure>${slide.type==='VIDEO'?`<video controls playsinline preload="none" src="${esc(slide.url)}"></video>`:`<img loading="lazy" referrerpolicy="no-referrer" src="${esc(slide.url)}" alt="Foto ${i+1} dari ${slides.length}">`}<figcaption>${i+1} / ${slides.length}</figcaption></figure>`).join('')}</div>`;
}
function inlinePlayer(post,platform){
  const src=post.video||playerUrl(post.url,platform);
  if(!src)return '';
  return `<div class="inline-player" data-media="${esc(src)}" data-kind="${post.video?'video':'iframe'}" aria-label="Video ${esc(platform)}"></div>`;
}
let activePlayer=null;
let scheduledPlayer=0;
function syncPlayer(){
  scheduledPlayer=0;
  let best=null,score=0;
  if(!document.hidden && !document.querySelector('dialog[open]')){
    for(const box of document.querySelectorAll('.inline-player')){
      const rect=box.getBoundingClientRect(),rail=box.closest('.media-rail').getBoundingClientRect();
      const visible=Math.min(rect.bottom,rail.bottom,innerHeight)-Math.max(rect.top,rail.top,0);
      if(visible>score && visible>=rect.height*.45){score=visible;best=box;}
    }
  }
  if(best===activePlayer)return;
  activePlayer?.replaceChildren();
  activePlayer=best;
  if(!best)return;
  const media=document.createElement(best.dataset.kind);
  if(media.tagName==='VIDEO'){
    media.controls=true;media.muted=true;media.autoplay=true;media.playsInline=true;
  }else{
    media.title='Pemutar video';media.allow='autoplay; fullscreen; picture-in-picture';media.allowFullscreen=true;
    media.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
  }
  media.referrerPolicy='strict-origin-when-cross-origin';media.src=best.dataset.media;
  best.append(media);
}
function queuePlayer(){if(!scheduledPlayer)scheduledPlayer=requestAnimationFrame(syncPlayer);}
document.addEventListener('scroll',queuePlayer,{capture:true,passive:true});
window.addEventListener('resize',queuePlayer);
document.addEventListener('visibilitychange',syncPlayer);
new MutationObserver(queuePlayer).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});
function updateStream(slot,html){
  const old=slot.querySelector('.media-rail');
  const top=old?.scrollTop||0;
  const current=old?.querySelector('.inline-player:has(video),.inline-player:has(iframe)');
  const fragment=document.createElement('template');fragment.innerHTML=html;
  const rail=fragment.content.querySelector('.media-rail');
  if(old && rail && current && [...rail.querySelectorAll('.inline-player')].some(p=>p.dataset.media===current.dataset.media)
    && old.innerHTML.replace(/<(iframe|video)\b[^>]*>[\s\S]*?<\/\1>/gi,'')===rail.innerHTML){
    // Keep the live player mounted during a background metadata check.
    while(old.previousSibling)old.previousSibling.remove();
    while(old.nextSibling)old.nextSibling.remove();
    while(rail.previousSibling)old.before(fragment.content.firstChild);
    while(rail.nextSibling)old.after(fragment.content.lastChild);
    return false;
  }
  slot.replaceChildren(fragment.content);
  if(rail)rail.scrollTop=top;
  queuePlayer();return true;
}
function playVideo(src){
  const dialog=document.querySelector('#player-dialog');
  const frame=document.createElement('iframe');
  frame.src=src;frame.title='Pemutar video';frame.allow='autoplay; fullscreen; picture-in-picture';frame.allowFullscreen=true;
  frame.referrerPolicy='strict-origin-when-cross-origin';
  frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');
  dialog.querySelector('.player-frame').replaceChildren(frame);
  dialog.showModal();
}

const searchCache=new Map(),pendingSearches=new Map();
function searchKey(query){return JSON.stringify([query.platform,query.mode,query.keyword.trim().toLowerCase(),query.days,query.cursor||'']);}
function lastSearch(query){
  const hit=searchCache.get(searchKey(query));
  return hit && Date.now()-Date.parse(hit.fetchedAt)<300000?structuredClone(hit):null;
}
async function searchPosts(query){
  const key=searchKey(query);
  const cached=searchCache.get(key);
  if(cached && Date.now()-Date.parse(cached.fetchedAt)<45000)return structuredClone(cached);
  let pending=pendingSearches.get(key);
  if(!pending){
    pending=api('/api/social/search','POST',query).then(result=>{
      if(pendingSearches.get(key)===pending){
        if(searchCache.size>=24)searchCache.delete(searchCache.keys().next().value);
        searchCache.set(key,result);
      }
      return result;
    }).finally(()=>{if(pendingSearches.get(key)===pending)pendingSearches.delete(key);});
    pendingSearches.set(key,pending);
  }
  return structuredClone(await pending);
}
function searchLoading(platform,more=false){
  return '<p class="search-loading" role="status">'+(more?'Memuat unggahan lainnya dari ':'Mencari unggahan di ')+esc(platform)+'…</p>';
}
let typingTimer;
const feed={topic:'koper',seenPages:new Set(),platform:'TikTok',brand:'',result:null,message:'',pending:false,checked:0,generation:0};
function resetFeed(){
  Object.assign(feed,{seenPages:new Set(),result:null,message:'',pending:false,checked:0,generation:feed.generation+1});
}
function feedQuery(){
  const brand=db.competitors.find(b=>b.id===feed.brand);
  const handle=brand?.[feed.platform];
  const keyword=handle || (brand?brand.name+' koper':feed.topic);
  return {platform:feed.platform,mode:handle?'account':'keyword',keyword,days:0};
}
function sourceLink({platform,mode,keyword}){
  if(platform==='TikTok' && /^https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/\d+\/?$/.test(keyword))return keyword;
  const term=encodeURIComponent(keyword);
  if(platform==='PeerTube')return 'https://sepiasearch.org/search?search='+term;
  if(platform==='TikTok via Bluesky')return 'https://bsky.app/search?q='+encodeURIComponent(keyword+' domain:tiktok.com');
  if(platform==='X')return 'https://x.com/search?f=live&q='+term;
  if(platform==='Threads')return 'https://www.threads.com/search?q='+term;
  if(platform==='TikTok')return mode==='account'?'https://www.tiktok.com/@'+term:'https://www.tiktok.com/search?q='+term;
  return mode==='account'?'https://www.instagram.com/'+term+'/':'https://www.instagram.com/explore/tags/'+encodeURIComponent(keyword.replace(/\s+/g,''))+'/';
}
// Brand marks from Simple Icons (CC0).
const platformMarks={"TikTok": "M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z", "Instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077", "Threads": "M12.186 24h-.007c-3.581-.024-6.334-1.205-8.184-3.509C2.35 18.44 1.5 15.586 1.472 12.01v-.017c.03-3.579.879-6.43 2.525-8.482C5.845 1.205 8.6.024 12.18 0h.014c2.746.02 5.043.725 6.826 2.098 1.677 1.29 2.858 3.13 3.509 5.467l-2.04.569c-1.104-3.96-3.898-5.984-8.304-6.015-2.91.022-5.11.936-6.54 2.717C4.307 6.504 3.616 8.914 3.589 12c.027 3.086.718 5.496 2.057 7.164 1.43 1.783 3.631 2.698 6.54 2.717 2.623-.02 4.358-.631 5.8-2.045 1.647-1.613 1.618-3.593 1.09-4.798-.31-.71-.873-1.3-1.634-1.75-.192 1.352-.622 2.446-1.284 3.272-.886 1.102-2.14 1.704-3.73 1.79-1.202.065-2.361-.218-3.259-.801-1.063-.689-1.685-1.74-1.752-2.964-.065-1.19.408-2.285 1.33-3.082.88-.76 2.119-1.207 3.583-1.291a13.853 13.853 0 0 1 3.02.142c-.126-.742-.375-1.332-.75-1.757-.513-.586-1.308-.883-2.359-.89h-.029c-.844 0-1.992.232-2.721 1.32L7.734 7.847c.98-1.454 2.568-2.256 4.478-2.256h.044c3.194.02 5.097 1.975 5.287 5.388.108.046.216.094.321.142 1.49.7 2.58 1.761 3.154 3.07.797 1.82.871 4.79-1.548 7.158-1.85 1.81-4.094 2.628-7.277 2.65Zm1.003-11.69c-.242 0-.487.007-.739.021-1.836.103-2.98.946-2.916 2.143.067 1.256 1.452 1.839 2.784 1.767 1.224-.065 2.818-.543 3.086-3.71a10.5 10.5 0 0 0-2.215-.221z", "X": "M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z"};
function platformLogo(platform){
  return platformMarks[platform]?`<svg class="platform-logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${platformMarks[platform]}"/></svg>`:'';
}
function postHeader(platform,author,at){
  return `<header class="post-heading">${platformLogo(platform)}<div><strong>${esc(author?'@'+author:platform)}</strong><small>${esc(platform)}</small></div><time datetime="${esc(at)}">${completedDate(at)}</time></header>`;
}
function feedPage(){
  return heading('Pantau percakapan koper','Unggahan publik diperiksa setiap 60 detik selama halaman ini aktif. Pilih platform atau brand untuk mengganti pantauan.')+
    `<section class="direct-feed"><div class="feed-controls"><div class="feed-platforms" role="group" aria-label="Platform">${['TikTok','Instagram','Threads','X'].map(p=>`<button type="button" data-feed-platform="${p}" aria-pressed="${feed.platform===p}">${platformLogo(p)}${p}</button>`).join('')}</div>
    <select id="feed-brand" aria-label="Brand kompetitor">${options([['','Topik koper'],...db.competitors.map(b=>[b.id,b.name])],feed.brand)}</select></div>
    <form class="watch-search" id="feed-keyword"><label>Cari unggahan<input name="keyword" maxlength="80" required value="${esc(feed.topic)}"></label><button class="button primary">Cari</button></form>
    <details class="paste-video"><summary>Ambil data atau putar video TikTok</summary><form class="watch-search" id="feed-paste"><label>Tautan lengkap TikTok<input type="url" name="url" required placeholder="https://www.tiktok.com/@akun/video/…"></label><button class="button" name="action" value="read">Ambil data publik</button><button class="button">Putar video</button></form></details>
    <div id="feed-stream">${feedStream()}</div></section>`;
}
function tagTrends(rows){
  const counts=new Map();
  for(const post of rows){
    const tags=new Set((post.title.match(/#[\p{L}\p{N}_]+/gu)||[]).map(tag=>tag.toLowerCase()));
    for(const tag of tags)counts.set(tag,(counts.get(tag)||0)+1);
  }
  const repeated=[...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).slice(0,6);
  if(!repeated.length)return '';
  return `<details class="tag-trends"><summary>Hashtag berulang di feed</summary><p>Dihitung dari ${rows.length} unggahan yang dimuat.</p><ul>${repeated.map(([tag,n])=>`<li><strong>${esc(tag)}</strong> · ${n} unggahan</li>`).join('')}</ul></details>`;
}
function byPublication(a,b){return b.date-a.date || a.url.localeCompare(b.url);}
function feedStream(){
  const q=feedQuery(),r=feed.result;
  const source=`<a class="text-link" href="${esc(sourceLink(q))}" target="_blank" rel="noopener noreferrer">Buka ${q.mode==='account'?'profil':'pencarian'} di ${q.platform} ↗</a>`;
  const note=db.demo?'Buka platform untuk melihat unggahan terbaru dari versi offline.':feed.message;
  const rows=[...(r?.rows||[])].sort(byPublication);
  return `<div class="feed-source"><div><strong>${esc(q.mode==='account'?'@'+q.keyword:q.keyword)}</strong><small>${r?'Diambil '+completedDate(r.fetchedAt):'Sumber · '+q.platform}</small></div>${source}</div>
  ${q.platform==='PeerTube'?'<p class="social-caption">Video publik dari indeks Sepia Search · tanpa token.</p>':(q.platform==='TikTok' && q.mode==='keyword' && !q.keyword.startsWith('https://'))?'<p class="social-caption">Video TikTok dari indeks Bing Video. Jika detail TikTok tidak tersedia, judul memakai indeks dan waktu diperkirakan dari ID video.</p>':q.platform==='TikTok via Bluesky'?'<p class="social-caption">Tautan video TikTok yang dibagikan di Bluesky · waktu dan penulis mengacu pada postingan Bluesky.</p>':''}
  ${feed.pending?searchLoading(q.platform,feed.loadingMore):''}
  ${note?`<p role="status" class="feed-notice">${esc(note)}</p>`:''}
  <p class="social-caption">Terbaru dahulu · Diperbarui setiap menit saat Feed dibuka.</p>
  ${r && !rows.length?'<p class="empty">Belum ditemukan unggahan yang sesuai dari sumber ini.</p>':''}
  ${tagTrends(rows)}
  <div class="media-rail" tabindex="0" aria-label="Geser unggahan">${rows.map(v=>`<article class="stream-post" data-permalink="${esc(v.url)}">${postHeader(q.platform,v.author,v.publishedAt)}
  ${postGallery(v)||inlinePlayer(v,q.platform)||(v.image?`<a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer" aria-label="Buka unggahan asli"><img class="stream-photo" src="${esc(v.image)}" alt="" loading="lazy" referrerpolicy="no-referrer"></a>`:'')}
  <p>${esc(v.title)}</p><footer><span>${[['tayangan',v.views],['suka',v.likes],['komentar',v.comments]].filter(([,n])=>n!=null).map(([label,n])=>number.format(n)+' '+label).join(' · ')}</span><a href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">Lihat unggahan ↗</a></footer></article>`).join('')}</div>
  ${r?.nextCursor?`<button type="button" class="button" data-feed-more ${feed.pending?'disabled':''}>Muat unggahan berikutnya</button>`:''}
  ${db.demo?'':`<button class="button" data-feed-refresh ${feed.pending?'disabled':''}>${feed.pending?'Memuat unggahan…':'Perbarui feed'}</button>`}`;
}
function drawFeed(){
  const slot=document.querySelector('#feed-stream');
  if(!slot || !db)return;
  const anchor=[...slot.querySelectorAll('.stream-post')].find(el=>el.getBoundingClientRect().bottom>70);
  const offset=anchor?.getBoundingClientRect().top;
  updateStream(slot,feedStream());
  if(anchor && window.scrollY>100){
    const node=[...slot.querySelectorAll('.stream-post')].find(el=>el.dataset.permalink===anchor.dataset.permalink);
    if(node)window.scrollBy(0,node.getBoundingClientRect().top-offset);
  }
}
async function startFeed(force=false,more=false){
  if(!db || db.demo || page()!=='feed' || document.hidden || feed.pending || (!force && Date.now()-feed.checked<60000))return;
  const gen=feed.generation;
  feed.loadingMore=more;feed.pending=true;
  const firstPage=!more && !feed.result;
  if(firstPage)feed.result=lastSearch(feedQuery());
  drawFeed();
  const cursor=more?feed.result?.nextCursor:null;
  let extend=false;
  try{
    const result=await searchPosts({...feedQuery(),...(cursor?{cursor}:{})});
    if(gen!==feed.generation)return;
    const old=feed.result;
    if(old){
      const posts=new Map(old.rows.map(post=>[post.url,post]));
      for(const post of result.rows)posts.set(post.url,post);
      result.rows=[...posts.values()];
      if(more){
        feed.seenPages.add(cursor);
        result.fetchedAt=old.fetchedAt;
      }else if(feed.seenPages.size)result.nextCursor=old.nextCursor;
      if(feed.seenPages.has(result.nextCursor))result.nextCursor=null;
    }
    extend=firstPage && result.rows.length<8 && !!result.nextCursor;
    feed.result=result;feed.message='';
  }catch(error){
    if(gen!==feed.generation)return;
    if(error.status===401){showLogin();return;}
    feed.message=error.message;
  }finally{
    if(gen===feed.generation){feed.pending=false;feed.checked=Date.now();drawFeed();if(extend)startFeed(true,true);}
  }
}
document.addEventListener('scroll',event=>{
  const rail=event.target;
  if(rail instanceof Element && rail.matches('#social-results .media-rail') && socialPage() && socialView.data?.nextCursor && socialView.request && !socialView.pending && !socialView.error && rail.scrollTop+rail.clientHeight>=rail.scrollHeight-160){
    runSocial({...socialView.request,cursor:socialView.data.nextCursor});
  }
  if(rail instanceof Element && rail.matches('#feed-stream .media-rail')){
    if(rail.scrollTop+rail.clientHeight>=rail.scrollHeight-64 && feed.result?.nextCursor && !feed.pending && !feed.message)startFeed(true,true);
  }
},{capture:true,passive:true});
window.addEventListener('scroll',()=>{
  const more=document.querySelector('[data-feed-more]');
  if(more && !feed.message && !feed.pending && more.getBoundingClientRect().top<=innerHeight+100)startFeed(true,true);
},{passive:true});
setInterval(()=>startFeed(true),60000);
document.addEventListener('visibilitychange',()=>startFeed());

const socialView = {seenPages:new Set(),brand:'roaming',platform:'TikTok',keyword:'koper',auto:true,pending:false,request:null,data:null,error:'',generation:0};
const metricText = n => n==null?'—':number.format(n);
const compactMetrics = new Intl.NumberFormat('id-ID',{notation:'compact',maximumFractionDigits:1});
const socialPage = () => db && page()==='riset' && ['social','competitor'].includes(researchTab);
const socialBrand = () => db?.competitors?.find(v=>v.id===socialView.brand) ?? db?.competitors?.[0];
function resetSocial() {
  socialView.generation++;
  Object.assign(socialView,{request:null,data:null,error:'',pending:false,seenPages:new Set()});
}
let platformConfig;
let loadingConfig=false;
async function readPlatformConfig() {
  loadingConfig=true;
  try {platformConfig=await api('/api/social/status');}
  catch {platformConfig={unknown:true};}
  finally {
    loadingConfig=false;
    const slot=document.querySelector('#social-connections');
    if(slot)slot.innerHTML=configHelp();
  }
}
function configHelp() {
  if(db?.profile.role!=='head')return '';
  const list=(platformConfig?.connections??[]).map(([name,ready,keys])=>`<li><strong>${esc(name)}</strong> · ${!keys?'Tanpa langganan':ready?'Kredensial terpasang, belum diuji':'Opsional · belum terpasang'}<br><code>${esc(keys)}</code>
    ${keys==='TIKAPI_KEY'&&ready?'<br><button class="button" type="button" data-check-tikapi>Periksa key TikAPI</button> <output aria-live="polite"></output>':''}</li>`).join('');
  return `<details class="connection-help"><summary>Koneksi platform</summary>${list?'<ul>'+list+'</ul>':'<p>Status koneksi belum tersedia.</p>'}</details>`;
}
async function checkTikapi(button){
  const output=button.parentElement.querySelector('output');
  button.disabled=true;
  output.textContent='Memeriksa key…';
  try{
    const {status}=await api('/api/social/status','POST',{});
    output.textContent=({
      missing:'Key belum terpasang di environment ini.',
      rejected:'TikAPI menolak key. Periksa key dan izin di dashboard TikAPI.',
      inactive:'Key kedaluwarsa atau langganan TikAPI tidak aktif.',
      limited:'Kuota TikAPI tercapai. Coba setelah kuota tersedia.',
      accepted:'TikAPI menerima key lama. Feed menggunakan data publik.'
    })[status]||'TikAPI belum dapat memeriksa key. Coba lagi nanti.';
  }catch(error){output.textContent=error.message;}
  finally{button.disabled=false;}
}
function nativeSearch() {
  const s=socialView;
  const brand=socialBrand();
  const comp=researchTab==='competitor';
  const handle=comp && brand?.[s.platform];
  const keyword=comp?(brand?.name||'')+' koper':s.keyword.trim();
  if(!keyword.trim() && !handle)return '';
  const url=sourceLink({platform:s.platform,keyword:handle||keyword,mode:handle?'account':'keyword'});
  return `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Buka ${handle?'profil':'pencarian'} di ${s.platform} ${icon('right')}</a>`;
}
function utmBuilder(open=false){
  return `<details class="panel utm-panel" ${open?'open':''}><summary>Buat tautan kampanye (UTM)</summary><form id="utm-form" class="social-controls">
    ${field('url','URL tujuan','',{type:'url',required:true})}${field('source','Sumber','tiktok',{required:true})}
    ${field('medium','Medium','organic_social',{required:true})}${field('campaign','Nama kampanye','',{required:true})}
    <button class="button">Buat tautan</button></form><output id="utm-output" aria-live="polite"></output></details>`;
}
function socialResults() {
  const s=socialView;
  if(s.pending && !s.data)return searchLoading(s.platform,s.loadingMore);
  if (!s.data) {
    const isBrand=researchTab==='competitor';
    const presets=!isBrand && !s.pending && !s.error ? '<div class="query-presets">'+['koper kabin','packing liburan','bagasi pesawat'].map(q=>`<button type="button" data-preset-query="${q}">${icon('search')}${q}</button>`).join('')+'</div>' : '';
    const title=s.pending?'Mengambil unggahan…':s.error?'Pencarian belum tersedia':isBrand?'Lihat publikasi '+socialBrand().name:'Mulai dari topik perjalanan';
    const details=s.error || (s.pending?'Menunggu respons platform.':isBrand?'Pilih platform, lalu klik Tampilkan feed.':'Pilih kata kunci di bawah atau masukkan topik riset tim.');
    return `<div class="discovery-empty"><div class="discovery-icon">${icon(isBrand?'dashboard':'search')}</div><strong>${esc(title)}</strong><p role="status">${esc(details)}</p>${presets}${nativeSearch()}</div>`;
  }
  const result=s.data;
  const basis=['TikTok','PeerTube'].includes(result.platform)?'tayangan':'komentar';
  const movement=result.rows.some(v=>v.gain!=null);
  const display=result.rows.map((v,index)=>({v,index}));
  return `${s.pending?searchLoading(s.platform,s.loadingMore):''}<div class="social-summary"><strong>${esc(result.keyword)} · ${result.rows.length} unggahan</strong><span>${completedDate(result.fetchedAt)} · ${result.days?(result.days*24)+' jam terakhir':'Semua tanggal'}</span></div>
    ${s.error?'<p class="feed-notice" role="status">'+esc(s.error)+'</p>':''}
    ${result.source==='Bing Video'?'<p class="social-caption">Sumber pencarian: Bing Video. Jika detail TikTok tidak tersedia, judul memakai indeks dan waktu diperkirakan dari ID video.</p>':''}
    <p class="social-caption">${movement?'Selisih pada kartu membandingkan dua pembaruan dari sumber yang sama.':'Kenaikan terbaru tersedia setelah dua pembaruan untuk unggahan yang sama.'} Rata-rata ${basis} memakai pembagi minimal satu jam.</p>
    ${nativeSearch()}<div class="post-grid media-rail" tabindex="0" aria-label="Geser hasil riset">${display.map(({v,index})=>{
      const brief=db.research.find(r=>r.source===v.url);
      const author=v.author?'@'+v.author:result.platform;
      const details=[['Tayangan',v.views],['Suka',v.likes],['Komentar',v.comments]].filter(([,n])=>n!=null);
      const player=postGallery(v)||inlinePlayer(v,result.platform);
      const textOnly=!player&&!v.image;
      return `<article class="post-card" data-permalink="${esc(v.url)}">${postHeader(result.platform,v.author,v.publishedAt)}${player||(textOnly?'':`<a class="post-cover" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer" aria-label="Buka unggahan ${esc(author)}">
        <span class="cover-caption">${esc(v.title)}</span>${v.image?`<img src="${esc(v.image)}" loading="lazy" alt="" referrerpolicy="no-referrer">`:''}
        </a>`)}<div class="post-body">
        <p>${esc(v.title)}</p>${textOnly?`<a class="text-link" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">Buka unggahan asli</a>`:''}<div class="post-stats">${details.map(([label,n])=>`<span title="${esc(label)}"><b>${compactMetrics.format(n)}</b> ${label}</span>`).join('')}</div>
        <div class="post-rate">${v.rate==null?'Laju belum tersedia':number.format(Math.round(v.rate*10)/10)+' '+basis+'/jam'}${v.gain==null?'':`<small>${v.gain>0?'+':''}${number.format(v.gain)} ${basis} dalam ${v.minutes} menit</small>`}</div>
        ${brief?action('research',brief.id,'Lihat catatan'):editable()?`<button class="button" data-save-post="${index}">Simpan ke riset</button>`:''}</div></article>`;
    }).join('')}</div>${result.nextCursor?'<button class="button" data-next-page>Muat unggahan lainnya</button>':''}${result.rows.length?'':`<div class="empty"><p>${result.sourceCount===0?'Platform mengembalikan daftar kosong untuk pencarian ini.':result.offTopic?'Unggahan yang ditemukan belum sesuai dengan konteks koper perjalanan.':'Tautan atau waktu unggah belum dapat divalidasi.'}</p></div>`}`;
}
function socialDiscovery() {
  const competitor=researchTab==='competitor';
  const brand=socialBrand();
  const handle=brand?.[socialView.platform];
  const rail=competitor?`<aside class="panel brand-rail"><h2>Daftar brand</h2><div class="brand-strip" role="group" aria-label="Daftar kompetitor">${db.competitors.map(b=>`<button type="button" data-brand="${esc(b.id)}" aria-pressed="${b.id===brand?.id}"><span class="rail-letter" aria-hidden="true">${esc(b.name.slice(0,1))}</span><span>${esc(b.name)}</span></button>`).join('')}</div>${assignable()?'<button type="button" class="button manage-brands" data-brand-manage>Kelola brand</button>':''}</aside>`:'';
  return `<div class="${competitor?'competitor-layout':'discovery-layout'}">${rail}<section class="panel social-panel">${competitor?`<div class="brand-profile"><div class="brand-initial">${esc(brand?.name.slice(0,1))}</div><div><h2>${esc(brand?.name)}</h2><p>${handle?'@'+esc(handle)+' · Feed akun publik':'Penyebutan brand · Handle '+esc(socialView.platform)+' belum diisi'}</p></div></div>`:
      '<div class="panel-head"><div><h2>Cari tren sosial</h2><p>Bandingkan unggahan berdasarkan waktu terbit dan interaksi publik.</p></div></div>'}
      <form id="social-search" class="social-controls"><label class="form-field"><span>${platformLogo(socialView.platform)} Platform</span><select id="social-platform" aria-label="Platform pencarian">${options(['TikTok','Instagram','Threads','X'],socialView.platform)}</select></label>
      ${competitor?'':`<label class="form-field social-query"><span>${socialView.platform==='Instagram'?'Hashtag':'Kata kunci'}</span><input name="keyword" required maxlength="80" placeholder="${socialView.platform==='Instagram'?'Mis. tipskoper':'Mis. packing koper kabin'}" value="${esc(socialView.keyword)}"></label>`}
      <button class="button primary">${competitor?'Tampilkan feed':'Cari unggahan'}</button></form>
      <div class="live-tools"><label><input type="checkbox" id="social-auto" ${socialView.auto?'checked':''}> Perbarui tiap 60 detik saat tab aktif</label></div>
      <div id="social-results" aria-live="polite">${socialResults()}</div><div id="social-connections">${configHelp()}</div></section>${competitor?'':`<aside class="panel library-aside">${panelHead('Riset terakhir','Catatan kerja tim')}
    ${db.research.slice(-3).reverse().map(r=>`<div class="library-row">${tag(r.status)}${action('research',r.id,r.title)}</div>`).join('') || '<p class="empty">Belum ada catatan.</p>'}
    <button type="button" class="text-link library-open" data-research-tab="library">Buka pustaka riset ${icon('right')}</button></aside>`}</div>`;
}
async function runSocial(input) {
  const gen=++socialView.generation;
  if(!input.cursor)socialView.request=input;
  socialView.loadingMore=Boolean(input.cursor);socialView.pending=true; socialView.error='';
  const firstPage=!input.cursor && !socialView.data;
  if(firstPage)socialView.data=lastSearch(input);
  let extend=false;
  const draw=()=>{const el=document.querySelector('#social-results');if(el && gen===socialView.generation)updateStream(el,socialResults());};
  draw();
  try {
    const result=await searchPosts(input);
    if(gen===socialView.generation) {
      const old=socialView.data;
      if(!firstPage && !input.cursor && old && old.fetchedAt===result.fetchedAt)return;
      if(old){
        const minutes=(Date.parse(result.fetchedAt)-Date.parse(old.fetchedAt))/60000;
        const metric=['TikTok','PeerTube'].includes(result.platform)?'views':'comments';
        const previous=new Map(old.rows.map(row=>[row.url,row]));
        for(const row of result.rows){
          const before=previous.get(row.url);
          if(minutes>=0.9 && before?.[metric]!=null && row[metric]!=null){
            row.gain=row[metric]-before[metric];row.minutes=Math.round(minutes);
          }
        }
      }
      if(old){
        const posts=new Map(old.rows.map(v=>[v.url,v]));
        for(const post of result.rows)posts.set(post.url,post);
        result.rows=[...posts.values()];
        if(input.cursor){socialView.seenPages.add(input.cursor);result.fetchedAt=old.fetchedAt;}
        else if(socialView.seenPages.size)result.nextCursor=old.nextCursor;
        if(socialView.seenPages.has(result.nextCursor))result.nextCursor=null;
      }
      result.rows.sort(byPublication);
      extend=firstPage && result.rows.length<8 && !!result.nextCursor;
      socialView.data=result;
    }
  } catch(error) {
    if(gen!==socialView.generation)return;
    if(error.status===401) {resetSocial();showLogin();return;}
    socialView.error=error.message;
    if(error.status===503 && socialView.auto) socialView.error+=' Pencarian akan dicoba lagi otomatis selama tab ini aktif.';
    if([400,403,429].includes(error.status)) {socialView.request=null;socialView.error+=' Klik lagi untuk mencoba setelah masalah teratasi.';}
  } finally {if(gen===socialView.generation){socialView.pending=false;draw();if(extend && socialPage())runSocial({...input,cursor:socialView.data.nextCursor});}}
}
setInterval(()=>{
  if (socialPage() && !document.hidden && !editor.open && socialView.auto && !socialView.pending && socialView.request) runSocial(socialView.request);
},60000);
function manageBrand() {
  const brand=socialBrand();
  editor.innerHTML=`<form><div class="dialog-head"><h2>Kelola brand kompetitor</h2></div><fieldset class="dialog-fields">
    ${field('name','Nama brand',brand?.name,{required:true})}${field('TikTok','Handle TikTok',brand?.TikTok)}${field('Instagram','Handle Instagram',brand?.Instagram)}
    <p class="dialog-note">Untuk menambahkan brand, isi nama baru beserta handle yang sudah diperiksa.</p></fieldset>
    <div class="dialog-footer"><span role="alert"></span><button type="button" class="button" data-cancel>Batal</button><button class="button primary">Simpan brand</button></div></form>`;
  editor.querySelector('[data-cancel]').onclick=()=>editor.close();
  editor.querySelector('form').onsubmit=async e=>{
    e.preventDefault();
    const btn=e.submitter;btn.disabled=true;
    try {const row=await api('/api/competitors','POST',Object.fromEntries(new FormData(e.target)));socialView.brand=row.id;resetSocial();await refresh();editor.close();}
    catch(error){editor.querySelector('[role=alert]').textContent=error.message;}finally{btn.disabled=false;}
  };
  editor.showModal();
}
app.addEventListener('error',e=>{if(e.target.matches?.('.post-cover img'))e.target.remove();},true);
function research() {
  const offline = Boolean(db.demo);
  const showFeed = researchTab==='tren' && !offline;
  const activeClass = value => value?' aria-pressed="true"':' aria-pressed="false"';
  const note = !offline && ['social','competitor'].includes(researchTab) ? 'Telusuri unggahan, bandingkan respons audiens, lalu simpan referensi untuk brief tim.' : showFeed ? 'Pilih topik, periksa sumbernya, lalu uji sudut konten untuk calon pembeli koper.' : 'Kumpulan sumber dan hipotesis tim sebelum masuk ke kalender produksi.';
  const tabs = offline?'':`<div class="research-tabs" role="group" aria-label="Tampilan riset">
    <button data-research-tab="social"${activeClass(researchTab==='social')}>Cari tren</button><button data-research-tab="competitor"${activeClass(researchTab==='competitor')}>Feed kompetitor</button><button data-research-tab="tren"${activeClass(showFeed)}>Pantau tren</button><button data-research-tab="library"${activeClass(researchTab==='library')}>Riset tersimpan (${db.research.length})</button></div>`;
  const top = heading('Riset Konten',note,button('Riset baru','research'))+tabs;
  if (!offline && ['social','competitor'].includes(researchTab)) return top+socialDiscovery();
  if (!showFeed) return top+(offline?'<p class="feed-notice">Pantau tren tersedia di aplikasi server.</p>':'')+
    `<div class="research-grid">${[...db.research].reverse().map(i=>`<article class="panel research-card">${tag(i.status)}${action('research',i.id,i.title)}<p>${text(i.angle || i.notes,'Belum ada catatan.')}</p><span class="subline">${text(i.channel)} · ${db.content.filter(c=>c.researchId===i.id).length} konten terkait</span>${/^https?:\/\//i.test(i.source) ? `<a href="${esc(i.source)}" class="text-link" target="_blank" rel="noopener noreferrer">Buka sumber ${icon('right')}</a>` : ''}</article>`).join('')||'<p class="empty">Belum ada riset.</p>'}</div>`;
  return top+`<section class="watch-sources panel"><h2>Pantau unggahan tentang koper</h2><div>${['Threads','X','TikTok'].map(p=>`<button class="button" data-watch="${p}">${p}</button>`).join('')}</div></section><div class="research-layout"><section class="panel feed-panel"><div class="panel-head"><div><h2>Topik populer</h2><p>Urutan mengikuti masing-masing sumber.</p></div>
    <button class="button" data-refresh-trends ${trendLoading?'disabled':''}>${trendLoading?'Memuat…':'Perbarui'}</button></div>
    <div class="feed-controls"><label class="form-field"><span>Sumber</span><select id="trend-source" aria-label="Sumber">${options(Object.keys(sources).map(id=>[id,sources[id].name+' · '+sources[id].region]),trendSource)}</select></label>
    <label class="form-field"><span>Cari topik</span><input id="trend-query" type="search" value="${esc(trendQuery)}" placeholder="Mis. liburan, bandara, packing"></label></div>
    <div id="trend-list">${trendList()}</div><div class="feed-foot"><a class="text-link" href="${sources[trendSource].url}" target="_blank" rel="noopener noreferrer">Buka ${sources[trendSource].name} ${icon('right')}</a></div></section>${tiktokPanel()}</div>`;
}

function startTrendResearch(item,source,capturedAt) {
  const existing = db.research.find(r=>r.source===item.url);
  if (existing) return openEditor('research',existing.id);
  openEditor('research',null,{title:item.title,source:item.url,channel:['Instagram','YouTube'].find(c=>source.startsWith(c)) || 'TikTok',status:'Perlu validasi',
    notes:[source,item.detail,capturedAt?'Diambil '+completedDate(capturedAt):''].filter(Boolean).join(' · ')});
}
function tasks() {
  return heading('Tugas Produksi',pages.tugas.description,button('Tugaskan ke Reva','tasks'))+
    `<section class="panel">${table(['Tugas','Konten terkait','PIC','Tenggat','Status','Laporan'],sorted(db.tasks,'due').map(i=>[action('tasks',i.id,i.title),text(linkedTitle(i.contentId)),text(i.owner),briefDate.format(dateObj(i.due)),tag(i.status),i.completedBy ? text(i.completedBy)+' · '+completedDate(i.completedAt) : '—']),'Belum ada tugas.')}</section>`;
}
function roas(i) {return i?.spend>0 && i.revenue!=null ? number.format(Math.round(i.revenue/i.spend*100)/100)+'×' : '—';}
function performance() {
  const s=projectStats();
  const val=(n,formatter=number.format)=>n==null?'—':formatter(n);
  const posted=db.content.filter(i=>i.status==='Tayang' && ['Instagram','TikTok'].includes(i.channel));
  const trackingPanel=`<section class="panel tracking-panel">${panelHead('Unggahan tayang','Pilih ID unggahan dari akun brand untuk mengambil angka terbaru. Riwayat menyimpan satu catatan per hari WIB.')}
    ${table(['Konten','Platform','Tayangan','Suka','Komentar','Bagikan','Simpan','Terakhir diambil',''],posted.map(i=>[
      action('metrics',i.id,i.title),tag(i.channel),...['views','likes','comments','shares','saves'].map(k=>val(i.tracking?.[k])),
      completedDate(i.tracking?.capturedAt),editable() && !db.demo?`<button class="button" data-track="${esc(i.id)}">${i.tracking?'Sinkronkan':'Tautkan unggahan'}</button>`:''
    ]),'Belum ada konten TikTok atau Instagram berstatus Tayang. Ubah status di Kalender setelah publikasi.')}</section>`;
  return heading('Performa Konten',pages.performa.description)+`<section class="stats">
    ${stat('Tayangan',val(s.views),'Total yang sudah dicatat','bars')}
    ${stat('Pesanan',val(s.orders),'Total yang sudah dicatat','tasks','teal')}
    ${stat('Omzet',val(s.revenue,currency),'Omzet yang sudah dicatat','spark','violet')}
    ${stat('ROAS',s.roas==null?'—':number.format(Math.round(s.roas*100)/100)+'×','Konten dengan omzet dan biaya','bars','amber')}
  </section>${utmBuilder()}${trackingPanel}<section class="panel">${panelHead('Laporan konten','Gunakan satu periode atribusi yang konsisten dan catat periodenya pada laporan.')}
  ${table(['Konten','Platform','Tayangan manual','Klik','Pesanan','Omzet','Biaya iklan','ROAS','KPI utama',''],sorted(db.content,'date').map(i=>[
    action('content',i.id,i.title),tag(i.channel),val(i.metrics?.views),val(i.metrics?.clicks),val(i.metrics?.orders),val(i.metrics?.revenue,currency),val(i.metrics?.spend,currency),roas(i.metrics),`<span class="row-title">${val(i.metrics?.kpiValue)}</span><span class="subline">${text(i.kpi)}</span>`,
    `<button class="button" data-edit="metrics" data-id="${esc(i.id)}">${editable()?(i.metrics?'Edit hasil':'Catat hasil'):'Lihat hasil'}</button>`
  ]),'Tambahkan konten sebelum mencatat hasil.')}</section>`;
}
const completedDate = value => value ? reportDate.format(new Date(value))+' WIB' : '—';
const safeEvidence = url => /^https?:\/\//i.test(url || '');
const evidenceLink = url => safeEvidence(url) ? `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Buka bukti ${icon('right')}</a>` : '—';

let trackerStage='',trackerQuery='',auditActor='';
const entityNames={content:'Konten',tasks:'Tugas',research:'Riset',marketing:'Strategi',competitors:'Kompetitor',profile:'Profil',zernio:'Zernio'};
const publicationLabels={published:'Tayang',partial:'Sebagian tayang',failed:'Gagal tayang',pending:'Menunggu publikasi',cancelled:'Dibatalkan',removed:'Dihapus dari platform',unknown:'Belum diketahui'};
const zernioPlatforms={tiktok:'TikTok',instagram:'Instagram',youtube:'YouTube',twitter:'X',linkedin:'LinkedIn',googlebusiness:'Google Business',whatsapp:'WhatsApp',other:'Platform lain'};
const zernioPlatform=value=>zernioPlatforms[value]??value.charAt(0).toUpperCase()+value.slice(1);
function trackerPublication(item){
  const post=item.zernio;
  if(!post)return 'Belum tertaut';
  const targets=post.targets.map(target=>text(zernioPlatform(target.platform))+' · '+text(publicationLabels[target.status])).join('<br>');
  return `<details><summary>${post.error?'Pemeriksaan gagal':text(publicationLabels[post.status])}</summary>
    ${post.error?`<span class="subline">${esc(post.error)} Berikut hasil cek terakhir.</span>`:''}
    ${db.zernioState!=='ready'?'<span class="subline">Pembaruan Zernio sedang nonaktif.</span>':''}
    <span class="subline">${targets||'Belum ada status per platform.'}</span>
    <span class="subline">${completedDate(post.checkedAt)}</span></details>`;
}
function trackerRows(){
  const tasksByContent=new Map();
  for(const task of db.tasks){
    if(!tasksByContent.has(task.contentId))tasksByContent.set(task.contentId,[]);
    tasksByContent.get(task.contentId).push(task);
  }
  const rows=sorted(db.content,'date').filter(item=>(!trackerStage||item.status===trackerStage) && item.title.toLowerCase().includes(trackerQuery.toLowerCase()));
  const showPublication=!db.demo&&(db.zernioState==='ready'||db.content.some(item=>item.zernio));
  return table(['Konten','Tahap','PIC','Jadwal','Tugas terkait','Tayangan','Hasil',...(showPublication?['Publikasi Zernio']:[])],rows.map(item=>{
    const linked=tasksByContent.get(item.id)??[];
    return [action('content',item.id,item.title)+'<small class="subline">'+text(item.channel)+'</small>',tag(item.status),text(item.owner),briefDate.format(dateObj(item.date)),
      linked.map(t=>action('tasks',t.id,t.title)+'<small class="subline">'+text(t.status)+'</small>').join('')||'—',
      metricText(item.tracking?.views??item.metrics?.views),action('metrics',item.id,item.metrics||item.tracking?'Lihat hasil':'Catat hasil'),
      ...(showPublication?[trackerPublication(item)]:[])];
  }),'Tidak ada konten yang cocok dengan filter ini.');
}
let trackerLoading=false;
async function reloadTracker(manual=false){
  if(trackerLoading || !db || db.demo || page()!=='tracker' || document.hidden)return;
  const current=db;
  trackerLoading=true;
  try{
    const next=await api('/api/state');
    if(db!==current || page()!=='tracker')return;
    const rows=document.querySelector('#tracker-rows');
    if(!manual && (rows.contains(document.activeElement)||rows.querySelector('details[open]')))return;
    db=next;
    rows.innerHTML=trackerRows();
  }catch(error){
    if(db===current && page()==='tracker'){
      if(error.status===401)showLogin();else notify(error.message);
    }
  }finally{trackerLoading=false;}
}
setInterval(reloadTracker,60000);
function trackerPage(){
  return heading('Tracker konten','Telusuri satu konten dari brief, tugas produksi, dan jadwal tayang hingga hasilnya.',db.demo?'':'<button type="button" class="button" data-tracker-refresh>Perbarui data</button>')+
    (assignable()&&db.zernioState==='ready'? `<details class="panel zernio-link-panel">
      <summary>Tautkan unggahan Zernio</summary>
      <form id="zernio-link" class="toolbar zernio-toolbar">
        <label class="form-field"><span>Konten</span><select name="contentId" required><option value="">Pilih konten</option>${sorted(db.content,'date').map(item=>`<option value="${esc(item.id)}">${esc(item.title)} · ${esc(item.channel)} · ${esc(item.date)}</option>`).join('')}</select></label>
        <label class="form-field"><span>ID unggahan Zernio</span><input name="postId" required maxlength="100" pattern="[A-Za-z0-9_\\-]+" autocomplete="off"></label>
        <button class="button primary" type="submit">Tautkan dan periksa</button>
        <output aria-live="polite"></output>
      </form><p class="social-caption">ID baru mengganti tautan pada konten yang sama.</p></details>`:'')+
    `<section class="panel"><div class="toolbar"><label class="form-field"><span>Cari judul</span><input id="tracker-query" type="search" value="${esc(trackerQuery)}"></label>
    <label class="form-field"><span>Tahap konten</span><select id="tracker-stage">${options(stages,trackerStage,'Semua tahap')}</select></label></div>
    <div id="tracker-rows">${trackerRows()}</div></section>`;
}
function activityPage(){
  return heading('Log akses dan perubahan','Akun, waktu WIB, dan IP koneksi dicatat saat ruang kerja dibuka atau data diubah.')+
    `<section class="panel"><div class="toolbar"><label class="form-field"><span>Akun</span><select id="activity-actor" aria-label="Akun">${options(['Vanza','Reva'],auditActor,'Semua akun')}</select></label>
    <button class="button" type="button" data-activity-refresh>Perbarui log</button></div>
    <div id="activity-rows" aria-live="polite"></div><p class="social-caption">Maksimal 500 peristiwa dalam 30 hari terakhir. Akses dari akun dan IP yang sama dirangkum per 10 menit. Satu IP bisa digunakan oleh beberapa orang.</p></section>`+
    (db.demo?'':`<section class="panel">${panelHead('Aktivitas Zernio','Riwayat aktivitas publikasi dari Zernio. Hasil tayang per platform tersedia di Tracker Konten.')}
      <div class="toolbar"><button class="button primary" type="button" data-zernio-sync ${db.zernioState==='ready'?'':'disabled'}>Sinkronkan Zernio</button><output id="zernio-action" aria-live="polite"></output></div>
      <div id="zernio-activity" aria-live="polite" aria-busy="true">Memuat aktivitas Zernio…</div></section>`);
}
function renderZernioActivity(slot,logs){
  if(!slot?.isConnected)return;
  const status={disabled:'Sinkronisasi dinonaktifkan.',setup:'Head perlu menghubungkan akun Zernio.'}[logs.state];
  const freshness=logs.syncedAt?'Log terakhir diambil '+completedDate(logs.syncedAt)+'.':'Belum ada sinkronisasi log yang berhasil.';
  const limit=logs.hasMore?'Masih ada halaman lain di Zernio.':'';
  const logStatus={success:'Berhasil',failed:'Gagal',pending:'Menunggu',skipped:'Dilewati',unknown:'Belum diketahui'};
  slot.innerHTML=`<p class="social-caption">${esc([status,freshness,logs.error&&('Upaya '+completedDate(logs.attemptedAt)+' gagal. '+logs.error),`Maksimal ${logs.limit} aktivitas dari ${logs.days} hari terakhir.`,limit].filter(Boolean).join(' '))}</p>`+
    (logs.syncedAt?table(['Waktu (WIB)','Platform','Peristiwa','Hasil aktivitas'],logs.entries.map(entry=>[
      completedDate(entry.at),text(zernioPlatform(entry.platform)),text(entry.action==='other'?'Aktivitas publikasi':entry.action),text(logStatus[entry.status])
    ]),'Zernio belum mencatat aktivitas publikasi dalam periode ini.'):'');
  slot.setAttribute('aria-busy','false');
}
async function loadZernioActivity(button){
  const slot=document.querySelector('#zernio-activity');
  if(!slot)return;
  const output=document.querySelector('#zernio-action');
  if(button){button.disabled=true;output.textContent='Sinkronisasi berjalan…';}
  try{
    if(button){
      const result=await api('/api/zernio/sync','POST',{});
      output.textContent=`${result.checked} unggahan diperiksa. ${result.failed} gagal diperiksa.`;
      renderZernioActivity(slot,result.logs);
      if(slot.isConnected)loadActivity();
    }else renderZernioActivity(slot,await api('/api/zernio/logs'));
  }catch(error){
    if(!slot.isConnected)return;
    if(error.status===401)showLogin();
    else (button?output:slot).textContent=error.message;
  }finally{
    slot.setAttribute('aria-busy','false');
    if(button)button.disabled=false;
  }
}
async function loadActivity(){
  const slot=document.querySelector('#activity-rows');
  if(!slot || !assignable())return;
  if(db.demo){slot.textContent='Log akses tersedia di aplikasi server.';return;}
  const actor=auditActor;
  slot.textContent='Memuat riwayat…';
  try{
    const {events}=await api('/api/activity');
    if(!slot.isConnected || actor!==auditActor || !assignable())return;
    slot.innerHTML=table(['Waktu (WIB)','Akun','Aktivitas','Data','IP koneksi'],events.filter(e=>!actor||e.actor===actor).map(e=>[
      completedDate(e.at),text(e.actor),text(e.action),e.group?text(entityNames[e.group])+' · '+text(e.title)+
        (e.before?'<small class="subline">'+text(e.before)+' → '+text(e.after)+'</small>':''):'Ruang kerja',text(e.ip,'Tidak tersedia')
    ]),'Belum ada peristiwa untuk akun ini.');
  }catch(error){if(error.status===401)showLogin();else slot.textContent=error.message;}
}

function vip() {
  const assigned=db.tasks.filter(item=>item.owner==='Reva');
  const completed=assigned.filter(item=>item.status==='Selesai' && item.completedBy==='Reva').sort((a,b)=>(b.completedAt||'').localeCompare(a.completedAt||''));
  const reports=db.content.filter(item=>item.metrics?.reportedBy==='Reva').sort((a,b)=>b.metrics.updatedAt.localeCompare(a.metrics.updatedAt));
  const eligible=reports.filter(item=>item.metrics.revenue!=null && item.metrics.spend!=null);
  const totalSpend=eligible.reduce((sum,item)=>sum+item.metrics.spend,0);
  const totalRevenue=eligible.reduce((sum,item)=>sum+item.metrics.revenue,0);
  return heading('Laporan VIP',pages.vip.description,`<button class="button" type="button" data-refresh>Perbarui data</button>`)+
    `<section class="review-banner"><div class="review-avatar">V</div><div><h2>Vanza</h2><p>Head of Sales Marketing &amp; Creative</p></div><div class="review-person"><strong>Reva</strong><span>Digital Marketing</span></div></section>
    <section class="stats" aria-label="Ringkasan Reva">
      ${stat('Tugas Reva',number.format(assigned.length),'Seluruh penugasan Reva','tasks')}
      ${stat('Tugas selesai',number.format(completed.length),'Hasil kerja dari daftar tugas','tasks','teal')}
      ${stat('Laporan performa',number.format(reports.length),'Dicatat oleh Reva','bars','violet')}
      ${stat('ROAS laporan',roas({revenue:totalRevenue,spend:totalSpend}),'Omzet ÷ biaya iklan tercatat','bars','amber')}
    </section>
    <section class="panel review-panel">${panelHead('Tugas selesai','Buka judul tugas untuk melihat ringkasan hasil dan detail penugasan.')}
    ${table(['Tugas','Konten terkait','Pelapor','Waktu selesai','Bukti'],completed.map(item=>[
      action('tasks',item.id,item.title),text(linkedTitle(item.contentId)),text(item.completedBy),completedDate(item.completedAt),evidenceLink(item.evidence)
    ]),'Tugas yang ditandai selesai oleh Reva akan muncul di sini.')}</section>
    <section class="panel review-panel">${panelHead('Laporan performa Reva','Klik judul untuk melihat metrik, sumber, dan catatan lengkap.')}
    ${table(['Konten','Platform','Pesanan','ROAS','Diperbarui'],reports.map(item=>[
      action('metrics',item.id,item.title),tag(item.channel),item.metrics.orders==null?'—':number.format(item.metrics.orders),roas(item.metrics),completedDate(item.metrics.updatedAt)
    ]),'Laporan performa yang dicatat oleh Reva akan muncul di sini.')}</section>`;
}
function avatar(profile){
  return profile.photo?`<img alt="" src="${esc(profile.photo)}">`:esc((profile.displayName||profile.name).slice(0,1));
}
function profilePage(){
  const p=db.profile;
  return heading('Profil saya','Kelola foto dan nama yang tampil di ruang kerja.')+
    `<section class="panel profile-card"><div class="profile-ident"><span class="profile-picture">${avatar(p)}</span><div><h2>${esc(p.displayName||p.name)}</h2><p>${esc(p.title)}</p></div></div>
    <p>Akun login <strong>${esc(p.name)}</strong></p><label class="form-field">Ganti foto profil<input id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
    ${p.photo?'<button class="button" data-photo-remove>Hapus foto</button>':''}
    <form id="profile-name"><label class="form-field">Ajukan nama tampilan<input name="displayName" required maxlength="60"></label><button class="button">Kirim ke Vanza</button></form>
    ${p.pending?`<p>Menunggu persetujuan · ${esc(p.pending.name)}</p>`:''}
    ${assignable()?`<h2>Persetujuan nama</h2>${db.nameRequests.length?db.nameRequests.map(r=>`<div class="approval"><span>${esc(r.user)} → <strong>${esc(r.name)}</strong></span>${['approve','reject'].map(a=>`<button class="button" data-decision="${a}" data-user="${esc(r.user)}" data-request="${esc(r.id)}">${a==='approve'?'Setujui':'Tolak'}</button>`).join('')}</div>`).join(''):'<p>Semua permintaan sudah ditinjau.</p>'}`:''}</section>`;
}
async function saveProfile(payload){
  try{await api('/api/profile','PUT',payload);await refresh();notify('Profil diperbarui.');}
  catch(error){notify(error.message);}
}
async function uploadPhoto(file){
  if(!file)return;
  try{
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)throw Error('Pilih foto JPG, PNG, atau WebP hingga 10 MB.');
    const img=await createImageBitmap(file);
    const canvas=document.createElement('canvas');canvas.width=canvas.height=144;
    const ctx=canvas.getContext('2d'),size=Math.min(img.width,img.height);
    ctx.fillStyle='#fff';ctx.fillRect(0,0,144,144);
    ctx.drawImage(img,(img.width-size)/2,(img.height-size)/2,size,size,0,0,144,144);
    img.close();
    await saveProfile({action:'photo',photo:canvas.toDataURL('image/jpeg',0.75)});
  }catch(error){notify(error.message || 'Foto gagal dibaca.');}
}

let stopProduction;
function clearProduction(){
  stopProduction?.();
  stopProduction=undefined;
}
async function loadProduction(slot,workspace){
  try{
    const [response,{mountProduction}]=await Promise.all([fetch('/produksi.html'),import('/produksi.js')]);
    if(!response.ok)throw new Error('Ruang produksi tidak dapat dimuat.');
    const template=new DOMParser().parseFromString(await response.text(),'text/html').querySelector('.production');
    if(!template)throw new Error('Tampilan ruang produksi tidak tersedia.');
    if(!slot.isConnected)return;
    const panel=document.importNode(template,true);
    slot.replaceChildren(panel);
    stopProduction=mountProduction(panel,{workspace,request:api,onUnauthorized:showLogin});
  }catch{
    if(!slot.isConnected)return;
    const status=document.createElement('p');
    status.className='empty';
    status.setAttribute('role','status');
    status.textContent='Ruang produksi gagal dimuat. Muat ulang halaman untuk mencoba lagi.';
    slot.replaceChildren(status);
  }
}
function render() {
  const keepStudio=Boolean(db && render.lastUser===db.profile.id && location.hash==='#tools/video' && app.querySelector('#highlight-form'));
  if(!keepStudio){
    clearVideoTool();
    clearProduction();
  }
  const name=page();
  if(db?.profile) {
    const {profile,demo}=db;
    if(render.lastUser!==profile.id){floatingChat.close();clearChat();render.lastUser=profile.id;}
    document.querySelector('#identity-name').textContent=profile.displayName||profile.name;
    document.querySelector('.team-icon').innerHTML=avatar(profile);
    document.querySelector('#identity-title').textContent=profile.title;
    document.querySelector('#identity-avatar').innerHTML=avatar(profile);
    document.querySelector('#identity-avatar').title=profile.title;
    document.querySelector('#demo-role-wrap').hidden=!demo;
    if(demo) demoRole.value=profile.id;
    logoutButton.hidden=demo;
  }
  document.querySelector('#crumb').textContent=pages[name].title;
  const sections=[['Ruang kerja',['dashboard','feed','riset','kalender','tugas','tracker','tools','pengingat']],['Analisis',['performa','strategi','vip']],['Akun',['aktivitas','profil']]];
  document.querySelector('#nav').innerHTML=sections.map(([title,keys])=>`<p class="nav-label">${title}</p>`+keys.filter(key=>!privatePage(key)||assignable()).map(key=>{
    const value=pages[key];
    return `<a href="#${key}" class="nav-link" aria-label="${value.title}" title="${value.title}" ${key===name?'aria-current="page"':''}>${icon(value.icon)}<span>${value.title}</span></a>`;
  }).join('')).join('');
  const navSheet=document.querySelector('#nav-sheet nav');
  navSheet.innerHTML=document.querySelector('#nav').innerHTML;
  if(!keepStudio)app.innerHTML=db ? ({dashboard,tools:marketingDesk,pengingat:reminderPage,profil:profilePage,tracker:trackerPage,aktivitas:activityPage,feed:feedPage,riset:research,kalender:calendar,tugas:tasks,performa:performance,vip,strategi:marketing}[name])() : '<p class="empty">Data tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p>';
  if(!keepStudio){
    const production=app.querySelector('#video-production-mount');
    if(production)loadProduction(production,db);
  }
  document.querySelector('#chat-launch').hidden=!db;
  if(db && location.hash==='#shayla'){history.replaceState(null,'','#dashboard');openBubble();}
  if(render.previousPage!==location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    app.animate([{opacity:.65,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:150,easing:'ease-out'});
  }
  render.previousPage=location.hash;
  updateChat();
  tickClock(true);
  if(db && name==='aktivitas'){loadActivity();loadZernioActivity();}
  if(db && name==='feed') startFeed();
  if(socialPage() && !db.demo && !socialView.request && !socialView.error && (researchTab==='competitor'||socialView.keyword.trim()))document.querySelector('#social-search')?.requestSubmit();
  if(socialPage() && db.profile.role==='head' && !db.demo && !platformConfig && !loadingConfig) readPlatformConfig();
  if (db && !db.demo && name==='riset' && researchTab==='tren' && !trendGroups && !trendLoading && !trendError) loadTrends();

}
const field = (key,label,value,{type='text',wide=false,required=false,choices,placeholder}={}) =>
  `<label class="form-field${wide?' wide':''}"><span>${label}</span>${choices ? `<select name="${key}" aria-label="${esc(label)}" ${required?'required':''}>${options(choices,value,placeholder)}</select>` : type==='textarea' ? `<textarea name="${key}" maxlength="2000">${esc(value)}</textarea>` : `<input name="${key}" value="${esc(value)}" type="${type}" ${type==='number'?'min="0" step="1"':type==='text'?'maxlength="2000"':''} ${required?'required':''}>`}</label>`;
function ownerField(value) {
  return `<label class="form-field"><span>PIC</span><input name="owner" value="${esc(value || db.profile.name)}" readonly></label>`;
}
function openEditor(kind,id,preset={}) {
  const group=kind==='metrics'?'content':kind;
  const item=id ? db[group].find(i=>i.id===id) : preset;
  const assignment = kind==='tasks' && assignable();
  const strategy = kind==='marketing' && assignable();
  const canEdit = editable() || assignment || strategy;
  if (!item || (!id && (!canEdit || (kind==='tasks' && !assignment)))) return;
  const f=(key,label,config)=>field(key,label,item[key],config);
  let markup;
  if(kind==='content') markup=f('title','Judul konten',{wide:true,required:true})+
    field('date','Tanggal tayang',item.date || month+'-01',{type:'date',required:true})+
    f('time','Jam tayang (WIB)',{type:'time'})+f('channel','Platform',{choices:channels,required:true})+
    f('format','Format',{choices:formats})+f('pillar','Pilar',{choices:pillars})+
    f('status','Status',{choices:stages})+(assignable()?field('owner','PIC',item.owner||'Reva',{choices:['Reva','Vanza']}):ownerField(item.owner))+
    f('researchId','Riset terkait',{choices:db.research.map(i=>[i.id,i.title]),placeholder:'Pilih riset'})+
    f('kpi','KPI utama')+f('hook','Hook',{wide:true})+f('cta','CTA',{wide:true})+f('brief','Brief produksi',{type:'textarea',wide:true})+
    (id && db.tasks.some(i=>i.contentId===id) ? `<p class="dialog-note">Tugas terkait · ${db.tasks.filter(i=>i.contentId===id).map(i=>esc(i.title)).join(' · ')}</p>` : '');
  else if(kind==='tasks') {
    if (assignment) {
      markup=f('title','Nama tugas',{wide:true,required:true})+
        f('contentId','Konten terkait',{choices:db.content.map(i=>[i.id,i.title]),placeholder:'Pilih konten',wide:true})+
        f('strategyId','Momentum strategi',{choices:db.marketing.map(i=>[i.id,i.date+' · '+i.title]),placeholder:'Pilih momentum',wide:true})+
        ownerField('Reva')+f('due','Tenggat',{type:'date',required:true})+
        f('instructions','Instruksi dan hasil yang diharapkan',{type:'textarea',wide:true});
      if(id)markup+=f('status','Status',{choices:taskStages})+f('result','Ringkasan hasil',{type:'textarea',wide:true})+f('evidence','Tautan bukti',{type:'url',wide:true});
    } else {
      markup=`<p class="dialog-note"><strong>${esc(item.title)}</strong> · ${briefDate.format(dateObj(item.due))}</p>`+
        `<p class="dialog-note">PIC ${text(item.owner)}${item.assignedBy?' · Ditugaskan oleh '+esc(item.assignedBy):''}</p>`+
        (item.instructions ? `<div class="dialog-note instructions"><strong>Instruksi Vanza</strong><p>${esc(item.instructions)}</p></div>` : '')+
        f('status','Status',{choices:taskStages})+
        f('result','Ringkasan hasil',{type:'textarea',wide:true})+f('evidence','Tautan bukti (opsional)',{type:'url',wide:true});
    }
    if (item.result || item.completedBy) markup+=`<div class="dialog-note instructions"><strong>Laporan tugas</strong><p>${text(item.result)}</p>
      <p>Diselesaikan oleh ${text(item.completedBy)} · ${completedDate(item.completedAt)}</p>${item.evidence?evidenceLink(item.evidence):''}</div>`;
    if (!assignment) markup+='<p class="dialog-note">Isi ringkasan hasil sebelum mengubah status menjadi Selesai.</p>';
  }
  else if(kind==='marketing') markup=`<div class="dialog-note instructions"><strong>${esc(item.title)}</strong><p>${esc(item.date)} · ${esc(item.category)} · ${text(item.theme)}</p>
    <p>${text(item.opportunity)}</p><p>${text(item.note)}</p><p>Sumber · ${text(item.source)}</p></div>`+
    f('start','Mulai persiapan',{type:'date',required:true})+f('status','Status strategi',{choices:['Belum mulai','Dalam proses','Selesai']})+
    f('goal','Tujuan kampanye')+f('channels','Channel utama')+f('kpi','KPI',{wide:true})+f('work','Strategi dan persiapan',{type:'textarea',wide:true});
  else if(kind==='research') markup=f('title','Topik riset',{wide:true,required:true})+
    f('channel','Platform tujuan',{choices:channels})+f('status','Status validasi',{choices:researchStages})+
    f('source','Tautan sumber',{type:'url',wide:true})+f('notes','Temuan dan hipotesis',{type:'textarea',wide:true})+
    f('audience','Segmen audiens',{wide:true})+f('angle','Sudut konten Metaverse Koper',{type:'textarea',wide:true})+
    f('measure','KPI yang diuji',{wide:true});
  else markup=(item.tracking?trackingSummary(item):'')+`<p class="dialog-note">${esc(item.title)}. Masukkan data aktual. Kolom kosong berarti belum tersedia.</p>`+
    [['views','Tayangan'],['likes','Suka'],['comments','Komentar'],['shares','Bagikan'],['saves','Simpan'],['clicks','Klik'],['orders','Pesanan'],['revenue','Omzet (Rp)'],['spend','Biaya iklan (Rp)']].map(([key,label])=>field(key,label,item.metrics?.[key],{type:'number'})).join('')+
    field('kpiValue','Hasil KPI utama'+(item.kpi?' · '+esc(item.kpi):''),item.metrics?.kpiValue,{type:'number'})+
    field('notes','Periode, sumber, dan catatan',item.metrics?.notes,{type:'textarea',wide:true})+
    (item.metrics?.reportedBy ? `<p class="dialog-note">Dicatat oleh ${esc(item.metrics.reportedBy)} · ${completedDate(item.metrics.updatedAt)}</p>` : '');
  const title=assignment?(id?'Detail penugasan':'Tugaskan ke Reva'):kind==='metrics'?(canEdit?'Catat performa':'Detail laporan'):(canEdit?(id?'Edit ':'Tambah '):'Detail ')+labels[kind];
  editor.innerHTML=`<form><div class="dialog-head"><h2 id="dialog-title">${title}</h2><button type="button" class="button icon" data-close aria-label="Tutup">${icon('close')}</button></div>
    <fieldset class="dialog-fields" ${canEdit?'':'disabled'}>${markup}<p class="dialog-error" role="alert" hidden></p></fieldset><div class="dialog-footer">
    ${id && ((editable() && kind==='research') || (assignable() && ['content','marketing'].includes(kind))) ? `<button type="button" class="button" data-create-related>${kind==='research'?'Buat konten':'Tugaskan ke Reva'}</button>` : ''}
    ${id && (editable() && ['content','research'].includes(kind) || assignable() && kind==='tasks')?'<button class="button danger" type="button" data-delete>Hapus</button>':''}<button class="button" type="button" data-close>${canEdit?'Batal':'Tutup detail'}</button>${canEdit?'<button type="submit" class="button primary">Simpan</button>':''}</div></form>`;
  const form=editor.querySelector('form');
  const path='/api/'+group+(id?'/'+encodeURIComponent(id):'')+(kind==='metrics'?'/metrics':'');
  async function save(method,payload) {
    const errorBox=editor.querySelector('.dialog-error');
    errorBox.hidden=true;
    const controls=[...form.querySelectorAll('button')];
    controls.forEach(i=>i.disabled=true);
    try {
      await api(path,method,payload);
      await refresh();
      editor.close();
      notify(method==='DELETE'?'Data dihapus.':'Perubahan disimpan.');
    } catch(error) {
      errorBox.textContent=error.message;
      errorBox.hidden=false;
    } finally {
      controls.forEach(i=>i.disabled=false);
    }
  }
  form.addEventListener('submit',e=>{
    e.preventDefault();
    if(canEdit) save(id?'PUT':'POST',Object.fromEntries(new FormData(form)));
  });
  editor.querySelector('[data-delete]')?.addEventListener('click',()=>{
    if(confirm('Hapus '+labels[kind]+' ini?')) save('DELETE');
  });
  editor.querySelector('[data-create-related]')?.addEventListener('click',()=>{
    editor.close();
    if(kind==='content') openEditor('tasks',null,{contentId:id,owner:item.owner});
    else if(kind==='marketing') openEditor('tasks',null,{strategyId:id,title:item.title,due:item.start,instructions:item.work});
    else openEditor('content',null,{researchId:id,channel:item.channel,title:item.angle || item.title,
      brief:[item.audience && 'Audiens · '+item.audience,item.angle,item.notes,item.source].filter(Boolean).join('\n'),kpi:item.measure,status:'Brief'});
  });
  editor.querySelectorAll('[data-close]').forEach(node=>node.addEventListener('click',()=>editor.close()));
  editor.showModal();
}
const tabKey=localStorage.getItem('marketingku.browser')||crypto.randomUUID();
localStorage.setItem('marketingku.browser',tabKey);
let challengeId='',securityEpoch=0;
async function loadCaptcha(){
  const image=document.querySelector('#captcha-image');
  challengeId='';image.removeAttribute('src');
  const attempt=++loadCaptcha.serial;
  try{const result=await api('/api/captcha');if(attempt===loadCaptcha.serial){challengeId=result.id;image.src=result.image;}}
  catch{if(attempt===loadCaptcha.serial)notify('Kode belum tersedia. Klik Ganti kode.');}
}
loadCaptcha.serial=0;
document.querySelector('#captcha-new').onclick=loadCaptcha;
const loginVideo=document.querySelector('#login-video'),reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
function syncLoginVideo(){
  if(document.hidden || loginPanel.hidden || reducedMotion.matches)loginVideo.pause();
  else loginVideo.play().catch(()=>{});
}
reducedMotion.addEventListener('change',syncLoginVideo);
let expiryTimer,activityTimer,lastTouch=0,expiresAt=0;
function scheduleExpiry(deadline){
  clearTimeout(expiryTimer);
  expiresAt=deadline;
  if(Number.isFinite(deadline))expiryTimer=setTimeout(checkExpiry,Math.max(0,deadline-Date.now())+30);
}
async function checkExpiry(){
  if(!db||db.demo||Date.now()<expiresAt)return;
  try{
    const fresh=await api('/api/state');
    scheduleExpiry(fresh.expiresAt);
  }catch{if(db)showLogin();}
}
async function sendActivity(){
  activityTimer=null;
  if(!db||db.demo)return;
  lastTouch=Date.now();
  try{const result=await api('/api/session','POST');if(db)scheduleExpiry(result.expiresAt);}
  catch(error){if(error.status===401 && db)showLogin();}
}
function recordActivity(event){
  if(!event.isTrusted||document.hidden||!db||db.demo)return;
  if(Date.now()>=expiresAt){checkExpiry();return;}
  if(Date.now()-lastTouch>=15000){clearTimeout(activityTimer);sendActivity();}
  else if(!activityTimer)activityTimer=setTimeout(sendActivity,15000-(Date.now()-lastTouch));
}
for(const event of ['pointerdown','keydown','wheel','touchmove'])document.addEventListener(event,recordActivity,{passive:true});
document.addEventListener('visibilitychange',()=>{syncLoginVideo();if(!document.hidden){checkExpiry();if(!loginPanel.hidden&&!challengeId)loadCaptcha();}});
window.addEventListener('pageshow',checkExpiry);
let pendingRequests=0,progressTimer;
const progress=document.querySelector('#request-progress');
async function api(path,method='GET',payload){
  if(path==='/api/session')return requestData(path,method,payload);
  if(++pendingRequests===1)progressTimer=setTimeout(()=>{progress.hidden=false;},180);
  try{return await requestData(path,method,payload);}
  finally{if(--pendingRequests===0){clearTimeout(progressTimer);progress.hidden=true;}}
}
async function requestData(path,method,payload){
  if (globalThis.contentStudioLocal) return globalThis.contentStudioLocal(path,method,payload,demoRole.value);
  const epoch=securityEpoch;
  const response=await fetch(path,{method,headers:{'X-Content-Studio':'1','x-marketing-tab':tabKey,'X-Studio-Demo-Role':demoRole.value,...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
  const result=await response.json();
  if(epoch!==securityEpoch)throw Object.assign(new Error('Silakan masuk kembali.'),{status:401});
  if(!response.ok) throw Object.assign(new Error(result.error||'Permintaan gagal.'),{status:response.status});
  return result;
}
function showLogin() {
  document.querySelector('#nav-sheet').close();
  securityEpoch++;clearTimeout(expiryTimer);clearTimeout(activityTimer);activityTimer=null;expiresAt=0;

  document.querySelector('#chat-float').close();
  document.querySelector('#chat-launch').hidden=true;
  clearChat();
  clearVideoTool();
  clearProduction();
  platformConfig=undefined;searchCache.clear();pendingSearches.clear();clearTimeout(typingTimer);
  resetFeed();
  resetSocial();
  db=undefined;
  app.replaceChildren();
  editor.replaceChildren();
  if(editor.open) editor.close();
  document.body.classList.add('login-visible');
  loginPanel.hidden=false;
  loginForm.reset();
  if(!document.hidden)loadCaptcha();syncLoginVideo();
  loginForm.elements.username.focus();
}
async function refresh() {
  try {
    db=await api('/api/state');
    loginVideo.pause();loginPanel.hidden=true;
    if(!db.demo)scheduleExpiry(db.expiresAt);
    document.body.classList.remove('login-visible');
    render();
  } catch(error) {
    if(error.status===401) showLogin();
    else throw error;
  }
}
loginForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=loginForm.querySelector('button[type=submit]');
  const message=document.querySelector('#login-error');
  message.hidden=true;
  button.disabled=true;button.setAttribute('aria-busy','true');
  try {
    await api('/api/login','POST',{...Object.fromEntries(new FormData(loginForm)),challenge:challengeId});
    loginForm.reset();
    await refresh();
  } catch(error) {
    loadCaptcha();message.textContent=error.message;
    message.hidden=false;
  } finally {
    button.disabled=false;button.removeAttribute('aria-busy');
  }
});
logoutButton.addEventListener('click',async ()=>{
  try { await api('/api/logout','POST'); showLogin(); }
  catch(error) { notify(error.message); }
});
demoRole.addEventListener('change',()=>refresh().catch(error=>notify(error.message)));
let toastTimer;
function notify(message) {
  const toast=document.querySelector('#toast');
  toast.textContent=message;toast.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.hidden=true,2500);
}
function exportCsv() {
  if(!db) return;
  const columns=['Tanggal','Jam WIB','Judul','Platform','Format','Pilar','Status','PIC','Hook','CTA','Brief','KPI','Riset terkait','Tayangan','Klik','Pesanan','Omzet IDR','Biaya iklan IDR','Hasil KPI utama','Catatan metrik','Pelapor','Tayangan platform','Suka','Komentar','Bagikan','Simpan','Waktu sinkron','URL unggahan','Suka manual','Komentar manual','Bagikan manual','Simpan manual'];
  const rows=sorted(db.content,'date').map(i=>[
    i.date,i.time,i.title,i.channel,i.format,i.pillar,i.status,i.owner,i.hook,i.cta,i.brief,i.kpi,db.research.find(r=>r.id===i.researchId)?.title,
    i.metrics?.views,i.metrics?.clicks,i.metrics?.orders,i.metrics?.revenue,i.metrics?.spend,i.metrics?.kpiValue,i.metrics?.notes,i.metrics?.reportedBy,i.tracking?.views,i.tracking?.likes,i.tracking?.comments,i.tracking?.shares,i.tracking?.saves,i.tracking?.capturedAt,i.tracking?.url,i.metrics?.likes,i.metrics?.comments,i.metrics?.shares,i.metrics?.saves
  ]);
  const csv=[columns,...rows].map(row=>row.map(value=>{
    const safe = typeof value==='string' && /^[\s]*[=+@-]/.test(value) ? "'"+value : value??'';
    return '"'+String(safe).replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');link.href=url;link.download='Metaverse-Koper-Content-Plan.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
app.addEventListener('click',e=>{
  if(!db) return;
  const target=e.target.closest('button');
  if(!target) return;
  if(target.hasAttribute('data-tracker-refresh')){reloadTracker(true);return;}
  if(target.hasAttribute('data-activity-refresh')){loadActivity();return;}
  if(target.hasAttribute('data-zernio-sync')){loadZernioActivity(target);return;}
  if(target.hasAttribute('data-check-tikapi')){checkTikapi(target);return;}
  if(target.dataset.feedPlatform){feed.platform=target.dataset.feedPlatform;resetFeed();render();return;}


  if(target.hasAttribute('data-cancel-video')){videoJob?.abort();return;}
  if(target.hasAttribute('data-feed-more')){startFeed(true,true);return;}
  if(target.dataset.watch){feed.platform=target.dataset.watch;resetFeed();location.hash='feed';return;}
  if(target.dataset.playUrl){const src=playerUrl(target.dataset.playUrl,target.dataset.playerPlatform);if(src && event.submitter?.value==='read'){
      if(db.demo){notify('Masuk ke workspace online untuk mengambil data publik.');return;}
      const url=new URL(new FormData(event.target).get('url'));
      feed.platform='TikTok';feed.brand='';feed.topic='https://www.tiktok.com'+url.pathname;
      resetFeed();render();startFeed(true);return;
    }if(src)playVideo(src);return;}
  if(target.hasAttribute('data-feed-refresh')){startFeed(true);return;}
  if(target.dataset.researchTab) {resetSocial();researchTab=target.dataset.researchTab;render();return;}
  if(target.dataset.decision){saveProfile({action:target.dataset.decision,user:target.dataset.user,requestId:target.dataset.request});return;}
  if(target.hasAttribute('data-photo-remove')){saveProfile({action:'photo',photo:''});return;}
  if(target.hasAttribute('data-next-page')){
    if(!socialView.pending && socialView.data?.nextCursor && socialView.request)
      runSocial({...socialView.request,cursor:socialView.data.nextCursor});
    return;
  }
  if(target.dataset.presetQuery){
    socialView.keyword=target.dataset.presetQuery;
    const form=document.querySelector('#social-search');form.elements.keyword.value=socialView.keyword;form.requestSubmit();return;
  }
  if(target.dataset.brand){socialView.brand=target.dataset.brand;resetSocial();render();return;}
  if('brandManage' in target.dataset && assignable()){manageBrand();return;}
  if(target.dataset.track){openTracking(db.content.find(c=>c.id===target.dataset.track));return;}
  if('savePost' in target.dataset && editable()){
    const result=socialView.data, row=result?.rows[Number(target.dataset.savePost)];
    if(row)startTrendResearch({...row,detail:[result.keyword,'Terbit '+completedDate(row.publishedAt),'Tayangan '+metricText(row.views),'Komentar '+metricText(row.comments)].join(' · ')},result.platform,result.fetchedAt);
    return;
  }
  if('refreshTrends' in target.dataset) {loadTrends();return;}
  if('trendIndex' in target.dataset) {
    const group=trendGroups?.find(g=>g.id===trendSource);
    const item=group?.items[Number(target.dataset.trendIndex)];
    if (item && editable()) startTrendResearch(item,sources[trendSource].name+' · '+sources[trendSource].region,group.fetchedAt);
    return;
  }
  if('tiktokSave' in target.dataset && tiktokVideo && editable()) {startTrendResearch(tiktokVideo,'TikTok oEmbed',tiktokVideo.capturedAt);return;}
  if('refresh' in target.dataset) refresh().then(()=>notify('Laporan diperbarui.')).catch(error=>notify(error.message));
  if(target.dataset.edit) openEditor(target.dataset.edit,target.dataset.id);
  if(target.dataset.strategyPeriod) {strategyMonth=target.dataset.strategyPeriod;render();}
  if(target.dataset.strategyStep) {
    const date=dateObj(strategyMonth+'-01'); date.setUTCMonth(date.getUTCMonth()+Number(target.dataset.strategyStep));
    strategyMonth=date.toISOString().slice(0,7); render();
  }
  if(target.dataset.month) {
    const next=dateObj(month+'-01');
    next.setUTCMonth(next.getUTCMonth()+Number(target.dataset.month));
    month=next.toISOString().slice(0,7);render();
  }
  if('layout' in target.dataset) {tableMode=!tableMode;render();}
});
app.addEventListener('change',e=>{
  if(e.target.id==='profile-photo'){uploadPhoto(e.target.files[0]);return;}
  if(e.target.id==='tracker-stage'){trackerStage=e.target.value;document.querySelector('#tracker-rows').innerHTML=trackerRows();return;}
  if(e.target.id==='activity-actor'){auditActor=e.target.value;loadActivity();return;}
  if(e.target.id==='feed-brand'){feed.brand=e.target.value;resetFeed();render();return;}
  if(e.target.id==='social-auto'){socialView.auto=e.target.checked;return;}
  if(e.target.id==='social-platform'){
    socialView.platform=e.target.value;
    resetSocial();render();return;
  }
  if(e.target.id==='trend-source') {trendSource=e.target.value;trendQuery='';render();return;}
  if(e.target.id==='strategy-month' && e.target.value) {strategyMonth=e.target.value;render();}
});
app.addEventListener('input',e=>{
  if(e.target.id==='tracker-query'){trackerQuery=e.target.value;document.querySelector('#tracker-rows').innerHTML=trackerRows();return;}
  if(e.target.name==='keyword' && ['social-search','feed-keyword'].includes(e.target.form?.id)){
    const form=e.target.form;
    clearTimeout(typingTimer);
    if(form.id==='social-search')socialView.keyword=e.target.value;
    if(e.target.value.trim().length>=2)typingTimer=setTimeout(()=>{if(form.isConnected)form.requestSubmit();},250);
    return;
  }
  if(e.target.id==='trend-query') {trendQuery=e.target.value;document.querySelector('#trend-list').innerHTML=trendList();return;}
  if(e.target.closest('#tiktok-import')) tiktokUrl=e.target.value;
  if(e.target.id==='strategy-query') {strategyQuery=e.target.value; document.querySelector('#strategy-results').innerHTML=marketingResults(); return;}
  if(e.target.id==='strategy-category') {strategyCategory=e.target.value; document.querySelector('#strategy-results').innerHTML=marketingResults(); return;}
  const name={'channel-filter':'channel','status-filter':'status','pillar-filter':'pillar','query-filter':'query'}[e.target.id];
  if(name){filter[name]=e.target.value;document.querySelector('#calendar-results').innerHTML=calendarView(calendarItems());}
});
app.addEventListener('submit',async event=>{
  if(event.target.id==='zernio-link'){
    event.preventDefault();
    const form=event.target;
    const input=Object.fromEntries(new FormData(form));
    const button=form.querySelector('button');
    const output=form.querySelector('output');
    button.disabled=true;
    output.textContent='Memeriksa unggahan…';
    try{
      const post=await api('/api/zernio/link','POST',input);
      if(!form.isConnected)return;
      const item=db.content.find(item=>item.id===input.contentId);
      if(item)item.zernio=post;
      document.querySelector('#tracker-rows').innerHTML=trackerRows();
      output.textContent='Tautan tersimpan. '+publicationLabels[post.status]+'.';
      form.reset();
    }catch(error){
      if(form.isConnected)output.textContent=error.message;
    }finally{button.disabled=false;}
    return;
  }

  if(event.target.id==='highlight-form'){event.preventDefault();await runHighlight(event.target);return;}
  if(event.target.id==='engagement-form'){event.preventDefault();const f=event.target;f.querySelector('output').textContent=(100*Number(f.elements.actions.value)/Number(f.elements.views.value)).toLocaleString('id-ID',{maximumFractionDigits:2})+'% interaksi per tayangan';return;}
  if(event.target.id==='ads-calc'){event.preventDefault();const data=new FormData(event.target),spend=Number(data.get('spend')),orders=Number(data.get('orders'));
    document.querySelector('#ads-result').textContent='ROAS '+number.format(Number((Number(data.get('revenue'))/spend).toFixed(2)))+'× · Biaya per pesanan '+(orders?'Rp'+number.format(Math.round(spend/orders)):'belum tersedia');return;}
  if(event.target.id==='feed-keyword'){event.preventDefault();clearTimeout(typingTimer);const keyword=new FormData(event.target).get('keyword').trim();if(!keyword)return;feed.topic=keyword;feed.brand='';document.querySelector('#feed-brand').value='';resetFeed();startFeed(true);return;}
  if(event.target.id==='feed-paste'){event.preventDefault();const src=playerUrl(new FormData(event.target).get('url'),'TikTok');if(src)playVideo(src);else notify('Gunakan tautan lengkap TikTok dengan /@akun/video/ID.');return;}
  if(event.target.id==='profile-name'){event.preventDefault();await saveProfile({action:'request',displayName:new FormData(event.target).get('displayName')});return;}
  if(event.target.id==='utm-form'){
    event.preventDefault();
    const data=new FormData(event.target),url=URL.parse(data.get('url')),slot=document.querySelector('#utm-output');
    if(!url || !['http:','https:'].includes(url.protocol)){slot.textContent='Isi URL tujuan dengan https:// atau http://.';return;}
    for(const key of ['source','medium','campaign'])url.searchParams.set('utm_'+key,data.get(key).trim());
    slot.textContent=url.href;return;
  }
  if(event.target.id==='social-search'){
    event.preventDefault();clearTimeout(typingTimer);
    const competitor=researchTab==='competitor';
    const brand=socialBrand();
    const handle=competitor && brand?.[socialView.platform];
    const keyword=handle || (competitor ? brand.name+' koper' : new FormData(event.target).get('keyword'));
    const request={platform:socialView.platform,keyword,days:0,mode:handle?'account':'keyword'};
    if(JSON.stringify(socialView.request)!==JSON.stringify(request)) resetSocial();
    await runSocial(request);
    return;
  }
  if(event.target.id!=='tiktok-import') return;
  event.preventDefault();
  if(tiktokBusy) return;
  const url=new FormData(event.target).get('url');
  tiktokUrl=url;
  tiktokBusy=true; tiktokVideo=null; tiktokMessage=''; render();
  try {
    const item=await api('/api/trends/tiktok','POST',{url});
    tiktokVideo={...item,capturedAt:new Date().toISOString()};
  } catch(error) {
    if(error.status===401) showLogin();
    else tiktokMessage=error.message;
  } finally {
    tiktokBusy=false;
    if(db && page()==='riset') render();
  }
});
const exportButton=document.querySelector('#export');
exportButton.innerHTML=icon('download')+' Ekspor CSV';
exportButton.addEventListener('click',exportCsv);
window.addEventListener('hashchange',()=>{resetFeed();render();reloadTracker();window.scrollTo(0,0);});
const navSheet=document.querySelector('#nav-sheet');
document.querySelector('#more-nav').addEventListener('click',()=>{if(db)navSheet.showModal();});
navSheet.addEventListener('click',event=>{if(event.target.closest('a'))navSheet.close();});
const floatingChat=document.querySelector('#chat-float');
function allowDrag(handle,panel){
  handle.addEventListener("dragstart",event=>event.preventDefault());
  let drag=null,moved=false;
  function position(x,y){
    const rect=panel.getBoundingClientRect();
    panel.style.left=Math.max(0,Math.min(innerWidth-rect.width,x))+'px';
    panel.style.top=Math.max(0,Math.min(innerHeight-rect.height,y))+'px';
    panel.style.right='auto';panel.style.bottom='auto';
  }
  handle.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    const rect=panel.getBoundingClientRect();
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top};moved=false;
    handle.setPointerCapture(e.pointerId);
  });
  handle.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)moved=true;
    if(moved)position(drag.left+dx,drag.top+dy);
  });
  handle.addEventListener('lostpointercapture',()=>{drag=null;});
  handle.addEventListener('click',e=>{if(moved && e.detail){e.preventDefault();e.stopImmediatePropagation();}moved=false;},true);
  handle.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[-24,0],ArrowRight:[24,0],ArrowUp:[0,-24],ArrowDown:[0,24]}[e.key];
    if(!delta)return;
    e.preventDefault();const rect=panel.getBoundingClientRect();position(rect.left+delta[0],rect.top+delta[1]);
  });
  function clamp(){if(panel.style.left && panel.getClientRects().length){const rect=panel.getBoundingClientRect();position(rect.left,rect.top);}}
  window.addEventListener('resize',clamp);
  new ResizeObserver(clamp).observe(panel);
}
const chatLauncher=document.querySelector('#chat-launch');
allowDrag(chatLauncher,chatLauncher);
allowDrag(document.querySelector('#chat-title'),floatingChat);
floatingChat.addEventListener('keydown',e=>{if(e.key==='Escape')floatingChat.close();});
document.querySelector('#copyright-year').textContent=new Intl.DateTimeFormat('en',{year:'numeric',timeZone:'Asia/Jakarta'}).format(new Date());
function openBubble(){
  if(!db)return;
  document.querySelector('#chat-float-body').hidden=false;
  document.querySelector('#chat-minimize').hidden=false;
  floatingChat.classList.remove('minimized');
  document.querySelector('#chat-float-body').innerHTML=chatPanel();floatingChat.show();updateChat();
  floatingChat.querySelector('[name=prompt]').focus();
}
chatLauncher.addEventListener('click',openBubble);
document.querySelector('#chat-minimize').addEventListener('click',()=>{
  floatingChat.classList.add('minimized');
  document.querySelector('#chat-float-body').hidden=true;
  document.querySelector('#chat-minimize').hidden=true;
  document.querySelector('#chat-restore').focus();
});
document.querySelector('#chat-restore').addEventListener('click',()=>{
  floatingChat.classList.remove('minimized');
  document.querySelector('#chat-float-body').hidden=false;
  document.querySelector('#chat-minimize').hidden=false;
  floatingChat.querySelector('input,[data-back-chat]')?.focus();
});
document.querySelector('#chat-close').addEventListener('click',()=>floatingChat.close());
floatingChat.addEventListener('close',()=>{document.querySelector('#chat-float-body').replaceChildren();if(!chatLauncher.hidden)chatLauncher.focus();});
document.addEventListener('click',event=>{
  if(event.target.closest('#chat-float a[href="#tugas"]'))floatingChat.close();
  if(event.target.closest('[data-back-chat]')){openBubble();return;}
  if(event.target.closest('[data-delete-archive]') && window.confirm('Hapus semua pesan dalam arsip akun Anda?')){
    const slot=event.target.closest('.archive');
    api('/api/shayla/archive','DELETE').then(()=>{if(slot.isConnected)openArchive();}).catch(error=>notify(error.message));return;
  }
  const btn=event.target.closest('.shayla-chat button');if(!btn||!db)return;
  if(btn.hasAttribute('data-show-archive'))openArchive();
  if(btn.dataset.askShayla)askShayla(btn.dataset.askShayla);
  if(btn.hasAttribute('data-clear-shayla') && window.confirm('Hapus percakapan dari jendela chat ini? Pesan yang Anda kirim masih tersedia di Arsip saya.'))clearChat();
});
document.addEventListener('submit',event=>{
  if(!event.target.matches('.shayla-form') || !db)return;
  event.preventDefault();const input=event.target.elements.prompt;
  if(!shaylaBusy && input.value.trim()){const msg=input.value.trim();input.value='';askShayla(msg,Boolean(event.target.elements.web?.checked));}
});
document.querySelector('#player-dialog').addEventListener('close',event=>event.target.querySelector('.player-frame').replaceChildren());
refresh().catch(error=>{
  showLogin();
  const message=document.querySelector('#login-error');
  message.textContent=error.message;message.hidden=false;
}).finally(()=>{
  document.querySelector('#workspace-loading')?.remove();
  if(!loginPanel.hidden)loginForm.elements.username.focus();
});

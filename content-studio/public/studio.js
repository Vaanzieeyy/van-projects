const paths = {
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
  riset:{title:'Riset',icon:'search',description:'Dokumentasikan sumber, temuan, dan hipotesis sebelum membuat brief.'},
  kalender:{title:'Kalender',icon:'calendar',description:'Atur jadwal tayang, platform, dan brief setiap konten.'},
  tugas:{title:'Tugas',icon:'tasks',description:'Lihat penugasan, tenggat, instruksi, dan progres Reva.'},
  strategi:{title:'Strategi Marketing',icon:'calendar',description:'Petakan momentum, target, channel, KPI, dan tugas Reva.'},
  vip:{title:'Laporan VIP',icon:'spark',description:'Tinjau tugas selesai dan laporan performa yang dikirim oleh Reva.'},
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
const privatePage = name => ['vip','strategi'].includes(name);
const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const logoutButton = document.querySelector('#logout');
let strategyMonth='2026-12';
let strategyCategory='';
let strategyQuery='';
let month = '2026-12';
let tableMode = false;
let filter = {channel:'',status:'',pillar:'',query:''};

function page() { const value = location.hash.slice(1); return Object.hasOwn(pages,value) && (!privatePage(value) || assignable()) ? value : 'dashboard'; }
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
  return {count:items.length,views:sum('views'),orders:sum('orders'),revenue:sum('revenue'),roas:spend>0 ? revenue/spend : null};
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
function dashboard() {
  const upcoming = sorted(db.content,'date').filter(i=>i.status!=='Tayang');
  const deadlines = sorted(db.tasks,'due').filter(i=>i.status!=='Selesai');
  const analytics = projectStats();
  return heading('Dashboard Konten','Ruang kerja tim marketing Metaverse Koper.',editable()?button('Konten baru','content'):`<a class="button primary" href="#vip">${icon('spark')} Laporan VIP</a>`) +
    `<section class="hero" aria-label="Rencana kampanye akhir tahun"><div><small>Rencana kampanye · Desember 2026</small><h2>Perjalanan Akhir Tahun</h2><p>Lima konten per hari, dari tips dan sketsa humor hingga demo produk dan promo BYEBYE2026.</p><a class="button" href="#kalender">Lihat kalender ${icon('right')}</a></div></section>
     <section class="stats" aria-label="Ringkasan">
       ${stat('Rencana konten',number.format(db.content.length),'Seluruh konten terdaftar','calendar')}
       ${stat('Dalam produksi',number.format(db.content.filter(i=>['Produksi','Review'].includes(i.status)).length),'Produksi dan review','spark','violet')}
       ${stat('Tugas aktif',number.format(deadlines.length),'Menunggu atau dikerjakan','tasks','amber')}
       ${stat('Pesanan tercatat',analytics.orders==null?'—':number.format(analytics.orders),analytics.count ? `${analytics.count} konten dengan laporan` : 'Belum ada laporan aktual','bars','teal')}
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
  bluesky:{name:'Bluesky',region:'Global',url:'https://bsky.app/'}
};
let researchTab = 'tren';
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

function research() {
  const offline = Boolean(db.demo);
  const showFeed = researchTab==='tren' && !offline;
  const activeClass = value => value?' aria-pressed="true"':' aria-pressed="false"';
  const note = showFeed ? 'Pilih topik, periksa sumbernya, lalu uji sudut konten untuk calon pembeli koper.' : 'Kumpulan sumber dan hipotesis tim sebelum masuk ke kalender produksi.';
  const tabs = offline?'':`<div class="research-tabs" role="group" aria-label="Tampilan riset">
    <button data-research-tab="tren"${activeClass(showFeed)}>Pantau tren</button><button data-research-tab="library"${activeClass(!showFeed)}>Riset tersimpan (${db.research.length})</button></div>`;
  const top = heading('Riset Konten',note,button('Riset baru','research'))+tabs;
  if (!showFeed) return top+(offline?'<p class="feed-notice">Pantau tren tersedia di aplikasi server.</p>':'')+
    `<div class="research-grid">${[...db.research].reverse().map(i=>`<article class="panel research-card">${tag(i.status)}${action('research',i.id,i.title)}<p>${text(i.angle || i.notes,'Belum ada catatan.')}</p><span class="subline">${text(i.channel)} · ${db.content.filter(c=>c.researchId===i.id).length} konten terkait</span>${/^https?:\/\//i.test(i.source) ? `<a href="${esc(i.source)}" class="text-link" target="_blank" rel="noopener noreferrer">Buka sumber ${icon('right')}</a>` : ''}</article>`).join('')||'<p class="empty">Belum ada riset.</p>'}</div>`;
  return top+`<div class="research-layout"><section class="panel feed-panel"><div class="panel-head"><div><h2>Topik populer</h2><p>Urutan mengikuti masing-masing sumber.</p></div>
    <button class="button" data-refresh-trends ${trendLoading?'disabled':''}>${trendLoading?'Memuat…':'Perbarui'}</button></div>
    <div class="feed-controls"><label class="form-field"><span>Sumber</span><select id="trend-source" aria-label="Sumber">${options(Object.keys(sources).map(id=>[id,sources[id].name+' · '+sources[id].region]),trendSource)}</select></label>
    <label class="form-field"><span>Cari topik</span><input id="trend-query" type="search" value="${esc(trendQuery)}" placeholder="Mis. liburan, bandara, packing"></label></div>
    <div id="trend-list">${trendList()}</div><div class="feed-foot"><a class="text-link" href="${sources[trendSource].url}" target="_blank" rel="noopener noreferrer">Buka ${sources[trendSource].name} ${icon('right')}</a></div></section>${tiktokPanel()}</div>`;
}

function startTrendResearch(item,source,capturedAt) {
  const existing = db.research.find(r=>r.source===item.url);
  if (existing) return openEditor('research',existing.id);
  openEditor('research',null,{title:item.title,source:item.url,channel:source.startsWith('YouTube')?'YouTube':'TikTok',status:'Perlu validasi',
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
  return heading('Performa Konten',pages.performa.description)+`<section class="stats">
    ${stat('Tayangan',val(s.views),'Total yang sudah dicatat','bars')}
    ${stat('Pesanan',val(s.orders),'Total yang sudah dicatat','tasks','teal')}
    ${stat('Omzet',val(s.revenue,currency),'Omzet yang sudah dicatat','spark','violet')}
    ${stat('ROAS',s.roas==null?'—':number.format(Math.round(s.roas*100)/100)+'×','Konten dengan omzet dan biaya','bars','amber')}
  </section><section class="panel">${panelHead('Laporan konten','Gunakan satu periode atribusi yang konsisten dan catat periodenya pada laporan.')}
  ${table(['Konten','Platform','Tayangan','Klik','Pesanan','Omzet','Biaya iklan','ROAS','KPI utama',''],sorted(db.content,'date').map(i=>[
    action('content',i.id,i.title),tag(i.channel),val(i.metrics?.views),val(i.metrics?.clicks),val(i.metrics?.orders),val(i.metrics?.revenue,currency),val(i.metrics?.spend,currency),roas(i.metrics),`<span class="row-title">${val(i.metrics?.kpiValue)}</span><span class="subline">${text(i.kpi)}</span>`,
    `<button class="button" data-edit="metrics" data-id="${esc(i.id)}">${editable()?(i.metrics?'Edit hasil':'Catat hasil'):'Lihat hasil'}</button>`
  ]),'Tambahkan konten sebelum mencatat hasil.')}</section>`;
}
const completedDate = value => value ? reportDate.format(new Date(value))+' WIB' : '—';
const safeEvidence = url => /^https?:\/\//i.test(url || '');
const evidenceLink = url => safeEvidence(url) ? `<a class="text-link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Buka bukti ${icon('right')}</a>` : '—';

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
function render() {
  const name=page();
  if(db?.profile) {
    const {profile,demo}=db;
    document.querySelector('#identity-name').textContent=profile.name;
    document.querySelector('#identity-title').textContent=profile.title;
    document.querySelector('#identity-avatar').textContent=profile.name.slice(0,1);
    document.querySelector('#identity-avatar').title=profile.title;
    document.querySelector('#demo-role-wrap').hidden=!demo;
    if(demo) demoRole.value=profile.id;
    logoutButton.hidden=demo;
  }
  document.querySelector('#crumb').textContent=pages[name].title;
  document.querySelector('#nav').innerHTML='<p class="nav-label">Ruang kerja</p>'+Object.entries(pages).filter(([key])=>!privatePage(key)||assignable()).map(([key,value])=>`<a href="#${key}" class="nav-link" aria-label="${value.title}" title="${value.title}" ${key===name?'aria-current="page"':''}>${icon(value.icon)}<span>${value.title}</span></a>`).join('');
  app.innerHTML=db ? ({dashboard,riset:research,kalender:calendar,tugas:tasks,performa:performance,vip,strategi:marketing}[name])() : '<p class="empty">Data tidak dapat dimuat. Muat ulang halaman untuk mencoba lagi.</p>';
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
    f('status','Status',{choices:stages})+ownerField(item.owner)+
    f('researchId','Riset terkait',{choices:db.research.map(i=>[i.id,i.title]),placeholder:'Pilih riset'})+
    f('kpi','KPI utama')+f('hook','Hook',{wide:true})+f('cta','CTA',{wide:true})+f('brief','Brief produksi',{type:'textarea',wide:true})+
    (id && db.tasks.some(i=>i.contentId===id) ? `<p class="dialog-note">Tugas terkait · ${db.tasks.filter(i=>i.contentId===id).map(i=>esc(i.title)).join(' · ')}</p>` : '');
  else if(kind==='tasks') {
    if (assignment) {
      markup=f('title','Nama tugas',{wide:true,required:true})+
        f('contentId','Konten terkait',{choices:db.content.filter(i=>i.owner==='Reva').map(i=>[i.id,i.title]),placeholder:'Pilih konten',wide:true})+
        f('strategyId','Momentum strategi',{choices:db.marketing.map(i=>[i.id,i.date+' · '+i.title]),placeholder:'Pilih momentum',wide:true})+
        ownerField('Reva')+f('due','Tenggat',{type:'date',required:true})+
        f('instructions','Instruksi dan hasil yang diharapkan',{type:'textarea',wide:true});
    } else {
      markup=`<p class="dialog-note"><strong>${esc(item.title)}</strong> · ${briefDate.format(dateObj(item.due))}</p>`+
        `<p class="dialog-note">PIC ${text(item.owner)}${item.assignedBy?' · Ditugaskan oleh '+esc(item.assignedBy):''}</p>`+
        (item.instructions ? `<div class="dialog-note instructions"><strong>Instruksi Vanza</strong><p>${esc(item.instructions)}</p></div>` : '')+
        f('status','Status',{choices:taskStages})+
        f('result','Ringkasan hasil',{type:'textarea',wide:true})+f('evidence','Tautan bukti (opsional)',{type:'url',wide:true});
    }
    if (item.result || item.completedBy) markup+=`<div class="dialog-note instructions"><strong>Laporan Reva</strong><p>${text(item.result)}</p>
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
  else markup=`<p class="dialog-note">${esc(item.title)}. Masukkan data aktual. Kolom kosong berarti belum tersedia.</p>`+
    [['views','Tayangan'],['clicks','Klik'],['orders','Pesanan'],['revenue','Omzet (Rp)'],['spend','Biaya iklan (Rp)']].map(([key,label])=>field(key,label,item.metrics?.[key],{type:'number'})).join('')+
    field('kpiValue','Hasil KPI utama'+(item.kpi?' · '+esc(item.kpi):''),item.metrics?.kpiValue,{type:'number'})+
    field('notes','Periode, sumber, dan catatan',item.metrics?.notes,{type:'textarea',wide:true})+
    (item.metrics?.reportedBy ? `<p class="dialog-note">Dicatat oleh ${esc(item.metrics.reportedBy)} · ${completedDate(item.metrics.updatedAt)}</p>` : '');
  const title=assignment?(id?'Detail penugasan':'Tugaskan ke Reva'):kind==='metrics'?(canEdit?'Catat performa':'Detail laporan'):(canEdit?(id?'Edit ':'Tambah '):'Detail ')+labels[kind];
  editor.innerHTML=`<form><div class="dialog-head"><h2 id="dialog-title">${title}</h2><button type="button" class="button icon" data-close aria-label="Tutup">${icon('close')}</button></div>
    <fieldset class="dialog-fields" ${canEdit?'':'disabled'}>${markup}<p class="dialog-error" role="alert" hidden></p></fieldset><div class="dialog-footer">
    ${id && ((editable() && kind==='research') || (assignable() && ['content','marketing'].includes(kind))) ? `<button type="button" class="button" data-create-related>${kind==='research'?'Buat konten':'Tugaskan ke Reva'}</button>` : ''}
    ${editable() && id && ['content','research'].includes(kind)?'<button class="button danger" type="button" data-delete>Hapus</button>':''}<button class="button" type="button" data-close>${canEdit?'Batal':'Tutup detail'}</button>${canEdit?'<button type="submit" class="button primary">Simpan</button>':''}</div></form>`;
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
async function api(path,method='GET',payload) {
  if (globalThis.contentStudioLocal) return globalThis.contentStudioLocal(path,method,payload,demoRole.value);
  const response=await fetch(path,{method,headers:{'X-Content-Studio':'1','X-Studio-Demo-Role':demoRole.value,...(payload===undefined?{}:{'Content-Type':'application/json'})},...(payload===undefined?{}:{body:JSON.stringify(payload)})});
  const result=await response.json();
  if(!response.ok) throw Object.assign(new Error(result.error||'Permintaan gagal.'),{status:response.status});
  return result;
}
function showLogin() {
  db=undefined;
  if(editor.open) editor.close();
  document.body.classList.add('login-visible');
  loginPanel.hidden=false;
  loginForm.elements.username.focus();
}
async function refresh() {
  try {
    db=await api('/api/state');
    loginPanel.hidden=true;
    document.body.classList.remove('login-visible');
    render();
  } catch(error) {
    if(error.status===401) showLogin();
    else throw error;
  }
}
loginForm.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=loginForm.querySelector('button');
  const message=document.querySelector('#login-error');
  message.hidden=true;
  button.disabled=true;
  try {
    await api('/api/login','POST',Object.fromEntries(new FormData(loginForm)));
    loginForm.reset();
    await refresh();
  } catch(error) {
    message.textContent=error.message;
    message.hidden=false;
  } finally {
    button.disabled=false;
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
  const columns=['Tanggal','Jam WIB','Judul','Platform','Format','Pilar','Status','PIC','Hook','CTA','Brief','KPI','Riset terkait','Tayangan','Klik','Pesanan','Omzet IDR','Biaya iklan IDR','Hasil KPI utama','Catatan metrik','Pelapor'];
  const rows=sorted(db.content,'date').map(i=>[
    i.date,i.time,i.title,i.channel,i.format,i.pillar,i.status,i.owner,i.hook,i.cta,i.brief,i.kpi,db.research.find(r=>r.id===i.researchId)?.title,
    i.metrics?.views,i.metrics?.clicks,i.metrics?.orders,i.metrics?.revenue,i.metrics?.spend,i.metrics?.kpiValue,i.metrics?.notes,i.metrics?.reportedBy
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
  if(target.dataset.researchTab) {researchTab=target.dataset.researchTab;render();return;}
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
  if(e.target.id==='trend-source') {trendSource=e.target.value;trendQuery='';render();return;}
  if(e.target.id==='strategy-month' && e.target.value) {strategyMonth=e.target.value;render();}
});
app.addEventListener('input',e=>{
  if(e.target.id==='trend-query') {trendQuery=e.target.value;document.querySelector('#trend-list').innerHTML=trendList();return;}
  if(e.target.closest('#tiktok-import')) tiktokUrl=e.target.value;
  if(e.target.id==='strategy-query') {strategyQuery=e.target.value; document.querySelector('#strategy-results').innerHTML=marketingResults(); return;}
  if(e.target.id==='strategy-category') {strategyCategory=e.target.value; document.querySelector('#strategy-results').innerHTML=marketingResults(); return;}
  const name={'channel-filter':'channel','status-filter':'status','pillar-filter':'pillar','query-filter':'query'}[e.target.id];
  if(name){filter[name]=e.target.value;document.querySelector('#calendar-results').innerHTML=calendarView(calendarItems());}
});
app.addEventListener('submit',async event=>{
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
window.addEventListener('hashchange',()=>{render();window.scrollTo(0,0);});
refresh().catch(render);

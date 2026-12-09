import {workflow} from './video-workflow.mjs';
const groups = new Set(['content','tasks','research','marketing']);
const fields = {
  content: ['title','date','time','channel','format','pillar','status','owner','hook','cta','brief','kpi','researchId'],
  tasks: ['title','contentId','owner','due','status','result','evidence','instructions','strategyId'],
  research: ['title','channel','status','source','notes','audience','angle','measure']
};
const numeric = ['views','likes','comments','shares','saves','clicks','orders','revenue','spend','kpiValue'];
function fail(message,status=400) {
  return Object.assign(new Error(message),{status});
}
function clean(group,input,db) {
  if (!input || typeof input !== 'object') throw fail('Data tidak valid.');
  const item = Object.fromEntries(fields[group].map(key => [key,String(input[key] ?? '').trim().slice(0,2000)]));
  if (!item.title) throw fail('Judul wajib diisi.');
  const date = group === 'tasks' ? item.due : item.date;
  if (group !== 'research' && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toJSON()?.slice(0,10) !== date)) throw fail('Tanggal tidak valid.');
  if (group === 'content' && item.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(item.time)) throw fail('Jam tayang tidak valid.');
  if (group === 'tasks' && item.contentId && !db.content.some(entry => entry.id === item.contentId)) throw fail('Konten terkait tidak ditemukan.');
  if (group === 'content' && item.researchId && !db.research.some(entry => entry.id === item.researchId)) throw fail('Riset terkait tidak ditemukan.');
  if (group === 'research' && item.source && !/^https?:\/\/[^\s]+$/i.test(item.source)) throw fail('Masukkan tautan sumber dengan http atau https.');
  return item;
}
export const profiles = {
  vanza:{id:'vanza',role:'head',name:'Vanza',title:'Head of Sales Marketing & Creative',canEdit:true,canAssign:true},
  reva:{id:'reva',role:'digital-marketing',name:'Reva',title:'Digital Marketing',canEdit:true}
};

const starterCompetitors = ['Roaming','Hanke','Danke'].map(name=>({id:name.toLowerCase(),name,TikTok:'',Instagram:''}));
export function workspaceState(db, profile, demo) {
  const own = item => item.owner === profile.name;
  return {
    profile:{...profile,...db.userProfiles?.[profile.id]},demo,
    ...(profile.role==='head'?{maintenance:(db.maintenanceReports||[]).slice(-7).reverse().map(({at,day,projects,queued,ready,findings})=>({at,day,projects,queued,ready,findings}))}:{}),
    videoWorkflow:(db.videoProjects||[]).filter(p=>profile.role==='head'||p.owner===profile.id).map(workflow),
    nameRequests:profile.canAssign?Object.entries(db.userProfiles??{}).filter(([,p])=>p.pending).map(([user,p])=>({user,...p.pending})):[],
    competitors:db.competitors ?? starterCompetitors,
    research:db.research,
    content:profile.canAssign ? db.content : db.content.filter(own),
    tasks:profile.canAssign ? db.tasks : db.tasks.filter(own),
    marketing:profile.canAssign ? db.marketing : []
  };
}

const taskPhases = ['Terbuka','Dikerjakan','Selesai'];
const strategyPhases = ['Belum mulai','Dalam proses','Selesai'];
const str = value => String(value ?? '').trim().slice(0,2000);

function changeTask(db, item, method, input, createId, profile) {
  const head=profile.role==='head' && profile.canAssign;
  if(!head && (method!=='PUT' || (input?.owner!==undefined && input.owner!==profile.name)))throw fail('Delegasi tugas hanya tersedia untuk Head.',403);
  if (head) {
    if(input?.owner!==undefined && input.owner!=='Reva' && (!item || item.owner!==input.owner))throw fail('Tugas hanya dapat didelegasikan kepada Reva.',400);
    if(method==='DELETE'){db.tasks.splice(db.tasks.indexOf(item),1);return {ok:true};}
    if (!['POST','PUT'].includes(method)) throw fail('Gunakan perubahan penugasan untuk mengelola tugas.',405);
    const assignment=clean('tasks',input,db);
    if (assignment.strategyId && !db.marketing.some(event=>event.id===assignment.strategyId)) throw fail('Momentum tidak ditemukan.');
    const {title,contentId,due,instructions,strategyId}=assignment;
    const details={title,contentId,due,instructions,strategyId,owner:'Reva'};
    if(item && input.status!==undefined){
      if(!taskPhases.includes(input.status))throw fail('Status tugas tidak valid.');
      Object.assign(details,{status:input.status,result:str(input.result??item.result),evidence:str(input.evidence??item.evidence)});
      completeTask(details,item,profile);
    }
    if (item) return Object.assign(item,details,{assignedBy:item.assignedBy || profile.name,assignedAt:item.assignedAt || new Date().toISOString()});
    const task={...details,id:createId(),status:'Terbuka',assignedBy:profile.name,assignedAt:new Date().toISOString()};
    db.tasks.push(task);
    return task;
  }
  if (method!=='PUT' || item.owner!==profile.name) throw fail('Hanya Vanza yang dapat memberikan tugas.',403);
  const {status}=input || {};
  if (!taskPhases.includes(status)) throw fail('Status tugas tidak valid.');
  const report={status,result:str(input.result),evidence:str(input.evidence)};
  completeTask(report,item,profile);
  return Object.assign(item,report);
}

function changeStrategy(item,method,input,profile) {
  if (!profile.canAssign) throw fail('Kalender strategi hanya untuk Vanza.',403);
  if (method!=='PUT') throw fail('Gunakan perubahan strategi untuk momentum yang tersedia.',405);
  if (!input || !strategyPhases.includes(input.status)) throw fail('Status strategi tidak valid.');
  const start=str(input.start);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || new Date(start).toJSON()?.slice(0,10)!==start || start>item.date) throw fail('Tanggal mulai harus paling lambat pada hari momentum.');
  return Object.assign(item,{start,status:input.status,goal:str(input.goal),channels:str(input.channels),kpi:str(input.kpi),work:str(input.work)});
}

function completeTask(item,previous,profile) {
  if (item.evidence && !/^https?:\/\/[^\s]+$/i.test(item.evidence)) throw fail('Gunakan tautan bukti dengan http atau https.');
  if (item.status === 'Selesai') {
    if (!item.result) throw fail('Isi ringkasan hasil sebelum menandai tugas selesai.');
    item.completedAt = previous?.completedAt || new Date().toISOString();
    item.completedBy = previous?.completedBy || profile.name;
  } else {
    item.completedAt = null;
    item.completedBy = null;
  }
}

function editProfile(db,input,actor,createId){
  const settings=db.userProfiles??={};
  const self=settings[actor.id]??={};
  if(input?.action==='photo'){
    const photo=input.photo;
    if(typeof photo!=='string' || photo.length>30000 || (photo && !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(photo)))throw fail('Unggah foto JPG, PNG, atau WebP yang valid.');
    self.photo=photo;
  }else if(input?.action==='request'){
    const name=String(input.displayName??'').trim().normalize('NFC');
    if(!/^[\p{L}][\p{L}\p{M} .'-]{0,59}$/u.test(name) || name===(self.displayName||actor.name))throw fail('Masukkan nama baru sepanjang 1–60 karakter.');
    self.pending={id:createId(),name};
  }else if(['approve','reject'].includes(input?.action)){
    if(!actor.canAssign)throw fail('Hanya Vanza yang dapat meninjau nama.',403);
    const person=Object.hasOwn(profiles,input.user)?settings[input.user]:null;
    if(!person?.pending || person.pending.id!==input.requestId)throw fail('Permintaan telah berubah. Muat ulang profil.',409);
    if(input.action==='approve')person.displayName=person.pending.name;
    delete person.pending;
  }else throw fail('Perubahan profil tidak tersedia.');
  return {id:actor.id,title:({photo:'Foto profil',request:'Pengajuan nama',approve:'Persetujuan nama',reject:'Penolakan nama'})[input.action]+' · '+(input.action==='approve'||input.action==='reject'?profiles[input.user].name:actor.name)};
}

export function applyChange(db, path, method, input, createId, profile) {
  if(path==='/api/profile' && method==='PUT' && profile)return editProfile(db,input,profile,createId);
  const parts = path.split('/').filter(Boolean);
  const [,group,id,mode] = parts;
  if (path==='/api/competitors' && method==='POST') {
    if (!profile?.canAssign) throw fail('Vanza mengelola daftar akun kompetitor.',403);
    const name=String(input?.name??'').trim();
    const handles={};
    if (!name || name.length>70) throw fail('Isi nama brand sepanjang 1–70 karakter.');
    for (const platform of ['TikTok','Instagram']) {
      const value=String(input?.[platform]??'').trim().replace(/^@/,'');
      if (value && !/^[a-z0-9._]{1,30}$/i.test(value)) throw fail('Periksa handle '+platform+'.');
      handles[platform]=value;
    }
    const rows=db.competitors ??= structuredClone(starterCompetitors);
    const existing=rows.find(r=>r.name.toLowerCase()===name.toLowerCase());
    if(existing) return Object.assign(existing,handles);
    const entry={id:createId(),name,...handles};
    rows.push(entry);
    return entry;
  }
  if (parts[0] !== 'api' || !groups.has(group) || parts.length > 4 || (mode && !(group === 'content' && mode === 'metrics' && method === 'PUT'))) throw fail('Halaman tidak ditemukan.',404);
  if (!['POST','PUT','DELETE'].includes(method) || (method === 'POST' ? id : !id)) throw fail('Metode tidak tersedia.',405);
  if (!profile || (group==='tasks' && !profile.canAssign && method!=='PUT') || (group==='marketing' && !profile.canAssign)) throw fail('Akses ini hanya untuk Vanza.',403);
  const index = db[group].findIndex(entry => entry.id === id);
  if (method !== 'POST' && index < 0) throw fail('Data tidak ditemukan.',404);
  const item = db[group][index];
  if (group==='tasks') return changeTask(db,item,method,input,createId,profile);
  if (group==='marketing') return changeStrategy(item,method,input,profile);
  if (!profile.canEdit) throw fail('Akses VIP hanya untuk meninjau konten dan laporan.',403);
  if (item && group!=='research' && !profile.canAssign && item.owner!==profile.name) throw fail('Data ini tidak ditugaskan kepada Anda.',403);
  const changes = () => {
    const updated = clean(group,input,db);
    if(group==='content'){
      updated.owner=profile.canAssign ? (input.owner || item?.owner || 'Reva') : profile.name;
      if(!Object.values(profiles).some(p=>p.name===updated.owner))throw fail('Pilih PIC tim yang terdaftar.');
    }
    return updated;
  };
  if (method === 'POST') {
    const item = {...changes(),id:createId()};
    if (group === 'content') item.metrics = null;
    db[group].push(item);
    return item;
  }
  if (method === 'DELETE') {
    if (group==='content' && db.tasks.some(task=>task.contentId===id && task.assignedBy==='Vanza')) throw fail('Konten masih terhubung ke penugasan Vanza.',409);
    db[group].splice(index,1);
    if (group === 'content') for (const task of db.tasks) if (task.contentId === id) task.contentId = '';
    if (group === 'research') for (const content of db.content) if (content.researchId === id) content.researchId = '';
    return {ok:true};
  }
  if (mode === 'metrics') {
    if (!input || typeof input !== 'object') throw fail('Metrik tidak valid.');
    const metrics = {};
    for (const key of numeric) {
      const value = input[key] === '' || input[key] == null ? null : Number(input[key]);
      if (value !== null && (!Number.isSafeInteger(value) || value < 0)) throw fail('Metrik harus berupa angka bulat positif atau nol.');
      metrics[key] = value;
    }
    const notes = String(input.notes ?? '').trim().slice(0,2000);
    if (!notes && Object.values(metrics).every(value=>value===null)) throw fail('Isi minimal satu metrik atau catatan laporan.');
    item.metrics = {...metrics,notes,updatedAt:new Date().toISOString(),reportedBy:profile.name};
    return item;
  }
  const patch=changes();
  if (group==='content' && item.tracking && item.channel!==patch.channel) delete item.tracking;
  Object.assign(item,patch);
  return item;
}

export function upgradeState(db, seed) {
  if (db.planVersion >= seed.planVersion) return db;
  if ((db.planVersion || 0) < 2) {
    const incoming = seed.content.filter(entry => entry.id.startsWith('des-'));
    const existingIds = new Set(db.content.map(entry => entry.id));
    const existingResearch = new Set(db.research.map(entry => entry.id));
    if (!existingResearch.has('riset-4')) {
      db.research.push(structuredClone(seed.research.find(entry => entry.id==='riset-4')));
      existingResearch.add('riset-4');
    }
    for (const entry of incoming) {
      if (!existingIds.has(entry.id)) db.content.push({...entry,researchId:existingResearch.has(entry.researchId)?entry.researchId:''});
    }
    const scheduled = new Map(seed.content.map(entry=>[entry.id,entry]));
    for (const entry of db.content) {
      const plan = scheduled.get(entry.id);
      if (plan?.date===entry.date && entry.time === undefined) entry.time = plan.time;
    }
  }
  const previousTeams = new Set(['Tim Creative','Tim Social','Tim Performance','Tim Sales']);
  for (const entry of [...db.content,...db.tasks]) {
    if (previousTeams.has(entry.owner)) entry.owner = 'Reva';
  }
  if (!Array.isArray(db.marketing)) db.marketing = structuredClone(seed.marketing);
  db.planVersion = seed.planVersion;
  return db;
}

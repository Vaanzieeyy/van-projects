import {createHash, timingSafeEqual} from 'node:crypto';

const fail=(message,status=400)=>Object.assign(new Error(message),{status});
const host='https://zernio.com/api/v1/';
const clean=(value,max=100)=>typeof value==='string' && /^[a-zA-Z0-9_.:@/-]+$/.test(value) ? value.slice(0,max) : null;
const instant=value=>typeof value==='string' && Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
const statuses=new Set(['success','failed','pending','skipped']);
const postStatuses=new Set(['draft','scheduled','pending','publishing','published','failed','partial','partially_published','cancelled','canceled']);
const platformStatuses=new Set(['pending','publishing','published','failed','skipped','success']);
const maxLogs=300;
export const logsEnabled=(env=process.env)=>env.ZERNIO_LOGS_ENABLED==='true' && Boolean(env.ZERNIO_API_KEY?.trim());

export function cronAuthorized(header,secret){
  if(!secret || typeof header!=='string')return false;
  const a=Buffer.from(header),b=Buffer.from('Bearer '+secret);
  return a.length===b.length && timingSafeEqual(a,b);
}
export function zernioClient({env=process.env,request=fetch}={}){
  async function get(path,query={}){
    if(!logsEnabled(env))throw fail('Integrasi Zernio belum diaktifkan.',503);
    const url=new URL(path,host);
    for(const [key,value] of Object.entries(query))url.searchParams.set(key,String(value));
    let response;
    try{response=await request(url,{method:'GET',headers:{Authorization:'Bearer '+env.ZERNIO_API_KEY,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(4500)});}
    catch{throw fail('Zernio tidak dapat dihubungi.',502);}
    if(!response.ok)throw fail('Zernio menolak permintaan (HTTP '+response.status+').',response.status===429?429:502);
    try{return await response.json();}catch{throw fail('Respons Zernio tidak valid.',502);}
  }
  return {list:query=>get('logs',query),post:postId=>{
    if(!validPostId(postId))throw fail('ID post Zernio tidak valid.');
    return get('posts/'+encodeURIComponent(postId));
  }};
}
export function validPostId(id){return typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);}
export function normalizeLog(row){
  const at=instant(row?.created_at);
  if(!at)return null;
  const type=clean(row.type),action=clean(row.action),platform=clean(row.platform),status=statuses.has(row.status)?row.status:'unknown';
  // Raw bodies, messages, metadata, IP addresses and user agents are deliberately excluded.
  const statusCode=Number.isInteger(row.status_code)&&row.status_code>=100&&row.status_code<=599?row.status_code:null;
  const fingerprint=JSON.stringify([at,type,action,platform,status,statusCode,clean(row.request_id),clean(row.account_id),clean(row.user_id),clean(row.error_code),clean(row.api_key_id),clean(row.path)]);
  return {id:createHash('sha256').update(fingerprint).digest('hex'),at,type,action,platform,status,statusCode};
}
export async function collectLogs(client,{now=new Date(),days=1,maxPages=4}={}){
  const to=now.toISOString(),from=new Date(now.getTime()-days*86400000).toISOString(),logs=[];
  let partial=false;
  for(let page=0;page<maxPages;page++){
    const data=await client.list({type:'all',days,from,to,limit:100,skip:page*100});
    if(!Array.isArray(data?.logs)||typeof data.pagination?.hasMore!=='boolean')throw fail('Format log Zernio tidak dikenal.',502);
    if(data.logs.length>100)throw fail('Ukuran halaman log tidak valid.',502);
    logs.push(...data.logs.map(normalizeLog).filter(Boolean));
    if(!data.pagination.hasMore)return {logs,from,to,partial:false};
    if(!data.logs.length)throw fail('Pagination Zernio tidak konsisten.',502);
    partial=true;
  }
  return {logs,from,to,partial};
}
export function normalizePost(data,expectedId,now=new Date()){
  const post=data?.post;
  if(!post || post._id!==expectedId || !Array.isArray(post.platforms)||!post.platforms.length||post.platforms.length>100)throw fail('Respons post Zernio tidak sesuai.',502);
  const platforms=post.platforms.map(p=>({
    platform:clean(p.platform)??'unknown',
    status:platformStatuses.has(p.status)?p.status:'unknown',
    url:safePostUrl(p.platformPostUrl)
  }));
  const providerStatus=postStatuses.has(post.status)?post.status:'unknown';
  const published=platforms.every(p=>p.status==='published'||p.status==='success');
  const failed=platforms.some(p=>p.status==='failed');
  const anyPublished=platforms.some(p=>p.status==='published'||p.status==='success');
  const status=providerStatus==='published'&&published?'published':
    anyPublished&&failed?'partial':providerStatus==='failed'?'failed':
    ['partial','partially_published'].includes(providerStatus)?'partial':providerStatus==='published'?'unknown':providerStatus;
  return {postId:expectedId,status,platforms,checkedAt:now.toISOString()};
}
function safePostUrl(value){
  if(typeof value!=='string'||value.length>1000)return null;
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password?url.origin+url.pathname:null;}catch{return null;}
}
export function linkPost(db,contentId,postId){
  const row=db.content.find(c=>c.id===contentId);
  if(!row)throw fail('Konten tidak ditemukan.',404);
  if(!validPostId(postId))throw fail('Isi ID post Zernio yang valid.');
  if(!['Terjadwal','Tayang'].includes(row.status))throw fail('Hubungkan hanya konten yang sudah terjadwal atau tayang.',409);
  if(db.content.some(c=>c.id!==contentId&&c.zernio?.postId===postId))throw fail('Post sudah terhubung ke konten lain.',409);
  if(row.zernio?.postId===postId)return row.zernio;
  row.zernio={postId,status:'unverified',platforms:[],checkedAt:null};
  return row.zernio;
}
export function applySync(db,batch,checks,now=new Date()){
  const previous=db.zernioLogs??{};
  const cutoff=now.getTime()-30*86400000;
  const records=[...(previous.records??[]),...batch.logs].filter(r=>Date.parse(r.at)>=cutoff);
  const unique=[...new Map(records.map(r=>[r.id,r])).values()].sort((a,b)=>b.at.localeCompare(a.at));
  const newer=previous.lastSync && Date.parse(previous.lastSync)>now.getTime();
  if(!newer)db.zernioLogs={records:unique.slice(0,maxLogs),lastSync:now.toISOString(),from:batch.from,to:batch.to,partial:batch.partial,retentionLimited:unique.length>maxLogs||Boolean(previous.retentionLimited),lastError:null};
  for(const check of checks){
    const row=db.content.find(c=>c.id===check.contentId&&c.zernio?.postId===check.postId);
    if(!row||!['Terjadwal','Tayang'].includes(row.status))continue;
    if(Date.parse(row.zernio.checkedAt)>Date.parse(check.checkedAt))continue;
    if(check.error){row.zernio={...row.zernio,checkedAt:check.checkedAt,verificationError:true};continue;}
    row.zernio={...check,contentId:undefined};
    if(check.status==='published'&&row.status==='Terjadwal')row.status='Tayang';
  }
  return logSummary(db);
}
export function logSummary(db){
  const data=db.zernioLogs??{},records=data.records??[];
  const failures=records.filter(r=>r.status==='failed'||r.statusCode>=400);
  const breakdown={};
  for(const row of failures){const label=String(row.statusCode??'unknown');breakdown[label]=(breakdown[label]??0)+1;}
  return {lastSync:data.lastSync??null,from:data.from??null,to:data.to??null,partial:Boolean(data.partial),retentionLimited:Boolean(data.retentionLimited),lastError:data.lastError??null,count:records.length,failed:failures.length,breakdown,linked:db.content.filter(c=>c.zernio?.postId).length,verificationErrors:db.content.filter(c=>c.zernio?.verificationError).length};
}
export function logView(db){return {...logSummary(db),records:db.zernioLogs?.records??[]};}
export function diagnosticReport(db){
  const s=logSummary(db);
  if(!s.lastSync)return {source:'Ruang kerja',text:'Belum ada hasil sinkronisasi Zernio. Buka Log Aktivitas untuk memeriksa koneksi dan menjalankan sinkronisasi.'};
  const hints=[];
  if(s.breakdown['401']||s.breakdown['403'])hints.push('Periksa izin API dan koneksi akun.');
  if(s.breakdown['429'])hints.push('Kurangi frekuensi permintaan dan periksa batas API.');
  if(Object.keys(s.breakdown).some(k=>Number(k)>=500))hints.push('Periksa gangguan provider sebelum mencoba ulang.');
  if(s.breakdown['unknown'])hints.push('Buka log asli di Zernio untuk memeriksa detail error.');
  return {source:'Ruang kerja',text:['Sinkron terakhir: '+new Date(s.lastSync).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB.',s.failed+' kegagalan dari '+s.count+' log tersimpan. '+s.linked+' konten terhubung.',s.partial?'Jendela pengambilan terakhir belum lengkap.':'',s.retentionLimited?'Riwayat dibatasi hingga 300 log.':'',s.verificationErrors?s.verificationErrors+' post belum berhasil diverifikasi.':'',s.lastError?'Sinkronisasi terakhir mengalami kendala.':'',...hints,'Status tayang diverifikasi dari Get Post, bukan log.'].filter(Boolean).join('\n')};
}
export async function syncZernio({store,client=zernioClient(),authorize=()=>true,now=new Date()}){
  const db=await store.get();
  if(!authorize(db))throw fail('Akses ditolak.',403);
  let batch;
  try{batch=await collectLogs(client,{now});}
  catch(error){
    await store.change(current=>{if(!authorize(current))throw fail('Akses ditolak.',403);current.zernioLogs??={records:[]};if(!current.zernioLogs.lastSync||Date.parse(current.zernioLogs.lastSync)<=now.getTime())current.zernioLogs.lastError='Sinkronisasi gagal. Periksa koneksi Zernio.';});
    throw error;
  }
  const linked=db.content.filter(c=>c.zernio?.postId&&['Terjadwal','Tayang'].includes(c.status)).sort((a,b)=>String(a.zernio.checkedAt??'').localeCompare(String(b.zernio.checkedAt??''))).slice(0,8);
  const checks=await Promise.all(linked.map(async row=>{
    const postId=row.zernio.postId;
    try{return {...normalizePost(await client.post(postId),postId,now),contentId:row.id};}
    catch{return {contentId:row.id,postId,checkedAt:now.toISOString(),error:true};}
  }));
  return store.change(current=>{if(!authorize(current))throw fail('Akses ditolak.',403);return applySync(current,batch,checks,now);});
}

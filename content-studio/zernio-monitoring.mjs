import {readWithBackoff} from './provider-read.mjs';
import {createHash,randomUUID,timingSafeEqual} from 'node:crypto';

const origin='https://zernio.com/api/v1';
export const logDays=30;
const pageSize=50;
const maxPages=4;
const postBatch=12;
const leaseMs=90_000;
const identifier=/^[A-Za-z0-9_-]{1,100}$/;
const platforms=new Set('tiktok instagram facebook youtube linkedin twitter threads pinterest reddit bluesky googlebusiness telegram snapchat whatsapp'.split(' '));
const logStatuses=new Set(['success','failed','pending','skipped']);
const actions=new Set(['publish','retry','media_upload','post.published','post.failed','post.partial','post.scheduled','post.updated','post.cancelled']);
export const publicationLabels={
  published:'Tayang',partial:'Sebagian tayang',failed:'Gagal tayang',pending:'Menunggu publikasi',
  cancelled:'Dibatalkan',removed:'Dihapus dari platform',unknown:'Belum diketahui'
};
const messages={
  credentials:'Zernio menolak akses. Head perlu memeriksa izin koneksi.',
  missing:'Unggahan tidak ditemukan di Zernio.',
  rate:'Batas permintaan Zernio tercapai. Coba lagi nanti.',
  unavailable:'Zernio sedang tidak dapat dihubungi.',
  timeout:'Zernio tidak merespons tepat waktu.',
  schema:'Format data dari Zernio berubah.'
};
const fail=(message,status,code)=>Object.assign(new Error(message),{status,code});
const providerError=code=>fail(messages[code],code==='missing'?404:code==='rate'?429:502,code);
const iso=value=>typeof value==='string' && Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
const platform=value=>platforms.has(value)?value:'other';
const enabled=env=>env.ZERNIO_LOGS_ENABLED==='true';

export function acceptsCron(auth,secret) {
  if(typeof secret!=='string' || secret.length<32 || typeof auth!=='string')return false;
  const expected=Buffer.from('Bearer '+secret), actual=Buffer.from(auth);
  return expected.length===actual.length && timingSafeEqual(expected,actual);
}

export function zernioClient({env=process.env,request=fetch}={}) {
  function requireConnection(){
    if(!enabled(env))throw fail('Sinkronisasi Zernio dinonaktifkan.',503);
    if(!env.ZERNIO_API_KEY?.trim())throw fail('Koneksi Zernio belum dikonfigurasi.',503);
  }
  async function get(path,query,{monitoring=true}={}){
    if(monitoring)requireConnection();
    else if(!env.ZERNIO_API_KEY?.trim())throw fail('Atur ZERNIO_API_KEY di environment server deployment ini.',503);
    const url=new URL(origin+path);
    if(query)url.search=new URLSearchParams(query).toString();
    const signal=AbortSignal.timeout(4500);
    let response;
    try{
      response=await readWithBackoff(request,url,{method:'GET',headers:{Authorization:'Bearer '+env.ZERNIO_API_KEY.trim(),Accept:'application/json'},redirect:'error',signal});
    }catch{
      throw providerError(signal.aborted?'timeout':'unavailable');
    }
    if(!response.ok){
      const code={401:'credentials',403:'credentials',404:'missing',429:'rate'}[response.status];
      throw providerError(code??'unavailable');
    }
    try{return await response.json();}catch{
      throw providerError(signal.aborted?'timeout':'schema');
    }
  }
  return {
    requireConnection,
    async verifyCredential(){
      const data=await get('/auth/verify',null,{monitoring:false});
      if(data?.valid===false)throw providerError('credentials');
      if(data?.valid!==true)throw providerError('schema');
      return {verified:true,checkedAt:new Date().toISOString()};
    },
    async listKeys(){
      const data=await get('/api-keys',null,{monitoring:false});
      if(!Array.isArray(data?.apiKeys))throw providerError('schema');
      return {keys:data.apiKeys.map(row=>({
        name:typeof row?.name==='string'?row.name.slice(0,120):'Tanpa nama',
        expiresAt:iso(row?.expiresAt)
      }))};
    },
    async logs(until,{smoke=false}={}){
      const records=new Map();
      const from=new Date(Date.parse(until)-logDays*86400000).toISOString();
      let hasMore=false;
      for(let page=0;page<(smoke?1:maxPages);page++){
        const data=await get('/logs',{type:'publishing',days:logDays,limit:smoke?1:pageSize,skip:page*pageSize,from,to:until});
        if(!Array.isArray(data?.logs) || typeof data.pagination?.hasMore!=='boolean')throw providerError('schema');
        for(const row of data.logs){
          const at=iso(row?.created_at);
          if(!at || at<from || at>until)continue;
          const status=logStatuses.has(row.status)?row.status:'unknown';
          const action=actions.has(row.action)?row.action:'other';
          const network=platform(row.platform);
          const key=createHash('sha256').update(JSON.stringify([row.id,row._id,row.request_id,row.account_id,at,network,row.action,row.status])).digest('hex');
          records.set(key,{at,platform:network,action,status});
        }
        hasMore=data.pagination.hasMore;
        if(!hasMore)break;
      }
      return {entries:[...records.values()].sort((a,b)=>b.at.localeCompare(a.at)),hasMore};
    },
    async post(postId,checkedAt){
      if(typeof postId!=='string' || !identifier.test(postId))throw fail('Isi ID unggahan Zernio yang valid.',400);
      const {post}=await get('/posts/'+postId)??{};
      if(post?._id!==postId || !Array.isArray(post.platforms) || post.platforms.length>100)throw providerError('schema');
      const targets=post.platforms.map(target=>{
        let status='unknown';
        const time=iso(target?.publishedAt);
        if(target?.status==='published')status=target.removedFromPlatformAt?'removed':time && time>checkedAt?'pending':'published';
        if(['failed','cancelled'].includes(target?.status))status=target.status;
        if(['pending','processing','uploading'].includes(target?.status))status='pending';
        return {platform:platform(target?.platform),status};
      });
      const statuses=targets.map(target=>target.status);
      let status='unknown';
      if(statuses.length && statuses.every(value=>value==='published'))status='published';
      else if(statuses.includes('published'))status='partial';
      else if(statuses.includes('unknown'))status='unknown';
      else if(statuses.includes('pending'))status='pending';
      else if(statuses.includes('failed'))status='failed';
      else if(statuses.includes('removed'))status='removed';
      else if(statuses.includes('cancelled'))status='cancelled';
      return {checkedAt,status,targets};
    }
  };
}

export function zernioView(db,env=process.env) {
  const snapshot=db.zernio?.logs;
  return {
    state:!enabled(env)?'disabled':!env.ZERNIO_API_KEY?.trim()?'setup':'ready',
    days:logDays,limit:maxPages*pageSize,
    entries:snapshot?.entries??[],hasMore:snapshot?.hasMore??false,
    syncedAt:snapshot?.syncedAt??null,attemptedAt:db.zernio?.attemptedAt??null,
    error:messages[db.zernio?.error]??null
  };
}

export function linkZernio(db,input,snapshot){
  const item=db.content.find(row=>row.id===input.contentId);
  if(!item)throw fail('Konten tidak ditemukan.',404);
  if(db.content.some(row=>row!==item && row.zernio?.postId===input.postId))throw fail('ID unggahan sudah terhubung ke konten lain.',409);
  if(item.zernio?.postId===input.postId && item.zernio.checkedAt>snapshot.checkedAt)return item;
  item.zernio={postId:input.postId,revision:randomUUID(),...snapshot};
  return item;
}

export async function syncZernio({store,client,authorize=()=>{},audit=()=>{}}) {
  client.requireConnection();
  const started=Date.now();
  const run=randomUUID();
  const at=new Date(started).toISOString();
  const linked=await store.change(db=>{
    authorize(db);
    db.zernio??={};
    if(db.zernio.run?.expires>started)throw fail('Sinkronisasi sedang berjalan.',409);
    db.zernio.run={id:run,expires:started+leaseMs};
    return db.content.filter(row=>row.zernio?.postId)
      .sort((a,b)=>(a.zernio.attemptedAt??a.zernio.checkedAt).localeCompare(b.zernio.attemptedAt??b.zernio.checkedAt))
      .slice(0,postBatch).map(row=>({id:row.id,postId:row.zernio.postId,revision:row.zernio.revision}));
  });
  const logs=client.logs(at).then(value=>({value}),error=>({error:error.code??'unavailable'}));
  const results=[];
  for(let index=0;index<linked.length;index+=4){
    const group=await Promise.all(linked.slice(index,index+4).map(async row=>{
      try{return {...row,snapshot:await client.post(row.postId,new Date().toISOString())};}
      catch(error){return {...row,error:error.code??'unavailable'};}
    }));
    results.push(...group);
    if(group.some(result=>['rate','credentials'].includes(result.error)))break;
  }
  const report=await logs;
  return store.change(db=>{
    if(db.zernio?.run?.id!==run)throw fail('Sinkronisasi ini digantikan oleh proses yang lebih baru.',409);
    delete db.zernio.run;
    db.zernio.attemptedAt=at;
    db.zernio.error=report.error??null;
    if(report.value)db.zernio.logs={...report.value,syncedAt:at};
    let checked=0,failed=0;
    for(const result of results){
      const item=db.content.find(row=>row.id===result.id);
      if(!item || item.zernio?.revision!==result.revision)continue;
      item.zernio={...item.zernio,...result.snapshot,attemptedAt:at,error:messages[result.error]??null};
      if(result.error)failed++;else checked++;
    }
    audit(db,{checked,failed});
    return {logs:zernioView(db),checked,failed};
  });
}

export function zernioReport(content,monitor) {
  if(monitor.state==='disabled')return 'Sinkronisasi Zernio dinonaktifkan.';
  if(monitor.state==='setup')return 'Head perlu menghubungkan Zernio sebelum status unggahan dapat diperiksa.';
  const linked=content.filter(item=>item.zernio);
  if(!linked.length)return 'Belum ada konten yang ditautkan ke unggahan Zernio dalam ruang kerja Anda.';
  const time=new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'});
  const counts=Object.entries(publicationLabels).map(([value,label])=>{
    const count=linked.filter(item=>!item.zernio.error && item.zernio.status===value).length;
    return count?label+' '+count:null;
  }).filter(Boolean);
  const failed=linked.filter(item=>item.zernio.error).length;
  if(failed)counts.push('pemeriksaan gagal '+failed);
  const summary=linked.slice(0,10).map(({title,zernio:post})=>{
    const targets=post.targets.map(target=>(target.platform==='other'?'platform lain':target.platform)+' '+publicationLabels[target.status]);
    return '• '+title+' | '+(post.error?'Pemeriksaan gagal. '+post.error:publicationLabels[post.status])+
      (targets.length?' | '+targets.join(', '):'')+' | Data terakhir '+time.format(new Date(post.checkedAt))+' WIB';
  });
  return ['Zernio mencatat '+linked.length+' konten tertaut. '+counts.join(', ')+'.',
    ...summary,...(linked.length>10?['Tracker Konten memuat status tautan lainnya.']:[]),
    ...(monitor.error?['Log aktivitas gagal diperbarui. '+monitor.error]:[])].join('\n');
}

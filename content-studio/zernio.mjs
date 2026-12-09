import {readWithBackoff} from './provider-read.mjs';
import {randomUUID} from 'node:crypto';

const fail=(message,status=400)=>{throw Object.assign(new Error(message),{status});};
export const liveEnabled=()=>process.env.VERCEL_ENV==='production'&&process.env.ZERNIO_PUBLISH_ENABLED==='true';
export const configured=()=>Boolean(process.env.ZERNIO_API_KEY);
const videoPlatforms=new Set(['instagram','threads','facebook','twitter','youtube','tiktok']);
export function client(env=process.env,request=fetch){
  let profileId=env.ZERNIO_PROFILE_ID;
  async function profile(){
    if(profileId)return profileId;
    const data=await call('profiles',{limit:'2'});
    if(data.profiles?.length!==1||!data.profiles[0]._id||data.total>1)fail('Pilih profil Metaverse dengan mengisi ZERNIO_PROFILE_ID di Vercel.',503);
    profileId=data.profiles[0]._id;
    return profileId;
  }
  async function call(path,params={},body,extra={}){
    if(!env.ZERNIO_API_KEY)fail('Koneksi Zernio belum diatur untuk profil brand.',503);
    const url=new URL('https://zernio.com/api/v1/'+path);
    url.search=new URLSearchParams(params);
    const options={method:body?'POST':'GET',headers:{Authorization:'Bearer '+env.ZERNIO_API_KEY,'Content-Type':'application/json',...extra},body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(10000)};
    const r=body?await request(url,options):await readWithBackoff(request,url,options);
    if(!r.ok)fail(({401:'Kunci Zernio ditolak.',403:'Akses atau paket Zernio belum mengizinkan permintaan ini.',429:'Kuota Zernio sedang penuh. Coba lagi nanti.'})[r.status]||'Zernio menolak permintaan. Periksa akun dan konfigurasi posting.',r.status===429?429:502);
    return r.json();
  }
  return {
    async logs({skip=0,to}={}){
      const now=Date.now(),end=to===undefined?now:Date.parse(to);
      if(!Number.isSafeInteger(skip)||skip<0||!Number.isFinite(end)||end>now||end<now-86400000)fail('Periode log kedaluwarsa. Perbarui daftar.');
      const until=new Date(end).toISOString(),from=new Date(end-86400000).toISOString();
      const profileId=await profile();
      const data=await call('logs',{type:'all',profileId,days:'2',from,to:until,limit:'50',skip:String(skip)});
      if(!Array.isArray(data.logs))fail('Format log Zernio belum dikenali.',502);
      const rows=data.logs.filter(l=>l&&(!l.profile_id||l.profile_id===profileId)&&Date.parse(l.created_at)>=end-86400000&&Date.parse(l.created_at)<=end).map(l=>({
        at:l.created_at,action:String(l.operation_id||l.action||l.type||'Aktivitas').slice(0,100),platform:String(l.platform||'').slice(0,32),
        status:['success','failed','pending','skipped'].includes(l.status)?l.status:null,
        http:Number.isInteger(l.status_code)?l.status_code:null
      })).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
      return {to:until,rows,next:data.pagination?.hasMore&&data.logs.length?skip+data.logs.length:null};
    },
    async accounts(){
      const data=await call('accounts',{profileId:await profile(),category:'social',status:'connected',excludeHidden:'true'});
      return data.accounts.filter(a=>videoPlatforms.has(a.platform)&&a.enabled!==false).map(a=>({id:a._id,platform:a.platform,label:a.username||a.displayName||a.platform}));
    },
    async report(){
      const data=await call('analytics',{profileId:await profile(),source:'all',sortBy:'date',order:'desc',limit:'50'});
      if(!Array.isArray(data.posts))fail('Format laporan Zernio belum dikenali.',502);
      return {at:new Date().toISOString(),rows:data.posts.flatMap(p=>{
        const slices=p.platforms?.length?p.platforms:p.platform?[{platform:p.platform,analytics:p.analytics,platformPostUrl:p.platformPostUrl}]:[];
        return slices.filter(s=>s.platform).map(s=>({
          post:String(p.latePostId||p._id||''),title:String(p.content||'Unggahan').slice(0,160),platform:s.platform,
          account:s.accountUsername||s.accountId||'',published:p.publishedAt||null,status:s.syncStatus||p.status||'',
          metrics:Object.fromEntries(['views','likes','comments','shares','saves','reach','impressions'].map(k=>[k,Number.isFinite(s.analytics?.[k])?s.analytics[k]:null]))
        }));
      })};
    },
    async tiktok(id){return call('accounts/'+encodeURIComponent(id)+'/tiktok/creator-info',{mediaType:'video'});},
    async media(asset,bytes){
      const info=await call('media/presign',{}, {filename:asset.id+'.mp4',contentType:'video/mp4',size:bytes.length});
      if(![info.uploadUrl,info.publicUrl].every(s=>typeof s==='string'&&URL.canParse(s)&&new URL(s).protocol==='https:'))fail('Zernio belum memberikan lokasi penyimpanan media.',502);
      const r=await request(info.uploadUrl,{method:'PUT',headers:{'Content-Type':'video/mp4'},body:bytes,redirect:'error',signal:AbortSignal.timeout(20000)});
      if(!r.ok)fail('Transfer MP4 ke Zernio gagal.',502);
      return info.publicUrl;
    },
    async schedule(id,approval,media){
      const data=await call('posts',{}, {content:approval.caption,scheduledFor:approval.schedule,timezone:'Asia/Jakarta',publishNow:false,externalId:id,
        title:approval.caption.slice(0,90),mediaItems:[{type:'video',url:media}],platforms:[{platform:approval.account.platform,accountId:approval.account.id}],...(approval.tiktok?{tiktokSettings:approval.tiktok}:{})},{'Idempotency-Key':id});
      if(!data.post?._id)fail('Zernio belum mengonfirmasi ID posting.',502);
      return {id:data.post._id,status:data.post.status||'accepted'};
    },
    async lookup(id,remote){
      const data=remote?await call('posts/'+encodeURIComponent(remote)):await call('posts',{externalId:id,profileId:await profile()});
      const post=remote?data.post:data.posts?.find(p=>p.externalId===id);
      if(!post)return null;
      const channels=(post.platforms||[]).map(item=>{
        const url=URL.parse(item.platformPostUrl||'');
        return {platform:String(item.platform||'').slice(0,40),status:String(item.status||'pending').slice(0,40),url:url?.protocol==='https:'&&!url.username&&!url.password?url.href:null};
      });
      return {id:post._id,status:post.status||'accepted',channels};
    }
  };
}

export async function syncReport(store,provider=client()){
  const lease=randomUUID();
  const reserved=await store.change(db=>{
    if(Date.now()-(db.zernioReport?.started||0)<60000)return false;
    db.zernioReport={...db.zernioReport,lease,started:Date.now()};return true;
  });
  if(reserved){
    let report;
    try{report=await provider.report();}catch(error){
      await store.change(db=>{if(db.zernioReport?.lease===lease)db.zernioReport.lastError='Sinkronisasi terakhir gagal.';return true;});throw error;
    }
    await store.change(db=>{if(db.zernioReport?.lease===lease)db.zernioReport={...report,started:Date.now()};return true;});
  }
  const {rows=[],at=null,lastError=null}=((await store.get()).zernioReport||{});
  return {rows,at,lastError};
}
export function reservePost(project,version){
  const a=project.approval,v=project.versions.at(-1);
  if(project.publication||!a?.account||a.version!==version||v?.id!==version||v.sha256!==a.sha256||Date.parse(a.schedule)<=Date.now())fail('Periksa versi yang disetujui, akun, jadwal, dan status pengiriman.',409);
  project.publication={key:randomUUID(),status:'preparing',at:new Date().toISOString(),approval:structuredClone(a)};
  return project.publication;
}

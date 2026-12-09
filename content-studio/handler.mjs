import {dailyMaintenance} from './maintenance.mjs';
import {readNotification,reconcileNotification} from './publication-webhook.mjs';
import {client as publicationClient} from './zernio.mjs';
import {syncReport,configured as zernioConfigured} from './zernio.mjs';
import {production} from './video-production.mjs';
import {promoPeriod} from './promo.mjs';
import {issueCaptcha,checkCaptcha} from './captcha.mjs';
import {vloggerView,changeVlogger} from './vlogger.mjs';
import {executeTask} from './shayla-tasks.mjs';
import {archiveMessage} from './chat-archive.mjs';
import {answerShayla} from './shayla.mjs';
import { logEvent, recentEvents } from './audit.mjs';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { applyChange, workspaceState } from './state.mjs';
import { socialService, recordSnapshot } from './social.mjs';
import { trendService } from './trends.mjs';
import { accountAuth } from './auth.mjs';
import {acceptsCron,linkZernio,syncZernio,zernioClient,zernioReport,zernioView} from './zernio-monitoring.mjs';

function fail(message,status=400) {
  return Object.assign(new Error(message),{status});
}
async function body(request,limit=32768) {
  let raw = '';
  if (typeof request.body === 'string') raw = request.body;
  else if (request.body !== undefined) raw = JSON.stringify(request.body);
  else {
    const chunks=[];
    let size=0;
    for await (const chunk of request) {
      const bytes=Buffer.from(chunk);size+=bytes.length;
      if(size>limit)throw fail('Data terlalu besar.',413);
      chunks.push(bytes);
    }
    raw=Buffer.concat(chunks).toString('utf8');
  }
  if (Buffer.byteLength(raw) > limit) throw fail('Data terlalu besar.',413);
  try {
    return JSON.parse(raw);
  } catch {
    throw fail('Format data tidak valid.');
  }
}

const html = new URL('./public/index.html',import.meta.url);

export function studioHandler({store, secureCookie=false, passwords={}, staticResponse, localMedia, zernio=zernioClient()}) {
  const social=socialService();
  const trends=trendService();
  const auth=accountAuth({store,passwords,secureCookie,accountRevision:process.env.STUDIO_ACCOUNT_REVISION || '1'});
  return async (req,res) => {
    const send = (status,data,headers={}) => res.writeHead(status,{
      'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers
    }).end(JSON.stringify(data));
    let viewer;
    try {
      const url = new URL(req.url,'http://localhost');
      const studioPath = url.searchParams.get('studioPath') ?? req.query?.studioPath;
      const path = url.pathname === '/api/studio'
        ? (typeof studioPath === 'string' ? '/api/'+studioPath : '/')
        : url.pathname;
      if (path.startsWith('/api/')) {
        if(path==='/api/zernio/webhook'&&req.method==='POST'){
          if(process.env.ZERNIO_WEBHOOK_ENABLED!=='true')throw fail('Callback belum aktif.',503);
          const raw=await readNotification(req);
          return send(200,await reconcileNotification({raw,signature:req.headers['x-zernio-signature'],secret:process.env.ZERNIO_WEBHOOK_SECRET,store:store(),provider:publicationClient()}));
        }
        if(req.headers['sec-fetch-site']==='cross-site' && req.method!=='GET')throw fail('Permintaan lintas situs ditolak.',403);
        if (req.method !== 'GET' && req.headers['x-content-studio'] !== '1') throw fail('Permintaan perubahan tidak valid.',403);
        if(path==='/api/zernio/daily' && req.method==='GET'){
          if(process.env.VERCEL_ENV!=='production'||!acceptsCron(req.headers.authorization,process.env.CRON_SECRET))throw fail('Akses ditolak.',403);
          if(!zernioConfigured())return send(200,{configured:false});
          const report=await syncReport(store());
          return send(200,{at:report.at,rows:report.rows.length});
        }
        if (path==='/api/release' && req.method==='GET') {
          return send(200,{application:'Marketingku v1',environment:process.env.VERCEL_ENV || 'local',revision:process.env.VERCEL_GIT_COMMIT_SHA || null});
        }
        if(path==='/api/zernio/cron' && req.method==='GET'){
          if(!acceptsCron(req.headers.authorization,process.env.CRON_SECRET))throw fail('Akses ditolak.',401);
          const storage=store();
          let sync;
          let maintenance;
          try{
            sync=process.env.ZERNIO_LOGS_ENABLED==='true'?await syncZernio({store:storage,client:zernio}):{enabled:false};
          }finally{maintenance=await dailyMaintenance({store:storage});}
          return send(200,{...sync,maintenance});
        }
        if (path==='/api/session' && req.method==='GET') return send(200,{profile:await auth.profile(req),demo:false});
        if(path==='/api/session' && req.method==='POST')return send(200,await auth.touch(req));
        if(path==='/api/captcha' && req.method==='GET')return send(200,await issueCaptcha(store()));
        if (path==='/api/login' && req.method==='POST') {
          const input=await body(req);
          await checkCaptcha(store(),input);
          const login=await auth.login(req,input);
          return send(200,{profile:login.profile},{'Set-Cookie':login.cookie});
        }
        if (path==='/api/logout' && req.method==='POST') return send(200,{ok:true},{'Set-Cookie':await auth.logout(req)});
        viewer=await auth.profile(req);
        if (!viewer) throw fail('Silakan masuk terlebih dahulu.',401);
        if(localMedia&&req.method==='GET'&&path.startsWith('/api/video/file/')){
          const [,projectId,assetId]=path.slice('/api/video/file'.length).split('/');
          const db=await store().get(),actor=auth.profileIn(req,db);
          const project=db.videoProjects?.find(p=>p.id===projectId&&(actor?.role==='head'||actor?.id===p.owner));
          if(!project?.assets.some(a=>a.id===assetId&&a.local&&a.ready))throw fail('Materi tidak ditemukan.',404);
          const bytes=await localMedia.read(assetId);
          return res.writeHead(200,{'Content-Type':'video/mp4','Cache-Control':'private, no-store','Content-Length':bytes.length}).end(bytes);
        }
        if(path==='/api/video/projects' && ['GET','POST'].includes(req.method)){
          const input=req.method==='POST'?await body(req,localMedia?4300000:32768):{action:'list'};
          return send(input.action==='queue'?202:200,await production({input,store:store(),profile:auth.profileIn,req,localMedia}));
        }
        if(path.startsWith('/api/zernio/')){
          const head=db=>{
            const actor=auth.profileIn(req,db);
            if(actor?.role!=='head')throw fail('Akses khusus Head.',403);
            return actor;
          };
          if(viewer.role!=='head')throw fail('Akses khusus Head.',403);
          if(path==='/api/zernio/logs' && req.method==='GET'){
            const db=await store().get();
            head(db);
            return send(200,zernioView(db));
          }
          if(path==='/api/zernio/sync' && req.method==='POST'){
            return send(200,await syncZernio({store:store(),client:zernio,authorize:head,audit:(db,{checked,failed})=>{
              logEvent(db,viewer,req,'Sinkronkan Zernio',{group:'zernio',title:checked+' terverifikasi, '+failed+' gagal diperiksa'});
            }}));
          }
          if(path==='/api/zernio/link' && req.method==='POST'){
            const input=await body(req);
            const db=await store().get();
            head(db);
            const previous=db.content.find(row=>row.id===input?.contentId);
            if(!previous)throw fail('Konten tidak ditemukan.',404);
            const snapshot=await zernio.post(input.postId,new Date().toISOString());
            return send(200,await store().change(current=>{
              const actor=head(current);
              const item=current.content.find(row=>row.id===input.contentId);
              if(item && item.zernio?.revision!==previous.zernio?.revision)throw fail('Tautan baru saja berubah. Muat ulang Tracker Konten.',409);
              const linked=linkZernio(current,input,snapshot);
              logEvent(current,actor,req,'Tautkan unggahan Zernio',{group:'content',target:linked.id,title:linked.title});
              return linked.zernio;
            }));
          }
          throw fail('Metode atau rute Zernio tidak tersedia.',405);
        }
        if(path==='/api/promo' && ['GET','POST'].includes(req.method)){
          if(viewer.role!=='head')throw fail('Harga modal hanya tersedia untuk Head.',403);
          const input=req.method==='POST'?await body(req,256000):null;
          const apply=db=>{
            const actor=auth.profileIn(req,db);
            if(actor?.role!=='head')throw fail('Akses harga modal memerlukan akun Head.',403);
            if(req.method==='GET')return db.promoPeriods??{};
            const result=promoPeriod(db,input);
            logEvent(db,actor,req,'Perbarui harga promo '+input.month,{group:'promo'});
            return result;
          };
          return send(200,req.method==='POST'?await store().change(apply):apply(await store().get()));
        }
        if(path==='/api/vloggers'){
          const apply=(db,input)=>{
            const actor=auth.profileIn(req,db);
            if(!actor)throw fail('Silakan masuk lagi.',401);
            if(req.method==='POST'){const item=changeVlogger(db,actor,input);logEvent(db,actor,req,item.title,{group:'vloggers'});}
            return vloggerView(db,actor);
          };
          if(req.method==='GET')return send(200,apply(await store().get()));
          if(req.method==='POST'){const input=await body(req,viewer.role==='head'?512000:32768);return send(200,await store().change(db=>apply(db,input)));}
        }
        if(path==='/api/head-sales' && req.method==='GET'){
          const db=await store().get(),actor=auth.profileIn(req,db);
          if(actor?.role!=='head')throw fail('Ringkasan ini khusus Head.',403);
          const reports=db.content.filter(c=>c.metrics?.revenue!=null && c.metrics?.spend!=null);
          const total=key=>reports.reduce((n,c)=>n+c.metrics[key],0);
          return send(200,{count:reports.length,spend:total('spend'),revenue:total('revenue')});
        }
        if(path==='/api/shayla/archive' && ['GET','DELETE'].includes(req.method)){
          const access=db=>{
            const actor=auth.profileIn(req,db);
            if(!actor)throw fail('Silakan masuk kembali.',401);
            if(req.method==='DELETE' && db.chatArchives)delete db.chatArchives[actor.id];
            return {messages:db.chatArchives?.[actor.id]??[]};
          };
          return send(200,req.method==='GET'?access(await store().get()):await store().change(access));
        }
        if(path==='/api/shayla' && req.method==='POST'){
          const input=await body(req);
          const db=await store().get(), role=auth.profileIn(req,db);
          if(!role)throw fail('Sesi berakhir. Silakan masuk lagi.',401);
          const workspace=workspaceState(db,role,false);
          const answer=await answerShayla(input,workspace,{
            publicationReport:()=>zernioReport(workspace.content,zernioView(db)),
            searchPosts:async keyword=>{
              const provider=social.dashboard().tiktokSearch?'TikTok':'PeerTube';
              const result=await social.search({platform:provider,keyword,mode:'keyword',days:30});
              return {platform:provider,diambil:result.fetchedAt,hasil:result.rows.slice(0,5).map(r=>({judul:r.title,sumber:r.url,tayangan:r.views,terbit:r.publishedAt}))};
            },
            receive:content=>store().change(current=>{
              const actor=auth.profileIn(req,current);
              if(!actor)throw fail('Silakan masuk kembali.',401);
              const id=typeof input.requestId==='string' && /^[a-f0-9-]{36}$/i.test(input.requestId)?input.requestId:randomUUID();
              archiveMessage(current,actor.id,id,content);
            }),
            act:(name,args)=>store().change(current=>{
              const actor=auth.profileIn(req,current);
              if(!actor)throw fail('Sesi berakhir. Silakan masuk lagi.',401);
              return executeTask(current,actor,req,input.requestId,name,args);
            }),
            reserve:()=>store().change(current=>{
              const profile=auth.profileIn(req,current);
              if(!profile)throw fail('Silakan masuk kembali.',401);
              const minute=Math.floor(Date.now()/60000);
              current.shaylaUsage??={};
              const usage=current.shaylaUsage[profile.id];
              const count=usage?.minute===minute?usage.count:0;
              if(count>=10)throw fail('Batas 10 pesan per menit tercapai. Coba lagi sebentar.',429);
              current.shaylaUsage[profile.id]={minute,count:count+1};
            })
          });
          if(role.role!=='head'){delete answer.model;if(['OpenAI','Gateway tim'].includes(answer.source))answer.source='Shayla';}
          return send(200,answer);
        }
        if (path==='/api/social/status' && ['GET','POST'].includes(req.method)) {
          if(viewer.role!=='head')throw fail('Akses khusus Head.',403);
          if(req.method==='POST')return send(200,{status:await social.checkTikapi()});
          const c=social.dashboard();
          return send(200,{connections:[
            ['TikTok · pencarian',c.tiktokSearch,'TIKAPI_KEY'],['TikTok · akun brand',c.tiktokTracking,'TIKTOK_ACCESS_TOKEN'],
            ['Threads',c.threads,'THREADS_ACCESS_TOKEN'],['X',c.x,'X_BEARER_TOKEN'],
            ['Instagram',c.instagram,'META_ACCESS_TOKEN + INSTAGRAM_BUSINESS_ID']
          ]});
        }
        if (path==='/api/social/search' && req.method==='POST') return send(200,await social.search(await body(req)));
        if (path==='/api/social/uploads' && req.method==='POST' && viewer.canEdit) return send(200,await social.uploads((await body(req))?.platform));
        if (path==='/api/social/sync' && req.method==='POST') {
          if (!viewer.canEdit) throw fail('Sinkronisasi hanya tersedia untuk PIC konten.',403);
          const {id,mediaId}=await body(req) || {};
          const current=await store().get();
          const item=current.content.find(c=>c.id===id && (viewer.canAssign || c.owner===viewer.name));
          if (!item || item.status!=='Tayang') throw fail('Pilih konten tayang milik Anda.');
          const started=new Date().toISOString();
          const expected=item.tracking?.mediaId??null;
          const values=await social.snapshot(item.channel,mediaId);
          const result=await store().change(db=>{
            const user=auth.profileIn(req,db);
            const row=db.content.find(c=>c.id===id);
            if (!user?.canEdit || !row || (!user.canAssign && row.owner!==user.name)) throw fail('Akses sinkronisasi berakhir.',403);
            if (row.channel!==item.channel || row.status!=='Tayang') throw fail('Data konten telah berubah.',409);
            if (db.content.some(c=>c.id!==id && c.tracking?.platform===row.channel && c.tracking.mediaId===mediaId)) throw fail('Unggahan sudah terhubung ke konten lain.',409);
            const previous=row.tracking;
            const snapshot=recordSnapshot(row,mediaId,values,started,expected);
            if(snapshot!==previous) logEvent(db,user,req,'Sinkronisasi metrik',{group:'content',target:row.id,title:row.title});
            return snapshot;
          });
          return send(200,result);
        }
        if (path==='/api/trends' && req.method==='GET') {
          const groups=await trends.list();
          return send(200,viewer.role==='head'?groups:groups.map(group=>group.status==='setup'?{id:group.id,status:'unavailable',items:[],message:'Sumber ini sedang tidak tersedia.'}:group));
        }
        if (path==='/api/trends/tiktok' && req.method==='POST') {
          return send(200,await trends.tiktok((await body(req))?.url));
        }
        if(path==='/api/activity' && req.method==='GET'){
          if(!viewer.canAssign)throw fail('Riwayat aktivitas hanya tersedia untuk Vanza.',403);
          const db=await store().get();
          if(!auth.profileIn(req,db)?.canAssign)throw fail('Akses ditolak.',403);
          return send(200,{events:recentEvents(db).reverse()});
        }
        if(path==='/api/state' && req.method==='GET'){
          const workspace=await store().change(db=>{
            const profile=auth.profileIn(req,db);
            if(!profile)throw fail('Sesi berakhir. Silakan masuk lagi.',401);
            logEvent(db,profile,req,'Akses ruang kerja');
            return {...workspaceState(db,profile,false),zernioState:zernioView(db).state,expiresAt:auth.idleDeadline(req,db),...(profile.role==='head'?{chatProvider:process.env.OPENAI_API_KEY?'OpenAI':process.env.SHAYLA_BASE_URL?'Gateway tim':'Lokal'}:{})};
          });
          return send(200,workspace);
        }
        const input = ['POST','PUT'].includes(req.method) ? await body(req) : null;
        const id = randomUUID();
        const result = await store().change(db=>{
          const profile=auth.profileIn(req,db);
          if (!profile) throw fail('Sesi berakhir. Silakan masuk lagi.',401);
          const [, ,group,target,mode]=path.split('/');
          const previous=group==='competitors'
            ? db.competitors?.find(item=>item.name.toLowerCase()===String(input?.name??'').trim().toLowerCase())
            : Array.isArray(db[group]) && db[group].find(item=>item.id===target);
          const title=previous?.title || previous?.name;
          const status=previous?.status;
          const updated=applyChange(db,path,req.method,input,()=>id,profile);
          const action=mode==='metrics'?'Catat metrik':req.method==='DELETE'?'Hapus':previous||req.method==='PUT'?'Ubah':'Buat';
          logEvent(db,profile,req,action,{group,target:target||updated.id,title:String(updated.title||updated.name||title||'').slice(0,200),
            ...(status && updated.status && status!==updated.status?{before:status,after:updated.status}:{})});
          return updated;
        });
        return send(req.method === 'POST' ? 201 : 200,result);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw fail('Metode tidak tersedia.',405);
      if (path === '/' || path === '/index.html') {
        const document = await readFile(html);
        return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}).end(req.method==='HEAD'?undefined:document);
      }
      if (staticResponse) return await staticResponse(path,req,res);
      throw fail('Halaman tidak ditemukan.',404);
    } catch (error) {
      const status = error.status || (error.code === 'ENOENT' ? 404 : 500);
      if (status === 500) console.error('Content Studio request failed:',error.name);
      if(viewer?.role!=='head' && /(?:api[_ -]?key|[_A-Z]+_(?:TOKEN|KEY|ID|URL|VERSION|PASSWORD)|token|kredensial|OpenAI|TikAPI|Upstash|Redis|alamat layanan Shayla)/i.test(error.message)){
        return send(status,{error:'Layanan sedang tidak tersedia. Hubungi Head jika kendala berlanjut.'});
      }
      if (!res.headersSent) send(status,{error:status===500?'Permintaan gagal. Coba lagi.':status===404&&!error.status?'Halaman tidak ditemukan.':error.message});
    }
  };
}

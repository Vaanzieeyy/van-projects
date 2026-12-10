const hour = 3_600_000;
const fail = (message,status=400) => Object.assign(new Error(message),{status});
const count = value => (typeof value==='number' || (typeof value==='string' && /^\d+$/.test(value))) && Number.isSafeInteger(Number(value)) && Number(value)>=0 ? Number(value) : null;
const platforms = ['PeerTube','TikTok via Bluesky','TikTok','Instagram','Threads','X'];
const text = s => String(s??'').slice(0,500);
const validId = id => typeof id==='string' && /^\d{5,24}$/.test(id);
function link(raw, hosts) {
  const url=URL.parse(raw);
  return url?.protocol==='https:' && hosts.includes(url.hostname) ? url.href : '';
}

function imageUrl(raw) {
  const url=typeof raw==='string' && URL.parse(raw);
  return url?.protocol==='https:' && /(?:^|\.)(?:fbcdn\.net|cdninstagram\.com|tiktokcdn(?:-us|-eu)?\.com|tiktokv\.com|tiktokcdn-in\.com|tiktokcdnrow\.com)$/.test(url.hostname) ? url.href : '';
}

function album(post){
  const items=post.children?.data??post.children;
  if(!Array.isArray(items))return [];
  return items.slice(0,20).flatMap(item=>{
    const url=imageUrl(item?.media_url);
    return url && ['IMAGE','VIDEO'].includes(item.media_type)?[{type:item.media_type,url}]:[];
  });
}

// Bare "koper"  is ambiguous (including Koper, Slovenia). Require luggage context.
export function luggageMatch(value){
  const title=String(value??'').normalize('NFKC').toLowerCase();
  if(/\b(luggage|suitcases?|carry[ -]?on|bagasi|valise)\b/.test(title))return true;
  return /koper/.test(title) && /kabin|packing|mudik|liburan|perjalanan|roda|resleting|ritsleting|expandable|hardcase|softcase|travel|bandara|inci|inch|ukuran|tsa lock/.test(title);
}
export function socialService({env=process.env,request=fetch,now=Date.now}={}) {
  const version=env.META_GRAPH_VERSION || 'v23.0';
  const igId=env.INSTAGRAM_BUSINESS_ID;
  const metaToken=env.META_ACCESS_TOKEN;
  const tikapiKey=env.TIKAPI_KEY?.trim();
  const dashboard=()=>({
    tiktokSearch:true,tikapiConfigured:Boolean(tikapiKey),tiktokTracking:Boolean(env.TIKTOK_ACCESS_TOKEN),
    threads:Boolean(env.THREADS_ACCESS_TOKEN),x:Boolean(env.X_BEARER_TOKEN),
    instagram:Boolean(metaToken && validId(igId))
  });
  async function checkTikapi(){
    if(!tikapiKey)return 'missing';
    try{
      const response=await request('https://api.tikapi.io/key/info',{
        headers:{'X-API-KEY':tikapiKey,Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(8000)
      });
      if(response.status===401 || response.status===403)return 'rejected';
      if(response.status===429)return 'limited';
      if(!response.ok)return 'unavailable';
      const info=await response.json();
      if(info?.status!=='success')return 'unavailable';
      return info.has_expired===true || info.subscription_active===0 || info.subscription_active===false?'inactive':'accepted';
    }catch{
      return 'unavailable';
    }
  }
  async function remote(url,options={}) {
    let res;
    try { res=await request(url,{...options,redirect:'error',signal:AbortSignal.timeout(8000)}); }
    catch { throw fail('Platform belum merespons. Coba lagi sebentar.',502); }
    const data=await res.json().catch(()=>null);
    if (res.status===429 || [4,17,32,613].includes(data?.error?.code)) throw fail('Kuota platform sedang dibatasi. Jeda pembaruan dan coba lagi nanti.',429);
    if (!res.ok || !data || data.error && data.error.code!=='ok') {
      if([401,403].includes(res.status) && ['sepiasearch.org','public.api.bsky.app'].includes(new URL(url).hostname))throw fail('Indeks publik menolak permintaan ini. Coba lagi nanti atau pilih sumber publik lain.',502);
      if ([401,403].includes(res.status) || [10,190,200].includes(data?.error?.code)) throw fail('Akses platform ditolak. Admin perlu memeriksa token dan izin aplikasi.',502);
      throw Object.assign(fail('Platform tidak dapat menyediakan data untuk permintaan ini.',502),{providerCode:data?.error?.code});
    }
    return data;
  }
  async function withChildren(load){
    try{return await load(',children{media_type,media_url}');}
    catch(error){if(error.providerCode!==100)throw error;return load('');}
  }
  function graph(path,params) {
    if (!dashboard().instagram) throw fail('Hubungkan META_ACCESS_TOKEN dan INSTAGRAM_BUSINESS_ID untuk memakai Instagram.',503);
    if (!/^v\d+\.\d+$/.test(version)) throw fail('Periksa META_GRAPH_VERSION pada server.',503);
    const url=new URL('https://graph.facebook.com/'+version+'/'+path);
    url.search=new URLSearchParams(params);
    return remote(url,{headers:{Authorization:'Bearer '+metaToken}});
  }
  function tiktok(path,fields,payload) {
    if (!env.TIKTOK_ACCESS_TOKEN) throw fail('Hubungkan TIKTOK_ACCESS_TOKEN milik akun brand dengan izin video.list.',503);
    return remote('https://open.tiktokapis.com/v2/video/'+path+'/?fields='+fields,{
      method:'POST',headers:{Authorization:'Bearer '+env.TIKTOK_ACCESS_TOKEN,'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
  }
  const identifiers=new Map();
  async function resolveIdentifier(key,lookup){
    const cached=identifiers.get(key);
    if(cached && cached.until>now())return cached.value;
    const value=await lookup();
    if(value){
      if(identifiers.size>=128)identifiers.delete(identifiers.keys().next().value);
      identifiers.set(key,{value,until:now()+5*60000});
    }
    return value;
  }
  async function publicPage(url,source='TikTok'){
    try {
      const res=await request(url,{redirect:'error',signal:AbortSignal.timeout(8000)});
      if(res.status===429)throw fail(source+' membatasi permintaan sementara.',429);
      if(!res.ok)throw fail('Halaman '+source+' tidak tersedia untuk publik.',502);
      return await res.text();
    } catch(error){
      if(error.status)throw error;
      throw fail(source+' belum merespons. Coba lagi nanti.',502);
    }
  }
  async function readVideo(url){
    const html=await publicPage(url);
    const script=html.match(/<script\b[^>]*\bid=["']__UNIVERSAL_DATA_FOR_REHYDRATION__["'][^>]*>([\s\S]*?)<\/script>/i);
    let data;
    try {data=JSON.parse(script?.[1]??'null');} catch {}
    const video=data?.__DEFAULT_SCOPE__?.['webapp.video-detail']?.itemInfo?.itemStruct;
    if(video?.id!==url.split('/').pop() || !(Number(video.createTime)>0))throw fail('Detail video belum tersedia di halaman publik TikTok.',502);
    const stats=video.stats??{};
    return {url,author:text(video.author?.uniqueId),title:text(video.desc)||'Video TikTok',date:Number(video.createTime)*1000,image:imageUrl(video.video?.cover),views:count(stats.playCount),likes:count(stats.diggCount),comments:count(stats.commentCount)};
  }
  async function keywordVideos(keyword,cursor){
    if(cursor && !/^\d{1,3}$/.test(cursor))throw fail('Halaman video tidak valid.');
    const candidates=await resolveIdentifier('videos:'+keyword.toLowerCase(),async()=>{
      const url=new URL('https://www.bing.com/videos/search');
      url.searchParams.set('q',keyword+' site:tiktok.com');
      const html=await publicPage(url,'Indeks video Bing');
      if(!/id=["']b_content["']|class=["'][^"']*\bmc_vtvc\b/i.test(html))throw fail('Indeks video belum menyediakan halaman hasil. Coba lagi nanti.',502);
      const matches=html.matchAll(/https?:\/\/(?:www\.)?tiktok\.com\/(@[\w.-]+\/video\/\d{5,24})(?=["'&?#<\s]|$)/gi);
      const titles=new Map();
      for(const card of html.split(/\bmmeta="/i).slice(1)){
        const raw=card.match(/&quot;murl&quot;:&quot;(https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/\d{5,24})&quot;/i)?.[1];
        const title=card.match(/class="mc_vtvc_title\b[^"]*"[^>]*\btitle="([^"]+)"/i)?.[1] || card.match(/<img\b[^>]*\balt="([^"]+)"/i)?.[1];
        if(raw && title)titles.set(raw,text(title.replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&')));
      }
      return [...new Set(Array.from(matches,m=>'https://www.tiktok.com/'+m[1]))].slice(0,60).map(url=>({url,title:titles.get(url)}));
    });
    const start=Number(cursor),end=Math.min(start+5,candidates.length);
    const results=await Promise.allSettled(candidates.slice(start,end).map(async({url,title})=>{
      try{return await readVideo(url);}
      catch(error){
        if(!title)throw error;
        const [,author,id]=new URL(url).pathname.match(/^\/@([\w.-]+)\/video\/(\d+)$/);
        const date=Number(BigInt(id)>>32n)*1000;
        return {url,title,author,date,image:'',views:null,likes:null,comments:null,indexed:true};
      }
    }));
    const items=results.filter(row=>row.status==='fulfilled').map(row=>row.value);
    if(results.length && !items.length)throw results[0].reason;
    return {items,next:end<candidates.length?String(end):null};
  }
  const memo=new Map();
  async function search(input) {
    const {platform,days=0,mode='keyword'}=input??{};
    const keyword=String(input?.keyword??'').trim().replace(/^#/,'');
    const parsed=platform==='TikTok' && mode==='keyword' && URL.parse(keyword);
    const videoLink=parsed && parsed.protocol==='https:' && ['www.tiktok.com','tiktok.com'].includes(parsed.hostname) && /^\/@[\w.-]+\/video\/\d{5,24}\/?$/.test(parsed.pathname)
      ? 'https://www.tiktok.com'+parsed.pathname.replace(/\/$/,'') : '';
    if (!['keyword','account'].includes(mode) || !platforms.includes(platform) || !keyword || keyword.length>(videoLink?2048:80) || ![0,0.25,1,3,7,30].includes(days)) throw fail('Pilih platform, kata kunci 1–80 karakter, dan rentang waktu.');
    if(mode==='account' && !/^[A-Za-z0-9._]{1,30}$/.test(keyword)) throw fail('Masukkan handle akun tanpa @.');
    const tag=keyword.replace(/\s+/gu,'');
    if (platform==='Instagram' && mode==='keyword' && !/^[\p{L}\p{N}_]+$/u.test(tag)) throw fail('Hashtag Instagram hanya dapat menggunakan huruf, angka, dan garis bawah.');
    const cursor=input.cursor??'';
    if(typeof cursor!=='string' || !/^[a-zA-Z0-9_.:=+/-]{0,512}$/.test(cursor))throw fail('Halaman hasil tidak valid.');
    const key=JSON.stringify([cursor,platform,mode,(platform==='Instagram'?tag:keyword).toLowerCase()]);
    const start=now();
    let entry=memo.get(key);
    if (!entry || start-entry.time>=60000) {
      const getItems=async()=>{
        if(platform==='PeerTube'){
          if(cursor && !/^\d{1,8}$/.test(cursor))throw fail('Halaman video tidak valid.');
          const url=new URL('https://sepiasearch.org/api/v1/search/videos');
          const start=Number(cursor||0);
          url.search=new URLSearchParams({search:keyword,sort:'-publishedAt',start:String(start),count:'25',nsfw:'false'});
          const data=await remote(url);
          if(!Array.isArray(data.data))throw fail('Indeks PeerTube belum memberikan daftar video.',502);
          const items=data.data.map(video=>{
            const web=URL.parse(video.url);
            if(!web || web.protocol!=='https:' || web.port || !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/i.test(web.hostname) || !/^[a-f0-9-]{36}$/i.test(video.uuid))return null;
            return {url:web.origin+'/videos/watch/'+video.uuid,title:text(video.name),author:text(video.channel?.displayName),date:Date.parse(video.publishedAt),image:'',views:count(video.views),likes:count(video.likes),comments:null};
          }).filter(Boolean);
          return {next:data.data.length && start+data.data.length<data.total?String(start+data.data.length):null,items};
        }
        if(platform==='TikTok' && mode==='keyword' && !videoLink)return keywordVideos(keyword,cursor);
        if(platform==='TikTok via Bluesky'){
          const url=new URL('https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts');
          url.search=new URLSearchParams({q:keyword,domain:'tiktok.com',sort:'latest',limit:'50',...(cursor?{cursor}:{})});
          const data=await remote(url);
          if(!Array.isArray(data.posts))throw fail('Indeks Bluesky belum memberikan hasil.',502);
          const items=[];
          for(const post of data.posts){
            const links=[post.embed?.external?.uri,...(post.record?.facets??[]).flatMap(f=>(f.features??[]).map(v=>v.uri)),...(post.record?.text?.match(/https?:\/\/[^\s]+/g)??[])];
            for(const raw of links){
              if(typeof raw!=='string')continue;
              const parsed=URL.parse(raw);
              if(!parsed || !['www.tiktok.com','tiktok.com'].includes(parsed.hostname) || !/^\/@[\w.-]+\/video\/\d{5,24}\/?$/.test(parsed.pathname))continue;
              items.push({url:'https://www.tiktok.com'+parsed.pathname,title:text(post.record.text),author:text(post.author?.handle),date:Date.parse(post.record.createdAt),image:'',views:null,likes:null,comments:null});
            }
          }
          return {next:data.cursor,items};
        }

        if(platform==='X'){
          if(!env.X_BEARER_TOKEN)throw fail('Hubungkan X_BEARER_TOKEN dengan akses recent search di X.',503);
          const url=new URL('https://api.x.com/2/tweets/search/recent');
          url.search=new URLSearchParams({query:keyword,sort_order:'recency',max_results:'50','tweet.fields':'created_at,public_metrics,author_id,attachments',expansions:'author_id,attachments.media_keys','media.fields':'type,variants','user.fields':'username',...(cursor?{next_token:cursor}:{})});
          const result=await remote(url,{headers:{Authorization:'Bearer '+env.X_BEARER_TOKEN}});
          if(!Array.isArray(result.data) && result.meta?.result_count!==0)throw fail('Format hasil X tidak dikenali.',502);
          const users=new Map((result.includes?.users??[]).map(u=>[u.id,u.username]));
          const media=new Map((result.includes?.media??[]).map(m=>[m.media_key,m]));
          function xVideo(post){
            for(const id of post.attachments?.media_keys??[]){
              const variants=media.get(id)?.variants??[];
              for(const v of variants)if(v.content_type==='video/mp4' && link(v.url,['video.twimg.com']))return v.url;
            }
            return '';
          }
          return {next:result.meta?.next_token,items:(result.data??[]).map(v=>({
            video:xVideo(v),title:text(v.text),author:text(users.get(v.author_id)),url:validId(v.id)?'https://x.com/i/web/status/'+v.id:'',image:'',
            date:Date.parse(v.created_at),views:count(v.public_metrics?.impression_count),likes:count(v.public_metrics?.like_count),comments:count(v.public_metrics?.reply_count)
          }))};
        }
        if(platform==='Threads'){
          if(!env.THREADS_ACCESS_TOKEN)throw fail('Hubungkan THREADS_ACCESS_TOKEN dengan izin threads_keyword_search.',503);
          const url=new URL('https://graph.threads.net/v1.0/keyword_search');
          url.search=new URLSearchParams({q:keyword,search_type:'RECENT',fields:'id,text,username,permalink,timestamp,media_type,media_url',...(cursor?{after:cursor}:{})});
          const baseFields=url.searchParams.get('fields');
          const result=await withChildren(extra=>{
            url.searchParams.set('fields',baseFields+extra);
            return remote(url,{headers:{Authorization:'Bearer '+env.THREADS_ACCESS_TOKEN}});
          });
          if(!Array.isArray(result.data))throw fail('Format hasil Threads tidak dikenali.',502);
          return {next:result.paging?.next?result.paging.cursors?.after:null,items:result.data.map(v=>({
            title:text(v.text)||'Unggahan Threads',author:text(v.username),url:link(v.permalink,['threads.net','www.threads.net','threads.com','www.threads.com']),
            album:album(v),date:Date.parse(v.timestamp),video:v.media_type==='VIDEO'?imageUrl(v.media_url):'',image:v.media_type==='IMAGE'?imageUrl(v.media_url):'',views:null,likes:null,comments:null
          }))};
        }

        if (platform==='Instagram') {
          let records,paging;
          if (mode==='account') {
            const fields='business_discovery.username('+keyword+'){username,media.limit(50)'+(cursor?'.after('+cursor+')':'')+'{id,caption,permalink,timestamp,media_type,media_url,thumbnail_url,like_count,comments_count';
            const response=await withChildren(extra=>graph(igId,{fields:fields+extra+'}}'}));
            if (!response.business_discovery) throw fail('Profil bisnis atau kreator Instagram tidak ditemukan.',404);
            paging=response.business_discovery.media?.paging;
            records=response.business_discovery.media?.data ?? [];
          } else {
            const id=await resolveIdentifier('ig:'+tag.toLowerCase(),async()=>(await graph('ig_hashtag_search',{user_id:igId,q:tag})).data?.[0]?.id);
            if (!validId(id)) return {items:[]};
            const response=await withChildren(extra=>graph(id+'/recent_media',{user_id:igId,fields:'id,caption,permalink,timestamp,media_type,media_url,like_count,comments_count'+extra,limit:50,...(cursor?{after:cursor}:{})}));
            paging=response.paging;
            records=response.data;
          }
          if (!Array.isArray(records)) throw fail('Format hasil Instagram tidak dikenali.',502);
          return {next:paging?.next?paging.cursors?.after:null,items:records.map(v=>({album:album(v),title:text(v.caption)||'#'+tag,author:mode==='account'?keyword:'',video:v.media_type==='VIDEO'?imageUrl(v.media_url):'',image:imageUrl(v.media_type==='VIDEO'?v.thumbnail_url:v.media_url),url:link(v.permalink,['www.instagram.com','instagram.com']),date:Date.parse(v.timestamp),likes:count(v.like_count),comments:count(v.comments_count),views:null}))};
        }
        if(videoLink)return {items:[await readVideo(videoLink)]};
        const page=await publicPage('https://www.tiktok.com/embed/@'+keyword);
        const links=[...page.matchAll(/href="(https:\/\/www\.tiktok\.com\/@[\w.-]+\/video\/\d+)[?"/]/g)];
        const urls=[...new Set(links.map(m=>m[1]).filter(url=>new URL(url).pathname.split('/')[1].toLowerCase()==='@'+keyword.toLowerCase()))].slice(0,3);
        if(!urls.length)throw fail('Profil publik belum menyediakan daftar video. Tempel tautan lengkap salah satu video.',502);
        const results=await Promise.allSettled(urls.map(readVideo));
        const items=results.filter(result=>result.status==='fulfilled').map(result=>result.value);
        if(!items.length)throw results[0].reason;
        return {items};
      };
      entry={time:start,promise:getItems()};
      if (memo.size>=100) memo.delete(memo.keys().next().value);
      memo.set(key,entry);
    }
    let raw;
    try {raw=await entry.promise;} catch(error){if(memo.get(key)===entry)memo.delete(key);throw error;}
    const usable=raw.items.filter(v=>v.url && Number.isFinite(v.date) && v.date>0 && v.date<=entry.time);
    const scoped=mode==='keyword' && !videoLink && /\bkoper/i.test(keyword)?usable.filter(v=>luggageMatch(v.title)):usable;
    const list=days===0?scoped:scoped.filter(v=>v.date>=start-days*24*hour);
    const rows=[...new Map(list.map(v=>[v.url,v])).values()].map(v=>{
      const n=['TikTok','PeerTube'].includes(platform)?v.views:v.comments;
      return {...v,publishedAt:new Date(v.date).toISOString(),rate:n===null?null:n/Math.max(1,(entry.time-v.date)/hour)};
    }).sort((a,b)=>b.date-a.date || a.url.localeCompare(b.url));
    return {platform,source:platform==='TikTok' && !videoLink && mode==='keyword'?'Bing Video':platform,mode,keyword:mode==='account'?'@'+keyword:platform==='Instagram'?'#'+tag:keyword,days,rows,nextCursor:raw.next && raw.next!==cursor?raw.next:null,sourceCount:raw.items.length,offTopic:usable.length-scoped.length,usableCount:scoped.length,fetchedAt:new Date(entry.time).toISOString()};
  }
  async function uploads(platform) {
    if(platform==='TikTok') {
      const {data}=await tiktok('list','id,title,share_url',{max_count:20});
      return (data?.videos??[]).filter(v=>validId(v.id)).map(v=>({id:v.id,title:text(v.title)||v.id}));
    }
    if(platform!=='Instagram') throw fail('Pilih TikTok atau Instagram.');
    const data=await graph(igId+'/media',{fields:'id,caption',limit:25});
    return (data.data??[]).filter(v=>validId(v.id)).map(v=>({id:v.id,title:text(v.caption)||v.id}));
  }
  async function snapshot(platform,id) {
    if (!validId(id)) throw fail('Pilih unggahan atau masukkan ID media berupa angka.');
    if (platform==='TikTok') {
      const {data}=await tiktok('query','id,share_url,view_count,comment_count,like_count,share_count',{filters:{video_ids:[id]}});
      const v=data?.videos?.find(v=>v.id===id);
      if (!v) throw fail('Video tidak ditemukan pada akun TikTok yang memberi izin.',404);
      return {views:count(v.view_count),likes:count(v.like_count),comments:count(v.comment_count),shares:count(v.share_count),saves:null,url:link(v.share_url,['www.tiktok.com','tiktok.com'])};
    }
    if(platform!=='Instagram') throw fail('Pelacakan tersedia untuk TikTok dan Instagram.');
    const v=await graph(id,{fields:'id,owner,permalink,like_count,comments_count'});
    if(String(v.owner?.id)!==igId) throw fail('Pilih unggahan dari akun Instagram yang terhubung.',403);
    const counters=await Promise.all(['views','shares','saved'].map(async metric=>{
      try {
        const insights=await graph(id+'/insights',{metric});
        return count(insights.data?.find(m=>m.name===metric)?.values?.[0]?.value);
      } catch {return null;}
    }));
    return {views:counters[0],shares:counters[1],saves:counters[2],likes:count(v.like_count),comments:count(v.comments_count),url:link(v.permalink,['www.instagram.com','instagram.com'])};
  }
  return {dashboard,checkTikapi,search,uploads,snapshot};
}

export function recordSnapshot(item,mediaId,values,started,expectedBinding) {
  if ((item.tracking?.mediaId??null)!==expectedBinding && item.tracking?.mediaId!==mediaId) throw fail('Tautan unggahan sudah berubah. Muat ulang halaman.',409);
  if (!['views','likes','comments','shares','saves'].some(k=>values[k]!=null)) throw fail('Platform belum menyediakan metrik unggahan ini.',502);
  const previous=item.tracking?.mediaId===mediaId ? item.tracking : null;
  if (previous && previous.capturedAt>=started) return previous;
  const day=new Date(Date.parse(started)+7*3600000).toISOString().slice(0,10);
  const history=(previous?.history??[]).filter(h=>h.day!==day).slice(-29);
  history.push({day,capturedAt:started,...values});
  return item.tracking={platform:item.channel,mediaId,capturedAt:started,...values,history};
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {socialService,recordSnapshot} from '../social.mjs';
import {applyChange,workspaceState,profiles} from '../state.mjs';
const now=Date.parse('2026-11-28T03:00:00Z');
const current=()=>now;
const make=(id,h,views)=>({id,desc:'koper kabin '+id,author:{uniqueId:'brand'},createTime:(now-h*3600000)/1000,stats:{playCount:views,commentCount:0}});
const publicUrl='https://www.tiktok.com/@brand/video/12345679';
function videoPage(video){
  const data={__DEFAULT_SCOPE__:{'webapp.video-detail':{itemInfo:{itemStruct:video}}}};
  return new Response('<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">'+JSON.stringify(data)+'</script>');
}
test('tautan video publik membaca metrik dari halaman dan memakai cache',async()=>{
  let calls=0;
  const service=socialService({env:{TIKAPI_KEY:'unused'},now:current,request:async(url,options)=>{
    assert.equal(url,publicUrl);assert.equal(options.headers,undefined);calls++;
    return videoPage(make('12345679',10,5000));
  }});
  const q={platform:'TikTok',keyword:publicUrl+'?tracking=1',days:1};
  const result=await service.search(q);
  assert.equal(result.rows[0].rate,500);
  assert.equal(result.rows[0].comments,0);
  assert.equal(result.rows[0].likes,null);
  assert.equal((await service.search({...q,days:0.25})).rows.length,0);
  assert.equal(calls,1);
});
test('detail tidak tersedia jika halaman berisi verifikasi atau video lain',async()=>{
  for(const response of [new Response('Verifikasi'),videoPage(make('12345678',1,0))]){
    const service=socialService({env:{},request:async()=>response});
    await assert.rejects(service.search({platform:'TikTok',keyword:publicUrl}),{status:502});
  }
});
test('TikAPI key check returns only a classified status',async()=>{
  const responses=[
    [Response.json({status:'success',has_expired:false,subscription_active:1,accounts:[{account_key:'private'}]}),'accepted'],
    [Response.json({status:'success',has_expired:true}),'inactive'],
    [new Response(null,{status:401}),'rejected'],
    [new Response(null,{status:429}),'limited'],
    [new Response(null,{status:503}),'unavailable']
  ];
  const service=socialService({env:{TIKAPI_KEY:'fixture-key'},request:async(url,options)=>{
    assert.equal(url,'https://api.tikapi.io/key/info');
    assert.equal(options.headers['X-API-KEY'],'fixture-key');
    assert.equal(options.redirect,'error');
    return responses.shift()[0];
  }});
  for(const status of ['accepted','inactive','rejected','limited','unavailable'])assert.equal(await service.checkTikapi(),status);
  const missing=socialService({env:{TIKAPI_KEY:' '},request:()=>assert.fail('unexpected provider request')});
  assert.equal(await missing.checkTikapi(),'missing');
});
test('akun Instagram dan hashtag menggunakan jalur terpisah',async()=>{
  const calls=[];
  const service=socialService({env:{INSTAGRAM_BUSINESS_ID:'12345',META_ACCESS_TOKEN:'test'},now:current,request:async(url,opts)=>{
    const u=new URL(url);calls.push(u);assert.equal(opts.headers.Authorization,'Bearer test');
    const sample={id:'123456',caption:'packing koper',permalink:'https://www.instagram.com/p/test/',timestamp:'2026-11-27T03:00:00Z',comments_count:24};
    if(u.searchParams.get('fields')?.includes('business_discovery'))return Response.json({business_discovery:{media:{data:[sample]}}});
    if(u.pathname.endsWith('ig_hashtag_search'))return Response.json({data:[{id:'45678'}]});
    return Response.json({data:[sample]});
  }});
  assert.equal((await service.search({platform:'Instagram',keyword:'koper kabin'})).rows[0].rate,1);
  assert.equal(calls[0].searchParams.get('q'),'koperkabin');
  assert.equal((await service.search({platform:'Instagram',keyword:'tokokoper',mode:'account'})).rows[0].author,'tokokoper');
  assert.ok(calls[1].pathname.endsWith('/recent_media'));
  assert.equal(calls.length,3);
});
test('snapshot TikTok menyimpan nol, pemisahan hari WIB dan menolak binding kadaluarsa',async()=>{
  const s=socialService({env:{TIKTOK_ACCESS_TOKEN:'test'},request:async(url,opts)=>{
    assert.deepEqual(JSON.parse(opts.body).filters.video_ids,['123456789']);
    return Response.json({error:{code:'ok'},data:{videos:[{id:'123456789',view_count:0,comment_count:8}]}});
  }});
  const values=await s.snapshot('TikTok','123456789');
  const item={channel:'TikTok'};const save=(d,v)=>recordSnapshot(item,'123456789',{...values,views:v},d,item.tracking?.mediaId??null);
  save('2026-11-27T16:59:00.000Z',0);save('2026-11-27T17:00:00.000Z',5);save('2026-11-27T17:10:00.000Z',9);
  assert.deepEqual(item.tracking.history.map(h=>[h.day,h.views]),[['2026-11-27',0],['2026-11-28',9]]);
  assert.equal(item.tracking.saves,null);
  assert.throws(()=>recordSnapshot(item,'987654321',values,new Date().toISOString(),'different'),{status:409});
});
test('watchlist awal tanpa asumsi handle dan penulisan khusus Vanza',()=>{
  const db={content:[],tasks:[],research:[],marketing:[]};
  assert.equal(workspaceState(db,profiles.reva,false).competitors.length,3);
  const payload={name:'Hanke',TikTok:'@brand_demo'};
  const save=p=>applyChange(db,'/api/competitors','POST',payload,()=> 'id',p);
  assert.throws(()=>save(profiles.reva),{status:403});save(profiles.vanza);
  assert.equal(db.competitors.find(c=>c.name==='Hanke').TikTok,'brand_demo');
});
test('Instagram membutuhkan pemilik yang sesuai dan menjaga null untuk insight yang tidak tersedia',async()=>{
  let owner='67890';
  const s=socialService({env:{INSTAGRAM_BUSINESS_ID:'12345',META_ACCESS_TOKEN:'test'},request:async(url)=>{
    if(url.pathname.endsWith('/insights'))return url.searchParams.get('metric')==='views'?Response.json({data:[{name:'views',values:[{value:1200}]}]}):Response.json({error:{code:100}},{status:400});
    return Response.json({owner:{id:owner},comments_count:0,like_count:24,permalink:'https://www.instagram.com/p/demo/'});
  }});
  await assert.rejects(s.snapshot('Instagram','123456789'),{status:403});
  owner='12345';
  const snap=await s.snapshot('Instagram','123456789');
  assert.equal(snap.views,1200);assert.equal(snap.comments,0);assert.equal(snap.saves,null);
});
test('Threads exposes token presence and validates playable media hosts',async()=>{
  const env={THREADS_ACCESS_TOKEN:'private-test-value'};
  const service=socialService({env,now:current,request:async(url,options)=>{
    assert.equal(url.hostname,'graph.threads.net');
    assert.match(url.searchParams.get('fields'),/media_url/);
    assert.equal(options.headers.Authorization,'Bearer '+env.THREADS_ACCESS_TOKEN);
    return Response.json({data:['https://cdn.fbcdn.net/a.mp4','https://example.net/b.mp4'].map((media_url,i)=>({text:'koper kabin',media_type:'VIDEO',media_url,timestamp:new Date(now-3600000).toISOString(),permalink:'https://www.threads.com/@test/post/'+i}))});
  }});
  assert.equal(service.dashboard().threads,true);
  assert.ok(!JSON.stringify(service.dashboard()).includes(env.THREADS_ACCESS_TOKEN));
  const {rows}=await service.search({platform:'Threads',keyword:'koper'});
  assert.deepEqual(rows.map(r=>r.video),['https://cdn.fbcdn.net/a.mp4','']);
});
test('Threads keeps text-only posts and ordered album slides',async()=>{
 const seed={timestamp:new Date(now-1000).toISOString(),text:'Tips packing koper kabin'};
 const children={data:[{media_type:'IMAGE',media_url:'https://images.fbcdn.net/first.jpg'},{media_type:'IMAGE',media_url:'https://images.fbcdn.net/second.jpg'}]};
 const api=socialService({env:{THREADS_ACCESS_TOKEN:'test'},now:current,request:async()=>Response.json({data:[{...seed,permalink:'https://www.threads.com/@brand/post/abc'},{...seed,permalink:'https://www.threads.com/@brand/post/def',children}]})});
 const {rows}=await api.search({platform:'Threads',keyword:'koper'});
 assert.deepEqual(rows.map(r=>r.album.length),[0,2]);assert.match(rows[1].album[1].url,/second/);
});

test('keyword TikTok memakai indeks video dengan halaman lanjutan dan metrik asli',async()=>{
  const ids=['100001','100002','100003','100004','100005','100006'];
  const links=ids.map(id=>'https://www.tiktok.com/@brand/video/'+id);
  let indexRequests=0;
  const service=socialService({env:{},now:current,request:async url=>{
    if(new URL(url).hostname==='www.bing.com'){
      assert.equal(new URL(url).searchParams.get('q'),'koper kabin site:tiktok.com');
      indexRequests++;
      return new Response('<main id="b_content">'+[...links,links[0]].map(link=>'<a href="'+link+'">video</a>').join('')+'</main>');
    }
    assert.ok(links.includes(url));
    return videoPage(make(url.split('/').pop(),1,90));
  }});
  const query={platform:'TikTok',mode:'keyword',keyword:'koper kabin',days:0};
  const page=await service.search(query);
  assert.equal(page.source,'Bing Video');
  assert.deepEqual(page.rows.map(v=>v.views),[90,90,90,90,90]);
  const next=await service.search({...query,cursor:page.nextCursor});
  assert.equal(next.rows[0].url,links[5]);
  assert.equal(next.nextCursor,null);
  assert.equal(indexRequests,1);
});

test('pembatasan indeks video ditampilkan sebagai kesalahan pencarian',async()=>{
  const service=socialService({env:{},request:async()=>new Response('Rate limited',{status:429})});
  await assert.rejects(service.search({platform:'TikTok',keyword:'koper kabin'}),{status:429});
});
test('hasil keyword tetap tersedia ketika halaman video tidak memberi detail',async()=>{
  const id='7704341027481455880',url='https://www.tiktok.com/@brand/video/'+id;
  const service=socialService({env:{},now:()=>Date.UTC(2030,0),request:async target=>{
    if(new URL(target).hostname==='www.bing.com')return new Response('<main id="b_content"><div mmeta="{&quot;murl&quot;:&quot;'+url+'&quot;}"><img alt="Review koper kabin"></div></main>');
    return new Response('Detail tidak tersedia');
  }});
  const result=await service.search({platform:'TikTok',keyword:'koper kabin'});
  assert.equal(result.rows[0].url,url);
  assert.equal(result.rows[0].title,'Review koper kabin');
  assert.equal(result.rows[0].views,null);
  assert.equal(result.rows[0].indexed,true);
});

import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import test from 'node:test';
import {accountAuth} from '../auth.mjs';
import {hostedRedisSettings,previewIssues} from '../deployment.mjs';
import {studioHandler} from '../handler.mjs';
import {zernioClient} from '../zernio-monitoring.mjs';

const env={ZERNIO_LOGS_ENABLED:'true',ZERNIO_API_KEY:'provider-fixture'};
const now='2026-12-08T10:00:00.000Z';
const log={created_at:now,action:'post.published',status:'success',platform:'instagram',request_body:'NOT_PUBLIC',response_body:'NOT_PUBLIC',error_message:'NOT_PUBLIC'};
const post={_id:'post-1',status:'published',content:'NOT_PUBLIC',platforms:[
  {platform:'instagram',status:'published'},
  {platform:'tiktok',status:'failed',errorMessage:'NOT_PUBLIC'}
]};
const json=data=>Response.json(data);

test('Zernio paginates, deduplicates and keeps only allowlisted fields',async()=>{
  const offsets=[];
  const client=zernioClient({env,request:async(url,opts)=>{
    assert.equal(url.origin,'https://zernio.com');
    assert.equal(url.pathname,'/api/v1/logs');
    assert.equal(opts.method,'GET');
    assert.equal(opts.redirect,'error');
    offsets.push(url.searchParams.get('skip'));
    return json({logs:[log],pagination:{hasMore:true}});
  }});
  const data=await client.logs(now);
  assert.deepEqual(offsets,['0','50','100','150']);
  assert.deepEqual(data,{entries:[{at:now,platform:'instagram',action:'post.published',status:'success'}],hasMore:true});
});

test('Get Post reports partial, removed and scheduled targets independently of top-level status',async()=>{
  const client=zernioClient({env,request:async()=>json({post})});
  assert.deepEqual(await client.post('post-1',now),{checkedAt:now,status:'partial',targets:[
    {platform:'instagram',status:'published'},{platform:'tiktok',status:'failed'}
  ]});
  const future=zernioClient({env,request:async()=>json({post:{...post,platforms:[
    {platform:'youtube',status:'published',publishedAt:'2026-12-09T10:00:00Z'},
    {platform:'instagram',status:'published',removedFromPlatformAt:now}
  ]}})});
  const result=await future.post('post-1',now);
  assert.equal(result.status,'pending');
  assert.deepEqual(result.targets.map(row=>row.status),['pending','removed']);
});

test('Zernio errors omit provider body and disabled mode prevents requests',async()=>{
  for(const [http,code] of [[401,'credentials'],[403,'credentials'],[429,'rate'],[500,'unavailable']]){
    const client=zernioClient({env,request:async()=>new Response('NOT_PUBLIC',{status:http})});
    await assert.rejects(client.logs(now),error=>error.code===code && !error.message.includes('NOT_PUBLIC'));
  }
  const timeout=zernioClient({env,request:async(_url,{signal})=>{
    await new Promise((_,reject)=>{
      const keepAlive=setTimeout(()=>{},5000);
      signal.addEventListener('abort',()=>{clearTimeout(keepAlive);reject(signal.reason);},{once:true});
    });
  }});
  await assert.rejects(timeout.logs(now),{code:'timeout'});
  const disabled=zernioClient({env:{...env,ZERNIO_LOGS_ENABLED:'false'},request:()=>assert.fail('Provider called')});
  await assert.rejects(disabled.logs(now),{status:503});
});

test('Preview refuses a missing or production namespace and Production rejects Preview keys',()=>{
  const hosted={...env,VERCEL_ENV:'preview',UPSTASH_REDIS_REST_URL:'https://redis.example.test',
    UPSTASH_REDIS_REST_TOKEN:'fixture',STUDIO_VANZA_PASSWORD:'test-only-v-123456789',STUDIO_REVA_PASSWORD:'test-only-r-123456789'};
  assert.throws(()=>hostedRedisSettings(hosted),{status:503});
  hosted.CONTENT_STUDIO_REDIS_KEY='metaverse:content-studio:v1';
  assert.throws(()=>hostedRedisSettings(hosted),{status:503});
  hosted.CONTENT_STUDIO_REDIS_KEY='metaverse:content-studio:preview:qa';
  assert.deepEqual(previewIssues(hosted),[]);
  assert.equal(hostedRedisSettings(hosted).key,hosted.CONTENT_STUDIO_REDIS_KEY);
  assert.throws(()=>hostedRedisSettings({...hosted,VERCEL_ENV:'production'}),{status:503});
});

test('Head links and syncs, Reva sees only assigned posts, and cron needs its own secret',async t=>{
  const previous=Object.fromEntries(Object.keys({...env,CRON_SECRET:''}).map(key=>[key,process.env[key]]));
  const cron=randomBytes(32).toString('hex');
  Object.assign(process.env,env,{CRON_SECRET:cron});
  t.after(()=>{for(const [key,value] of Object.entries(previous)){if(value===undefined)delete process.env[key];else process.env[key]=value;}});
  const db={content:[{id:'a',title:'Konten Reva',owner:'Reva',status:'Terjadwal'},{id:'b',title:'Konten Internal',owner:'Vanza'}],
    tasks:[],marketing:[],research:[]};
  const store=()=>({get:()=>structuredClone(db),change:fn=>fn(db)});
  const passwords={vanza:randomBytes(16).toString('hex'),reva:randomBytes(16).toString('hex')};
  const auth=accountAuth({store,passwords,accountRevision:process.env.STUDIO_ACCOUNT_REVISION||'1'});
  let postUnavailable=false;
  const client=zernioClient({env,request:async url=>{
    if(url.pathname.endsWith('/logs'))return json({logs:[log],pagination:{hasMore:false}});
    if(postUnavailable)return new Response('NOT_PUBLIC',{status:503});
    return json({post:{...post,_id:url.pathname.split('/').at(-1)}});
  }});
  const handler=studioHandler({store,passwords,zernio:client});
  async function request(path,headers={},input){
    let status,payload;
    const response={
      writeHead(code){status=code;return this;},
      end(body){payload=JSON.parse(body);}
    };
    await handler({url:path,method:input?'POST':'GET',headers:{'x-content-studio':'1',...headers},body:input},response);
    return {status,json:()=>payload};
  }
  const login=async id=>{
    const headers={'x-marketing-tab':randomBytes(18).toString('hex')};
    const session=await auth.login({headers},{username:id,password:passwords[id]});
    return {...headers,cookie:session.cookie.split(';')[0]};
  };
  const head=await login('vanza'), reva=await login('reva');
  assert.equal((await request('/api/zernio/logs')).status,401);
  assert.equal((await request('/api/zernio/logs',reva)).status,403);
  assert.equal((await request('/api/zernio/link',reva,{contentId:'a',postId:'post-1'})).status,403);
  assert.equal((await request('/api/zernio/sync',reva,{})).status,403);
  assert.equal((await request('/api/zernio/link',head,{contentId:'a',postId:'post-1'})).status,200);
  assert.equal((await request('/api/zernio/link',head,{contentId:'b',postId:'post-1'})).status,409);
  assert.equal((await request('/api/zernio/link',head,{contentId:'b',postId:'post-2'})).status,200);
  assert.equal((await request('/api/studio?studioPath=zernio/logs',head)).status,200);
  const sync=await (await request('/api/zernio/sync',head,{})).json();
  assert.equal(sync.checked,2);
  assert.ok(sync.logs.syncedAt);
  assert.doesNotMatch(JSON.stringify(sync),/NOT_PUBLIC/);
  assert.equal((await request('/api/zernio/cron',head)).status,401);
  assert.equal((await request('/api/zernio/cron',{authorization:'Bearer '+cron})).status,200);
  postUnavailable=true;
  const failed=await (await request('/api/zernio/sync',head,{})).json();
  assert.equal(failed.failed,2);
  const state=await (await request('/api/state',reva)).json();
  assert.equal(state.content.length,1);
  assert.equal(state.content[0].status,'Terjadwal');
  assert.equal(state.content[0].zernio.status,'partial');
  assert.match(state.content[0].zernio.error,/Zernio/);
  const report=await (await request('/api/shayla',reva,{messages:[{role:'user',content:'Status publikasi Zernio'}]})).json();
  assert.match(report.text,/Konten Reva.*Pemeriksaan gagal.*WIB/);
  assert.doesNotMatch(report.text,/Konten Internal|NOT_PUBLIC/);
});

test('only the designated Preview branch receives its reserved namespace',()=>{
  const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'feat/marketingku-master-preview',
    KV_REST_API_URL:'https://example.invalid',KV_REST_API_TOKEN:'test',STUDIO_VANZA_PASSWORD:'fixture-head-password',STUDIO_REVA_PASSWORD:'fixture-team-password'};
  assert.equal(hostedRedisSettings(env).key,'metaverse:content-studio:preview:marketingku-master');
  assert.throws(()=>hostedRedisSettings({...env,VERCEL_GIT_COMMIT_REF:'another-branch'}));
  assert.throws(()=>hostedRedisSettings({...env,CONTENT_STUDIO_REDIS_KEY:'metaverse:content-studio:v1'}));
  assert.equal(hostedRedisSettings({...env,VERCEL_ENV:'production'}).key,'metaverse:content-studio:v1');
});

test('credential checks run independently of log sync and redact provider secrets',async()=>{
  const paths=[];
  const client=zernioClient({env:{ZERNIO_API_KEY:'test-only'},request:async(url,opts)=>{
    paths.push(url.pathname);
    assert.equal(opts.headers.Authorization,'Bearer test-only');
    return Response.json(url.pathname.endsWith('/verify')?{valid:true,email:'private@example.invalid'}:
      {apiKeys:[{name:'Studio',key:'secret',keyPreview:'hidden',id:'private'}]});
  }});
  const result=await client.verifyCredential();
  assert.deepEqual(Object.keys(result).sort(),['checkedAt','verified']);
  assert.equal(result.verified,true);
  assert.deepEqual(await client.listKeys(),{keys:[{name:'Studio',expiresAt:null}]});
  assert.deepEqual(paths,['/api/v1/auth/verify','/api/v1/api-keys']);
  await assert.rejects(zernioClient({env:{}}).verifyCredential(),/ZERNIO_API_KEY/);
  await assert.rejects(zernioClient({env,request:async()=>Response.json({valid:false})}).verifyCredential());
});

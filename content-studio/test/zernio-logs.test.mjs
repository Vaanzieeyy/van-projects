import test from 'node:test';
import assert from 'node:assert/strict';
import {zernioClient, collectLogs, normalizeLog, normalizePost, linkPost, applySync, cronAuthorized, diagnosticReport} from '../zernio-logs.mjs';

const now=new Date('2026-12-08T03:00:00Z');
const event={created_at:now.toISOString(),type:'publishing',action:'post.published',platform:'instagram',status:'success',request_id:'abc',request_body:'sensitive',error_message:'sensitive'};
test('uses server-only Bearer auth and documented pagination',async()=>{
  const seen=[];
  const client=zernioClient({env:{ZERNIO_LOGS_ENABLED:'true',ZERNIO_API_KEY:'mock-only'},request:async(url,options)=>{
    seen.push([url,options]);return new Response(JSON.stringify({logs:[event],pagination:{hasMore:seen.length===1}}));
  }});
  const batch=await collectLogs(client,{now});
  assert.equal(seen.length,2);
  assert.equal(seen[0][0].origin,'https://zernio.com');
  assert.equal(seen[0][0].pathname,'/api/v1/logs');
  assert.equal(seen[0][0].searchParams.get('type'),'all');
  assert.equal(seen[1][0].searchParams.get('skip'),'100');
  assert.equal(seen[0][1].headers.Authorization,'Bearer mock-only');
  assert.equal(seen[0][1].method,'GET');
  assert.equal(batch.partial,false);
  assert.ok(!JSON.stringify(batch).includes('sensitive'));
});
test('bounded pagination reports incomplete coverage',async()=>{
  const batch=await collectLogs({list:async()=>({logs:[event],pagination:{hasMore:true}})},{now,maxPages:1});
  assert.equal(batch.partial,true);
});
test('log alone never marks content published; confirmed provider post does',()=>{
  const db={content:[{id:'c',status:'Terjadwal'}]};
  linkPost(db,'c','post1');
  const batch={logs:[normalizeLog(event),normalizeLog(event)],from:now.toISOString(),to:now.toISOString(),partial:false};
  applySync(db,batch,[],now);
  assert.equal(db.content[0].status,'Terjadwal');
  assert.equal(db.zernioLogs.records.length,1);
  const partial=normalizePost({post:{_id:'post1',status:'partial',platforms:[{platform:'instagram',status:'published'},{platform:'tiktok',status:'failed'}]}},'post1',now);
  applySync(db,batch,[{...partial,contentId:'c'}],now);
  assert.equal(db.content[0].status,'Terjadwal');
  assert.equal(db.content[0].zernio.status,'partial');
  const published=normalizePost({post:{_id:'post1',status:'published',platforms:[{platform:'instagram',status:'published'},{platform:'tiktok',status:'published'}]}},'post1',now);
  applySync(db,batch,[{...published,contentId:'c'}],now);
  assert.equal(db.content[0].status,'Tayang');
  assert.match(diagnosticReport(db).text,/1 log tersimpan/);
});
test('link and cron gates reject invalid requests',()=>{
  const db={content:[{id:'c',status:'Review'},{id:'d',status:'Terjadwal'},{id:'e',status:'Terjadwal'}]};
  assert.throws(()=>linkPost(db,'c','post1'),{status:409});
  assert.throws(()=>linkPost(db,'d','../post1'));
  linkPost(db,'d','post1');
  assert.throws(()=>linkPost(db,'e','post1'),{status:409});
  assert.equal(cronAuthorized('Bearer test','test'),true);
  assert.equal(cronAuthorized('Bearer wrong','test'),false);
  assert.equal(cronAuthorized('Bearer ','') ,false);
});
test('disabled integration never calls network',async()=>{
  const client=zernioClient({env:{},request:async()=>assert.fail('unexpected network')});
  await assert.rejects(client.list({}),{status:503});
});

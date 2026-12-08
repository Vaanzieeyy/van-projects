import test from 'node:test';
import assert from 'node:assert/strict';
import {client,reservePost,syncReport} from '../zernio.mjs';
import {production} from '../video-production.mjs';

test('analytics uses brand scope and never assigns cross-platform totals to a channel',async()=>{
 const calls=[];
 const provider=client({ZERNIO_API_KEY:'test'},async(url,opts)=>{
   calls.push(url);assert.equal(opts.headers.Authorization,'Bearer test');
   return Response.json(url.pathname.endsWith('profiles')?{profiles:[{_id:'brand'}]}:{posts:[{analytics:{views:99},platforms:[{platform:'instagram',analytics:{views:0}},{platform:'threads'}]}]});
 });
 const {rows}=await provider.report();assert.equal(calls[1].searchParams.get('profileId'),'brand');
 assert.deepEqual(rows.map(r=>r.metrics.views),[0,null]);
});
test('ambiguous brand is never auto-selected',async()=>{
 const provider=client({ZERNIO_API_KEY:'test'},async()=>Response.json({profiles:[{_id:'a'},{_id:'b'}]}));
 await assert.rejects(provider.report(),/ZERNIO_PROFILE_ID/);
});
test('one reservation per approved version and no stale schedule',()=>{
 const p={approval:{account:{id:'a'},version:'v',sha256:'f',schedule:new Date(Date.now()+60000).toISOString()},versions:[{id:'v',sha256:'f'}]};
 assert.throws(()=>reservePost(p,'old'));reservePost(p,'v');assert.throws(()=>reservePost(p,'v'));
});
test('provider receives immutable schedule, exact account and idempotency key',async()=>{
 const provider=client({ZERNIO_PROFILE_ID:'brand',ZERNIO_API_KEY:'test'},async(url,opts)=>{
   assert.equal(opts.headers['Idempotency-Key'],'once');const data=JSON.parse(opts.body);assert.equal(data.publishNow,false);
   assert.deepEqual(data.platforms,[{platform:'threads',accountId:'a'}]);assert.equal(data.scheduledFor,'2027-01-01T00:00:00Z');
   return Response.json({post:{_id:'post',status:'scheduled'}});
 });
 assert.equal((await provider.schedule('once',{caption:'Video',schedule:'2027-01-01T00:00:00Z',account:{platform:'threads',id:'a'}},'https://example.com/v.mp4')).id,'post');
});
test('preview rejects live send and team cannot inspect brand report',async()=>{
 const store={get:async()=>({videoProjects:[{id:'p',owner:'reva'}]})};
 const run=(role,action)=>production({input:{action,project:'p'},store,profile:()=>({role,id:'reva',canEdit:true}),req:{headers:{}}});
 await assert.rejects(run('head','zschedule'),{status:403});await assert.rejects(run('digital-marketing','zreport'),{status:403});
});
test('consecutive report requests reuse the cached result',async()=>{
 const db={},store={get:async()=>db,change:async f=>f(db)};let calls=0;
 const provider={report:async()=>{calls++;return {at:'2026-12-08',rows:[]};}};
 await syncReport(store,provider);assert.equal((await syncReport(store,provider)).at,'2026-12-08');assert.equal(calls,1);
});

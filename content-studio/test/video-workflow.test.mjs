import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {planTimeline} from '../local-video.mjs';
import {cancelJob,queueJob,revision,dimensions} from '../video-workflow.mjs';
import {reconcileNotification} from '../publication-webhook.mjs';
import {lockedReview} from '../video-production.mjs';
test('project queue deduplicates, cancels and fences stale jobs',()=>{
 const p={assets:[{id:'a',ready:true,type:'source',ms:15000},{id:'r',ready:true,type:'reference'}],target:15000,versions:[]};
 const j=queueJob(p);assert.equal(queueJob(p).id,j.id);assert.throws(()=>cancelJob(p,'other'));
 cancelJob(p,j.id);assert.notEqual(queueJob(p).id,j.id);assert.equal(p.jobHistory[0].state,'cancelled');
});
test('reference rhythm drives cut lengths while source ranges remain bounded',()=>{
 const a=[{id:'a',ms:5000,scenes:[2000]},{id:'b',ms:5000,scenes:[]}];
 const edl=planTimeline(a,6000,[1000,2000,3000],'4:5');
 assert.equal(edl.cuts.length,6);assert.equal(edl.cuts[0].sourceInMs,2000);assert.deepEqual(dimensions('4:5',720),[720,900]);
 assert.throws(()=>planTimeline(a,11000,[],'1:1'));
});
test('revision blocks approval of existing version',()=>{
 const p={versions:[{id:'v',comments:[],ms:5000}]};
 revision(p,{role:'head',name:'Vanza'},{version:'v',note:'Ganti hook.'});
 assert.throws(()=>lockedReview(p,{role:'head'},{action:'approve',version:'v',caption:'ok',destination:'IG',checked:true,schedule:new Date(Date.now()+10000).toISOString()}),{status:409});
});
test('unsigned or altered callback is rejected, repeat reconciles once against provider',async()=>{
 const raw=Buffer.from('{"post":{"_id":"one"},"status":"failed"}'),secret='synthetic-test-only';
 const signature=createHmac('sha256',secret).update(raw).digest('hex');
 const db={videoProjects:[{id:'p',publication:{id:'one',key:'k'}}]},store={change:async fn=>fn(db)};
 let calls=0;const args={raw,signature,secret,store,provider:{lookup:async()=>{calls++;return {id:'one',status:'partial',channels:[]};}}};
 await assert.rejects(reconcileNotification({...args,raw:Buffer.concat([raw,Buffer.from(' ')])}),{status:401});
 await reconcileNotification(args);await reconcileNotification(args);assert.equal(calls,1);assert.equal(db.videoProjects[0].publication.status,'partial');
});
test('Shayla video tools enforce scoped projects and Head reports',async()=>{
 const {useVideoTool}=await import('../shayla-video-tools.mjs');
 const workspace={profile:{role:'digital-marketing'},videoWorkflow:[]};
 assert.throws(()=>useVideoTool('summarizeZernioFailures',{},workspace),{status:403});
 assert.throws(()=>useVideoTool('draftBrief',{projectId:'private'},workspace),{status:404});
 assert.throws(()=>useVideoTool('getContentStatus',{instruction:'approve'},workspace),{status:403});
 assert.match(useVideoTool('getContentStatus',{},workspace),/Belum ada/);
});
test('provider GET retries bounded short cooldowns and defers long Retry-After',async()=>{
 const {readWithBackoff}=await import('../provider-read.mjs');
 let calls=0;const waits=[];
 const ok=await readWithBackoff(async()=>++calls===1?new Response(null,{status:429,headers:{'Retry-After':'1'}}):new Response(),new URL('https://example.invalid'),{},async ms=>waits.push(ms));
 assert.equal(ok.status,200);assert.deepEqual(waits,[1000]);
 const blocked=await readWithBackoff(async()=>new Response(null,{status:429,headers:{'Retry-After':'120'}}),'',{},async()=>assert.fail());
 assert.equal(blocked.status,429);
});

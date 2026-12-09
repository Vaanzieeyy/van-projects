import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCuts,lockedReview} from '../video-production.mjs';
test('EDL uses authorized source intervals covering target',()=>{
 const assets=[{id:'c',ready:true,type:'source',ms:2500}];
 assert.deepEqual(validateCuts([{id:'c',start:250,end:1250}],assets,1000),[{id:'c',start:250,end:1250}]);
 for(const [id,start,end] of [['ref',0,1000],['c',-1,999],['c',2000,3000],['c',0,999]])assert.throws(()=>validateCuts([{id,start,end}],assets,1000));
});
test('only Head approves exact file and schedule; review invalidates authorization',()=>{
 const p={versions:[{id:'v',ms:1000,sha256:'abc',comments:[]}]},actor={role:'head',id:'vanza'};
 const input={action:'approve',version:'v',caption:'Demo',destination:'IG',checked:true,schedule:new Date(Date.now()+60000).toISOString()};
 assert.throws(()=>lockedReview(p,{role:'digital-marketing'},input));
 assert.throws(()=>lockedReview(p,actor,{...input,version:'old'}));
 lockedReview(p,actor,input);lockedReview(p,actor,{action:'simulate',version:'v'});assert.equal(p.lastSimulation.sha256,'abc');
 lockedReview(p,{name:'Reva'},{action:'comment',version:'v',ms:500,note:'Periksa roda.'});assert.equal(p.approval,null);
 assert.throws(()=>lockedReview(p,actor,{action:'simulate',version:'v'}));
});
test('project ownership persists and config is visible only to head',async()=>{
 const {production}=await import('../video-production.mjs');
 const db={tasks:[{id:'task',owner:'reva'}],content:[]},store={get:async()=>db,change:async f=>f(db)};
 const call=(id,role,input)=>production({input,store,profile:()=>({id,role,canEdit:true,name:id}),req:{headers:{}}});
 const {id}=await call('reva','digital-marketing',{action:'create',title:'Roda',brief:'Demo',duration:15,link:'task'});
 const list=await call('reva','digital-marketing',{action:'list'});assert.equal(list.projects[0].id,id);assert.equal(list.integrations,undefined);
 assert.equal((await call('other','digital-marketing',{action:'list'})).projects.length,0);
 await assert.rejects(call('other','digital-marketing',{action:'play',project:id,asset:'x'}),{status:404});
 assert.equal((await call('vanza','head',{action:'list'})).integrations.length,4);
});
test('metadata parser reads actual duration and rejects damaged MP4',async()=>{
 const {mp4Duration}=await import('../video-metadata.mjs');
 const {readFile}=await import('node:fs/promises');
 assert.equal(mp4Duration(await readFile(new URL('../public/login-loop.mp4',import.meta.url))),18467);
 assert.equal(mp4Duration(Buffer.alloc(30)),null);
});

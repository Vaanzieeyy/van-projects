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

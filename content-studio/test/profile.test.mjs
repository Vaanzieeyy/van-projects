import assert from 'node:assert/strict';
import test from 'node:test';
import {applyChange,workspaceState,profiles} from '../state.mjs';
import {socialService} from '../social.mjs';
test('nama tampilan melalui persetujuan, login dan PIC stabil',()=>{
  const db={tasks:[],content:[]};
  const change=(who,p)=>applyChange(db,'/api/profile','PUT',p,()=> 'req1',profiles[who]);
  change('reva',{action:'request',displayName:'Reva Putri'});
  assert.equal(workspaceState(db,profiles.reva,false).profile.displayName,undefined);
  const review={action:'approve',user:'reva',requestId:'req1'};
  assert.throws(()=>change('reva',review),{status:403});
  change('vanza',review);
  const {profile}=workspaceState(db,profiles.reva,false);
  assert.equal(profile.name,'Reva');assert.equal(profile.displayName,'Reva Putri');
  assert.throws(()=>change('vanza',review),{status:409});
  assert.throws(()=>change('reva',{action:'photo',photo:'javascript:alert(1)'}),{status:400});
});
test('semua tanggal, hasil ke-26 dan kursor lanjutan tersedia',async()=>{
  const service=socialService({env:{TIKAPI_KEY:'test'},request:async url=>{
    const offset=Number(new URL(url).searchParams.get('nextCursor')||0);
    return Response.json({itemList:Array.from({length:30},(_,i)=>({id:String(100000+i+offset),desc:'koper kabin',author:{uniqueId:'brand'},createTime:1500000000})),hasMore:!offset,nextCursor:'30'});
  }});
  const query={platform:'TikTok',keyword:'koper'};
  const a=await service.search(query);assert.equal(a.rows.length,30);
  const b=await service.search({...query,cursor:a.nextCursor});assert.notEqual(a.rows[0].url,b.rows[0].url);assert.equal(b.nextCursor,null);
});

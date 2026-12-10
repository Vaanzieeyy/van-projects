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
test('profil publik hanya mengambil video dari akun yang diminta',async()=>{
  const url='https://www.tiktok.com/@brand/video/123456789';
  const calls=[];
  const service=socialService({env:{},request:async path=>{
    calls.push(path);
    if(path.endsWith('/embed/@brand'))return new Response('<a href="'+url+'?ref=embed"></a><a href="https://www.tiktok.com/@other/video/3456789"></a>');
    const data={__DEFAULT_SCOPE__:{'webapp.video-detail':{itemInfo:{itemStruct:{id:'123456789',author:{uniqueId:'brand'},createTime:1500000000}}}}};
    return new Response('<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">'+JSON.stringify(data)+'</script>');
  }});
  const result=await service.search({platform:'TikTok',mode:'account',keyword:'brand'});
  assert.deepEqual(calls,['https://www.tiktok.com/embed/@brand',url]);
  assert.deepEqual(result.rows.map(row=>row.url),[url]);
});

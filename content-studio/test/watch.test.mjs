import assert from 'node:assert/strict';
import test from 'node:test';
import {socialService} from '../social.mjs';
test('recent search X and Threads use source timestamps, permalinks and cursors',async()=>{
  for(const platform of ['X','Threads']){
    const calls=[];
    const service=socialService({env:{X_BEARER_TOKEN:'local',THREADS_ACCESS_TOKEN:'local'},request:async(url,opt)=>{
      calls.push(url);assert.equal(opt.headers.Authorization,'Bearer local');
      return Response.json(platform==='X'?{data:[{id:'1234567',created_at:'2026-01-01',text:'koper',public_metrics:{like_count:2}}],meta:{next_token:'NEXT'}}:{data:[{permalink:'https://www.threads.com/@user/post/abc',timestamp:'2026-01-01',text:'koper'}],paging:{next:'link',cursors:{after:'NEXT'}}});
    }});
    const input={platform,keyword:'koper'};
    const first=await service.search(input);
    assert.equal(first.rows.length,1);assert.equal(first.nextCursor,'NEXT');
    assert.equal(first.rows[0].likes,platform==='X'?2:null);
    await service.search({...input,cursor:first.nextCursor});
    assert.equal(calls[1].searchParams.get(platform==='X'?'next_token':'after'),'NEXT');
    await assert.rejects(socialService({env:{}}).search(input),{status:503});
  }
});

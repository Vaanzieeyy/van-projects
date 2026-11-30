import assert from 'node:assert/strict';
import test from 'node:test';
import {socialService} from '../social.mjs';
test('recent search X and Threads use source timestamps, permalinks and cursors',async()=>{
  for(const platform of ['X','Threads']){
    const calls=[];
    const service=socialService({env:{X_BEARER_TOKEN:'local',THREADS_ACCESS_TOKEN:'local'},request:async(url,opt)=>{
      calls.push(url);assert.equal(opt.headers.Authorization,'Bearer local');
      return Response.json(platform==='X'?{data:[{id:'1234567',created_at:'2026-01-01',text:'koper kabin',public_metrics:{like_count:2}}],meta:{next_token:'NEXT'}}:{data:[{permalink:'https://www.threads.com/@user/post/abc',timestamp:'2026-01-01',text:'koper kabin'}],paging:{next:'link',cursors:{after:'NEXT'}}});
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

test('pencarian publik tanpa kredensial memakai sumber dan waktu postingan asli',async()=>{
  const calls=[];
  const api=socialService({env:{},request:async(url,options)=>{
    calls.push(url.hostname);assert.equal(options.headers?.Authorization,undefined);
    if(url.hostname==='sepiasearch.org')return Response.json({total:1,data:[{name:'Video koper kabin',uuid:'03bbd13b-b524-40a6-b567-5885033ab113',url:'https://videos.example.org/w/abc',publishedAt:'2026-01-01'}]});
    return Response.json({posts:[{author:{handle:'tester'},record:{createdAt:'2026-01-01',text:'koper kabin',facets:[{features:[{uri:'https://www.tiktok.com/@tester/video/1234567890123'}]}]}}]});
  }});
  for(const platform of ['PeerTube','TikTok via Bluesky']){
    const res=await api.search({platform,keyword:'koper'});
    assert.equal(res.rows.length,1);assert.equal(res.rows[0].likes,null);
    assert.equal(res.rows[0].publishedAt,'2026-01-01T00:00:00.000Z');
  }
  assert.deepEqual(calls,['sepiasearch.org','public.api.bsky.app']);
});

test('konteks koper menyingkirkan kota dan koperasi',async()=>{
  const {luggageMatch}=await import('../social.mjs');
  for(const title of ['FC Koper menang','Pelabuhan Koper Slovenia','Rapat koperasi','Koper'])assert.equal(luggageMatch(title),false);
  for(const title of ['Review koper kabin','Cara packing koper','Hard shell suitcase','Roda koper macet'])assert.equal(luggageMatch(title),true);
});

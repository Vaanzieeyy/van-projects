import test from 'node:test';
import assert from 'node:assert/strict';
import { trendService } from '../trends.mjs';

test('sumber Indonesia dan global tetap terpisah, cache mencatat waktu pengambilan',async()=>{
  let calls=0, clock=100000000, offline=false;
  const service=trendService({now:()=>clock,youtubeKey:'test-key',request:async(url,options)=>{
    calls++;
    if (offline) return new Response(null,{status:429});
    if (url.includes('googleapis')) {
      assert.equal(new URL(url).searchParams.get('regionCode'),'ID');
      assert.equal(options.headers['X-Goog-Api-Key'],'test-key');
      return Response.json({items:[{id:'abc123abc12',snippet:{title:'Video',channelTitle:'Kreator'},statistics:{viewCount:'12000'}}]});
    }
    if (url.includes('bsky')) return Response.json({topics:[{displayName:'A & B',topic:'a b'}]});
    assert.equal(new URL(url).searchParams.get('geo'),'ID');
    return new Response('<rss><channel><item><title>Libur &amp; mudik</title><ht:approx_traffic>500+</ht:approx_traffic></item></channel></rss>');
  }});
  const [groups]=await Promise.all([service.list(),service.list()]);
  const get=(groups,id)=>groups.find(g=>g.id===id);
  assert.equal(calls,3);
  assert.equal(get(groups,'google').items[0].title,'Libur & mudik');
  assert.match(get(groups,'youtube').items[0].detail,/12.000 tayangan total/);
  assert.match(get(groups,'bluesky').items[0].url,/bsky.app/);
  assert.deepEqual(await service.list(),groups);
  clock+=16*60000; offline=true;
  const stale=get(await service.list(),'google');
  assert.equal(stale.status,'stale');
  assert.equal(stale.fetchedAt,get(groups,'google').fetchedAt);
  clock+=25*3600000;
  assert.equal(get(await service.list(),'google').status,'unavailable');
});

test('YouTube tanpa key tidak menghalangi sumber lain dan impor video memakai oEmbed', async()=>{
  let calls=0;
  const service=trendService({youtubeKey:'',request:async(url)=>{
    calls++;
    if (url.startsWith('https://www.tiktok.com/oembed?')) {
      assert.equal(new URL(url).searchParams.get('url'),'https://www.tiktok.com/@koper/video/1234567890123456789');
      return Response.json({title:'Packing kabin',author_name:'Kreator',html:'unused'});
    }
    return new Response(null,{status:503});
  }});
  await assert.rejects(service.tiktok('https://example.com/video'),{status:400});
  assert.equal(calls,0);
  const video=await service.tiktok('https://www.tiktok.com/@koper/video/1234567890123456789?share=1');
  assert.equal(video.title,'Packing kabin');
  assert.equal(video.html,undefined);
  const groups=await service.list();
  assert.equal(groups.find(g=>g.id==='youtube').status,'setup');
  assert.equal(calls,3);
});

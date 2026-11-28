const googleFeed = 'https://trends.google.com/trending/rss?geo=ID';
const youtubeChart = 'https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&regionCode=ID&maxResults=20';
const blueskyTopics = 'https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrendingTopics?limit=15';
const minute = 60_000;
const compact = value => String(value ?? '').trim().slice(0,500);

function xmlText(xml, tag) {
  const value = new RegExp('<'+tag+'>([\\s\\S]*?)</'+tag+'>').exec(xml)?.[1]?.trim() ?? '';
  if (value.startsWith('<![CDATA[') && value.endsWith(']]>')) return compact(value.slice(9,-3));
  const entities = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
  return compact(value.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[\da-f]+);/gi, (entity,code) => {
    if (code[0] !== '#') return entities[code] ?? entity;
    const n = code[1]==='x' ? parseInt(code.slice(2),16) : Number(code.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '';
  }));
}

function googleItems(xml) {
  if (!/<rss\b/i.test(xml)) throw new Error('feed');
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0,30).flatMap(([,item]) => {
    const title = xmlText(item,'title');
    const traffic = xmlText(item,'ht:approx_traffic');
    const link = new URL('https://trends.google.com/trends/explore');
    link.search = new URLSearchParams({geo:'ID',q:title}).toString();
    return title ? [{title,url:link.href,detail:traffic ? traffic+' estimasi pencarian' : 'Pencarian meningkat'}] : [];
  });
}

function youtubeItems(data) {
  if (!Array.isArray(data.items)) throw new Error('chart');
  return data.items.flatMap(item => {
    if (!/^[\w-]{11}$/.test(item.id) || !item.snippet?.title) return [];
    const views = item.statistics?.viewCount;
    const detail = [compact(item.snippet.channelTitle)];
    if (/^\d+$/.test(views)) detail.push(new Intl.NumberFormat('id-ID').format(BigInt(views))+' tayangan total');
    return [{title:compact(item.snippet.title),url:'https://www.youtube.com/watch?v='+item.id,detail:detail.join(' · ')}];
  });
}

function blueskyItems(data) {
  if (!Array.isArray(data.topics)) throw new Error('topics');
  return data.topics.flatMap(item => {
    const title = compact(item.displayName || item.topic);
    return title ? [{title,url:'https://bsky.app/search?q='+encodeURIComponent(item.topic || title),detail:'Topik percakapan'}] : [];
  });
}

export function trendService({request=fetch, youtubeKey=process.env.YOUTUBE_API_KEY, now=Date.now}={}) {
  async function upstream(url, options={}) {
    const response = await request(url,{...options,signal:AbortSignal.timeout(5000),redirect:'error'});
    if (!response.ok) throw new Error(String(response.status));
    return response;
  }
  const providers = {
    google:async () => googleItems(await (await upstream(googleFeed)).text()),
    bluesky:async () => blueskyItems(await (await upstream(blueskyTopics)).json()),
    youtube:async () => youtubeItems(await (await upstream(youtubeChart,{headers:{'X-Goog-Api-Key':youtubeKey}})).json())
  };
  const cache = new Map();
  const pending = new Map();
  async function load(id) {
    if (id==='youtube' && !youtubeKey) return {id,status:'setup',items:[],message:'Admin dapat mengaktifkan chart melalui YOUTUBE_API_KEY.'};
    const old = cache.get(id);
    if (old && old.until>now()) return old.result;
    if (pending.has(id)) return pending.get(id);
    const update = (async () => {
      let result;
      try {
        const items = await providers[id]();
        result = {id,status:'ready',fetchedAt:new Date(now()).toISOString(),items};
      } catch {
        if (old?.result.fetchedAt && now()-Date.parse(old.result.fetchedAt)<24*60*minute) {
          result = {...old.result,status:'stale',message:'Pembaruan gagal. Menampilkan pengambilan terakhir.'};
        } else {
          result = {id,status:'unavailable',items:[],message:'Sumber belum merespons. Coba lagi dalam beberapa menit.'};
        }
      }
      cache.set(id,{result,until:now()+(result.status==='ready'?15:2)*minute});
      return result;
    })();
    pending.set(id,update);
    try { return await update; } finally { pending.delete(id); }
  }
  async function tiktok(input) {
    const url = URL.parse(typeof input==='string' ? input : '');
    const path = url?.pathname.match(/^\/@[a-zA-Z0-9._-]+\/video\/\d{10,23}\/?$/);
    if (url?.protocol!=='https:' || !['www.tiktok.com','tiktok.com'].includes(url.hostname) || !path || url.port || url.username || url.password) {
      throw Object.assign(new Error('Tempel URL lengkap video TikTok, misalnya https://www.tiktok.com/@kreator/video/1234567890123456789.'),{status:400});
    }
    const canonical = 'https://www.tiktok.com'+url.pathname.replace(/\/$/,'');
    try {
      const data = await (await upstream('https://www.tiktok.com/oembed?url='+encodeURIComponent(canonical))).json();
      if (!data.author_name) throw new Error('video');
      return {title:compact(data.title) || 'Video '+compact(data.author_name),detail:compact(data.author_name),url:canonical};
    } catch {
      throw Object.assign(new Error('TikTok belum menyediakan metadata video ini. Periksa akses publiknya atau simpan tautannya lewat Riset baru.'),{status:502});
    }
  }
  return {list:() => Promise.all(Object.keys(providers).map(load)),tiktok};
}

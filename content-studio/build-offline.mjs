import { readFile, writeFile } from 'node:fs/promises';

const read = (file,encoding) => readFile(new URL(file,import.meta.url),encoding);
const [template,css,client,plan,events,marketing,seed,state,hero,logo,collection] = await Promise.all([
  read('./public/index.html','utf8'),read('./public/studio.css','utf8'),
  read('./public/studio.js','utf8'),read('./daily-plan.mjs','utf8'),read('./marketing-events.mjs','utf8'),read('./marketing-plan.mjs','utf8'),read('./seed.mjs','utf8'),read('./state.mjs','utf8'),
  read('./public/hero.webp'),read('./public/logo.png'),read('./public/koleksi-koper.webp')
]);
const assistantLocal=(await read('./shayla-local.mjs','utf8')).replace('export function','function');
const archive=(await read('./chat-archive.mjs','utf8')).replace('export function','function');
const performanceLocal=(await read('./shayla-performance.mjs','utf8')).replace('export function','function');
const store = `
${assistantLocal}
${performanceLocal}
${archive}
const storageKey = 'metaverse-content-studio-v1';
globalThis.contentStudioLocal = async (path, method, payload, role) => {
  const saved = localStorage.getItem(storageKey);
  const db = saved === null ? structuredClone(seed) : upgradeState(JSON.parse(saved),seed);
  const profile = role === 'reva' ? profiles.reva : profiles.vanza;
  if (path === '/api/state' && method === 'GET') return workspaceState(db,profile,true);
  if(path==='/api/shayla/archive'){
    if(method==='DELETE' && db.chatArchives){delete db.chatArchives[profile.id];localStorage.setItem(storageKey,JSON.stringify(db));}
    return {messages:db.chatArchives?.[profile.id]??[]};
  }
  if(path==='/api/shayla' && method==='POST'){
    archiveMessage(db,profile.id,payload.requestId,payload.messages.at(-1).content);
    localStorage.setItem(storageKey,JSON.stringify(db));
    const prompt=payload.messages.at(-1).content;
    const preset=/^Bandingkan performa (7|30) hari$/i.exec(prompt);
    if(preset)return {source:'Ruang kerja',text:performanceReport(workspaceState(db,profile,true).content,{days:Number(preset[1])})};
    return {source:'Bantuan lokal',text:answerWorkspace(payload.messages.at(-1).content,workspaceState(db,profile,true),new Date())||'Dalam versi offline, saya bisa membantu dengan tugas, jadwal konten, dan tools marketing.'};
  }
  const item = applyChange(db, path, method, payload, () =>
    globalThis.crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now(),profile);
  localStorage.setItem(storageKey, JSON.stringify(db));
  return item;
};
`;
const videoTools=await read('./public/video-tools.js','utf8');
const appIcon='data:image/png;base64,'+(await read('./public/marketingku.png')).toString('base64');
const html = template
  .replaceAll('/marketingku.png',appIcon)
  .replace('/favicon.ico?v=metaverse-id',appIcon)
  .replace('<script src="/video-tools.js" defer></script>',()=>'<script>'+videoTools+'</script>')
  .replace('href="/studio.css"', 'href="data:text/css,"')
  .replace('<link rel="stylesheet" href="data:text/css,">', () =>
    '<style>'+css.replaceAll('/koleksi-koper.webp','data:image/webp;base64,'+collection.toString('base64')).replace(/^@import[^\n]+\n/,'').replaceAll('/hero.webp','data:image/webp;base64,'+hero.toString('base64'))+'</style>')
  .replaceAll('src="/logo.png"','src="data:image/png;base64,'+logo.toString('base64')+'"')
  .replace('<script src="/studio.js" type="module"></script>','')
  .replace('</body>',()=>'<script>(()=>{'+plan.replace('export const dailyPlan','const dailyPlan')+events.replace('export const importedEvents','const importedEvents')+
    marketing.replace(/^import[^\n]+\n/gm,'').replace('export const marketingPlan','const marketingPlan')+seed.replace(/^import[^\n]+\n/gm,'').replace('export const seed','const seed')+
    state.replaceAll('export function ','function ').replace('export const profiles','const profiles')+store+'})();</script><script>'+client+'</script></body>');
const avatar=(await read('./public/shayla.webp')).toString('base64');
await writeFile(process.argv[2] || 'Metaverse-Koper-Content-Studio.html',html.replaceAll('/shayla.webp','data:image/webp;base64,'+avatar));

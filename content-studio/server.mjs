import deployment from './vercel.json' with {type:'json'};
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sqliteStore } from './sqlite-store.mjs';
import { localPasswords } from './local-accounts.mjs';
import { accountAuth } from './auth.mjs';
import { studioHandler } from './handler.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = resolve(process.env.CONTENT_STUDIO_DATA || resolve(root, 'data'));
const publicDir = resolve(root, 'public');
const types = {'.mp4':'video/mp4','.ico':'image/x-icon','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp'};
const database = sqliteStore(dataDir);
const accountRevision = process.env.STUDIO_ACCOUNT_REVISION || '1';
const passwords = await localPasswords(database.get(), accountRevision);
const store = () => database;
await accountAuth({store, passwords, accountRevision}).provision();
const host = process.env.HOST || '127.0.0.1';
const localMedia=process.env.VIDEO_LOCAL_WORKER==='true'&&!process.env.VERCEL
  ?await (await import('./local-video.mjs')).localVideo(dataDir,database):null;
if(localMedia){
  let working=false;
  setInterval(async()=>{
    if(working)return;
    working=true;
    try{await localMedia.runOne();}catch{console.error('Antrean video lokal gagal diperiksa.');}finally{working=false;}
  },1500).unref();
}
const handle = studioHandler({
  localMedia,
  store,
  secureCookie:!['127.0.0.1','::1','localhost'].includes(host),
  passwords,
  async staticResponse(path,req,res) {
    const file = resolve(publicDir,'.'+decodeURIComponent(path));
    if (!file.startsWith(publicDir+sep)) throw Object.assign(new Error('Halaman tidak ditemukan.'),{status:404});
    const data = await readFile(file);
    return res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream'}).end(req.method==='HEAD'?undefined:data);
  }
});
const server=createServer((req,res)=>{
  for(const {key,value} of deployment.headers[0].headers)res.setHeader(key,value);
  return handle(req,res);
});
server.listen(Number(process.env.PORT || 3000),host,()=>console.log('Marketingku v1 aktif di port '+server.address().port));

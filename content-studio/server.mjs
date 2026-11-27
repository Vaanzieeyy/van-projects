import { createServer } from 'node:http';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seed } from './seed.mjs';
import { upgradeState } from './state.mjs';
import { studioHandler } from './handler.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const dataDir = resolve(process.env.CONTENT_STUDIO_DATA || resolve(root, 'data'));
const dataFile = resolve(dataDir, 'studio.json');
const publicDir = resolve(root, 'public');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.webp':'image/webp'};
let state;
try {
  state = upgradeState(JSON.parse(await readFile(dataFile, 'utf8')),seed);
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  state = structuredClone(seed);
}
let queue = Promise.resolve();
async function mutate(action) {
  const operation = queue.then(async () => {
    const next = structuredClone(state);
    const result = action(next);
    await mkdir(dataDir, {recursive:true,mode:0o700});
    const temporary = resolve(dataDir, 'studio.tmp');
    await writeFile(temporary, JSON.stringify(next,null,2), {mode:0o600});
    await rename(temporary,dataFile);
    state = next;
    return result;
  });
  queue = operation.catch(() => {});
  return operation;
}
const host = process.env.HOST || '127.0.0.1';
const server = createServer(studioHandler({
  store:()=>({get:()=>state,change:mutate}),
  secureCookie:!['127.0.0.1','::1','localhost'].includes(host),
  passwords:{vanza:process.env.STUDIO_VANZA_PASSWORD,reva:process.env.STUDIO_REVA_PASSWORD},
  async staticResponse(path,req,res) {
    const file = resolve(publicDir,'.'+decodeURIComponent(path));
    if (!file.startsWith(publicDir+'/')) throw Object.assign(new Error('Halaman tidak ditemukan.'),{status:404});
    const data = await readFile(file);
    return res.writeHead(200,{'Content-Type':types[extname(file)] || 'application/octet-stream'}).end(req.method==='HEAD'?undefined:data);
  }
}));
server.listen(Number(process.env.PORT || 3000),host,()=>console.log('Metaverse Content Studio aktif di port '+server.address().port));

import { seed } from './seed.mjs';
import { upgradeState } from './state.mjs';

export function redisStore({ url, token, key = 'metaverse:content-studio:v1' }) {
  if (!url || !token || !URL.canParse(url) || new URL(url).protocol !== 'https:') {
    throw Object.assign(new Error('Database belum terhubung. Admin perlu menghubungkan Upstash Redis di Vercel, mengatur URL REST HTTPS dan token untuk deployment ini, lalu melakukan redeploy.'),{status:503});
  }
  async function command(...args) {
    const response = await fetch(url,{
      method:'POST',
      headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      body:JSON.stringify(args),
      signal:AbortSignal.timeout(4500)
    });
    if (!response.ok) throw new Error('Penyimpanan menolak permintaan.');
    const payload = await response.json();
    if (payload.error) throw new Error('Operasi penyimpanan gagal.');
    return payload.result;
  }
  const read = () => command('GET',key);
  const decode = raw => raw === null ? structuredClone(seed) : upgradeState(JSON.parse(raw),seed);
  const compareAndSet = `
    local current = redis.call('GET', KEYS[1])
    if (ARGV[1] == 'absent' and not current) or (ARGV[1] == 'present' and current == ARGV[2]) then
      redis.call('SET', KEYS[1], ARGV[3])
      return 1
    end
    return 0
  `;
  return {
    get: async () => decode(await read()),
    async change(action) {
      for (let attempt=0;attempt<5;attempt++) {
        const raw = await read();
        const next = decode(raw);
        const result = action(next);
        if (await command('EVAL',compareAndSet,1,key,raw===null?'absent':'present',raw??'',JSON.stringify(next)) === 1) return result;
      }
      throw Object.assign(new Error('Data baru saja berubah. Coba simpan lagi.'),{status:409});
    }
  };
}

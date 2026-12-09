import {setTimeout as wait} from 'node:timers/promises';

// Only read requests can be replayed. Longer provider cooldowns are left to the next sync.
export async function readWithBackoff(request,url,options,pause=wait){
  let response;
  for(let attempt=0;attempt<2;attempt++){
    response=await request(url,options);
    if(attempt||![429,502,503,504].includes(response.status))return response;
    const raw=response.headers?.get?.('retry-after');
    const delay=raw==null?250:/^\d+$/.test(raw)?Number(raw)*1000:Math.max(0,Date.parse(raw)-Date.now());
    if(!Number.isFinite(delay)||delay>1500)return response;
    await response.body?.cancel?.();
    await pause(delay);
  }
  return response;
}

import { isIP } from 'node:net';

const windowMs=30*86400000;
const limit=500;

export function clientAddress(request,onVercel=process.env.VERCEL==='1') {
  const raw=onVercel ? request.headers['x-vercel-forwarded-for'] : request.socket?.remoteAddress;
  if(typeof raw!=='string')return null;
  const address=raw.split(',')[0].trim().replace(/^::ffff:(?=\d+\.)/i,'');
  return isIP(address)?address:null;
}

export function recentEvents(db,now=Date.now()) {
  return (db.activity??[]).filter(event=>Date.parse(event.at)>now-windowMs).slice(-limit);
}

export function logEvent(db,profile,request,action,details={},now=Date.now()) {
  const events=recentEvents(db,now),ip=clientAddress(request);
  if(action==='Akses ruang kerja' && events.some(e=>e.actor===profile.name && e.ip===ip && e.action===action && Date.parse(e.at)>now-600000)){
    db.activity=events;
    return;
  }
  events.push({at:new Date(now).toISOString(),actor:profile.name,ip,action,...details});
  db.activity=events.slice(-limit);
}

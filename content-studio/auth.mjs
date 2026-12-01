import { clientAddress, logEvent } from './audit.mjs';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { profiles } from './state.mjs';

const derivation = promisify(scrypt);
const sessionDuration = 12 * 60 * 60 * 1000;
const idleLimit=3600000;
const cookieName = 'studio_session';
const hash = value => createHash('sha256').update(value).digest('hex');
const comparable = (left,right) => timingSafeEqual(Buffer.from(left,'hex'),Buffer.from(right,'hex'));
const safeUser = id => Object.hasOwn(profiles,id);
const tokenFrom = req => /(?:^|;\s*)studio_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
const error = (message,status) => Object.assign(new Error(message),{status});

export function accountAuth({store,passwords={},secureCookie=false,accountRevision='1'}) {
  const cookie = (value,maxAge) => [
    cookieName+'='+value,'Path=/','HttpOnly','SameSite=Strict','Max-Age='+maxAge,...(secureCookie?['Secure']:[])
  ].join('; ');
  async function provision(user) {
    const users = user ? [user] : Object.keys(profiles);
    const current = await store().get();
    const missing = users.filter(id =>
      current.accountRevision !== accountRevision || !current.accounts?.[id]?.passwordHash);
    if (!missing.length) return;
    const accounts = await Promise.all(missing.map(async id => {
      const value = passwords[id];
      const variable = 'STUDIO_' + id.toUpperCase() + '_PASSWORD';
      if (!value) throw error(variable + ' kosong atau belum tersedia pada deployment ini.',503);
      if (value.length < 16 || value.length > 512) {
        throw error(variable + ' harus berisi 16–512 karakter.',503);
      }
      const salt = randomBytes(16).toString('hex');
      const passwordHash = (await derivation(value,salt,64)).toString('hex');
      return [id,{role:id,salt,passwordHash}];
    }));
    await store().change(next => {
      if (next.accountRevision !== accountRevision) {
        next.accounts = {};
        next.sessions = {};
        next.loginAttempts = {};
        next.accountRevision = accountRevision;
      }
      next.accounts ??= {};
      for (const [id,account] of accounts) {
        if (!next.accounts[id]?.passwordHash) next.accounts[id] = account;
      }
    });
  }
  function idleDeadline(req,db){
    const token=tokenFrom(req),entry=token && db.sessions?.[hash(token)];
    return entry?Math.min(entry.expires,(entry.lastActive??entry.expires-sessionDuration)+idleLimit):0;
  }
  async function touch(req){
    return store().change(db=>{
      if(!profileIn(req,db))throw error('Sesi berakhir. Silakan masuk kembali.',401);
      db.sessions[hash(tokenFrom(req))].lastActive=Date.now();
      return {expiresAt:idleDeadline(req,db)};
    });
  }
  function profileIn(req,db) {
    const token=tokenFrom(req);
    if (!token || db.accountRevision!==accountRevision) return null;
    const entry=db.sessions?.[hash(token)];
    if (!entry || !entry.tab || entry.tab!==hash(req.headers['x-marketing-tab']||'') || idleDeadline(req,db)<=Date.now()) return null;
    const role=db.accounts?.[entry.user]?.role;
    return safeUser(role) ? profiles[role] : null;
  }
  async function profile(req) {
    if (!tokenFrom(req)) return null;
    return profileIn(req,await store().get());
  }
  async function login(req,input) {
    const user=typeof input?.username==='string' ? input.username.trim().toLowerCase() : '';
    const password=typeof input?.password==='string' && input.password.length<=512 ? input.password : '';
    if (safeUser(user)) await provision(user);
    const database=await store().get();
    const account=safeUser(user) ? database.accounts[user] : null;
    const address=clientAddress(req) || 'unknown';
    const key=hash(String(address).split(',')[0]+':'+(safeUser(user)?user:'unknown'));
    const now=Date.now();
    if ((database.loginAttempts?.[key]?.until || 0)>now && database.loginAttempts[key].count>=8) throw error('Terlalu banyak percobaan. Coba lagi nanti.',429);
    const supplied=(await derivation(password,account?.salt || 'studio-no-account',64)).toString('hex');
    if (!account || !safeUser(account.role) || !comparable(supplied,account.passwordHash)) {
      await store().change(db=>{
        const entries=Object.entries(db.loginAttempts || {}).filter(([,value])=>value.until>now).slice(-249);
        const attempts=db.loginAttempts=Object.fromEntries(entries);
        const record=attempts[key] ?? {count:0,until:now+10*60*1000};
        attempts[key]={...record,count:record.count+1};
      });
      throw error('Nama pengguna atau password salah.',401);
    }
    const tab=req.headers['x-marketing-tab'];
    if(typeof tab!=='string'|| !/^[a-f0-9-]{36}$/i.test(tab))throw error('Muat ulang panel login.',400);
    const token=randomBytes(32).toString('hex');
    await store().change(db=>{
      if (db.accountRevision!==accountRevision || db.accounts?.[user]?.passwordHash!==account.passwordHash) throw error('Akun baru saja diperbarui. Silakan masuk lagi.',401);
      const entries=Object.entries(db.sessions || {}).filter(([,entry])=>entry.expires>now).slice(-63);
      db.sessions=Object.fromEntries(entries);
      db.sessions[hash(token)]={user,tab:hash(tab),lastActive:now,expires:now+sessionDuration};
      logEvent(db,profiles[account.role],req,'Masuk');
      if (db.loginAttempts) delete db.loginAttempts[key];
    });
    return {profile:profiles[account.role],cookie:cookie(token,sessionDuration/1000)};
  }
  async function logout(req) {
    const token=tokenFrom(req);
    if (token) await store().change(db=>{ if (db.sessions) delete db.sessions[hash(token)]; });
    return cookie('',0);
  }
  return {profile,profileIn,touch,idleDeadline,login,logout,provision};
}

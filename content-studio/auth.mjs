import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { profiles } from './state.mjs';

const derivation = promisify(scrypt);
const sessionDuration = 12 * 60 * 60 * 1000;
const cookieName = 'studio_session';
const hash = value => createHash('sha256').update(value).digest('hex');
const comparable = (left,right) => timingSafeEqual(Buffer.from(left,'hex'),Buffer.from(right,'hex'));
const safeUser = id => Object.hasOwn(profiles,id);
const tokenFrom = req => /(?:^|;\s*)studio_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
const error = (message,status) => Object.assign(new Error(message),{status});

export function accountAuth({store,passwords={},requirePassword=false,accountRevision='1'}) {
  const demo = !requirePassword && Object.values(passwords).every(value=>!value);
  const cookie = (value,maxAge) => [
    cookieName+'='+value,'Path=/','HttpOnly','SameSite=Strict','Max-Age='+maxAge,...(requirePassword?['Secure']:[])
  ].join('; ');
  let provisioned;
  async function provision() {
    if (provisioned) return provisioned;
    const operation=(async()=>{
      const db=await store().get();
      if (db.accountRevision===accountRevision && Object.keys(profiles).every(id=>db.accounts?.[id]?.passwordHash)) return;
      const configured=Object.values(profiles).map(p=>passwords[p.id] || '');
      if (configured.some(value=>value.length<16) || new Set(configured).size!==configured.length) {
        throw error('Password akun Vanza dan Reva belum dikonfigurasi.',503);
      }
      const accounts=await Promise.all(Object.values(profiles).map(async profile=>{
        const salt=randomBytes(16).toString('hex');
        const passwordHash=(await derivation(passwords[profile.id],salt,64)).toString('hex');
        return [profile.id,{role:profile.id,salt,passwordHash}];
      }));
      await store().change(next=>{
        if (next.accountRevision===accountRevision && Object.keys(profiles).every(id=>next.accounts?.[id]?.passwordHash)) return;
        next.accounts=Object.fromEntries(accounts);
        next.sessions={};
        next.loginAttempts={};
        next.accountRevision=accountRevision;
      });
    })();
    provisioned=operation;
    try { await operation; } catch (cause) { provisioned=undefined; throw cause; }
  }
  function profileIn(req,db) {
    if (demo) return req.headers['x-studio-demo-role']==='reva' ? profiles.reva : profiles.vanza;
    const token=tokenFrom(req);
    if (!token || db.accountRevision!==accountRevision) return null;
    const entry=db.sessions?.[hash(token)];
    if (!entry || entry.expires<=Date.now()) return null;
    const role=db.accounts?.[entry.user]?.role;
    return safeUser(role) ? profiles[role] : null;
  }
  async function profile(req) {
    if (demo) return profileIn(req,{});
    if (!tokenFrom(req)) return null;
    await provision();
    return profileIn(req,await store().get());
  }
  async function login(req,input) {
    if (demo) throw error('Login akun tersedia pada versi server terkonfigurasi.',400);
    await provision();
    const user=typeof input?.username==='string' ? input.username.trim().toLowerCase() : '';
    const password=typeof input?.password==='string' && input.password.length<=512 ? input.password : '';
    const database=await store().get();
    const account=safeUser(user) ? database.accounts[user] : null;
    const address=req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown';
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
    const token=randomBytes(32).toString('hex');
    await store().change(db=>{
      if (db.accounts?.[user]?.passwordHash!==account.passwordHash) throw error('Akun baru saja diperbarui. Silakan masuk lagi.',401);
      const entries=Object.entries(db.sessions || {}).filter(([,entry])=>entry.expires>now).slice(-63);
      db.sessions=Object.fromEntries(entries);
      db.sessions[hash(token)]={user,expires:now+sessionDuration};
      if (db.loginAttempts) delete db.loginAttempts[key];
    });
    return {profile:profiles[account.role],cookie:cookie(token,sessionDuration/1000)};
  }
  async function logout(req) {
    const token=tokenFrom(req);
    if (token && !demo) await store().change(db=>{ if (db.sessions) delete db.sessions[hash(token)]; });
    return cookie('',0);
  }
  return {demo,profile,profileIn,login,logout};
}

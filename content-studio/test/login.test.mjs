import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import test from 'node:test';
import { accountAuth } from '../auth.mjs';

test('login accounts provision independently and rotation revokes previous sessions', async () => {
  const state = {};
  const store = () => ({get:() => structuredClone(state), change:fn => fn(state)});
  const passwords = {vanza:randomBytes(16).toString('hex')};
  const req = {headers:{'x-marketing-tab':'12345678-1234-1234-1234-123456789012'}};
  const auth = accountAuth({store,passwords});
  const login = (service,id) => service.login(req,{username:id,password:passwords[id]});
  await assert.rejects(login(auth,'reva'),/STUDIO_REVA_PASSWORD kosong/);
  const first = await login(auth,'vanza');
  const vanzaReq = {headers:{...req.headers,cookie:first.cookie.split(';')[0]}};
  passwords.reva = 'short';
  await assert.rejects(login(auth,'reva'),/STUDIO_REVA_PASSWORD harus berisi 16–512/);
  assert.equal((await auth.profile(vanzaReq)).id,'vanza');
  passwords.reva = randomBytes(16).toString('hex');
  const second = await login(auth,'reva');
  assert.equal(second.profile.id,'reva');
  assert.equal((await auth.profile(vanzaReq)).id,'vanza');
  const rotated = accountAuth({store,passwords,accountRevision:'2'});
  assert.equal(await rotated.profile(vanzaReq),null);
  await Promise.all([login(rotated,'reva'),login(rotated,'vanza')]);
  assert.equal(await rotated.profile(vanzaReq),null);
  assert.deepEqual(Object.keys(state.accounts).sort(),['reva','vanza']);
});

test('CAPTCHA rejects incorrect and replayed answers',async()=>{
  const {issueCaptcha,checkCaptcha}=await import('../captcha.mjs');
  const {createHash}=await import('node:crypto');
  const db={},store={change:f=>f(db)};
  const {id,image}=await issueCaptcha(store);assert.match(image,/^data:image\/png;base64,/);
  db.captchas[id].digest=createHash('sha256').update(id+'23456').digest('hex');
  await checkCaptcha(store,{challenge:id,captcha:'23456'});
  await assert.rejects(checkCaptcha(store,{challenge:id,captcha:'23456'}),{status:400});
  const fresh=await issueCaptcha(store);await assert.rejects(checkCaptcha(store,{challenge:fresh.id,captcha:'x'}),{status:400});
});

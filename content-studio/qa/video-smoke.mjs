import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {sqliteStore} from '../sqlite-store.mjs';
import {localVideo} from '../local-video.mjs';
import {production} from '../video-production.mjs';
const dir=await mkdtemp(join(tmpdir(),'marketingku-qa-')),out=join(dir,'hasil');
await mkdir(out,{mode:0o700});
function fixture(name,video,audio){
  const args=['-hide_banner','-loglevel','error','-f','lavfi','-i',video];
  if(audio)args.push('-f','lavfi','-i',audio,'-shortest','-c:a','aac');
  execFileSync('ffmpeg',[...args,'-c:v','libx264','-threads','2','-crf','32',join(dir,name+'.mp4')],{timeout:60000});
}
fixture('source','testsrc2=s=240x320:r=25:d=16','sine=f=440:d=16');
fixture('bars','smptebars=s=320x240:r=25:d=17','sine=f=600:d=17');
fixture('ref','testsrc2=s=160x160:r=25:d=3');
let db=sqliteStore(dir),media=await localVideo(dir,db);
const call=(who,input)=>production({input,store:db,profile:()=>({id:who,name:who==='reva'?'Reva':'Vanza',role:who==='reva'?'digital-marketing':'head',canEdit:true}),req:{headers:{}},localMedia:media});
const {id}=await call('reva',{action:'create',title:'Uji studio · perbandingan dua sumber',brief:'Uji teknis dengan video sintetis dan audio nada.',ratio:'1:1',duration:15,resolution:720});
const op=(action,fields={},who='reva')=>call(who,{project:id,action,...fields});
const upload=async(name,type)=>op('ingest',{type,name,data:(await readFile(join(dir,name+'.mp4'))).toString('base64'),rights:true});
await upload('source','source');await upload('ref','reference');
let job=await op('queue');assert.equal((await op('queue')).id,job.id);
await op('cancel',{job:job.id});assert.equal(await media.runOne(),false);
await op('queue');db.close();db=sqliteStore(dir);media=await localVideo(dir,db);
const results=[];
for(let i=1;i<=2;i++){
  if(i===2){await upload('bars','source');await op('queue',{subtitle:'Uji perbandingan footage'});}
  const before=Date.now();await media.runOne();
  const p=db.get().videoProjects.find(p=>p.id===id),v=p.versions.at(-1);
  assert.equal(p.job.state,'done',p.job.error);assert.equal(p.versions.length,i);
  const stem=out+'/versi-'+i;
  await writeFile(stem+'.mp4',await media.read(v.id));
  await writeFile(stem+'.json',JSON.stringify({edl:v.edl,qc:v.qc,sha256:v.sha256,parent:v.parent,elapsedMs:Date.now()-before},null,2));
  results.push(v);
  if(i===1)await op('revision',{version:v.id,note:'Bandingkan dengan pola warna dari footage kedua.'},'vanza');
}
assert.notEqual(results[0].sha256,results[1].sha256);assert.notDeepEqual(results[0].edl,results[1].edl);
const fields={version:results[1].id,caption:'Uji internal',destination:'Akun simulasi',checked:true,schedule:new Date(Date.now()+86400000).toISOString()};
await assert.rejects(op('approve',fields),{status:403});
await assert.rejects(op('approve',{...fields,version:results[0].id},'vanza'),{status:409});
await op('approve',fields,'vanza');await op('simulate',fields,'vanza');

const project=db.get().videoProjects.find(p=>p.id===id);
assert.equal(project.approval.version,results[1].id);
assert.equal(project.lastSimulation.mode,'dry-run');assert.equal(project.publication,undefined);
db.close();console.log('PASS. MP4 dan bukti QC ada di '+out);

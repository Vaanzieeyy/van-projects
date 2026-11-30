import test from 'node:test';
import assert from 'node:assert/strict';
import { clientAddress, logEvent, recentEvents } from '../audit.mjs';
import { profiles, applyChange, workspaceState } from '../state.mjs';
import { randomUUID } from 'node:crypto';

test('IP berasal dari koneksi tepercaya dan riwayat dibatasi tanpa bocor melalui state',()=>{
  const req={headers:{'x-forwarded-for':'192.0.2.12','x-vercel-forwarded-for':'203.0.113.12'},socket:{remoteAddress:'::ffff:127.0.0.1'}};
  assert.equal(clientAddress(req,false),'127.0.0.1');
  assert.equal(clientAddress(req,true),'203.0.113.12');
  assert.equal(clientAddress({headers:{'x-vercel-forwarded-for':'invalid'}},true),null);
  const db={content:[],tasks:[],research:[],marketing:[]},now=Date.now();
  logEvent(db,profiles.reva,req,'Akses ruang kerja',{},now);
  logEvent(db,profiles.reva,req,'Akses ruang kerja',{},now+6000);
  assert.equal(db.activity.length,1);
  for(let i=0;i<510;i++)logEvent(db,profiles.reva,req,'Ubah',{},now+i);
  assert.equal(recentEvents(db,now+1000).length,500);
  assert.equal(recentEvents(db,now+31*86400000).length,0);
  assert.equal(workspaceState(db,profiles.reva,false).activity,undefined);
});

test('Vanza dapat mengedit pekerjaan tim tanpa mengambil alih PIC',()=>{
  const db={content:[],tasks:[],research:[],marketing:[]};
  const edit=(profile,path,method,payload)=>applyChange(db,path,method,payload,randomUUID,profile);
  const it=edit(profiles.reva,'/api/content','POST',{title:'Brief',date:'2027-01-05'});
  const path='/api/content/'+it.id;
  edit(profiles.vanza,path,'PUT',{title:'Brief revisi',date:it.date});
  assert.equal(it.owner,'Reva');
  edit(profiles.vanza,path,'PUT',{...it,owner:'Vanza'});
  assert.equal(workspaceState(db,profiles.reva,false).content.length,0);
  assert.equal(workspaceState(db,profiles.vanza,false).content.length,1);
  assert.throws(()=>edit(profiles.reva,path,'DELETE'),{status:403});
  const task=edit(profiles.vanza,'/api/tasks','POST',{title:'Rekam video',due:it.date,contentId:it.id});
  const tp='/api/tasks/'+task.id;
  edit(profiles.vanza,tp,'PUT',{...task,status:'Selesai',result:'Diperiksa'});
  assert.equal(task.completedBy,'Vanza');
  assert.throws(()=>edit(profiles.reva,tp,'DELETE'),{status:403});
  edit(profiles.vanza,tp,'DELETE');
  assert.equal(db.tasks.length,0);
});
test('Reva cannot create or reassign tasks through the task API',()=>{
 const db={tasks:[],marketing:[],content:[]};
 const payload={title:'Brief video',due:'2026-12-04',owner:'Reva'};
 assert.throws(()=>applyChange(db,'/api/tasks','POST',payload,()=> 'task',profiles.reva),{status:403});
 applyChange(db,'/api/tasks','POST',payload,()=> 'task',profiles.vanza);
 assert.throws(()=>applyChange(db,'/api/tasks/task','PUT',{status:'Dikerjakan',owner:'Vanza'},()=>'',profiles.reva),{status:403});
 assert.equal(db.tasks[0].owner,'Reva');
});

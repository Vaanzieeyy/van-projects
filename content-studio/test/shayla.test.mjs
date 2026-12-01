import test from 'node:test';
import assert from 'node:assert/strict';
import {answerShayla} from '../shayla.mjs';
const work={tasks:[{title:'Rekam demo',due:'2026-12-01',owner:'Reva',status:'Terbuka'}],content:[]};
const ask=content=>({messages:[{role:'user',content}]});
test('Shayla reads the scoped schedule locally and limits the model payload to chat',async()=>{
  assert.match((await answerShayla(ask('Tugas aktif'),work,{env:{}})).text,/Rekam demo/);
  assert.equal((await answerShayla(ask('Apa kabar?'),work,{env:{}})).source,'Bantuan lokal');
  const env={SHAYLA_BASE_URL:'https://gateway.example/v1',SHAYLA_API_KEY:'demo'};
  const response=await answerShayla(ask('Apa kabar?'),work,{env,request:async(url,opts)=>{
    assert.equal(url,'https://gateway.example/v1/chat/completions');
    assert.ok(!opts.body.includes('Rekam demo'));return Response.json({choices:[{message:{content:'Halo!'}}]});
  }});
  assert.equal(response.text,'Halo!');
  await assert.rejects(answerShayla({messages:[{role:'system',content:'x'}]},work),{status:400});
});
test('OpenAI uses the server key and a bounded calculation tool',async()=>{
  const calls=[];
  const request=async(url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/chat/completions');
    assert.equal(options.headers.Authorization,'Bearer test-key');
    const body=JSON.parse(options.body);calls.push(body);
    const message=calls.length===1?{tool_calls:[{id:'call1',type:'function',function:{name:'hitung_iklan',arguments:'{"spend":100,"revenue":300,"orders":2}'}}]}:{content:'ROAS 3×.'};
    return Response.json({choices:[{message}]});
  };
  const result=await answerShayla(ask('Evaluasi angka iklan saya'),work,{env:{OPENAI_API_KEY:'test-key'},request});
  assert.equal(result.source,'OpenAI');
  assert.equal(calls.length,2);
  assert.deepEqual(JSON.parse(calls[1].messages.at(-1).content),{roas:3,costPerOrder:50});
  assert.ok(!JSON.stringify(calls).includes('Rekam demo'));
});
import {executeTask} from '../shayla-tasks.mjs';
import {profiles} from '../state.mjs';
import {randomUUID} from 'node:crypto';
test('chat task actions use the active role, store once and audit the result',async()=>{
  const db={tasks:[],content:[],marketing:[]},req={headers:{}},id=randomUUID();
  const args={title:'Brief Nova',due:'2026-12-01',instructions:'Pilih tiga angle'};
  const run=()=>answerShayla(ask('Tugaskan brief Nova ke Reva untuk besok'),{...db,profile:profiles.vanza},{
    env:{OPENAI_API_KEY:'test'},act:(op,data)=>executeTask(db,profiles.vanza,req,id,op,data),
    request:async()=>Response.json({choices:[{message:{tool_calls:[{id:'tool1',function:{name:'berikan_tugas',arguments:JSON.stringify(args)}}]}}]})
  });
  const first=await run();
  assert.equal((await run()).taskId,first.taskId);
  assert.equal(db.tasks.length,1);assert.equal(db.activity.length,1);
  assert.throws(()=>executeTask(db,profiles.reva,req,randomUUID(),'berikan_tugas',args),{status:403});
  const status={title:args.title,status:'Selesai'};
  assert.throws(()=>executeTask(db,profiles.reva,req,randomUUID(),'ubah_status_tugas',status),{status:400});
  executeTask(db,profiles.reva,req,randomUUID(),'ubah_status_tugas',{...status,result:'Brief sudah ditinjau.'});
  assert.equal(db.tasks[0].completedBy,'Reva');assert.equal(db.activity.length,2);
});
import {archiveMessage} from '../chat-archive.mjs';
import {workspaceState} from '../state.mjs';
test('archive is private per account, bounded and retries do not duplicate messages',()=>{
 const db={tasks:[],content:[]};
 archiveMessage(db,'reva','r','Pesan Reva');
 for(let n=0;n<=200;n++)archiveMessage(db,'vanza',String(n),'Pesan '+n);
 archiveMessage(db,'vanza','200','Pesan 200');
 assert.equal(db.chatArchives.vanza.length,200);
 assert.equal(db.chatArchives.vanza[0].id,'200');
 assert.deepEqual(db.chatArchives.reva.map(r=>r.content),['Pesan Reva']);
 assert.equal(workspaceState(db,profiles.vanza,false).chatArchives,undefined);
});
test('tries Sol first and uses fallback only for an unavailable default model',async()=>{
  const models=[];
  const request=async(url,opts)=>{
    models.push(JSON.parse(opts.body).model);
    return models.length===1?Response.json({error:{code:'model_not_found'}},{status:404}):Response.json({choices:[{message:{content:'Berikut brief.'}}]});
  };
  const result=await answerShayla(ask('Susun brief untuk peluncuran.'),work,{env:{OPENAI_API_KEY:'test'},request});
  assert.deepEqual(models,['gpt-6.2-sol','gpt-4o-mini']);assert.equal(result.model,models[1]);
});
import {performanceReport} from '../shayla-performance.mjs';
test('performance compares publication cohorts, matched spend and missing order data',()=>{
  const row=(title,date,metrics)=>({title,date,metrics,channel:'TikTok',status:'Tayang'});
  const rows=[row('A','2026-12-01',{orders:4,spend:100,revenue:300}),row('B','2026-11-30',{revenue:10000}),row('C','2026-11-24',{orders:2})];
  const report=performanceReport(rows,{days:7},new Date('2026-11-30T17:15:00Z'));
  assert.match(report,/100%/);assert.match(report,/3×/);assert.match(report,/1\/2 konten/);assert.match(report,/A \(TikTok\)/);
  assert.match(performanceReport(rows,{days:7,channel:'Instagram'},new Date('2026-12-02')),/Belum ada konten/);
});
test('explicit web mode sends only the question and returns provider citations',async()=>{
  const payload={web:true,messages:[{role:'assistant',content:'internal previous message'},{role:'user',content:'Cari tren perjalanan'}]};
  const reply=await answerShayla(payload,work,{env:{OPENAI_API_KEY:'test'},request:async(url,opts)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body=JSON.parse(opts.body);assert.equal(body.input,'Cari tren perjalanan');assert.equal(body.tools[0].type,'web_search');
    assert.ok(!opts.body.includes('internal previous'));
    return Response.json({output:[{type:'message',content:[{type:'output_text',text:'Temuan',annotations:[{type:'url_citation',title:'Laporan',url:'https://example.org/report'}]}]}]});
  }});
  assert.equal(reply.links[0].title,'Laporan');assert.equal(reply.source,'Web');
});

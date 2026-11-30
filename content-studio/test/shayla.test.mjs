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

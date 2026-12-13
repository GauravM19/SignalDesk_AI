import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(script, limit = '1000') {
  const child=fork('-e',[`(async()=>{try{${script};process.send({ok:true});}catch(error){process.send({ok:false,error:error.message});}})();`],{
    cwd:new URL('.',import.meta.url),execArgv:['--import','tsx'],
    env:{...process.env,NODE_ENV:'test',AI_PROVIDER:'openai',OPENAI_API_KEY:'fake-test-key',
      AI_REQUESTS_PER_MINUTE:limit,AI_MAX_CONCURRENT:'2',ALLOWED_ORIGINS:'http://localhost:3000'},
    stdio:['ignore','inherit','inherit','ipc']
  });
  const exited=once(child,'exit');
  try {const [result]=await once(child,'message',{signal:AbortSignal.timeout(15000)});assert.equal(result.ok,true,result.error);}
  finally {if(child.exitCode===null)child.kill();await exited;}
}

test('AI POSTs reject missing/non-JSON media types before model work, including case/trailing-slash routes',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let calls=0;
    ChatOpenAI.prototype.invoke=async()=>{calls++;return {content:'Answer'};};
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      for(const path of ['/ai/chat','/AI/CHAT/','/ai/summarise'])for(const type of [undefined,'text/plain','application/x-www-form-urlencoded','application/ld+json']){
        const response=await fetch(base+path,{method:'POST',headers:type?{'content-type':type}:{},body:'private-context'});
        assert.equal(response.status,415);assert.deepEqual(await response.json(),{error:'Use Content-Type: application/json.',code:'UNSUPPORTED_MEDIA_TYPE'});
      }
      assert.equal(calls,0);
      const accepted=await fetch(base+'/ai/chat',{method:'POST',headers:{'content-type':'application/json; charset=utf-8'},
        body:JSON.stringify({question:'What is the policy?',context:'Sample policy'})});
      assert.equal(accepted.status,200);assert.equal(calls,1);
      assert.equal((await fetch(base+'/ai/missing',{method:'POST',headers:{'content-type':'text/plain'},body:'text'})).status,404);
      assert.equal((await fetch(base+'/ai/chat')).status,405);
    } finally {server.close();}
  `);
});

test('strict AI schemas reject unexpected fields and wrong envelopes without echoing private values or keys',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let calls=0;
    ChatOpenAI.prototype.invoke=async()=>{calls++;throw new Error('Must not invoke');};
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      for(const [path,payload] of [
        ['/ai/chat',{question:'What is the policy?',context:'Sample policy',privateSecretField:'private-secret-value'}],
        ['/ai/summarise',{title:'Sample',privateSecretField:'private-secret-value'}],
        ['/ai/chat',[]],['/ai/chat',null],['/ai/chat','private-secret-value'],['/ai/chat',42]
      ]){
        const response=await fetch(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
        assert.equal(response.status,400);const body=JSON.stringify(await response.json());
        assert.ok(!body.includes('private-secret-value'));assert.ok(!body.includes('privateSecretField'));
      }
      assert.equal(calls,0);
    } finally {server.close();}
  `);
});

test('AI success, validation, origin and provider failures all use no-store without ETag/framework headers',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let failure;
    ChatOpenAI.prototype.invoke=async()=>{if(failure)throw failure;return {content:'Answer'};};
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    const verify=async(path,options,status)=>{
      const response=await fetch(base+path,options);assert.equal(response.status,status);
      assert.equal(response.headers.get('cache-control'),'no-store');assert.equal(response.headers.get('x-content-type-options'),'nosniff');
      assert.equal(response.headers.get('etag'),null);assert.equal(response.headers.get('x-powered-by'),null);await response.text();
    };
    const valid={method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'What is the policy?',context:'Sample policy'})};
    try {
      await verify('/health',{},200);await verify('/missing',{},404);await verify('/ai/chat',{},405);
      await verify('/ai/chat',{method:'POST',body:'text'},415);
      await verify('/ai/chat',{...valid,body:'{'},400);await verify('/ai/chat',valid,200);
      await verify('/ai/chat',{...valid,headers:{...valid.headers,origin:'https://untrusted.invalid'}},403);
      failure=new Error('Private provider detail');await verify('/ai/chat',valid,502);
      failure=Object.assign(new Error('Private quota detail'),{status:429});await verify('/ai/chat',valid,503);
    } finally {server.close();}
  `);
});

test('unsupported payloads still count toward the existing request rate limit',async()=>{
  await isolated(`
    const assert=require('node:assert/strict');const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    try {
      const post=()=>fetch(base+'/ai/chat',{method:'POST',body:'text'});
      assert.equal((await post()).status,415);assert.equal((await post()).status,415);
      const limited=await post();assert.equal(limited.status,429);assert.equal((await limited.json()).code,'AI_RATE_LIMITED');
      assert.equal(limited.headers.get('cache-control'),'no-store');assert.equal((await fetch(base+'/health')).status,200);
    } finally {server.close();}
  `,'2');
});

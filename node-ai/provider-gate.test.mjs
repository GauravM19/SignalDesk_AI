import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(script) {
  const child=fork('-e',[`(async()=>{try{${script};process.send({ok:true});}catch(error){process.send({ok:false,error:error.message});}})();`],{
    cwd:new URL('.',import.meta.url),execArgv:['--import','tsx'],
    env:{...process.env,NODE_ENV:'test',AI_PROVIDER:'openai',OPENAI_API_KEY:'fake-key',
      AI_MAX_CONCURRENT:'1',AI_REQUESTS_PER_MINUTE:'1000',ALLOWED_ORIGINS:'http://localhost:3000'},
    stdio:['ignore','inherit','inherit','ipc']
  });
  const exited=once(child,'exit');
  try {const [result]=await once(child,'message',{signal:AbortSignal.timeout(15000)});assert.equal(result.ok,true,result.error);}
  finally {if(child.exitCode===null)child.kill();await exited;}
}

test('provider gate validates bounds and releases each slot at most once',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{createProviderGate,readAiConcurrency}=require('./src/provider-gate.ts');
    assert.equal(readAiConcurrency({}),2);assert.equal(readAiConcurrency({AI_MAX_CONCURRENT:'10'}),10);
    for(const value of ['','0','11','-1','1.5','2x',' 2','02'])assert.throws(()=>readAiConcurrency({AI_MAX_CONCURRENT:value}));
    for(const value of [0,11,1.5,NaN])assert.throws(()=>createProviderGate(value));
    const gate=createProviderGate(2),first=gate.tryAcquire(),second=gate.tryAcquire();
    assert.equal(typeof first,'function');assert.equal(typeof second,'function');assert.equal(gate.tryAcquire(),undefined);
    first();first();const third=gate.tryAcquire();assert.equal(typeof third,'function');assert.equal(gate.tryAcquire(),undefined);
    second();third();assert.equal(typeof gate.tryAcquire(),'function');assert.equal(typeof gate.tryAcquire(),'function');
    assert.equal(gate.tryAcquire(),undefined);
  `);
});

test('busy provider calls fail fast while health, validation and evidence abstention remain usable',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let pending=[],notify;
    let started=new Promise(resolve=>notify=resolve);
    ChatOpenAI.prototype.invoke=()=>new Promise((resolve,reject)=>{pending.push({resolve,reject});notify();});
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port;
    const ask=(payload={question:'What is the policy?',context:'Sample policy'})=>fetch(base+'/ai/chat',{
      method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
    try {
      const first=ask();await started;
      const busy=await ask();assert.equal(busy.status,503);assert.equal(busy.headers.get('retry-after'),'3');
      assert.equal((await busy.json()).code,'AI_BUSY');assert.equal(pending.length,1);
      assert.equal((await fetch(base+'/health')).status,200);
      assert.equal((await ask({question:'x'})).status,400);
      assert.equal((await ask({question:'What is the policy?'}).then(r=>r.json())).status,'insufficient_evidence');
      assert.equal((await fetch(base+'/ai/summarise',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Sample title'})})).status,200);
      pending[0].resolve({content:'Answer'});assert.equal((await first).status,200);
      started=new Promise(resolve=>notify=resolve);const failing=ask();await started;pending[1].reject(new Error('private secret'));
      assert.equal((await failing).status,502);
      started=new Promise(resolve=>notify=resolve);const recovered=ask();await started;pending[2].resolve({content:'Recovered'});
      assert.equal((await recovered).status,200);assert.equal(pending.length,3);
    } finally {pending.forEach(p=>p.resolve({content:'Cleanup'}));server.close();}
  `);
});

test('browser disconnect does not free a slot while its provider call remains active',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let finish,notify;
    const started=new Promise(resolve=>notify=resolve);
    ChatOpenAI.prototype.invoke=()=>new Promise(resolve=>{finish=resolve;notify();});
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');await require('node:events').once(server,'listening');
    const base='http://127.0.0.1:'+server.address().port,controller=new AbortController();
    const options={method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'What is the policy?',context:'Sample policy'})};
    try {
      const disconnected=fetch(base+'/ai/chat',{...options,signal:controller.signal}).catch(error=>error);
      await started;controller.abort();assert.ok(await disconnected instanceof Error);
      const busy=await fetch(base+'/ai/chat',options);assert.equal(busy.status,503);assert.equal((await busy.json()).code,'AI_BUSY');
      finish({content:'Completed upstream'});await new Promise(resolve=>setImmediate(resolve));
      assert.equal((await fetch(base+'/health')).status,200);
    } finally {finish?.({content:'Cleanup'});server.close();}
  `);
});

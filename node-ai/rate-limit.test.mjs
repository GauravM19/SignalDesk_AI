import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(script) {
  const child=fork('-e',[script],{cwd:new URL('.',import.meta.url),execArgv:['--import','tsx'],
    env:{...process.env,NODE_ENV:'test',AI_PROVIDER:'openai',OPENAI_API_KEY:'fake-test-key',OPENAI_MODEL:'gpt-4o-mini',ALLOWED_ORIGINS:'http://localhost:3000',AI_REQUESTS_PER_MINUTE:'2'},
    stdio:['ignore','inherit','inherit','ipc']});
  const exited=once(child,'exit');
  try {const [result]=await once(child,'message',{signal:AbortSignal.timeout(15000)});assert.equal(result.ok,true,result.error);}
  finally {if(child.exitCode===null)child.kill();await exited;}
}

test('AI request limit configuration is bounded and never accepts zero or non-integers',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{readAiRequestLimit}=require('./src/rate-limit.ts');
    try {
      assert.equal(readAiRequestLimit({}),30); assert.equal(readAiRequestLimit({AI_REQUESTS_PER_MINUTE:'1000'}),1000);
      for(const value of ['','0','-1','1.5','abc','1001'])assert.throws(()=>readAiRequestLimit({AI_REQUESTS_PER_MINUTE:value}),/between 1 and 1000/);
      process.send({ok:true});
    }catch(e){process.send({ok:false,error:e.message});}
  `);
});

test('AI requests are throttled before provider invocation while health and preflight stay available',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');let calls=0;
    ChatOpenAI.prototype.invoke=async()=>{calls++;return {content:'Mock answer'};};
    const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const base='http://127.0.0.1:'+server.address().port;
        const ask=()=>fetch(base+'/ai/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'What changed?',context:'Sample evidence'})});
        for(let i=0;i<2;i++){const r=await ask();assert.equal(r.status,200);assert.ok(r.headers.has('ratelimit'));}
        const denied=await ask();assert.equal(denied.status,429);assert.ok(Number(denied.headers.get('retry-after'))>0);
        assert.deepEqual(await denied.json(),{error:'Too many AI requests. Please wait and try again.',code:'AI_RATE_LIMITED'});
        assert.equal(calls,2);
        const summary=await fetch(base+'/ai/summarise',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Demo'})});
        assert.equal(summary.status,429);
        assert.equal((await fetch(base+'/health')).status,200);
        assert.equal((await fetch(base+'/ai/chat',{method:'OPTIONS',headers:{origin:'http://localhost:3000','access-control-request-method':'POST'}})).status,204);
        assert.equal(app.get('trust proxy'),false);
        process.send({ok:true});
      }catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `);
});

test('rate-limit keys can reset without changing routes or provider state',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'),express=require('express'),{createAiLimiter}=require('./src/rate-limit.ts');
    const limiter=createAiLimiter(1),app=express();app.use(limiter);app.post('/ai',(_req,res)=>res.json({ok:true}));
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const url='http://127.0.0.1:'+server.address().port+'/ai';
        assert.equal((await fetch(url,{method:'POST'})).status,200);
        assert.equal((await fetch(url,{method:'POST'})).status,429);
        await limiter.resetKey('127.0.0.1');
        assert.equal((await fetch(url,{method:'POST'})).status,200);
        process.send({ok:true});
      }catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `);
});

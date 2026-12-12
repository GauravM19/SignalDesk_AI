import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(script, provider = 'gemini') {
  const child = fork('-e', [`(async()=>{try{${script};process.send({ok:true});}catch(error){process.send({ok:false,error:error.message});}})();`], {
    cwd: new URL('.', import.meta.url), execArgv: ['--import', 'tsx'],
    env: { ...process.env, NODE_ENV: 'test', AI_PROVIDER: provider, GEMINI_API_KEY: 'fake-secret',
      GEMINI_MODEL: 'test-model', OPENAI_API_KEY: 'fake-secret', AI_REQUESTS_PER_MINUTE: '1000', ALLOWED_ORIGINS: 'http://localhost:3000' },
    stdio: ['ignore', 'inherit', 'inherit', 'ipc']
  });
  const exited = once(child, 'exit');
  try {
    const [result] = await once(child, 'message', { signal: AbortSignal.timeout(15000) });
    assert.equal(result.ok, true, result.error);
  } finally {
    if (child.exitCode === null) child.kill();
    await exited;
  }
}

test('provider failure mapping uses controlled categories, never upstream messages or malformed status fields', async () => {
  await isolated(`
    const assert=require('node:assert/strict');
    const {publicProviderFailure,ProviderFailure}=require('./src/provider-error.ts');
    for(const [error,status,code] of [
      [{status:401},502,'AI_PROVIDER_ACCESS_DENIED'],[{status:403},502,'AI_PROVIDER_ACCESS_DENIED'],
      [{status:400},502,'AI_PROVIDER_REQUEST_REJECTED'],[{status:404},502,'AI_PROVIDER_REQUEST_REJECTED'],
      [{status:422},502,'AI_PROVIDER_REQUEST_REJECTED'],[{status:429},503,'AI_PROVIDER_QUOTA_EXHAUSTED'],
      [{status:408},504,'AI_PROVIDER_TIMEOUT'],[{status:504},504,'AI_PROVIDER_TIMEOUT'],
      [{name:'APIConnectionTimeoutError'},504,'AI_PROVIDER_TIMEOUT'],
      [{name:'TimeoutError'},504,'AI_PROVIDER_TIMEOUT'],[{name:'AbortError'},504,'AI_PROVIDER_TIMEOUT'],
      [new ProviderFailure('output','fake-secret confidential-context'),502,'AI_PROVIDER_OUTPUT_UNUSABLE'],
      [{status:500},502,'AI_PROVIDER_UNAVAILABLE'],[{status:'429'},502,'AI_PROVIDER_UNAVAILABLE'],
      [{status:NaN},502,'AI_PROVIDER_UNAVAILABLE'],[null,502,'AI_PROVIDER_UNAVAILABLE'],
      [new Error('fake-secret confidential-context'),502,'AI_PROVIDER_UNAVAILABLE']
    ]){
      if(error)error.message='fake-secret confidential-context';
      const failure=publicProviderFailure(error);
      assert.equal(failure.status,status);assert.equal(failure.body.code,code);
      assert.ok(!JSON.stringify(failure).includes('fake-secret'));
      assert.ok(!JSON.stringify(failure).includes('confidential-context'));
    }
  `);
});

test('Gemini HTTP failures expose actionable codes without provider bodies or context', async () => {
  await isolated(`
    const assert=require('node:assert/strict'),localFetch=globalThis.fetch;let status=400,calls=0;
    globalThis.fetch=async(url,options)=>{
      if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
      calls++;
      return Response.json({error:{message:'fake-secret confidential-context'}},{status});
    };
    const {app}=require('./src/server.ts');const server=app.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    try {
      for(const [upstream,http,code] of [[400,502,'AI_PROVIDER_REQUEST_REJECTED'],[401,502,'AI_PROVIDER_ACCESS_DENIED'],
        [403,502,'AI_PROVIDER_ACCESS_DENIED'],[404,502,'AI_PROVIDER_REQUEST_REJECTED'],
        [429,503,'AI_PROVIDER_QUOTA_EXHAUSTED'],[504,504,'AI_PROVIDER_TIMEOUT'],[500,502,'AI_PROVIDER_UNAVAILABLE']]){
        status=upstream;
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
          method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'What is the policy?',context:'Sample policy'})});
        assert.equal(response.status,http);const body=await response.json();assert.equal(body.code,code);
        assert.ok(!JSON.stringify(body).includes('fake-secret'));assert.ok(!JSON.stringify(body).includes('confidential-context'));
        assert.equal(body.answer,undefined);
      }
      assert.equal(calls,7);
    } finally {server.close();}
  `);
});

test('OpenAI errors share safe HTTP guidance without inspecting SDK exception messages', async () => {
  await isolated(`
    const assert=require('node:assert/strict'),{ChatOpenAI}=require('@langchain/openai');
    let failure={status:429};
    ChatOpenAI.prototype.invoke=async()=>{throw Object.assign(new Error('fake-secret confidential-context'),failure);};
    const {app}=require('./src/server.ts');const server=app.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    try {
      for(const [metadata,status,code] of [[{status:429},503,'AI_PROVIDER_QUOTA_EXHAUSTED'],
        [{name:'APIConnectionTimeoutError'},504,'AI_PROVIDER_TIMEOUT'],[{},502,'AI_PROVIDER_UNAVAILABLE']]){
        failure=metadata;
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
          method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({question:'What is the policy?',context:'Sample policy'})});
        assert.equal(response.status,status);const body=await response.json();assert.equal(body.code,code);
        assert.ok(!JSON.stringify(body).includes('fake-secret'));assert.ok(!JSON.stringify(body).includes('confidential-context'));
      }
    } finally {server.close();}
  `, 'openai');
});

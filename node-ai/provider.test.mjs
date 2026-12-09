import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

// Child isolation preserves TypeScript loading and prevents mock/env cross-talk.
async function isolated(script, env = {}) {
  const child = fork('-e', [script], {
    cwd: new URL('.', import.meta.url), execArgv: ['--import', 'tsx'],
    env: { ...process.env, NODE_ENV: 'test', AI_PROVIDER: '', OPENAI_API_KEY: '', OPENAI_MODEL: '', GEMINI_API_KEY: '', GEMINI_MODEL: '', ...env },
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

test('provider selection preserves legacy OpenAI and defaults to non-billable demo', async () => {
  await isolated(`
    const assert=require('node:assert/strict');
    const {readProviderConfig}=require('./src/provider.ts');
    try {
      assert.deepEqual(readProviderConfig({}),{provider:'demo'});
      assert.deepEqual(readProviderConfig({GEMINI_API_KEY:'unused'}),{provider:'demo'});
      const openai=readProviderConfig({OPENAI_API_KEY:'test-openai'});
      assert.equal(openai.provider,'openai'); assert.equal(openai.model,'gpt-4o-mini');
      assert.equal(openai.baseURL,'https://api.openai.com/v1');
      assert.deepEqual(readProviderConfig({AI_PROVIDER:'demo',OPENAI_API_KEY:'unused'}),{provider:'demo'});
      process.send({ok:true});
    } catch(e) {process.send({ok:false,error:e.message});}
  `);
});

test('explicit Gemini uses only Gemini credentials and an allowlisted endpoint', async () => {
  await isolated(`
    const assert=require('node:assert/strict');
    const {readProviderConfig,createResearchModel}=require('./src/provider.ts');
    try {
      const config=readProviderConfig({AI_PROVIDER:' GEMINI ',GEMINI_API_KEY:' test-gemini ',GEMINI_MODEL:'test-model',OPENAI_API_KEY:'never-use',OPENAI_BASE_URL:'https://untrusted.invalid'});
      assert.equal(config.apiKey,'test-gemini');
      assert.equal(config.baseURL,'https://generativelanguage.googleapis.com/v1beta/openai/');
      const model=createResearchModel(config);
      assert.equal(model.apiKey,'test-gemini');
      assert.equal(model.model,'test-model'); assert.equal(model.maxTokens,1024);
      assert.equal(model.clientConfig.baseURL,config.baseURL);
      process.send({ok:true});
    } catch(e) {process.send({ok:false,error:e.message});}
  `);
});

test('bad explicit provider configuration fails closed without revealing credentials', async () => {
  await isolated(`
    const assert=require('node:assert/strict'); const {readProviderConfig}=require('./src/provider.ts');
    try {
      for(const env of [
        {AI_PROVIDER:'other',OPENAI_API_KEY:'secret-value'},
        {AI_PROVIDER:'openai'},
        {AI_PROVIDER:'gemini',OPENAI_API_KEY:'wrong-provider-key',GEMINI_MODEL:'test'},
        {AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-value'},
        {AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-value',GEMINI_MODEL:'bad model'}
      ]) {
        assert.throws(()=>readProviderConfig(env),e=>!e.message.includes('secret-value')&&!e.message.includes('wrong-provider-key'));
      }
      process.send({ok:true});
    } catch(e) {process.send({ok:false,error:e.message});}
  `);
});

test('Gemini HTTP flow labels answers truthfully and never calls a model without context', async () => {
  await isolated(`
    const assert=require('node:assert/strict'); const {ChatOpenAI}=require('@langchain/openai');
    let calls=0;
    ChatOpenAI.prototype.invoke=async function(messages){
      calls++; assert.equal(this.apiKey,'fake-gemini-key');
      assert.equal(this.clientConfig.baseURL,'https://generativelanguage.googleapis.com/v1beta/openai/');
      assert.ok(messages[1].content.includes('Supplied passage'));
      return {content:'Answer from a mocked model.'};
    };
    const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const base='http://127.0.0.1:'+server.address().port;
        const health=await fetch(base+'/health').then(r=>r.json()); assert.equal(health.mode,'gemini');
        const ask=payload=>fetch(base+'/ai/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
        const absent=await ask({question:'What changed?'}).then(r=>r.json());
        assert.equal(absent.status,'insufficient_evidence'); assert.equal(absent.mode,'gemini'); assert.equal(calls,0);
        const response=await ask({question:'What changed?',context:'Supplied passage'});
        assert.equal(response.status,200); const data=await response.json();
        assert.equal(data.mode,'gemini'); assert.equal(data.answer,'Answer from a mocked model.');
        assert.equal(data.grounded,false); assert.equal(data.groundingStatus,'unverified');
        assert.deepEqual(data.citations,[]); assert.equal(calls,1);
        process.send({ok:true});
      } catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `, { AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-gemini-key',GEMINI_MODEL:'test-model',OPENAI_API_KEY:'must-not-use' });
});

test('Gemini provider errors keep upstream secrets out of HTTP responses', async () => {
  await isolated(`
    const assert=require('node:assert/strict'); const {ChatOpenAI}=require('@langchain/openai');
    ChatOpenAI.prototype.invoke=async()=>{throw new Error('private-gemini-key and confidential-context');};
    const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
          method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({question:'What changed?',context:'Sample evidence'})
        });
        assert.equal(response.status,502);
        assert.deepEqual(await response.json(),{error:'AI provider unavailable',code:'AI_PROVIDER_UNAVAILABLE'});
        process.send({ok:true});
      } catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `, {AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-gemini-key',GEMINI_MODEL:'test-model'});
});

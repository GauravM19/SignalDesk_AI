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

test('Gemini HTTP answers expose only complete provider counts without inventing missing usage',async()=>{
  await isolated(`
    (async()=>{try {
    const assert=require('node:assert/strict'),localFetch=globalThis.fetch;let usage,calls=0;
    globalThis.fetch=async(url,options)=>{
      if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
      assert.equal(String(url),'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent');
      calls++;return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Sample answer.'}]}}],usageMetadata:usage});
    };
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    try {
      const ask=body=>fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      for(const [metadata,expected] of [
        [{promptTokenCount:20,candidatesTokenCount:5,totalTokenCount:30,thoughtsTokenCount:5,privateValue:'fake-secret'},
          {source:'provider',inputTokens:20,outputTokens:5,totalTokens:30}],
        [{promptTokenCount:0,candidatesTokenCount:0,totalTokenCount:0},
          {source:'provider',inputTokens:0,outputTokens:0,totalTokens:0}],
        [undefined,undefined],[{},undefined],[{promptTokenCount:20,candidatesTokenCount:5},undefined],
        [{promptTokenCount:20,candidatesTokenCount:5,totalTokenCount:'30'},undefined],
        [{promptTokenCount:20,candidatesTokenCount:5,totalTokenCount:24},undefined]
      ]){
        usage=metadata;
        const response=await ask({question:'What is the policy?',context:'Sample context'});
        assert.equal(response.status,200);const body=await response.json();
        assert.deepEqual(body.tokenUsage,expected);assert.equal(body.answer,'Sample answer.');
        assert.equal(body.grounded,false);assert.deepEqual(body.citations,[]);
        assert.ok(!JSON.stringify(body).includes('fake-secret'));
      }
      const before=calls;const absent=await ask({question:'What is the policy?'}).then(r=>r.json());
      assert.equal(absent.tokenUsage,undefined);assert.equal(calls,before);
    } finally {server.close();}
    process.send({ok:true});
    } catch(error) {process.send({ok:false,error:error.message});}})();
  `,{AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-key',GEMINI_MODEL:'test-model'});
});

test('OpenAI SDK HTTP flow preserves actual usage and omits incomplete or absent counts',async()=>{
  await isolated(`
    (async()=>{try {
    const assert=require('node:assert/strict'),localFetch=globalThis.fetch;let usage,calls=0;
    globalThis.fetch=async(url,options)=>{
      if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
      assert.equal(String(url),'https://api.openai.com/v1/chat/completions');calls++;
      return Response.json({id:'fake-completion',object:'chat.completion',created:0,model:'fake-model',
        choices:[{index:0,finish_reason:'stop',message:{role:'assistant',content:'Mock SDK answer.'}}],usage});
    };
    // Select the SDK's supported fetch shim before importing LangChain. Without
    // this, its Node shim uses node-fetch rather than our mocked global transport.
    require('openai/shims/web');
    const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    try {
      for(const [metadata,expected] of [
        [{prompt_tokens:20,completion_tokens:5,total_tokens:25,privateValue:'fake-secret'},
          {source:'provider',inputTokens:20,outputTokens:5,totalTokens:25}],
        [undefined,undefined],[{prompt_tokens:20,completion_tokens:5},undefined]
      ]){
        usage=metadata;
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
          method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:'What is the policy?',context:'Sample context'})});
        assert.equal(response.status,200);const body=await response.json();
        assert.deepEqual(body.tokenUsage,expected);assert.equal(body.answer,'Mock SDK answer.');
        assert.equal(body.grounded,false);assert.ok(!JSON.stringify(body).includes('fake-secret'));
      }
      assert.equal(calls,3);
    } finally {server.close();}
    process.send({ok:true});
    } catch(error) {process.send({ok:false,error:error.message});}})();
  `,{AI_PROVIDER:'openai',OPENAI_API_KEY:'fake-key'});
});

test('explicit Gemini uses native transport while OpenAI keeps its own SDK and credentials', async () => {
  await isolated(`
    const assert=require('node:assert/strict');
    const {readProviderConfig,createResearchModel}=require('./src/provider.ts');
    try {
      const config=readProviderConfig({AI_PROVIDER:' GEMINI ',GEMINI_API_KEY:' test-gemini ',GEMINI_MODEL:'test-model',OPENAI_API_KEY:'never-use',OPENAI_BASE_URL:'https://untrusted.invalid'});
      assert.equal(config.apiKey,'test-gemini');
      assert.equal(config.baseURL,'https://generativelanguage.googleapis.com/v1beta');
      const model=createResearchModel(config);
      assert.equal(typeof model.invoke,'function');
      const openai=createResearchModel(readProviderConfig({AI_PROVIDER:'openai',OPENAI_API_KEY:'test-openai'}));
      assert.equal(openai.apiKey,'test-openai'); assert.equal(openai.model,'gpt-4o-mini');
      assert.equal(openai.maxTokens,1024); assert.equal(openai.clientConfig.baseURL,'https://api.openai.com/v1');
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
        {AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-value',GEMINI_MODEL:'bad model'},
        {AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-value',GEMINI_MODEL:'models/test'},
        {AI_PROVIDER:'gemini',GEMINI_API_KEY:'secret-value',GEMINI_MODEL:'https://untrusted.invalid'}
      ]) {
        assert.throws(()=>readProviderConfig(env),e=>!e.message.includes('secret-value')&&!e.message.includes('wrong-provider-key'));
      }
      process.send({ok:true});
    } catch(e) {process.send({ok:false,error:e.message});}
  `);
});

test('Gemini HTTP flow labels answers truthfully and never calls a model without context', async () => {
  await isolated(`
    const assert=require('node:assert/strict'); const localFetch=globalThis.fetch;
    let calls=0;
    globalThis.fetch=async (url,options)=>{
      if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
      calls++; assert.equal(String(url),'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent');
      assert.equal(options.headers['x-goog-api-key'],'fake-gemini-key');
      assert.ok(JSON.parse(options.body).contents[0].parts[0].text.includes('Supplied passage'));
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'Answer from a mocked model.'}]}}]});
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
    const assert=require('node:assert/strict'); const localFetch=globalThis.fetch;
    globalThis.fetch=async(url,options)=>{
      if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
      return Response.json({error:{message:'private-gemini-key and confidential-context'}},{status:400});
    };
    const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const response=await fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
          method:'POST',headers:{'content-type':'application/json'},
          body:JSON.stringify({question:'What changed?',context:'Sample evidence'})
        });
        assert.equal(response.status,502);
        const failure=await response.json(); assert.equal(failure.code,'AI_PROVIDER_REQUEST_REJECTED');
        assert.ok(!JSON.stringify(failure).includes('private-gemini-key'));
        assert.ok(!JSON.stringify(failure).includes('confidential-context'));
        process.send({ok:true});
      } catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `, {AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-gemini-key',GEMINI_MODEL:'test-model'});
});




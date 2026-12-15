import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

// Isolated processes keep mocked transports and credentials out of other suites.
async function isolated(script) {
  const child = fork('-e', [`(async()=>{try {
    const assert=require('node:assert/strict');
    const {SystemMessage,HumanMessage,AIMessage,ToolMessage}=require('@langchain/core/messages');
    const {createResearchModel,readProviderConfig}=require('./src/provider.ts');
    const config=readProviderConfig({AI_PROVIDER:'gemini',GEMINI_API_KEY:'fake-secret',GEMINI_MODEL:'test-model'});
    const model=createResearchModel(config);
    ${script}
    process.send({ok:true});
  }catch(error){process.send({ok:false,error:error.message});}})();`], {
    cwd: new URL('.', import.meta.url), execArgv: ['--import', 'tsx'],
    env: { ...process.env, NODE_ENV: 'test' }, stdio: ['ignore', 'inherit', 'inherit', 'ipc']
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

test('native Gemini wire format separates system/context, uses header authentication and bounds generation', async () => {
  await isolated(`
    let calls=0;
    globalThis.fetch=async(url,options)=>{
      calls++;
      assert.equal(url,'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent');
      assert.equal(options.method,'POST'); assert.equal(options.redirect,'error');
      assert.equal(options.headers['x-goog-api-key'],'fake-secret');
      assert.equal(options.headers.Authorization,undefined); assert.ok(!url.includes('fake-secret'));
      assert.ok(options.signal instanceof AbortSignal); assert.equal(options.signal.aborted,false);
      assert.deepEqual(JSON.parse(options.body),{
        systemInstruction:{parts:[{text:'Use supplied evidence only.'}]},
        contents:[{role:'user',parts:[{text:'Question with supplied context'}]},
          {role:'model',parts:[{text:'Earlier answer'}]},{role:'user',parts:[{text:'Follow up'}]}],
        generationConfig:{temperature:0.1,maxOutputTokens:1024,candidateCount:1}
      });
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[
        {text:'private thought',thought:true},{text:' Two '},{text:'working days. '}
      ]}}]});
    };
    const result=await model.invoke([new SystemMessage('Use supplied evidence only.'),
      new HumanMessage('Question with supplied context'),new AIMessage('Earlier answer'),new HumanMessage('Follow up')]);
    assert.ok(result instanceof AIMessage); assert.equal(result.content,'Two working days.');assert.equal(calls,1);
  `);
});

test('native Gemini accepts a text question without system instructions', async () => {
  await isolated(`
    globalThis.fetch=async(url,options)=>{
      assert.equal(JSON.parse(options.body).systemInstruction,undefined);
      return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'OK'}]}}]});
    };
    assert.equal((await model.invoke([new HumanMessage('Say OK')])).content,'OK');
  `);
});

test('native Gemini rejects oversized and broken response streams without disclosing their content',async()=>{
  await isolated(`
    for(const response of [new Response('fake-secret confidential-context'+'x'.repeat(65536)),
      new Response(new ReadableStream({start(controller){controller.error(new Error('fake-secret confidential-context'));}}))]) {
      globalThis.fetch=async()=>response;
      await assert.rejects(model.invoke([new HumanMessage('Say OK')]),error=>
        error.kind==='output' && error.message==='Gemini returned an invalid response.');
    }
  `);
});

test('native Gemini applies its deadline while reading a stalled successful response body',async()=>{
  await isolated(`
    const nativeTimeout=AbortSignal.timeout;let cancelled=false;
    AbortSignal.timeout=ms=>{assert.equal(ms,15000);return nativeTimeout(5);};
    globalThis.fetch=async()=>new Response(new ReadableStream({pull(){},cancel(){cancelled=true;}}));
    const keepAlive=setInterval(()=>{},1000);
    try {
      await assert.rejects(model.invoke([new HumanMessage('Say OK')]),error=>
        error.kind==='timeout' && error.message==='Gemini returned an invalid response.');
      assert.equal(cancelled,true);
    } finally {clearInterval(keepAlive);AbortSignal.timeout=nativeTimeout;}
  `);
});

test('native Gemini rejects blocked, truncated, empty and malformed responses rather than displaying partial text', async () => {
  await isolated(`
    const candidate=(finishReason,parts)=>({candidates:[{finishReason,content:{parts}}]});
    const invalid=[{},null,{candidates:[]},candidate('MAX_TOKENS',[{text:'Partial answer'}]),
      candidate('SAFETY',[{text:'Hidden answer'}]),candidate('STOP',[]),candidate('STOP',[{text:'   '}]),
      candidate('STOP',[{text:'Thinking only',thought:true}]),candidate('STOP',[{text:123}]),
      {...candidate('STOP',[{text:'Not usable'}]),promptFeedback:{blockReason:'SAFETY'}}];
    for(const payload of invalid){
      globalThis.fetch=async()=>Response.json(payload);
      await assert.rejects(model.invoke([new HumanMessage('Say OK')]),/no complete usable answer/);
    }
    globalThis.fetch=async()=>new Response('not JSON');
    await assert.rejects(model.invoke([new HumanMessage('Say OK')]),/invalid response/);
  `);
});

test('native Gemini never retries upstream rejection or exposes provider response bodies', async () => {
  await isolated(`
    for(const status of [400,401,403,404,429,500,503]){
      let calls=0;
      globalThis.fetch=async()=>{calls++;return new Response('fake-secret confidential-context',{status});};
      await assert.rejects(model.invoke([new HumanMessage('Say OK')]),error=>
        error.message==='Gemini request failed (HTTP '+status+').');
      assert.equal(calls,1);
    }
  `);
});

test('native Gemini sanitises network/timeout failures and honours caller cancellation before fetch', async () => {
  await isolated(`
    let calls=0;
    globalThis.fetch=async()=>{calls++;throw new Error('fake-secret confidential-context');};
    await assert.rejects(model.invoke([new HumanMessage('Say OK')]),error=>error.message==='Gemini request failed or timed out.');
    assert.equal(calls,1);
    const controller=new AbortController(); controller.abort(); calls=0;
    await assert.rejects(model.invoke([new HumanMessage('Say OK')],{signal:controller.signal}));
    assert.equal(calls,0);
  `);
});

test('unsupported multimodal/tool and system-only requests fail before any network call', async () => {
  await isolated(`
    let calls=0;globalThis.fetch=async()=>{calls++;throw new Error('Unexpected network call');};
    await assert.rejects(model.invoke([new HumanMessage({content:[{type:'text',text:'Hello'}]})]),/text messages only/);
    await assert.rejects(model.invoke([new ToolMessage({content:'Tool result',tool_call_id:'test'})]),/Unsupported Gemini message/);
    await assert.rejects(model.invoke([new SystemMessage('System only')]),/conversation message/);
    assert.equal(calls,0);
  `);
});

test('native Gemini passes its 15-second deadline through to the fetch transport', async () => {
  await isolated(`
    const nativeTimeout=AbortSignal.timeout;
    AbortSignal.timeout=milliseconds=>{
      assert.equal(milliseconds,15000);
      return nativeTimeout(5);
    };
    globalThis.fetch=async(url,options)=>new Promise((resolve,reject)=>{
      if(options.signal.aborted)return reject(options.signal.reason);
      options.signal.addEventListener('abort',()=>reject(options.signal.reason),{once:true});
    });
    // Keep this isolated process alive while its fake network awaits the deadline.
    const keepAlive=setInterval(()=>{},1000);
    try {
      await assert.rejects(model.invoke([new HumanMessage('Say OK')]),error=>error.message==='Gemini request failed or timed out.');
    } finally {clearInterval(keepAlive);AbortSignal.timeout=nativeTimeout;}
  `);
});


import test from 'node:test';
import assert from 'node:assert/strict';
import { requestResearch } from '../app/lib/research-request.mjs';

test('Gemini responses retain the unverified-evidence label instead of demo or grounded claims', async () => {
  const result = await requestResearch('What is the policy?', 'http://ai', async () => Response.json({
    answer: 'Two working days.', mode: 'gemini', contextProvided: true,
    grounded: false, groundingStatus: 'unverified', citations: []
  }), 'Sample policy');
  assert.equal(result.answer, 'Two working days.');
  assert.equal(result.label, 'AI response — evidence has not been verified');
});

test('research sends bounded caller-supplied context without claiming retrieval', async () => {
  const result = await requestResearch('What is the policy?', 'http://ai', async (_url, options) => {
    assert.deepEqual(JSON.parse(options.body), { question: 'What is the policy?', context: 'Response target: two days.' });
    return Response.json({ answer: 'Two days', mode: 'openai', contextProvided: true });
  }, '  Response target: two days.  ');
  assert.match(result.label, /not been verified/);
});

test('research rejects oversized or non-text context before making a request', async () => {
  for (const context of ['x'.repeat(12001), 5, null]) {
    await assert.rejects(requestResearch('Question', 'http://ai', () => assert.fail('Must not fetch'), context), /12,000/);
  }
});

test('research accepts the context boundary and omits whitespace-only context', async () => {
  for (const context of ['x'.repeat(12000), '   ']) {
    await requestResearch('Question', 'http://ai', async (_url, options) => {
      const body = JSON.parse(options.body);
      assert.equal(body.context, context.trim() || undefined);
      return Response.json({ answer: 'Example', mode: 'demo' });
    }, context);
  }
});

test('research validates trimmed question bounds before making a request', async () => {
  for (const question of ['', '  ab  ', 'x'.repeat(501)]) {
    await assert.rejects(requestResearch(question, 'http://ai', () => assert.fail('Must not fetch')), /3 and 500/);
  }
});

test('research sends trimmed JSON with a deadline and identifies demo output', async () => {
  const result = await requestResearch('  Explain SQL  ', 'http://ai/', async (url, options) => {
    assert.equal(url, 'http://ai/ai/chat');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['content-type'], 'application/json');
    assert.deepEqual(JSON.parse(options.body), { question: 'Explain SQL' });
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json({ answer: '  Example only  ', mode: 'demo' });
  });
  assert.deepEqual(result, { answer: 'Example only', label: 'Demo response — not evidence-backed' });
});

test('research does not claim missing or unverified evidence is grounded', async () => {
  for (const [data, expected] of [
    [{ answer: 'Need context', status: 'insufficient_evidence', mode: 'openai' }, /Insufficient evidence/],
    [{ answer: 'A model answer', grounded: true, mode: 'openai' }, /not been verified/]
  ]) {
    const result = await requestResearch('Question', 'http://ai', async () => Response.json(data));
    assert.match(result.label, expected);
  }
});

test('research rejects HTTP errors without exposing upstream messages as answers', async () => {
  for (const status of [400, 429, 500, 502]) {
    await assert.rejects(requestResearch('Question', 'http://ai', async () => Response.json({ answer: 'secret upstream detail' }, { status })), error => {
      assert.doesNotMatch(error.message, /secret/);
      assert.match(error.message, status === 429 ? /Too many requests/ : /could not complete/);
      return true;
    });
  }
});

test('research rejects malformed JSON and missing or blank answers', async () => {
  await assert.rejects(requestResearch('Question', 'http://ai', async () => new Response('<html>error</html>')), /unreadable/);
  for (const data of [null, {}, { answer: ' ' }, { answer: 42 }]) {
    await assert.rejects(requestResearch('Question', 'http://ai', async () => Response.json(data)), /no answer/);
  }
});

test('research distinguishes timeouts from network failures using safe messages', async () => {
  for (const name of ['TimeoutError', 'AbortError', 'TypeError']) {
    await assert.rejects(requestResearch('Question', 'http://ai', async () => {
      throw Object.assign(new Error('sensitive network detail'), { name });
    }), name === 'TypeError' ? /Cannot reach/ : /timed out/);
  }
});

test('research maps recognised provider failure codes to local actionable guidance', async () => {
  for(const [code,status,expected] of [
    ['AI_BUSY',503,/handling other requests/],
    ['AI_PROVIDER_ACCESS_DENIED',502,/credentials and permissions/],
    ['AI_PROVIDER_REQUEST_REJECTED',502,/model settings/],
    ['AI_PROVIDER_QUOTA_EXHAUSTED',503,/Wait for quota to reset/],
    ['AI_PROVIDER_TIMEOUT',504,/provider timed out/],
    ['AI_PROVIDER_OUTPUT_UNUSABLE',502,/shorter question/]
  ]){
    await assert.rejects(requestResearch('Question','http://ai',async()=>Response.json({code,error:'private upstream secret'},{status})),error=>{
      assert.match(error.message,expected);assert.doesNotMatch(error.message,/private upstream secret/);return true;
    });
  }
});

test('research keeps unknown, inherited, mismatched and unreadable error codes generic', async () => {
  for(const [code,status] of [['unknown',502],['__proto__',502],['constructor',502],['AI_PROVIDER_ACCESS_DENIED',500]]){
    await assert.rejects(requestResearch('Question','http://ai',async()=>Response.json({code,error:'private upstream secret'},{status})),/could not complete/);
  }
  await assert.rejects(requestResearch('Question','http://ai',async()=>new Response('private upstream secret',{status:502})),/could not complete/);
});

test('research rejects a pre-cancelled signal without making a request', async () => {
  const controller=new AbortController();controller.abort();
  await assert.rejects(requestResearch('Question','http://ai',()=>assert.fail('Must not fetch'),'Context',controller.signal),/Research cancelled/);
});

test('research forwards cancellation and distinguishes it from a provider deadline', async () => {
  const controller=new AbortController();
  await assert.rejects(requestResearch('Question','http://ai',async(url,options)=>{
    controller.abort();assert.equal(options.signal.aborted,true);
    throw new DOMException('Private transport detail','AbortError');
  },'Context',controller.signal),/Research cancelled/);
});

test('cancellation during response-body parsing never returns an answer', async () => {
  const controller=new AbortController();
  await assert.rejects(requestResearch('Question','http://ai',async()=>({status:200,headers:new Headers(),body:{getReader:()=>({read:async()=>{controller.abort();return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}}),'Context',controller.signal),/Research cancelled/);
});

test('response-body timeout errors remain timeouts for both success and failure statuses', async () => {
  for(const ok of [true,false]){
    await assert.rejects(requestResearch('Question','http://ai',async()=>({status:ok?200:502,headers:new Headers(),body:{getReader:()=>({read:async()=>{throw new DOMException('Private body detail','TimeoutError');},cancel:async()=>{},releaseLock:()=>{}})}})),/Research timed out/);
  }
});

test('research rejects non-text inputs, oversized whitespace and nonboolean citation options before fetch',async()=>{
 for(const question of [null,undefined,42,{},' '.repeat(501)])await assert.rejects(requestResearch(question,'',()=>assert.fail('must not fetch')),/3 and 500/);
 await assert.rejects(requestResearch('Question','',()=>assert.fail('must not fetch'),' '.repeat(12001)),/12,000/);
 for(const mode of ['quotes',1,null,{}])await assert.rejects(requestResearch('Question','',()=>assert.fail('must not fetch'),'',undefined,mode),/quoted-excerpt option/);
});

test('research refuses unsupported response modes, status contracts and oversized answer text',async()=>{
 for(const extra of [{mode:'unknown'},{mode:null},{status:'verified'},{status:null},{contextProvided:'true'},{answer:'x'.repeat(16001)}]){
  await assert.rejects(requestResearch('Question','',async()=>Response.json({answer:'Example',mode:'demo',...extra})),/invalid response/);
 }
 const exact=await requestResearch('Question','',async()=>Response.json({answer:'x'.repeat(16000),mode:'demo'}));assert.equal(exact.answer.length,16000);
 await assert.rejects(requestResearch('Question','',async()=>Response.json({answer:'Example',mode:'demo'},{status:201})),/could not complete/);
});

test('research rejects excessive success bodies and safely ignores excessive provider-error bodies',async()=>{
 for(const [status,size,expected] of [[200,65537,/unreadable/],[503,4097,/could not complete/]]){
  let cancelled=false,calls=0;const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(size));},cancel(){cancelled=true;}});
  await assert.rejects(requestResearch('Question','',async()=>{calls++;return new Response(stream,{status});}),expected);
  assert.equal(cancelled,true);assert.equal(calls,1);
 }
});





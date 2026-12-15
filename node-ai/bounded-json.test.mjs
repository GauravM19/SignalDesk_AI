import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('tsx/cjs');
const { readBoundedJson, MAX_PROVIDER_RESPONSE_BYTES: limit } = require('./src/bounded-json.ts');

const signal = () => new AbortController().signal;
const bytes = text => new TextEncoder().encode(text);

test('bounded JSON accepts the exact byte boundary, not just a character count', async () => {
  const value='x'.repeat(limit-2);
  assert.equal(await readBoundedJson(new Response(JSON.stringify(value)),signal()),value);
  await assert.rejects(readBoundedJson(new Response(JSON.stringify('é'.repeat(limit/2))),signal()),/byte limit/);
});

test('bounded JSON handles UTF-8 split across streamed chunks and does not depend on Content-Length',async()=>{
  const payload=bytes(JSON.stringify({answer:'Café £'})); let index=0;
  const stream=new ReadableStream({pull(controller){
    if(index===payload.length)controller.close();
    else { controller.enqueue(payload.slice(index,index+1)); index++; }
  }});
  assert.deepEqual(await readBoundedJson(new Response(stream),signal()),{answer:'Café £'});
});

test('declared oversized responses are cancelled before reading their content',async()=>{
  let cancelled=false,pulls=0;
  const stream=new ReadableStream({pull(){pulls++;},cancel(){cancelled=true;}},{highWaterMark:0});
  await assert.rejects(readBoundedJson(new Response(stream,{headers:{'Content-Length':String(limit+1)}}),signal()),/byte limit/);
  assert.equal(pulls,0);assert.equal(cancelled,true);
});

test('absent and dishonest Content-Length cannot bypass the streamed byte limit',async()=>{
  for(const headers of [{},{'Content-Length':'1'}]) {
    let cancelled=false,pulls=0;
    const stream=new ReadableStream({pull(controller){pulls++;controller.enqueue(new Uint8Array(8192));},cancel(){cancelled=true;}},{highWaterMark:0});
    await assert.rejects(readBoundedJson(new Response(stream,{headers}),signal()),/byte limit/);
    assert.equal(cancelled,true);assert.equal(pulls,9);
  }
});

test('abort cancels a stalled response body and rejects rather than accepting partial JSON',async()=>{
  const controller=new AbortController();let cancelled=false,started;
  const ready=new Promise(resolve=>{started=resolve;});
  const stream=new ReadableStream({pull(){started();},cancel(){cancelled=true;}},{highWaterMark:0});
  const run=readBoundedJson(new Response(stream),controller.signal);
  await ready;controller.abort();
  await assert.rejects(run,{name:'AbortError'});assert.equal(cancelled,true);
});

test('invalid UTF-8, malformed JSON and body errors are rejected',async()=>{
  for(const body of [new Uint8Array([34,255,34]),'{invalid']) {
    await assert.rejects(readBoundedJson(new Response(body),signal()));
  }
  const stream=new ReadableStream({start(controller){controller.error(new Error('private provider text'));}});
  await assert.rejects(readBoundedJson(new Response(stream),signal()));
  await assert.rejects(readBoundedJson(new Response(null),signal()),/no body/);
});

test('pre-aborted reads never pull the response stream',async()=>{
  let pulls=0;const controller=new AbortController();controller.abort();
  const stream=new ReadableStream({pull(){pulls++;}},{highWaterMark:0});
  await assert.rejects(readBoundedJson(new Response(stream),controller.signal),{name:'AbortError'});
  assert.equal(pulls,0);
});

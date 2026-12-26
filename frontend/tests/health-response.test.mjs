import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_HEALTH_RESPONSE_BYTES as MAX,readHealthJson} from '../app/lib/health-response.mjs';
import {readAPIStatus} from '../app/lib/api-status.mjs';
import {readAIStatus} from '../app/lib/ai-status.mjs';
const signal=()=>new AbortController().signal;
const encoder=new TextEncoder();

test('health JSON accepts exactly 8 KiB and counts UTF-8 bytes rather than characters',async()=>{
 assert.equal(MAX,8192);
 const text='"'+'€'.repeat(2730)+'"';assert.equal(encoder.encode(text).length,MAX);
 assert.equal(await readHealthJson(new Response(text),signal()),'€'.repeat(2730));
 await assert.rejects(readHealthJson(new Response('"'+'€'.repeat(2731)+'"'),signal()),/byte limit/);
});
test('health reader handles multi-byte characters split across chunks without corrupting them',async()=>{
 const chunks=[new Uint8Array([34,226]),new Uint8Array([130]),new Uint8Array([172,34])];
 const stream=new ReadableStream({pull(controller){if(chunks.length)controller.enqueue(chunks.shift());else controller.close();}});
 assert.equal(await readHealthJson(new Response(stream),signal()),'€');
});
test('declared oversized health bodies are cancelled before pulling content',async()=>{
 let pulls=0,cancelled=false;
 const stream=new ReadableStream({pull(){pulls++;},cancel(){cancelled=true;}},{highWaterMark:0});
 await assert.rejects(readHealthJson(new Response(stream,{headers:{'content-length':String(MAX+1)}}),signal()),/byte limit/);
 assert.equal(pulls,0);assert.equal(cancelled,true);assert.equal(stream.locked,false);
});
test('missing and dishonest content-length cannot bypass the streamed health limit',async()=>{
 for(const declared of [undefined,'1','invalid']){
  let cancelled=false;const stream=new ReadableStream({start(controller){controller.enqueue(new Uint8Array(MAX+1));},cancel(){cancelled=true;}});
  await assert.rejects(readHealthJson(new Response(stream,{headers:declared?{'content-length':declared}:{}}),signal()),/byte limit/);
  assert.equal(cancelled,true);assert.equal(stream.locked,false);
 }
});
test('abort cancels a stalled body read and releases its reader without returning partial JSON',async()=>{
 const controller=new AbortController();let cancelled=false;
 const stream=new ReadableStream({start(c){c.enqueue(encoder.encode('{"partial":'));},cancel(){cancelled=true;}});
 const pending=readHealthJson(new Response(stream),controller.signal);setTimeout(()=>controller.abort(),5);
 await assert.rejects(pending,{name:'AbortError'});assert.equal(cancelled,true);assert.equal(stream.locked,false);
});
test('invalid UTF-8, invalid JSON, empty bodies and stream errors cannot leak raw content',async()=>{
 for(const response of [new Response(new Uint8Array([34,195,40,34])),new Response('private-invalid-json'),new Response(null),
  new Response(new ReadableStream({start(c){c.error(Error('private-stream-error'));}}))]){
  await assert.rejects(readHealthJson(response,signal()),e=>{assert.doesNotMatch(e.message,/private-invalid-json|private-stream-error/);return true;});
 }
});
test('pre-aborted reads never acquire a response reader',async()=>{
 const controller=new AbortController();controller.abort();
 await assert.rejects(readHealthJson({get body(){assert.fail('must not read response');}},controller.signal),{name:'AbortError'});
});
test('both diagnostic adapters reject oversized bodies with fixed safe messages and no retries',async()=>{
 for(const [read,body] of [[readAPIStatus,{status:'ok',service:'signaldesk-api'}],[readAIStatus,{status:'ok',service:'signaldesk-node-ai',mode:'demo'}]]){
  let calls=0;await assert.rejects(read('',async()=>{calls++;return Response.json({...body,privateValue:'private-fixture-'+ 'x'.repeat(MAX)});}),error=>{
   assert.match(error.message,/unavailable/);assert.doesNotMatch(error.message,/private-fixture/);return true;
  });assert.equal(calls,1);
 }
});
test('non-200 diagnostic response bodies are cancelled rather than parsed or retained',async()=>{
 for(const read of [readAPIStatus,readAIStatus]){
  let cancelled=false;const stream=new ReadableStream({cancel(){cancelled=true;}},{highWaterMark:0});
  await assert.rejects(read('',async()=>new Response(stream,{status:503})),/unavailable/);assert.equal(cancelled,true);
 }
});

test('both diagnostic deadlines remain active while a successful response body is stalled',async t=>{
 let deadline,calls=0;
 t.mock.method(AbortSignal,'timeout',milliseconds=>{assert.equal(milliseconds,5000);calls++;return deadline.signal;});
 for(const read of [readAPIStatus,readAIStatus]){
  deadline=new AbortController();let cancelled=false;
  const stream=new ReadableStream({cancel(){cancelled=true;}},{highWaterMark:0});
  const pending=read('',async()=>new Response(stream));setTimeout(()=>deadline.abort(),5);
  await assert.rejects(pending,/timed out/);assert.equal(cancelled,true);assert.equal(stream.locked,false);
 }
 assert.equal(calls,2);
});

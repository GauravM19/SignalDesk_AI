import test from 'node:test';
import assert from 'node:assert/strict';
import {readJsonWithin} from '../app/lib/bounded-json-response.mjs';
const signal=()=>new AbortController().signal;
test('bounded JSON validates its explicit byte limit before acquiring a reader',async()=>{
 for(const limit of [undefined,NaN,Infinity,0,-1,1.5,'10'])await assert.rejects(readJsonWithin({get body(){assert.fail('must not acquire reader');}},signal(),limit),/Invalid JSON response limit/);
});
test('bounded JSON uses the caller limit rather than a health-specific constant',async()=>{
 assert.equal(await readJsonWithin(new Response('"123456"'),signal(),8),'123456');
 await assert.rejects(readJsonWithin(new Response('"1234567"'),signal(),8),/byte limit/);
 assert.equal((await readJsonWithin(new Response(JSON.stringify('x'.repeat(20000))),signal(),65536)).length,20000);
});

test('bounded JSON preserves interruption categories but not private stream exception messages',async()=>{
 for(const name of ['AbortError','TimeoutError']){
  const response=new Response(new ReadableStream({start(c){c.error(new DOMException('private stream detail',name));}}));
  await assert.rejects(readJsonWithin(response,signal(),100),e=>{assert.equal(e.name,name);assert.doesNotMatch(e.message,/private stream detail/);return true;});
 }
});

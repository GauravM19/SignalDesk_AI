import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readAPIStatus} from '../app/lib/api-status.mjs';
const valid={status:'ok',service:'signaldesk-api'};

test('API diagnostic uses one no-store health GET and projects only verified availability',async()=>{
 let calls=0;
 const result=await readAPIStatus('http://api/',async(url,options)=>{
  calls++;assert.equal(url,'http://api/api/health');assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.body,undefined);assert.equal(options.headers,undefined);
  return Response.json({...valid,privateValue:'must-not-forward',database:'unverified'});
 });assert.equal(calls,1);assert.deepEqual(result,{available:true});
});
test('API check rejects wrong service identities, non-200 responses and broken JSON without leaking input',async()=>{
 for(const value of [null,{}, {...valid,status:'UP'}, {...valid,service:'other-api'},['private-value']])
  await assert.rejects(readAPIStatus('',async()=>Response.json(value)),/connection is unavailable/);
 for(const status of [204,400,403,429,500]){
  let calls=0;await assert.rejects(readAPIStatus('',async()=>{calls++;return new Response(status===204?null:'private-value',{status});}),e=>{
   assert.doesNotMatch(e.message,/private-value/);assert.match(e.message,/connection is unavailable/);return true;
  });assert.equal(calls,1);
 }
 await assert.rejects(readAPIStatus('',async()=>new Response('{private-invalid-json')),/connection is unavailable/);
 await assert.rejects(readAPIStatus('',async()=>{throw Error('private-transport-value');}),e=>!e.message.includes('private-transport-value'));
});
test('API cancellation refuses pre-aborted calls and suppresses a late success body',async()=>{
 const before=new AbortController();before.abort();await assert.rejects(readAPIStatus('',()=>assert.fail('must not fetch'),before.signal),/cancelled/);
 const late=new AbortController();await assert.rejects(readAPIStatus('',async()=>({status:200,headers:new Headers(),body:{getReader:()=>({read:async()=>{late.abort();return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}}),late.signal),/cancelled/);
});
test('API health deadline is five seconds and yields safe timeout guidance',async t=>{
 const deadline=new AbortController();
 t.mock.method(AbortSignal,'timeout',milliseconds=>{assert.equal(milliseconds,5000);return deadline.signal;});
 await assert.rejects(readAPIStatus('',async(_url,options)=>{
  assert.equal(options.signal,deadline.signal);deadline.abort();throw Error('private-timeout-details');
 }),/check timed out/);
});
test('diagnostic UI requires explicit action, clears stale success and aborts obsolete reads',()=>{
 const ui=readFileSync(new URL('../app/components/APIStatusCheck.tsx',import.meta.url),'utf8');
 for(const token of ['onClick={check}','current.current===controller',"setMessage('')",'current.current?.abort()',
  'Database operations and authentication were not tested','onClick={cancel}'])assert.ok(ui.includes(token),token);
 assert.doesNotMatch(ui,/\/ai\/chat|localStorage|setInterval|research.run|API_KEY/);
 assert.doesNotMatch(ui.split('\n').find(line=>line.includes('useEffect(()=>')),/readAPIStatus|check\(/);
});

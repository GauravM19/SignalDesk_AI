import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readAIStatus} from '../app/lib/ai-status.mjs';
const body=mode=>({status:'ok',service:'signaldesk-node-ai',mode});
test('status uses one bounded no-store GET with no question, model request or credentials in the body',async()=>{
 let calls=0;
 const result=await readAIStatus('http://ai/',async(url,options)=>{
  calls++;assert.equal(url,'http://ai/health');assert.equal(options.method,'GET');assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);
  assert.equal(options.body,undefined);assert.equal(options.headers,undefined);
  return Response.json({...body('gemini'),privateKey:'never forwarded',quota:1234});
 });assert.equal(calls,1);assert.deepEqual(result,{mode:'gemini'});
 for(const mode of ['demo','openai'])assert.deepEqual(await readAIStatus('',async()=>Response.json(body(mode))),{mode});
});
test('wrong services, unknown modes and malformed success bodies never become a connection success',async()=>{
 for(const value of [null,{}, {...body('gemini'),service:'wrong'},body('future-provider'),{...body('demo'),status:'failed'}])
  await assert.rejects(readAIStatus('',async()=>Response.json(value)),/status is unavailable/);
 await assert.rejects(readAIStatus('',async()=>new Response('{bad')),/status is unavailable/);
});
test('transport and server failures stay local, do not echo private response data and never retry',async()=>{
 for(const status of [400,403,429,500]){
  let calls=0;await assert.rejects(readAIStatus('',async()=>{calls++;return new Response('private upstream detail',{status});}),error=>{
   assert.doesNotMatch(error.message,/private|upstream detail/);assert.match(error.message,/status is unavailable/);return true;
  });assert.equal(calls,1);
 }
 await assert.rejects(readAIStatus('',async()=>{throw Error('private transport');}),/status is unavailable/);
});
test('cancellation blocks both initial fetch and late body completion',async()=>{
 const first=new AbortController();first.abort();await assert.rejects(readAIStatus('',()=>assert.fail('must not fetch'),first.signal),/cancelled/);
 const late=new AbortController();await assert.rejects(readAIStatus('',async()=>({status:200,headers:new Headers(),body:{getReader:()=>({read:async()=>{late.abort();return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}}),late.signal),/cancelled/);
});
test('UI requires an explicit check, clears old mode, cancels obsolete work and disclaims quota verification',()=>{
 const ui=readFileSync(new URL('../app/components/AIStatusCheck.tsx',import.meta.url),'utf8');
 const dashboard=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(ui,/onClick=\{check\}/);assert.match(ui,/current.current===controller/);assert.match(ui,/setMode\(null\)/);
 assert.match(ui,/current.current\?\.abort\(\)/);assert.match(ui,/remaining allowance/);assert.match(ui,/Provider access and quota have not been tested/);
 assert.match(dashboard,/<AIStatusCheck base=\{AI\}/);assert.doesNotMatch(ui,/\/ai\/chat|localStorage|process.env|setInterval|research.run/);
 assert.doesNotMatch(ui.split('\n').find(line=>line.includes('useEffect(()=>')),/readAIStatus|check\(/);
});


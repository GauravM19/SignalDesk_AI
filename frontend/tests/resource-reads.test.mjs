import test from 'node:test';
import assert from 'node:assert/strict';
import {fetchSources,fetchBriefings,MAX_WORKSPACE_LIST_BYTES} from '../app/lib/workspace-request.mjs';
import {createReadSession} from '../app/lib/workspace-session.mjs';

test('dedicated resources fetch exactly one no-store list, never the unrelated failing endpoint',async()=>{
 for(const [read,path] of [[fetchSources,'/api/sources'],[fetchBriefings,'/api/briefings/today']]){
  const calls=[];const rows=await read('http://api/',async(url,options)=>{calls.push(url);assert.equal(url,'http://api'+path);assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);return Response.json([]);});
  assert.deepEqual(rows,[]);assert.deepEqual(calls,['http://api'+path]);
 }
});
test('independent reads retain record validation, byte bounds and cancellation',async()=>{
 for(const read of [fetchSources,fetchBriefings]){
  await assert.rejects(read('',async()=>Response.json([{id:'bad'}])),/invalid records/);
  const before=new AbortController();before.abort();await assert.rejects(read('',()=>assert.fail('must not fetch'),before.signal));
  let cancelled=false;
  await assert.rejects(read('',async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(MAX_WORKSPACE_LIST_BYTES+1));},cancel(){cancelled=true;}}))),/byte limit/);
  assert.equal(cancelled,true);
  const controller=new AbortController();cancelled=false;
  await assert.rejects(read('',async()=>new Response(new ReadableStream({start(){setImmediate(()=>controller.abort());},cancel(){cancelled=true;}})),controller.signal));assert.equal(cancelled,true);
 }
});
test('unexpected statuses cancel ignored bodies without reflecting upstream text',async()=>{
 for(const read of [fetchSources,fetchBriefings]){
  let cancelled=false;
  await assert.rejects(read('',async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}),{status:500})),/unavailable/);
  assert.equal(cancelled,true);
 }
});
test('independent page sessions coalesce, recover explicitly and suppress late results after disposal',async()=>{
 const states=[];let resolve,signal,calls=0;
 const session=createReadSession(s=>states.push(s),async(_base,s)=>{calls++;signal=s;return new Promise(r=>resolve=r);});
 const first=session.load('');await session.load('');assert.equal(calls,1);session.dispose();assert.equal(signal.aborted,true);resolve([]);await first;
 assert.deepEqual(states,[{loading:true,failed:false}]);
 const recovery=[];calls=0;const next=createReadSession(s=>recovery.push(s),async()=>{if(++calls===1)throw Error('private details');return [];});
 await next.load('');await next.load('');assert.equal(calls,2);assert.deepEqual(recovery.at(-1),{loading:false,failed:false,snapshot:[]});assert.doesNotMatch(JSON.stringify(recovery),/private details/);next.dispose();
});

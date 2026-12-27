import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWorkspace,MAX_WORKSPACE_LIST_BYTES } from '../app/lib/workspace-request.mjs';

test('workspace preserves empty lists as real zero counts, not demo fallbacks', async () => {
  const paths = [];
  const result = await fetchWorkspace('http://api/', async (url, options) => {
    paths.push(url);
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.cache, 'no-store');
    return Response.json([]);
  });
  assert.deepEqual(result, { sources: [], briefings: [] });
  assert.deepEqual(paths.sort(), ['http://api/api/briefings/today', 'http://api/api/sources']);
});

test('workspace accepts actual source and briefing records without inventing data', async () => {
  const sources = [{ id: '11111111-1111-4111-8111-111111111111', name: 'News', type: 'RSS', url: 'https://example.org', status: 'READY' }];
  const briefings = [{ id: '22222222-2222-4222-8222-222222222222', title: 'Demo', topic: 'AI', summary: 'Saved draft', deliveryTime: '08:00', status: 'DRAFT' }];
  const result = await fetchWorkspace('http://api', async url => Response.json(url.endsWith('/sources') ? sources : briefings));
  assert.deepEqual(result, { sources, briefings });
});

test('workspace rejects pre-aborted loads without fetching either list', async () => {
  const controller = new AbortController(); controller.abort(); let calls=0;
  await assert.rejects(fetchWorkspace('http://api',async()=>{calls++;return Response.json([]);},controller.signal));
  assert.equal(calls,0);
});

test('caller cancellation reaches both list requests and rejects late body parsing',async()=>{
  const controller=new AbortController(),signals=[];
  const run=fetchWorkspace('http://api',async(_url,options)=>{
    signals.push(options.signal);
    return {status:200,headers:new Headers(),body:{getReader:()=>({read:async()=>{controller.abort();return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}};
  },controller.signal);
  await assert.rejects(run);
  assert.equal(signals.length,2);assert.equal(signals[0],signals[1]);assert.equal(signals[0].aborted,true);
});

const sourceFixture=()=>({id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',name:'News',type:'RSS',url:'https://example.org/feed',status:'READY'});
const briefingFixture=()=>({id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',title:'Daily',topic:'AI',summary:'Saved draft',deliveryTime:'08:00',status:'DRAFT'});
const readRows=(sources,briefings=[])=>fetchWorkspace('http://api',async url=>Response.json(url.endsWith('/sources')?sources:briefings));

test('workspace refuses malformed IDs and duplicate identities, including case-only duplicates',async()=>{
 for(const id of ['', '1', ' ../settings ', 'javascript:private-value', sourceFixture().id+'\n', null, 123]){
  await assert.rejects(readRows([{...sourceFixture(),id}]),/invalid records/);
  await assert.rejects(readRows([],[{...briefingFixture(),id}]),/invalid records/);
 }
 for(const rows of [[sourceFixture(),sourceFixture()],[sourceFixture(),{...sourceFixture(),id:sourceFixture().id.toUpperCase()}]])
  await assert.rejects(readRows(rows),/invalid records/);
 await assert.rejects(readRows([],[briefingFixture(),{...briefingFixture(),id:briefingFixture().id.toUpperCase()}]),/invalid records/);
});

test('workspace projects known UI fields only and does not mutate caller-owned records',async()=>{
 const source={...sourceFixture(),unexpected:{privateValue:'must-not-forward'},createdAt:'2026-12-26T00:00:00Z'};
 const briefing={...briefingFixture(),unexpected:'must-not-forward',generatedAt:null};
 Object.freeze(source);Object.freeze(briefing);
 const result=await readRows([source],[briefing]);
 assert.deepEqual(result,{sources:[sourceFixture()],briefings:[briefingFixture()]});
 assert.doesNotMatch(JSON.stringify(result),/must-not-forward|unexpected|createdAt|generatedAt/);
});

test('workspace enforces bounded nonblank fields and valid requested times',async()=>{
 for(const [field,limit] of Object.entries({name:255,type:20,url:1000,status:20})){
  for(const value of [' ', 'x'.repeat(limit+1)])await assert.rejects(readRows([{...sourceFixture(),[field]:value}]),/invalid records/);
 }
 for(const [field,limit] of Object.entries({title:200,topic:200,summary:2000,status:20})){
  for(const value of ['', 'x'.repeat(limit+1)])await assert.rejects(readRows([],[{...briefingFixture(),[field]:value}]),/invalid records/);
 }
 for(const deliveryTime of ['8:00','24:00','12:60','12:00:00','00:00\n'])await assert.rejects(readRows([],[{...briefingFixture(),deliveryTime}]),/invalid records/);
 assert.deepEqual((await readRows([{...sourceFixture(),name:'x'.repeat(255)}],[{...briefingFixture(),title:'x'.repeat(200),deliveryTime:'23:59'}])).briefings[0].deliveryTime,'23:59');
});

test('workspace refuses unsafe URL forms without returning rejected URLs in errors',async()=>{
 for(const url of ['javascript:private-value','data:text/plain,private-value','https://user:private-value@example.org','https://example.org/#private-value','https:example.org','https://example.org:0','https://exa\nmple.org','https://example.org\\private-value']){
  await assert.rejects(readRows([{...sourceFixture(),url}]),error=>{assert.match(error.message,/invalid records/);assert.doesNotMatch(error.message,/private-value/);return true;});
 }
});

test('workspace refuses unexpected successful HTTP statuses instead of accepting the wrong contract',async()=>{
 await assert.rejects(fetchWorkspace('http://api',async()=>Response.json([],{status:201})),/unavailable/);
});

test('workspace list reads reject excessive declared or streamed bytes without returning a partial snapshot',async()=>{
 assert.equal(MAX_WORKSPACE_LIST_BYTES,2*1024*1024);
 for(const declared of [undefined,'1',String(MAX_WORKSPACE_LIST_BYTES+1)]){
  let cancelled=false;
  const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(MAX_WORKSPACE_LIST_BYTES+1));},cancel(){cancelled=true;}});
  await assert.rejects(fetchWorkspace('http://api',async url=>url.endsWith('/sources')
   ?new Response(stream,{headers:declared?{'content-length':declared}:{}}):Response.json([])),/byte limit/);
  assert.equal(cancelled,true);assert.equal(stream.locked,false);
 }
});

test('workspace deadline remains active while a successful list response body stalls',async t=>{
 const deadline=new AbortController();let cancelled=0;
 t.mock.method(AbortSignal,'timeout',ms=>{assert.equal(ms,15000);return deadline.signal;});
 const pending=fetchWorkspace('http://api',async()=>new Response(new ReadableStream({cancel(){cancelled++;}},{highWaterMark:0})));
 setTimeout(()=>deadline.abort(),5);await assert.rejects(pending,{name:'AbortError'});assert.equal(cancelled,2);
});

test('a failed list aborts its sibling rather than leaving a partial refresh running',async()=>{
  let siblingAborted=false;
  await assert.rejects(fetchWorkspace('http://api',async(url,{signal})=>{
    if(url.endsWith('/sources')) return Response.json([],{status:503});
    return new Promise((_resolve,reject)=>{
      signal.addEventListener('abort',()=>{siblingAborted=true;reject(signal.reason);},{once:true});
    });
  }),/unavailable/);
  assert.equal(siblingAborted,true);
});

test('one shared 15-second deadline bounds both list reads',async()=>{
  const nativeTimeout=AbortSignal.timeout;let deadlines=0,aborted=0;
  AbortSignal.timeout=ms=>{assert.equal(ms,15000);deadlines++;return nativeTimeout(5);};
  const keepAlive=setInterval(()=>{},1000);
  try {
    await assert.rejects(fetchWorkspace('http://api',async(_url,{signal})=>new Promise((_resolve,reject)=>{
      signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);},{once:true});
    })),{name:'TimeoutError'});
    assert.equal(deadlines,1);assert.equal(aborted,2);
  } finally {clearInterval(keepAlive);AbortSignal.timeout=nativeTimeout;}
});

test('workspace refuses a partial or failed snapshot', async () => {
  for (const failedPath of ['/sources', '/today']) {
    await assert.rejects(fetchWorkspace('http://api', async url => Response.json([], { status: url.endsWith(failedPath) ? 500 : 200 })), /unavailable/);
  }
});

test('workspace rejects briefings without stable identifiers', async () => {
  const briefing = { title: 'Daily', topic: 'AI', summary: 'Draft', deliveryTime: '08:00', status: 'DRAFT' };
  await assert.rejects(fetchWorkspace('http://api', async url => Response.json(url.endsWith('/sources') ? [] : [briefing])), /invalid records/);
});

test('workspace rejects malformed JSON, wrong list shape and incomplete records', async () => {
  await assert.rejects(fetchWorkspace('http://api', async () => new Response('invalid')));
  for (const body of [null, {}, [null], [{}], [{ id: 5 }]]) {
    await assert.rejects(fetchWorkspace('http://api', async () => Response.json(body)), /invalid records/);
  }
});




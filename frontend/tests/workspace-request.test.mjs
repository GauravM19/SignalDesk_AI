import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchWorkspace } from '../app/lib/workspace-request.mjs';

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
  const sources = [{ id: '1', name: 'News', type: 'RSS', url: 'https://example.org', status: 'READY' }];
  const briefings = [{ id: '2', title: 'Demo', topic: 'AI', summary: 'Saved draft', deliveryTime: '08:00', status: 'DRAFT' }];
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
    return {ok:true,json:async()=>{controller.abort();return [];}};
  },controller.signal);
  await assert.rejects(run);
  assert.equal(signals.length,2);assert.equal(signals[0],signals[1]);assert.equal(signals[0].aborted,true);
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



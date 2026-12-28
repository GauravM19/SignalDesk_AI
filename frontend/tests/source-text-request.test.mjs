import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {readSourceText,saveSourceText,clearSourceText,reconcileTextDraft} from '../app/lib/source-text-request.mjs';
const id='12345678-1234-1234-1234-123456789abc';
const record={sourceId:id,text:'Saved policy text.',version:0,updatedAt:'2026-12-18T14:00:00Z',origin:'USER_SUPPLIED'};

test('source text checks identifiers, text bounds and loaded versions before any network request',async()=>{
 const noFetch=()=>assert.fail('must not fetch');
 for(const bad of ['', '../other','not-uuid',id+'\n'])await assert.rejects(readSourceText(bad,'http://api',noFetch),/Invalid source ID/);
 for(const text of ['', ' ', 'x'.repeat(12001),null,5])await assert.rejects(saveSourceText(id,text,null,'http://api',noFetch),/nonblank source text/);
 await assert.rejects(saveSourceText(id,'New text',undefined,'http://api',noFetch),/Load saved text/);
 for(const current of [{...record,version:-1},{...record,version:0.5},{...record,sourceId:'other'},null]){
  await assert.rejects(clearSourceText(id,current,'http://api',noFetch),/Load the current/);
 }
});

test('maximum saved text survives Unicode and worst-case JSON escaping without truncation',async()=>{
 for(const text of ['界'.repeat(12000),'🧭'.repeat(6000),'a'+'\u0001'.repeat(11999)]){
  const next={...record,text};
  const wire=JSON.stringify(next).replace(/界/g,'\\u754c');
  assert.deepEqual(await readSourceText(id,'',async()=>new Response(wire)),next);
  assert.deepEqual(await saveSourceText(id,text,null,'',async()=>new Response(wire,{status:201})),next);
 }
});

test('oversized saved-text streams cancel and never confirm a write or leak response details',async()=>{
 for(const operation of ['read','save'])for(const declared of [undefined,'1','200000']){
  let cancelled=0,calls=0;
  const fetcher=async()=>{
   calls++;
   return new Response(new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('private payload '+'x'.repeat(128*1024)));},cancel(){cancelled++;}}),
    {status:operation==='save'?201:200,headers:declared?{'content-length':declared}:{}});
  };
  const pending=operation==='read'?readSourceText(id,'',fetcher):saveSourceText(id,'new',null,'',fetcher);
  await assert.rejects(pending,error=>{
   assert.doesNotMatch(error.message,/private payload/);
   assert.match(error.message,operation==='read'?/Could not load/:/outcome is uncertain/);return true;
  });
  assert.equal(calls,1);assert.equal(cancelled,1);
 }
});

test('malformed UTF-8 and JSON success bodies cannot replace the last confirmed saved record',async()=>{
 for(const bytes of [new Uint8Array([0xc3,0x28]),new TextEncoder().encode('{invalid private body')]){
  await assert.rejects(readSourceText(id,'',async()=>new Response(bytes)),/Could not load/);
  await assert.rejects(saveSourceText(id,'new',record,'',async()=>new Response(bytes)),/outcome is uncertain/);
 }
});

test('the saved-text deadline includes a stalled body, cancels it and never retries',async(t)=>{
 for(const operation of ['read','save']){
  const controller=new AbortController();let cancelled=0,calls=0;
  const timeout=t.mock.method(AbortSignal,'timeout',ms=>{assert.equal(ms,15000);return controller.signal;});
  try{
   const fetcher=async()=>{
    calls++;return new Response(new ReadableStream({start(){setImmediate(()=>controller.abort(new DOMException('private timeout','TimeoutError')));},cancel(){cancelled++;}}),{status:operation==='read'?200:201});
   };
   await assert.rejects(operation==='read'?readSourceText(id,'',fetcher):saveSourceText(id,'new',null,'',fetcher),
    operation==='read'?/Could not load/:/outcome is uncertain/);
   assert.equal(cancelled,1);assert.equal(calls,1);
  }finally{timeout.mock.restore();}
 }
});

test('navigation cancellation releases a saved-text body rather than accepting late data',async()=>{
 const controller=new AbortController();let cancelled=0;
 await assert.rejects(readSourceText(id,'',async()=>new Response(new ReadableStream({start(){setImmediate(()=>controller.abort());},cancel(){cancelled++;}})),controller.signal),/Could not load/);
 assert.equal(cancelled,1);
});

test('ignored error bodies are cancelled, and late save/clear headers cannot confirm a timed-out operation',async(t)=>{
 for(const operation of ['read','save','clear'])for(const status of [404,409,500]){
  let cancelled=0;
  const fetcher=async()=>new Response(new ReadableStream({cancel(){cancelled++;}}),{status});
  if(operation==='read'&&status===404)assert.equal(await readSourceText(id,'',fetcher),null);
  else await assert.rejects(operation==='read'?readSourceText(id,'',fetcher):operation==='save'?saveSourceText(id,'new',record,'',fetcher):clearSourceText(id,record,'',fetcher));
  assert.equal(cancelled,1);
 }
 for(const operation of ['save','clear']){
  const controller=new AbortController();let calls=0,cancelled=0;
  const timeout=t.mock.method(AbortSignal,'timeout',()=>controller.signal);
  try{
   const fetcher=async()=>{calls++;controller.abort();return operation==='clear'?new Response(null,{status:204}):new Response(new ReadableStream({cancel(){cancelled++;}}),{status:201});};
   await assert.rejects(operation==='save'?saveSourceText(id,'new',null,'',fetcher):clearSourceText(id,record,'',fetcher),/outcome is uncertain/);
   assert.equal(calls,1);assert.equal(cancelled,operation==='save'?1:0);
  }finally{timeout.mock.restore();}
 }
});

test('reading uses no-store and a deadline, projects known fields, and treats 404 as missing without inventing a record',async()=>{
 const result=await readSourceText(id,'http://api/',async(url,options)=>{
  assert.equal(url,'http://api/api/sources/'+id+'/text');assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);
  return Response.json({...record,privateValue:'not-forwarded'});
 });
 assert.deepEqual(result,record);
 assert.equal(await readSourceText(id,'http://api',async()=>new Response(null,{status:404})),null);
});

test('reading rejects malformed, wrong-source and unverified records without reflecting upstream details',async()=>{
 for(const payload of [null,{}, {...record,sourceId:'wrong'}, {...record,version:'0'}, {...record,origin:'FETCHED'}, {...record,updatedAt:'bad'}, {...record,text:' '}]) {
  await assert.rejects(readSourceText(id,'http://api',async()=>Response.json(payload)),/Could not load saved text/);
 }
 await assert.rejects(readSourceText(id,'http://api',async()=>new Response('private-server-error',{status:500})),e=>!e.message.includes('private-server-error'));
 const controller=new AbortController();controller.abort();
 await assert.rejects(readSourceText(id,'http://api',()=>assert.fail('must not fetch'),controller.signal));
});

test('create and replace send one bounded request with the correct expected version and require confirmed server text',async()=>{
 for(const current of [null,record]){
  let calls=0;const next={...record,text:'New text',version:current?1:0};
  const result=await saveSourceText(id,' New text ',current,'http://api',async(url,options)=>{
   calls++;assert.equal(options.method,current?'PUT':'POST');assert.ok(options.signal instanceof AbortSignal);
   assert.deepEqual(JSON.parse(options.body),current?{text:'New text',expectedVersion:0}:{text:'New text'});
   return Response.json(next,{status:current?200:201});
  });
  assert.equal(calls,1);assert.deepEqual(result,next);
 }
});

test('conflicts, uncertain writes and unexpected successes never trigger retries or fabricate saved state',async()=>{
 for(const status of [400,404,409,500,202]){
  let calls=0;
  await assert.rejects(saveSourceText(id,'New text',record,'http://api',async()=>{calls++;return Response.json({error:'private upstream details'},{status});}),e=>!e.message.includes('private upstream'));
  assert.equal(calls,1);
 }
 let calls=0;
 await assert.rejects(saveSourceText(id,'New text',record,'http://api',async()=>{calls++;throw Error('network secret');}),/outcome is uncertain/);
 assert.equal(calls,1);
 for(const next of [{...record,text:'Wrong text',version:1},{...record,text:'New text'}, {...record,text:'New text',sourceId:'wrong',version:1}])
  await assert.rejects(saveSourceText(id,'New text',record,'http://api',async()=>Response.json(next)),/Reload/);
});

test('clear sends the current version and accepts only 204 without reading a response body',async()=>{
 let calls=0;
 await clearSourceText(id,record,'http://api/',async(url,options)=>{
  calls++;assert.equal(url,'http://api/api/sources/'+id+'/text?expectedVersion=0');assert.equal(options.method,'DELETE');
  return new Response(null,{status:204});
 });assert.equal(calls,1);
 await assert.rejects(clearSourceText(id,record,'http://api',async()=>new Response(null,{status:409})),/changed/);
 await assert.rejects(clearSourceText(id,record,'http://api',async()=>{throw Error('network');}),/outcome is uncertain/);
});

test('reload preserves an unsaved draft for comparison instead of overwriting it with a newer version',()=>{
 const next={...record,text:'Another editor changed this.',version:1};
 assert.equal(reconcileTextDraft('My unsaved draft',record,next),'My unsaved draft');
 assert.equal(reconcileTextDraft(record.text,record,next),next.text);
 assert.equal(reconcileTextDraft('',undefined,record),record.text);
 assert.equal(reconcileTextDraft(record.text,record,null),'');
});

test('editor integrates load-before-write, draft protection, explicit clear confirmation and manual research handoff',()=>{
 const editor=readFileSync(new URL('../app/components/SourceTextEditor.tsx',import.meta.url),'utf8');
 assert.match(editor,/record===undefined\|\|needsReload/);assert.match(editor,/!confirmClear/);
 assert.match(editor,/canStart\(\)/);assert.match(editor,/alive.current=false;readController.current\?\.abort/);
 assert.match(editor,/setNeedsReload\(true\)/);assert.match(editor,/onUse\(record.text,source.name\)/);
 assert.doesNotMatch(editor,/research\.run/);
 assert.doesNotMatch(editor.split('\n').find(line=>line.includes('useEffect(()=>')),/load\(|save\(|fetch\(/);
 const dashboard=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(dashboard,/<SourceTextEditor sources=\{sources\}/);assert.match(dashboard,/context.trim\(\) && context !== text/);
 assert.match(dashboard,/setContext\(text\);setCitationMode\(true\)/);
 assert.match(dashboard,/workspaceWriteInFlight.current=busy/);
});


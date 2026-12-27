import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {searchSavedText,appendSavedTextMatches} from '../app/lib/source-text-search.mjs';
const id='73da3ca2-38d3-433e-85c5-a1ede7528df3';
const match={sourceId:id,name:'Support policy',excerpt:'Support responds within two working days.',version:2,updatedAt:'2026-12-19T15:00:00Z',origin:'USER_SUPPLIED'};
const result=()=>({query:'support',matches:[{...match}],hasMore:false,mode:'SAVED_TEXT_PHRASE',next:null});
test('saved-text search validates a literal phrase before touching the network',async()=>{
  for(const query of [null,23,'','a',' a ','x'.repeat(101)])await assert.rejects(searchSavedText(query,'http://api',()=>assert.fail('no request')),/between 2 and 100/);
});
test('search sends one no-store bounded JSON read, preserving punctuation and projecting known fields',async()=>{
  let count=0;
  const response=await searchSavedText(' support ','http://api/',async(url,options)=>{
    count++;assert.equal(url,'http://api/api/sources/text-search');assert.equal(options.method,'POST');
    assert.equal(options.cache,'no-store');assert.equal(options.headers['Content-Type'],'application/json');
    assert.deepEqual(JSON.parse(options.body),{query:'support'});assert.ok(options.signal instanceof AbortSignal);
    return new Response(JSON.stringify({...result(),matches:[{...match,url:'https://untrusted.invalid',text:'Full document must not be forwarded'}]}));
  });
  assert.equal(count,1);assert.deepEqual(response,{query:'support',matches:[match],hasMore:false,next:null});
  await searchSavedText("%_!' OR 1=1 --",'http://api',async(url,options)=>{
    const query=JSON.parse(options.body).query;assert.equal(query,"%_!' OR 1=1 --");
    return new Response(JSON.stringify({query,matches:[],hasMore:false,mode:'SAVED_TEXT_PHRASE',next:null}));
  });
});
test('empty and limited snapshots stay honest instead of fabricating total counts',async()=>{
  const empty=await searchSavedText('support','',async()=>new Response(JSON.stringify({...result(),matches:[]})));
  assert.deepEqual(empty.matches,[]);assert.equal(empty.hasMore,false);
  const matches=Array.from({length:10},(_,i)=>({...match,sourceId:`73da3ca2-38d3-433e-85c5-a1ede7528df${i}`}));
  const last=matches.at(-1),next={sourceId:last.sourceId,updatedAt:last.updatedAt};
  const limited=await searchSavedText('support','',async()=>new Response(JSON.stringify({...result(),matches,hasMore:true,next})));
  assert.equal(limited.matches.length,10);assert.equal(limited.hasMore,true);assert.equal(limited.total,undefined);
});
test('wrong queries, forged provenance and malformed or duplicate matches reject the entire snapshot',async()=>{
  const bad=[{...result(),query:'other'},{...result(),mode:'WEB_RETRIEVAL'},{...result(),hasMore:'false'},
    {...result(),matches:{}},{...result(),matches:[match,match]}, {...result(),hasMore:true}];
  for(const change of [{sourceId:'invalid'},{name:''},{excerpt:'x'.repeat(401)},{version:-1},{version:1.2},{updatedAt:'invalid'},{origin:'FETCHED'},null])
    bad.push({...result(),matches:[change===null?null:{...match,...change}]});
  for(const value of bad)await assert.rejects(searchSavedText('support','',async()=>new Response(JSON.stringify(value))),/Could not load/);
});
test('failures and malformed success bodies stay generic and do not retry or leak server content',async()=>{
  for(const status of [400,403,404,409,500]){
    let calls=0;await assert.rejects(searchSavedText('support','',async()=>{calls++;return new Response('private database details',{status});}),error=>{
      assert.doesNotMatch(error.message,/private|database details/);return true;
    });assert.equal(calls,1);
  }
  await assert.rejects(searchSavedText('support','',async()=>new Response('{bad')),/Could not load/);
  await assert.rejects(searchSavedText('support','',async()=>{throw Error('secret transport');}),/Could not load/);
});
test('caller cancellation prevents initial and late body results',async()=>{
  const before=new AbortController();before.abort();
  await assert.rejects(searchSavedText('support','',()=>assert.fail('no request'),before.signal),/cancelled/);
  const later=new AbortController();
  await assert.rejects(searchSavedText('support','',async()=>({status:200,headers:new Headers(),body:{getReader:()=>({read:async()=>{later.abort();return {done:true};},cancel:async()=>{},releaseLock:()=>{}})}}),later.signal),/cancelled/);
});
test('search UI is explicitly submitted, escaped, labelled and separate from LLM invocation',()=>{
  const ui=readFileSync(new URL('../app/components/SavedTextSearch.tsx',import.meta.url),'utf8');
  const dashboard=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.match(ui,/onSubmit=\{search\}/);assert.match(ui,/active\.current===controller/);assert.match(ui,/active\.current\?\.abort\(\)/);
  assert.match(ui,/<blockquote>\{row\.excerpt\}<\/blockquote>/);assert.match(ui,/Snapshot only/);assert.match(ui,/User-supplied/);
  assert.match(ui,/Use excerpt in research/);assert.match(dashboard,/<SavedTextSearch[^>]*onUse=\{useTextInResearch\}/);
  assert.doesNotMatch(ui,/dangerouslySetInnerHTML|research\.run|\/ai\/chat|localStorage/);
});

test('a subsequent page sends only the cursor identity and exact timestamp',async()=>{
 const after={sourceId:id,updatedAt:'2026-12-22T18:00:00.123456Z',private:'discard'};
 const page=await searchSavedText('support','http://api',async(url,options)=>{
  assert.deepEqual(JSON.parse(options.body),{query:'support',after:{sourceId:id,updatedAt:after.updatedAt}});
  return Response.json({...result(),matches:[]});
 },undefined,after);assert.equal(page.next,null);assert.deepEqual(page.matches,[]);
});
test('invalid cursors fail before requests and forged or nonadvancing response cursors are rejected',async()=>{
 for(const after of [{},{sourceId:'bad',updatedAt:match.updatedAt},{sourceId:id,updatedAt:'1969-01-01T00:00:00Z'},{sourceId:id,updatedAt:'not-a-time'}])
  await assert.rejects(searchSavedText('support','',()=>assert.fail('must not fetch'),undefined,after),/Invalid saved-text cursor/);
 const matches=Array.from({length:10},(_,i)=>({...match,sourceId:`73da3ca2-38d3-433e-85c5-a1ede7528df${i}`}));
 const last=matches.at(-1),next={sourceId:last.sourceId,updatedAt:last.updatedAt};
 for(const value of [null,{...next,sourceId:id},{...next,updatedAt:'2026-12-20T00:00:00Z'}])
  await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches,hasMore:true,next:value})),/Could not load/);
 await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches,hasMore:true,next}),undefined,next),/Could not load/);
});
test('page appends preserve first-seen excerpts, reject different queries and cap displayed records at 50',()=>{
 const rows=(start,count)=>Array.from({length:count},(_,i)=>({...match,sourceId:`00000000-0000-0000-0000-${String(start+i).padStart(12,'0')}`}));
 const current={query:'support',matches:rows(0,10),hasMore:true,next:{sourceId:id,updatedAt:match.updatedAt}};
 const page={query:'support',matches:[{...current.matches[0],excerpt:'Changed after first page.'},...rows(10,9)],hasMore:false,next:null};
 const appended=appendSavedTextMatches(current,page);assert.equal(appended.matches.length,19);assert.equal(appended.matches[0].excerpt,match.excerpt);assert.equal(current.matches.length,10);
 assert.throws(()=>appendSavedTextMatches(current,{...page,query:'other'}),/Search changed/);
 assert.throws(()=>appendSavedTextMatches({...current,next:null},page),/Search changed/);
 assert.equal(appendSavedTextMatches({...current,matches:rows(0,45)},{...page,matches:rows(45,10)}).matches.length,50);
});
test('load-more is explicit, keeps prior results on failures and retains the submitted query',()=>{
 const ui=readFileSync(new URL('../app/components/SavedTextSearch.tsx',import.meta.url),'utf8');
 assert.match(ui,/if\(!append\)setResult\(null\)/);assert.match(ui,/append&&previous\?previous.query:query/);
 assert.match(ui,/<button type="button"[^>]*onClick=\{\(\)=>\{void runSearch\(true\);\}\}/);
 assert.match(ui,/50 records loaded, the display limit/);assert.match(ui,/records can move between pages after edits/);
});

test('saved-text pages reject out-of-order rows and rows at or before the requested cursor',async()=>{
 const first={...match,sourceId:'00000000-0000-0000-0000-000000000001'};
 const second={...match,sourceId:'00000000-0000-0000-0000-000000000002'};
 for(const matches of [[second,first],[first,{...second,updatedAt:'2026-12-20T00:00:00Z'}]])
  await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches})),/Could not load/);
 for(const matches of [[first],[{...first,updatedAt:'2026-12-20T00:00:00Z'}]])
  await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches}),undefined,{sourceId:second.sourceId,updatedAt:second.updatedAt}),/Could not load/);
});

test('saved-text ordering preserves nanosecond precision and equivalent timestamp representations',async()=>{
 const newer={...match,sourceId:'00000000-0000-0000-0000-000000000009',updatedAt:'2026-12-19T15:00:00.000000002Z'};
 const older={...match,sourceId:'00000000-0000-0000-0000-000000000001',updatedAt:'2026-12-19T15:00:00.000000001Z'};
 const page=await searchSavedText('support','',async()=>Response.json({...result(),matches:[newer,older]}));assert.equal(page.matches.length,2);
 await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches:[older,newer]})),/Could not load/);
 const equivalent={...match,updatedAt:'2026-12-19T15:00:00.100000000Z'};
 await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches:[equivalent]}),undefined,{sourceId:id,updatedAt:'2026-12-19T15:00:00.1Z'}),/Could not load/);
});

test('saved-text timestamps and cursor IDs reject rollover dates, trailing newlines and out-of-range instants',async()=>{
 for(const updatedAt of ['2026-02-30T00:00:00Z','2026-12-19T24:00:00Z','2026-12-19T15:00:00Z\n','9999-12-31T23:59:59.999999001Z']){
  await assert.rejects(searchSavedText('support','',()=>assert.fail('must not fetch'),undefined,{sourceId:id,updatedAt}),/Invalid saved-text cursor/);
  await assert.rejects(searchSavedText('support','',async()=>Response.json({...result(),matches:[{...match,updatedAt}]})),/Could not load/);
 }
 await assert.rejects(searchSavedText('support','',()=>assert.fail('must not fetch'),undefined,{sourceId:id+'\n',updatedAt:match.updatedAt}),/Invalid saved-text cursor/);
});

test('saved-text responses are byte bounded even when extra response metadata would otherwise be discarded',async()=>{
 let cancelled=false;
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(65537));},cancel(){cancelled=true;}});
 await assert.rejects(searchSavedText('support','',async()=>new Response(stream)),/Could not load/);assert.equal(cancelled,true);
});


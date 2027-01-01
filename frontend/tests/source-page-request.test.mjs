import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fetchSourcePage,appendSourcePages} from '../app/lib/source-page-request.mjs';
const rows=(start,count)=>Array.from({length:count},(_,i)=>({id:'00000000-0000-0000-0000-'+String(start+i).padStart(12,'0'),name:'Feed '+i,type:'RSS',url:'https://example.org/feed',status:'READY'}));
const page=(sources,hasMore=false)=>({sources,hasMore,next:hasMore?sources.at(-1).id:null});
test('page requests use one bounded no-store endpoint and validated cursor, projecting metadata only',async()=>{
 let calls=0;const first=await fetchSourcePage('http://api/',async(url,options)=>{calls++;assert.equal(url,'http://api/api/sources/page');assert.equal(options.cache,'no-store');return Response.json(page(rows(0,20).map(row=>({...row,text:'hidden'})),true));});
 assert.equal(calls,1);assert.equal(first.sources.length,20);assert.equal(first.sources[0].text,undefined);assert.equal(first.after,null);
 const second=await fetchSourcePage('http://api',async url=>{assert.equal(url,'http://api/api/sources/page?after='+first.next);return Response.json(page(rows(20,5)));},undefined,first.next);
 assert.equal(appendSourcePages(first,second).sources.length,25);assert.equal(second.next,null);
 for(const after of ['', 'bad',first.next+'\n'])await assert.rejects(fetchSourcePage('',()=>assert.fail('no request'),undefined,after),/Invalid source cursor/);
});
test('malformed sizes, identity/order and forged or nonadvancing cursors reject the whole page',async()=>{
 const sources=rows(1,20),valid=page(sources,true);
 for(const value of [{...valid,sources:rows(0,21)},{...valid,hasMore:'yes'},{...valid,next:null},{...valid,next:sources[0].id},
  {...valid,sources:[...sources].reverse()},{...valid,sources:[sources[0],sources[0],...sources.slice(2)]},
  {...valid,sources:[{...sources[0],url:'javascript:private'},...sources.slice(1)]},page(rows(0,2),true),{...page([]),next:sources[0].id}])
  await assert.rejects(fetchSourcePage('',async()=>Response.json(value)),/Could not load/);
 await assert.rejects(fetchSourcePage('',async()=>Response.json(valid),undefined,sources.at(-1).id),/Could not load/);
});
test('page failures, oversized bodies and stalled cancellation cancel streams without leaking upstream details',async()=>{
 for(const status of [400,404,500]){let cancelled=false;await assert.rejects(fetchSourcePage('',async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}),{status})),/Could not load/);assert.equal(cancelled,true);}
 let cancelled=false;await assert.rejects(fetchSourcePage('',async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(256*1024+1));},cancel(){cancelled=true;}}))),/Could not load/);assert.equal(cancelled,true);
 const controller=new AbortController();cancelled=false;await assert.rejects(fetchSourcePage('',async()=>new Response(new ReadableStream({start(){setImmediate(()=>controller.abort());},cancel(){cancelled=true;}})),controller.signal),/cancelled/);assert.equal(cancelled,true);
});
test('page appends preserve previous state, reject overlaps and stop at the explicit browser cap',async()=>{
 const first={...page(rows(0,20),true),after:null};const second={...page(rows(20,20),true),after:first.next};
 assert.equal(appendSourcePages(first,second).sources.length,40);assert.equal(first.sources.length,20);
 assert.throws(()=>appendSourcePages(first,{...second,after:null}),/cursor changed/);
 assert.throws(()=>appendSourcePages(first,{...second,sources:rows(0,20)}),/overlapped/);
 assert.throws(()=>appendSourcePages({...first,sources:rows(0,200)},second),/200 records/);
 assert.deepEqual((await fetchSourcePage('',async()=>Response.json(page([])))).sources,[]);
});
test('browser UI uses explicit load-more/cancellation, preserves failed-read records and makes no writes or AI calls',()=>{
 const ui=readFileSync(new URL('../app/sources/browse/SourceBrowser.tsx',import.meta.url),'utf8');
 for(const token of ['active.current===controller','active.current?.abort()','appendSourcePages(previous,next)','result.sources.length>=200','Previously loaded records are unchanged','read-only','not a total count','<SearchableSourceList sources={result.sources} busy={loading}'])assert.ok(ui.includes(token),token);
 assert.doesNotMatch(ui,/setResult\(null\)|saveSource|deleteSource|renameSource|localStorage|sessionStorage|research\.run/);
});

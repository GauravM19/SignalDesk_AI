import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {fetchSource} from '../app/lib/workspace-request.mjs';
import {SourceList} from '../app/components/SourceList.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',source={id,name:'Support',type:'RSS',url:'https://example.org/feed',status:'READY'};
test('source details read only the matching UUID endpoint and project reviewed metadata',async()=>{
 let calls=0;const result=await fetchSource(id,'http://api/',async(url,options)=>{calls++;assert.equal(url,'http://api/api/sources/'+id);assert.equal(options.cache,'no-store');return Response.json({...source,text:'hidden source text',private:'must not publish'});});
 assert.deepEqual(result,source);assert.equal(calls,1);
 for(const bad of ['../settings',id+'\n','x'])await assert.rejects(fetchSource(bad,'',()=>assert.fail('no network')),/Invalid source ID/);
 await assert.rejects(fetchSource(id,'',async()=>Response.json({...source,id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'})),/identity/);
});
test('missing details are distinct from failures and ignored bodies are cancelled',async()=>{
 for(const status of [404,500,201]){
  let cancelled=false;const fetcher=async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}),{status});
  if(status===404)assert.equal(await fetchSource(id,'',fetcher),null);else await assert.rejects(fetchSource(id,'',fetcher),/unavailable/);
  assert.equal(cancelled,true);
 }
});
test('detail streams retain byte limits, record validation and navigation cancellation',async()=>{
 await assert.rejects(fetchSource(id,'',async()=>Response.json({...source,url:'javascript:private'})),/invalid records/);
 let cancelled=false;await assert.rejects(fetchSource(id,'',async()=>new Response(new ReadableStream({start(c){c.enqueue(new Uint8Array(65537));},cancel(){cancelled=true;}}))),/byte limit/);assert.equal(cancelled,true);
 const controller=new AbortController();cancelled=false;
 await assert.rejects(fetchSource(id,'',async()=>new Response(new ReadableStream({start(){setImmediate(()=>controller.abort());},cancel(){cancelled=true;}})),controller.signal));assert.equal(cancelled,true);
});
test('valid source identities expose actual detail routes without interpolating unsafe IDs',()=>{
 const html=renderToStaticMarkup(createElement(SourceList,{sources:[source]}));assert.match(html,new RegExp('href="/sources/'+id+'"'));assert.match(html,/Manage source/);
 for(const bad of ['../settings',id+'\n','javascript:alert(1)'])assert.doesNotMatch(renderToStaticMarkup(createElement(SourceList,{sources:[{...source,id:bad}]})),/href="\/sources\//);
});
test('detail integration keeps its editor mounted across refresh and missing metadata, with no automatic research transfer',()=>{
 const page=readFileSync(new URL('../app/sources/[id]/SourceDetail.tsx',import.meta.url),'utf8');
 for(const text of ['createReadSession<SavedSource|null>','owner.dispose()','fetchSource(id,base,undefined,signal)',
  'if(state.snapshot){setSource(state.snapshot)','ready.current=false','!source||loading||failed||missing||writing||needsReview',
  '<SourceTextEditor sources={[source]} initialSourceId={source.id}','review.current=true','No draft or source context is transferred automatically'])assert.ok(page.includes(text),text);
 assert.doesNotMatch(page,/setSource\(null\)|localStorage|sessionStorage|research\.run|onUse=/);
 const route=readFileSync(new URL('../app/sources/[id]/page.tsx',import.meta.url),'utf8');assert.match(route,/notFound\(\)/);assert.match(route,/await params/);
 const editor=readFileSync(new URL('../app/components/SourceTextEditor.tsx',import.meta.url),'utf8');assert.match(editor,/\{onUse&&<button/);assert.match(editor,/sources.some\(source=>source.id===initialSourceId\)/);
 assert.match(editor,/disabled=\{busy\|\|record===undefined\} readOnly=\{disabled\}/);
});

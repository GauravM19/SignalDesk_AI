import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {renameSource} from '../app/lib/source-rename.mjs';
import {UnconfirmedWorkspaceWrite} from '../app/lib/workspace-write-error.mjs';
const source={id:'73da3ca2-38d3-433e-85c5-a1ede7528df3',name:'Policy',type:'RSS',url:'https://example.org/feed',status:'READY'};
test('rename requires a loaded identity and a different bounded name before any request',async()=>{
 for(const [record,name] of [[null,'New'],[{...source,id:'bad'},'New'],[source,' '],[source,'Policy'],[source,'x'.repeat(256)]])
  await assert.rejects(renameSource(record,name,'',()=>assert.fail('must not fetch')));
});
test('rename sends one conditional name-only request and projects only the confirmed metadata',async()=>{
 let calls=0;const result=await renameSource(source,' Support policy ','http://api/',async(url,options)=>{
  calls++;assert.equal(url,'http://api/api/sources/'+source.id+'/name');assert.equal(options.method,'PUT');assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(JSON.parse(options.body),{name:'Support policy',expectedName:'Policy'});
  return Response.json({...source,name:'Support policy',extra:'ignored'});
 });assert.equal(calls,1);assert.deepEqual(result,{...source,name:'Support policy'});
});
test('conflicts, missing records and unknown outcomes require refresh without retries or upstream leakage',async()=>{
 for(const status of [409,404,500,201]){
  let calls=0;await assert.rejects(renameSource(source,'New','',async()=>{calls++;return new Response('private details',{status});}),error=>{
   assert.ok(error instanceof UnconfirmedWorkspaceWrite);assert.match(error.message,/Refresh/);assert.doesNotMatch(error.message,/private/);return true;
  });assert.equal(calls,1);
 }
 await assert.rejects(renameSource(source,'New','',async()=>{throw Error('private transport');}),UnconfirmedWorkspaceWrite);
 await assert.rejects(renameSource(source,'New','',async()=>new Response('{bad')),UnconfirmedWorkspaceWrite);
 await assert.rejects(renameSource(source,'New','',async()=>new Response(null,{status:400})),error=>!(error instanceof UnconfirmedWorkspaceWrite));
});
test('wrong identity, changed non-name fields and incomplete acknowledgements cannot become a saved rename',async()=>{
 for(const change of [{id:'other'},{name:'Wrong'},{url:'https://different.example'},{type:'PDF'},{status:'FAILED'}])
  await assert.rejects(renameSource(source,'New','',async()=>Response.json({...source,name:'New',...change})),UnconfirmedWorkspaceWrite);
});
test('rename UI protects dirty edits, uses the workspace lock and makes no automatic provider calls',()=>{
 const ui=readFileSync(new URL('../app/components/SourceRenameForm.tsx',import.meta.url),'utf8');
 const dashboard=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(ui,/disabled=\{disabled\|\|busy\|\|dirty\}/);assert.match(ui,/!canStart\(\)/);assert.match(ui,/onBusyChange\(true\)/);
 assert.match(ui,/if\(!dirty\)setDraft\(current.name\)/);assert.match(ui,/Discard rename edits/);assert.match(ui,/onFailure\(error\)/);
 assert.match(dashboard,/<SourceRenameForm/);assert.match(dashboard,/onFailure=\{markUnconfirmedWrite\}/);
 assert.doesNotMatch(ui,/\/ai\/|research\.run|localStorage|dangerouslySetInnerHTML/);
});

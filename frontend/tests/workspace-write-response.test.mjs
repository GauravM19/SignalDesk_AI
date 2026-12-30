import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSource} from '../app/lib/source-request.mjs';
import {saveBriefing} from '../app/lib/briefing-request.mjs';
import {renameSource} from '../app/lib/source-rename.mjs';
import {deleteSource} from '../app/lib/source-delete.mjs';
import {deleteBriefing} from '../app/lib/briefing-delete.mjs';
import {UnconfirmedWorkspaceWrite} from '../app/lib/workspace-write-error.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const source={id,name:'Policy',type:'RSS',url:'https://example.org/feed',status:'READY'};
const draft={id,title:'Daily',topic:'AI',summary:'Saved configuration.',deliveryTime:'08:30',createdAt:'2026-12-10T06:00:00Z',status:'DRAFT',generatedAt:null};
const saves=[fetcher=>saveSource(source.name,source.url,'',fetcher),fetcher=>saveBriefing('Daily','AI','08:30','',fetcher),fetcher=>renameSource(source,'New','',fetcher)];
const removals=[fetcher=>deleteSource(id,'',fetcher),fetcher=>deleteBriefing(id,'',fetcher)];
test('all metadata acknowledgements reject oversized, malformed JSON and malformed UTF-8 without retrying',async()=>{
 for(const [index,save] of saves.entries())for(const body of [new Uint8Array(32769),new TextEncoder().encode('{private invalid'),new Uint8Array([0xc3,0x28])]){
  let calls=0,cancelled=false;
  await assert.rejects(save(async()=>{calls++;return new Response(new ReadableStream({start(c){c.enqueue(body);if(body.byteLength<32769)c.close();},cancel(){cancelled=true;}}),{status:index===2?200:201});}),error=>{
   assert.ok(error instanceof UnconfirmedWorkspaceWrite);assert.match(error.message,/Refresh/);assert.doesNotMatch(error.message,/private invalid/);return true;
  });assert.equal(calls,1);if(body.byteLength>32768)assert.equal(cancelled,true);
 }
});
test('one metadata deadline covers stalled acknowledgement bodies and preserves uncertainty',async(t)=>{
 for(const [index,save] of saves.entries()){
  const controller=new AbortController();let calls=0,cancelled=false;
  const timeout=t.mock.method(AbortSignal,'timeout',ms=>{assert.equal(ms,15000);return controller.signal;});
  try{
   await assert.rejects(save(async()=>{calls++;return new Response(new ReadableStream({start(){setImmediate(()=>controller.abort());},cancel(){cancelled=true;}}),{status:index===2?200:201});}),UnconfirmedWorkspaceWrite);
   assert.equal(calls,1);assert.equal(cancelled,true);
  }finally{timeout.mock.restore();}
 }
});
test('late headers cannot confirm a timed-out metadata write or destructive removal',async(t)=>{
 for(const [index,write] of [...saves,...removals].entries()){
  const controller=new AbortController();let calls=0;const timeout=t.mock.method(AbortSignal,'timeout',()=>controller.signal);
  try{await assert.rejects(write(async()=>{calls++;controller.abort();return new Response(null,{status:index<2?201:index===2?200:204});}),UnconfirmedWorkspaceWrite);assert.equal(calls,1);}
  finally{timeout.mock.restore();}
 }
});
test('ignored metadata error and removal bodies are cancelled without parsing upstream details',async()=>{
 for(const write of [...saves,...removals]){
  let cancelled=false;await assert.rejects(write(async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}),{status:500})));assert.equal(cancelled,true);
 }
 for(const remove of removals){let cancelled=false;assert.deepEqual(await remove(async()=>new Response(new ReadableStream({cancel(){cancelled=true;}}),{status:404})),{alreadyAbsent:true});assert.equal(cancelled,true);}
});
test('briefing acknowledgement projects known bounded fields and rejects malformed identities and times',async()=>{
 assert.deepEqual(await saveBriefing('Daily','AI','08:30','',async()=>Response.json({...draft,private:'do not publish'},{status:201})),draft);
 for(const change of [{id:id+'\n'},{summary:'x'.repeat(2001)},{createdAt:'x'.repeat(41)}])
  await assert.rejects(saveBriefing('Daily','AI','08:30','',async()=>Response.json({...draft,...change},{status:201})),UnconfirmedWorkspaceWrite);
 await assert.rejects(saveBriefing('Daily','AI','08:30\n','',()=>assert.fail('no request')),/HH:mm/);
 for(const remove of [deleteSource,deleteBriefing])await assert.rejects(remove(id+'\n','',()=>assert.fail('no request')));
 await assert.rejects(renameSource({...source,id:id+'\n'},'New','',()=>assert.fail('no request')));
 await assert.rejects(saveSource('Policy',source.url,'',async()=>Response.json({...source,id:id+'\n'},{status:201})),UnconfirmedWorkspaceWrite);
});
test('valid maximum escaped source names and draft summaries fit the acknowledgement limit',async()=>{
 const name='A'+'\u0001'.repeat(254),summary='A'+'\u0001'.repeat(1999);
 assert.equal((await saveSource(name,source.url,'',async()=>Response.json({...source,name},{status:201}))).name,name);
 assert.equal((await saveBriefing('Daily','AI','08:30','',async()=>Response.json({...draft,summary},{status:201}))).summary,summary);
});

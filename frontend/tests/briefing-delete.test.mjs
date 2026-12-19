import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {deleteBriefing} from '../app/lib/briefing-delete.mjs';
import {BriefingList} from '../app/components/BriefingList.mjs';
const id='73da3ca2-38d3-433e-85c5-a1ede7528df3';
const draft={id,title:'Morning research',topic:'AI',summary:'Saved configuration only.',deliveryTime:'08:00',status:'DRAFT'};
function buttons(element){
  if(!element||typeof element!=='object')return [];
  return [...(element.type==='button'?[element]:[]),...[element.props?.children].flat(Infinity).flatMap(buttons)];
}
test('draft removal validates a stable ID before any destructive request',async()=>{
  for(const value of ['',null,'../../all','all',23])await assert.rejects(deleteBriefing(value,'',()=>assert.fail('must not delete')),/Invalid briefing ID/);
});
test('draft removal sends one no-store DELETE with a deadline and requires exact acknowledgement',async()=>{
  let calls=0;
  const result=await deleteBriefing(id,'http://api/',async(url,options)=>{
    calls++;assert.equal(url,'http://api/api/briefings/'+id);assert.equal(options.method,'DELETE');
    assert.equal(options.cache,'no-store');assert.ok(options.signal instanceof AbortSignal);assert.equal(options.body,undefined);
    return {status:204,json:()=>assert.fail('no JSON body')};
  });assert.equal(calls,1);assert.deepEqual(result,{alreadyAbsent:false});
  assert.deepEqual(await deleteBriefing(id,'',async()=>({status:404})),{alreadyAbsent:true});
});
test('uncertain failures never retry or invent success, and non-draft conflicts remain visible',async()=>{
  let calls=0;
  await assert.rejects(deleteBriefing(id,'',async()=>{calls++;throw Error('private transport detail');}),error=>{
    assert.match(error.message,/uncertain.*Refresh/);assert.doesNotMatch(error.message,/private/);return true;
  });assert.equal(calls,1);
  await assert.rejects(deleteBriefing(id,'',async()=>({status:409})),/no longer a removable draft/);
  for(const status of [200,202,400,403,500])await assert.rejects(deleteBriefing(id,'',async()=>({status,json:()=>assert.fail('do not expose response details')})),/did not confirm/);
});
test('removal is a two-step action and cancellation never calls the destructive handler',()=>{
  let requests=0,removals=0,cancels=0;
  const actions={briefings:[draft],pendingRemovalId:'',busy:false,onRequestRemoval:()=>requests++,onConfirmRemoval:()=>removals++,onCancelRemoval:()=>cancels++};
  const first=buttons(BriefingList(actions));assert.equal(first.length,1);first[0].props.onClick();
  assert.equal(requests,1);assert.equal(removals,0);
  const confirming=BriefingList({...actions,pendingRemovalId:id});
  const [confirm,cancel]=buttons(confirming);assert.equal(cancel.props.autoFocus,true);cancel.props.onClick();
  assert.equal(cancels,1);assert.equal(removals,0);confirm.props.onClick();assert.equal(removals,1);
  const html=renderToStaticMarkup(confirming);assert.match(html,/cannot be undone/);assert.match(html,/Sources and saved source text will remain/);
  assert.ok(buttons(confirming).every(button=>button.props.type==='button'));
});
test('busy states and a different pending confirmation exclude competing controls',()=>{
  const actions={briefings:[draft,{...draft,id:'second'}],pendingRemovalId:id,busy:true,onRequestRemoval:()=>{},onConfirmRemoval:()=>{},onCancelRemoval:()=>{}};
  assert.ok(buttons(BriefingList(actions)).every(button=>button.props.disabled));
  assert.ok(buttons(BriefingList({...actions,pendingRemovalId:'other',busy:false})).every(button=>button.props.disabled));
});
test('non-draft fixtures have no remove button and untrusted titles remain escaped',()=>{
  const html=renderToStaticMarkup(createElement(BriefingList,{briefings:[{...draft,title:'<img src=x onerror=alert(1)>',status:'GENERATED'}]}));
  assert.doesNotMatch(html,/<img|<button/);assert.match(html,/&lt;img/);
});
test('dashboard gates other mutations and requires a successful refresh after uncertain removal',()=>{
  const source=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.match(source,/pendingRemoval: !!pendingRemovalId \|\| !!pendingBriefingRemovalId/);
  assert.match(source,/workspaceWriteInFlight\.current=true;setRemovingBriefing\(true\)/);
  assert.match(source,/setBriefingRemovalNeedsRefresh\(true\)/);
  assert.match(source,/if \(state\.snapshot\) \{[\s\S]*?setBriefingRemovalNeedsRefresh\(false\)/);
  assert.match(source,/briefingRemovalNeedsRefresh \|\| pendingBriefingRemovalId!==briefing\.id/);
  assert.match(source,/setBriefings\(current=>current\.filter\(item=>item\.id!==briefing\.id\)\)/);
  assert.match(source,/getElementById\('briefings-title'\)\?\.focus/);
});

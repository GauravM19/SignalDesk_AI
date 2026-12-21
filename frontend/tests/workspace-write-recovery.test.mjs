import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {UnconfirmedWorkspaceWrite} from '../app/lib/workspace-write-error.mjs';
import {canStartWorkspaceWrite} from '../app/lib/workspace-write.mjs';
import {saveSource} from '../app/lib/source-request.mjs';
import {saveBriefing} from '../app/lib/briefing-request.mjs';
import {deleteSource} from '../app/lib/source-delete.mjs';
import {createWorkspaceSession} from '../app/lib/workspace-session.mjs';
import {UnconfirmedWriteNotice} from '../app/components/UnconfirmedWriteNotice.mjs';
const id='73da3ca2-38d3-433e-85c5-a1ede7528df3';
const source=fetcher=>saveSource('Policy','https://example.org/feed','http://api',fetcher);
const briefing=fetcher=>saveBriefing('Research','AI','08:00','http://api',fetcher);
const removal=fetcher=>deleteSource(id,'http://api',fetcher);
const ready={loaded:true,refreshing:false,writing:false,pendingRemoval:false};

test('dispatched failures have an explicit safe recovery type and are never retried',async()=>{
  for(const action of [source,briefing,removal]){
    let calls=0;
    await assert.rejects(action(async()=>{calls++;throw new Error('private network detail');}),error=>{
      assert.ok(error instanceof UnconfirmedWorkspaceWrite);assert.match(error.message,/Refresh/);assert.doesNotMatch(error.message,/private/);return true;
    });assert.equal(calls,1);
    for(const status of [200,202,403,500])await assert.rejects(action(async()=>new Response(null,{status})),UnconfirmedWorkspaceWrite);
  }
});
test('local validation failures and explicit create validation rejections remain correctable',async()=>{
  const never=()=>assert.fail('must not dispatch invalid input');
  for(const request of [()=>saveSource(' ','invalid','',never),()=>saveBriefing(' ','AI','08:00','',never),()=>deleteSource('invalid','',never)]){
    await assert.rejects(request,error=>!(error instanceof UnconfirmedWorkspaceWrite));
  }
  for(const action of [source,briefing])await assert.rejects(action(async()=>Response.json({private:'not shown'},{status:400})),error=>{
    assert.ok(!(error instanceof UnconfirmedWorkspaceWrite));assert.match(error.message,/rejected/);assert.doesNotMatch(error.message,/not shown/);return true;
  });
});
test('unreadable or incomplete creation acknowledgements require inspection, not blind retries',async()=>{
  for(const action of [source,briefing]){
    for(const response of [()=>new Response('{bad',{status:201}),()=>Response.json({},{status:201})])
      await assert.rejects(action(async()=>response()),UnconfirmedWorkspaceWrite);
  }
});
test('confirmed source absence and confirmed creation do not manufacture recovery errors',async()=>{
  assert.deepEqual(await removal(async()=>new Response(null,{status:404})),{alreadyAbsent:true});
  assert.deepEqual(await removal(async()=>new Response(null,{status:204})),{alreadyAbsent:false});
  const saved={id,name:'Policy',type:'RSS',url:'https://example.org/feed',status:'READY'};
  assert.deepEqual(await source(async()=>Response.json(saved,{status:201})),saved);
});
test('latched recovery blocks writes even with a previously loaded snapshot',()=>{
  assert.equal(canStartWorkspaceWrite(ready),true);
  assert.equal(canStartWorkspaceWrite({...ready,needsRefresh:true}),false);
  assert.equal(canStartWorkspaceWrite({...ready,needsRefresh:false}),true);
});
test('starting or failing a refresh cannot release recovery; only a complete snapshot can',async()=>{
  let needsRefresh=true,fail=true,calls=0;
  const session=createWorkspaceSession(state=>{
    if(state.snapshot)needsRefresh=false;
    if(state.loading)assert.equal(canStartWorkspaceWrite({...ready,needsRefresh}),false);
  },async()=>{calls++;if(fail)throw Error('unavailable');return {sources:[],briefings:[]};});
  await session.load('');assert.equal(needsRefresh,true);assert.equal(calls,1);
  fail=false;await session.load('');assert.equal(needsRefresh,false);assert.equal(calls,2);session.dispose();
});
test('recovery notice is explicit, non-submit, actionable and does not auto-refresh',()=>{
  assert.equal(UnconfirmedWriteNotice({needsRefresh:false}),null);
  let calls=0;
  const tree=UnconfirmedWriteNotice({needsRefresh:true,busy:false,onRefresh:()=>calls++});
  assert.equal(calls,0);const button=tree.props.children.find(item=>item.type==='button');
  assert.equal(button.props.type,'button');assert.equal(button.props.disabled,false);button.props.onClick();assert.equal(calls,1);
  const html=renderToStaticMarkup(createElement(UnconfirmedWriteNotice,{needsRefresh:true,busy:true,onRefresh:()=>calls++}));
  assert.match(html,/role="alert"/);assert.match(html,/Your form entries are kept/);assert.match(html,/does not undo or cancel a write/);
  assert.match(html,/<button[^>]*disabled=""/);
});
test('dashboard uses a synchronous latch, retains inputs on failures and gates every existing write entry',()=>{
  const text=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.equal((text.match(/markUnconfirmedWrite\(error\);/g)||[]).length,3);
  assert.equal((text.match(/needsRefresh: writeNeedsRefreshRef.current/g)||[]).length,2);
  assert.match(text,/writeNeedsRefreshRef\.current=true;setWriteNeedsRefresh\(true\)/);
  assert.match(text,/if \(state\.snapshot\) \{[\s\S]*?writeNeedsRefreshRef\.current=false;[\s\S]*?setWriteNeedsRefresh\(false\)/);
  assert.match(text,/if \(writeNeedsRefreshRef\.current \|\| workspaceWriteInFlight/);
  assert.match(text,/if\(!workspaceLoaded \|\| writeNeedsRefreshRef\.current/);
  assert.match(text,/canStart=\{\(\) => canStartWorkspaceWrite\(\{[^}\n]*needsRefresh:writeNeedsRefreshRef.current/);
  assert.match(text,/<SearchableSourceList[^>]*busy=\{writeNeedsRefresh/);
  assert.match(text,/<SourceTextEditor[^>]*disabled=\{writeNeedsRefresh/);
  assert.doesNotMatch(text,/catch \(error\) \{\s*(setName\(''\)|setBriefingTitle\(''\))/);
  assert.match(text,/<UnconfirmedWriteNotice needsRefresh=\{writeNeedsRefresh\}/);
});

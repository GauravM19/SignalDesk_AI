import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { WorkspaceStatus } from '../app/components/WorkspaceStatus.mjs';
import { canStartWorkspaceWrite } from '../app/lib/workspace-write.mjs';

const render = props => renderToStaticMarkup(createElement(WorkspaceStatus, {
  loading:false, loaded:false, failed:false, busy:false, onRetry:()=>{}, ...props
}));

test('workspace status announces initial loading separately from a refresh with existing records',()=>{
  assert.match(render({loading:true}),/role="status">Loading workspace records/);
  assert.match(render({loading:true,loaded:true}),/role="status">Refreshing workspace records/);
  assert.doesNotMatch(render({loading:true,failed:true}),/Retry workspace load|role="alert"/);
  assert.equal(render({loaded:true}),'');
});

test('initial failure does not pretend records are empty or expose an exception',()=>{
  const html=render({failed:true,error:new Error('private-token database-path')});
  assert.match(html,/role="alert"/);assert.match(html,/Records are unavailable, not empty/);
  assert.match(html,/Load the workspace before saving/);
  assert.match(html,/aria-label="Retry loading workspace records"/);
  assert.doesNotMatch(html,/private-token|database-path|Error:/);
});

test('failed refresh states records may be stale and blocks retry during another write',()=>{
  const html=render({loaded:true,failed:true,busy:true});
  assert.match(html,/Previously loaded records are retained and may be out of date/);
  assert.match(html,/<button[^>]*disabled=""/);
});

test('retry is an explicit non-submit action, never an automatic request during rendering',()=>{
  let calls=0;
  const tree=WorkspaceStatus({loading:false,loaded:false,failed:true,busy:false,onRetry:()=>calls++});
  assert.equal(calls,0);
  const button=tree.props.children.find(child=>child.type==='button');
  assert.equal(button.props.type,'button');assert.equal(button.props.disabled,false);
  button.props.onClick();assert.equal(calls,1);
});

test('workspace writes require a loaded snapshot and exclude refreshes, other writes and removal confirmation',()=>{
  const ready={loaded:true,refreshing:false,writing:false,pendingRemoval:false};
  assert.equal(canStartWorkspaceWrite(ready),true);
  for(const state of [{...ready,loaded:false},{...ready,refreshing:true},{...ready,writing:true},{...ready,pendingRemoval:true}]){
    assert.equal(canStartWorkspaceWrite(state),false);
  }
});

test('dashboard wires both create handlers to the initial-load guard and exposes static skeletons',()=>{
  const source=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.equal((source.match(/if \(!canStartWorkspaceWrite\(/g)||[]).length,2);
  assert.match(source,/const workspaceWriteBlocked = !canStartWorkspaceWrite/);
  assert.match(source,/WorkspaceStatus loading=\{refreshing\}/);
  assert.match(source,/className="workspace-skeleton-bar" aria-hidden="true"/);
  assert.match(source,/disabled=\{workspaceWriteBlocked\}/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createWorkspaceSession } from '../app/lib/workspace-session.mjs';

const deferred = () => { let resolve, reject; const promise = new Promise((a,b) => { resolve=a; reject=b; }); return { promise, resolve, reject }; };
const snapshot = { sources: [], briefings: [] };

test('workspace coalesces repeated refreshes and publishes only complete snapshots', async () => {
  const pending=deferred(), states=[]; let calls=0;
  const session=createWorkspaceSession(state=>states.push(state),async()=>{calls++;return pending.promise;});
  const run=session.load('http://api'); await session.load('http://api');
  assert.equal(calls,1); assert.deepEqual(states,[{loading:true,failed:false}]);
  pending.resolve(snapshot); await run;
  assert.deepEqual(states.at(-1),{loading:false,failed:false,snapshot});
});

test('dispose aborts outstanding reads and suppresses late success and failure', async () => {
  for (const failed of [false,true]) {
    const pending=deferred(),states=[]; let signal;
    const session=createWorkspaceSession(state=>states.push(state),async(_base,s)=>{signal=s;return pending.promise;});
    const run=session.load('http://api');session.dispose();
    assert.equal(signal.aborted,true);
    if(failed)pending.reject(new Error('private database path'));else pending.resolve(snapshot);
    await run;await session.load('http://api');
    assert.deepEqual(states,[{loading:true,failed:false}]);
  }
});

test('failed refresh publishes no partial snapshot or exception and permits explicit retry', async () => {
  const states=[];let calls=0;
  const session=createWorkspaceSession(state=>states.push(state),async()=>{
    if(++calls===1)throw new Error('private-token'); return snapshot;
  });
  await session.load('http://api');
  assert.deepEqual(states.at(-1),{loading:false,failed:true});
  await session.load('http://api');
  assert.equal(calls,2); assert.deepEqual(states.at(-1),{loading:false,failed:false,snapshot});
  assert.ok(!JSON.stringify(states).includes('private-token'));
});

test('effect replay uses a fresh owner; an obsolete completion cannot replace its snapshot', async () => {
  const old=deferred(),states=[];
  const first=createWorkspaceSession(state=>states.push(state),()=>old.promise);
  const run=first.load('http://api');first.dispose();
  const second=createWorkspaceSession(state=>states.push(state),async()=>snapshot);
  await second.load('http://api'); const count=states.length;
  old.resolve({sources:[{id:'obsolete'}],briefings:[]}); await run;
  assert.equal(states.length,count);assert.deepEqual(states.at(-1).snapshot,snapshot);
});

test('dashboard creates and disposes the read owner in its effect without cancelling writes',()=>{
  const source=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.match(source,/const session = createWorkspaceSession/);
  assert.match(source,/void session.load\(API\)/);
  assert.match(source,/session.dispose\(\)/);
  assert.match(source,/workspaceSession.current\?\.load\(API\)/);
  assert.match(source,/workspaceWriteInFlight.current\) return/);
});

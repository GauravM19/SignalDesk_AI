import test from 'node:test';
import assert from 'node:assert/strict';
import { createResearchSession } from '../app/lib/research-session.mjs';
import { readFileSync } from 'node:fs';

const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

test('research session prevents duplicate work and publishes pending then successful state', async () => {
  const states=[], pending=deferred();let calls=0;
  const session=createResearchSession(state=>states.push(state),async(q,base,context,signal)=>{
    calls++;assert.equal(q,'Question');assert.equal(context,'Context');assert.ok(signal instanceof AbortSignal);return pending.promise;
  });
  const first=session.run('Question','http://ai','Context');
  await session.run('Duplicate','http://ai');assert.equal(calls,1);assert.equal(states[0].loading,true);
  pending.resolve({answer:'Answer',label:'Unverified'});await first;
  assert.deepEqual(states.at(-1),{loading:false,answer:'Answer',label:'Unverified',error:'',notice:'',tokenUsage:null,citations:[],submission:{question:'Question',contextCharacters:7,quotesRequested:false}});
});

test('cancel aborts the browser request, keeps honest usage guidance and ignores its late answer', async () => {
  const states=[],pending=deferred();let signal;
  const session=createResearchSession(state=>states.push(state),async(q,base,context,active)=>{signal=active;return pending.promise;});
  const first=session.run('Question','http://ai','Context');session.cancel();
  assert.equal(signal.aborted,true);assert.equal(states.at(-1).loading,false);
  assert.match(states.at(-1).notice,/provider may still finish processing and use allowance/);
  assert.equal(states.at(-1).error,'');const count=states.length;
  pending.resolve({answer:'Late old answer',label:'Old'});await first;assert.equal(states.length,count);
});

test('a late cancelled request cannot overwrite a new result or release its in-flight guard', async () => {
  const states=[],first=deferred(),second=deferred();let calls=0;
  const session=createResearchSession(state=>states.push(state),()=>++calls===1?first.promise:second.promise);
  const old=session.run('First','http://ai');session.cancel();
  const current=session.run('Second','http://ai');first.reject(new Error('Old failure'));await old;
  await session.run('Duplicate second','http://ai');assert.equal(calls,2);assert.equal(states.at(-1).loading,true);
  second.resolve({answer:'New answer',label:'New'});await current;assert.equal(states.at(-1).answer,'New answer');
});

test('dispose aborts active work and suppresses all later updates and new runs', async () => {
  const states=[],pending=deferred();let signal,calls=0;
  const session=createResearchSession(state=>states.push(state),(q,base,context,active)=>{calls++;signal=active;return pending.promise;});
  const work=session.run('Question','http://ai');const count=states.length;session.dispose();
  assert.equal(signal.aborted,true);pending.resolve({answer:'Late',label:'Old'});await work;
  await session.run('After unmount','http://ai');session.cancel();assert.equal(calls,1);assert.equal(states.length,count);
});

test('session errors end pending state and permit a deliberate retry without automatic calls', async () => {
  const states=[];let calls=0;
  const session=createResearchSession(state=>states.push(state),async()=>{calls++;throw new Error('Safe local guidance');});
  session.cancel();assert.equal(states.length,0);
  await session.run('Question','http://ai');assert.equal(calls,1);assert.equal(states.at(-1).loading,false);
  assert.equal(states.at(-1).error,'Safe local guidance');await session.run('Question','http://ai');assert.equal(calls,2);
});

test('both research pages use shared lifecycle handling and expose a non-submit cancel control', () => {
  for(const path of ['../app/page.tsx','../app/dashboard/page.tsx']){
    const source=readFileSync(new URL(path,import.meta.url),'utf8');
    assert.match(source,/const research = useResearch\(\)/);
    assert.match(source,/type="button" onClick=\{\(\) => \{ research.cancel\(\)/);
    assert.match(source,/aria-label="Cancel research request"/);
    assert.match(source,/requestAnimationFrame\(\(\) => document.getElementById\('(demo-question|research-question)'\)\?\.focus\(\)\)/);
    assert.match(source,/research.notice/);
  }
  const hook=readFileSync(new URL('../app/lib/useResearch.ts',import.meta.url),'utf8');
  assert.match(hook,/session.current\?\.dispose\(\)/);
});

test('token usage belongs to its answer and is cleared on a new run, error or cancellation',async()=>{
  const usage={source:'provider',inputTokens:20,outputTokens:5,totalTokens:30};
  const states=[];let calls=0;const pending=deferred();
  const session=createResearchSession(state=>states.push(state),async()=>{
    calls++;
    if(calls===1)return {answer:'Answer',label:'Unverified',tokenUsage:usage};
    if(calls===2)throw new Error('Safe failure');
    return pending.promise;
  });
  await session.run('First','http://ai');assert.deepEqual(states.at(-1).tokenUsage,usage);
  await session.run('Second','http://ai');
  assert.equal(states.at(-2).tokenUsage,null);assert.equal(states.at(-1).tokenUsage,null);
  const work=session.run('Third','http://ai');session.cancel();
  assert.equal(states.at(-1).tokenUsage,null);const count=states.length;
  pending.resolve({answer:'Late',label:'Old',tokenUsage:usage});await work;
  assert.equal(states.length,count);assert.equal(states.at(-1).tokenUsage,null);
});




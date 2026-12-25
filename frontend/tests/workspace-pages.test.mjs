import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import next from 'next';
import {auditLinks} from './link-audit.mjs';

test('dedicated workspace routes render as real production pages with accessible navigation',{timeout:60000},async()=>{
 const app=next({dev:false,dir:process.cwd()});let server;
 try{
  await app.prepare();server=createServer(app.getRequestHandler());server.listen(0,'127.0.0.1');await once(server,'listening');
  const base=`http://127.0.0.1:${server.address().port}`;
  const response=await fetch(base+'/research');assert.equal(response.status,200);const html=await response.text();
  assert.match(html,/<title>Research \| SignalDesk AI<\/title>/);
  assert.match(html,/aria-label="Workspace pages"/);assert.match(html,/href="\/research" aria-current="page"/);
  assert.match(html,/href="#workspace-page-content"/);assert.match(html,/id="workspace-page-content" tabindex="-1"/);
  for(const [id,max] of [['page-research-question',500],['page-research-context',12000]]){
   assert.ok(html.includes(`for="${id}"`));assert.match(html,new RegExp(`<textarea[^>]*id="${id}"[^>]*maxLength="${max}"`));
  }
  assert.match(html,/not automatic retrieval/);assert.match(html,/not a saved conversation/);
  assert.doesNotMatch(html,/AI service responded|Answer copied|Sources indexed/);
  const briefingsResponse=await fetch(base+'/briefings');assert.equal(briefingsResponse.status,200);const briefings=await briefingsResponse.text();
  assert.match(briefings,/<title>Briefings \| SignalDesk AI<\/title>/);assert.match(briefings,/href="\/briefings" aria-current="page"/);
  assert.match(briefings,/Draft count is unavailable until records load/);assert.match(briefings,/Loading workspace records/);
  assert.match(briefings,/<input[^>]*id="page-briefing-title"[^>]*maxLength="200"[^>]*disabled=""/);
  assert.match(briefings,/generation, scheduling and delivery are not implemented/);
  assert.doesNotMatch(briefings,/0 draft records loaded|Your morning briefing/);
  const audit=await auditLinks(['/research','/briefings'],async path=>{const r=await fetch(base+path);return{status:r.status,html:await r.text()};});assert.deepEqual(audit.errors,[]);
 }finally{if(server){const closed=new Promise(r=>server.close(r));server.closeAllConnections();await closed;}await app.close();}
});

test('briefing page retains safe create/delete acknowledgement and refresh-gated recovery',()=>{
 const source=readFileSync(new URL('../app/briefings/BriefingWorkspace.tsx',import.meta.url),'utf8');
 for(const token of ['createWorkspaceSession(','owner.dispose()','canStartWorkspaceWrite(',
  'saveBriefing(title,topic,time,API)','deleteBriefing(draft.id,API)','pending!==draft.id||!canWrite()',
  'reviewRef.current=true','if(state.snapshot)','reviewRef.current=false',
  'e instanceof UnconfirmedWorkspaceWrite','<UnconfirmedWriteNotice','<BriefingList','useUnsavedChanges('])assert.ok(source.includes(token),token);
 assert.doesNotMatch(source,/setInterval|localStorage|sessionStorage|dangerouslySetInnerHTML/);
});

test('research page reuses tested request lifecycle, cancellation, copy and draft protection',()=>{
 const source=readFileSync(new URL('../app/research/ResearchWorkspace.tsx',import.meta.url),'utf8');
 for(const token of ['useResearch()','useUnsavedChanges(','research.run(question,AI,context,quotes)','research.cancel()',
  '<ContextCitations','<ResearchUsage','<CopyAnswer','<ResearchContextReset','if(!confirming||research.loading)return'])assert.ok(source.includes(token),token);
 assert.doesNotMatch(source,/localStorage|sessionStorage|OPENAI_API_KEY|GEMINI_API_KEY|dangerouslySetInnerHTML/);
 const css=readFileSync(new URL('../app/workspace-pages.css',import.meta.url),'utf8');
 assert.match(css,/@media\(max-width:760px\)/);assert.match(css,/minmax\(0,1fr\)/);assert.match(css,/min-height:44px/);assert.match(css,/:focus-visible/);
});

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
  const settingsResponse=await fetch(base+'/settings');assert.equal(settingsResponse.status,200);const settings=await settingsResponse.text();
  assert.match(settings,/<title>Settings (?:&amp;|&) connections \| SignalDesk AI<\/title>/);
  assert.match(settings,/href="\/settings" aria-current="page"/);assert.equal([...settings.matchAll(/aria-current="page"/g)].length,1);
  assert.match(settings,/Check Java API/);assert.match(settings,/Check AI service/);
  assert.match(settings,/This page does not save configuration or restart containers/);
  assert.match(settings,/Success is not proof of provider quota/);assert.doesNotMatch(settings,/<input|Java API responded|AI service responded/);
  const sourceResponse=await fetch(base+'/sources');assert.equal(sourceResponse.status,200);const sources=await sourceResponse.text();
  assert.match(sources,/<title>Sources \| SignalDesk AI<\/title>/);assert.match(sources,/href="\/sources" aria-current="page"/);
  assert.equal([...sources.matchAll(/aria-current="page"/g)].length,1);
  assert.match(sources,/Source count is unavailable until records load/);assert.doesNotMatch(sources,/0 source records loaded/);
  for(const [id,max] of [['page-source-name',255],['page-source-url',1000]]){
   assert.ok(sources.includes(`for="${id}"`));assert.match(sources,new RegExp(`<input[^>]*id="${id}"[^>]*maxLength="${max}"[^>]*disabled=""`));
  }
  assert.match(sources,/No background feed synchronisation is running/);assert.match(sources,/href="\/dashboard#sources"/);
  assert.match(sources,/Rename a saved source/);assert.match(sources,/name="description" content="Find, create, rename/);
  const detailResponse=await fetch(base+'/sources/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');assert.equal(detailResponse.status,200);const detail=await detailResponse.text();
  assert.match(detail,/<title>Source details \| SignalDesk AI<\/title>/);assert.match(detail,/Loading source metadata/);assert.match(detail,/Back to source library/);assert.doesNotMatch(detail,/Source metadata could not load|This source was not found/);
  assert.equal((await fetch(base+'/sources/not-a-uuid')).status,404);
  const browseResponse=await fetch(base+'/sources/browse');assert.equal(browseResponse.status,200);const browse=await browseResponse.text();
  assert.match(browse,/<title>Browse sources \| SignalDesk AI<\/title>/);assert.match(browse,/Loading a source metadata page/);assert.match(browse,/browser is read-only/);assert.doesNotMatch(browse,/0 metadata records loaded/);
  const audit=await auditLinks(['/sources','/research','/briefings','/settings'],async path=>{const r=await fetch(base+path);return{status:r.status,html:await r.text()};});assert.deepEqual(audit.errors,[]);
 }finally{if(server){const closed=new Promise(r=>server.close(r));server.closeAllConnections();await closed;}await app.close();}
});

test('source page reuses acknowledgement, single-writer guards and refresh-gated uncertainty recovery',()=>{
 const source=readFileSync(new URL('../app/sources/SourceWorkspace.tsx',import.meta.url),'utf8');
 for(const token of ['createReadSession<SavedSource[]>(','fetchSources(base,undefined,signal)','owner.dispose()','canStartWorkspaceWrite(',
  'saveSource(name,url,API)','deleteSource(source.id,API)','pending!==source.id||!acknowledged||!canWrite()',
  'reviewRef.current=true','if(state.snapshot)','reviewRef.current=false','e instanceof UnconfirmedWorkspaceWrite',
  '<UnconfirmedWriteNotice','<SearchableSourceList','removalAcknowledged={acknowledged}',
  '<SourceRenameForm','canStart={()=>!pending&&canWrite()}','active.current=busy','useUnsavedChanges(',
  "setPending('');setAcknowledged(false)",'if(active.current||readLoading.current||pending)return',
 ])assert.ok(source.includes(token),token);
 assert.doesNotMatch(source,/setInterval|localStorage|sessionStorage|dangerouslySetInnerHTML|OPENAI_API_KEY|GEMINI_API_KEY/);
 assert.match(source,/loaded&&failed/);assert.match(source,/if\(!alive.current\)return/);
 const shell=readFileSync(new URL('../app/components/WorkspacePageShell.tsx',import.meta.url),'utf8');
 assert.match(shell,/\['\/sources','Sources'\]/);
 const nav=readFileSync(new URL('../app/components/WorkspaceNavigation.tsx',import.meta.url),'utf8');
 assert.match(nav,/href="\/sources"/);
});

test('settings route wires public destinations only and provides no browser key storage or fake saves',()=>{
 const source=readFileSync(new URL('../app/settings/page.tsx',import.meta.url),'utf8');
 assert.match(source,/<APIStatusCheck base=\{API\}/);assert.match(source,/<AIStatusCheck base=\{AI\}/);
 assert.deepEqual([...source.matchAll(/process\.env\.([A-Z_]+)/g)].map(m=>m[1]),['NEXT_PUBLIC_API_URL','NEXT_PUBLIC_AI_URL']);
 assert.doesNotMatch(source,/localStorage|sessionStorage|API_KEY|<input|onSubmit|setInterval/);
});

test('briefing page retains safe create/delete acknowledgement and refresh-gated recovery',()=>{
 const source=readFileSync(new URL('../app/briefings/BriefingWorkspace.tsx',import.meta.url),'utf8');
 for(const token of ['createReadSession<DraftBriefing[]>(','fetchBriefings(base,undefined,signal)','owner.dispose()','canStartWorkspaceWrite(',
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

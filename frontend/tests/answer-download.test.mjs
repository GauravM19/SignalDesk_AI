import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareResearchDownload,downloadResearchAnswer,requestBrowserDownload} from '../app/lib/answer-download.mjs';
import {formatResearchCopy} from '../app/lib/copy-answer.mjs';
const label='AI response — quotes matched; claim support unverified';
const quotes=[{id:'P1',quote:'Support responds within two working days.'}];

test('download preserves Unicode, answer status and validated quotes in a plain-text descriptor',()=>{
 const answer='Café support: two working days.\nReview the evidence.';
 const file=prepareResearchDownload(answer,label,[{...quotes[0],url:'https://invented.invalid',privateValue:'must-not-export'}]);
 assert.deepEqual(file,{filename:'signaldesk-research-answer.txt',mimeType:'text/plain;charset=utf-8',text:formatResearchCopy(answer,label,quotes)});
 assert.match(file.text,/claim support unverified/);assert.match(file.text,/No source URL was fetched or verified/);assert.doesNotMatch(file.text,/invented.invalid|must-not-export/);
});
test('download rejects invalid references, missing status and oversized content before platform access',async()=>{
 for(const [answer,status,refs] of [['Answer',label,[]],['Answer','',[]],['',label,quotes],['x'.repeat(16001),'Demo',[]],['Answer','x'.repeat(501),[]],['Answer',label,[{id:'P11',quote:quotes[0].quote}]]]){
  await assert.rejects(downloadResearchAnswer(answer,status,refs,()=>assert.fail('must not dispatch')));
 }
 assert.equal(prepareResearchDownload('x'.repeat(16000),'Demo').text.length,16006);
});
test('download waits for the platform request and never retries private platform failures',async()=>{
 let resolve,calls=0,finished=false;
 const run=downloadResearchAnswer('Answer','Demo',[],file=>{calls++;assert.match(file.text,/Demo\n\nAnswer/);return new Promise(r=>resolve=r);}).then(()=>finished=true);
 await Promise.resolve();assert.equal(finished,false);resolve();await run;assert.equal(calls,1);
 await assert.rejects(downloadResearchAnswer('Answer','Demo',[],()=>{calls++;throw Error('private platform detail');}),e=>{assert.match(e.message,/Check your downloads/);assert.doesNotMatch(e.message,/private platform detail/);return true;});assert.equal(calls,2);
});
function platform(throwAt){
 const calls=[],link={href:'',download:'',hidden:false,click(){calls.push('click');if(throwAt==='click')throw Error('private click detail');},remove(){calls.push('remove');}};
 let cleanup;
 return {calls,link,cleanup:()=>cleanup(),p:{
  makeBlob:(text,type)=>{calls.push(['blob',text,type]);return 'blob-fixture';},makeURL:blob=>{assert.equal(blob,'blob-fixture');calls.push('url');return 'blob:local-fixture';},
  revokeURL:url=>calls.push(['revoke',url]),makeLink:()=>{if(throwAt==='link')throw Error('private link detail');return link;},attach:node=>{assert.equal(node,link);calls.push('attach');},
  later:fn=>{cleanup=fn;calls.push('schedule');if(throwAt==='schedule')throw Error('private timer detail');}
 }};
}
test('native dispatch uses a local blob URL, a fixed text filename and deferred URL cleanup',()=>{
 const fixture=platform(),file=prepareResearchDownload('<script>literal text</script>','Demo');requestBrowserDownload(file,fixture.p);
 assert.equal(fixture.link.href,'blob:local-fixture');assert.equal(fixture.link.download,'signaldesk-research-answer.txt');assert.equal(fixture.link.hidden,true);
 assert.equal(fixture.calls.filter(x=>x==='click').length,1);assert.ok(fixture.calls.includes('remove'));assert.ok(fixture.calls.includes('schedule'));
 assert.ok(!fixture.calls.some(x=>Array.isArray(x)&&x[0]==='revoke'));fixture.cleanup();assert.deepEqual(fixture.calls.at(-1),['revoke','blob:local-fixture']);
});
test('failed DOM dispatch still removes a link where present and releases the blob URL',()=>{
 for(const stage of ['link','click','schedule']){
  const fixture=platform(stage);assert.throws(()=>requestBrowserDownload(prepareResearchDownload('Answer','Demo'),fixture.p));
  if(stage!=='link')assert.ok(fixture.calls.includes('remove'));
  if(stage!=='schedule')fixture.cleanup();
  assert.ok(fixture.calls.some(x=>Array.isArray(x)&&x[0]==='revoke'));
 }
});
test('download UI is explicit, mutually exclusive with copy and honest about browser dispatch',()=>{
 const source=readFileSync(new URL('../app/components/CopyAnswer.tsx',import.meta.url),'utf8');
 assert.match(source,/onClick=\{download\}/);assert.match(source,/await downloadResearchAnswer\(answer,label,citations\)/);
 assert.equal((source.match(/if \(inFlight.current\) return/g)||[]).length,2);assert.match(source,/disabled=\{copying\|\|downloading\}/);
 assert.match(source,/Download requested\. Check your browser downloads/);assert.doesNotMatch(source,/useEffect|fetch\(|localStorage|saved successfully/);
 const css=readFileSync(new URL('../app/mobile-usability.css',import.meta.url),'utf8');assert.match(css,/\.answer-copy \{[^}]*flex-wrap: wrap/);
});

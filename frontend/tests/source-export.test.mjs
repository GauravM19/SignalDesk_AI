import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareSourceExport,downloadSourceExport} from '../app/lib/source-export.mjs';
const source={id:'12345678-1234-1234-1234-123456789abc',name:'Technology, "Europe"\nweekly',type:'RSS',url:'https://example.org/feed.xml',status:'READY'};

test('source CSV exports fixed known columns, quoted delimiters and Unicode, without hidden content',()=>{
 const snapshot=[{...source,name:source.name+' — भारत 🧭',text:'hidden saved text',apiKey:'hidden credential',summary:'hidden summary'}];
 const before=JSON.stringify(snapshot),file=prepareSourceExport(snapshot);
 assert.equal(file.filename,'signaldesk-sources-snapshot.csv');assert.equal(file.mimeType,'text/csv;charset=utf-8');
 assert.equal(file.text,'\uFEFF"id","name","type","url","metadata_status"\r\n"'+source.id+'","Technology, ""Europe""\nweekly — भारत 🧭","RSS","https://example.org/feed.xml","READY"\r\n');
 assert.doesNotMatch(file.text,/hidden|apiKey|summary/);assert.equal(JSON.stringify(snapshot),before);
});

test('formula-like cells receive an apostrophe even after whitespace; CSV quoting alone is not treated as protection',()=>{
 for(const name of ['=1+1','+SUM(1,2)','-1+2','@SUM(1,2)',' \t=1+1','\uFEFF=1+1','\tordinary','\rordinary','\nordinary']){
  const file=prepareSourceExport([{...source,name}]);
  assert.ok(file.text.includes(',"\''+name.replaceAll('"','""')+'",'));
 }
 for(const name of ['Plain name','  Ordinary text','東京'])assert.ok(prepareSourceExport([{...source,name}]).text.includes(',"'+name+'",'));
});

test('unloaded, duplicate and malformed source snapshots are rejected without a partial file',()=>{
 for(const value of [null,{},'records',Array(5001).fill(source),[source,source],[source,{...source,id:source.id.toUpperCase()}]])
  assert.throws(()=>prepareSourceExport(value),/snapshot|exported/);
 for(const change of [{id:source.id+'\n'},{name:''},{name:'x'.repeat(256)},{url:'javascript:alert(1)'},{url:'https://user:password@example.org/feed'},
  {url:'https://example.org/feed#fragment'},{url:'https://example.org:0/feed'},{type:5},{status:'x'.repeat(21)}])
  assert.throws(()=>prepareSourceExport([{...source,...change}]),/snapshot/);
});

test('an empty confirmed snapshot produces headers only, not invented rows',()=>{
 assert.equal(prepareSourceExport([]).text,'\uFEFF"id","name","type","url","metadata_status"\r\n');
});

test('UTF-8 byte bound rejects a large export before download dispatch rather than truncating records',async()=>{
 const rows=Array.from({length:4000},(_,i)=>({...source,id:'00000000-0000-0000-0000-'+String(i).padStart(12,'0'),name:'界'.repeat(255)}));
 let calls=0;await assert.rejects(downloadSourceExport(rows,()=>{calls++;}),/2 MiB/);assert.equal(calls,0);
});

test('one explicit download awaits dispatch; failures stay generic and never automatically retry',async()=>{
 let calls=0,release;const pending=downloadSourceExport([source],file=>{calls++;assert.equal(file.filename,'signaldesk-sources-snapshot.csv');return new Promise(resolve=>{release=resolve;});});
 let completed=false;pending.then(()=>{completed=true;});await Promise.resolve();assert.equal(completed,false);release();await pending;assert.equal(calls,1);
 calls=0;await assert.rejects(downloadSourceExport([source],()=>{calls++;throw new Error('private browser diagnostic');}),error=>{
  assert.match(error.message,/Check your downloads/);assert.doesNotMatch(error.message,/private browser/);return true;
 });assert.equal(calls,1);
 await assert.rejects(downloadSourceExport([source],null),/Could not confirm/);
});

test('source export is explicit, single-flight and disabled for unavailable, stale or pending-write snapshots',()=>{
 const ui=readFileSync(new URL('../app/components/SourceExport.tsx',import.meta.url),'utf8');
 for(const token of ['if(disabled||active.current)return','active.current=true','await downloadSourceExport(sources)',
  'type="button"','disabled={disabled||busy}','role="status"','role="alert"','not just search matches','Not a database backup'])assert.ok(ui.includes(token),token);
 assert.doesNotMatch(ui,/fetch\(|setInterval|useEffect|localStorage|sessionStorage/);
 const page=readFileSync(new URL('../app/sources/SourceWorkspace.tsx',import.meta.url),'utf8');
 assert.match(page,/<SourceExport sources=\{sources\} disabled=\{blocked\|\|failed\|\|Boolean\(pending\)\}/);
});

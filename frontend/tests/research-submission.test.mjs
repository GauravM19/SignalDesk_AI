import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {readFileSync} from 'node:fs';
import {describeResearchSubmission,readResearchSubmission} from '../app/lib/research-submission.mjs';
import {createResearchSession,initialResearchState} from '../app/lib/research-session.mjs';
import {ResearchSubmission} from '../app/components/ResearchSubmission.mjs';

test('request summaries trim exactly as the wire request does and retain no full context or destinations',()=>{
 const summary=describeResearchSubmission('  Support response time? \n','  private context 🧭 \n',true);
 assert.deepEqual(summary,{question:'Support response time?',contextCharacters:'private context 🧭'.length,quotesRequested:true});
 assert.equal(Object.isFrozen(summary),true);assert.doesNotMatch(JSON.stringify(summary),/private context|baseUrl|apiKey/);
 const projected=readResearchSubmission({...summary,context:'must not retain',apiKey:'must not retain'});assert.deepEqual(projected,summary);
 assert.deepEqual(describeResearchSubmission('Question','  ',false),{question:'Question',contextCharacters:0,quotesRequested:false});
});
test('invalid request summaries cannot fabricate a completed-request record',()=>{
 for(const args of [[null,'',false],['ab','',false],['x'.repeat(501),'',false],['Question',null,false],['Question','x'.repeat(12001),false],['Question','','yes']])
  assert.equal(describeResearchSubmission(...args),null);
 for(const value of [null,{}, {question:' Question ',contextCharacters:0,quotesRequested:false},
  {question:'Question',contextCharacters:-1,quotesRequested:false},{question:'Question',contextCharacters:0.5,quotesRequested:false},
  {question:'Question',contextCharacters:12001,quotesRequested:false},{question:'Question',contextCharacters:0,quotesRequested:'yes'}])assert.equal(readResearchSubmission(value),null);
 assert.equal(describeResearchSubmission('x'.repeat(500),'界'.repeat(12000),true).contextCharacters,12000);
});
test('submission identity comes from the accepted request, not a duplicate click or provider-authored metadata',async()=>{
 const states=[];let resolve,calls=0;
 const session=createResearchSession(s=>states.push(s),()=>{calls++;return new Promise(r=>resolve=r);});
 const run=session.run('  Original question  ','http://ai',' context ',true);
 await session.run('Different question','http://ai','other',false);assert.equal(calls,1);assert.equal(states.at(-1).submission,null);
 resolve({answer:'Answer',label:'Unverified',submission:{question:'Forged provider question',contextCharacters:0,quotesRequested:false}});await run;
 assert.deepEqual(states.at(-1).submission,{question:'Original question',contextCharacters:7,quotesRequested:true});session.dispose();
});
test('new requests, errors and cancellation clear submission metadata and obsolete answers cannot restore it',async()=>{
 const states=[];let calls=0,resolve;
 const session=createResearchSession(s=>states.push(s),async()=>{if(++calls===1)return {answer:'Answer',label:'Unverified'};if(calls===2)throw Error('Safe failure');return new Promise(r=>resolve=r);});
 assert.equal(initialResearchState.submission,null);
 await session.run('First question','', 'Original context');assert.equal(states.at(-1).submission.question,'First question');
 await session.run('Second question','');assert.equal(states.at(-2).submission,null);assert.equal(states.at(-1).submission,null);
 const run=session.run('Third question','');session.cancel();assert.equal(states.at(-1).submission,null);const count=states.length;
 resolve({answer:'Obsolete',label:'Old'});await run;assert.equal(states.length,count);session.dispose();
});
test('the original answer metadata survives local input edits and a later answer gets its own request record',async()=>{
 let question='First question',context='First context';const states=[];
 const session=createResearchSession(s=>states.push(s),async()=>({answer:'Answer',label:'Unverified'}));
 await session.run(question,'',context,true);const first=states.at(-1).submission;
 question='Changed question';context='';assert.equal(first.question,'First question');assert.equal(first.contextCharacters,13);
 await session.run(question,'',context,false);assert.deepEqual(states.at(-1).submission,{question:'Changed question',contextCharacters:0,quotesRequested:false});
 assert.equal(first.question,'First question');session.dispose();
});
test('rendered request metadata escapes questions, distinguishes no context and never claims evidence verification',()=>{
 const html=renderToStaticMarkup(createElement(ResearchSubmission,{submission:describeResearchSubmission('<img src=x onerror=alert(1)>','Context',true)}));
 assert.doesNotMatch(html,/<img/);assert.match(html,/&lt;img/);assert.match(html,/Answered question/);assert.match(html,/7 characters after trimming/);
 assert.match(html,/Exact quotes requested: yes/);assert.match(html,/not proof of verified evidence/);assert.match(html,/Editing or clearing the form does not update this answer/);
 const empty=renderToStaticMarkup(createElement(ResearchSubmission,{submission:describeResearchSubmission('Question','',false)}));assert.match(empty,/No source context was supplied/);assert.match(empty,/requested: no/);
 assert.equal(renderToStaticMarkup(createElement(ResearchSubmission,{submission:null})),'');
});
test('all three research surfaces display session-bound metadata rather than current editable fields',()=>{
 for(const path of ['../app/page.tsx','../app/dashboard/page.tsx','../app/research/ResearchWorkspace.tsx']){
  const page=readFileSync(new URL(path,import.meta.url),'utf8');assert.match(page,/<ResearchSubmission submission=\{research.submission\}/);
  assert.doesNotMatch(page,/<ResearchSubmission[^>]*(question|context)=/);
 }
 const component=readFileSync(new URL('../app/components/ResearchSubmission.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(component,/fetch\(|localStorage|sessionStorage|dangerouslySetInnerHTML/);
 const css=readFileSync(new URL('../app/research-submission.css',import.meta.url),'utf8');assert.match(css,/overflow-wrap:anywhere/);assert.match(css,/white-space:pre-wrap/);
});

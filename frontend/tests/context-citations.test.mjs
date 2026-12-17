import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { readContextCitations } from '../app/lib/context-citations.mjs';
import { ContextCitations } from '../app/components/ContextCitations.mjs';
import { requestResearch } from '../app/lib/research-request.mjs';
import { createResearchSession } from '../app/lib/research-session.mjs';
const context='The support team responds within two working days.';
const citations=[{id:'P1',quote:context}];
const payload={answer:'Two working days.',mode:'gemini',contextProvided:true,grounded:false,citationVerification:'verbatim_only',citations};

test('client checks exact quote and passage ID rather than trusting a provider flag',()=>{
 assert.deepEqual(readContextCitations(citations,context),citations);
 for(const bad of [null,{},[{id:'P2',quote:context}],[{id:'P1',quote:context.replace('two','one')}],
  [citations[0],citations[0]],Array(4).fill(citations[0]),[{id:'P1',quote:'x'.repeat(401)}]]) {
  assert.equal(readContextCitations(bad,context),null);
 }
 const unicode='😀'.repeat(1200)+context;
 assert.deepEqual(readContextCitations([{id:'P2',quote:context}],unicode),[{id:'P2',quote:context}]);
 assert.equal(readContextCitations([{id:'P1',quote:context}],unicode),null);
});

test('quoted research is explicit opt-in and remains unverified, with no URL metadata forwarded',async()=>{
 const result=await requestResearch('What is the target?','http://ai',async(_url,options)=>{
  assert.deepEqual(JSON.parse(options.body),{question:'What is the target?',context,citationMode:'quotes'});
  return Response.json({...payload,citations:[{...citations[0],url:'https://invented.invalid',title:'Invented title'}]});
 },context,undefined,true);
 assert.deepEqual(result.citations,citations);assert.match(result.label,/claim support unverified/);
 const legacy=await requestResearch('Question','http://ai',async(_url,options)=>{
  assert.equal(JSON.parse(options.body).citationMode,undefined);return Response.json(payload);
 },context);
 assert.equal(legacy.citations,undefined);assert.match(legacy.label,/not been verified/);
});

test('invalid or missing citations never become a displayed cited answer; missing evidence and demos remain honest',async()=>{
 for(const extra of [{citationVerification:undefined},{contextProvided:false},{citations:[]},
  {citations:[{id:'P2',quote:context}]},{citations:[{id:'P1',quote:'Invented provider evidence.'}]}]){
  await assert.rejects(requestResearch('Question','http://ai',async()=>Response.json({...payload,...extra}),context,undefined,true),/invalid context citations/);
 }
 for(const extra of [{mode:'demo',citations:[]},{status:'insufficient_evidence',citations:[]}]){
  const result=await requestResearch('Question','http://ai',async()=>Response.json({...payload,...extra}),context,undefined,true);
  assert.equal(result.citations,undefined);assert.match(result.label,/Demo|Insufficient evidence/);
 }
});

test('citation cards use plain escaped text, no fabricated links and a clear submitted-text limitation',()=>{
 const html=renderToStaticMarkup(createElement(ContextCitations,{citations:[{id:'P1',quote:'<script>alert("unsafe")</script>',url:'javascript:alert(1)'}]}));
 assert.match(html,/aria-label="Verbatim excerpts from pasted context"/);
 assert.match(html,/matched the text submitted for this answer/);
 assert.match(html,/does not verify/);assert.match(html,/No saved source was fetched/);
 assert.match(html,/&lt;script&gt;/);assert.doesNotMatch(html,/<script>|<a |javascript:/);
 assert.equal(renderToStaticMarkup(createElement(ContextCitations,{citations:[]})),'');
 assert.equal(renderToStaticMarkup(createElement(ContextCitations,{citations:[{}]})),'');
});

test('a model-generated citation abstention preserves reported usage instead of implying no tokens were consumed',async()=>{
 const tokenUsage={source:'provider',inputTokens:20,outputTokens:5,totalTokens:25};
 const result=await requestResearch('Question','http://ai',async()=>Response.json({...payload,
  status:'insufficient_evidence',citations:[],tokenUsage}),context,undefined,true);
 assert.deepEqual(result.tokenUsage,tokenUsage);assert.equal(result.citations,undefined);
 assert.match(result.label,/no cited answer/);
});

test('a new or cancelled research request cannot retain citations from an old answer',async()=>{
 const states=[];let resolve,calls=0;
 const session=createResearchSession(state=>states.push(state),async(q,base,text,signal,quotes)=>{
  calls++;assert.equal(quotes,true);if(calls===1)return {answer:'Answer',label:'Unverified',citations};
  return new Promise(r=>{resolve=r;});
 });
 await session.run('Question','http://ai',context,true);assert.deepEqual(states.at(-1).citations,citations);
 const run=session.run('Next question','http://ai',context,true);assert.deepEqual(states.at(-1).citations,[]);
 session.cancel();const count=states.length;
 resolve({answer:'Late',label:'Old',citations});await run;
 assert.equal(states.length,count);assert.deepEqual(states.at(-1).citations,[]);
});

test('dashboard exposes a labelled, opt-in control and the shared quote renderer',()=>{
 const source=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
 assert.match(source,/useState\(false\)/);
 assert.match(source,/id="require-context-quotes" type="checkbox"/);
 assert.match(source,/aria-describedby="context-quotes-help"/);
 assert.match(source,/research.run\(question, AI, context, citationMode\)/);
 assert.match(source,/<ContextCitations citations=\{research.citations\}/);
});

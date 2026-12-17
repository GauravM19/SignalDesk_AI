import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);require('tsx/cjs');
const {contextPassages,verifyContextCitations}=require('./src/context-citations.ts');
const context='The support team responds within two working days.';
const good={answer:'The target is two working days.',citations:[{id:'P1',quote:context}]};

test('context chunks are bounded, deterministic and preserve Unicode without surrogate splitting',()=>{
 const text='😀'.repeat(601)+'x'.repeat(10798);
 const passages=contextPassages(text);
 assert.equal(passages.map(p=>p.text).join(''),text);assert.ok(passages.length<=10);
 assert.ok(passages.every(p=>Array.from(p.text).length<=1200));
 assert.equal(passages[0].id,'P1');assert.equal(passages.at(-1).id,'P'+passages.length);
 assert.throws(()=>contextPassages(' '));assert.throws(()=>contextPassages('x'.repeat(12001)));
});

test('valid references retain exact quotes without claiming semantic grounding or adding source URLs',()=>{
 const result=verifyContextCitations(JSON.stringify(good),contextPassages(context));
 assert.deepEqual(result,{...good,citationVerification:'verbatim_only'});
 assert.equal(result.grounded,undefined);assert.equal(result.citations[0].url,undefined);
});

test('empty citations abstain instead of returning an unsupported generated answer',()=>{
 const result=verifyContextCitations(JSON.stringify({answer:'Unsubstantiated claim',citations:[]}),contextPassages(context));
 assert.equal(result.status,'insufficient_evidence');assert.ok(!result.answer.includes('Unsubstantiated'));
});

test('invented IDs, altered quotes, wrong passages, duplicate IDs and hidden metadata are rejected',()=>{
 const passages=contextPassages(context+'x'.repeat(1200));
 for(const citations of [
  [{id:'P99',quote:context}],[{id:'P2',quote:context}],
  [{id:'P1',quote:'The support team responds within one working day.'}],
  [good.citations[0],good.citations[0]],
  [{...good.citations[0],url:'https://invented.invalid'}],
  [{id:'P1',quote:'  '}],[{id:'P1',quote:'x'.repeat(401)}]
 ])assert.throws(()=>verifyContextCitations(JSON.stringify({answer:'Answer',citations}),passages),e=>e.kind==='output');
});

test('malformed envelopes, markdown, blank answers and excess references fail with controlled diagnostics',()=>{
 for(const value of ['private-key raw provider text','{}','null','[]','```json\n'+JSON.stringify(good)+'\n```',
  JSON.stringify({...good,answer:''}),JSON.stringify({...good,grounded:true}),
  JSON.stringify({...good,citations:Array(4).fill(good.citations[0])})]){
  assert.throws(()=>verifyContextCitations(value,contextPassages(context)),e=>e.kind==='output'&&!e.message.includes('private-key'));
 }
});

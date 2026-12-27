import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { readTokenUsage } from '../app/lib/token-usage.mjs';
import { requestResearch } from '../app/lib/research-request.mjs';
import { ResearchUsage } from '../app/components/ResearchUsage.mjs';

const usage={source:'provider',inputTokens:20,outputTokens:5,totalTokens:30};
const response=(extra={})=>Response.json({answer:'Two days.',mode:'gemini',contextProvided:true,tokenUsage:usage,...extra});

test('token counts preserve provider totals, discard arbitrary metadata and accept explicit zero',()=>{
  assert.deepEqual(readTokenUsage({...usage,privateValue:'fake-secret'}),usage);
  assert.deepEqual(readTokenUsage({source:'provider',inputTokens:0,outputTokens:0,totalTokens:0}),
    {source:'provider',inputTokens:0,outputTokens:0,totalTokens:0});
});

test('missing, estimated, inconsistent or malformed counts remain unavailable',()=>{
  for(const value of [undefined,null,[],{}, {...usage,source:'estimated'}, {...usage,totalTokens:24}]) {
    assert.equal(readTokenUsage(value),null);
  }
  for(const field of ['inputTokens','outputTokens','totalTokens']) {
    for(const bad of [undefined,null,'20',-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1]) {
      assert.equal(readTokenUsage({...usage,[field]:bad}),null);
    }
  }
});

test('research passes through counts only for a live, context-bearing answer',async()=>{
  for(const mode of ['gemini','openai']) {
    const result=await requestResearch('Question','http://ai',async()=>response({mode}),'Sample context');
    assert.deepEqual(result.tokenUsage,usage);assert.match(result.label,/not been verified/);
  }
  for(const extra of [{mode:'demo'},{status:'insufficient_evidence',contextProvided:false},
    {contextProvided:false},{tokenUsage:undefined},{tokenUsage:{...usage,totalTokens:'30'}}]) {
    const result=await requestResearch('Question','http://ai',async()=>response(extra));
    assert.equal(result.answer,'Two days.');assert.equal(result.tokenUsage,undefined);
  }
  await assert.rejects(requestResearch('Question','http://ai',async()=>response({mode:'unknown'})),/invalid response/);
});

test('usage display explains its limits without claiming a bill, budget or verified grounding',()=>{
  const html=renderToStaticMarkup(createElement(ResearchUsage,{usage:{...usage,privateValue:'fake-secret'}}));
  assert.match(html,/input: 20; output: 5; total: 30/);
  assert.match(html,/not your remaining quota or bill/);
  assert.match(html,/thinking or other tokens/);
  assert.doesNotMatch(html,/fake-secret|grounded|free tokens remaining/);
  const unknown=renderToStaticMarkup(createElement(ResearchUsage,{usage:{...usage,totalTokens:'30'}}));
  assert.match(unknown,/unavailable/);assert.match(unknown,/do not mean zero usage/);
  assert.doesNotMatch(unknown,/input:|total:/);
});

test('both answer views use the shared usage display without putting secrets in client configuration',()=>{
  for(const path of ['../app/page.tsx','../app/dashboard/page.tsx']) {
    const source=readFileSync(new URL(path,import.meta.url),'utf8');
    assert.match(source,/<ResearchUsage usage=\{research.tokenUsage\} \/>/);
    assert.doesNotMatch(source,/NEXT_PUBLIC_\w*API_KEY/);
  }
});



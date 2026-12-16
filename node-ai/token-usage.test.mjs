import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
require('tsx/cjs');
const { tokenUsageFromCounts, geminiTokenUsage, researchTokenUsage } = require('./src/token-usage.ts');

const expected = { source:'provider', inputTokens:20, outputTokens:5, totalTokens:30 };

test('provider usage preserves explicit counts including a total with additional thinking tokens',()=>{
  assert.deepEqual(tokenUsageFromCounts(20,5,30),expected);
  assert.deepEqual(tokenUsageFromCounts(0,0,0),{source:'provider',inputTokens:0,outputTokens:0,totalTokens:0});
});

test('invalid or incomplete counts are omitted rather than coerced, summed or defaulted',()=>{
  for(const bad of [undefined,null,'20',-1,1.5,NaN,Infinity,Number.MAX_SAFE_INTEGER+1,{},[]]) {
    assert.equal(tokenUsageFromCounts(bad,5,30),undefined);
    assert.equal(tokenUsageFromCounts(20,bad,30),undefined);
    assert.equal(tokenUsageFromCounts(20,5,bad),undefined);
  }
  assert.equal(tokenUsageFromCounts(20,5,24),undefined);
  assert.equal(tokenUsageFromCounts(Number.MAX_SAFE_INTEGER,1,Number.MAX_SAFE_INTEGER),undefined);
});

test('Gemini projects raw provider fields without exposing metadata or deriving missing counts',()=>{
  assert.deepEqual(geminiTokenUsage({promptTokenCount:20,candidatesTokenCount:5,totalTokenCount:30,
    thoughtsTokenCount:5,privateValue:'fake-secret'}),expected);
  for(const value of [undefined,null,[],{},'20',{promptTokenCount:20,candidatesTokenCount:5}]) {
    assert.equal(geminiTokenUsage(value),undefined);
  }
});

test('provider-specific message extraction returns only reviewed counts and never crosses adapters',()=>{
  const message={usage_metadata:{input_tokens:20,output_tokens:5,total_tokens:30,privateValue:'fake-secret'},
    response_metadata:{signaldeskTokenUsage:{...expected,privateValue:'fake-secret'}}};
  assert.deepEqual(researchTokenUsage(message,'gemini'),expected);
  assert.deepEqual(researchTokenUsage(message,'openai'),expected);
  assert.equal(researchTokenUsage(message,'demo'),undefined);
  assert.equal(researchTokenUsage({usage_metadata:message.usage_metadata},'gemini'),undefined);
  assert.equal(researchTokenUsage({response_metadata:message.response_metadata},'openai'),undefined);
  for(const value of [undefined,null,[],{}, {response_metadata:{signaldeskTokenUsage:{...expected,source:'estimate'}}}]) {
    assert.equal(researchTokenUsage(value,'gemini'),undefined);
  }
});

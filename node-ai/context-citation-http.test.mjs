import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(provider) {
 const child=fork('-e',[`(async()=>{try {
  const assert=require('node:assert/strict'),{AIMessage}=require('@langchain/core/messages');
  const localFetch=globalThis.fetch,context='The support team responds within two working days.';
  let calls=0,output,lastRequest;
  if(process.env.AI_PROVIDER==='gemini') {
   globalThis.fetch=async(url,options)=>{
    if(String(url).startsWith('http://127.0.0.1:'))return localFetch(url,options);
    assert.equal(String(url),'https://generativelanguage.googleapis.com/v1beta/models/test-model:generateContent');
    calls++;const wire=JSON.parse(options.body);lastRequest={system:wire.systemInstruction.parts[0].text,human:wire.contents[0].parts[0].text};
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:output}]}}]});
   };
  } else {
   require('@langchain/openai').ChatOpenAI.prototype.invoke=async messages=>{
    calls++;lastRequest={system:messages[0].content,human:messages[1].content};return new AIMessage(output);
   };
  }
  const {app}=require('./src/server.ts'),server=app.listen(0,'127.0.0.1');
  await require('node:events').once(server,'listening');
  try {
   const ask=body=>fetch('http://127.0.0.1:'+server.address().port+'/ai/chat',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
   const payload={question:'What is the target?',context,citationMode:'quotes'};
   output=JSON.stringify({answer:'Two working days.',citations:[{id:'P1',quote:context}]});
   const success=await ask(payload);assert.equal(success.status,200);const data=await success.json();
   assert.equal(data.answer,'Two working days.');assert.equal(data.grounded,false);assert.equal(data.groundingStatus,'unverified');
   assert.equal(data.citationVerification,'verbatim_only');assert.deepEqual(data.citations,[{id:'P1',quote:context}]);
   assert.equal(data.citations[0].url,undefined);assert.equal(calls,1);
   assert.match(lastRequest.system,/exact, unmodified substring/);
   assert.deepEqual(JSON.parse(lastRequest.human),{question:payload.question,passages:[{id:'P1',text:context}]});
   const before=calls;
   const absent=await ask({...payload,context:''}).then(r=>r.json());assert.equal(absent.status,'insufficient_evidence');assert.equal(calls,before);
   assert.equal((await ask({...payload,citationMode:true})).status,400);assert.equal(calls,before);
   for(const bad of ['fake-private-upstream text',JSON.stringify({answer:'Unsupported',citations:[{id:'P1',quote:'The support team responds within one working day.'}]}),
    JSON.stringify({answer:'Unsupported',citations:[{id:'P99',quote:context}]})]){
    output=bad;const response=await ask(payload);assert.equal(response.status,502);const body=await response.json();
    assert.equal(body.code,'AI_PROVIDER_OUTPUT_UNUSABLE');assert.equal(body.answer,undefined);assert.ok(!JSON.stringify(body).includes('fake-private'));
   }
   output=JSON.stringify({answer:'Unsupported claim',citations:[]});
   const abstain=await ask(payload).then(r=>r.json());assert.equal(abstain.status,'insufficient_evidence');assert.ok(!abstain.answer.includes('Unsupported'));
   output='Ordinary plain answer';const legacy=await ask({question:payload.question,context}).then(r=>r.json());
   assert.equal(legacy.answer,output);assert.deepEqual(legacy.citations,[]);assert.equal(legacy.citationVerification,undefined);
  } finally{server.close();}
  process.send({ok:true});
 }catch(error){process.send({ok:false,error:error.message});}})();`],{
  cwd:new URL('.',import.meta.url),execArgv:['--import','tsx'],
  env:{...process.env,NODE_ENV:'test',AI_PROVIDER:provider,GEMINI_API_KEY:'fake-key',GEMINI_MODEL:'test-model',OPENAI_API_KEY:'fake-key',AI_REQUESTS_PER_MINUTE:'1000'},
  stdio:['ignore','inherit','inherit','ipc']
 });
 const exited=once(child,'exit');
 try {const [result]=await once(child,'message',{signal:AbortSignal.timeout(15000)});assert.equal(result.ok,true,result.error);}
 finally {if(child.exitCode===null)child.kill();await exited;}
}
for(const provider of ['gemini','openai'])test(provider+' citation HTTP flow validates exact quotes, safely abstains and preserves legacy mode',()=>isolated(provider));

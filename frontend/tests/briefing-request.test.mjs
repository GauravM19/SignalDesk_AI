import test from 'node:test';
import assert from 'node:assert/strict';
import {saveBriefing} from '../app/lib/briefing-request.mjs';

const draft={id:'73da3ca2-38d3-433e-85c5-a1ede7528df3',title:'Daily',topic:'AI',summary:'Saved configuration.',deliveryTime:'08:30',createdAt:'2026-12-10T06:00:00Z',status:'DRAFT',generatedAt:null};

test('briefing save validates title, topic and HH:mm before requesting',async()=>{
  for(const args of [[' ','AI','08:30'],['Daily',' ','08:30'],['x'.repeat(201),'AI','08:30'],['Daily','AI','24:00'],['Daily','AI','8am'],[42,'AI','08:30']]) {
    await assert.rejects(saveBriefing(...args,'http://api',()=>assert.fail('Must not fetch')));
  }
});

test('briefing save sends one trimmed draft request with a deadline',async()=>{
  let calls=0;
  const result=await saveBriefing(' Daily ',' AI ','08:30','http://api/',async(url,options)=>{
    calls++;assert.equal(url,'http://api/api/briefings');assert.equal(options.method,'POST');
    assert.deepEqual(JSON.parse(options.body),{title:'Daily',topic:'AI',time:'08:30'});
    assert.ok(options.signal instanceof AbortSignal);
    return Response.json(draft,{status:201});
  });
  assert.equal(calls,1);assert.deepEqual(result,draft);
});

test('briefing save preserves uncertainty after network failures and does not retry',async()=>{
  let calls=0;
  await assert.rejects(saveBriefing('Daily','AI','08:30','http://api',async()=>{calls++;throw Error('private transport detail');}),/Refresh.*duplicate/);
  assert.equal(calls,1);
});

test('briefing save rejects failed or unexpected status codes without reflecting server details',async()=>{
  for(const status of [200,400,429,500]) {
    await assert.rejects(saveBriefing('Daily','AI','08:30','http://api',async()=>Response.json({secret:'private detail'},{status})),error=>{
      assert.doesNotMatch(error.message,/private detail/);return true;
    });
  }
});

test('briefing save rejects malformed and non-draft responses instead of inventing success',async()=>{
  await assert.rejects(saveBriefing('Daily','AI','08:30','http://api',async()=>new Response('bad',{status:201})),/unreadable/);
  for(const value of [null,{}, {...draft,id:'bad'}, {...draft,createdAt:'bad'}, {...draft,status:'READY'}, {...draft,generatedAt:'2026-12-10T06:00:00Z'}, {...draft,title:'Another draft'}, {...draft,deliveryTime:'09:00'}]) {
    await assert.rejects(saveBriefing('Daily','AI','08:30','http://api',async()=>Response.json(value,{status:201})),/unexpected/);
  }
});

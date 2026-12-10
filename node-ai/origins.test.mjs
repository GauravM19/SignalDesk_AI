import test from 'node:test';
import assert from 'node:assert/strict';
import { fork } from 'node:child_process';
import { once } from 'node:events';

async function isolated(script) {
  const child = fork('-e', [script], {
    cwd: new URL('.', import.meta.url), execArgv: ['--import', 'tsx'],
    env: {...process.env, NODE_ENV:'test', AI_PROVIDER:'demo', ALLOWED_ORIGINS:'https://workspace.example.test'},
    stdio:['ignore','inherit','inherit','ipc']
  });
  const exited=once(child,'exit');
  try {
    const [result]=await once(child,'message',{signal:AbortSignal.timeout(15000)});
    assert.equal(result.ok,true,result.error);
  } finally {if(child.exitCode===null)child.kill();await exited;}
}

test('origin configuration normalises explicit hosts and rejects wildcard or credential-bearing entries', async()=>{
  await isolated(`
    const assert=require('node:assert/strict'); const {readAllowedOrigins}=require('./src/origins.ts');
    try {
      assert.deepEqual(readAllowedOrigins({}),['http://localhost:3000']);
      assert.deepEqual(readAllowedOrigins({ALLOWED_ORIGINS:' https://EXAMPLE.org:443/,https://example.org,http://localhost:3001 '}),['https://example.org','http://localhost:3001']);
      for(const value of ['', '*', 'null', 'ftp://example.org', 'https://user:pass@example.org', 'https://@example.org', 'https:example.org', 'https://example.org/path', 'https://example.org?secret=1', 'https://example.org?', 'https://example.org#fragment', 'https://example.org#']) {
        assert.throws(()=>readAllowedOrigins({ALLOWED_ORIGINS:value}),/ALLOWED_ORIGINS/);
      }
      process.send({ok:true});
    }catch(e){process.send({ok:false,error:e.message});}
  `);
});

test('AI routes accept configured origins and reject untrusted origins before route execution',async()=>{
  await isolated(`
    const assert=require('node:assert/strict'); const {app}=require('./src/server.ts');
    const server=app.listen(0,'127.0.0.1',async()=>{
      try {
        const base='http://127.0.0.1:'+server.address().port;
        const allowed='https://workspace.example.test';
        const preflight=await fetch(base+'/ai/chat',{method:'OPTIONS',headers:{origin:allowed,'access-control-request-method':'POST','access-control-request-headers':'content-type'}});
        assert.equal(preflight.status,204); assert.equal(preflight.headers.get('access-control-allow-origin'),allowed);
        assert.ok(preflight.headers.get('vary').includes('Origin'));
        for(const method of ['POST','OPTIONS']) {
          const denied=await fetch(base+'/ai/chat',{method,headers:{origin:'https://untrusted.example','content-type':'application/json'},body:method==='POST'?'{}':undefined});
          assert.equal(denied.status,403); assert.equal(denied.headers.get('access-control-allow-origin'),null);
          assert.deepEqual(await denied.json(),{error:'Origin not allowed',code:'ORIGIN_NOT_ALLOWED'});
        }
        const cli=await fetch(base+'/health'); assert.equal(cli.status,200);assert.equal(cli.headers.get('access-control-allow-origin'),null);
        const response=await fetch(base+'/ai/chat',{method:'POST',headers:{origin:allowed,'content-type':'application/json'},body:JSON.stringify({question:'What changed?'})});
        assert.equal(response.status,200);assert.equal(response.headers.get('access-control-allow-origin'),allowed);
        process.send({ok:true});
      }catch(e){process.send({ok:false,error:e.message});}
      finally{server.close();}
    });
  `);
});

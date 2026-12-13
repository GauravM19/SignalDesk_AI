import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:net';
import { validatePublicOrigins } from '../scripts/public-config.mjs';

test('public origins default locally, normalise hosts and reject secrets or ambiguous URL forms', () => {
  assert.deepEqual(validatePublicOrigins({}), {NEXT_PUBLIC_API_URL:'http://localhost:8080',NEXT_PUBLIC_AI_URL:'http://localhost:4000'});
  assert.equal(validatePublicOrigins({NEXT_PUBLIC_API_URL:'https://API.example.test:443/'}).NEXT_PUBLIC_API_URL,'https://api.example.test');
  for(const value of ['', 'ftp://example.test','https:example.test','https://user:secret@example.test',
    'https://example.test/path','https://example.test?key=secret','https://example.test#',
    'https://example.test?','https://example.test:0','https://exa\nmple.test','https://example.test\\path']) {
    assert.throws(()=>validatePublicOrigins({NEXT_PUBLIC_AI_URL:value}),error=>{
      assert.match(error.message,/NEXT_PUBLIC_AI_URL must/);assert.doesNotMatch(error.message,/secret/);return true;
    });
  }
});

test('Docker and Compose pass only public origins before the standalone build', () => {
  const docker=readFileSync(new URL('../Dockerfile',import.meta.url),'utf8');
  const compose=readFileSync(new URL('../../docker-compose.yml',import.meta.url),'utf8');
  assert.match(docker,/ARG NEXT_PUBLIC_API_URL=/);assert.match(docker,/ARG NEXT_PUBLIC_AI_URL=/);
  assert.ok(docker.indexOf('ENV NEXT_PUBLIC_API_URL=')<docker.indexOf('RUN npm run build'));
  assert.match(docker,/RUN npm ci/);assert.match(docker,/FROM node:22-alpine AS runtime/);
  assert.match(docker,/COPY --from=build --chown=node:node \/app\/\.next\/standalone/);
  assert.match(docker,/USER node/);assert.match(docker,/CMD \["node","server.js"\]/);
  assert.match(compose,/context: \.\/frontend[\s\S]*args:[\s\S]*NEXT_PUBLIC_API_URL:/);
  assert.doesNotMatch(docker,/ARG (?:GEMINI|OPENAI)_API_KEY/);
});

test('actual standalone artifact serves both routes, CSS and JavaScript assets', {timeout:30000}, async () => {
  const reservation=createServer();reservation.listen(0,'127.0.0.1');await once(reservation,'listening');
  const port=reservation.address().port;await new Promise(resolve=>reservation.close(resolve));
  const child=spawn(process.execPath,['.next/standalone/server.js'],{
    cwd:process.cwd(),env:{...process.env,PORT:String(port),HOSTNAME:'127.0.0.1',NODE_ENV:'production'},stdio:['ignore','pipe','pipe']});
  const exited=once(child,'exit');let output='';
  child.stdout.on('data',chunk=>output+=chunk);child.stderr.on('data',chunk=>output+=chunk);
  const base='http://127.0.0.1:'+port;
  try {
    let home;
    for(let attempt=0;attempt<100;attempt++){
      if(child.exitCode!==null)assert.fail('Standalone server exited before becoming ready.');
      try {home=await fetch(base,{signal:AbortSignal.timeout(1000)});break;}catch{await new Promise(resolve=>setTimeout(resolve,50));}
    }
    assert.ok(home,'Standalone server did not become ready');assert.equal(home.status,200);
    const html=await home.text();assert.match(html,/SignalDesk/);
    assert.equal((await fetch(base+'/dashboard')).status,200);
    assert.equal((await fetch(base+'/unknown-page')).status,404);
    const css=html.match(/href="([^"]+\.css[^\"]*)"/)?.[1];
    const js=html.match(/src="([^"]+\.js[^\"]*)"/)?.[1];
    assert.ok(css);assert.ok(js);
    assert.match((await fetch(base+css)).headers.get('content-type'),/text\/css/);
    const script=await fetch(base+js);assert.equal(script.status,200);
    assert.match(script.headers.get('content-type'),/javascript/);
    assert.doesNotMatch(output,/does not work with.*standalone/);
  } finally {if(child.exitCode===null)child.kill('SIGTERM');await exited;}
});

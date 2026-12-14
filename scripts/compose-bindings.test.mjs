import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { validateLoopbackBindings } from './check-compose-bindings.mjs';

const expected={postgres:5432,'java-api':8080,'node-ai':4000,frontend:3000};
const fixture=()=>({services:Object.fromEntries(Object.entries(expected).map(([name,port])=>[name,{
  ports:[{host_ip:'127.0.0.1',target:port,published:String(port),protocol:'tcp'}],environment:{EXAMPLE:'private-fixture-value'}
}]))});

test('normalized Compose policy accepts exactly the four loopback TCP publications',()=>{
  assert.deepEqual(validateLoopbackBindings(fixture()),[]);
});

test('binding policy rejects wildcard, missing, remote and IPv6 public host addresses',()=>{
  for(const host of [undefined,'0.0.0.0','::','192.0.2.10']){
    const config=fixture();config.services.frontend.ports[0].host_ip=host;
    assert.ok(validateLoopbackBindings(config).length, String(host));
  }
});

test('binding policy rejects additional ports, changed ports/protocols and host-network bypasses',()=>{
  for(const mutate of [
    c=>c.services.postgres.ports.push({host_ip:'127.0.0.1',target:5433,published:'5433'}),
    c=>c.services['node-ai'].ports[0].published='4001',
    c=>c.services['java-api'].ports[0].target=8081,
    c=>c.services.frontend.ports[0].protocol='udp',
    c=>c.services.frontend.network_mode='host',
    c=>c.services.extra={ports:[{host_ip:'0.0.0.0',target:9000,published:'9000'}]}
  ]){const config=fixture();mutate(config);assert.ok(validateLoopbackBindings(config).length);}
});

test('binding policy fails closed for missing services and malformed publications',()=>{
  for(const value of [null,{}, {services:[]}, {services:{}}, {services:{frontend:{ports:['3000:3000']}}}]){
    assert.ok(validateLoopbackBindings(value).length);
  }
});

test('checked-in Compose uses only the reviewed literal loopback bindings and keeps database storage',()=>{
  const source=readFileSync(new URL('../docker-compose.yml',import.meta.url),'utf8');
  const declarations=[...source.matchAll(/^    ports: (\[[^\n]+\])$/gm)].map(match=>JSON.parse(match[1]));
  assert.equal(declarations.length,4);
  assert.deepEqual(declarations.flat().sort(),Object.values(expected).map(port=>`127.0.0.1:${port}:${port}`).sort());
  assert.doesNotMatch(source,/network_mode:\s*host/);
  assert.match(source,/signaldesk_pg:\/var\/lib\/postgresql\/data/);
  assert.match(source,/jdbc:postgresql:\/\/postgres:5432/);
});

test('CLI validates normalized JSON without printing resolved environment values',()=>{
  const script=fileURLToPath(new URL('./check-compose-bindings.mjs',import.meta.url));
  const good=spawnSync(process.execPath,[script],{input:JSON.stringify(fixture()),encoding:'utf8'});
  assert.equal(good.status,0);assert.match(good.stdout,/check passed/);
  const config=fixture();config.services.frontend.ports[0].host_ip='0.0.0.0';
  for(const input of [JSON.stringify(config),'private-fixture-value','x'.repeat(1024*1024+1)]){
    const result=spawnSync(process.execPath,[script],{input,encoding:'utf8'});
    assert.equal(result.status,1);assert.doesNotMatch(result.stdout+result.stderr,/private-fixture-value|EXAMPLE/);
  }
});

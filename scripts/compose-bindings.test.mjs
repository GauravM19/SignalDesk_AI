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

test('checked-in Compose changes only the Java host port and derives the browser build origin',()=>{
  const source=readFileSync(new URL('../docker-compose.yml',import.meta.url),'utf8');
  const declarations=[...source.matchAll(/^    ports: (\[[^\n]+\])$/gm)].map(match=>JSON.parse(match[1]));
  assert.equal(declarations.length,4);
  assert.deepEqual(declarations.flat().sort(),[
    '127.0.0.1:5432:5432','127.0.0.1:${JAVA_API_HOST_PORT:-8080}:8080',
    '127.0.0.1:4000:4000','127.0.0.1:3000:3000'
  ].sort());
  assert.match(source,/NEXT_PUBLIC_API_URL: \$\{NEXT_PUBLIC_API_URL:-http:\/\/localhost:\$\{JAVA_API_HOST_PORT:-8080\}\}/);
  assert.doesNotMatch(source,/network_mode:\s*host/);
  assert.match(source,/signaldesk_pg:\/var\/lib\/postgresql\/data/);
  assert.match(source,/jdbc:postgresql:\/\/postgres:5432/);
});

test('alternate Java host port requires an explicit matching policy and preserves container targets',()=>{
  const config=fixture();config.services['java-api'].ports[0].published='8081';
  assert.ok(validateLoopbackBindings(config).length);
  assert.deepEqual(validateLoopbackBindings(config,{javaApiHostPort:'8081'}),[]);
  config.services['java-api'].ports[0].target=8081;
  assert.ok(validateLoopbackBindings(config,{javaApiHostPort:'8081'}).length);
});

test('host-port override rejects reserved ports, ranges, invalid numbers and unsafe strings',()=>{
  for(const port of ['', '0', '80', '1023', '65536', '08081', '8081-8082', '8081/tcp',
    '127.0.0.1:8081', 'private-value', '8081\n', '3000', '4000', '5432']){
    const errors=validateLoopbackBindings(fixture(),{javaApiHostPort:port});
    assert.ok(errors.length,JSON.stringify(port));assert.doesNotMatch(errors.join(' '),/private-value/);
  }
  for(const port of ['1024','65535']){
    const config=fixture();config.services['java-api'].ports[0].published=port;
    assert.deepEqual(validateLoopbackBindings(config,{javaApiHostPort:port}),[]);
  }
});

test('derived-origin acceptance rejects stale or missing frontend build configuration',()=>{
  const config=fixture();config.services['java-api'].ports[0].published='8081';
  const options={javaApiHostPort:'8081',requireDerivedApiOrigin:true};
  assert.ok(validateLoopbackBindings(config,options).length);
  config.services.frontend.build={args:{NEXT_PUBLIC_API_URL:'http://localhost:8080'}};
  assert.ok(validateLoopbackBindings(config,options).length);
  config.services.frontend.build.args.NEXT_PUBLIC_API_URL='http://localhost:8081';
  assert.deepEqual(validateLoopbackBindings(config,options),[]);
  config.services.frontend.build.args.NEXT_PUBLIC_API_URL='https://api.example.test';
  assert.ok(validateLoopbackBindings(config,options).length);
  // Explicit deployment origins remain permitted unless the local derivation check is requested.
  assert.deepEqual(validateLoopbackBindings(config,{javaApiHostPort:'8081'}),[]);
});

test('CLI applies the configured host port and verifies the derived frontend origin without exposing input',()=>{
  const script=fileURLToPath(new URL('./check-compose-bindings.mjs',import.meta.url));
  const config=fixture();config.services['java-api'].ports[0].published='8081';
  config.services.frontend.build={args:{NEXT_PUBLIC_API_URL:'http://localhost:8081'}};
  const run=(input,port,flags=[])=>spawnSync(process.execPath,[script,...flags],{
    input:JSON.stringify(input),encoding:'utf8',env:{...process.env,JAVA_API_HOST_PORT:port}});
  assert.equal(run(config,'8081',['--derived-api-origin']).status,0);
  assert.equal(run(config,'').status,1);
  config.services.frontend.build.args.NEXT_PUBLIC_API_URL='https://user:private-fixture-value@example.test';
  for(const result of [run(config,'8081',['--derived-api-origin']),run(config,'private-fixture-value'),run(config,'8081',['--unknown'])]){
    assert.equal(result.status,1);assert.doesNotMatch(result.stdout+result.stderr,/private-fixture-value|EXAMPLE/);
  }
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


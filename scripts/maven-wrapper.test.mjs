import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
const root=new URL('../',import.meta.url);
test('wrapper configuration pins a reviewed HTTPS Maven archive and its checksum',()=>{
 const text=readFileSync(new URL('java-service/.mvn/wrapper/maven-wrapper.properties',root),'utf8');
 const properties=Object.fromEntries(text.split(/\r?\n/).filter(line=>line&&!line.startsWith('#')).map(line=>{const index=line.indexOf('=');return [line.slice(0,index),line.slice(index+1)];}));
 assert.equal(properties.wrapperVersion,'3.3.2');assert.equal(properties.distributionType,'only-script');
 assert.equal(properties.distributionUrl,'https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.9.9/apache-maven-3.9.9-bin.zip');
 assert.equal(properties.distributionSha256Sum,'4ec3f26fb1a692473aea0235c300bd20f0f9fe741947c82c1234cefd76ac3a3c');
 assert.equal(new URL(properties.distributionUrl).username,'');assert.equal(new URL(properties.distributionUrl).password,'');
});
test('both official platform launchers retain checksum handling and licensing; Unix launcher is executable',()=>{
 for(const name of ['mvnw','mvnw.cmd']){
  const script=readFileSync(new URL('java-service/'+name,root),'utf8');
  assert.match(script,/Licensed to the Apache Software Foundation/);assert.match(script,/distributionSha256Sum/);
 }
 if(process.platform!=='win32')assert.ok(statSync(new URL('java-service/mvnw',root)).mode&0o111);
});
test('CI exercises the wrapper rather than a runner-specific Maven installation',()=>{
 const ci=readFileSync(new URL('.github/workflows/ci.yml',root),'utf8');assert.match(ci,/java-version: '21'/);assert.match(ci,/run: sh -n mvnw/);assert.match(ci,/run: \.\/mvnw -B test/);assert.doesNotMatch(ci,/run: mvn -B test/);assert.match(ci,/scripts\/maven-wrapper.test.mjs/);
});

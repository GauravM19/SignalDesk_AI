import test from 'node:test';
import assert from 'node:assert/strict';
import { deleteSource } from '../app/lib/source-delete.mjs';

const id = '73da3ca2-38d3-433e-85c5-a1ede7528df3';

test('source removal rejects invalid IDs before making a request', async () => {
  for (const invalid of ['', '../all', 'not-uuid', null]) {
    await assert.rejects(deleteSource(invalid, 'http://api', () => assert.fail('Must not fetch')), /invalid ID/);
  }
});

test('source removal sends one bounded DELETE and accepts an empty 204 response', async () => {
  let calls = 0;
  const result = await deleteSource(id, 'http://api/', async (url, options) => {
    calls++;
    assert.equal(url, `http://api/api/sources/${id}`);
    assert.equal(options.method, 'DELETE');
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(options.body, undefined);
    return new Response(null, { status: 204 });
  });
  assert.deepEqual(result, { alreadyAbsent: false });
  assert.equal(calls, 1);
});

test('source removal reconciles already-absent records without a second delete', async () => {
  assert.deepEqual(await deleteSource(id, 'http://api', async () => new Response(null, { status: 404 })), { alreadyAbsent: true });
});

test('source removal treats network failure as uncertain without automatic retry', async () => {
  let calls = 0;
  await assert.rejects(deleteSource(id, 'http://api', async () => { calls++; throw new Error('secret network detail'); }), error => {
    assert.match(error.message, /Refresh the workspace/);
    assert.doesNotMatch(error.message, /secret/);
    return true;
  });
  assert.equal(calls, 1);
});

test('source removal rejects errors and unexpected successful statuses', async () => {
  for (const status of [200, 202, 400, 401, 403, 500]) {
    await assert.rejects(deleteSource(id, 'http://api', async () => new Response('private server detail', { status })), /did not confirm removal/);
  }
});

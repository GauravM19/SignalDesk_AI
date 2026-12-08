import test from 'node:test';
import assert from 'node:assert/strict';
import { copyAnswer } from '../app/lib/copy-answer.mjs';

test('copy writes the exact answer and status label once', async () => {
  const writes = [];
  const text = 'Demo response — not evidence-backed\n\nAn example answer.';
  await copyAnswer(text, async value => writes.push(value));
  assert.deepEqual(writes, [text]);
});
test('copy does not report success before the clipboard promise resolves', async () => {
  let release;
  let complete = false;
  const pending = copyAnswer('Answer', () => new Promise(resolve => { release = resolve; })).then(() => { complete = true; });
  await Promise.resolve();
  assert.equal(complete, false);
  release(); await pending;
  assert.equal(complete, true);
});
test('copy gives manual fallback when clipboard is absent or permission is denied', async () => {
  await assert.rejects(copyAnswer('Answer'), /copy it manually/);
  await assert.rejects(copyAnswer('Answer', async () => { throw new Error('private platform detail'); }), error => {
    assert.match(error.message, /copy it manually/);
    assert.doesNotMatch(error.message, /private/);
    return true;
  });
});
test('copy rejects missing answers without accessing the clipboard', async () => {
  for (const answer of ['', '   ', null]) await assert.rejects(copyAnswer(answer, () => assert.fail('Must not write')), /no answer/);
});

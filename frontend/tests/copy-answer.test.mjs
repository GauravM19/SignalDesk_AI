import test from 'node:test';
import assert from 'node:assert/strict';
import { copyAnswer, formatResearchCopy } from '../app/lib/copy-answer.mjs';
import { readFileSync } from 'node:fs';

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

test('plain exports keep the exact answer and evidence-status label without fabricated references', () => {
  const answer = 'Two working days.\nCheck the published policy.';
  const label = 'AI response — evidence has not been verified';
  assert.equal(formatResearchCopy(answer, label), `${label}\n\n${answer}`);
  assert.equal(formatResearchCopy(answer, label, []), `${label}\n\n${answer}`);
  for (const missing of ['', ' ', null]) {
    assert.throws(() => formatResearchCopy(missing, label), /no answer/);
    assert.throws(() => formatResearchCopy(answer, missing), /status is missing/);
  }
});

test('quoted exports preserve ordered IDs, Unicode, line breaks and the unverified-provenance disclaimer', async () => {
  const citations = [{id:'P2', quote:'The support team responds within two working days.'},
    {id:'P1', quote:'Published policy: café opening hours.\nPlease read before visiting.'}];
  const text = formatResearchCopy('Within two working days.', 'AI response — quotes matched; claim support unverified', citations);
  assert.equal(text, 'AI response — quotes matched; claim support unverified\n\nWithin two working days.\n\n'
    + 'Quoted excerpts from text submitted with this answer\n'
    + 'Exact text match only; claim support unverified. No source URL was fetched or verified.\n\n'
    + '[P2]\nThe support team responds within two working days.\n\n'
    + '[P1]\nPublished policy: café opening hours.\nPlease read before visiting.');
  const writes = [];
  await copyAnswer(text, async value => writes.push(value));
  assert.deepEqual(writes, [text]);
  assert.deepEqual(citations.map(row=>row.id), ['P2','P1']);
});

test('invalid or missing quoted references fail before any clipboard write, never becoming uncited exports', async () => {
  const good = {id:'P1', quote:'At least twelve characters.'};
  for (const refs of [null, {}, [null], [{...good,id:'P11'}], [{...good,quote:'short'}],
    [{...good,quote:'x'.repeat(401)}], [good,good], Array.from({length:4},(_,i)=>({...good,id:'P'+(i+1)})), []]) {
    let wrote = false;
    await assert.rejects(async () => copyAnswer(formatResearchCopy('Answer', 'AI response — quotes matched; claim support unverified', refs), async () => {wrote=true;}), /excerpts could not be copied safely/);
    assert.equal(wrote, false);
  }
});

test('export projects only ID and quote, not provider-suggested URLs or arbitrary metadata', () => {
  const quote = '<script>not executable clipboard text</script>';
  const text = formatResearchCopy('Answer', 'Unverified', [{id:'P1',quote,url:'https://invented.invalid',title:'Invented title',tokenUsage:{totalTokens:12345}}]);
  assert.ok(text.includes(quote));
  assert.doesNotMatch(text,/invented\.invalid|Invented title|12345/);
});

test('dashboard passes its answer snapshot citations and copy component formats only on explicit action', () => {
  const dashboard = readFileSync(new URL('../app/dashboard/page.tsx', import.meta.url),'utf8');
  const component = readFileSync(new URL('../app/components/CopyAnswer.tsx', import.meta.url),'utf8');
  assert.match(dashboard,/<CopyAnswer[^>]*citations=\{research\.citations\}/);
  assert.match(component,/copyAnswer\(formatResearchCopy\(answer, label, citations\), write\)/);
  assert.match(component,/onClick=\{copy\}/);
  assert.match(component,/await copyAnswer[\s\S]*setMessage/);
  assert.doesNotMatch(component,/useEffect|fetch\(|localStorage|writeHTML/);
});


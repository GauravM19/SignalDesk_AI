import test from 'node:test';
import assert from 'node:assert/strict';
import { filterSources } from '../app/lib/source-search.mjs';

const rows = [
  { id: '1', name: 'Glasgow News', type: 'RSS', url: 'https://local.example/feed' },
  { id: '2', name: 'AI Research', type: 'RSS', url: 'https://papers.example/ai' }
];
test('source search matches names, types and URLs without case sensitivity', () => {
  assert.deepEqual(filterSources(rows, ' GLASGOW '), [rows[0]]);
  assert.deepEqual(filterSources(rows, 'papers.example'), [rows[1]]);
  assert.deepEqual(filterSources(rows, 'rss'), rows);
});
test('source search requires all terms and handles blank and no-match queries', () => {
  assert.deepEqual(filterSources(rows, 'ai   rss'), [rows[1]]);
  assert.deepEqual(filterSources(rows, 'glasgow ai'), []);
  assert.equal(filterSources(rows, '  '), rows);
  assert.deepEqual(filterSources([], 'news'), []);
});
test('source search does not mutate the original snapshot or treat terms as regex', () => {
  const before = JSON.stringify(rows);
  assert.deepEqual(filterSources(rows, '.*'), []);
  filterSources(rows, 'ai');
  assert.equal(JSON.stringify(rows), before);
});

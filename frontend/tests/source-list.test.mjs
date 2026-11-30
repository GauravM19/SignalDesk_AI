import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { SourceList } from '../app/components/SourceList.mjs';

const sources = count => Array.from({ length: count }, (_, index) => ({ id: String(index), name: `Feed ${index}`, type: 'RSS', status: 'READY', url: `https://example.org/feed/${index}` }));
const render = rows => renderToStaticMarkup(createElement(SourceList, { sources: rows }));

test('source list renders every record and exposes overflow through native disclosure', () => {
  const html = render(sources(8));
  assert.equal([...html.matchAll(/class="source-row"/g)].length, 8);
  assert.match(html, /<details class="more-sources"><summary>3 more saved sources<\/summary>/);
  assert.match(html, /Feed 7/);
});

test('source list avoids unnecessary disclosure for five or fewer records', () => {
  for (const count of [0, 1, 5]) {
    const html = render(sources(count));
    assert.doesNotMatch(html, /<details/);
    assert.equal([...html.matchAll(/class="source-row"/g)].length, count);
  }
  assert.match(render(sources(6)), /1 more saved source<\/summary>/);
});

test('feed links use safe protocols and explain new-tab navigation', () => {
  const html = render(sources(1));
  assert.match(html, /href="https:\/\/example.org\/feed\/0"/);
  assert.match(html, /target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /aria-label="Open feed for Feed 0 \(new tab\)"/);
  for (const url of ['javascript:alert(1)', 'data:text/html,hi', 'https://user:secret@example.org', 'not a URL']) {
    assert.doesNotMatch(render([{ ...sources(1)[0], url }]), /href=/);
  }
});

test('source list escapes untrusted names rather than rendering markup', () => {
  const html = render([{ ...sources(1)[0], name: '<img src=x onerror=alert(1)>' }]);
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});

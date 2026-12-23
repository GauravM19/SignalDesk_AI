import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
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

function buttons(element) {
  if (!element || typeof element !== 'object') return [];
  return [...(element.type === 'button' ? [element] : []), ...[element.props?.children].flat(Infinity).flatMap(buttons)];
}

test('source removal requires a separate confirmation and provides cancellation', () => {
  let requests = 0, removals = 0, cancellations = 0;
  const props = { sources: sources(1), onRequestRemoval: () => requests++, onConfirmRemoval: () => removals++, onCancelRemoval: () => cancellations++ };
  const initial = SourceList(props);
  assert.equal(removals, 0);
  assert.equal(buttons(initial).length, 1);
  buttons(initial)[0].props.onClick();
  assert.equal(requests, 1);
  assert.equal(removals, 0);
  const confirming = SourceList({ ...props, pendingRemovalId: '0', busy: false, removalAcknowledged: true });
  assert.match(renderToStaticMarkup(confirming), /cannot be undone from this page/);
  const [confirm, cancel] = buttons(confirming);
  assert.equal(cancel.props.autoFocus, true);
  cancel.props.onClick();
  assert.equal(cancellations, 1);
  assert.equal(removals, 0);
  confirm.props.onClick();
  assert.equal(removals, 1);
});

test('pending source requests disable all confirmation controls', () => {
  const props = { sources: sources(2), pendingRemovalId: '0', busy: true, onRequestRemoval: () => {}, onConfirmRemoval: () => {}, onCancelRemoval: () => {} };
  assert.ok(buttons(SourceList(props)).every(button => button.props.disabled));
  assert.match(renderToStaticMarkup(createElement(SourceList, props)), /Removing…/);
});

test('source removal needs explicit saved-text acknowledgement, not just an open confirmation',()=>{
  let removals=0,acknowledged=null;
  const props={sources:sources(1),pendingRemovalId:'0',busy:false,removalAcknowledged:false,onRequestRemoval:()=>{},onConfirmRemoval:()=>removals++,onCancelRemoval:()=>{},onAcknowledgeRemoval:value=>acknowledged=value};
  const tree=SourceList(props),[confirm,keep]=buttons(tree);
  assert.equal(confirm.props.disabled,true);assert.equal(keep.props.disabled,false);confirm.props.onClick();assert.equal(removals,0);
  const findInputs=node=>!node||typeof node!=='object'?[]:[...(node.type==='input'?[node]:[]),...[node.props?.children].flat(Infinity).flatMap(findInputs)];
  const checkbox=findInputs(tree)[0];assert.equal(checkbox.props.type,'checkbox');assert.equal(checkbox.props.checked,false);
  checkbox.props.onChange({target:{checked:true}});assert.equal(acknowledged,true);assert.equal(removals,0);
  const accepted=SourceList({...props,removalAcknowledged:true});assert.equal(buttons(accepted)[0].props.disabled,false);
  buttons(accepted)[0].props.onClick();assert.equal(removals,1);
  buttons(SourceList({...props,removalAcknowledged:true,busy:true}))[0].props.onClick();assert.equal(removals,1);
  const html=renderToStaticMarkup(tree);assert.match(html,/also deletes any saved source text/);assert.match(html,/Rename the source instead/);
  assert.match(html,/for="ack-source-removal-0"/);
});

test('dashboard resets acknowledgement per removal and checks it before dispatching DELETE',()=>{
  const code=readFileSync(new URL('../app/dashboard/page.tsx',import.meta.url),'utf8');
  assert.match(code,/pendingRemovalId !== source.id \|\| !sourceRemovalAcknowledged/);
  assert.match(code,/removalAcknowledged=\{sourceRemovalAcknowledged\}/);assert.match(code,/onAcknowledgeRemoval=\{setSourceRemovalAcknowledged\}/);
  assert.match(code,/onRequestRemoval=\{source => \{ setSourceRemovalAcknowledged\(false\);/);
  assert.match(code,/onCancelRemoval=\{\(\) => \{[^\n]*setSourceRemovalAcknowledged\(false\)/);
  assert.match(code,/setPendingRemovalId\(''\);\s*setSourceRemovalAcknowledged\(false\);/);
});

test('saved-text acknowledgement remains keyboard focusable with a large label target',()=>{
  const css=readFileSync(new URL('../app/source-text.css',import.meta.url),'utf8');
  assert.match(css,/\.source-removal-ack\{[^}]*min-height:44px/);assert.match(css,/\.source-removal input\[type=checkbox\]:focus-visible/);
});


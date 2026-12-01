import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PageError } from '../app/components/PageError.mjs';
import { auditLinks } from './link-audit.mjs';

function findByType(element, type) {
  if (!element || typeof element !== 'object') return null;
  if (element.type === type) return element;
  for (const child of [element.props?.children].flat(Infinity)) {
    const found = findByType(child, type);
    if (found) return found;
  }
  return null;
}

test('page recovery announces a useful error without rendering exception details', () => {
  const html = renderToStaticMarkup(createElement(PageError, {
    onRetry: () => {}, error: new Error('secret-token and private database path')
  }));
  assert.match(html, /aria-labelledby="page-error-title"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /check your saved records before submitting/);
  assert.doesNotMatch(html, /secret-token|database path|Error:|stack/);
});

test('page retry runs only after an explicit button action, not while rendering', () => {
  let attempts = 0;
  const tree = PageError({ onRetry: () => attempts++ });
  assert.equal(attempts, 0);
  const retry = findByType(tree, 'button');
  assert.equal(retry.props.type, 'button');
  assert.equal(retry.props.children, 'Try again');
  retry.props.onClick();
  assert.equal(attempts, 1);
});

test('recovery navigation targets only existing app routes', async () => {
  const html = renderToStaticMarkup(createElement(PageError, { onRetry: () => {} }));
  const result = await auditLinks(['/error-fixture'], async path => ({
    status: ['/error-fixture', '/', '/dashboard'].includes(path) ? 200 : 404,
    html: path === '/error-fixture' ? html : ''
  }));
  assert.deepEqual(result, { errors: [], checked: 3 });
});

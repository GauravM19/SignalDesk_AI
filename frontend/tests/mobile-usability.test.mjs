import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Source-level guards, not viewport measurements or a browser accessibility audit.
const css = await readFile(new URL('../app/mobile-usability.css', import.meta.url), 'utf8');

test('mobile control contract keeps text readable and touch targets at least 44px', () => {
  assert.match(css, /\.question-row input, \.add-source input, \.workspace-chat input\s*\{[^}]*font-size: 1rem;[^}]*min-height: 44px;/);
  assert.match(css, /\.refresh-button, \.prompt-chip\s*\{[^}]*min-height: 44px;/);
});

test('mobile reflow contract stacks the demo form and removes fixed header height', () => {
  const small = css.slice(css.indexOf('@media (max-width: 560px)'));
  assert.match(small, /\.question-row\s*\{ grid-template-columns: minmax\(0, 1fr\);/);
  const mobile = css.slice(css.indexOf('@media (max-width: 760px)'));
  assert.match(mobile, /\.workspace-nav\s*\{ height: auto;/);
  assert.match(mobile, /\.workspace-actions\s*\{[^}]*flex-wrap: wrap;/);
  assert.doesNotMatch(css, /overflow(?:-x)?:\s*hidden/, 'Reflow must not hide overflowing controls');
});

test('short-screen menu contract bounds the dropdown and preserves access through scrolling', () => {
  assert.match(css, /\.mobile-nav-links\s*\{[^}]*100dvh[^}]*overflow-y: auto;/);
});

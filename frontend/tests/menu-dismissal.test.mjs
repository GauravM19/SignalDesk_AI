import test from 'node:test';
import assert from 'node:assert/strict';
import { closeMenu, watchMenuDismissal } from '../app/lib/menu-dismissal.mjs';

// Event-target doubles exercise handler logic; these are not browser interaction tests.
function fixture() {
  const listeners = new Map();
  let focuses = 0;
  const inside = {};
  const details = { open: true, contains: target => target === inside, querySelector: () => ({ focus: () => focuses++ }) };
  const document = {
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name, listener) => { if (listeners.get(name) === listener) listeners.delete(name); }
  };
  return { details, document, inside, listeners, focuses: () => focuses };
}

test('mobile menu closes on outside pointer input without moving focus', () => {
  const f = fixture();
  watchMenuDismissal(f.details, f.document);
  f.listeners.get('pointerdown')({ target: {} });
  assert.equal(f.details.open, false);
  assert.equal(f.focuses(), 0);
});

test('mobile menu remains open for inside focus but dismisses when tabbing outside', () => {
  const f = fixture();
  watchMenuDismissal(f.details, f.document);
  f.listeners.get('focusin')({ target: f.inside });
  assert.equal(f.details.open, true);
  f.listeners.get('focusin')({ target: {} });
  assert.equal(f.details.open, false);
  assert.equal(f.focuses(), 0);
});

test('Escape and selection can restore summary focus instead of leaving a hidden focused link', () => {
  const f = fixture();
  closeMenu(f.details, true);
  assert.equal(f.details.open, false);
  assert.equal(f.focuses(), 1);
  closeMenu(f.details, true);
  closeMenu(null, true);
  assert.equal(f.focuses(), 1);
});

test('menu teardown removes document listeners', () => {
  const f = fixture();
  const cleanup = watchMenuDismissal(f.details, f.document);
  assert.equal(f.listeners.size, 2);
  cleanup();
  assert.equal(f.listeners.size, 0);
});

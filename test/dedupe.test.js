import test from 'node:test';
import assert from 'node:assert/strict';
import { planDedupe } from '../src/lib/dedupe.js';

const t = (id, index, url, o = {}) => ({ id, index, url, windowId: 1, pinned: false, audible: false, ...o });

test('keeps first occurrence', () => {
  const r = planDedupe([t(1, 0, 'https://a.com/'), t(2, 1, 'https://a.com'), t(3, 2, 'https://b.com')]);
  assert.deepEqual(r.closeIds, [2]);
});
test('pinned duplicate becomes canonical', () => {
  const r = planDedupe([t(1, 0, 'https://a.com'), t(2, 1, 'https://a.com', { pinned: true })]);
  assert.deepEqual(r.closeIds, [1]);
});
test('skips audible and internal urls', () => {
  const r = planDedupe([t(1, 0, 'https://a.com'), t(2, 1, 'https://a.com', { audible: true }), t(3, 2, 'chrome://x'), t(4, 3, 'chrome://x')]);
  assert.deepEqual(r.closeIds, []);
});
test('strict mode treats variants as different', () => {
  const r = planDedupe([t(1, 0, 'https://a.com/'), t(2, 1, 'https://a.com')], { mode: 'strict' });
  assert.deepEqual(r.closeIds, []);
});
test('across windows, lowest window/index wins', () => {
  const r = planDedupe([t(5, 0, 'https://a.com', { windowId: 2 }), t(1, 3, 'https://a.com', { windowId: 1 })]);
  assert.deepEqual(r.closeIds, [5]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { findStale, pruneKeeps } from '../src/lib/stale.js';

const NOW = 1_000_000_000_000, H = 3_600_000;
const tab = (o = {}) => ({ id: 1, url: 'https://a.com', lastAccessed: NOW - 73 * H, ...o });

test('flags tabs unviewed 72h+', () => {
  assert.equal(findStale([tab()], NOW).length, 1);
  assert.equal(findStale([tab({ lastAccessed: NOW - 71 * H })], NOW).length, 0);
});
test('skips pinned, active, audible, chrome://', () => {
  for (const o of [{ pinned: true }, { active: true }, { audible: true }, { url: 'chrome://x' }]) assert.equal(findStale([tab(o)], NOW).length, 0);
});
test('kept urls are snoozed until expiry', () => {
  assert.equal(findStale([tab()], NOW, { keeps: { 'https://a.com': NOW + 1 } }).length, 0);
  assert.equal(findStale([tab()], NOW, { keeps: { 'https://a.com': NOW - 1 } }).length, 1);
});
test('pruneKeeps drops expired', () => assert.deepEqual(pruneKeeps({ a: NOW - 1, b: NOW + 1 }, NOW), { b: NOW + 1 }));

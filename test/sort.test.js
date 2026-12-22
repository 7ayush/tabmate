import test from 'node:test';
import assert from 'node:assert/strict';
import { planSort, comparators } from '../src/lib/sort.js';

const t = (id, index, url, title, o = {}) => ({ id, index, url, title, pinned: false, groupId: -1, lastAccessed: 0, ...o });

test('domain then title; pinned stay left', () => {
  const tabs = [t(1, 0, 'https://z.com', 'a', { pinned: true }), t(2, 1, 'https://b.com', 'y'), t(3, 2, 'https://www.a.com', 'q'), t(4, 3, 'https://b.com', 'x')];
  assert.deepEqual(planSort(tabs, 'domain'), [1, 3, 4, 2]);
});
test('recency: newest first', () => {
  const tabs = [t(1, 0, 'https://a.com', 'a', { lastAccessed: 1 }), t(2, 1, 'https://b.com', 'b', { lastAccessed: 9 })];
  assert.deepEqual(planSort(tabs, 'recency'), [2, 1]);
});
test('groups stay contiguous', () => {
  const tabs = [t(1, 0, 'https://a.com', 'd'), t(2, 1, 'https://a.com', 'c', { groupId: 7 }), t(3, 2, 'https://a.com', 'b', { groupId: 7 }), t(4, 3, 'https://a.com', 'a')];
  assert.deepEqual(planSort(tabs, 'title'), [1, 3, 2, 4]);
});
test('title comparator and bad key', () => {
  assert.ok(comparators.title({ title: 'a' }, { title: 'b' }) < 0);
  assert.throws(() => planSort([], 'nope'));
});

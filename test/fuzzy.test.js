import test from 'node:test';
import assert from 'node:assert/strict';
import { fuzzyScore, fuzzyFilter } from '../src/lib/fuzzy.js';

test('non-subsequence is null', () => assert.equal(fuzzyScore('xyz', 'github'), null));
test('empty query matches', () => assert.equal(fuzzyScore('', 'a'), 0));
test('consecutive beats scattered', () => assert.ok(fuzzyScore('git', 'github') > fuzzyScore('git', 'g-i-xxxx-t')));
test('filter ranks and drops', () => {
  const items = [{ title: 'Gmail', url: 'https://mail.google.com' }, { title: 'GitHub', url: 'https://github.com' }, { title: 'News', url: 'https://n.com' }];
  assert.deepEqual(fuzzyFilter(items, 'gith').map((i) => i.title), ['GitHub']);
  assert.equal(fuzzyFilter(items, '').length, 3);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { matchIndices, splitByIndices } from '../src/lib/highlight.js';

test('matchIndices finds a subsequence, empty on miss', () => {
  assert.deepEqual(matchIndices('gh', 'GitHub'), [0, 3]);
  assert.deepEqual(matchIndices('zz', 'GitHub'), []);
  assert.deepEqual(matchIndices('', 'GitHub'), []);
});

test('splitByIndices groups runs', () => {
  assert.deepEqual(splitByIndices('abc', [0, 1]), [{ text: 'ab', hit: true }, { text: 'c', hit: false }]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { rotateSnapshots } from '../src/lib/snapshots.js';

const snap = (n, createdAt = n) => ({ id: `s${n}`, createdAt, tabs: [{ url: `https://a.com/${n}`, pinned: false, group: null }] });

test('newest first, capped at 5', () => {
  let l = [];
  for (let i = 1; i <= 7; i++) l = rotateSnapshots(l, snap(i));
  assert.deepEqual(l.map((s) => s.id), ['s7', 's6', 's5', 's4', 's3']);
});
test('unchanged newest is refreshed, not duplicated', () => {
  const l = rotateSnapshots([snap(1, 1)], snap(1, 99));
  assert.equal(l.length, 1);
  assert.equal(l[0].createdAt, 99);
});

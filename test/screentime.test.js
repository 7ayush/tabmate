import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, splitByDay, addToLogs, shouldTrack, dayTotal, MAX_GAP_SEC } from '../src/lib/timeacc.js';

const at = (y, m, d, h = 0, mi = 0, s = 0) => new Date(y, m - 1, d, h, mi, s).getTime();

test('splitByDay: simple span', () => {
  assert.deepEqual(splitByDay(at(2026, 1, 5, 10), at(2026, 1, 5, 10, 0, 45)), [{ day: '2026-01-05', seconds: 45 }]);
});
test('splitByDay: splits at local midnight', () => {
  const segs = splitByDay(at(2026, 1, 5, 23, 59, 30), at(2026, 1, 6, 0, 0, 40));
  assert.deepEqual(segs, [{ day: '2026-01-05', seconds: 30 }, { day: '2026-01-06', seconds: 40 }]);
});
test('splitByDay: caps long gaps (sleep) and ignores non-positive spans', () => {
  const [s] = splitByDay(at(2026, 1, 5, 10), at(2026, 1, 5, 18));
  assert.equal(s.seconds, MAX_GAP_SEC);
  assert.deepEqual(splitByDay(100, 100), []);
  assert.deepEqual(splitByDay(200, 100), []);
});
test('addToLogs accumulates per key without mutating input', () => {
  const logs = { '2026-01-05': { 'a.com': 10 } };
  const out = addToLogs(logs, [{ day: '2026-01-05', seconds: 5.5 }, { day: '2026-01-06', seconds: 2 }], ['a.com', 'a.com/x']);
  assert.equal(out['2026-01-05']['a.com'], 15.5);
  assert.equal(out['2026-01-05']['a.com/x'], 5.5);
  assert.equal(out['2026-01-06']['a.com'], 2);
  assert.equal(logs['2026-01-05']['a.com'], 10);
});
test('shouldTrack: focus, idle, audible, locked', () => {
  assert.equal(shouldTrack({ windowFocused: false, idleState: 'active', audible: false }), false);
  assert.equal(shouldTrack({ windowFocused: true, idleState: 'active', audible: false }), true);
  assert.equal(shouldTrack({ windowFocused: true, idleState: 'idle', audible: false }), false);
  assert.equal(shouldTrack({ windowFocused: true, idleState: 'idle', audible: true }), true);
  assert.equal(shouldTrack({ windowFocused: true, idleState: 'locked', audible: true }), false);
});
test('dayKey and dayTotal (sub-path counters excluded)', () => {
  assert.equal(dayKey(at(2026, 3, 9, 12)), '2026-03-09');
  assert.equal(dayTotal({ 'a.com': 10, 'b.com': 5, 'a.com/x': 4 }), 15);
});

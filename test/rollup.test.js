import test from 'node:test';
import assert from 'node:assert/strict';
import { weekStart, rollupOldLogs, dailySeries, weeklySeries, topDomains } from '../src/lib/rollup.js';

const at = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime();

test('weekStart is Monday', () => {
  assert.equal(weekStart('2026-01-05'), '2026-01-05'); // Mon
  assert.equal(weekStart('2026-01-11'), '2026-01-05'); // Sun
  assert.equal(weekStart('2026-01-04'), '2025-12-29'); // Sun before
});
test('rollupOldLogs moves >90 day logs into weekly sums, keeps recent, idempotent', () => {
  const now = at(2026, 6, 1);
  const logs = {
    '2026-01-05': { 'a.com': 10 },
    '2026-01-06': { 'a.com': 5, 'b.com': 2 },
    '2026-05-30': { 'a.com': 99 },
  };
  const r = rollupOldLogs(logs, {}, now);
  assert.deepEqual(Object.keys(r.logs), ['2026-05-30']);
  assert.deepEqual(r.weekly, { '2026-01-05': { 'a.com': 15, 'b.com': 2 } });
  assert.ok(r.changed);
  assert.equal(logs['2026-01-05']['a.com'], 10); // input untouched
  const again = rollupOldLogs(r.logs, r.weekly, now);
  assert.equal(again.changed, false);
  assert.deepEqual(again.weekly, r.weekly);
});
test('rollup merges into existing weekly entry and keeps boundary day', () => {
  const now = at(2026, 6, 1);
  const r = rollupOldLogs({ '2026-01-05': { 'a.com': 1 }, '2026-03-03': { 'a.com': 7 } }, { '2026-01-05': { 'a.com': 4 } }, now);
  assert.equal(r.weekly['2026-01-05']['a.com'], 5);
  assert.ok('2026-03-03' in r.logs); // 89 days old stays
});
test('dailySeries / weeklySeries / topDomains', () => {
  const now = at(2026, 1, 8); // Thursday
  const logs = { '2026-01-08': { 'a.com': 60, 'a.com/x': 30 }, '2026-01-07': { 'b.com': 20 }, '2026-01-05': { 'a.com': 10 } };
  const d = dailySeries(logs, now, 3);
  assert.deepEqual(d.map((x) => x.seconds), [10 * 0 + 0, 20, 60].map((v, i) => (i === 0 ? 0 : v)));
  assert.equal(d[2].label, '2026-01-08');
  const w = weeklySeries(logs, { '2025-12-29': { 'a.com': 100 } }, now, 3);
  assert.deepEqual(w.map((x) => [x.label, x.seconds]), [['2025-12-22', 0], ['2025-12-29', 100], ['2026-01-05', 90]]);
  assert.deepEqual(topDomains(logs['2026-01-08']), [['a.com', 60]]);
});

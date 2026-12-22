import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHM, parseWindows, isActive, activeScheduleIds, nextTransition, nextMidnight, requestChange, normalizeSchedule } from '../src/lib/schedule.js';

const at = (y, m, d, h = 0, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();
// 2026-01-05 is a Monday (getDay() === 1)
const work = { id: 1, enabled: true, strict: false, days: [1, 2, 3, 4, 5], windows: [{ start: '09:00', end: '17:00' }], domains: ['a.com'] };

test('parse helpers', () => {
  assert.equal(parseHM('09:30'), 570);
  assert.equal(parseHM('24:00'), 1440);
  assert.equal(parseHM('25:00'), null);
  assert.equal(parseHM('9:75'), null);
  assert.deepEqual(parseWindows('09:00-12:00, 13:00-17:30'), [{ start: '09:00', end: '12:00' }, { start: '13:00', end: '17:30' }]);
  assert.equal(parseWindows('09:00-09:00'), null);
  assert.equal(parseWindows('junk'), null);
});
test('isActive inside/outside window and on weekends', () => {
  assert.ok(isActive(work, at(2026, 1, 5, 10)));
  assert.ok(!isActive(work, at(2026, 1, 5, 17)));
  assert.ok(!isActive(work, at(2026, 1, 10, 10))); // Saturday
  assert.ok(!isActive({ ...work, enabled: false }, at(2026, 1, 5, 10)));
});
test('nextTransition: before, during, after, skipping the weekend', () => {
  assert.equal(nextTransition([work], at(2026, 1, 5, 8)), at(2026, 1, 5, 9));
  assert.equal(nextTransition([work], at(2026, 1, 5, 9)), at(2026, 1, 5, 17));
  assert.equal(nextTransition([work], at(2026, 1, 9, 18)), at(2026, 1, 12, 9)); // Fri evening -> Mon
  assert.equal(nextTransition([{ ...work, enabled: false }], at(2026, 1, 5, 8)), null);
  assert.equal(nextTransition([], 0), null);
});
test('overnight window crosses midnight', () => {
  const night = { ...work, days: [5], windows: [{ start: '22:00', end: '06:00' }] }; // Friday night
  assert.ok(isActive(night, at(2026, 1, 9, 23)));
  assert.ok(isActive(night, at(2026, 1, 10, 3))); // Saturday 03:00 still the Friday window
  assert.ok(!isActive(night, at(2026, 1, 10, 7)));
  assert.equal(nextTransition([night], at(2026, 1, 10, 3)), at(2026, 1, 10, 6));
});
test('multiple schedules: earliest boundary and active ids', () => {
  const b = { ...work, id: 2, windows: [{ start: '12:00', end: '13:00' }] };
  assert.equal(nextTransition([work, b], at(2026, 1, 5, 10)), at(2026, 1, 5, 12));
  assert.deepEqual(activeScheduleIds([work, b], at(2026, 1, 5, 12, 30)), [1, 2]);
});
test('nextMidnight', () => assert.equal(nextMidnight(at(2026, 1, 5, 23, 59)), at(2026, 1, 6)));

test('strict mode: 60s cooldown before change while active', () => {
  const strict = { ...work, strict: true };
  const t0 = at(2026, 1, 5, 10);
  let r = requestChange({ existing: strict, cooldowns: {}, now: t0 });
  assert.equal(r.allow, false);
  assert.equal(r.retryInMs, 60000);
  r = requestChange({ existing: strict, cooldowns: r.cooldowns, now: t0 + 30000 });
  assert.equal(r.allow, false);
  assert.equal(r.retryInMs, 30000);
  const r2 = requestChange({ existing: strict, cooldowns: r.cooldowns, now: t0 + 61000 });
  assert.equal(r2.allow, true);
  assert.deepEqual(r2.cooldowns, {});
  // confirmation window expired -> new cooldown
  const r3 = requestChange({ existing: strict, cooldowns: r.cooldowns, now: t0 + 60000 + 400000 });
  assert.equal(r3.allow, false);
});
test('strict mode does not gate inactive, non-strict or new schedules', () => {
  assert.equal(requestChange({ existing: { ...work, strict: true }, cooldowns: {}, now: at(2026, 1, 5, 20) }).allow, true);
  assert.equal(requestChange({ existing: work, cooldowns: {}, now: at(2026, 1, 5, 10) }).allow, true);
  assert.equal(requestChange({ existing: undefined, cooldowns: {}, now: 0 }).allow, true);
});
test('normalizeSchedule', () => {
  const s = normalizeSchedule({ name: 'x', days: [1, 1, 9], windows: [{ start: '09:00', end: '10:00' }, { start: 'bad', end: '10:00' }], domains: ['a.com'] }, [{ id: 4 }]);
  assert.deepEqual([s.id, s.days, s.windows.length, s.enabled], [5, [1], 1, true]);
  assert.equal(normalizeSchedule({ days: [], windows: [], domains: [] }), null);
});

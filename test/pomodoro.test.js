import test from 'node:test';
import assert from 'node:assert/strict';
import { startState, advance, remainingMs, activeBlocklist, PRESETS } from '../src/lib/pomodoro.js';
import { buildPomodoroDnrRules } from '../src/lib/blocking.js';

const M = 60_000;

test('presets 25/5 and 50/10; unknown falls back', () => {
  assert.equal(startState({ preset: '50/10' }, 0).endsAt, 50 * M);
  assert.equal(startState({ preset: 'x' }, 0).preset, '25/5');
  assert.equal(PRESETS['50/10'].breakMin, 10);
});
test('no event before the end', () => {
  const r = advance(startState({ preset: '25/5' }, 0), 24 * M);
  assert.equal(r.state.phase, 'work');
  assert.deepEqual(r.events, []);
});
test('work -> break -> idle', () => {
  const s = startState({ preset: '25/5' }, 0);
  const b = advance(s, 25 * M);
  assert.equal(b.state.phase, 'break');
  assert.equal(b.state.endsAt, 30 * M);
  assert.equal(b.state.cycles, 1);
  const e = advance(b.state, 30 * M);
  assert.equal(e.state.phase, 'idle');
  assert.deepEqual(e.events, ['end']);
});
test('worker asleep across both phases applies both', () => {
  const r = advance(startState({ preset: '25/5' }, 0), 999 * M);
  assert.deepEqual(r.events, ['break', 'end']);
  assert.equal(r.state.cycles, 1);
});
test('remaining and blocklist only during work', () => {
  const s = startState({ blocklist: ['x.com'] }, 0);
  assert.equal(remainingMs(s, 5 * M), 20 * M);
  assert.deepEqual(activeBlocklist(s), ['x.com']);
  assert.deepEqual(activeBlocklist(advance(s, 25 * M).state), []);
  assert.deepEqual(activeBlocklist({ phase: 'idle' }), []);
});
test('pomodoro DNR rules have unique ids', () => {
  const r = buildPomodoroDnrRules(['a.com', 'b.com', 'a.com']);
  assert.equal(r.length, 2);
  assert.notEqual(r[0].id, r[1].id);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { sectionFromHash, optionsUrl, SECTIONS } from '../src/lib/sections.js';

test('hash maps to section', () => {
  assert.equal(sectionFromHash('#blocked'), 'blocked');
  assert.equal(sectionFromHash('#Pomodoro'), 'pomodoro');
  assert.equal(sectionFromHash('#limits'), 'blocked');
  assert.equal(sectionFromHash('#schedules'), 'schedules-section');
});
test('unknown or empty hash gives null', () => {
  assert.equal(sectionFromHash(''), null);
  assert.equal(sectionFromHash(undefined), null);
  assert.equal(sectionFromHash('#nope'), null);
});
test('optionsUrl adds hash only for known keys', () => {
  assert.equal(optionsUrl('chrome-extension://x/o.html', 'stale'), 'chrome-extension://x/o.html#stale');
  assert.equal(optionsUrl('u', 'bad'), 'u');
  assert.equal(optionsUrl('u'), 'u');
});
test('section keys are unique', () => {
  assert.equal(new Set(SECTIONS.map((s) => s.key)).size, SECTIONS.length);
});

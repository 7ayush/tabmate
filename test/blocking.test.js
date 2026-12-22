import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeDomain, addRule, removeRule, buildDnrRules } from '../src/lib/blocking.js';

test('normalizeDomain', () => {
  assert.equal(normalizeDomain('https://www.Example.com/path'), 'example.com');
  assert.equal(normalizeDomain('nope'), '');
});
test('add/remove/build', () => {
  let r = addRule([], 'a.com');
  r = addRule(r, 'a.com');
  r = addRule(r, 'b.com');
  assert.deepEqual(r.map((x) => x.id), [1, 2]);
  assert.equal(buildDnrRules(r)[0].condition.urlFilter, '||a.com');
  assert.deepEqual(removeRule(r, 'a.com').map((x) => x.domain), ['b.com']);
});

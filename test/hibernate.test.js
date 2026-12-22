import test from 'node:test';
import assert from 'node:assert/strict';
import { canDiscard, planDiscard } from '../src/lib/hibernate.js';

const NOW = 10_000_000_000;
const S = { autoSuspendMinutes: 30, whitelist: ['mail.com'] };
const tab = (o = {}) => ({ id: 1, url: 'https://a.com/x', lastAccessed: NOW - 31 * 60_000, ...o });

test('idle background tab is eligible', () => assert.equal(canDiscard(tab(), S, NOW), true));
test('not idle long enough', () => assert.equal(canDiscard(tab({ lastAccessed: NOW - 29 * 60_000 }), S, NOW), false));
test('skips pinned, audible, active, discarded', () => {
  for (const o of [{ pinned: true }, { audible: true }, { active: true }, { discarded: true }]) assert.equal(canDiscard(tab(o), S, NOW), false);
});
test('skips chrome:// and whitelisted domains incl. subdomains', () => {
  assert.equal(canDiscard(tab({ url: 'chrome://settings' }), S, NOW), false);
  assert.equal(canDiscard(tab({ url: 'https://app.mail.com/' }), S, NOW), false);
  assert.equal(canDiscard(tab({ url: 'https://notmail.com/' }), S, NOW), true);
});
test('0 minutes disables; missing lastAccessed skipped', () => {
  assert.equal(canDiscard(tab(), { ...S, autoSuspendMinutes: 0 }, NOW), false);
  assert.equal(canDiscard(tab({ lastAccessed: undefined }), S, NOW), false);
});
test('planDiscard returns ids', () => assert.deepEqual(planDiscard([tab({ id: 1 }), tab({ id: 2, pinned: true })], S, NOW), [1]));

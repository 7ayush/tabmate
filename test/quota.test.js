import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePattern, matchesPattern, deriveKeys, usageForRule, remainingSeconds, evaluateUrl, minRemaining, formatBadge, addTimedRule } from '../src/lib/quota.js';
import { buildDnrRules, addRule, removeRule, buildScheduleDnrRules } from '../src/lib/blocking.js';

test('normalizePattern', () => {
  assert.equal(normalizePattern('https://www.YouTube.com/shorts/'), 'youtube.com/shorts');
  assert.equal(normalizePattern('youtube.com'), 'youtube.com');
  assert.equal(normalizePattern('nope'), '');
});
test('matchesPattern: subdomain and path boundary', () => {
  assert.ok(matchesPattern('https://m.youtube.com/watch', 'youtube.com'));
  assert.ok(matchesPattern('https://www.youtube.com/shorts/abc', 'youtube.com/shorts'));
  assert.ok(matchesPattern('https://youtube.com/shorts', 'youtube.com/shorts'));
  assert.ok(!matchesPattern('https://youtube.com/shortsfoo', 'youtube.com/shorts'));
  assert.ok(!matchesPattern('https://notyoutube.com/', 'youtube.com'));
  assert.ok(!matchesPattern('chrome://extensions', 'extensions'));
});
const quota = { id: 1, domain: 'youtube.com', mode: 'quota', dailyLimitSeconds: 600 };
const sub = { id: 2, domain: 'youtube.com/shorts', mode: 'quota', dailyLimitSeconds: 60 };
test('usage and remaining', () => {
  const day = { 'youtube.com': 300, 'm.youtube.com': 100, 'x.com': 999, 'youtube.com/shorts': 40 };
  assert.equal(usageForRule(quota, day), 400);
  assert.equal(usageForRule(sub, day), 40);
  assert.equal(remainingSeconds(quota, 400), 200);
  assert.equal(remainingSeconds(quota, 9999), 0);
});
test('deriveKeys credits host plus matching sub-path rules', () => {
  assert.deepEqual(deriveKeys('https://www.youtube.com/shorts/1', [quota, sub]), ['youtube.com', 'youtube.com/shorts']);
  assert.deepEqual(deriveKeys('https://www.youtube.com/watch', [quota, sub]), ['youtube.com']);
});
test('evaluateUrl: quota exhausted, friction with/without pass', () => {
  const fr = { id: 3, domain: 'reddit.com', mode: 'friction' };
  const rules = [quota, sub, fr];
  assert.equal(evaluateUrl('https://youtube.com/', rules, { 'youtube.com': 599 }, {}, 0), null);
  assert.equal(evaluateUrl('https://youtube.com/', rules, { 'youtube.com': 600 }, {}, 0).reason, 'quota');
  assert.equal(evaluateUrl('https://youtube.com/shorts/1', rules, { 'youtube.com/shorts': 60 }, {}, 0).rule.id, 2);
  assert.equal(evaluateUrl('https://reddit.com/', rules, {}, {}, 1000).reason, 'friction');
  assert.equal(evaluateUrl('https://reddit.com/', rules, {}, { 3: 5000 }, 1000), null);
  assert.equal(evaluateUrl('https://reddit.com/', rules, {}, { 3: 500 }, 1000).reason, 'friction');
  assert.equal(evaluateUrl('https://reddit.com/', rules, {}, {}, 1000, { friction: false }), null);
});
test('minRemaining and badge text', () => {
  assert.equal(minRemaining('https://youtube.com/shorts/1', [quota, sub], { 'youtube.com': 100, 'youtube.com/shorts': 30 }), 30);
  assert.equal(minRemaining('https://other.com', [quota], {}), null);
  assert.equal(formatBadge(240), '4m');
  assert.equal(formatBadge(201), '4m');
  assert.equal(formatBadge(45.2), '46s');
  assert.equal(formatBadge(7300), '3h');
});
test('addTimedRule validates and dedupes', () => {
  let r = addTimedRule([], { pattern: 'youtube.com/shorts', mode: 'quota', limitMinutes: 15 });
  assert.equal(r[0].dailyLimitSeconds, 900);
  assert.equal(addTimedRule(r, { pattern: 'youtube.com/shorts', mode: 'quota', limitMinutes: 5 }), r);
  assert.equal(addTimedRule(r, { pattern: 'a.com', mode: 'quota', limitMinutes: 0 }), r);
  r = addTimedRule(r, { pattern: 'reddit.com', mode: 'friction' });
  assert.deepEqual(r.map((x) => x.id), [1, 2]);
});
test('Phase 1 hard-block rules ignore quota rules; schedule DNR ids are deterministic', () => {
  const mixed = addRule([quota], 'a.com');
  assert.equal(buildDnrRules(mixed).length, 1);
  assert.equal(removeRule(mixed, 'youtube.com').length, 2); // only hard rules are removed by domain
  const sch = [{ id: 7, domains: ['a.com', 'b.com'] }, { id: 8, domains: ['b.com'] }];
  const rules = buildScheduleDnrRules(sch, [7, 8]);
  assert.deepEqual(rules.map((r) => r.id), [1000000, 1000001]);
  assert.deepEqual(buildScheduleDnrRules(sch, [8]).map((r) => r.condition.urlFilter), ['||b.com']);
  assert.deepEqual(buildScheduleDnrRules(sch, []), []);
});

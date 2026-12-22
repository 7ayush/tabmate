import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, isSkippableUrl } from '../src/lib/url.js';

test('standard strips trailing slash, trackers, fragment', () => {
  assert.equal(normalizeUrl('https://a.com/x/?utm_source=t&id=1&fbclid=z&gclid=q#top'), 'https://a.com/x?id=1');
  assert.equal(normalizeUrl('https://a.com/'), 'https://a.com');
});
test('keeps hash routes', () => {
  assert.equal(normalizeUrl('https://a.com/app#/list'), 'https://a.com/app#/list');
});
test('strict is exact', () => {
  const u = 'https://a.com/x/?utm_source=t#top';
  assert.equal(normalizeUrl(u, 'strict'), u);
});
test('skippable urls', () => {
  for (const u of ['chrome://settings', 'edge://flags', 'https://chromewebstore.google.com/detail/x', 'https://chrome.google.com/webstore/detail/x', '', 'garbage'])
    assert.equal(isSkippableUrl(u), true, u);
  assert.equal(isSkippableUrl('https://a.com'), false);
});

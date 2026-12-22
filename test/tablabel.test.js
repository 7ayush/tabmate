import test from 'node:test';
import assert from 'node:assert/strict';
import { tabLabel, restoredText } from '../src/lib/tablabel.js';

test('title preferred, tooltip has title and url', () => {
  const l = tabLabel({ title: 'Hello', url: 'https://a.com/x' });
  assert.equal(l.text, 'Hello');
  assert.equal(l.tooltip, 'Hello\nhttps://a.com/x');
});
test('falls back to domain, then url', () => {
  assert.equal(tabLabel({ title: '', url: 'https://www.a.com/x' }).text, 'a.com');
  assert.equal(tabLabel({ url: 'nonsense' }).text, 'nonsense');
});
test('long titles are truncated with ellipsis', () => {
  const l = tabLabel({ title: 'x'.repeat(100), url: 'https://a.com' }, 10);
  assert.equal(l.text, 'xxxxxxxxx…');
});
test('restoredText pluralizes', () => {
  assert.equal(restoredText(1), 'Restored 1 tab');
  assert.equal(restoredText(3), 'Restored 3 tabs');
});

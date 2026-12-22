import test from 'node:test';
import assert from 'node:assert/strict';
import { buildWorkspace, planStash, defaultName } from '../src/workspaces.js';

const t = (id, o = {}) => ({ id, windowId: 1, index: id, url: `https://a.com/${id}`, title: `T${id}`, pinned: false, groupId: -1, ...o });

test('buildWorkspace keeps title, url, group, pinned', () => {
  const ws = buildWorkspace([t(2, { groupId: 7 }), t(1, { pinned: true })], [{ id: 7, title: 'Work', color: 'blue' }], { now: 5, ownPrefix: 'chrome-extension://me/' });
  assert.deepEqual(ws.tabs[0], { title: 'T1', url: 'https://a.com/1', pinned: true, group: null });
  assert.deepEqual(ws.tabs[1].group, { title: 'Work', color: 'blue' });
  assert.equal(ws.id, 'ws_5');
});
test('own pages and url-less tabs are dropped', () => {
  const ws = buildWorkspace([t(1, { url: 'chrome-extension://me/x.html' }), t(2, { url: '' }), t(3)], [], { now: 1, ownPrefix: 'chrome-extension://me/' });
  assert.equal(ws.tabs.length, 1);
});
test('planStash skips pinned and flags windows left empty', () => {
  const r = planStash([t(1, { pinned: true }), t(2), t(3, { windowId: 2 })]);
  assert.deepEqual(r.ids, [2, 3]);
  assert.deepEqual(r.emptyWindows, [2]);
});
test('defaultName is dated', () => assert.match(defaultName(Date.now()), /^Stash \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/));

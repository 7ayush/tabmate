// Workspaces: stash & clear, restore, rolling auto-backups. Pure builders on top, chrome-bound actions below.
import { getLocal, setLocal } from './lib/storage.js';
import { rotateSnapshots } from './lib/snapshots.js';

export const BACKUP_ALARM = 'workspace_backup';
export const BACKUP_MINUTES = 30;

/** Pure. "Stash 2026-12-22 00:42" local time. */
export function defaultName(now) {
  const d = new Date(now), p = (n) => String(n).padStart(2, '0');
  return `Stash ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Pure. tabs: chrome tabs, groups: chrome tabGroups. Skips tabs without a url and TabMate's own pages (ownPrefix). */
export function buildWorkspace(tabs, groups, { name, now, ownPrefix = '' } = {}) {
  const gById = new Map(groups.map((g) => [g.id, g]));
  const kept = tabs
    .filter((t) => t.url && !(ownPrefix && t.url.startsWith(ownPrefix)))
    .sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  return {
    id: `ws_${now}`,
    name: name || defaultName(now),
    createdAt: now,
    tabs: kept.map((t) => {
      const g = t.groupId > -1 ? gById.get(t.groupId) : null;
      return { title: t.title || '', url: t.url, pinned: !!t.pinned, group: g ? { title: g.title || '', color: g.color } : null };
    }),
  };
}

/** Pure. Ids of unpinned tabs to stash, and windows that would be left empty (need a placeholder tab first). */
export function planStash(tabs, ownPrefix = '') {
  const ids = [], byWin = new Map();
  for (const t of tabs) {
    if (!byWin.has(t.windowId)) byWin.set(t.windowId, { total: 0, closing: 0 });
    const w = byWin.get(t.windowId);
    w.total++;
    if (!t.pinned && t.url && !(ownPrefix && t.url.startsWith(ownPrefix))) { ids.push(t.id); w.closing++; }
  }
  const emptyWindows = [...byWin].filter(([, w]) => w.closing === w.total).map(([id]) => id);
  return { ids, emptyWindows };
}

const own = () => chrome.runtime.getURL('');

export async function stashAndClear(name, now = Date.now()) {
  const [tabs, groups] = await Promise.all([chrome.tabs.query({}), chrome.tabGroups.query({})]);
  const { ids, emptyWindows } = planStash(tabs, own());
  const stashed = tabs.filter((t) => ids.includes(t.id));
  if (!stashed.length) return null;
  const ws = buildWorkspace(stashed, groups, { name, now, ownPrefix: own() });
  // Save before closing: a crash between the two steps loses nothing.
  await setLocal('workspaces', [ws, ...(await getLocal('workspaces'))]);
  for (const windowId of emptyWindows) await chrome.tabs.create({ windowId, active: true });
  await chrome.tabs.remove(ids);
  return ws;
}

/** Opens the workspace's tabs in the background (active:false, no focus change), recreating groups. focusExisting reuses an open tab with the same url. */
export async function openWorkspace(id, { focusExisting = false, list = null } = {}) {
  const ws = (list ?? (await getLocal('workspaces'))).find((w) => w.id === id);
  if (!ws) throw new Error('no such workspace');
  const open = focusExisting ? await chrome.tabs.query({}) : [];
  const groups = new Map(); // title|color -> tab ids
  for (const t of ws.tabs) {
    const hit = open.find((o) => o.url === t.url);
    const tab = hit || await chrome.tabs.create({ url: t.url, pinned: t.pinned, active: false });
    if (t.group) {
      const k = `${t.group.title}|${t.group.color}`;
      groups.set(k, [...(groups.get(k) || []), tab.id]);
    }
  }
  for (const [k, tabIds] of groups) {
    const [title, color] = k.split('|');
    const gid = await chrome.tabs.group({ tabIds });
    await chrome.tabGroups.update(gid, { title, color });
  }
  return ws.tabs.length;
}

export const restoreWorkspace = (id) => openWorkspace(id);

export async function deleteWorkspace(id) {
  const next = (await getLocal('workspaces')).filter((w) => w.id !== id);
  await setLocal('workspaces', next);
  return next;
}

/** Snapshot of every open tab (pinned too) into the rolling backup list. */
export async function takeBackup(now = Date.now()) {
  const [tabs, groups] = await Promise.all([chrome.tabs.query({}), chrome.tabGroups.query({})]);
  const snap = buildWorkspace(tabs, groups, { name: `Backup ${defaultName(now).slice(6)}`, now, ownPrefix: own() });
  snap.id = `bk_${now}`;
  if (!snap.tabs.length) return null;
  await setLocal('backups', rotateSnapshots(await getLocal('backups'), snap));
  return snap;
}

export const restoreBackup = async (id) => openWorkspace(id, { list: await getLocal('backups') });

export function registerWorkspaces() {
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === BACKUP_ALARM) takeBackup().catch(console.warn); });
  // create() with an existing name replaces it; guard so each worker start does not reset the period.
  chrome.alarms.get(BACKUP_ALARM).then((a) => {
    if (!a) chrome.alarms.create(BACKUP_ALARM, { delayInMinutes: BACKUP_MINUTES, periodInMinutes: BACKUP_MINUTES });
  });
}

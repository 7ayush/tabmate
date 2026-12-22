// Stale tab nudge: daily alarm flags tabs unviewed 72h+ and badges the action; the review page acts on them.
import { getLocal, setLocal } from './lib/storage.js';
import { findStale, pruneKeeps, KEEP_DAYS } from './lib/stale.js';
import { buildWorkspace } from './workspaces.js';

export const STALE_ALARM = 'stale_review';

export async function listStale(now = Date.now()) {
  const keeps = pruneKeeps(await getLocal('staleKeeps'), now);
  await setLocal('staleKeeps', keeps);
  const settings = await getLocal('settings');
  return findStale(await chrome.tabs.query({}), now, { staleHours: settings.staleHours, keeps });
}

export async function nudge() {
  const n = (await listStale()).length;
  await chrome.action.setBadgeText({ text: n ? String(n) : '' });
  return n;
}

export async function keepTabs(ids, now = Date.now()) {
  const keeps = await getLocal('staleKeeps');
  for (const id of ids) {
    const t = await chrome.tabs.get(id).catch(() => null);
    if (t) keeps[t.url] = now + KEEP_DAYS * 86_400_000;
  }
  await setLocal('staleKeeps', keeps);
}

export const closeTabs = (ids) => chrome.tabs.remove(ids).catch(console.warn);

/** Saves the tabs as a workspace named "Archive <date>", then closes them. */
export async function archiveTabs(ids, now = Date.now()) {
  const tabs = (await Promise.all(ids.map((id) => chrome.tabs.get(id).catch(() => null)))).filter(Boolean);
  if (!tabs.length) return 0;
  const groups = await chrome.tabGroups.query({});
  const ws = buildWorkspace(tabs, groups, { now, name: `Archive ${new Date(now).toISOString().slice(0, 10)}` });
  await setLocal('workspaces', [ws, ...(await getLocal('workspaces'))]);
  await closeTabs(tabs.map((t) => t.id));
  return tabs.length;
}

export function registerStale() {
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === STALE_ALARM) nudge().catch(console.warn); });
  chrome.alarms.get(STALE_ALARM).then((a) => {
    if (!a) chrome.alarms.create(STALE_ALARM, { delayInMinutes: 1, periodInMinutes: 1440 });
  });
}

import { initDefaults, getLocal, setLocal } from './lib/storage.js';
import { runDedupe, runSort } from './lib/tabs-actions.js';
import { popUndo, restoreEntry } from './lib/undo.js';
import { addRule, removeRule, removeRuleById, hardRules } from './lib/blocking.js';
import { addTimedRule, isTimedMode } from './lib/quota.js';
import { registerScreenTime, ensureHeartbeat, reconcile } from './screentime.js';
import { registerScheduler, recompute, saveSchedule, deleteSchedule } from './scheduler.js';
import { registerHibernate } from './hibernate.js';
import { registerWorkspaces, stashAndClear, restoreWorkspace, deleteWorkspace, restoreBackup } from './workspaces.js';
import { registerPomodoro, startPomodoro, stopPomodoro, pomodoroStatus } from './pomodoro.js';
import { registerStale, listStale, keepTabs, closeTabs, archiveTabs } from './stale.js';

const syncBlockRules = () => recompute(0);

chrome.runtime.onInstalled.addListener(async () => {
  await initDefaults();
  await syncBlockRules();
});
chrome.runtime.onStartup.addListener(() => { syncBlockRules(); ensureHeartbeat(); reconcile(); });

// Phase 2: listeners must be registered at top level on every worker start.
registerScreenTime();
registerScheduler();
// Phase 3
registerHibernate();
registerWorkspaces();
registerPomodoro();
registerStale();

chrome.commands.onCommand.addListener((cmd) => {
  if (cmd === 'open-palette') chrome.windows.create({ url: chrome.runtime.getURL('src/palette/palette.html'), type: 'popup', width: 560, height: 420, focused: true });
});

// Real-time dedupe: all state is read from storage on each event (worker is ephemeral).
chrome.tabs.onUpdated.addListener(async (tabId, info) => {
  if (!info.url && info.status !== 'complete') return;
  try {
    const s = await getLocal('settings');
    if (!s.autoDedupeRealtime) return;
    const n = await runDedupe({ scope: 'all', onlyIds: [tabId] });
    if (n) {
      await chrome.action.setBadgeText({ text: String(n) });
      await chrome.alarms.create('clearBadge', { delayInMinutes: 0.5 });
    }
  } catch (e) { console.warn('realtime dedupe failed', e); }
});
chrome.alarms.onAlarm.addListener((a) => { if (a.name === 'clearBadge') chrome.action.setBadgeText({ text: '' }); });

const handlers = {
  dedupe: (m) => runDedupe({ scope: m.scope }).then((closed) => ({ closed })),
  undo: async () => {
    const e = await popUndo();
    return { restored: e ? await restoreEntry(e) : 0 };
  },
  sort: (m) => runSort({ by: m.by, scope: m.scope }).then(() => ({ ok: true })),
  getBlockRules: async () => ({ rules: hardRules(await getLocal('blockRules')) }),
  addBlock: async (m) => {
    await setLocal('blockRules', addRule(await getLocal('blockRules'), m.domain));
    await syncBlockRules();
    return { rules: hardRules(await getLocal('blockRules')) };
  },
  removeBlock: async (m) => {
    await setLocal('blockRules', removeRule(await getLocal('blockRules'), m.domain));
    await syncBlockRules();
    return { rules: hardRules(await getLocal('blockRules')) };
  },
  // Phase 2
  getTimedRules: async () => ({ rules: (await getLocal('blockRules')).filter(isTimedMode) }),
  addTimedRule: async (m) => {
    await setLocal('blockRules', addTimedRule(await getLocal('blockRules'), m));
    return { rules: (await getLocal('blockRules')).filter(isTimedMode) };
  },
  removeTimedRule: async (m) => {
    await setLocal('blockRules', removeRuleById(await getLocal('blockRules'), m.id));
    return { rules: (await getLocal('blockRules')).filter(isTimedMode) };
  },
  getSchedules: async () => ({ schedules: await getLocal('schedules') }),
  saveSchedule: (m) => saveSchedule(m.schedule),
  deleteSchedule: (m) => deleteSchedule(m.id),
  // The 10s countdown is a UX speed bump (client timer, re-checked here), not a security boundary.
  grantPass: async (m) => {
    const rule = (await getLocal('blockRules')).find((r) => r.id === m.ruleId && r.mode === 'friction');
    if (!rule) throw new Error('no such friction rule');
    if (Date.now() - Number(m.t) < 9500) throw new Error('countdown not finished');
    const minutes = m.minutes === 15 ? 15 : 5;
    await setLocal('passes', { ...(await getLocal('passes')), [rule.id]: Date.now() + minutes * 60_000 });
    return { ok: true };
  },
  // Phase 3
  stash: async (m) => ({ workspace: await stashAndClear(m.name) }),
  getWorkspaces: async () => ({ workspaces: await getLocal('workspaces'), backups: await getLocal('backups') }),
  restoreWorkspace: async (m) => ({ opened: await restoreWorkspace(m.id) }),
  deleteWorkspace: async (m) => ({ workspaces: await deleteWorkspace(m.id) }),
  restoreBackup: async (m) => ({ opened: await restoreBackup(m.id) }),
  pomodoroStart: async (m) => ({ state: await startPomodoro(m.cfg) }),
  pomodoroStop: async () => { await stopPomodoro(); return { ok: true }; },
  pomodoroStatus: async () => ({ state: await pomodoroStatus() }),
  getStale: async () => ({ tabs: (await listStale()).map(({ id, title, url, lastAccessed }) => ({ id, title, url, lastAccessed })) }),
  staleKeep: async (m) => { await keepTabs(m.ids); return { ok: true }; },
  staleArchive: async (m) => ({ archived: await archiveTabs(m.ids) }),
  staleClose: async (m) => { await closeTabs(m.ids); return { ok: true }; },
};

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (sender.id !== chrome.runtime.id) return false;
  const h = handlers[msg?.type];
  if (!h) return false;
  h(msg).then(send, (e) => send({ error: String(e) }));
  return true;
});

// Screen time engine. Chrome-bound. Service workers restart at any time, so NO state lives in globals:
// the in-flight session is in chrome.storage.session, totals in chrome.storage.local.
import { getLocal, setLocal, getSession, setSession, clearSession } from './lib/storage.js';
import { splitByDay, addToLogs, shouldTrack } from './lib/timeacc.js';
import { deriveKeys, isTimedMode } from './lib/quota.js';
import { isSkippableUrl, getDomain } from './lib/url.js';
import { rollupOldLogs } from './lib/rollup.js';
import { enforceTab, enforceAll } from './enforce.js';

export const HEARTBEAT = 'screentime_heartbeat';
const IDLE_SECONDS = 60;

// Serialises read-modify-write cycles within one worker lifetime (a mutex, not state).
let queue = Promise.resolve();
const serial = (fn) => (queue = queue.then(fn).catch((e) => console.warn('screentime', e)));

/** Who (if anyone) is currently being engaged with? */
async function resolveTarget() {
  const win = await chrome.windows.getLastFocused().catch(() => null);
  const focused = !!win && win.focused && win.id !== chrome.windows.WINDOW_ID_NONE;
  if (!focused) return { target: null, idle: false };
  const [tab] = await chrome.tabs.query({ active: true, windowId: win.id });
  if (!tab?.url || isSkippableUrl(tab.url) || !/^https?:/.test(tab.url)) return { target: null, idle: false };
  const idleState = await chrome.idle.queryState(IDLE_SECONDS);
  if (!shouldTrack({ windowFocused: true, idleState, audible: !!tab.audible })) return { target: null, idle: idleState === 'idle' };
  const rules = (await getLocal('blockRules')).filter(isTimedMode);
  return { target: { domain: getDomain(tab.url), keys: deriveKeys(tab.url, rules), tabId: tab.id }, idle: false };
}

async function flush(session, endMs) {
  const segs = splitByDay(session.lastCheckpoint, endMs);
  if (!segs.length) return;
  await setLocal('screenTimeLogs', addToLogs(await getLocal('screenTimeLogs'), segs, session.keys));
}

/** Flush the stored session up to now and start/continue/stop it to match what the user is doing. */
export function reconcile() {
  return serial(async () => {
    const now = Date.now();
    const session = await getSession('activeSession');
    const { target, idle } = await resolveTarget();
    // When going idle, the 60s of inactivity already elapsed must not count.
    const end = idle ? now - IDLE_SECONDS * 1000 : now;
    if (session) await flush(session, Math.max(session.lastCheckpoint, end));
    if (!target) return clearSession('activeSession');
    const same = session && session.domain === target.domain && session.keys.join() === target.keys.join();
    await setSession('activeSession', {
      domain: target.domain,
      keys: target.keys,
      startTime: same ? session.startTime : now,
      lastCheckpoint: now,
    });
  });
}

/** Once a day: move logs older than 90 days into weekly rollups. */
export function runRollup() {
  return serial(async () => {
    const r = rollupOldLogs(await getLocal('screenTimeLogs'), await getLocal('screenTimeWeekly'), Date.now());
    if (!r.changed) return;
    await setLocal('screenTimeLogs', r.logs);
    await setLocal('screenTimeWeekly', r.weekly);
  });
}

export async function ensureHeartbeat() {
  if (!(await chrome.alarms.get(HEARTBEAT))) await chrome.alarms.create(HEARTBEAT, { periodInMinutes: 1 });
}

export async function tick() {
  await reconcile();
  await enforceAll();
  await runRollup();
}

/** Call once at worker top level so listeners exist when the worker wakes for an event. */
export function registerScreenTime() {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);
  const onChange = async () => { await reconcile(); const [t] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }); if (t) await enforceTab(t); };
  chrome.tabs.onActivated.addListener(onChange);
  chrome.tabs.onUpdated.addListener((id, info, tab) => {
    if (info.url || info.audible !== undefined || info.status === 'complete') {
      reconcile();
      enforceTab(tab);
    }
  });
  chrome.tabs.onRemoved.addListener(() => reconcile());
  chrome.windows.onFocusChanged.addListener(() => reconcile());
  chrome.idle.onStateChanged.addListener(() => reconcile());
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === HEARTBEAT || a.name === 'quota_check') tick(); });
  ensureHeartbeat();
}

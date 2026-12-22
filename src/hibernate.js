// Tab hibernation: periodic sweep discards idle background tabs. Chrome-bound; rules are in lib/hibernate.js.
import { getLocal } from './lib/storage.js';
import { planDiscard } from './lib/hibernate.js';

export const SWEEP_ALARM = 'hibernate_sweep';

export async function sweep(now = Date.now()) {
  const settings = await getLocal('settings');
  const tabs = await chrome.tabs.query({});
  let n = 0;
  for (const id of planDiscard(tabs, { autoSuspendMinutes: settings.autoSuspendMinutes, whitelist: settings.hibernateWhitelist }, now)) {
    try { await chrome.tabs.discard(id); n++; } catch (e) { console.warn('discard failed', e); }
  }
  return n;
}

export function registerHibernate() {
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === SWEEP_ALARM) sweep().catch(console.warn); });
  chrome.alarms.get(SWEEP_ALARM).then((a) => {
    if (!a) chrome.alarms.create(SWEEP_ALARM, { delayInMinutes: 5, periodInMinutes: 5 });
  });
}

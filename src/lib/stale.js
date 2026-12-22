import { isSkippableUrl } from './url.js';

export const STALE_HOURS = 72;
export const KEEP_DAYS = 7;

/** Pure. Tabs not viewed for staleHours. keeps: { url: untilMs } snoozed by "Keep". */
export function findStale(tabs, now, { staleHours = STALE_HOURS, keeps = {} } = {}) {
  return tabs.filter((t) =>
    !t.pinned && !t.active && !t.audible && !isSkippableUrl(t.url) &&
    typeof t.lastAccessed === 'number' && now - t.lastAccessed >= staleHours * 3_600_000 &&
    !(keeps[t.url] > now));
}

/** Pure. Drops expired keeps. */
export const pruneKeeps = (keeps, now) => Object.fromEntries(Object.entries(keeps).filter(([, until]) => until > now));

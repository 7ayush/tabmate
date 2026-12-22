import { isSkippableUrl, getDomain } from './url.js';

export const DEFAULT_AUTO_SUSPEND_MINUTES = 30;

export function isWhitelisted(url, whitelist = []) {
  const d = getDomain(url);
  return !!d && whitelist.some((w) => d === w || d.endsWith(`.${w}`));
}

/** Pure. True when chrome.tabs.discard should be called on this tab. Needs tab.lastAccessed (Chrome 121+). */
export function canDiscard(tab, { autoSuspendMinutes, whitelist = [] }, now) {
  if (!autoSuspendMinutes || autoSuspendMinutes <= 0) return false;
  if (tab.pinned || tab.audible || tab.active || tab.discarded) return false;
  if (isSkippableUrl(tab.url) || isWhitelisted(tab.url, whitelist)) return false;
  if (typeof tab.lastAccessed !== 'number') return false;
  return now - tab.lastAccessed >= autoSuspendMinutes * 60_000;
}

export const planDiscard = (tabs, settings, now) => tabs.filter((t) => canDiscard(t, settings, now)).map((t) => t.id);

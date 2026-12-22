import { isSkippableUrl, normalizeUrl } from './url.js';

/**
 * Pure. tabs: [{id, windowId, index, url, pinned, audible}]
 * Returns { closeIds, kept: {normalizedUrl: id} }.
 * Keep lowest (windowId, index); a pinned duplicate beats an unpinned earlier one.
 */
export function planDedupe(tabs, { mode = 'standard' } = {}) {
  const ordered = [...tabs].sort((a, b) => a.windowId - b.windowId || a.index - b.index);
  const groups = new Map();
  for (const t of ordered) {
    if (t.audible || isSkippableUrl(t.url)) continue;
    const key = normalizeUrl(t.url, mode);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(t);
  }
  const closeIds = [];
  const kept = {};
  for (const [key, list] of groups) {
    const canonical = list.find((t) => t.pinned) || list[0];
    kept[key] = canonical.id;
    for (const t of list) if (t.id !== canonical.id) closeIds.push(t.id);
  }
  return { closeIds, kept };
}

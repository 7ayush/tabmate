import { getDomain } from './url.js';

const cmpStr = (a, b) => (a || '').localeCompare(b || '', undefined, { sensitivity: 'base' });

export const comparators = {
  domain: (a, b) => cmpStr(getDomain(a.url), getDomain(b.url)) || cmpStr(a.title, b.title),
  title: (a, b) => cmpStr(a.title, b.title),
  // most recently used first
  recency: (a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0),
};

/**
 * Pure. Tabs of ONE window. Pinned stay first and untouched. Unpinned tabs are
 * sorted inside each contiguous run of the same groupId, so groups stay intact.
 * Returns the full tab-id order for the window.
 */
export function planSort(tabs, by = 'domain') {
  const cmp = comparators[by];
  if (!cmp) throw new Error(`Unknown sort: ${by}`);
  const ordered = [...tabs].sort((a, b) => a.index - b.index);
  const pinned = ordered.filter((t) => t.pinned);
  const rest = ordered.filter((t) => !t.pinned);
  const out = [];
  for (let i = 0; i < rest.length; ) {
    let j = i;
    const g = rest[i].groupId ?? -1;
    while (j < rest.length && (rest[j].groupId ?? -1) === g) j++;
    out.push(...rest.slice(i, j).sort((a, b) => cmp(a, b) || a.index - b.index));
    i = j;
  }
  return [...pinned, ...out].map((t) => t.id);
}

import { planDedupe } from './dedupe.js';
import { planSort } from './sort.js';
import { pushUndo } from './undo.js';
import { getLocal } from './storage.js';

async function queryTabs(scope) {
  try {
    return await chrome.tabs.query(scope === 'all' ? {} : { currentWindow: true });
  } catch (e) { console.warn('tabs.query failed', e); return []; }
}

/** Closes duplicates, saves undo entry. Returns count closed. onlyIds limits closing to those ids. */
export async function runDedupe({ scope = 'current', onlyIds = null } = {}) {
  const settings = await getLocal('settings');
  const tabs = await queryTabs(scope);
  let { closeIds } = planDedupe(tabs, { mode: settings.dedupeMode });
  if (onlyIds) closeIds = closeIds.filter((id) => onlyIds.includes(id));
  if (!closeIds.length) return 0;
  const byId = new Map(tabs.map((t) => [t.id, t]));
  const saved = closeIds.map((id) => byId.get(id)).map((t) => ({ url: t.url, pinned: t.pinned, windowId: t.windowId, index: t.index }));
  try {
    await chrome.tabs.remove(closeIds);
  } catch (e) { console.warn('tabs.remove failed', e); return 0; }
  await pushUndo({ type: 'dedupe', tabs: saved });
  return closeIds.length;
}

export async function runSort({ by = 'domain', scope = 'current' } = {}) {
  const tabs = await queryTabs(scope);
  const wins = new Map();
  for (const t of tabs) (wins.get(t.windowId) || wins.set(t.windowId, []).get(t.windowId)).push(t);
  for (const list of wins.values()) {
    const order = planSort(list, by);
    for (let i = 0; i < order.length; i++) {
      try { await chrome.tabs.move(order[i], { index: i }); } catch (e) { console.warn('tabs.move failed', e); }
    }
  }
}

/** Pure. Display label for a stored tab: title, else domain, else url. tooltip always carries title + url. */
export function tabLabel(tab, max = 60) {
  let host = '';
  try { host = new URL(tab.url).hostname.replace(/^www\./, ''); } catch { /* not a URL */ }
  const full = (tab.title || '').trim() || host || tab.url || '(untitled)';
  const text = full.length > max ? `${full.slice(0, max - 1)}…` : full;
  const tooltip = [(tab.title || '').trim(), tab.url].filter(Boolean).join('\n') || full;
  return { text, tooltip };
}

/** Pure. "Restored N tab(s)" confirmation text. */
export const restoredText = (n) => `Restored ${n} tab${n === 1 ? '' : 's'}`;

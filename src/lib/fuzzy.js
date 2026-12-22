/** Pure. Subsequence match. Returns a score (higher is better) or null when query is not a subsequence. */
export function fuzzyScore(query, text) {
  const q = String(query || '').toLowerCase().replace(/\s+/g, '');
  const t = String(text || '').toLowerCase();
  if (!q) return 0;
  let score = 0, ti = 0, prev = -2;
  for (const ch of q) {
    const i = t.indexOf(ch, ti);
    if (i < 0) return null;
    score += 1;
    if (i === prev + 1) score += 3; // consecutive run
    if (i === 0 || /[\s/._:-]/.test(t[i - 1])) score += 2; // word start
    score -= Math.min(i - ti, 5) * 0.1; // gap penalty
    prev = i;
    ti = i + 1;
  }
  return score - t.length * 0.01; // prefer shorter text
}

/** Pure. items filtered and sorted by best score over getText(item) strings. Empty query keeps order. */
export function fuzzyFilter(items, query, getText = (x) => `${x.title || ''} ${x.url || ''}`, limit = 50) {
  if (!String(query || '').trim()) return items.slice(0, limit);
  const scored = [];
  for (const it of items) {
    const s = fuzzyScore(query, getText(it));
    if (s !== null) scored.push([s, it]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, limit).map((p) => p[1]);
}

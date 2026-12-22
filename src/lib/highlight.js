/** Pure. Indices of text matched by the query subsequence (same walk as fuzzyScore), or [] when no match. */
export function matchIndices(query, text) {
  const q = String(query || '').toLowerCase().replace(/\s+/g, '');
  const t = String(text || '').toLowerCase();
  const out = [];
  let ti = 0;
  for (const ch of q) {
    const i = t.indexOf(ch, ti);
    if (i < 0) return [];
    out.push(i);
    ti = i + 1;
  }
  return out;
}

/** Pure. Splits text into [{text, hit}] runs for the given indices. */
export function splitByIndices(text, indices) {
  const set = new Set(indices);
  const runs = [];
  [...String(text)].forEach((ch, i) => {
    const hit = set.has(i);
    const last = runs[runs.length - 1];
    if (last && last.hit === hit) last.text += ch;
    else runs.push({ text: ch, hit });
  });
  return runs;
}

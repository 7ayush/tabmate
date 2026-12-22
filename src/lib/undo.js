const KEY = 'undoStack';
const MAX = 20;

export async function pushUndo(entry) {
  const { [KEY]: s = [] } = await chrome.storage.session.get(KEY);
  s.push({ ...entry, at: Date.now() });
  await chrome.storage.session.set({ [KEY]: s.slice(-MAX) });
}

export async function popUndo() {
  const { [KEY]: s = [] } = await chrome.storage.session.get(KEY);
  const e = s.pop();
  await chrome.storage.session.set({ [KEY]: s });
  return e;
}

/** entry: {type:'dedupe', tabs:[{url,pinned,windowId,index}]} */
export async function restoreEntry(entry) {
  let n = 0;
  for (const t of entry.tabs) {
    try {
      await chrome.tabs.create({ url: t.url, pinned: t.pinned, windowId: t.windowId, index: t.index, active: false });
      n++;
    } catch {
      try { await chrome.tabs.create({ url: t.url, active: false }); n++; } catch { /* window gone */ }
    }
  }
  return n;
}

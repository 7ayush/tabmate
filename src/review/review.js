import { send } from '../lib/bridge.js';

const $ = (id) => document.getElementById(id);
let tabs = [];

async function load() {
  tabs = (await send({ type: 'getStale' })).tabs;
  $('closeAll').hidden = !tabs.length;
  $('list').replaceChildren(...tabs.map((t) => {
    const li = document.createElement('li');
    const tx = document.createElement('span');
    tx.className = 'li-text';
    tx.textContent = `${t.title || t.url} `;
    const sm = document.createElement('small');
    sm.textContent = `${Math.floor((Date.now() - t.lastAccessed) / 3_600_000)}h ago`;
    tx.append(sm);
    li.append(tx);
    const acts = document.createElement('span');
    acts.className = 'li-actions';
    li.append(acts);
    for (const [label, type] of [['Archive', 'staleArchive'], ['Keep', 'staleKeep'], ['Close', 'staleClose']]) {
      const b = document.createElement('button');
      b.className = 'btn-sm';
      b.textContent = label;
      b.onclick = async () => { await send({ type, ids: [t.id] }); load(); };
      acts.append(b);
    }
    return li;
  }));
  send({ type: 'getStale' }).then((r) => chrome.action.setBadgeText({ text: r.tabs.length ? String(r.tabs.length) : '' }));
}
$('closeAll').onclick = async () => {
  if (confirm(`Close ${tabs.length} stale tabs?`)) { await send({ type: 'staleClose', ids: tabs.map((t) => t.id) }); load(); }
};
load();

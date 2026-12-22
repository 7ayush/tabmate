import { fuzzyFilter } from '../lib/fuzzy.js';
import { send } from '../lib/bridge.js';
import { matchIndices, splitByIndices } from '../lib/highlight.js';

const $ = (id) => document.getElementById(id);
const COMMANDS = [
  { kind: 'cmd', title: 'Close duplicate tabs', run: () => send({ type: 'dedupe', scope: 'all' }) },
  { kind: 'cmd', title: 'Start focus block 25/5', run: () => send({ type: 'pomodoroStart', cfg: { preset: '25/5' } }) },
  { kind: 'cmd', title: 'Start focus block 50/10', run: () => send({ type: 'pomodoroStart', cfg: { preset: '50/10' } }) },
  { kind: 'cmd', title: 'Stop focus block', run: () => send({ type: 'pomodoroStop' }) },
  { kind: 'cmd', title: 'Stash and clear tabs', run: () => send({ type: 'stash' }) },
];
let items = [], shown = [], sel = 0;

async function load() {
  const tabs = await chrome.tabs.query({});
  items = [...COMMANDS, ...tabs.filter((t) => t.url && !t.url.startsWith(location.origin)).map((t) => ({ kind: 'tab', id: t.id, windowId: t.windowId, title: t.title || t.url, url: t.url }))];
  render();
}

function render() {
  shown = fuzzyFilter(items, $('q').value, (x) => (x.kind === 'cmd' ? x.title : `${x.title} ${x.url}`));
  sel = Math.min(sel, Math.max(0, shown.length - 1));
  const q = $('q').value;
  const mark = (text) => splitByIndices(text, matchIndices(q, text)).map((r) => {
    if (!r.hit) return document.createTextNode(r.text);
    const m = document.createElement('mark');
    m.textContent = r.text;
    return m;
  });
  const span = (cls, nodes) => { const e = document.createElement('span'); e.className = cls; e.append(...nodes); return e; };
  if (!shown.length) {
    const li = document.createElement('li');
    li.className = 'palette-empty';
    li.textContent = 'No matches';
    $('list').replaceChildren(li);
    return;
  }
  $('list').replaceChildren(...shown.map((it, i) => {
    const li = document.createElement('li');
    li.className = i === sel ? 'sel' : '';
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === sel));
    li.append(span('p-kind', [document.createTextNode(it.kind === 'cmd' ? 'Cmd' : 'Tab')]), span('p-title', mark(it.title)));
    if (it.kind === 'tab') li.append(span('p-url', [document.createTextNode(it.url)]));
    li.onclick = () => run(it);
    if (i === sel) li.scrollIntoView({ block: 'nearest' });
    return li;
  }));
}

async function run(it) {
  if (!it) return;
  if (it.kind === 'cmd') await it.run();
  else { await chrome.tabs.update(it.id, { active: true }); await chrome.windows.update(it.windowId, { focused: true }); }
  window.close();
}

$('q').oninput = () => { sel = 0; render(); };
$('q').onkeydown = (e) => {
  if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); render(); e.preventDefault(); }
  else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
  else if (e.key === 'Enter') run(shown[sel]);
  else if (e.key === 'Escape') window.close();
};
load();

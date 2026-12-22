import { send, mountBlockList } from '../lib/bridge.js';
import { mountMore, mountHint, openDashboard } from './more.js';
import { tabLabel, restoredText } from '../lib/tablabel.js';

const $ = (id) => document.getElementById(id);
let timer;

function toast(text, undoable) {
  $('toastText').textContent = text;
  $('undo').hidden = !undoable;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 5000);
}

$('dedupe').onclick = async () => {
  const { closed } = await send({ type: 'dedupe', scope: $('scope').value });
  toast(`Closed ${closed} duplicate tab${closed === 1 ? '' : 's'}`, closed > 0);
};
$('undo').onclick = async () => {
  const { restored } = await send({ type: 'undo' });
  clearTimeout(timer);
  toast(`Restored ${restored} tab${restored === 1 ? '' : 's'}`, false);
};
document.querySelectorAll('[data-sort]').forEach((b) => {
  b.onclick = async () => { await send({ type: 'sort', by: b.dataset.sort, scope: $('scope').value }); toast('Sorted', false); };
});
$('dash').onclick = (e) => { e.preventDefault(); openDashboard(); };
mountBlockList({ input: $('domain'), addBtn: $('add'), list: $('rules') });

function wsItem(w) {
  const li = document.createElement('li');
  li.className = 'ws-item';
  const head = document.createElement('div');
  head.className = 'ws-head';
  const t = document.createElement('span');
  t.className = 'li-text';
  t.textContent = `${w.name} (${w.tabs.length})`;
  const note = document.createElement('small');
  note.className = 'ws-note';
  note.setAttribute('role', 'status');
  let noteTimer;
  const acts = document.createElement('span');
  acts.className = 'li-actions';
  const r = document.createElement('button');
  r.className = 'btn-sm';
  r.textContent = 'Restore';
  r.onclick = async () => {
    // Buttons stay enabled; no re-render, so several workspaces can be restored in a row.
    try {
      const { opened } = await send({ type: 'restoreWorkspace', id: w.id });
      note.textContent = restoredText(opened ?? w.tabs.length);
    } catch { note.textContent = 'Restore failed'; }
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => { note.textContent = ''; }, 3000);
  };
  const d = document.createElement('button');
  d.className = 'btn-sm btn-danger';
  d.textContent = 'Delete';
  d.onclick = async () => { await send({ type: 'deleteWorkspace', id: w.id }); li.remove(); };
  acts.append(r, d);
  head.append(t, acts);
  const names = document.createElement('ul');
  names.className = 'ws-tabs';
  names.append(...w.tabs.map((tab) => {
    const x = document.createElement('li');
    const l = tabLabel(tab);
    x.textContent = l.text;
    x.title = l.tooltip;
    return x;
  }));
  li.append(head, note, names);
  return li;
}
async function renderWs() {
  const { workspaces } = await send({ type: 'getWorkspaces' });
  $('ws').replaceChildren(...workspaces.map(wsItem));
}
$('stash').onclick = async () => {
  const { workspace } = await send({ type: 'stash' });
  toast(workspace ? `Stashed ${workspace.tabs.length} tabs` : 'Nothing to stash', false);
  renderWs();
};
async function renderPomo() {
  const { state } = await send({ type: 'pomodoroStatus' });
  $('pomoState').textContent = state.phase === 'idle' ? '' : `${state.phase} ${Math.ceil(state.remainingMs / 60000)}m left`;
}
document.querySelectorAll('[data-pomo]').forEach((b) => {
  b.onclick = async () => { await send({ type: 'pomodoroStart', cfg: { preset: b.dataset.pomo } }); renderPomo(); };
});
$('pomoStop').onclick = async () => { await send({ type: 'pomodoroStop' }); renderPomo(); };
renderWs();
renderPomo();
mountMore($('more'));
mountHint($('hint'));

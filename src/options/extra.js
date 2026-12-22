// Hash router for the dashboard + the Workspaces and Pomodoro sections.
import { send } from '../lib/bridge.js';
import { sectionFromHash } from '../lib/sections.js';

const $ = (id) => document.getElementById(id);

function show() {
  const key = sectionFromHash(location.hash);
  const el = key && $(key);
  if (!el) return;
  el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
  if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
  el.focus({ preventScroll: true });
}
addEventListener('hashchange', show);
addEventListener('load', show);

const row = (text, label, fn, danger) => {
  const e = document.createElement('li');
  const t = document.createElement('span'); t.className = 'li-text'; t.textContent = text;
  const b = document.createElement('button'); b.className = `btn-sm${danger ? ' btn-danger' : ''}`; b.textContent = label; b.onclick = fn;
  e.append(t, b); return e;
};
const empty = (t) => { const e = document.createElement('li'); e.className = 'muted'; e.textContent = t; return e; };

async function renderWs() {
  const { workspaces, backups } = await send({ type: 'getWorkspaces' });
  $('wsList').replaceChildren(...(workspaces.length ? workspaces.map((w) => row(`${w.name} (${w.tabs.length})`, 'Restore', () => send({ type: 'restoreWorkspace', id: w.id }))) : [empty('No workspaces yet. Use "Stash & clear tabs" in the popup.')]));
  $('bkList').replaceChildren(...(backups.length ? backups.map((b) => row(`${b.name} (${b.tabs.length})`, 'Restore', () => send({ type: 'restoreBackup', id: b.id }))) : [empty('No backups yet.')]));
}
async function renderPomo() {
  const { state } = await send({ type: 'pomodoroStatus' });
  $('pomoState').textContent = state.phase === 'idle' ? '' : `${state.phase} ${Math.ceil(state.remainingMs / 60000)}m left`;
}
document.querySelectorAll('#pomodoro [data-pomo]').forEach((b) => { b.onclick = async () => { await send({ type: 'pomodoroStart', cfg: { preset: b.dataset.pomo } }); renderPomo(); }; });
$('pomoStop').onclick = async () => { await send({ type: 'pomodoroStop' }); renderPomo(); };
renderWs(); renderPomo();

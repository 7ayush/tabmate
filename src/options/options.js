import { getLocal, setLocal } from '../lib/storage.js';
import { mountBlockList, send } from '../lib/bridge.js';
import { renderBarChart, fmtDuration } from './charts.js';
import { dailySeries, weeklySeries, topDomains } from '../lib/rollup.js';
import { dayKey } from '../lib/timeacc.js';
import { parseWindows } from '../lib/schedule.js';
import { usageForRule } from '../lib/quota.js';

const $ = (id) => document.getElementById(id);
const li = (text, onRemove, label = 'Remove') => {
  const e = document.createElement('li');
  const t = document.createElement('span');
  t.className = 'li-text';
  t.textContent = text;
  e.append(t);
  if (onRemove) { const b = document.createElement('button'); b.className = 'btn-sm btn-danger'; b.textContent = label; b.onclick = onRemove; e.append(b); }
  return e;
};

// Settings + hard blocklist (Phase 1)
const s = await getLocal('settings');
$('dedupeMode').value = s.dedupeMode;
$('autoDedupeRealtime').checked = s.autoDedupeRealtime;
const save = async () => setLocal('settings', { ...(await getLocal('settings')), dedupeMode: $('dedupeMode').value, autoDedupeRealtime: $('autoDedupeRealtime').checked });
$('dedupeMode').onchange = save;
$('autoDedupeRealtime').onchange = save;
mountBlockList({ input: $('domain'), addBtn: $('add'), list: $('rules') });

// Screen time charts
async function renderStats() {
  const [logs, weekly] = await Promise.all([getLocal('screenTimeLogs'), getLocal('screenTimeWeekly')]);
  const now = Date.now();
  renderBarChart($('chartDaily'), dailySeries(logs, now, 7));
  renderBarChart($('chartWeekly'), weeklySeries(logs, weekly, now, 12));
  const today = logs[dayKey(now)] || {};
  $('today').replaceChildren(...topDomains(today, 10).map(([d, sec]) => li(`${d}: ${fmtDuration(sec)}`)));
}
renderStats();

// Daily limits
async function renderQuotas(rules) {
  const logs = await getLocal('screenTimeLogs');
  const today = logs[dayKey(Date.now())] || {};
  $('quotas').replaceChildren(...rules.map((r) => li(
    r.mode === 'quota' ? `${r.domain}: ${fmtDuration(usageForRule(r, today))} of ${fmtDuration(r.dailyLimitSeconds)}` : `${r.domain}: friction`,
    async () => renderQuotas((await send({ type: 'removeTimedRule', id: r.id })).rules),
  )));
}
$('qAdd').onclick = async () => {
  const r = await send({ type: 'addTimedRule', pattern: $('qPattern').value, mode: $('qMode').value, limitMinutes: Number($('qMinutes').value) });
  $('qPattern').value = '';
  renderQuotas(r.rules);
};
renderQuotas((await send({ type: 'getTimedRules' })).rules);

// Schedules
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
$('sDays').replaceChildren(...DAYS.map((d, i) => {
  const l = document.createElement('label');
  l.className = 'chip';
  l.innerHTML = `<input type="checkbox" value="${i}"> ${d}`;
  return l;
}));
let editingId;
const msg = (t) => { $('sMsg').textContent = t; };
const reply = (r) => {
  if (r.error === 'strict_cooldown') msg(`Strict mode: wait ${Math.ceil(r.retryInMs / 1000)}s, then repeat this action to confirm.`);
  else if (r.error) msg('Please fill in days, a valid window (HH:MM-HH:MM) and sites.');
  else msg('');
  renderSchedules(r.schedules);
};
function renderSchedules(list) {
  $('schedules').replaceChildren(...list.map((sch) => {
    const e = li(`${sch.name} [${sch.days.map((d) => DAYS[d]).join(',')}] ${sch.windows.map((w) => `${w.start}-${w.end}`).join(', ')} → ${sch.domains.join(', ')}${sch.strict ? ' (strict)' : ''}${sch.enabled ? '' : ' (off)'}`);
    const acts = document.createElement('span');
    acts.className = 'li-actions';
    e.append(acts);
    const mk = (t, fn) => { const b = document.createElement('button'); b.className = 'btn-sm'; b.textContent = t; b.onclick = fn; acts.append(b); return b; };
    mk(sch.enabled ? 'Disable' : 'Enable', async () => reply(await send({ type: 'saveSchedule', schedule: { ...sch, enabled: !sch.enabled } })));
    mk('Edit', () => {
      editingId = sch.id;
      $('sName').value = sch.name;
      $('sWindows').value = sch.windows.map((w) => `${w.start}-${w.end}`).join(', ');
      $('sDomains').value = sch.domains.join(', ');
      $('sStrict').checked = sch.strict;
      for (const c of $('sDays').querySelectorAll('input')) c.checked = sch.days.includes(Number(c.value));
    });
    mk('Delete', async () => reply(await send({ type: 'deleteSchedule', id: sch.id })));
    return e;
  }));
}
$('sSave').onclick = async () => {
  const windows = parseWindows($('sWindows').value);
  const { normalizeDomain } = await import('../lib/blocking.js');
  const domains = $('sDomains').value.split(',').map(normalizeDomain).filter(Boolean);
  const days = [...$('sDays').querySelectorAll('input:checked')].map((c) => Number(c.value));
  const existing = (await send({ type: 'getSchedules' })).schedules.find((x) => x.id === editingId);
  reply(await send({ type: 'saveSchedule', schedule: { id: editingId, name: $('sName').value, enabled: existing?.enabled ?? true, strict: $('sStrict').checked, days, windows: windows || [], domains } }));
  if (!$('sMsg').textContent) editingId = undefined;
};
renderSchedules((await send({ type: 'getSchedules' })).schedules);

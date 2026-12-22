// Pure log aggregation and chart series.
import { dayKey, dayTotal } from './timeacc.js';

const parseDay = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

/** Monday (local) of the week containing day "YYYY-MM-DD". */
export function weekStart(day) {
  const d = parseDay(day);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return dayKey(d.getTime());
}

/** Moves days older than keepDays from logs into weekly[weekStart][key]. Pure; returns {logs, weekly, changed}. */
export function rollupOldLogs(logs, weekly, nowMs, keepDays = 90) {
  const n = new Date(nowMs);
  const cutoff = dayKey(new Date(n.getFullYear(), n.getMonth(), n.getDate() - keepDays).getTime());
  const nextLogs = {}, nextWeekly = structuredClone(weekly || {});
  let changed = false;
  for (const [day, keys] of Object.entries(logs || {})) {
    if (day >= cutoff) { nextLogs[day] = keys; continue; }
    changed = true;
    const w = (nextWeekly[weekStart(day)] ||= {});
    for (const [k, v] of Object.entries(keys)) w[k] = Math.round(((w[k] || 0) + v) * 1000) / 1000;
  }
  return { logs: nextLogs, weekly: nextWeekly, changed };
}

/** Last n days, oldest first: [{label: "YYYY-MM-DD", seconds}] */
export function dailySeries(logs, nowMs, n = 7) {
  const d = new Date(nowMs);
  return Array.from({ length: n }, (_, i) => {
    const day = dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() - (n - 1 - i)).getTime());
    return { label: day, seconds: dayTotal(logs[day]) };
  });
}

/** Last n weeks (Monday-start), oldest first, from rollups plus still-daily logs. */
export function weeklySeries(logs, weekly, nowMs, n = 12) {
  const cur = parseDay(weekStart(dayKey(nowMs)));
  const totals = {};
  for (const [w, keys] of Object.entries(weekly || {})) totals[w] = (totals[w] || 0) + dayTotal(keys);
  for (const [day, keys] of Object.entries(logs || {})) { const w = weekStart(day); totals[w] = (totals[w] || 0) + dayTotal(keys); }
  return Array.from({ length: n }, (_, i) => {
    const label = dayKey(new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 7 * (n - 1 - i)).getTime());
    return { label, seconds: totals[label] || 0 };
  });
}

export const topDomains = (dayLogs = {}, limit = 5) =>
  Object.entries(dayLogs).filter(([k]) => !k.includes('/')).sort((a, b) => b[1] - a[1]).slice(0, limit);

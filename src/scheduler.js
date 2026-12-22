// Schedules: compute next transition, register alarms, toggle DNR hard-block rules. Chrome-bound.
import { getLocal, setLocal } from './lib/storage.js';
import { buildDnrRules, buildScheduleDnrRules, buildPomodoroDnrRules } from './lib/blocking.js';
import { activeBlocklist } from './lib/pomodoro.js';
import { activeScheduleIds, nextTransition, nextMidnight, requestChange, normalizeSchedule } from './lib/schedule.js';

export const TRANSITION = 'schedule_transition';
export const MIDNIGHT = 'schedule_midnight';

/** Replace all dynamic DNR rules: Phase 1 hard blocks + rules for currently active schedules. */
export async function syncRules(now = Date.now()) {
  const [rules, schedules, pomo] = await Promise.all([getLocal('blockRules'), getLocal('schedules'), getLocal('pomodoro')]);
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id),
    addRules: [...buildDnrRules(rules), ...buildScheduleDnrRules(schedules, activeScheduleIds(schedules, now)), ...buildPomodoroDnrRules(activeBlocklist(pomo))],
  });
}

export async function rescheduleAlarms(now = Date.now()) {
  const when = nextTransition(await getLocal('schedules'), now);
  if (when) await chrome.alarms.create(TRANSITION, { when });
  else await chrome.alarms.clear(TRANSITION);
  await chrome.alarms.create(MIDNIGHT, { when: nextMidnight(now) });
}

/** Startup, install, alarm and edit all funnel here. +1s skew so an alarm firing a hair early still sees the new state. */
export async function recompute(skewMs = 1000) {
  const now = Date.now() + skewMs;
  await syncRules(now);
  await rescheduleAlarms(now);
}

export function registerScheduler() {
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === TRANSITION || a.name === MIDNIGHT) recompute().catch(console.warn); });
  recompute(0).catch(console.warn); // every worker start
}

/** Returns {schedules} on success, or {error, retryInMs} when strict mode makes the caller wait. */
async function gated(id, apply) {
  const schedules = await getLocal('schedules');
  const g = requestChange({ existing: schedules.find((s) => s.id === id), cooldowns: await getLocal('scheduleCooldowns'), now: Date.now() });
  await setLocal('scheduleCooldowns', g.cooldowns);
  if (!g.allow) return { error: 'strict_cooldown', retryInMs: g.retryInMs, schedules };
  const next = apply(schedules);
  if (!next) return { error: 'invalid', schedules };
  await setLocal('schedules', next);
  await recompute(0);
  return { schedules: next };
}

export const saveSchedule = (input) => gated(input.id, (list) => {
  const s = normalizeSchedule(input, list);
  if (!s) return null;
  return list.some((x) => x.id === s.id) ? list.map((x) => (x.id === s.id ? s : x)) : [...list, s];
});
export const deleteSchedule = (id) => gated(id, (list) => list.filter((s) => s.id !== id));

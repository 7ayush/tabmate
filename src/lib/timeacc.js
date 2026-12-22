// Pure time accumulation. No chrome APIs.
export const MAX_GAP_SEC = 150; // heartbeat is 60s; a longer gap means the worker/computer slept, so don't over-count

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

/** [{day, seconds}] for startMs..endMs, split at local midnight, capped to maxGapSec total. */
export function splitByDay(startMs, endMs, maxGapSec = MAX_GAP_SEC) {
  if (!(endMs > startMs)) return [];
  const end = Math.min(endMs, startMs + maxGapSec * 1000);
  const out = [];
  let cur = startMs;
  while (cur < end) {
    const d = new Date(cur);
    const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
    const segEnd = Math.min(end, nextMidnight);
    out.push({ day: dayKey(cur), seconds: Math.round(segEnd - cur) / 1000 });
    cur = segEnd;
  }
  return out;
}

/** Returns a new logs object with every segment added to each key. Input is not mutated. */
export function addToLogs(logs, segments, keys) {
  const next = { ...logs };
  for (const { day, seconds } of segments) {
    const d = { ...(next[day] || {}) };
    for (const k of keys) d[k] = Math.round(((d[k] || 0) + seconds) * 1000) / 1000;
    next[day] = d;
  }
  return next;
}

/** Whether a tracking state should accumulate. idleState: 'active'|'idle'|'locked'. */
export function shouldTrack({ windowFocused, idleState, audible }) {
  if (!windowFocused) return false;
  if (idleState === 'locked') return false;
  if (idleState === 'idle' && !audible) return false;
  return true;
}

/** Sum of real domains for a day (keys with "/" are sub-path quota counters, not extra time). */
export const dayTotal = (dayLogs = {}) =>
  Object.entries(dayLogs).reduce((s, [k, v]) => (k.includes('/') ? s : s + v), 0);

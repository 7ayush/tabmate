// Pure schedule logic. Schedule: {id, name, enabled, strict, days:[0-6 (Sun=0)], windows:[{start:"HH:MM", end:"HH:MM"}], domains:[...]}
// A window with end <= start runs overnight into the next day. "24:00" is allowed as an end.
export const STRICT_COOLDOWN_MS = 60_000;
const STRICT_CONFIRM_WINDOW_MS = 300_000;

export function parseHM(s) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(s).trim());
  if (!m) return null;
  const min = +m[1] * 60 + +m[2];
  return +m[2] < 60 && min <= 1440 ? min : null;
}

/** "09:00-17:00, 19:00-21:00" -> windows, or null if any part is invalid. */
export function parseWindows(text) {
  const parts = String(text).split(',').map((p) => p.trim()).filter(Boolean);
  const out = [];
  for (const p of parts) {
    const [start, end] = p.split('-').map((x) => x?.trim());
    if (parseHM(start) === null || parseHM(end) === null || parseHM(start) === parseHM(end)) return null;
    out.push({ start, end });
  }
  return out.length ? out : null;
}

/** [[startMs,endMs]] for day offsets -1..8 around `aroundMs`. */
export function intervalsFor(schedule, aroundMs) {
  const base = new Date(aroundMs);
  const out = [];
  for (let off = -1; off <= 8; off++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + off);
    if (!schedule.days.includes(d.getDay())) continue;
    for (const w of schedule.windows) {
      const s = parseHM(w.start), e = parseHM(w.end);
      if (s === null || e === null || s === e) continue;
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, s).getTime();
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (e > s ? 0 : 1), 0, e).getTime();
      out.push([start, end]);
    }
  }
  return out;
}

export const isActive = (sch, now) =>
  !!sch.enabled && intervalsFor(sch, now).some(([s, e]) => s <= now && now < e);

export const activeScheduleIds = (schedules, now) => schedules.filter((s) => isActive(s, now)).map((s) => s.id);

/** Earliest start/end boundary strictly after `now` among enabled schedules, or null. */
export function nextTransition(schedules, now) {
  let best = null;
  for (const sch of schedules) {
    if (!sch.enabled) continue;
    for (const [s, e] of intervalsFor(sch, now)) {
      for (const t of [s, e]) if (t > now && (best === null || t < best)) best = t;
    }
  }
  return best;
}

export const nextMidnight = (now) => {
  const d = new Date(now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime();
};

/**
 * Anti-bypass gate for editing/disabling/deleting a schedule.
 * Strict + currently active: first request starts a 60s cooldown; a repeat after it ends (within 5 min) is allowed.
 * Returns {allow, cooldowns, retryInMs?}.
 */
export function requestChange({ existing, cooldowns = {}, now }) {
  if (!existing || !existing.strict || !isActive(existing, now)) {
    const { [existing?.id]: _drop, ...rest } = cooldowns;
    return { allow: true, cooldowns: rest };
  }
  const c = cooldowns[existing.id];
  if (c && now >= c.readyAt && now <= c.readyAt + STRICT_CONFIRM_WINDOW_MS) {
    const { [existing.id]: _drop, ...rest } = cooldowns;
    return { allow: true, cooldowns: rest };
  }
  if (c && now < c.readyAt) return { allow: false, cooldowns, retryInMs: c.readyAt - now };
  return { allow: false, cooldowns: { ...cooldowns, [existing.id]: { readyAt: now + STRICT_COOLDOWN_MS } }, retryInMs: STRICT_COOLDOWN_MS };
}

/** Pure validation/normalisation of a schedule from the editor. Returns schedule or null. */
export function normalizeSchedule(s, existingSchedules = []) {
  const days = [...new Set((s.days || []).map(Number))].filter((d) => d >= 0 && d <= 6).sort();
  const windows = (s.windows || []).filter((w) => parseHM(w.start) !== null && parseHM(w.end) !== null && parseHM(w.start) !== parseHM(w.end));
  const domains = [...new Set(s.domains || [])].filter(Boolean);
  if (!days.length || !windows.length || !domains.length) return null;
  const id = s.id ?? existingSchedules.reduce((m, x) => Math.max(m, x.id), 0) + 1;
  return { id, name: String(s.name || 'Schedule').slice(0, 60), enabled: s.enabled !== false, strict: !!s.strict, days, windows, domains };
}

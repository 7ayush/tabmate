export const PRESETS = { '25/5': { workMin: 25, breakMin: 5 }, '50/10': { workMin: 50, breakMin: 10 } };
export const IDLE = { phase: 'idle' };

/** Pure. cfg: {preset, workspaceId?, blocklist?: string[]} -> running state in the work phase. */
export function startState(cfg, now) {
  const p = PRESETS[cfg.preset] || PRESETS['25/5'];
  return {
    phase: 'work', preset: PRESETS[cfg.preset] ? cfg.preset : '25/5', workMin: p.workMin, breakMin: p.breakMin,
    startedAt: now, endsAt: now + p.workMin * 60_000, cycles: 0,
    workspaceId: cfg.workspaceId ?? null, blocklist: cfg.blocklist ?? [],
  };
}

/**
 * Pure. Advances state to `now`, even across several elapsed phases (worker was asleep).
 * work -> break -> idle. Returns { state, events } with events like 'break' | 'end'.
 */
export function advance(state, now) {
  const events = [];
  let s = state;
  while (s.phase !== 'idle' && now >= s.endsAt) {
    if (s.phase === 'work') {
      s = { ...s, phase: 'break', cycles: s.cycles + 1, startedAt: s.endsAt, endsAt: s.endsAt + s.breakMin * 60_000 };
      events.push('break');
    } else {
      s = { ...IDLE, cycles: s.cycles };
      events.push('end');
    }
  }
  return { state: s, events };
}

export const remainingMs = (s, now) => (s.phase === 'idle' ? 0 : Math.max(0, s.endsAt - now));

/** Pure. Domains blocked right now: strict list, only during the work phase. */
export const activeBlocklist = (s) => (s?.phase === 'work' ? s.blocklist || [] : []);

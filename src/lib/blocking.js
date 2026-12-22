export function normalizeDomain(input) {
  let s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  try { s = new URL(s.includes('://') ? s : `https://${s}`).hostname; } catch { return ''; }
  s = s.replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(s) ? s : '';
}

/** Phase 1 hard blocks have no `mode`; Phase 2 adds 'quota' and 'friction' rules to the same list. */
export const isHardRule = (r) => (r.mode ?? 'block') === 'block';
export const hardRules = (rules) => rules.filter(isHardRule);

const dnrRule = (id, domain, reason) => ({
  id,
  priority: 1,
  action: { type: 'redirect', redirect: { extensionPath: `/src/blocked/blocked.html?domain=${encodeURIComponent(domain)}${reason ? `&reason=${reason}` : ''}` } },
  condition: { urlFilter: `||${domain}`, resourceTypes: ['main_frame'] },
});

/** Pure. blockRules: [{id, domain}] -> DNR dynamic rules (main-frame redirect to blocked page). Hard rules only. */
export function buildDnrRules(blockRules) {
  return hardRules(blockRules).map((r) => dnrRule(r.id, r.domain));
}

export const SCHEDULE_RULE_ID_BASE = 1_000_000;

/** Pure. DNR hard-block rules for the domains of the schedules whose ids are in activeIds. Ids are deterministic. */
export function buildScheduleDnrRules(schedules, activeIds) {
  const seen = new Set();
  const out = [];
  for (const s of schedules) {
    if (!activeIds.includes(s.id)) continue;
    for (const d of s.domains) {
      if (seen.has(d)) continue;
      seen.add(d);
      out.push(dnrRule(SCHEDULE_RULE_ID_BASE + out.length, d, 'schedule'));
    }
  }
  return out;
}

/** Pure. Returns new list, or same list if invalid/duplicate. */
export function addRule(blockRules, input) {
  const domain = normalizeDomain(input);
  if (!domain || blockRules.some((r) => r.domain === domain && isHardRule(r))) return blockRules;
  const id = blockRules.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  return [...blockRules, { id, domain }];
}

export const removeRule = (blockRules, domain) => blockRules.filter((r) => !(r.domain === domain && isHardRule(r)));
export const removeRuleById = (blockRules, id) => blockRules.filter((r) => r.id !== id);

export const POMODORO_RULE_ID_BASE = 2_000_000;

/** Pure. Hard-block DNR rules for the strict Pomodoro blocklist (already normalized domains). */
export const buildPomodoroDnrRules = (domains) =>
  [...new Set(domains)].map((d, i) => dnrRule(POMODORO_RULE_ID_BASE + i, d, 'pomodoro'));

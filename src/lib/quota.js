// Pure quota / friction logic. Rule: {id, domain: "host" | "host/sub/path", mode: 'quota'|'friction', dailyLimitSeconds?, passMinutes?}
import { normalizeDomain } from './blocking.js';
import { getDomain } from './url.js';

export const isTimedMode = (r) => r.mode === 'quota' || r.mode === 'friction';

export function normalizePattern(input) {
  const s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  try {
    const u = new URL(s.includes('://') ? s : `https://${s}`);
    const host = normalizeDomain(u.hostname);
    return host ? host + u.pathname.replace(/\/+$/, '') : '';
  } catch { return ''; }
}

const hostMatches = (host, ph) => host === ph || host.endsWith(`.${ph}`);

export function matchesPattern(url, pattern) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
  const i = pattern.indexOf('/');
  const ph = i < 0 ? pattern : pattern.slice(0, i);
  const pp = i < 0 ? '' : pattern.slice(i);
  if (!hostMatches(u.hostname.replace(/^www\./, '').toLowerCase(), ph)) return false;
  const path = u.pathname.toLowerCase();
  return !pp || path === pp || path.startsWith(`${pp}/`);
}

/** Log keys to credit for time on url: its host, plus every sub-path rule pattern it matches. */
export function deriveKeys(url, rules) {
  const host = getDomain(url);
  if (!host) return [];
  const paths = rules.filter((r) => r.domain.includes('/') && matchesPattern(url, r.domain)).map((r) => r.domain);
  return [host, ...new Set(paths)];
}

export function usageForRule(rule, dayLogs = {}) {
  if (rule.domain.includes('/')) return dayLogs[rule.domain] || 0;
  let sum = 0;
  for (const [k, v] of Object.entries(dayLogs)) if (!k.includes('/') && hostMatches(k, rule.domain)) sum += v;
  return sum;
}

export const remainingSeconds = (rule, used) => Math.max(0, (rule.dailyLimitSeconds || 0) - used);
export const hasPass = (passes, ruleId, now) => (passes?.[ruleId] || 0) > now;

/** First rule that must block this url now, or null. friction=false skips friction rules (background sweeps). */
export function evaluateUrl(url, rules, dayLogs, passes, now, { friction = true } = {}) {
  for (const r of rules) {
    if (!isTimedMode(r) || !matchesPattern(url, r.domain)) continue;
    if (r.mode === 'quota' && remainingSeconds(r, usageForRule(r, dayLogs)) <= 0) return { rule: r, reason: 'quota' };
    if (r.mode === 'friction' && friction && !hasPass(passes, r.id, now)) return { rule: r, reason: 'friction' };
  }
  return null;
}

/** Smallest remaining seconds among quota rules matching url, or null when none apply. */
export function minRemaining(url, rules, dayLogs) {
  let min = null;
  for (const r of rules) {
    if (r.mode !== 'quota' || !matchesPattern(url, r.domain)) continue;
    const rem = remainingSeconds(r, usageForRule(r, dayLogs));
    if (min === null || rem < min) min = rem;
  }
  return min;
}

export function formatBadge(sec) {
  const s = Math.ceil(sec);
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.ceil(s / 60)}m`;
  return `${Math.ceil(s / 3600)}h`;
}

/** Pure. Adds a quota/friction rule; returns same list if invalid or duplicate (same pattern+mode). */
export function addTimedRule(rules, { pattern, mode, limitMinutes }) {
  const domain = normalizePattern(pattern);
  if (!domain || (mode !== 'quota' && mode !== 'friction')) return rules;
  if (mode === 'quota' && !(limitMinutes > 0)) return rules;
  if (rules.some((r) => r.domain === domain && r.mode === mode)) return rules;
  const id = rules.reduce((m, r) => Math.max(m, r.id), 0) + 1;
  const rule = mode === 'quota' ? { id, domain, mode, dailyLimitSeconds: Math.round(limitMinutes * 60) } : { id, domain, mode };
  return [...rules, rule];
}

// Quota + friction enforcement and the countdown badge. Chrome-bound; reads everything from storage each call.
import { getLocal } from './lib/storage.js';
import { dayKey } from './lib/timeacc.js';
import { evaluateUrl, isTimedMode, minRemaining, formatBadge } from './lib/quota.js';

async function loadCtx() {
  const [all, logs, passes] = await Promise.all([getLocal('blockRules'), getLocal('screenTimeLogs'), getLocal('passes')]);
  const now = Date.now();
  return { rules: all.filter(isTimedMode), dayLogs: logs[dayKey(now)] || {}, passes, now };
}

export function blockedUrl(verdict, url) {
  const q = new URLSearchParams({ reason: verdict.reason, ruleId: verdict.rule.id, domain: verdict.rule.domain, next: url, t: Date.now() });
  return `${chrome.runtime.getURL('src/blocked/blocked.html')}?${q}`;
}

async function check(tab, ctx, { sweep }) {
  if (!tab?.url || tab.id === undefined) return;
  // Sweeps redirect other/background tabs only for exhausted quotas; friction only hits the visible tab.
  const v = evaluateUrl(tab.url, ctx.rules, ctx.dayLogs, ctx.passes, ctx.now, { friction: !sweep || tab.active });
  if (v) await chrome.tabs.update(tab.id, { url: blockedUrl(v, tab.url) }).catch(() => {});
}

export async function enforceTab(tab) {
  await check(tab, await loadCtx(), { sweep: false });
  await updateBadge();
}

export async function enforceAll() {
  const ctx = await loadCtx();
  for (const tab of await chrome.tabs.query({})) await check(tab, ctx, { sweep: true });
  await updateBadge(ctx);
}

/** Countdown on the visible tab, e.g. "4m". Also arms a one-shot alarm so the last minutes are enforced on time. */
export async function updateBadge(ctx) {
  const c = ctx || await loadCtx();
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;
  const rem = tab.url ? minRemaining(tab.url, c.rules, c.dayLogs) : null;
  await chrome.action.setBadgeBackgroundColor({ color: '#c0392b', tabId: tab.id });
  await chrome.action.setBadgeText({ tabId: tab.id, text: rem === null ? '' : formatBadge(rem) });
  if (rem !== null && rem > 0 && rem < 120) await chrome.alarms.create('quota_check', { when: c.now + Math.max(rem, 30) * 1000 });
}

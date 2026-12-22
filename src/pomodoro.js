// Pomodoro: state in chrome.storage.local, one alarm at the next phase end. Chrome-bound; transitions are in lib/pomodoro.js.
import { getLocal, setLocal } from './lib/storage.js';
import { startState, advance, IDLE, remainingMs } from './lib/pomodoro.js';
import { openWorkspace } from './workspaces.js';
import { recompute } from './scheduler.js';
import { normalizeDomain } from './lib/blocking.js';

export const POMO_ALARM = 'pomodoro_phase';

async function save(state) {
  await setLocal('pomodoro', state);
  if (state.phase === 'idle') await chrome.alarms.clear(POMO_ALARM);
  else await chrome.alarms.create(POMO_ALARM, { when: state.endsAt });
  await recompute(0); // DNR rules follow the phase: on during work, off on break/end
  await chrome.action.setBadgeText({ text: state.phase === 'work' ? 'F' : state.phase === 'break' ? 'B' : '' });
}

export async function startPomodoro(cfg, now = Date.now()) {
  const blocklist = [...new Set((cfg.blocklist || []).map(normalizeDomain).filter(Boolean))];
  const state = startState({ ...cfg, blocklist }, now);
  await save(state);
  if (state.workspaceId) await openWorkspace(state.workspaceId, { focusExisting: true }).catch(console.warn);
  return state;
}

export async function stopPomodoro() { await save({ ...IDLE, cycles: (await getLocal('pomodoro')).cycles ?? 0 }); }

/** Alarm and worker start both call this: applies every transition that is due. */
export async function tickPomodoro(now = Date.now()) {
  const cur = await getLocal('pomodoro');
  const { state, events } = advance(cur, now);
  if (events.length) await save(state);
  else if (cur.phase !== 'idle') await chrome.alarms.create(POMO_ALARM, { when: cur.endsAt }); // alarm lost across restart
}

export async function pomodoroStatus(now = Date.now()) {
  const s = await getLocal('pomodoro');
  return { ...s, remainingMs: remainingMs(s, now) };
}

export function registerPomodoro() {
  chrome.alarms.onAlarm.addListener((a) => { if (a.name === POMO_ALARM) tickPomodoro().catch(console.warn); });
  tickPomodoro().catch(console.warn);
}

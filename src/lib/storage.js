export const DEFAULT_SETTINGS = {
  dedupeMode: 'standard',
  autoDedupeRealtime: false,
  autoSuspendMinutes: 30, // 0 disables hibernation
  hibernateWhitelist: [], // domains never discarded
  staleHours: 72,
  idleThresholdSeconds: 60,
  strictFocusChallenge: false,
};

export const DEFAULTS = {
  settings: DEFAULT_SETTINGS,
  blockRules: [],
  schedules: [],
  screenTimeLogs: {}, // { 'YYYY-MM-DD': { domain: seconds } }
  screenTimeWeekly: {}, // { 'YYYY-MM-DD(Monday)': { domain: seconds } } rollups older than 90 days
  passes: {}, // friction passes { ruleId: untilMs }
  scheduleCooldowns: {}, // strict-mode { scheduleId: {readyAt} }
  hintDismissed: false, // first-run dashboard hint
  workspaces: [],
  backups: [], // rolling auto-backup snapshots, newest first, max 5
  pomodoro: { phase: 'idle' },
  staleKeeps: {}, // { url: untilMs } tabs the user chose to keep
};

export async function getLocal(key) {
  const r = await chrome.storage.local.get(key);
  const v = r[key] ?? structuredClone(DEFAULTS[key]);
  if (key === 'settings') return { ...DEFAULT_SETTINGS, ...v };
  if (key === 'screenTimeLogs' && Array.isArray(v)) return {}; // Phase 1 default was []
  return v;
}

/** Ephemeral state that must survive service worker restarts but not browser restarts. */
export const getSession = async (key) => (await chrome.storage.session.get(key))[key];
export const setSession = (key, value) => chrome.storage.session.set({ [key]: value });
export const clearSession = (key) => chrome.storage.session.remove(key);
export const setLocal = (key, value) => chrome.storage.local.set({ [key]: value });

export async function initDefaults() {
  const cur = await chrome.storage.local.get(Object.keys(DEFAULTS));
  const missing = {};
  for (const k of Object.keys(DEFAULTS)) if (cur[k] === undefined) missing[k] = DEFAULTS[k];
  if (Object.keys(missing).length) await chrome.storage.local.set(missing);
}

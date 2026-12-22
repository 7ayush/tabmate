// Dashboard sections: single source for popup links and the options page router.
export const SECTIONS = [
  { key: 'blocked', title: 'Site blocking', desc: 'Block sites and set daily limits.', icon: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM5.6 5.6l12.8 12.8' },
  { key: 'schedules-section', title: 'Schedules', desc: 'Block sites at set times, with strict mode.', icon: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4' },
  { key: 'screen-time', title: 'Screen time and charts', desc: 'See where your time goes.', icon: 'M4 20V10M10 20V4M16 20v-8M22 20H2' },
  { key: 'workspaces', title: 'Workspaces and backups', desc: 'Restore stashed tabs and auto backups.', icon: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z' },
  { key: 'pomodoro', title: 'Pomodoro', desc: 'Focus timer that can block distractions.', icon: 'M12 5a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9v4l2 2M9 2h6' },
  { key: 'stale', title: 'Stale tabs', desc: 'Find and archive tabs you forgot.', icon: 'M12 6v6l4 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z' },
  { key: 'settings', title: 'Settings', desc: 'Dedupe mode and auto-dedupe.', icon: 'M4 6h10M18 6h2M4 12h2M10 12h10M4 18h12M20 18h0' },
];
const ALIAS = { limits: 'blocked', blocking: 'blocked', schedules: 'schedules-section', screentime: 'screen-time' };
const KEYS = new Set(SECTIONS.map((s) => s.key));

// '#blocked' -> 'blocked'; unknown or empty -> null.
export function sectionFromHash(hash) {
  const h = String(hash ?? '').replace(/^#/, '').trim().toLowerCase();
  const k = ALIAS[h] ?? h;
  return KEYS.has(k) ? k : null;
}
export const optionsUrl = (base, key) => (key && KEYS.has(key) ? `${base}#${key}` : base);

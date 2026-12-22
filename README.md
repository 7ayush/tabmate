# TabMate (Phase 3)

Chrome MV3 extension: dedupe tabs (with undo), sort tabs, block sites. No build step, no telemetry.

## Load unpacked
1. Open `chrome://extensions`.
2. Turn on **Developer mode**.
3. Click **Load unpacked** and pick this folder.
4. Pin TabMate and click its icon.

## Test
`npm test` (Node 18+)

## Layout
- `src/lib/` pure logic (`url`, `dedupe`, `sort`, `blocking`) and chrome wrappers
- `src/background.js` service worker (state lives in `chrome.storage`)
- `src/popup`, `src/options`, `src/blocked` UI

## Phase 2
- `src/screentime.js` foreground screen-time engine (session in `chrome.storage.session`, totals in `screenTimeLogs`)
- `src/enforce.js` daily quotas, friction pass, badge countdown; `src/scheduler.js` schedules, alarms, DNR toggles
- `src/lib/{timeacc,quota,schedule,rollup}.js` pure logic (tested); `src/options/` charts and editors
- Sub-path counters (keys with `/`) sit beside domain totals and are excluded from totals.
- Not verified in real Chrome yet: only the pure logic is unit tested.

## Phase 3
- `src/hibernate.js` + `lib/hibernate.js`: 5-min alarm discards idle background tabs (`settings.autoSuspendMinutes`, default 30, 0 = off; `hibernateWhitelist`). Needs Chrome 121+ (`tab.lastAccessed`).
- `src/workspaces.js`: Stash & Clear, restore, 30-min rolling backups (5 kept, `lib/snapshots.js`).
- `src/pomodoro.js` + `lib/pomodoro.js`: 25/5 or 50/10, state in `chrome.storage.local`, optional workspace and strict blocklist (DNR rules active during work only).
- `src/palette/`: Ctrl+Shift+K / Cmd+Shift+K opens a popup-window palette (fuzzy tab search, dedupe, focus block, stash). No `scripting` permission used.
- `src/stale.js` + `src/review/`: daily alarm badges tabs unviewed 72h+; review page has Archive / Keep (7 days) / Bulk close.
- Not verified in real Chrome: only pure logic is unit tested. Alarms, discard, group restore, DNR toggling, the shortcut and all UI are untested.

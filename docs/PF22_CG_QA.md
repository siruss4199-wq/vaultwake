# Pocket Foundry v0.22: CrazyGames QA script (owner)

Only the owner can run this script: it needs the CrazyGames Developer Portal.
Uploading a build there for **preview** is not a submission. Do not press
submit until you have approved a launch.

## What was already checked here, with the real SDK

`tests/pf22-realsdk.cjs` loads the real `crazygames-sdk-v3.js` (3.8.2) and the
`dist/crazygames` build on 127.0.0.1. There, the SDK runs in its **local** mode:
it is the real code, but its data module is stored in this browser
(`SDK_DATA_local`) instead of on CrazyGames' servers.

| # | Check | Result (local mode) |
|---|---|---|
| 1 | New guest: board up, `init` ~250 ms, `gameplayStart` sent once, a save reaches the Data module | pass |
| 2 | Reload: progress kept | pass |
| 3 | Browser copy deleted: the Data module save is restored, not overwritten by a fresh board | pass |
| 4 | Start over, then reload: the old Data module save does not come back | pass |
| 5 | Tab hidden → `gameplayStop`; visible → `gameplayStart` (balanced) | pass |
| 6 | `?muteAudio=true` → the game stays silent | pass |
| – | No page errors and no SDK warnings in any of the runs | pass |

**Not covered here:** the CrazyGames servers, logged-in accounts, a second
device, the real iframe on crazygames.com, and real phones. Those are the
steps below.

### The save rule (changed during this QA)

The game keeps two copies of a save: this browser's and the Data module's.
- **On boot:** the board shows at once from the browser copy (or a fresh board).
  Then the Data module copy is read.
- **No writes before the read:** nothing is written to the Data module until it
  has been read. So a fresh board cannot overwrite real progress.
- **Which copy wins:**
  - If the player has not touched the board yet, the Data module copy wins.
    This covers a new device or a cleared browser.
  - If they have touched the board, it wins only when it is further along
    (level, then buildings, then XP).
  - A save older than a Start over is ignored.
- **A modal is open, or a drag/build/delivery is in progress:** nothing is
  adopted and writes stay paused until the next load. This avoids a jump in
  the middle of an action.

Before this QA, a Data module save at the **same level** as a fresh board was
ignored and then overwritten. Lost progress like that is exactly how Vaultwake
failed on 2026-11-09. It is fixed and covered by unit test
"nothing is written to the Data module before its save is read" and realsdk
check 3.

## Owner steps (about 30 minutes)

### 0. Upload (preview only)
1. Developer Portal → your game (or a new draft) → upload `dist/crazygames.zip`
   (1.2 MB, 99 files). Rebuild it with:
   `node scripts/build-web.mjs dist/crazygames --cg`
2. Set **Progress Save = Data module** (the setting may be labelled "Data
   module" or "Progress save"). If it is off, the SDK throws `dataModuleDisabled`.
   The game survives that, but saves stay in the browser only.
3. Open the **Preview / QA tool** link (crazygames.com/preview/...). Do **not** submit.

### 1. New guest (desktop Chrome, private window)
- [ ] The board appears in under ~3 s and you can merge right away (no menu).
- [ ] QA tool event log: `sdk init`, then **one** `gameplayStart`.
- [ ] Merge for ~1 minute: no card blocks the board except the "robot ready"
      card (~50 s, closes itself).
- [ ] Console (F12): `PFPlatform` shows `environment: 'crazygames'`,
      `ready: true`, `data: 'ok'`, `starts: 1`, `dataErrors: []`.

### 2. Reload
- [ ] Wait 3 s after your last move, then reload. Level and board are as you left them.

### 3. Browser copy lost
- [ ] Console: `localStorage.removeItem('pocket-foundry-v9')`, then reload
      **without touching the board**. Within ~1 s you see "Progress restored"
      and your level.

### 4. Pause
- [ ] Switch tabs, then come back. Event log: `gameplayStop`, then `gameplayStart`.

### 5. Sound
- [ ] Mute in the CrazyGames UI or with `?muteAudio=true`: the game is silent,
      and its own sound button cannot unmute it.

### 6. Logged-in, second device
- [ ] Log in to CrazyGames and play to level 2+. Open the same preview on a
      phone logged in to the same account. Do not touch the board for 2 s:
      your level appears.

### 7. Start over
- [ ] Settings → Start over → Yes. Reload: a fresh board, and the old save does
      not come back.

### 8. Frames and phones
- [ ] Desktop embed 907×510: the board is on the right, the street on the left,
      and the cells are big enough to tap (≥ 40 px).
- [ ] An iPhone (Safari) and a mid-range Android (Chrome), portrait:
  - first tap within 10 s;
  - sound plays after the first tap;
  - send the browser to the background, then resume.

## If something fails

Copy `JSON.stringify(PFPlatform)` from the console. It holds the SDK calls
in order (`log`), any Data module errors, and the last save time. Send it
along with what you did. On a phone without a console, write down the step
and what you saw.

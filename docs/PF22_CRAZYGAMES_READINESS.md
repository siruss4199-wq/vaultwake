# Pocket Foundry v0.22: CrazyGames readiness checklist

**Sources**
- Official docs, read 2026-12-15 on docs.crazygames.com: requirements/technical, requirements/gameplay, sdk (intro, game, data), basic-launch-metrics.
- Vaultwake's live Basic Launch (`docs/PF22_LAUNCH.md` §1).

**Nothing has been submitted, uploaded or published.**
- The CrazyGames package is built locally (`node scripts/build-web.mjs dist/crazygames --cg` → `dist/crazygames/` and `dist/crazygames.zip`). It is not committed: `dist/` is a build output.
- Submitting needs the owner's explicit approval.

**Legend**
- **PASS (auto):** verified by a test or script in this repo (named).
- **PASS (manual):** verified by a person (none yet).
- **OPEN:** not verified. Open is not passed.

## Package and technical requirements

| Requirement (CrazyGames docs) | Pocket Foundry v0.22 | Status |
|---|---|---|
| Total size ≤ 250 MB, ≤ 1,500 files | 1.46 MB unpacked (1.2 MB zip), 99 files | PASS (auto: `tests/pf22-browser.cjs` check 1) |
| Initial download ≤ 50 MB (≤ 20 MB for the mobile homepage), counted up to the first `gameplayStart` | ~0.6 MB before the board is playable (`tools/pf-entry.cjs`, kbAtReady) | PASS (auto) |
| Relative paths only | Every `src`/`href` in the package is relative, except the SDK script | PASS (auto: check 1) |
| No external dependencies except the SDK | The font is in the package; nothing else is fetched | PASS (auto: check 1, and the request list in the entry audit) |
| No developer files in the package | No `.mjs` sources, concept art, tools or docs | PASS (auto: check 1) |
| `user-select: none` | On `body` | PASS (auto: check 8) |
| Chrome / Edge | Chromium is the test browser | PASS (auto) |
| Safari (desktop and iOS) | Code is lowered to ES2019 / Safari 13. The boot guard is ES5. | **OPEN**: needs a real iPhone and a Mac. WebKit is not installed in this container. |
| Chromebook, 4 GB RAM, must play smoothly | Slow-phone throttle (CPU ×6): worst input 160 ms during load, 16–90 ms after | **OPEN**: needs a real low-end Chromebook |
| Mouse, keyboard and touch input | Pointer events; Esc closes cards | PASS (auto: browser suites drive mouse and touch) |
| Landscape-playable on desktop; portrait allowed | Wide frames use a side-by-side layout. The phone stays portrait. | PASS (auto: check 8, all 10 documented iframe sizes tested by `tools/pf-entry.cjs` and `pf22-browser`) |
| Readable at devicePixelRatio 1 in 907×510, 1216×684, 1077×606, 821×462, 800×450, … | Cells 45 px at 907×510 and 38 px at 800×450 (v0.21: 24 px and 17 px) | PASS (auto: check 8; screenshots in `docs/pf22/`) |
| Do not detect device type by touch | Layout uses the frame size only. `pointer: coarse` is used only as a telemetry label. | PASS (code review) |
| iOS audio resumes on `touchend`/`click` (`visibilitychange` alone is not enough) | `unlockAudio()` runs on the game's tap and click handlers | **OPEN**: real iPhone check, including after the app is backgrounded |
| Safe areas in the CrazyGames app | `env(safe-area-inset-*)` on the dock, toasts and spotlight | **OPEN**: real notched phone |
| Sitelock whitelists CrazyGames origins | No sitelock | PASS (n/a) |
| Personal data / consent notice | Nothing personal is collected. Telemetry stays in the browser, with no ids. | PASS (code review: `v5/funnel.mjs`) |
| English localisation | English only | PASS |
| No custom fullscreen button, no cross-promotion, no external links | None | PASS (code review) |
| PEGI 12 / suited for minors | Toy factory, no violence | PASS (content review) |

## SDK lifecycle (HTML5 SDK v3)

| Requirement | Implementation (`v5/platform.mjs`) | Status |
|---|---|---|
| Load `crazygames-sdk-v3.js`, then `await SDK.init()` before any SDK call | The script tag is only in the CrazyGames build. `init()` starts at boot. Every call waits for the same init promise. | PASS (auto: `pf22-launch.test.mjs`; `pf22-browser` check 5) |
| Basic Launch: `gameplayStart` when the game is playable | Sent as soon as the board is up and init has finished. No menu gate. | PASS (auto: check 5, with a stand-in SDK that takes 2.5 s to init) |
| `gameplayStart` on resume, `gameplayStop` on pause or break | Stop when the tab is hidden, start when it is back. Only changes are sent, queued (no double start). | PASS (auto: check 5 and unit test) |
| `loadingStart`/`loadingStop` (optional) | Only if the SDK is ready while still loading (rare). Never after gameplay started. | PASS (auto: unit) |
| `happytime()` sparingly | First Toy Workshop, each building finished, first robot | PASS (code review) |
| Full: respect `settings.muteAudio`, over the game's own sound setting | `PF.onMute` → `applySound()`; the in-game toggle cannot unmute | PASS (auto: check 7) |
| Full: Data module for progress (guest and logged in); `dataModuleDisabled` handled | Saves go to the Data module and this browser. Nothing is written there before it has been read. Its save wins if the player has not touched the board yet, or if it is further along. A disabled module answers `null`. | PASS (auto: unit + check 6 + **real SDK 3.8.2 local mode**, `tests/pf22-realsdk.cjs`) / **OPEN**: CrazyGames servers, logged-in, second device. Owner script: `docs/PF22_CG_QA.md` |
| Never read `SDK.game` / `SDK.data` before init | All reads behind `await init`, each in `try` | PASS (auto: the stand-in SDK throws before init, as the real one does) |
| No ads in Basic Launch | No ad calls exist | PASS (code review) |

## Owner-only gates before a Basic Launch submission

1. **CrazyGames QA tool / private preview with the real SDK** (step-by-step: `docs/PF22_CG_QA.md`).
   - New guest: board up, `gameplayStart` once (QA tool event log).
   - Reload: progress kept.
   - Logged-in player: progress kept across two devices.
   - Submission option **Progress Save = Data module**: the build relies on it. With it off, saves stay in the browser only.
2. **Real devices:** one iPhone (Safari), one mid/low Android (Chrome), one desktop (Chrome) in the 907×510 embed. Check:
   - first tap within 10 s;
   - sound after the first tap;
   - background → resume.
3. **Human playtest** (`docs/PF22_PLAYTEST.md`), at least 10 players.
4. **Store page assets** (CrazyGames metadata, not in this repo):
   - cover images;
   - a 15–20 s preview video (CTR became a Basic Launch metric on 23 Nov 2026);
   - description.
5. **Owner approval to submit.** Not given. Nothing is submitted.

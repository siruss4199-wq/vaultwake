# Pocket Foundry v0.22: launch conversion and the first minute

**Goal.** Visitors who open the game page reach play and see what makes the game fun, instead of leaving first. Vaultwake lost about half its visitors before play and half the rest within the first minute.

**Scope.** v0.22 makes no visual redesign and changes no mechanics. These stay as they were:
- the approved full 7×9 board and the Light Workshop Bench;
- the v0.21 task HUD;
- merge, build and automate;
- portrait on phones, mouse on desktop;
- no energy.

**Baselines.** `pf-v0.21-baseline` (94481e8) and `pf-v0.18-baseline` (f95fec3) are untouched. The live URL still serves 0.18.0.

**Honesty rules for this document.**
- **[F]** is a confirmed fact, with its source.
- **[H]** is a hypothesis.
- Everything measured here comes from scripts in a headless Chromium. Scripted play is not a person: none of it says anything about real conversion or retention. Only CrazyGames data and human playtests can (`docs/PF22_PLAYTEST.md`).

---

## 1. Vaultwake on CrazyGames: what went wrong

### 1.1 Sources

| Source | What it holds |
|---|---|
| `docs/VAULTWAKE_RETENTION_BASELINE.md` (this branch) | Owner screenshots, Basic Launch 11–12 Nov 2026 |
| `release/crazygames-basic/OUTSTANDING_APPROVALS.md` and `evidence/real-sdk-save-qa-failure-2026-11-09.md` (branch `claude/v5-crazygames-release-package`) | Release state and the real-SDK save failure |
| `docs/V5_COMMERCIAL_AUDIT_2026-11-12.md`, `V5_LOADING_AND_BOARD_CALM_2026-11-13.md`, `V5_FIRST_10_MINUTES_2026-11-14.md`, `V5_INITIAL_VIEW_2026-11-15.md`, `V5_RELEASE_READINESS_2026-11-16.md` (branch `claude/v5-crazygames-update-ac1d8bc`) | Audits after launch |
| `v5/next/platform-cg.mjs`, `v5/next/save-store.mjs` (same branch) | The platform adapter, reviewed before anything was reused |

### 1.2 The funnels (CrazyGames dashboard, owner-provided) [F]

| Period | Visits | Load started | Play started | ≥ 1 min | ≥ 10 min | Avg playtime | D1 |
|---|---|---|---|---|---|---|---|
| 11–12 Nov, first live build | 388 | 191 (49%) | 177 (46% of visits) | 85 (22%) | 16 | 3m36s | 0% |
| live build 664956e | 189 | — | 76 (40%) | 30 (16%) | 4 | 2m50s | — |
| 11–13 Nov, total | 626 | — | 272 (43%) | 131 (21%) | 25 | 3m55s | 0% |

**Other figures:**
- Desktop converted far better than mobile: 40.0% vs 14.3% to one minute.
- Average load time was 4.2 s. Load crashes 0%, gameplay crashes 0.98–1.14%.
- CTR 1.2–1.3%.

**Where visits were lost:**
- **Before play: about 51–60% of visits.** This is the biggest loss. Part of it is invisible to the game, because a visit that never loads runs no game code.
- **From play to one minute: about 48–60% of players.**

### 1.3 Confirmed problems [F]

| # | Problem | Evidence |
|---|---|---|
| V1 | `gameplayStart` was sent only after a Home/Play tap, so most visits never reached it | Commercial audit 2026-11-12 |
| V2 | `gameplayStart` was sent twice (a race in `setPlaying` before an `await`) | Commercial audit; fixed in First Session 2.0 |
| V3 | A Home gate plus 3 story pages, ~13 s, came before the board | Commercial audit |
| V4 | The opening board was 92% crates and ice: little to do at first | Commercial audit |
| V5 | 32 pop-ups in 10 minutes, one every ~19 s. A daily-gift dialog covered the first success. | Commercial audit; first-10-minutes doc |
| V6 | The board was full at 2.5 min; a new rule every ~90 s; a 4.6 min gap without a reward | Commercial audit |
| V7 | Slow first board on a phone: Home pictures (580 KB) loaded first, then a module waterfall (47 files in 4 waves), then the board art. 7.15 s → 5.4 s after the fix (Slow 4G, CPU ×4). | Loading doc 2026-11-13 |
| V8 | Real SDK save failure in CrazyGames QA: a 4 s init timeout was cached as "no SDK", so saves went to localStorage while the guest's save lived in `SDK_DATA_<id>`. A `userLoggedIn` event stopped all saves. | QA failure 2026-11-09 |
| V9 | The likeliest live crash: reading `SDK.game` before init (the getter throws). The same throw broke taps on a non-CrazyGames domain. | Commercial audit; Build 57y note in `platform-cg.mjs` |
| V10 | A reload restored an old scroll position, so the board started half off screen | Initial-view doc 2026-11-15 |
| V11 | Real-device coverage was never finished: Android untested, iOS audio resume unchecked, Chromebook untested, guest/second-device save never checked | OUTSTANDING_APPROVALS.md |

### 1.4 Hypotheses [H] (not proven by the data)

- **H1:** Load time and the pre-board gate caused most pre-play exits. Mobile was hit hardest: slower networks and smaller screens.
- **H2:** Visitors who left in the first minute did not find a clear, rewarding first action. They saw a locked-looking board and pop-ups instead.
- **H3:** The low CTR (thumbnail and title) brought less-interested visitors, which also depresses conversion.
- **H4:** Some "visits" never started loading because of the portal's own pre-roll or page, outside the game's control.

---

## 2. Regression checklist for Pocket Foundry

Each Vaultwake problem, how it stood in Pocket Foundry v0.21, and what guards it now.

| Vaultwake | PF v0.21 (audited, §3) | PF v0.22 | Guard |
|---|---|---|---|
| V1 late `gameplayStart` | No SDK at all | Sent when the board is up and the SDK is ready. No gate. | `pf22-browser` check 5 |
| V2 double `gameplayStart` | — | Queued; only changes are sent | `pf22-launch.test` + check 5 |
| V3 gate before play | **OK:** no Home, no intro (since v0.19) | Unchanged | check 9: no blocking card in 60 s |
| V4 locked opening board | **OK:** 2 producers, parts ready to merge | Unchanged | check 9: ≥ 5 merges in 60 s |
| V5 pop-ups over the first success | **Found:** a "GOLDEN!" card covered the board mid-merge (~60 s in) | Rare and golden finds are a non-blocking spotlight | check 9; interruption log §5 |
| V6 dead stretches | Measured in §5 | — | interruption log |
| V7 slow first board | **Found:** 3 waves (CSS+JS → 9 modules → art); board at 4.7 s on slow 4G | One script, one stylesheet, preloaded art, loader paints at once | `tools/pf-entry.cjs`, check 4 |
| V8 save on the real SDK | — | Init promise kept (no timeout cache); Data module + browser copy; adopt a further-along save | unit tests + check 6; **real QA open** |
| V9 SDK getters before init | — | Every read after `await init`, in `try` | stand-in SDK throws like the real one |
| V10 scroll position | **OK:** page never scrolls (`overflow: hidden`, fixed app) | Unchanged | check 8: board inside the frame |
| V11 device coverage | Not done | Not done: owner gate | `PF22_CRAZYGAMES_READINESS.md` |
| *(new)* storage refused | **Found:** blank screen (game module threw on `localStorage`) | Safe storage, memory fallback | check 2 |
| *(new)* code fails to load | **Found:** frozen screen, no way out | Boot guard: message + Try again | check 3 |
| *(new)* desktop embed | **Found:** 24 px cells at 907×510, 17 px at 800×450 | Side-by-side layout in wide frames | check 8 |
| *(new)* `confirm()` in an iframe | Restart used `confirm()`, which a sandboxed iframe may block | In-game question | code review |

---

## 3. Entry audit of v0.21 (as an unfamiliar visitor, before loading finishes)

`tools/pf-entry.cjs`:
- Every run is a fresh browser context: no cache, no save.
- **"Ready"** means 63 board cells in the DOM and every board picture decoded.
- **Profiles:**
  - desktop (no throttle);
  - 4g (iPhone 13 viewport, 40 ms RTT, 9 Mbit/s, CPU ×4);
  - slow4g (150 ms RTT, 1.6 Mbit/s, CPU ×6: a low-end phone).
- Served locally without compression, so byte counts are upper bounds. Cloudflare sends brotli.

Findings (v0.21, medians of 3):

| | desktop | 4g | slow4g |
|---|---|---|---|
| First paint | 56 ms | 444 ms | 1,952 ms |
| Board ready | 126 ms | 1,025 ms | 4,728 ms |
| Bytes / requests before ready | 788 KB / 39 | 749 KB / 36 | 729 KB / 34 |
| Worst input delay during load | 16 ms | 384 ms | **1,768 ms** |

**Fault cases:**

| Case | v0.21 result |
|---|---|
| localStorage throws (Safari with blocked cookies, sandboxed frames) | **Blank screen.** The game module died on its first line that touched storage. |
| Storage full (writes throw) | Plays (saves were already wrapped) |
| A board picture fails | Plays (the cell shows empty) |
| The game code fails to load | **Frozen HUD, no message, no way to retry** |
| Tab hidden and back | Plays; the clock does not run while hidden |
| iframe 907×510 | Plays, **24 px cells**: a 480 px column in the middle of a wide frame |
| iframe 800×450 | Plays, **17 px cells** |
| iframe 1216×684 / 360×640 | 38 px / 38 px |

**Other observations:**
- **Critical path:** `index.html` → 4 stylesheets and `game.mjs` (178 KB) → 9 more modules → only then the board art (first image request at 3.4 s on slow4g).
- **First paint waited for 113 KB of CSS.** Nothing at all showed for ~2 s on a slow phone: a likely place to lose a visitor.
- **Audio** unlocks on the first tap (`unlockAudio()` on pointer handlers). Fine for Chrome. iOS needs a real-device check.

---

## 4. What v0.22 changes

**Loading and robustness**
- **Launch build** (`scripts/build-web.mjs`; used by `stage-pf-site.mjs`):
  - one minified script (212 KB raw) and one stylesheet;
  - the font and 16 opening-board pictures preloaded beside them;
  - the stylesheet placed after the loading screen, so the loading screen paints at once;
  - relative paths only; concept art and dev files left out.
- **The CrazyGames package** is the same build plus the SDK v3 script (`--cg`, output in `dist/crazygames/` and a zip). It is not submitted.
- **Boot guard** (inline in `index.html`, ES5):
  - a loading screen from the first paint;
  - "Still loading…" with Try again after 12 s;
  - on a code load failure or an error before the board is up: a message and Try again.
  - Never a blank or frozen screen.
- **Safe storage** (`v5/store.mjs`): every storage call answers. If the browser refuses, the game plays with memory for the visit.

**Platform**
- **Platform adapter** (`v5/platform.mjs`), the only file that talks to the SDK. It carries Vaultwake's lessons V1, V2, V8 and V9:
  - init once, never time-cached;
  - `gameplayStart` once when the board is up, stop/start with the tab;
  - `happytime` for buildings and the first robot;
  - `muteAudio` wins;
  - Data module saves, coalesced, with the browser copy kept;
  - no ads.
- **Portal save adoption:** a save from the Data module that is further along replaces the fresh board after boot, with a "Progress restored" note. It never happens mid-move, and never after the player chose Start over.

**Measurement**
- **Funnel telemetry** (`v5/funnel.mjs`, §6).

**First minute and layout**
- **No blocking card in the opening.** Golden and rare finds show as a spotlight over the street. Play goes on under it. (§5)
- **Wide frames** (landscape desktop embeds) get a side-by-side layout: the street, tickets and dock on the left; the same board and task bar on the right.
  - At 907×510 the cells are 45 px (v0.21: 24 px); at 800×450, 38 px (17 px).
  - The board's design is unchanged.
  - Phones keep the portrait layout.
- **Start over** uses an in-game question instead of `confirm()`.

---

## 5. Before / after (same scripts, same conditions, run one after the other)

### 5.1 Loading on the real preview (Cloudflare, brotli), medians of 3 cold visits

Measured with `tools/pf-entry.cjs` on `https://v0-19-rebuild-pocket-foundry-test.siruss4199.workers.dev/`:
- v0.21 measured just before the deploy;
- v0.22 measured just after it.

Raw data: `docs/pf22/entry-preview-v21.json`, `entry-preview-v22.json`. Requests go through this container's proxy, which adds latency to both versions alike.

| | v0.21 | v0.22 | change |
|---|---|---|---|
| **slow4g** (low-end phone): first paint | 972 ms | 364 ms | loading screen at once |
| **slow4g**: board playable | 3,326 ms | **2,398 ms** | −28% |
| **slow4g**: worst input stall during load | 744 ms | 168 ms | −77% |
| **4g** (mid phone): board playable | 1,094 ms | **720 ms** | −34% |
| **4g**: first paint | 396 ms | 384 ms | = |
| **desktop**: board playable | 663 ms | 489 ms | −26% |
| Bytes before the board (compressed) | 469 KB | 354 KB | −25% |
| Requests before the board | 39 | 22 | −44% |
| Tap a producer → part on the board (incl. its fly-in animation) | 422–575 ms | 420–605 ms | = (animation-bound) |

**Locally, uncompressed, medians of 5** (`entry-local-v21.json` / `entry-local-v22.json`):
- slow4g board 4,590 → 3,729 ms;
- first paint 1,944 → 428 ms;
- worst input 1,760 → 224 ms.

**Fault cases**

| Case | v0.21 | v0.22 |
|---|---|---|
| Storage refused | blank screen | plays |
| Code fails to load | frozen, no way out | message + Try again (works) |
| iframe 907×510 | 24 px parts | 45 px |
| iframe 800×450 | 17 px | 38 px |
| iframe 1216×684 | 38 px | 63 px |
| Phone 390×844 / 360×640 / 320×568 | portrait, unchanged | portrait, unchanged |

**Images:**
- `docs/pf22/embed-907x510-v21-vs-v22.jpg`
- `docs/pf22/embed-800x450-v21-vs-v22.jpg`
- `docs/pf22/v22-iphone-boot.jpg`: loading screen, board, failure screen.

### 5.2 The first minute and the first ten minutes (scripted play, not people)

`tools/pf-record.cjs`:
- plays the game's own advice (`core.nextAction`) with real pointer input on an iPhone 13 viewport, at about one move per 1–1.5 s;
- logs every card, banner, toast and sheet that appears (`ui-log.json`);
- seed 21, run on both versions.

A person will be slower and will explore. These times show the game's pacing at a brisk pace, not what players do.

| Moment | v0.21 | v0.22 | Target (brief) |
|---|---|---|---|
| Board playable (4g, real preview) | 1.1 s | 0.7 s | 0–3 s playable |
| First merge | 1 s of play | 1 s | 5–10 s |
| First delivery | 8 s | 7 s | 10–20 s |
| Toy Workshop built | 14 s | 12–14 s | 20–40 s |
| Power Station frame (next goal) | 23 s | 22 s | — |
| First robot (Clockwork Pup) | ~52 s | ~51 s | 40–60 s: a reason to continue |
| **Blocking cards in the first 60 s** | **2**: "GOLDEN! Golden Plank Bundle" at 2.8 s, the robot card at 52 s | **1**: the robot card at 51 s | — |
| "GOLDEN! Golden Spinning Top" (the card from the owner's recording) | blocking card at 61.5 s | spotlight, play goes on | — |
| Rare "NEW! Gearbox" at ~2.7 min | blocking card | spotlight | — |
| Non-blocking moments in the first minute | level 2 (11 s), Workshop banner (18 s), level 3 (29 s) | same | — |

**Remaining interruptions, by choice:**
- **The robot card** is the first robot, ~50 s in. It is earned, closes by itself after 3.4 s, and any tap closes it. It is the "reason to continue" moment, so it stays.
- **The "Stage 2 of 4" card** at ~3.3 min appears when the Robot Line opens production. It stays too: it introduces a new way of playing and waits until no other card is up.

**10 minutes of scripted play** (wall clock; ~4.3 min of active play, because this container's CPU was shared):
- both versions built the Toy Workshop, Power Station and Robot Line;
- no gap without input over 20 s;
- longest stretch without a celebration ~40 s, no stretch over 90 s.

**Not changed, and why:**
- The pacing of the first ten minutes already meets the brief's targets at a scripted pace, with no dead stretch over 40 s.
- Changing rewards or production without evidence from people would be a guess. The playtest (`PF22_PLAYTEST.md`) is the next evidence.

**Recordings:**
- `docs/pf22/first-minute-iphone-v21-vs-v22.mp4`: side by side, the same seed and moves; note the golden card at ~3 s on the left.
- `docs/pf22/first-minute-v22-desktop.mp4`: 1280×800, the wide layout.
- `docs/pf22/golden-v21-vs-v22-iphone.jpg`.

---

## 6. Conversion telemetry: what the game measures, and what it cannot

**What `v5/funnel.mjs` records, one record per visit:**
- **Steps**, in ms since the page started loading:
  - `ready` (board playable), `assets` (board art decoded);
  - `firstInput`, `firstMerge`, `firstMake` (first part made by a producer), `firstDeliver` (first order or building delivery), `firstBuild`, `firstRobot`.
- **Active-play milestones:** 30 s, 60 s, 3, 5, 10 and 20 min. Active means the tab is visible and there was input in the last 60 s.
- **Other fields:**
  - how the visit ended (`pagehide` / `restart`);
  - tab-hidden count;
  - up to 5 errors (URLs stripped), split into boot and run;
  - version, build (`web`/`crazygames`), new or returning;
  - frame size, touch or mouse.

**Privacy and safety:**
- No ids, no cookies, no network.
- The last 30 visits stay in this browser. They are read with `__pf5.funnel.export()` (with `?debug`) or exported with the playtest log (`?playtest`, Collection book → Export).
- Every call is wrapped. A storage or sink failure cannot reach the game, and nothing waits on telemetry (unit-tested with a sink that throws).

**What only CrazyGames analytics can see:**
- **Visits that never load the game:** the page opened but the game's code never ran. This was Vaultwake's biggest loss, and the game cannot count it.
- **Official metrics.** "Conversion to 1-minute play" (visits → plays ≥ 1 min), average playtime, D1 and CTR are CrazyGames' own metrics, with their own definitions. The funnel's `active60` is not the same number and must never be reported as conversion.
- **Returning players across devices** and D1.

**Sending events off the device.** The funnel takes a `sink` function for a future analytics endpoint. None is configured, and adding one needs a privacy decision first.

---

## 7. Not verified before Basic Launch

See `docs/PF22_CRAZYGAMES_READINESS.md` for the full list. In short:
- the real SDK on CrazyGames' servers: Data-module saves for a guest and a logged-in player, and on a second device. The real SDK 3.8.2 in its local mode passes 6 checks (`tests/pf22-realsdk.cjs`); the owner's script for the rest is `docs/PF22_CG_QA.md`;
- real iPhone, Android and Chromebook devices;
- iOS audio after backgrounding;
- WebKit in general (not installed here);
- human first-visit playtests;
- cover and video assets.

Every number in §3 and §5 comes from a headless browser.

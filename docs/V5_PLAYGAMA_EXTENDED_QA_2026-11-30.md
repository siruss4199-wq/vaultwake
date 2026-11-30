# Vaultwake Merge on Playgama: Extended Certification findings (2026-11-30)

**Baseline:** `vaultwake-merge-playgama-f100895-adhold` (archive `cmx2nspto4gphn50hz1qo8s7j`). Basic Certification passed. Extended Certification reached 100%, with four findings.

**Branch:** `claude/playgama-extended-qa`, from `release/playgama` at `f7632df`. Not merged, not published, not submitted.

**Ads (do not regress):** the human QA confirmed rewarded and interstitial ads. The ad sound holds, the reward rules and the interstitial flow are unchanged. Every ad test still passes (see Tests).

| # | Finding | Status |
|---|---|---|
| 2 | "The game continues running when a system overlay is opened" | **FIXED IN CODE**, then **REQUIRES REAL QA RETEST** |
| 3 | "The background does not cover the full 1:1 viewport" | **Not reproducible**: hardened in code; **REQUIRES PLAYGAMA CLARIFICATION** (screenshot or size) and a **REAL QA RETEST** |
| 1 | "No sign-in option found" | **REQUIRES PLAYGAMA CLARIFICATION** (no code added, on purpose) |
| 4 | "This game appears to be fully AI-generated" | **REQUIRES HUMAN VISUAL REVIEW** and **PLAYGAMA CLARIFICATION**; audit and plan written |

---

## Issue 2: platform pause ignored (priority)

**How the QA tool pauses.**

- The QA tool runs the game with the Bridge's own QA-tool adapter (`platform_id=qa_tool`, `vendor/playgama-bridge/2.4.4`, class `V`).
- Its page sends `{type:'platform', action:'pause_state', options:{isPaused}}`. The adapter feeds that to the Bridge's pause aggregator, which emits `PAUSE_STATE_CHANGED` (the source named `platform`).
- On Playgama itself, the same event also comes from ads, from the page being hidden and from the frame losing focus (window `blur`).
- Bridge docs, Platform → Pause: "Pause gameplay, timers, and audio while `isPaused` is `true`."
- Controls guide: "Stop reading input while the game is paused by the platform."

**Root cause (build `f100895`).**

- `platform-pg.mjs` only muted the game on `PAUSE_STATE_CHANGED` and set a CSS class that nothing used.
- `app.mjs` read the pause in exactly one place: the daily gift does not open by itself.
- Input, drags, the per-second tick (energy clock, hint, hand, badges), and CSS and Web animations all kept going.
- **Reproduced** with the real Bridge's QA-tool adapter driven by a QA-tool-like host page. While "paused", a generator tap spent energy, a drag merged two parts, and nothing paused while the page was hidden. Evidence: `release/playgama/evidence/extended-qa-2026-11-30/pause-old-build-f100895-chromium.txt`.

**Fix** (`73a8974`; `app.mjs`, `platform-pg.mjs`, `coastal.css`). While the platform pauses the game:

- **Input:**
  - taps, clicks, pointer moves and keys on the game's own screen are stopped in the capture phase, before any game handler runs;
  - anything the platform lays over the page stays usable;
  - the ad holds' "player is back" check is registered first, so it still sees the player's tap.
- **Drag:** a drag in progress is dropped back to its cell. Nothing merges.
- **Animations:** running CSS and Web animations on the game's screen are paused and later resumed where they stopped. A CSS rule (`html.gamePaused`) also holds any animation that would start meanwhile.
- **Timers:**
  - the per-second tick waits;
  - the guide's timers (the idle reminder, and the coach note's end time) move on by the time spent paused, so nothing jumps on resume;
  - `setPlaying` reports "not playing".
- **Sound:** unchanged. It was already off through the audio holds.
- **Unchanged on purpose:**
  - **Energy refill:** keeps real time. It is a clock that also refills while the game is closed, not a running simulation.
  - **Saving:** the boot module flushes the save on pause, as before.
- **On resume:** one tick runs and play continues from the same state. Nothing is replayed, granted or saved twice. Sound returns only when every hold allows it: the ad holds, the platform's audio state and the player's Sound setting.

**Tests:** `tests/v5-playgama-pause-browser.cjs` with `tests/fixtures/playgama/qa-host.html`. These use the real Bridge's QA-tool adapter, driven by a stand-in for the QA tool page that sends the same messages.

| Case | Checks | Old `f100895` | New |
|---|---|---|---|
| P1 | system overlay while playing: no tap or drag effect; animations, the energy clock and sound hold; all resume | fail | pass |
| P2 | drag in progress when the pause comes: dropped, no merge; the drag works after | fail | pass |
| P3 | pause **during a rewarded ad**, resumed **while the ad layer is still up**: silent throughout, +25 once, sound when the player is back | pass | pass |
| P4 | 20 pause/resume changes in 0.4 s: ends resumed, nothing stuck or doubled | pass | pass |
| P5 | page hidden (tab switch) and back | fail | pass |
| P6 | the player's Sound setting off stays off | pass | pass |
| P7 | platform audio off: silent after resume until it is on | pass | pass |

## Issue 3: "black bars" in a square viewport

**What was checked.** `tests/v5-playgama-viewport-browser.cjs` uses the real Bridge and the size matrix from Playgama's Responsive layout guide:

- square: 240, 280, 320, 360, 640 and 1080;
- phone portrait: 360×640, 390×844, 430×932;
- phone landscape: 844×390, 915×412;
- tablet: 768×1024, 1024×768;
- desktop: 800×450, 1280×720, 1366×768, 1920×1080;
- extremes: 9:21 and 21:9.

At each size it covers Home, the board, the coast screen and the shop, plus a new player's first board, and a running game resized through the presets. It checks for:

- a flat, dark band along any edge;
- a full-window backdrop, Home or story layer always present;
- the backdrop picture actually visible beside the board column;
- no page scroll;
- square board cells.

Mobile emulation (touch, device pixel ratio 2) at 360, 600 and 800 square was also checked.

**Result:** the uploaded build `f100895` shows **no bars** at any size in Chromium. Before/after screenshots are in `release/playgama/evidence/extended-qa-2026-11-30/viewport/`. WebKit and Firefox run in CI; see the README for the result.

**What could look like bars:**

- **The Bridge's own loading screen.** Before the game loads, the Bridge shows a dark (#222) screen with the "BRIDGE playgama" logo. It covers the whole window and belongs to the Bridge, not the game.
- **The QA tool's own page around the game frame**, for example a checkerboard. This is platform UI.
- **The page colour under the game.** `v5/style.css` sets it to dark navy (`#152640`). It is replaced by the light sea colour only through `:root:has(body.nextMode)`. Any place where the game's layers did not cover, or where `:has` is not applied, would show dark navy.

**Hardening** (`df9904d`, corrected in `63b7693`):

- On Playgama, the page root itself is the sea colour (`html[data-platform="playgama"]{background-color:#5fd0dc}`). No dark strip can show, whatever the browser.
- The first attempt also coloured `body`, and that hid the beach backdrop behind a flat cyan on the board. The before/after screenshots caught it. The viewport test now fails any board whose sides show a flat colour instead of the backdrop picture: it fails on that build and passes on the corrected one.

**Open:** a screenshot or the window size from the QA report would show which screen it was (`release/playgama/SUPPORT_CLARIFICATION_EXTENDED_QA.md`, item 3).

## Issue 1: "No sign-in option found"

**What the Bridge offers.**

- `bridge.player.isAuthorizationSupported`, `isAuthorized` and `authorize()`.
- On Playgama, support comes from `platformService.getIsPlayerAuthorizationSupported()`. It defaults to supported.
- In the QA tool, it comes from the QA page's `isPlayerAuthorizationSupported` feature.

**The rules (live, 2026-11-30):**

- **1.2.1:** "Registration or authorization on external services is not required for launching and using the game."
- **1.2.2:** "The game never forces or automatically prompts the player to sign in at launch."
- **1.2.3:** "If sign-in is implemented, it works, and a failed or stuck sign-in never keeps the player out of the game."

No rule requires a sign-in.

**Decision: no sign-in button in this build.**

- The game is guest-first, saves through the Bridge storage module, and has no account-only feature (no leaderboards, purchases or multiplayer).
- **The deciding risk is saves.** On Playgama, Bridge storage is the platform's cloud save (`cloudSaveApi`). The documentation does not say whether, after `authorize()`, it keeps the guest's data or switches to the account's own data.
- The game keeps progress in memory and writes only the keys that changed. If the store switched underneath it, the next save would mix guest keys into the account's save, or overwrite another device's progress.
- Doing that safely needs a conflict choice, which would be a new system, and an answer from Playgama.
- **The question is in the support clarification** (item 1). If Playgama says guest progress carries over, an optional "Sign in to keep your progress across devices" menu button is a small change. It would be shown only when supported and not yet authorized, run only on a tap, handle success, refusal and errors, and never block play.

## Issue 4: AI-generated graphics

See `docs/V5_PLAYGAMA_VISUAL_ASSET_AUDIT_2026-11-30.md`. In short:

- The finding is accurate: all of the art is AI-generated, and there is no human retouching on record. Nothing is misrepresented.
- The worst defect is the 21 worksite place renders, which use a different, placeholder-looking 3D style.
- Most-seen files a human should refine first: the Home picture and logo, the crew portraits, and the first chapter's board items.
- The rig chain is a theme outlier.
- The interface font differs by device.
- No art was regenerated or replaced (that needs approval). The only visual change this round is the page colour.

## Tests (branch `claude/playgama-extended-qa`)

**CI run 46367779961** (on `d55b07b`, the same game files as `63b7693`): **all 8 jobs green.**

| Suite | Chromium | WebKit | Firefox |
|---|---|---|---|
| Unit and simulation (`node --test tests/v5-*.test.mjs`) | 505/505 | | |
| Playgama suite `v5-playgama-browser` (A–N: Bridge, saves, ads, audio, layout) | pass | pass | pass |
| Ad sound with the real Bridge `v5-playgama-real-bridge-ads-browser` (15 cases) | pass | pass | pass |
| **Platform pause** `v5-playgama-pause-browser` (P1–P7) | 7/7 | 7/7 | pass |
| **Viewport matrix** `v5-playgama-viewport-browser` (18 cases) | 18/18 | 18/18 | pass |
| Existing Coast Camp suites on the source (CrazyGames page, SDK not ready, saves, build flow, core actions, Shed, Board Full Rescue, tutorial endpoint) | pass | pass | |
| The two ZIP builds are byte-identical | `1bbcabf2…` | | |

**Local (Chromium):**

- **Pause:** the uploaded `f100895` fails P1, P2 and P5; the new build passes 7/7.
- **Viewport:** both builds pass 18/18, plus squares at 240, 280 and 320.
- **Ad sound:** 15/15. **Playgama suite:** 14/14.
- **All 12 Coast Camp source suites pass:** the 8 in CI plus bright, energy, home and story.

Evidence is in `release/playgama/evidence/extended-qa-2026-11-30/`.

## Build and upload

| | |
|---|---|
| ZIP | `release/playgama/vaultwake-merge-playgama-63b7693.zip`, 17,712,153 bytes, 352 files, `index.html` at the root |
| SHA-256 | `1bbcabf2bb2f1cfd9436a8e061c49d9b8703301a1b017e1342a9da0b344d1463` (reproducible: CI a/b identical, and the local build identical) |
| Draft | existing game `cmwus3b7d09r6li0hl4k3c1th` (no new listing); archive `cmx2wze4v4v2cn70hcrn515j3` `vaultwake-merge-playgama-63b7693-extqa`; build check **PASSED**, Bridge 2.4.4 found |
| QA tool | https://developer.playgama.com/qa-tool/cmx2wze4v4v2cn70hcrn515j3 |
| Status | DRAFT. Not published, not submitted. The previous archive `cmx2nspto4gphn50hz1qo8s7j` (f100895) stays in the draft as the fallback |

## Next steps to rerun Extended QA

1. **Select the new archive.** In the console, select `vaultwake-merge-playgama-63b7693-extqa` for the draft.
2. **Retest the ads first,** since they were confirmed on the previous build. Open the QA link above and:
   - watch one rewarded ad to the end and close one early: silent while the ad is up, with the sound and the result at your first tap on the game;
   - play through to one interstitial after a Build.
3. **Platform pause.** In the QA tool, open the system overlay or pause while a part is being dragged, and while a generator glows:
   - the game must freeze: nothing animates, taps do nothing, the energy clock stops, no sound;
   - on close it must continue from the same state.
4. **Square window.** Run the QA tool's 1:1 preset on Home, the board, the coast screen and the shop. If bars still show, note the screen and send a screenshot.
5. **Support.** Send `release/playgama/SUPPORT_CLARIFICATION_EXTENDED_QA.md`, covering sign-in, AI art and the square window, with a fresh QA link.
6. **Extended Certification.** Rerun it in the QA tool. Sign-in and AI art will stay open until Playgama answers.
7. **Only the owner** publishes to the sandbox or submits to moderation.

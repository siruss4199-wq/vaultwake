# Vaultwake Merge on Playgama: sound restored too early around ads (2026-11-30)

**Report (Playgama QA tool, build `bd2e78b-admute`, archive `cmx1x09f13nton70hkogc6rwt`):**

1. The background music stopped briefly when the rewarded ad started.
2. It came back while the ad layer was still on screen.
3. Under the layer, the game already said "The ad was interrupted: no reward".

This replaces the 2026-11-29 fix (`docs/V5_PLAYGAMA_AD_AUDIO_FIX_2026-11-29.md`). That fix silenced the game from the tap, but still brought the sound back on the first `closed` or `failed`.

## What could and could not be observed

- **The real Bridge 2.4.4 (unmodified) was run and read.** Its Playgama adapter maps the platform SDK's events:

  | Platform SDK event | Bridge state |
  |---|---|
  | `open` | `opened` |
  | `rewarded` | `rewarded` |
  | `close` | `closed` |
  | `empty`, `error` | `failed` |

  The Bridge's own pause and audio states release on `closed` or `failed`. A window blur or a hidden page also pauses and mutes, through the Bridge's `visibility` source.
- **The real Playgama platform SDK (`playgama.com/platform-sdk/v1.js`) and the QA tool could not be run from this environment.** Fetching the SDK was refused there, and the QA tool needs the owner's sign-in. So which sequence Playgama actually sends was **not** captured here.
- **The new build records that sequence on the real platform.** In the QA tool, open the browser's developer console:
  - every ad, pause, audio, visibility and focus event is logged as `[VW ad] +<ms> …`;
  - so are the holds, the ad request and its result, and the music and effects engine;
  - in the game frame's console, `vwAdTrace()` returns the whole trace as text.

  If anything still sounds wrong in the QA tool, that trace shows exactly which event arrived when.

## Root cause in the game (build `bd2e78b`, `v5/next/platform-pg.mjs`)

1. **One shared flag for both ad kinds.** A single `adActive` was set and cleared by the rewarded state handler, the interstitial state handler and the rewarded promise.
   - Any interstitial `failed` or `closed` cleared it during a rewarded ad.
   - Any rewarded `closed` or `failed` cleared it at once, whether or not the ad layer was gone.
2. **Settling the reward ended the mute.** `rewardedAd`'s `end()` called `setAd(false)`.
   - `end('skipped')` came 0.4 s after any `closed` without `rewarded`.
   - It also came at once when the page reported itself hidden before `opened`.
   - Either way it unmuted the game and showed "The ad was interrupted" while the layer could still be up.
3. **A hidden blip restarted the effects engine.** In `sfx.mjs`, returning from hidden resumed the effects engine whatever the ad state.

## Fix (`f100895`)

**`platform-pg.mjs`: one hold per ad kind** (rewarded, interstitial). They never touch each other.

- **When a hold starts:** at the player's tap on a rewarded offer, and on `loading`, `opened` or `rewarded` of that kind.
- **States that never end a hold:** `closed` and `failed`.
- **When a hold ends:** when the player is back in the game, meaning a real tap on the game's own screen. The game's own screen is fixed before any ad, so a layer an ad adds to the page doesn't count. A tap does not end the hold:
  - while the Bridge still reports `opened` or `rewarded`;
  - while it reports `loading`, for up to 20 s, so a late ad still pays its reward.
- **The only immediate releases:** the Bridge refusing the ad while it is being asked for (its delays, not supported), or starting no rewarded ad because an interstitial is in progress. In both cases nothing was put on screen.
- **The Bridge's own `PAUSE_STATE_CHANGED` and `AUDIO_STATE_CHANGED` are obeyed as before.** The game mutes when any of these say so.

**Reward settlement is separate from the sound.**

- The reward is given only if the Bridge reported `rewarded` (the official rule).
- The result is settled when the ad's hold ends, so no result line shows under an ad.
- If the page goes hidden after `rewarded`, the result is settled at once, so a watched ad's reward is never lost.
- Settling never changes the sound.

**`app.mjs`**

- On Playgama, a hidden page no longer cancels the reward; the Bridge's `rewarded` decides. Closing the page still cancels.
- The music and effects-engine changes are recorded in the trace.

**`sfx.mjs`**

- Back from hidden, the effects engine resumes only while sound is allowed.

**Behavior change to note:** after an ad, the game's sound returns at the player's first tap on the game, not on an ad state.

- A game in an iframe cannot see whether the platform's ad layer has gone. A `closed` can arrive while the layer is still up, which is exactly the reported bug.
- The tap that brings the sound back is a user gesture, which also lets mobile browsers restart audio reliably.
- Gameplay, rewards, limits, ad placement and timing are unchanged. Play itself resumes as soon as the Bridge unpauses.

## Tests

**`tests/v5-playgama-real-bridge-ads-browser.cjs`**

- Uses the real Bridge 2.4.4 with `?platform_id=playgama`.
- A stand-in platform SDK (`tests/fixtures/playgama/playgama-sdk-stub.js`) replays scripted event timelines and keeps an ad layer on screen. It is not the real platform: it shows how the game reacts to each sequence.
- The layer is drawn either by a QA-tool-like parent page over the game's iframe, or inside the game's page.
- Sound and the status line are sampled every 100 ms.

For each case it checks:

- silent (music paused, effects engine suspended, `muted()`) from the tap for as long as the layer is up, and after it until the player taps the game;
- no result line under the layer;
- after the tap: sound back within 1.5 s, the effects engine as before the ad, and the player's Sound setting kept;
- the reward exactly when `rewarded` was reported.

| Case | Sequence (ms after the tap) | Old build `5f81bb0f` | New build |
|---|---|---|---|
| R-ok, R-cancel, R-late, R-noopen, R-error, R-soundoff | The 2026-11-29 presets | fail (sound back before the player's tap) | pass |
| **QA-early-close** | layer 150–4500, `closed` 450 (no `open`) | **music with the layer up from 0.6 s; "interrupted" under it from 1.0 s** | pass |
| QA-early-close-in-page | the same, layer inside the game page | the same | pass |
| **QA-open-early-close** | `open` 200, `closed` 700, layer to 4500 | **unmuted with the layer up from 0.9 s; "interrupted" under it from 1.3 s** | pass |
| QA-early-fail-then-ad | `failed` 450, then open, rewarded, close | music with the layer up; "Ad unavailable" under it; no reward | pass, reward given |
| QA-early-fail-no-ad | `failed` 450, layer to 3000 | music with the layer up; "Ad unavailable" under it | pass |
| QA-interstitial-crosstalk | interstitial `failed`/`opened`/`closed` while the rewarded ad loads and plays | music with the layer up from 0.5 s | pass, reward given |
| **QA-hidden-blip** | page hidden 160–460, then open, rewarded, close | **"interrupted" under the layer from 0.3 s, music with it from 0.6 s, no reward for a watched ad** | pass, reward given |
| I-ok, I-error | interstitial shown / failed | fail (sound back before the player's tap) | pass |

All 7 QA cases put sound under a visible ad layer on the old build. Three reproduce the report exactly (music back with the layer up, and "interrupted" under it): QA-early-close, QA-open-early-close and QA-hidden-blip.

Evidence is in `release/playgama/evidence/ad-audio-2026-11-30/`:

- `old-build-5f81bb0f-chromium.txt`: the old build, 0/15;
- `new-build-chromium.txt`: the new build, 15/15;
- `ad-trace-chromium.txt`: the game's trace for every case.

**`tests/v5-playgama-browser.cjs`** (the stand-in Bridge suite):

- **B, C, D** keep all their checks, and also check that the game stays silent after the ad until the player taps the game.
- **B** still checks that play resumes as soon as the ad ends.

## Regression

| Suite | Result |
|---|---|
| `node --test tests/v5-*.test.mjs` | 505/505 |
| `v5-playgama-browser` on the new ZIP (Chromium) | 14/14 |
| `v5-playgama-real-bridge-ads-browser` (Chromium) | 15/15 |

Source suites (Chromium), all pass:

- `crazygames`, `sdk-not-ready`, `crazygames-save`;
- `build-flow`, `core-actions`, `shed-overlay`, `board-rescue`, `tutorial-endpoint`;
- `bright`, `energy`, `home`, `story`.

CI run 46340857998 (on `8db4f0f`, the same game files as `f100895`; the run on `f100895` itself was cancelled by that push): every job green.

- The two builds are byte-identical: `45fbe637…`.
- Unit tests pass.
- The Playgama suite passes 14/14 in Chromium, WebKit and Firefox.
- The real-Bridge ad test passes 15/15 in Chromium, WebKit and Firefox.
- The source suites pass in Chromium and WebKit.

## Build and upload

| | |
|---|---|
| ZIP | `release/playgama/vaultwake-merge-playgama-f100895.zip`, 17,710,648 bytes, 352 files |
| SHA-256 | `45fbe6379b44d7fcb390a7483732622698e0bac75517f7de664543d68aa75101` (reproducible; CI's a/b builds are identical) |
| Playgama draft | game `cmwus3b7d09r6li0hl4k3c1th` (no new listing); new archive `cmx2nspto4gphn50hz1qo8s7j` `vaultwake-merge-playgama-f100895-adhold`; build check **PASSED**, Bridge 2.4.4 (javascript) found |
| QA tool | https://developer.playgama.com/qa-tool/cmx2nspto4gphn50hz1qo8s7j |
| Status | DRAFT. Not published to the sandbox, not submitted to moderation |

## What still needs the real platform

- Please play the new build in the QA tool: one rewarded ad watched to the end, one closed early, and one interstitial after a Build.
- If the music comes back while an ad is on screen, copy the `[VW ad]` console lines (or `vwAdTrace()`). They name the exact Bridge state, pause, audio, visibility and focus events and the time of each.

# Vaultwake Merge on Playgama: music under the rewarded ad (fixed, 2026-11-29)

**Bug, from Playgama QA of build `5087987-audio`:** the background music kept playing while the rewarded ad overlay was on screen.

| | |
|---|---|
| Fix commit | `bd2e78b` on `release/playgama` |
| Fixed ZIP | `release/playgama/vaultwake-merge-playgama-bd2e78b.zip`, 17,708,007 bytes, 352 files |
| SHA-256 | `5f81bb0f6a4af3057f501c9179cc152c4d0d009407cd9cd944356ffa4314b144` (CI builds a and b byte-identical, run 46271175899) |
| Playgama draft | game `cmwus3b7d09r6li0hl4k3c1th` (no new listing); new archive `cmx1x09f13nton70hkogc6rwt` `vaultwake-merge-playgama-bd2e78b-admute`; build check **PASSED**, Bridge 2.4.4 (javascript) found |
| QA tool | https://developer.playgama.com/qa-tool/cmx1x09f13nton70hkogc6rwt |
| Status | DRAFT. Not published to the sandbox, not submitted to moderation |

## Root cause

The game relied only on the Bridge's own pause and audio signals to go quiet during an ad.

In Bridge 2.4.4, the platform bridge pauses and mutes the game only when the rewarded state becomes `opened` (or `rewarded`). It releases it on `closed` or `failed`. The Playgama adapter (`platform_id=playgama`) maps the platform SDK's ad events as follows:

| Platform SDK event | Rewarded state |
|---|---|
| `open` | `opened` |
| `rewarded` | `rewarded` |
| `close` | `closed` |
| `empty`, `error` | `failed` |

The state goes to `loading` as soon as `showRewarded()` is called.

Three gaps followed from that:

1. **No silence before `opened`.** Between the tap and the platform's `open`, the state is `loading` and the Bridge does not pause anything. Playgama's ad layer can already be covering the game in that window, so the music played on under it.
2. **No silence at all without `open`.** An ad whose `open` arrives late, or never, left the music on for the whole ad.
3. **Up to 400 ms late even with `open`.** The game applied mute changes only on its 400 ms music poll, and the sound-effect engine (WebAudio) was never suspended.

**Reproduction.** `tests/v5-playgama-real-bridge-ads-browser.cjs` runs the real Bridge with `?platform_id=playgama`, with a stand-in Playgama SDK routed in its place. The old build fails 7 of 8 cases: the music is sampled playing while the ad is up.

## Fix

The changes are in the adapter and audio only. Gameplay, rewards, limits and ad placement are unchanged.

**`v5/next/platform-pg.mjs`**

- An "ad active" flag goes on from the player's tap on a rewarded offer, and on `loading`, `opened` or `rewarded` of either ad kind. It is driven by the Bridge's `REWARDED_STATE_CHANGED` and `INTERSTITIAL_STATE_CHANGED` events, so ads started from anywhere are covered.
- It goes off on `closed` or `failed`.
- Two safety nets release it:
  - an interstitial that stays `loading` for 15 s;
  - any ad still marked active after 3 minutes.
- `platform.muted()` includes the flag, and every change is pushed to listeners at once (`onMuteChange`).

**`v5/next/sfx.mjs`**

- When sound is not allowed, the music `<audio>` is paused and the WebAudio context is suspended, so no effect rings under the ad.
- When sound is allowed again, both resume, but only if the page is visible and the player's Sound setting is on.

**`v5/next/app.mjs`**

- Music follows `onMuteChange` immediately.
- Music also follows the rewarded ad's `onStart` and `onEnd`.

## Tests

**`tests/v5-playgama-real-bridge-ads-browser.cjs`** runs the real Bridge 2.4.4 against the extracted ZIP. It samples music and engine state every 100 ms.

| Case | Checked |
|---|---|
| R-ok | Rewarded ad watched to the end. Silent from the tap, sound back after, reward given |
| R-cancel | Rewarded ad closed early. Silent, sound back, reward withheld |
| R-late | `open` arrives 1.2 s after the ad layer. Silent from the tap |
| R-noopen | No `open` state at all. Silent throughout |
| R-error | Ad fails (no fill). Silent, sound back, reward withheld |
| R-soundoff | Sound turned off before the ad stays off after it |
| I-ok | Interstitial shown. Silent while open, sound back after |
| I-error | Interstitial fails. Sound back |

Results:

| Build | Engine | Result |
|---|---|---|
| Old `5087987` | Chromium | 1/8 (bug reproduced) |
| New `bd2e78b` | Chromium, local | 8/8 (`release/playgama/evidence/ad-audio-2026-11-29/`) |
| New `bd2e78b` | Chromium, WebKit, Firefox in CI | Run 46271175899 |

The step runs in CI on every push (`.github/workflows/v5-playgama.yml`).

## Regression, local Chromium

- `node --test tests/v5-*.test.mjs`: 505/505.
- `tests/v5-playgama-browser.cjs` on the extracted ZIP: 14/14. It covers:
  - the Bridge-stub ads: finished, closed early, failed, unsupported;
  - the interstitial;
  - pause and audio;
  - saves;
  - screen sizes.
- Source suites, all pass: CrazyGames page, SDK not ready, CrazyGames saves, build flow, core actions, bright, home, energy, story.

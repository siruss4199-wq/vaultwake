# Vaultwake Merge on Playgama: Extended QA round 2 (2026-11-30)

**Findings from the real Playgama Extended QA** of `vaultwake-merge-playgama-63b7693-extqa`:

1. No sign-in option found.
2. UI overlap on 1:1 viewport.
3. Fully AI-generated graphics.

**Branch:** `claude/playgama-extended-qa`. Game files at `672faec`; docs at the branch head. Not merged, not published, not submitted.

| # | Finding | Status |
|---|---|---|
| 1 | Sign-in | **FIXED IN CODE**: optional Bridge sign-in in the menu, with protected saves. **REQUIRES REAL QA RETEST** |
| 2 | 1:1 overlap | **FIXED IN CODE**: reproduced and removed; square reflow. **REQUIRES REAL QA RETEST** |
| 3 | AI graphics | **REQUIRES HUMAN VISUAL REVIEW**: artist handoff prepared, no art changed |

## 1. Optional sign-in

**What the player sees:**

- A **Sign in** row at the top of the menu, from the board's menu button and from Home's settings.
- It is shown only when `bridge.player.isAuthorizationSupported` is true and the player is not authorized.
- It is never shown at launch and never required (1.2.1–1.2.3).
- When signed in, the menu reads "Signed in as <name>. Your camp is saved with your Playgama account."
- A cancelled, failed or stuck sign-in (2-minute limit) shows a notice. Play continues and nothing changes.

**Why saves needed care (Bridge 2.4.4, read from `vendor/playgama-bridge/2.4.4`).** The Bridge keys its storage cache to `player.id`. When the id changes (a guest signs in), it:

- clears the cache;
- **drops writes still queued** for the previous id;
- reads and writes the **account's** cloud save from then on.

A naive sign-in would lose the guest's last unsent progress. Or it would mix guest keys into an account save, since the game pushes only the keys that changed.

**What the game does:**

- **`playgama-boot.js`:**
  - the store records whose save it read, and checks `bridge.player.id` before every push;
  - a changed id stops all pushing at once, by the menu's sign-in or any other route;
  - it can suspend and resume pushes, re-read the store under the current id, and write planned keys (sent and flushed);
  - `adopt` keeps changes the game made during the reconciliation.
- **`account-merge.mjs`** (new, pure, unit-tested) plans what to write:
  - **empty account:** the guest's camp, settings, story flag and kept camps are copied in;
  - **same camp:** play continues;
  - **guest without a camp:** the account's camp is loaded;
  - **two different camps:** the player chooses. The camp not played is **kept aside** under a free kept-camp key; `saves.mjs freeKey` never reuses a key that holds anything.

  No kept camp is ever overwritten, energy receipts merge as high-water marks, and the kept-camp index lists every time-named key.
- **`platform-pg.mjs` (`account`):**
  1. flush, then suspend;
  2. `bridge.player.authorize()`;
  3. read the account, plan, write;
  4. **read back and verify** every written key and every untouched key;
  5. resume, or reload into the account's camp.

  A failed check keeps saving paused, and the menu says to reload.
- **`app.mjs`:** the menu row, the camp choice (each camp's progress and when it was last played) and the notices.

**Tests:**

`tests/v5-playgama-account.test.mjs` has 9 plan cases. Each asserts that nothing is overwritten and every camp of both sides survives.

`tests/v5-playgama-account-browser.cjs` runs the real Bridge with its Playgama adapter. A stand-in platform SDK keeps the guest's and the account's cloud saves apart.

| Case | Check |
|---|---|
| S1 | Unsupported host: no Sign in anywhere |
| S2 | Guest: Sign in from Home and from the board; nothing at launch |
| S3 | Empty account: copied and read back; play and saves continue; reload continues the camp; the guest save is untouched |
| S4 | Cancel: notice, still a guest, nothing written to an account, saves continue |
| S5 | Error: as S4 |
| S6 | Stuck (times out): as S4 |
| S7 | Conflict, account camp chosen: reload; this device's camp in Kept camps |
| S8 | Conflict, device camp chosen: the account camp in Kept camps; the account's existing kept camp untouched |
| S9 | Already signed in at launch |
| Q1 | The QA-tool adapter: sign-in succeeds |
| Q2 | The QA-tool adapter: sign-in fails |

Result: **11/11** in Chromium, WebKit and Firefox.

**Open (REQUIRES REAL QA RETEST):** the stand-in models the platform's separate saves as Bridge 2.4.4's code expects them. Playgama's own sign-in popup and cloud behaviour can only be confirmed in the QA tool.

## 2. UI overlap in square windows

**Reproduced** with `tests/fixtures/playgama/ui-overlap.js`, a bounding-box check of the active layer for each control:

- **covered:** its centre hit-tests to something else;
- **clipped:** cut off by the window or a non-scrolling parent;
- **overlap:** it intersects another control or text, where both are actually visible;
- **tiny:** smaller than 24 px.

It ran at 360, 640, 800 and 1080 squares and on a 390×844 phone, over 13 states:

- Home, Home's settings;
- the board, a part selected, the order details;
- the menu, a confirmation, the shop, the book, How to play, the daily gift;
- the coast screen;
- a new player's first board.

**Root cause:** the new player's **story caption**, pinned over the bottom of the screen, covered:

- the dock (Book, Gift) and the footer's How to play, Sound and Vibration buttons at **640×640 and 800×800**;
- the footer on a **390×844 phone**.

It was only kept clear of the board.

**Fixes** (`672faec`):

- **`placeRibbon`:** the caption stays pinned only where it covers no control. Otherwise it goes in the page below the board.
- **Square reflow (`fitPlaygama` + `.pgWide`):** a square-ish window (at least 600 px wide, aspect 0.75–1.35) gets **two columns** when the one column would have to shrink and two columns give clearly larger cells (10 % or more).
  - Left column, at full size: orders, guide, shed, dock, footer. Right: the board. Both centred.
  - 800×800: cells 49 → 56 px, nothing scaled.
  - Unchanged: 640×640 (two columns would make the board smaller), phones, 16:9, and 1080×1080 (the column already fits).
- **Dialog titles** keep clear of the close button. The confirmation's long button labels wrap.

**Tests:** `tests/v5-playgama-square-ui-browser.cjs` covers the 13 states × 5 sizes. It asserts the overlap check, no page scroll, the board inside the window and square cells, and saves a screenshot of each state.

| Build | Result |
|---|---|
| Uploaded `63b7693` | **fails** 640, 800 and 390×844 |
| This build | **5/5** in Chromium, WebKit and Firefox |

The earlier viewport test (no black bars, the backdrop visible, 18 sizes) still passes 18/18 in all three engines.

Before/after: `release/playgama/evidence/extended-qa-2-2026-11-30/square-ui/`.

## 3. AI graphics

`docs/V5_PLAYGAMA_ARTIST_HANDOFF_2026-11-30.md` and `release/playgama/art-handoff/` (asset list CSV and sheets):

| Priority | Assets |
|---|---|
| **P1** | The 21 `place-ws-*` worksite renders |
| **P2** | Home, logo, Play button and story intro |
| **P3** | The 4 crew portraits |
| **P4** | 35 first-chapter board items |
| P5 | The rig chain (owner decision only) |

It includes the style direction, palette, sizes, delivery and acceptance checks.

**No art was regenerated or replaced, and nothing claims human refinement.**

## Regression

| Suite | Result |
|---|---|
| Unit (`node --test tests/v5-*.test.mjs`) | **514/514** (505 + 9 new) |

**CI run 46444834956** (`c4d1a20`, the same game files as `672faec`): every job green.

| Suite | Chromium | WebKit | Firefox |
|---|---|---|---|
| Playgama suite (Bridge, saves, ads, audio, layout) | 14/14 | 14/14 | 14/14 |
| Rewarded and interstitial sound with the real Bridge | 15/15 | 15/15 | 15/15 |
| Platform pause and resume | 7/7 | 7/7 | 7/7 |
| Viewport, no bars (18 sizes) | 18/18 | 18/18 | 18/18 |
| Square UI overlap (5 sizes × 13 states) | 5/5 | 5/5 | 5/5 |
| Sign-in and protected saves | 11/11 | 11/11 | 11/11 |
| Coast Camp source suites (CrazyGames page, saves, build flow, Shed, rescue, tutorial) | pass | pass | |
| a/b builds byte-identical | yes | | |

**Locally (Chromium)**, these also pass:

- stable board, First Session 2, story, guide;
- bright, energy, home;
- the Chromium part of `v5-next-browser`. Its WebKit part needs a browser that isn't installed here; CI runs WebKit.

## Build and upload

| | |
|---|---|
| ZIP | `release/playgama/vaultwake-merge-playgama-672faec.zip`, 17,720,131 bytes, 353 files |
| SHA-256 | `c654bd90ce98cea75d8bbf30ff494c2d030cc0ff39f0e97a125d860c83537b98` (local = CI a = CI b) |
| Draft | existing game `cmwus3b7d09r6li0hl4k3c1th`; archive `cmx3ewenz07bhie0h6js46dxa` `vaultwake-merge-playgama-672faec-signin-square`; build check **PASSED**, Bridge 2.4.4 found |
| QA tool | https://developer.playgama.com/qa-tool/cmx3ewenz07bhie0h6js46dxa |
| Fallback | `cmx2wze4v4v2cn70hcrn515j3` (63b7693) and `cmx2nspto4gphn50hz1qo8s7j` (f100895, the ad-QA-confirmed build) stay in the draft |

## Next steps (owner)

1. **Select the archive.** In the console, select `vaultwake-merge-playgama-672faec-signin-square`.
2. **Retest the ads first:** one rewarded ad to the end, one closed early, one interstitial after a Build.
3. **Sign-in:** Menu → Sign in → complete the platform's sign-in; the menu shows your name. Reload and the camp continues. Also try cancelling the platform popup: a notice appears, and the game goes on as a guest.
4. **Square window:** the 1:1 preset on a new camp (the first board with the story caption) and on a played camp.
5. **Platform pause:** the system overlay, which must freeze the game.
6. **Art:** commission the artist work in `release/playgama/art-handoff/`, or ask Playgama whether P1 alone is enough (`SUPPORT_CLARIFICATION_EXTENDED_QA.md`, item 2).
7. **Only the owner** publishes or submits.

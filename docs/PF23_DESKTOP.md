# Pocket Foundry v0.23: desktop and landscape layout

Baseline: branch `pf-v0.22-baseline` (e5ed820). v0.22's layout is still reachable with `?dl=v22`.
The prototypes are in commit 5ab4ff4 (`?dl=a|b|c`).
Mobile portrait is unchanged (see §5).

## 1. What was wrong with v0.22 on desktop

Measured with `tools/pf-desk.cjs` at fixed game states:

| | 800×450 | 907×510 | 1280×720 | 1920×1080 |
|---|---|---|---|---|
| Part cell (px) | 38 | 45 | 66 | 88 |
| Board share of the frame | 31% | 32% | 35% | **26%** |
| Street share of the frame | 46% | 47% | 49% | 38% |

- **A phone layout in a landscape box.**
  - The street was a ~2.3–3× close-up (at 1080p it was 2460 px wide inside a 820 px column).
  - At 1080p the whole game was letterboxed with dark bars.
- **The objective and the next step never visible together.**
  - The orders sat at the bottom left, under the trucks.
  - The objective was a thin strip under the board.
  - The tip covered the objective's parts whenever it was up. In a scripted first minute that was 33 s of 33 (§4).
- **Text and buttons stayed phone-sized at 1080p.**

## 2. Three playable prototypes at identical states

All three:
- give the 7×9 board the full height on the Light Workshop Bench;
- fill the frame;
- scale the UI around the board with the frame (`--uiz`: 0.86 at 450 px tall, 1.6 at 1080p).

| Prototype | Composition | Street share | Verdict |
|---|---|---|---|
| A. Stack | Street, tickets under the trucks, objective, tools in a left column; the board on the right | 36–41% | Orders keep their trucks. But the street is still a close-up, and the tip still covers the objective. |
| **B. Job rack** | Street, objective card (goal + next step on two rows), Rocket Plan line and tools on the left; the board; the orders in a rack against the board's right edge | **24–28%** | **Chosen** |
| C. Overlay | Street full height, the objective floating in its sky, tickets under the road; a slim tool strip on the right | 42–46% | Looks rich, but has the most factory and the least room for guidance. The tip still covers the objective. |

Sheets: `docs/pf23/prototypes_*.jpg`.

**Why B:**
- Its board share is as high as A's and C's, with the least factory.
- It is the only one where the objective, its parts and the next step are all readable at once.
- Its orders touch the board.
- The rack, painted like the board's surround, makes the gameplay half one work surface.

**B's costs:**
- The order tickets no longer sit under their trucks. A truck badge on each ticket keeps the link.
- The eye travels further from the tip to the board (§4).

## 3. v0.23 (B, refined)

| | 800×450 | 907×510 | 1280×720 | 1920×1080 |
|---|---|---|---|---|
| Part cell (px) | **42** (+4) | **49** (+4) | **70** (+4) | **109** (+21) |
| Board share | 38% | 39% | 39% | 40% |
| Street share | 24% | 25% | 26% | 28% |

By width, the factory column takes 36–39% and the board plus rack take the rest.

**Layout:**
- **Street camera:** capped at 2.25× its column. At 1080p the street is 1665 px wide instead of 2460.
- **Objective card:**
  - a 52 px token, the name with a count pill, and 36 px part pockets;
  - the next step on its own row underneath, never covering the parts;
  - the Rocket Plan line when no step is shown.
- **Orders rack:**
  - always three bays (an empty bay is a ghost truck);
  - ticket parts up to 46 px, with the truck's badge.
- **Sheets** (task, factory, help, collection, questions) scale with the frame and stay inside it.

**Fixed along the way, on every device:** the Start over question's buttons wrapped ("Start / over"). Its buttons were laid out for a picture they do not have.

**Unchanged:** the board, the bench art, gameplay, economy, progression, automation, saves (`pocket-foundry-v9`), the CrazyGames adapter and load path, and mobile portrait.

## 4. First-minute usability audit (scripted, not players)

`tools/pf-record.cjs` plays the opening at human pace: seed 21, 62 s, the same advice the game shows.
A sampler checks the screen once a second.

| 907×510, first 60 s | v0.22 | v0.23 |
|---|---|---|
| Seconds the objective is on screen | 48 | 48 |
| Seconds a step tip is on screen | 33 | 36 |
| …of which the tip covers the objective's parts | **33** | **0** |
| Seconds objective and step both readable | **0** | **36** |
| Part cell | 45 px | 49 px |
| Eye travel, tip centre → the part it points at (median) | 265 px | **418 px** (worse) |

At 1280×720 v0.23 gives 35 of 35 seconds both readable, with an eye travel median of 589 px.

- **Same pace:** both builds made the first building at the same time, and neither had a page error.
- **Read honestly:**
  - What to do next is now readable at the same moment as what it is for.
  - The tip moved from under the board to beside it, so the eye travels further. The target parts still glow and the hand pointer moves on the board, which is where the eye lands.
  - Whether this helps real players is unknown until the human playtest (`docs/PF22_PLAYTEST.md`).
- Frame at 30 s: `docs/pf23/first-minute_t30_v22-vs-v23_907x510.jpg`.

## 5. Mobile portrait

- iPhone 13 and 320×568 were pixel-compared at six states against v0.22.
- The only differences are animated things (trucks, robots, the mascot, the machine ring).
- The desktop layout only applies when the frame is at least 640 px wide and 1.25× wider than tall.
- Sheet: `docs/pf23/portrait_*.jpg`.

## 6. Screenshots

`docs/pf23/v22-vs-v23_<size>.jpg` show beginning, early construction, robot automation and late game, side by side, at 800×450, 907×510, 1280×720 and 1920×1080.

They are real game renders from saved states (`tools/states`), captured with `node tools/pf-desk.cjs <url> <out> [dl=v22]`.

## 7. Not verified

- **Real players:** no human playtests yet.
- **Real devices:** no Safari or Firefox desktop, and no real laptop. All renders come from headless Chromium.
- **CSS `zoom`:** it is used for the UI scale. Firefox supports it since 126 (May 2024); older Firefox shows the UI unscaled but still usable.
- **Ultra-wide screens (21:9):** the factory column is capped at 1.3× the height, and the frame is centred.

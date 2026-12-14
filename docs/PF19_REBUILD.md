# Pocket Foundry v0.19 — commercial quality rebuild (phase 3)

Branch `pf-rebuild`. Baseline: v0.18.0 is kept on branch `pf-v0.18-baseline` (commit `f95fec3`), and the live v0.18 URL stays untouched.
Audit: `docs/PF19_AUDIT.md`. Directions and decision: `docs/PF19_DIRECTIONS.md`.

## What changed for the player (first 30 seconds)
| v0.18 | v0.19 |
|---|---|
| A modal "The Plan" card covers the screen at 0 s. | No opening card. The factory is already working; the first move glows with a pointing hand. The goal lives under ? > The goal. |
| 7 × 9 sage grid, parts about 45 px, 85% of the floor empty. | A walnut workbench with round wells. The floor opens **5 × 6** with parts at **~60 px** (iPhone 13). It grows to 7 × 7 with the Toy Workshop and to the full 7 × 9 hall with the second building ("The hall grows!"). |
| The street is a wide static strip. The site is a small pin. | The street is filmed by a camera that frames the lot being built, close while the floor is small. It pulls back as the hall grows and pans to the next lot after each building. |
| A building pops in when finished. | It rises inside its scaffolding, part by part, where it stands (a reveal from the ground up per delivered part), then the scaffold comes down. |
| Guidance cards float over the board and hide parts. | One guide strip under the bench: the next building, its parts and a Deliver/Finish button. Guidance covers exactly that strip and never the parts. |
| Badge-heavy: Lv plates, rings, pips everywhere. | Lv plates are gone (the machine art changes per level). Pips are a small paper capsule. Machines stand on ink-outlined marigold pads (the press coral, the bench teal). |
| Chrome: glossy pills, gradients, teal console. | Ink-and-paper: flat paper, an ink outline and a hard offset shadow on every touchable surface. An ink console. |
| Merge sound: the same bell for everything. | Material-aware merges (metal clank, wood knock, toy plastic) with a low body, a short suck-in and a ladder bell, in a small room reverb. Machines thunk, buildings clank as they rise, the hall grows with a sweep. There is a quiet factory hum. |
| Merge visual: rings and sparks. | Plus a light flash where the parts meet; heavier parts shake the bench. |

## Systems kept
The economy, buildings, robots, trucks, production lines, guide arbiter (`guide.mjs`), tasks and saves are unchanged.
- Old saves load with the whole floor open: locks exist only in new games.
- The bot pacing report is identical to v0.18's (`tools/pf5-pacing.mjs`): Toy Workshop 1.3 min, rocket 26 min. The 5 × 6 opening never fills before the first building.

## Core change: the floor (`v5/core.mjs`)
- `FLOOR` stages: rows 2–7 × cols 1–5, then rows 1–7 × cols 0–6, then everything.
- Locked cells hold `{ k: 'lock' }`. They are fixed: nothing drops, swaps, spawns or lands on them.
- `openFloor` runs when a building completes, before its machines are placed. It emits a `floor` event with the opened cells.
- `floorBox(s)` is the open rectangle. The board renders only that rectangle, as large as it fits.
- `validate` accepts locks and re-opens anything the save's buildings already earned.

## Deviation from the phase 2 decision
The decision called for a live three.js street rendered on demand. In the game I used the existing pre-rendered street layers with a CSS camera (framing, pan, push) and a clip reveal per building instead. The player sees the same thing: a camera on the lot and a building rising where it stands. The difference:
- the game keeps 60 fps on low-end phones (the 3D prototypes ran at 3–16 fps in software rendering);
- the build stays 1.8 MB with no three.js;
- every existing truck, robot and sign position keeps working.

A live 3D street remains possible later, behind the same `layout()` camera.

## Honest limits
- All evidence is scripted play (a bot choosing moves with `core.nextAction` and real pointer input) and screenshots. **No human playtest was run.**
- The item art and building art are the v0.18 renders. The rebuild changes framing, materials, interaction, motion, sound and chrome, not the 68 part sprites.

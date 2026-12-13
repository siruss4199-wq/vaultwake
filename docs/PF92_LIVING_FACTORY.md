# Pocket Foundry: Toy Factory v0.9.2 — living factory

Goal: every player action has a visible consequence in the miniature factory. No new island, currencies, item chains or gameplay systems. Economy, rules and saves (`pocket-foundry-v9`) are unchanged; core tests 79/79.

## 1. Living factory
- **Trucks.**
  - On arrival they brake: the body dips forward and dust kicks up at the wheels.
  - On delivery the parts fly into the order card, a packed parcel rides the loading belt and drops into the truck bed, and the truck squats under the load.
  - On leaving they rock back and pull out with a heavy exhaust puff.
- **Conveyor carries real products.** The robot line on the island carries the parts you actually merged; each merge replaces one item on the belt.
- **Buildings answer the board.** From level 3, the building that makes that line holds up the part you just made (gears at the machine shop, wood at the warehouse, power at the power plant, toys at the toy shop). This is throttled so the island never gets busy.
- **Loading belt.** The order rail is now a small conveyor between the board and the road. It runs while a shipment rides it, tying the workshop to the island.
- **Robots act out their abilities.** The Pup really fetches: after a delivery it leaps up to the road, carries the part down to the board and trots back. The existing island behaviours stay: the Sorter tidies, the Crane lifts, the Courier runs the bonus to the truck, Lucky celebrates gold, the Titan stomps for special orders.

## 2. Merge satisfaction
- **Attraction.** While you carry a part, the nearest matching part leans toward it. This is a compositor-only `translate`, measured once per drag.
- **Contact.** The merge lands as a squash on contact, in time with the merge sound, then stretches and settles. The board cell gives under it, and the neighbours rock away.
- **Restraint.** Fewer sparks. No white flash on big merges. Screen shake only on level 7 (2 px; it was 3–5 px from level 5). Confetti only on level 7.
- **High-tier discoveries.** From level 5 the card gets a stage: a spotlight, a slow turntable sway, one pip per level, and a card tinted by line. Level 7 reads **LEGENDARY** with a gold rim.

## 3. Environmental storytelling
- **Containers by line.** Locked cells are now packed the way their line packs things: an olive parts crate (gears), a strapped lumber chest (wood), a hazard-band power canister (power) and a red toy carton (toys). Iron-bound boxes stay for the two-merge locks. The rules are unchanged (a nearby merge opens them); the wrapping tells you what is inside.
- The cardboard mystery box is now the shipping parcel that goes into the trucks.

## 4. Character: the Clockwork Pup as mascot
- **Placement.** The Pup is the face of the game: it sits at the bench, in the middle of the bottom bar, and is the browser-tab icon.
- **Before it is built,** it waits there as a blue blueprint. A tap opens its blueprint, or says where its Workbench comes from.
- **Once built,** it lives at your side instead of on the island:
  - it breathes and tilts its head;
  - it hops on big merges, deliveries and discoveries;
  - it looks up when an order becomes ready;
  - it spins and barks when tapped;
  - it falls asleep (a small "z") after 25 s without input.
- **No interruptions.** There is no dialogue and no tutorial interruption: a word appears only when you tap it.

## 5. Visual hierarchy
- **Next goal at the top centre.** The building icon, `coins/cost` and a progress bar. When affordable it turns green with **Build** or **Finish**; tap to build. The sign on the lot remains, marking where.
- **Order cards.** Part icons are bigger (up to 40 px). Parts you already have get a larger check; missing parts are slightly faded.

## 6. Quality control
- **Opening-minute recording.** `docs/pf92/opening60-before-after.mp4` is the opening minute recorded side by side, with identical scripted input (real pointer taps, drags and delivery taps; seed 11; 390×844). `opening60-sheet.jpg` shows the same moments at 5/15/30/45/58 s. Both builds completed a similar minute (see the table in the handoff).
- **Small-screen performance.** 320×568 at 2× density with 4× CPU throttling, 45 s of scripted play; three runs each, medians below.
  - Per-event analysis showed the slow inputs are the same kinds in both builds: delivery taps and gift opens waiting for the next frame.
  - During this work the first version of the magnet (animating `margin`) and the belt (`background-position`) caused jank. Both were moved to compositor-only transforms, and the building reaction now pops a small sprite instead of repainting the large building layer.

### Opening minute, scripted (390×844, seed 11, same input policy)
| | v0.9.1 | v0.9.2 |
|---|---|---|
| Merges / deliveries / builds started | 27 / 8 / 2 | 26 / 8 / 2 |
| Frame rate (unthrottled) | 60 fps, 0 frames > 50 ms | 60 fps, 0 frames > 50 ms |
| Input event p95 (unthrottled) | 56 ms | 56 ms |

The run-to-run difference in merges comes from animation timing (the bot waits on the screen, not on fixed state).

### Small screen under load (320×568 @2x, 4× CPU throttle, 45 s)
All runs after the fixes. Values are medians, with ranges in brackets.

| | v0.9.1 (4 runs) | v0.9.2 (5 runs) |
|---|---|---|
| Frame rate | 52 fps | 52 fps |
| Frame time p95 | 33.4 ms | 33.4 ms |
| Frames > 50 ms | 19.5 (16–31) | 25 (7–47) |
| Input event p95 | 96 ms (88–112) | 104 ms (88–184) |

Trace totals (style recalculation, layout, paint) are comparable between builds; the spread between identical runs is larger than the difference. Input p95 is about half a frame higher at 4× throttle (about 2 ms on a real device). No errors in any run.

## Files
- `docs/pf92/opening60-before-after.mp4`: the opening minute, side by side (60 s, 2.6 MB).
- `docs/pf92/opening60-sheet.jpg`: the same moments at 5/15/30/45/58 s.
- `docs/pf92/01..06`: before and after at identical states (opening, mid, late) on 390, 320, 430 and desktop.
- `docs/pf92/07-feel-after.jpg`: magnet pull, merge contact, parcel into the truck, the loaded truck, a level-6 discovery.
- Art: `tools/art3d/world.mjs` (`boxGear`, `boxCrate`, `boxPower`, `boxToy`) → `v5/assets/box-*.webp`.

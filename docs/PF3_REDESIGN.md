# Pocket Foundry — creative redesign ("Toy Factory" vertical slice)

**Why:** the owner rejected v0.4.0. Feedback from players:
- it does not read as a merge game;
- merging is not satisfying;
- nothing makes you want to play;
- it looks like an unfinished prototype.

This phase therefore adds **no** features, economy, machines, currencies or levels. It is about the player-facing experience only.

**Playable:**
- `v5/index.html` (from a static server)
- offline single file: `dist/Pocket_Foundry_ToyFactory_v0.5.0-slice.html`, built with `node scripts/build-v5.mjs`, also a CI artifact

**Preserved:** v0.4.0 (`v4/machine.html`) and every earlier build are untouched. The slice uses its own save key, `pocket-foundry-v3`.

## 1. What went wrong (art-director diagnosis)
| Symptom | Cause in v0.4 |
|---|---|
| Not recognizable as a merge game | The board was a 4×4–6×6 strip at ~35 % of the screen. The production line, cards and labels took the hierarchy. |
| Merge not satisfying | Merges were a means to an economic end (machine upgrades). Flat SVG parts gave no sense of material or reward. |
| No desire to play | The first minute asked the player to understand stock → press → assembler → packer before anything felt good. |
| Prototype look | Flat procedural SVG; a dashboard of status pills, rates and "Needs parts" buttons. |

## 2. Three concepts (mockups at 390×844 @2x)
All three use the same new art kit (section 4) so that they are compared on presentation, not on art quality.

| | A — Toy Factory | B — Night Shift | C — Scrapyard Finds |
|---|---|---|---|
| Mockup | `docs/pf3/concept-a-toy-factory.jpg` | `docs/pf3/concept-b-night-shift.jpg` | `docs/pf3/concept-c-scrapyard.jpg` |
| Core presentation | Big 7×9 merge board under a living miniature factory island. Trucks drive in with order bubbles. | Dark neon factory floor. Parts arrive on a conveyor; the player drags merged parts into three hopper machines with order screens. | Sunny junkyard. Most of the board is buried under junk piles; merging next to a pile digs out a hidden part. A crane takes "wanted" items. |
| Item source | Tappable generators on the board (toolbox, sawhorse, charger) | Conveyor belt (timed) | Digging plus two generators |

### Scores (designer judgement, 1–5; not player data)
| Criterion | A | B | C |
|---|---|---|---|
| Immediate appeal (first screenshot) | **5** | 4 | 3 |
| Merge readability (do I see pairs instantly?) | **5** | 3 (dark tiles, sparse) | 3 (covers dominate) |
| Visual quality with our art kit | **4** | 4 | 3 (junk piles repeat) |
| Satisfaction potential | 4 | 3 (belt timing adds pressure) | **4** (discovery) |
| Commercial potential / breadth | **5** (warm, broad, store-readable) | 3 (niche mood) | 3 |
| **Total** | **23** | 17 | 16 |

**Decision: A.** It takes C's best idea (hidden items revealed by merging next to them, here as mystery boxes) and B's glow on top-tier items. B was dropped because a timed belt is a form of mandatory waiting and pressure. C was dropped because covers dominate the board and blur pair-reading.

## 3. The vertical slice (direction A)
**Screen hierarchy:**
- ~65 % merge board, ~30 % living world, a thin dock.
- No cards, no rates, no status labels. Text appears only for a discovery name, a level-up, and a tap-to-identify toast.

### First 10 seconds (authored, not random)
1. A white hand drags one Hex Nut onto the other. The pair wiggles. The truck's bubble asks for a Bolt, so the hint targets the merge an order needs.
2. Merge: the part snaps into its partner. Then:
   - a gold glow rises under the cell;
   - two shockwave rings and 12+ star sparks fly out;
   - the new part pops to 145 % with squash and settle;
   - a tier-pitched chime plays and the phone vibrates.
3. The mystery box beside it bursts open: a Copper Spool, the first glimpse of the third chain.
4. A **"NEW!" discovery card** shows the Bolt with rays and the chain's 7 slots, so the player sees how far the chain goes.
5. The truck's bubble turns green and bounces. Tap it: the Bolt flies into the bubble, coins arc into the wallet with a count-up, the truck drives off along the road, and a new truck drives in.

### Systems in the slice (deliberately small)
- 3 chains × 7 tiers (Gear, Crate, Power), 3 generators with no energy, and mystery boxes.
- Orders tied to vehicles, coins, XP and levels. Level 2 adds the charger generator.
- Drag merge, tap-tap merge, swap, move, a recycle bin for a full board, and an idle hint after 6 s.
- The world is alive: chimney smoke, crates riding the conveyor bridge, clouds, idling vehicles.
- The save persists and is validated. A reduced-motion mode turns animations off.

### The old factory engine
The v4 production-line engine (`v4/core/factory-engine.mjs`) is preserved untouched, together with its tests. The slice does **not** use it. Its economy (stock → press → assembler → packer) was the source of the "dashboard" problem.
- **Reused:** the audio synth (`v4/factory-audio.mjs`) and local telemetry (`v4/factory-telemetry.mjs`).
- **If testing confirms the slice, plan:** reintroduce the factory as the *world* layer. Each delivered order upgrades a building on the island (bigger hall, second chimney, a new line). Production would be shown as a reward, never as a prerequisite.

## 4. Art: real 3D renders, not SVG shapes
- **No image-generation model is available in this environment.** Instead, every sprite is an original 3D model built in three.js (`tools/art3d/`) and rendered with:
  - physically based materials: brushed steel, brass, gold, painted metal, wood grain, cardboard, glass, emissive glow;
  - an HDR environment, a key light plus a warm rim light, and soft shadows with a contact shadow.
- Post-processing (`tools/art3d/post.py`): colour grade, a sticker outline so items read at 40 px, square pad, WebP.
- Regenerate:
  ```bash
  npm i --no-save three@0.170.0
  ```
  then serve the repo root, then:
  ```bash
  node tools/art3d/render.cjs && python3 tools/art3d/post.py tools/art3d/out v5/assets 256
  ```
- **Assets:**
  - 21 items, 3 generators and 11 world pieces (factory island, truck, van, coin, mystery box, plus concept-B and concept-C sets)
  - ~640 KB WebP in total
- Contact sheets: `docs/pf3/art-items-sheet.jpg` and `docs/pf3/art-world-sheet.jpg`.

**Honest limits of this art:**
- It is a clean, toy-like 3D style. It is clearly better than v0.4, but it is not a hand-painted art team's work.
- Characters and hand-crafted hero assets are absent.
- A professional artist or a licensed image-generation pass could push it further. That would need the owner's approval because of cost.

## 5. Interaction lessons applied from commercial merge games
Based on the genre's public conventions; no specific game's content or art is copied:
- **Board first.** The board takes the majority of the screen, and items fill most of a cell.
- **Pairs announce themselves.** When you lift a part, every partner on the board glows, and the hovered partner wiggles green.
- **Locked items recede.** Mystery boxes are desaturated and sunk into darker cells, so live pairs pop.
- **Orders belong to characters or vehicles in the world,** not to a list. A ready order bounces and shows a tick, and the matching board items get the same tick.
- **Discovery is a moment.** A new tier gets a full card with its chain preview: the collection pull.
- **Every action has a physical response:**
  - generators squash when tapped;
  - parts arc out of a generator and land with squash;
  - coins fly into the wallet;
  - vehicles leave and arrive.

## 6. Verification (automated; not evidence of fun)
- `tests/pf5-core.test.mjs` (6 tests):
  - the authored opening (both first orders exactly one merge away, nothing pre-filled);
  - box reveal and discovery;
  - move, swap and refusals;
  - spawn and a full board;
  - delivery, level-up and the charger;
  - 4,000 random actions without corrupting the board.
- `tests/pf5-browser.cjs`: iPhone 13 touch (tap-tap), 320×568 touch (cells ≥ 34 px), desktop mouse drag (merge highlight while dragging), and the offline single file. Each run covers merge, box opening, discovery, delivery with the coin count-up, a new truck, generator spawn, and the board surviving a reload.

**No human has played this build yet.** Whether it "makes someone want to merge" is unvalidated. The next step is a 5-person uncoached first-impression test, using `docs/PF2_PLAYTEST.md` adapted to the slice.

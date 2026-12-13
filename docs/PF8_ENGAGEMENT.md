# Toy Factory v0.8.0: deeper engagement

Starting point: v0.7.0 (`6e4761c`). The 3D art direction, pair spawning, merge board and the
evolving island are unchanged.

**Evidence labels used in this document**

- **[bot]** means `tools/pf5-pacing.mjs`, a goal-driven bot playing the real rules, where every action costs an assumed number of seconds. It is a model, not players.
- **[design]** means a designer judgement.
- **No human has played v0.8.** No playtest results are reported here.

## 1. Fixes first

### Unreachable and grinding orders

The v0.7 order generator asked for whatever the level allowed. Measured over 5 seeds × 45 minutes **[bot]**:

- Orders for tier 7 parts (64 starter parts each) and double toy-7 orders sat for **8–22 minutes**.
- Some orders were genuinely impossible:
  - A Toy Blocks order after a perk or line choice stopped level-1 parts. The press can no longer make toy 1 or toy 2.
  - Special orders for tiers the player had never reached.

What changed in v0.8:

| Rule | v0.7 | v0.8 |
|---|---|---|
| Highest part tier a truck asks for | 7 | 5 (`ORDER_MAX`) |
| Highest toy tier | 7 | 5 (`TOY_MAX`) |
| Distance above your best part of that line | unlimited | at most +1 (`reach`) |
| Lowest toy | 1 or 2 | the lowest the press can still make (`minToy`, includes perks and line choice) |
| Second item in a two-item order | same size | one level smaller (one job, not two) |
| Special order size | up to tier 5 | up to tier 4 (combination, not grind) |
| An order that becomes impossible | stayed forever | swapped for a fresh truck (`refreshOrders`) |

Levels 6 and 7 are no longer truck work. They are robot parts and collection goals (see §3).

Result **[bot]**: the longest order wait in the default game fell from 22 min to about 10–13 min. The slowest remaining orders are double-toy orders. The P90 wait is about 1.6 min. The random 6000-action test now asserts that every open order stays reachable, in all four experiments.

### Narrow screens (320 px)

- Order bubbles collided with each other and with the level pill, and the build sign sat on the coin pill. A `declutter()` pass now separates bubbles sideways and pushes them below the HUD. `dodgeSign()` also clears the HUD.
- Bubbles with 2–3 items use smaller icons below 380 px and 340 px wide.
- The browser test asserts no bubble overlap and no sign/HUD overlap on iPhone 13, 320×568, desktop and the offline build.
- Screenshots: `docs/pf8/narrow-320-*.jpg`.

### Repetitive late game

The two causes were tier-7 grinding orders (removed above) and tapping tier-1 parts forever. The chosen mechanic (§3) gives perks that remove those chores: the Sorter auto-merges up to level 3, and the Crane stops level-1 parts.

## 2. Three playable experiments

Each experiment runs on a fresh save: `?exp=assembly|tools|focus|none`. With `?playtest`, the collection book has buttons to switch between them.

| | A. Assembly (robots) | B. Tools | C. Focus |
|---|---|---|---|
| Concept | Workbench turns high-level parts into collectible robots with perks | Interactive board items: Wild Wrench (+1 level), Surprise Capsule (3 parts) | Machine Shop asks: Toy Line or Parts Line |
| Concepts covered | major projects, collectible robots, golden-part use, alternative progression after the Rocket, living high tiers | board variety | specialization |
| New UI | 1 board cell, 1 card | 2 board items | 1 two-button card |
| Golden parts | fit robot slots 2 levels early, make golden robots, golden editions | — | — |

### Model comparison

**[bot]** 8 seeds × 45 min, pair producers (`node tools/pf5-pacing.mjs exp 45`):

| | rocket (min) | moments/min | late moments/min (20–45) | longest late quiet (min) | late taps/min | late tap share | order wait P90 | robots |
|---|---|---|---|---|---|---|---|---|
| **assembly** | 27.8 | **5.87** | **4.13** | **1.50** | **6.1** | **0.26** | 1.6 | 9.1 (6 + golden editions) |
| tools | 35.1 | 4.38 | 2.48 | 2.63 | 7.5 | 0.31 | 1.5 | – |
| focus | 28.0 | 4.74 | 2.64 | 2.50 | 8.5 | 0.33 | 1.5 | – |
| none (fixes only) | 33.0 | 4.47 | 2.62 | 2.21 | 8.2 | 0.33 | 1.4 | – |

A "moment" is anything the game celebrates: a discovery, a frame, a building, a level, a gift opened, a gold find, a tier-5+ merge, a special delivery, a robot, a tool use, or a line choice.

### Decision: A, the robot Workbench

1. **Late game.** It is the only experiment that changes minutes 20–45 [bot]:
   - +58% late moments compared with `none`;
   - the longest late quiet stretch drops from 2.2 to 1.5 min;
   - tap share drops from 33% to 26%.

   B and C are indistinguishable from the baseline after minute 20.
2. **It consumes the top tiers.** Levels 6 and 7 were previously grind orders. They now become things you want: a Titan Mech needs a Golden Turbine [design].
3. **It gives gold a decision.** Each golden part forces a choice: deliver it for double coins, or save it as a shortcut that makes a golden robot. 6.4 of the 9.1 robots per bot run had a golden part. The bot always takes the shortcut, so this overstates real use [bot].
4. **It gives a reason to continue after the Rocket.** The 6 robots finish at about 27 min [bot]. Then come the golden editions, each needing one golden part. The robot shelf in the book and the robots on the island are visible progress [design].
5. **It is differentiating.** Commercial merge games mostly sell renovation (Merge Mansion, Travel Town) or orders plus decoration. Assembling a toy robot that then walks around your factory fits this game's fantasy and is rarely done [design].
6. **The cost is low.** It adds one board cell and one card. It adds no currency, no timer and no energy.

**Why not B?** Tools add board variety and are cheap, but they are a gift-crate variant. A joker wrench is standard in the genre (not differentiating). B also slowed the economy: Rocket 35 min [bot]. Kept as a playable experiment; a candidate to fold into A later as a robot perk.

**Why not C?** A one-time choice makes no difference to the late game. "Parts Line" is strictly the stronger pick for a speed-player, which makes it a trap rather than a decision. Kept playable for human A/B.

## 3. What A adds to the game

### The Workbench

- Placed on the board by the Robot Line (building 3, about 7 min [bot]).
- It shows the current blueprint: a robot badge in the corner and slot icons that tick when filled.
- Board parts it accepts get a blue dot (a golden star if golden).
- Tap the Workbench for the blueprint card: robot silhouette, perk, parts with names, and the golden rule.
- Drag (or tap-tap) parts onto it. A wrong part shakes and shows a hint.

### Six robots, each removing a chore

The "about" times are when the bot built each one [bot].

| Robot | Needs | Perk | About |
|---|---|---|---|
| Clockwork Pup | Twin Gears + Rubber Duck | After each delivery, fetches a part the trucks want | 8 min |
| Sorter Bot | Gearbox + Iron Crate + Battery Pack | Robot Line merges strays up to level 3 | 9 min |
| Crane Bot | Cargo Crate + Dynamo + Wind-up Car | Producers never make level-1 parts | 13 min |
| Courier Bot | Tin Robot + Steam Engine + Dynamo | Every order pays 25% more | 19 min |
| Lucky Bot | Steam Engine + Container + Tesla Coil + Tin Robot | Golden parts twice as often | 22 min |
| Titan Mech | Golden Turbine + Container + Tesla Coil + Toy Train | Specials every 3rd order | 27 min |

After all six come **golden editions**. Each repeats a blueprint, with the first slot needing a golden part. Robots that are already golden are skipped.

On completion:

- the robot card appears ("ROBOT BUILT!" / "GOLDEN ROBOT!", the perk, coins, and the 6-slot shelf);
- the robot flies to the island and walks the pavement in front of the factory;
- a robot gift crate drops.

Robots persist across reloads and appear in the collection book.

### Living high tiers (all experiments)

Items of level 5 and above breathe and tilt, with a sheen sweep. Level 7 also sparkles with a pink glow. Reduced-motion players get none of it.

### New art

All made in the same three.js pipeline and grading as the existing items:

- 6 robots: `bot-*.webp`
- Workbench: `mach-bench`
- Wild Wrench: `mach-wrench`
- Surprise Capsule: `mach-capsule`

The approved visual identity is unchanged.

## 4. Economy retune

Robots pay coins and the Courier adds +25%, so building costs rose:

| Building | v0.7 cost | v0.8 cost |
|---|---|---|
| Machine Shop | 950 | 1050 |
| Warehouse | 1550 | 1850 |
| Rocket Tower | 2600 | 3300 |

Robot payout is 1× the part value (1.5× if golden).

Default game timeline [bot, seed 12345]:

| Building | Frame (min) | Built (min) |
|---|---|---|
| Toy Workshop | 0.6 | 0.7 |
| Power Station | 1.8 | 3.0 |
| Robot Line | 5.0 | 7.3 |
| Machine Shop | 10.2 | 13.1 |
| Warehouse | 16.3 | 20.4 |
| Rocket Tower | 23.9 | 30.8 |

- Robots: 8.0 / 9.2 / 12.8 / 18.8 / 21.8 / 27.2★, then golden editions at 36 / 40 / 42 min.
- Longest quiet stretch: 1.3 min; after minute 20: 1.3 min.

## 5. Critical review against commercial merge games [design]

- **Stronger than v0.7.** The late game now has a collection with a visible face (robots on the island), and each robot changes how you play. Gold is now a decision. No order can get stuck.
- **Still behind commercial games:**
  - no story or characters;
  - only 4 item lines;
  - no music;
  - sound is synthetic;
  - no daily rhythm (deliberately: no energy and no timers);
  - no meta beyond the robot shelf.
- **Robots are small on the island.** On a 320 px phone they are about 25 px tall next to the trucks. The card makes up for it, but the island moment is weak on small screens.
- **Coins pile up after the Rocket** (about 6000 in the bot run at 45 min). They have no use until a second chapter exists. This is the clearest sign that Chapter 2 is needed.
- **The Workbench cell is busy.** It has a robot badge, slot dots and sometimes neighbouring press slots. A first-time player may not see it as one object until the card is opened.

## 6. Honest weaknesses and open questions

1. **There is no human evidence.** The 58% late-moment gain and every timing above come from the bot. The bot always opens gifts at once, always slots the moment a part fits, and splits effort one third on robots.
2. **Robot speed is unknown for humans.** The bot finishes the six robots by about 27 min. Humans may take 40–60 min, which may be better (a longer tail) or worse (a goal that feels too far away).
3. **Golden editions are a repetition of content** (the same robots, golden). They are fine as a tail, but not a second act.
4. **Perks compound.** Courier and Lucky make the late economy generous. Combined with the cost retune the bot lands the Rocket at about 28–31 min, but the variance across seeds is about ±3 min.
5. **The tools and focus experiments are minimal prototypes** (functional, lightly polished). They are there for A/B, not for release.
6. **The model counts a tool use or a choice as a moment.** It cannot tell a delightful moment from a dull one.

## 7. Next steps

1. Run the uncoached playtest in `docs/PLAYTEST_v08.md`: 6–10 people, `assembly` for most, 2–3 on `none` as a control.
2. Watch two things:
   - Do players find and understand the Workbench without help?
   - Do they say "I want the next robot"?
3. If robots work, Chapter 2 ("Harbour Toy Port", concept only) should give coins and robots a new use. For example, robots crew the second island. Do not build it until step 1 confirms the first island.

## Files

| Area | Files |
|---|---|
| Rules | `v5/core.mjs`: VERSION 0.8.0, save `pocket-foundry-v8` (a v7 save migrates), state `v:4`, `BLUEPRINTS`, `assemble`, `reach`, `minToy`, `refreshOrders`, `wrench`, `useTool`, `choose` |
| Presentation | `v5/game.mjs`, `v5/game.css`, `v5/telemetry.mjs` (key `pf8-telemetry`; summary includes `exp`, `robots`, `focus`) |
| Art | `tools/art3d/items.mjs` (robots, bench, tools), `render.html`, `render.cjs` |
| Model | `node tools/pf5-pacing.mjs exp 45` |
| Tests | `tests/pf5-core.test.mjs` (31), `tests/pf5-browser.cjs` (4 devices, Workbench flow, bubble/HUD overlap) |
| Screenshots | `docs/pf8/` |

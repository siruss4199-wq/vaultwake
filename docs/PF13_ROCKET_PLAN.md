# Pocket Foundry v0.13.0 "Rocket Plan": purpose and economic accessibility

Based on v0.12.0 (`df9eac9`). This release changes only gameplay. There is no new art, and the visual identity is unchanged.

## The owner's playtest (five minutes, v0.12)

1. "What am I actually trying to achieve?"
2. Early on, the player nearly got stuck: not enough coins, and no order they could complete.

## Root causes found in the code

- **Buildings were coin sinks.** The goal was a number ("45 coins"), not something you make.
- **The emergency refill counted any merge as progress.** It was refused whenever *any* pair could merge (`idle()` used `hintPair`). So an unrelated merge, such as two Planks no truck wanted, left the player with an empty, unaffordable producer and no help.
- **The order swap needed two minutes** unless the player was fully `stuck`, and `stuck` used the same flawed rule.
- **The first robot arrived with building 2**, after roughly 6–9 minutes.

## What changed (one coherent rule set)

### Purpose: the Rocket Plan

- **The goal is stated at the very start.** A one-time card says "Build a rocket factory" and shows the six buildings.
- **Every building is a construction contract for parts you make**, not coins:

| Building | Contract | What it changes |
|---|---|---|
| Toy Workshop | Twin Gears + Plank Bundle | The Toy Press (two lines combine into toys) and the robot Workbench |
| Power Station | Rubber Duck (toy 3) + Twin Gears + Crate | The Charger, powered press, power used as fuel |
| Robot Line | Wind-up Car + Light Bulb + Gearbox-level parts (toy 4, power 3, gear 4, crate 4) | The robot arm merges stray parts |
| Machine Shop | Tin Robot + Battery Pack + Gearbox | Machine trades: Forge, Packer, Grid |
| Warehouse | toy 5 + crate 5 + power 5 + gear 5 | A third truck and sealed crates |
| Rocket Tower | **Toy Rocket** (toy 7) + Tesla Coil (power 6) | The factory's final product: the rocket |

- **Delivering parts.** Tap the pin over the lot, or the goal chip, to deliver every fitting part on the board. The first part raises the frame (and brings the Sawmill and van for the workshop). The last part finishes the building.
- **The goal chip shows the next contract** as part icons, ticked off as they are delivered. When it isn't ready, tapping it opens the Rocket Plan sheet: all six stages, their parts, and what each one changes.
- **Choices are about allocation.** The same part can go to a truck (coins), into a machine (a new ability), onto the Workbench (a robot) or to the building site (the next stage).
- **First robot within five minutes.** The Workbench arrives with the Toy Workshop, and the Clockwork Pup now needs a Brass Gear and a Spinning Top. After every sale the Pup runs a machine for you, so automation is visible from the first minutes.
- **Finale.** The finale card now celebrates the rocket.

### Economy: coins buy production and are never a wall

- **Emergency refill.** An empty producer you can't afford to refill always gives a small free batch (2 pairs), whatever else is on the board. A paid batch is 3–6 pairs, so coins still matter.
- **Always a doable truck.** After every action, `feasible()` estimates whether each order can still be filled. The estimate counts parts on the board, hopper stock, the refills your coins pay for (or one free batch) and the press.
  - If no order is doable, one plain truck is replaced at once.
  - The replacement is a buyer for a part you already have (never one the site or Workbench is waiting for), or the biggest part one line can still make.
  - There is no timer, and a toast says "A job you can do right now".
- **Immediate swap.** The ↻ swap button appears at once on any truck you can't currently fill, instead of after two minutes.
- **The next useful action is said plainly.**
  - `nextAction()` ranks: ready truck → parts for the site → Workbench → a merge toward something wanted → press → tap a producer → free or paid refill.
  - The idle hint hand follows it, and never points at a random merge.
  - When the only move left is the free refill, the goal chip says "Tap the Toolbox: a free batch".

### Save compatibility

- Old saves keep their coins, buildings and frames.
- A save in the middle of a building starts its contract with no parts delivered.
- An early-robot save past the Workshop without a Workbench gets one on load.

## Evidence (models, not players)

### Efficient bot (`node tools/pf5-pacing.mjs v9 45`, default row, 12 seeds)

| Measure | Result |
|---|---|
| First robot | 2.9 min |
| Toy Workshop | about 1.3 min |
| Power Station | about 5.6 min |
| Robot Line | about 9 min |
| Rocket | about 28 min |
| Longest order wait | 2.2 min |

### Careless-player model (`node tools/pf5-careless.mjs 15 [core]`, 10 seeds, 15 minutes)

The model taps producers it doesn't need, merges any pair (wrong merges included), delivers to the site whenever it can, refills whenever it can (spending every coin), sells only sometimes, and follows the hint only now and then.

| | v0.12 rules | v0.13 rules (no hints) | v0.13 rules (hint 35%) |
|---|---|---|---|
| Refills refused for coins | 13–182 per run | **0** | **0** |
| First robot by 15 min | 0 of 10 runs | 10 of 10 (3.1–7.9 min) | 10 of 10 (3.0–8.5 min) |
| Buildings by 15 min | 1–2 | 1–2 | 2–3 |

- Free emergency batches were used 3–17 times per run when the model didn't follow hints.
- The "no doable truck" time was 0 under v0.13 rules.

## Honest critique

- **No human has played v0.13.** Whether the plan card and contract chip actually answer "what am I trying to achieve?" needs the owner's next playtest.
- **Coins pile up late.** Once refills are cheap relative to sales (about 10+ minutes in), coins have no other use. The efficient bot holds 2,000+ coins at 20 minutes. That is honest but makes coins meaningless late. A future sink should come from existing systems, not a new currency.
- **The Robot Line contract is a wall for careless play.** Most careless runs had two buildings at 15 minutes. Four level-4 parts is a big ask for a player who merges randomly. The hint line helps, but it may need tuning after a real playtest.
- **The automatic truck replacement rarely fires in simulation**, because the free batch makes most small orders count as doable. It is covered by unit tests and exists for the edge cases (big orders, broke, empty board), not as a common event.
- **The plan sheet shows future parts' art**, which spoils a little of the collection surprise in exchange for a clear goal.
- **Delivering to the site is a tap**, not a drag. It is quick, but less tactile than feeding the press.

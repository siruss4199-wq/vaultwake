# Pocket Foundry v0.10.0: Merge → Build → Automate

Built on v0.9.4 (the v0.9.3 coin economy plus the first-session chip and staged reveal).

## Why

In v0.9.3 every producer tap cost coins. That made each tap a small bill, not a decision. Merged parts were only used to fill orders, so merging never made the factory itself stronger. The owner found it confusing.

## The one loop

**Make → Merge → choose: sell or invest → the factory gets new abilities → robots take over chores.**

### Batches instead of paid taps

- Every machine holds a batch, shown as green pips under it. A tap is free and makes one pair, using one pip.
- An empty machine shows "↻ cost". One tap refills the whole batch.
  - Refill prices are 8 / 12 / 16 coins by machine level.
  - Refills are about 2–3% of income in the bot model.
- Never stuck: if the player can't afford a refill and the board has nothing to merge, ship or open, the refill is free, but only a small batch of 2 pairs.
  - There is no waiting, no energy and no debt.
- The v0.9.3 cost/profit receipt and the credit/tab system are removed. Coins come only from sales and are spent on refills and buildings.

### Merged parts upgrade machinery

- A badge on each machine shows the part it wants next. The badge glows when you have that part.
- Drop the part on the machine to invest it. The machine levels up, gains an ability and refills to full.

| Level | Part | Ability | What changes on screen |
|---|---|---|---|
| 2 | tier-2 part | **Big Hopper** | 6 pips instead of 3, gold base, ★ |
| 3 | tier-4 part | **Precision** | makes level-2 parts (half the merging); ★★ |
| 4 | tier-5 part | **Self-Loading** (needs the Machine Shop) | robot arm on the machine; refills itself after every sale |

- Each part can either be sold now or invested for good. This is the main resource decision, together with board space and coins for refills versus buildings.
- The first investment comes in the first ~15 seconds:
  1. Tap: two Nuts.
  2. Merge: a Bolt.
  3. The chip says "Drop the Bolt on the Toolbox". The Toolbox becomes a Big Hopper.
  4. Make another Bolt and sell it to the truck for 12.

### Robots have jobs

| Robot | Role | Job |
|---|---|---|
| Pup | Runner | after every sale, runs a machine for you, preferring parts a truck wants |
| Crane | Loader | loads leftover parts into the press |
| Sorter (and the Robot Line arm) | Sorter | merges stray parts up to level 3 |
| Courier | Driver | +25% pay |
| Lucky | Polisher | |
| Titan | Foreman | |

Each robot's card and the blueprint sheet show its **Role:**.

### Buildings add capabilities, not just numbers

| Building | Adds |
|---|---|
| Toy Workshop | the press |
| Power Station | the Charger line |
| Robot Line | a sorting arm |
| Machine Shop | Self-Loading machines |
| Warehouse | |
| Rocket Tower | |

## Verification (honest scope)

- Tests:
  - Core tests: 88/88.
  - Browser tests: 4/4 (iPhone 13 touch, 320×568, desktop mouse drag, offline single file).
  - CI pacing: `pf5-pacing v9 45`.
- Bot model, 12 seeds, 35 min:

| Building | Finished (median min) |
|---|---|
| Toy Workshop | 1.2 |
| Power Station | 3.9 |
| Robot Line | 9.1 |
| Machine Shop | 13.9 |
| Warehouse | 20.1 |
| Rocket Tower | 27.8 (range 26.9–29.3) |

- Other bot numbers:
  - First invest at 0.2 min; 9 parts invested by 30 min.
  - Every machine reaches level 4.
  - Free rescues: one run had 2, the others none. Stuck states: 0.
- Tapping:
  - Taps per minute fell to 5.4 and merges per tap rose to 1.4.
  - The Pup made ~100 machine runs per session.
  - The Crane made ~19 press loads.
- Guided Playwright walk (60–70 steps, screenshots):
  - The opening reads in order: tap → merge → invest → sell → build → press.
  - The level-3 refill price was lowered (24 → 16) after the walk showed a mid-game stall at 22 coins.
- **Not proof of fun.** These are scripted bots and tests. No human playtests were run. The open questions for a real playtest:
  - Is "sell or invest" felt as a choice?
  - Are the pips and refill understood without the chip?
  - Is the Pup's run noticed?

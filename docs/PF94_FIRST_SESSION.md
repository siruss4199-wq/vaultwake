# Pocket Foundry v0.9.4 — First five minutes

The owner played v0.9.3 and found it confusing. This release rebuilds the opening around one loop:

**Produce → Merge → Sell → Earn profit → Expand**

No new systems and no experimental modes. The art, the coin economy, the buildings, the robots and the recovery rules are the same as in v0.9.3. What changed is **when** each piece appears, and **how** money is shown.

![v0.9.3 opening (left) and v0.9.4 opening (right)](pf94_before_after.jpg)

## What a new player saw in v0.9.3 (critique)

At second zero, before any choice:

- 31 of 63 cells were filled: loose parts, sealed boxes and 2 producers with price tags.
- 2 trucks wanted different things.
- 6 extra controls were visible: the level bar, the build sign, the bin, the playtest book, restart and a "?" robot ghost.
- Coins went up and down for five reasons before the first sale: pair costs, discovery cards, combo tips, gifts and the build.

The player could not tell what made money. They also could not tell what to do first, or what any single action had changed.

## The new opening, one lesson at a time

| # | What the player sees | Objective chip | Taught by doing |
|---|---|---|---|
| 1 | Empty board, one Toolbox with price tag 6, one truck wanting a Bolt (pays 12), 20 coins | **Tap the Toolbox** (hand points at it) | Producing costs coins: "−6" at the Toolbox, a coin flies out of the coin pill |
| 2 | Two Hex Nuts | **Drag one onto its twin** | Merge |
| 3 | A Bolt; the truck's bubble turns green | **Sell it: tap the truck** | Selling |
| 4 | Receipt pill: **+6 profit** · sold 12 · parts cost 6 | — | Profit = sale − what the parts cost |
| 5 | Level bar, bin and build sign appear; chip shows **Build** | Build | Expand: the Toy Workshop frame (20) |
| 6 | The frame brings the Sawmill and a second vehicle (van) | building progress (x/25) | A second chain, introduced on its own |
| 7 | The Workshop brings the Toy Press plus a ready Hex Nut and Plank, and a toy order | **Nut + Plank → press** | The press, with a free first try |
| 8 | Power Station (~4 min) brings the charger, 2 Copper Spools and the producer-upgrade badges | building progress | Upgrades only become visible here |
| 9 | Workbench / robots (Power Station or Robot Line) | building progress | The robot ghost only appears now |

Recovery (buyer swap, supplier credit) is unchanged, but the bot model no longer needs it in the opening: **0 credits in all 12 seeds**.

## Rules behind it

- **One loop at a time.**
  - The first tap is always a level-1 pair, so the merge lesson can't be skipped by luck.
  - Building is locked until the first sale (`sellFirst`), so the build sign never competes with the first lesson.
- **Coins only move for understandable reasons.**
  - Discoveries no longer pay; combo tips no longer pay. New parts show a small "New: …" label instead of a modal card.
- **Profit is visible.**
  - Every part remembers what it cost (`v`, half the pair price each; merges and the press add up).
  - Every sale shows a receipt: **+profit**, sale price, and what the parts cost.
- **Hidden until relevant.**

  | Hidden | Until |
  |---|---|
  | Level bar, build sign, bin, restart | the first sale |
  | Playtest book | the first finished building |
  | Upgrade badges | the Power Station |
  | Robot ghost | a Workbench or robot exists |
  | Second vehicle | the Toy Workshop frame |
  | Third vehicle | the Warehouse (unchanged) |

- **Short text, no pop-ups.**
  - One short objective chip (4–5 words) with a hand pointer.
  - The chip disappears once the lesson is learned.
  - Tapping the chip shows the hand again.

## Balance (bot model, 12 seeds — not human players)

| Step | Median min (frame / done) | Range (done) |
|---|---|---|
| Toy Workshop (45) | 0.3 / 1.0 | 0.9–1.4 |
| Power Station (190) | 2.8 / 4.0 | 2.9–4.5 |
| Robot Line (420, was 480) | 8.8 / 11.4 | 8.2–13.3 |
| Machine Shop (950) | 13.5 / 16.0 | 13.6–17.1 |
| Warehouse (1550) | 19.0 / 22.4 | 20.4–23.8 |
| Rocket Tower (2600) | 25.2 / 29.5 | 27.9–31.1 |

- Pairs cost about 14.5% of income: production is a real cost, but not a spreadsheet.
- Taps per minute: 5.6.
- Longest gap without a celebration: 1.6 min.
- Stuck states: 0.
- Credits: 0 in every seed.

**Constant changes:**

- `START_COINS` 20.
- Pair cost 6 / 8 / 10 by producer level.
- Robot Line 420.

These numbers come from a scripted bot that always plays sensibly. **No human playtests were run for this release.** The next step is to watch real first-time players. Watch whether they:

- tap the Toolbox without help
- understand "+6 profit"
- reach the Toy Workshop

## Verification

- Core tests 89/89, including:
  - a test of the exact first loop: buy → merge → sell → profit 6 → frame → one pair left
  - a test that building is refused before the first sale
- Browser suite 4/4:
  - iPhone 13 touch
  - 320×568 touch
  - desktop mouse drag
  - offline single file
- The browser suite checks the chip texts, the hidden controls, the receipt and the late upgrade badges.
- The guided new-player walk (16 steps) completed with no page errors.

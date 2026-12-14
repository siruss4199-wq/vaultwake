# Pocket Foundry v0.15.0: interactive onboarding and contextual tutorials

The owner's playtest feedback on v0.14 was that **the tutorials are insufficient**. v0.14 had
hints: a goal chip and a pointing hand that said *what to tap next*. It had almost no
teaching. Nothing explained *how* a mechanic works, *why* it matters, or *what you get*.
Most mechanics after the opening (upgrades, power and fuel, specials, crates, tools, the
advanced machines) were explained by a one-off toast at most.

v0.15 keeps the v0.14 rules, economy and art. It adds a tutorial layer that is separate
from the hints.

## Hints vs tutorials

| | Hint (kept from v0.14) | Tutorial (new) |
|---|---|---|
| Purpose | The next move | How a mechanic works, why it matters, what it gives |
| Where | Goal chip at the top, pointing hand after idle | Coach card over the board's top or bottom rows; rings on the real source and destination |
| When | All the time (fades with progress) | Once per mechanic, at its first relevant appearance |
| Ends | Never (it is a guide) | When the player actually does it (green check), or Skip / Got it |

While a *do* lesson is on screen, the goal chip shows the building contract (the
objective), so the same instruction is never on screen twice.

## How a lesson works (v5/coach.mjs, pure and tested)

Each lesson declares:

- **when(s)**: it applies to the current board.
- **done(s)**: it is learned. This is read from the stats, so a mechanic used *before* its
  lesson counts. An action taken in an unexpected order is learned silently and never
  taught again.
- **focus(s)**: the real source cell (orange ring), the real destination (green pulsing
  ring), or a place: the build pin, the goal bar, a truck, the bin, or the Pup.
- **demo**: a picture of the move (part + part = bigger part; part → machine = upgraded
  machine) that plays itself.
- **do / why / get**: three short lines (each 50 characters or fewer).

There are two kinds of lesson:

- **do lessons** wait for the action. A demonstration hand shows the move on the real
  board. When the player does it, the card turns into a green **✓** confirmation, with a ring
  burst on the destination and a sound. If the player ignores a lesson for 8 moves, it steps
  aside for 25 moves; after the second time it is dropped. There is no permanent
  handholding.
- **info lessons** cover things to know rather than do, such as a building's new ability.
  They close on **Got it** or after 9 seconds.

Only one card is shown at a time. Cards never take the board's taps: the card has
`pointer-events: none` except its button, and it moves to the bottom rows when the parts
it teaches sit at the top. Cards hide while a building animation, discovery card or
sheet is open. Timed cards (confirmations, notes, help) start their clock only once they
are visible.

## The learning journey (in the order a player meets it)

| Moment | Lesson | Teaches |
|---|---|---|
| First second | Intro: "Build a rocket factory" (+ "I know how to play: no tutorial") | The long-term goal; experienced players skip all tutorials |
| First move | **merge** (plank + plank = Plank Bundle) | Same part + same part = one level higher, up to level 7 |
| Crate opens | note: "A merge next to a crate opened it" | Sealed crates |
| Part fits site | **build**: tap the pin | Buildings are made from parts; confirmation says how many parts remain and points to the top bar |
| Crew gift | **gift** | Gift crates hold free parts |
| Nothing to merge | **make** | Tap a machine for a pair; the dots are the taps left in the batch |
| Empty machine | **refill** / **rescue** | A full batch for coins / a free small batch when short of coins (never stuck) |
| Spare part fits a truck | **truck** | Trucks are optional buyers; coins pay for refills; building parts come first |
| Workshop built | **press** | Metal + wood = toy; **toy level = the lower part** (+1 when powered) |
| Workbench | **bench** | Fill the blueprint slots and a robot is built; robot card shows its job |
| First sale with the Pup | **bot-pup** | The Pup runs a machine after every sale (seen happening) |
| Upgrade part ready | **upgrade** (Later) | Drop the badge part on its machine: a permanent upgrade (named) |
| After the first robot | **plan** | The top bar opens the Rocket Plan: six buildings to a rocket |
| Power Station | **power**, **powered** | Charger makes power parts; the press now makes toys one level higher |
| Machine runs dry with power at hand | **fuel** | Power is fuel: refills a metal/wood batch without coins |
| Golden truck | **special** | Special orders: mixed parts, more pay, a gift crate |
| Iron crate | **iron** / note | Two merges beside it: crack, then open |
| Robot Line | **arm** + note on the first robot merge | The arm merges stray level 1 parts |
| Machine Shop | **trade** | Level 4 trades: Forge, Packer, Grid |
| Warehouse | **warehouse** | A third truck, iron crates full of parts |
| Wrench / Capsule | **wrench** / **capsule** | Drop the wrench on any part / tap the capsule |
| Board nearly full | **bin** | Drag spare parts to the bin |
| A truck can be swapped | **swap** | ↻ swaps a slow truck for free |
| Later robots | info + first-ability notes | Crane loads the press, Courier +25%, Lucky golden parts, and others |

Notes are one-line explanations that appear the first time something happens on its
own: a crate opening, an iron crate cracking, the robot arm merging, the Pup fetching, the
Crane loading, the Grid boosting, the Packer packing, a golden part, the Courier's bonus.

## Contextual help

The first tap on something unfamiliar explains it: Toolbox, Sawmill, Charger, Toy Press,
sealed crate, iron crate, gift, wrench, capsule, a truck that is not ready, or a build pin
without parts. The tap still does its normal job. No help is shown if the lesson on screen
already explains that thing.

## The illustrated guide ("?" in the bottom bar)

The guide has 12 entries in the order the game introduces them: merge, build, machines
and batches, trucks and coins, never stuck, Toy Press, upgrades, robots, power and fuel,
specials/crates/tools, advanced factory, and Rocket Plan.

- Each entry has a picture, two lines of text and **Show me**. Show me replays the
  lesson on the real board, or shows the picture alone if it cannot be done yet.
- Entries for buildings not yet built are silhouettes ("Unlocks with the Power Station").
- Learned entries get a ✓, and the header counts learned topics.
- A **Tutorial tips On/Off** switch and **The goal** (replays the intro) are at the bottom.

## Persistence and reset

All tutorial progress lives in the save (`state.tut = {done, shown, met, told, off, intro}`).
It replaces the loose localStorage keys (`pf13-intro`, `pf10-told`, `pf9-swapTip`,
`pf13-swapTip`, `pf13-rescueTip`, `pf9-tease-<seed>`).

- **Old bug fixed:** "Start over" used to keep those keys, so a new game never showed the
  intro and skipped tips. **New game** (and `?reset`) now clears the save, the older save
  keys and every legacy key. A fresh state has an empty `tut`, so every lesson and the Rocket
  Plan intro return.
- **Second fix:** the leaving page can no longer write the old board back during the reload,
  and an older-version save key can no longer resurrect the old factory.
- **Older saves:** an older save keeps playing. It gets a `tut` migrated from its stats.
  Anything the player has already done (merges, buildings, sales, robots) and the info
  lessons for buildings it is past are marked learned. Old `pf10-told` / `pf13-intro`
  flags are carried over once, then deleted.

## Defect found while testing: Workbench never placed on a full board

A learner run filled the board before the Toy Workshop finished. The Workbench (and in some
seeds the Toy Press) never landed, so a robot could never be assembled. This bug existed in
v0.14. `ensureFixtures` (core, run after every action) now places a missing press or bench
at the first free cell. The board shows it with a "Workbench!" / "Toy Press!" burst. A
regression test in `tests/pf15-coach.test.mjs` covers it.

## Results (scripts only, no human test)

**No human playtest was done for v0.15.** These numbers come from scripts. They show that
the flow is not blocked, not that it is fun or understood.

- `tests/pf15-coach.test.mjs`: journeys for 3 seeds through to the Warehouse. Every shown lesson
  is learned. Merge comes first and build comes before truck. Random play never
  produces a broken card.
- `tests/pf5-browser.cjs` covers iPhone 13 touch, 320×568, desktop mouse and the offline file.
  It checks the card, its highlights, that the card never covers its own target, that taps pass
  through, confirmations, the guide, migration, the skip button and that restart resets everything.
- `tools/pf15-learner.cjs` plays the real UI on an iPhone 13. It uses only visible cues
  (wants, ready bubbles, pips, goal icons) and only for mechanics whose card it has seen.

| | follow (seed 21) | alone (seed 4) |
|---|---|---|
| Toy Workshop | move 58 | move 13 |
| Workbench | move 65 | move 13 |
| First robot | move 77 | move 69 |
| Power Station | move 91 | move 34 |
| Robot Line | move 161 | move 160 |
| Machine Shop | move 224 | move 185 |
| Warehouse | move 266 | move 378 |
| Moves following highlights / own | 10 / 574 | 0 / 631 |
| Longest idle stretch | 5 checks | 5 checks |

In the "follow" run, the learner follows highlights only until the first robot. After that it
plays alone for about 570 moves, through the Power Station and the advanced machines, without
getting stuck. Neither run reached the Rocket Tower within 10 minutes. Wall-clock minutes
from the container were unreliable, so move counts are reported instead.

## Known weaknesses

- Cards sit over the top or bottom board rows, so they can briefly hide non-target cells.
- The guide's text is dense on a 320px-wide screen.
- The one-time upgrade-info toast can appear right after the upgrade lesson's confirmation.
- The snooze rule (hide after 8 moves, skip after 2 snoozes) is a guess. It needs tuning
  with real players.
- Scripted learners cannot show whether people understand *why* something matters. A short human
  session (first 10 minutes, think-aloud) is the next step.

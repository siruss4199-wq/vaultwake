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

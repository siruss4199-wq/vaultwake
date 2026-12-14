# Pocket Foundry v0.16.0: task guidance

v0.15.0 (`5e8911e`) is the base.

**Owner feedback (human playtest):** "The tutorials still do not teach the player how to
complete tasks." The build and truck lessons appeared only once the parts were already
on the board, so they taught delivery but not how to make what a task needs.

Gameplay rules, economy, art and visual identity are unchanged. There are no new
currencies, energy or waiting.

## The problem in v0.15

- **Build and truck lessons came too late.** The `build` lesson started when
  `siteCells(s).length > 0` and the `truck` lesson when an order was complete on the board.
  A player who did not know how to make a Brass Gear never saw a lesson before it existed.
- **Only one step at a time.** The goal chip and the hand showed the next move, but never
  the whole chain (producer, every level, the goal) or the press recipe.
- **No target was marked.** Nothing on the board said "this one is done, keep it", so players
  merged past the level they needed. v0.14 had already listed this as a known weakness.

## What v0.16 adds

### `v5/task.mjs`: the pure engine

- **Objectives**, in the order the game ranks them: the next building's contract, then the
  robot on the Workbench, then each truck order (trucks are optional).
- **Part status:** each part an objective needs is *delivered*, *ready on the board* or *to make*.
  On the Workbench, a golden part fits up to two levels early, the same rule as the bench uses.
- **Recipe:**
  - For a metal, wood or power part: the producer, then every level from what that producer
    makes up to the goal.
  - For a toy: the Toy Press recipe. The input level is the toy level minus the press bonus
    (powered +1, Toy Line +1), and the chains of both inputs are shown.
- **Next step:** the one move toward finishing the objective, read from the board every
  time. Nothing is stored, so out-of-order play is handled. The possible steps:
  - deliver what is ready: tap the pin, drop it on the Workbench, or tap the truck once the whole order is there;
  - otherwise merge the highest pair below the goal (every such merge is progress, none overshoots);
  - for a toy: put the input part in the press, or work up that input's chain;
  - open a gift crate (in the very first task only once the machine is empty);
  - tap the producer;
  - when the producer is empty: refuel it, take the free emergency batch, or refill it;
  - on a full board: make room.
- **Parts held for the plan:** a truck task never spends a part the building or the robot is holding.
- **`overMerge`:** a merge that would use up a part something still needs, to make a bigger
  part that nothing needs (including any larger level of that line).
- **`FIRST`:** the three tasks the tutorial walks through, once each: the first building,
  the first robot and the first truck order. For the first truck, an order that still needs
  making is preferred, so the whole order is taught. Each is skipped if the player already did it.

### UI (`v5/game.mjs`)

- **Task sheet.** It opens from:
  - a tap on the top bar;
  - a tap on the pin when nothing is ready;
  - a tap on a truck ticket that is not complete;
  - a tap on the Workbench.

  Each part gets a row with its name, a status tag (✓ Delivered / Ready / To make) and its
  chain as pictures. Each picture has a ×n badge (how many are on the board) and a GOAL tag.
  Toy rows show `metal + wood → press = toy` with both input chains under it and one line:
  "Level 3 metal + level 3 wood, +1 powered. Toy level = the lower part". Parts that cannot be
  made yet say what unlocks them. Each row has **Guide me** (or **Deliver** when ready).
  Site sheets also have a Rocket Plan button.
- **Guided task card.** It reuses the coach card, so there is no new modal. It shows:
  - the job and its progress ("BUILD: TOY WORKSHOP 1/2");
  - the chain the current step works on, with that step's picture glowing;
  - the step in one line ("Merge two Bolts");
  - the first time only, the line its lesson teaches ("Two the same make one part a level higher");
  - the goal ("Goal: Brass Gear for the Toy Workshop").

  On the board:
  - the step's source and destination glow, and a hand shows the move;
  - every part of that chain is ringed in amber;
  - a part already at the goal level is ringed in green: keep it.

  Feedback:
  - each completed step shows a check and a ring;
  - each delivered part gets a green confirmation ("Delivered! 1 more part");
  - the finished job gets a bigger one ("Toy Workshop built! Next goal: Power Station").

  The ✕ closes the card. If the player ignores it for 12 moves it steps aside; the top bar always has it again.
- **Lessons inside tasks.** While a task runs, the lessons its steps teach (merge, make,
  build, press, bench, truck, refill, rescue, fuel, gift, bin) come inside the task card, not
  as separate cards. Short "good to know" cards (power, powered press, the plan) may still
  appear for six seconds.
- **Over-merge guard.** Merging away a needed part shakes, rings both parts orange and says
  "KEEP IT: THE POWER STATION NEEDS IT. Drop again to merge anyway". A second drop within
  six seconds merges. Players are never blocked.
- **Tapping a part** says what it is on its way to: "FOR THE TOY WORKSHOP · Merge to level 3:
  Brass Gear", "Level 3, then press: Rubber Duck", or "READY · KEEP IT".
- **The top bar** marks a part that is ready on the board with an amber dot. Delivered parts
  keep their green check.
- **Guide.** The "?" guide has a new entry, "How to make a part", which opens the task sheet.
- **Tutorials off.** The three walk-throughs are part of the tutorial: "I know how to play"
  and the tips switch turn them off. The sheet and Guide me always work.

## Results (scripts only, no human test)

**No human playtest was done for v0.16.** Every number below comes from a script.

The results section is appended after the runs.

# Pocket Foundry v0.14.0: a handcrafted opening

Based on v0.13.0 (`0b8198a`). The visual identity, economy rules, currencies and systems are unchanged.

## The owner's playtest of v0.13

- The opening is weak and repetitive.
- It feels like completing the same task again and again.
- Construction does not happen naturally during play.

## Audit of the v0.13 opening (the code as it was)

- **A thin start.** One producer (Toolbox), one truck wanting a Bolt, an empty board, 0 coins.
- **Construction locked behind a sale.** `build()` refused with `sellFirst` until the first sale, and the pin was hidden (`s-fresh`) until then.
- **Lessons were a sales tutorial.** The order was: make a pair, merge, put the Bolt in the Toolbox, make another, *sell it*, refill. The hint hand pointed at a ready truck first. `nextAction()` put `sell` above everything.
- **The result was repetition.** The first minute and a half was the same Toolbox → Bolt → truck loop, and the building was something you came back to afterwards.

## The new opening (first three minutes)

### Start state: a workshop already in use

- Both producers are on the floor: the Toolbox and the Sawmill.
- Two Planks sit either side of the centre.
- Two Hex Nuts sit below.
- Three sealed crates (a Bolt, a Plank Bundle, a Plank) open as you merge beside them.
- The player starts with 15 coins.
- The truck is optional, and nothing on the board fills it yet.

### The arc (each step is a different action)

1. **Merge the two Planks.** This opens a sealed crate, and the Plank Bundle gets a marigold site badge. The pin over the lot is in view from the first second and turns green.
2. **Tap the pin.** The Workshop frame goes up, the crew leaves a gift, and the van arrives as a second, optional customer.
3. **Make Twin Gears:**
   - merge the two Nuts;
   - tap the Toolbox for a pair;
   - merge those;
   - merge the two Bolts.
4. **Tap the pin again.** The Toy Workshop is built. The Toy Press, a Bolt, a Plank Bundle and the robot Workbench fly onto the floor.
5. **Feed the press.** The Bolt and Plank Bundle make a Spinning Top. This is the first toy, and it is the Pup's part.
6. **Fill the Workbench.** The Spinning Top plus Twin Gears assemble the Clockwork Pup. It runs a machine after every sale, so automation is visible.

### Rules behind the arc

- **No sale required.** The `sellFirst` guard is removed. The build pin is never hidden.
- **Construction first in the hint line.** `nextAction()` order: deliver to the site → Workbench → a merge or press load the building or robot needs → open a gift crate → sell **spare** parts → other merges → tap a producer → refill.
- **A sale is suggested only for a spare part.** It is never suggested for a part the building or robot still needs, so the hint never pulls the player into the repeat-sale loop.
- **The goal chip teaches by doing.** Examples: "Merge: a Plank Bundle for the site", "Tap the pin: start building", "Feed the press: a toy for the robot".
  - There is no sales lesson.
  - Machine upgrades (drop a Bolt on the Toolbox) are no longer a forced lesson. The glowing badge and its one-time explanation appear after the Workshop.
- **The pin is never under the goal chip** (it used to overlap it on phones).
- **Parts the site takes wear a marigold badge.** Parts the Workbench takes keep their blue badge.

### Save compatibility

- Existing saves load unchanged.
- An old save with no Sawmill still gets it when the Workshop frame goes up.

## Evidence (scripts and bots, not people)

### Core rules, hint line followed exactly

From the core test "the opening plays out", the sequence is: merge → build (frame) → … → Workshop → press → Workbench → Pup, all without a sale. The tests allow at most one spare-part sale before the Workshop.

### Efficient bot (`node tools/pf5-pacing.mjs`, 8 seeds)

| Milestone | Time |
|---|---|
| Workshop frame | 0.4 min |
| Toy Workshop | 1.0–1.4 min |
| First robot | 1.9–4.3 min |
| Rocket | 20–33 min |

### Careless model (`node tools/pf5-careless.mjs 5`, 10 seeds)

| | Hint followed 35% of the time | Hints ignored |
|---|---|---|
| Workshop | 0.4–1.3 min | 0.7–3.2 min (one run never built it in 5 minutes) |
| First robot | 1.5–4.7 min | 3 of 10 runs within 5 minutes |
| Refills refused for coins | 0 | 0 |

### Real UI on an iPhone 13 viewport (`tools/pf5-opening-ui.cjs`, touch taps, real animations)

- **Two scripted personas:**
  - a *follower* does what the hint shows;
  - a *wanderer* taps random cells, merges any pair, pokes trucks and the pin, and follows the hint one time in four.
- **Times are wall-clock for scripted taps** (no reading or thinking). A human will be several times slower; the order of events is what matters.

| Persona | Frame | Workshop | Robot |
|---|---|---|---|
| Follower | about 1.4 s | 7–12 s | 28–57 s |
| Wanderer | 4–7 s | 12–42 s | 50–155 s |

There were no page errors.

## Honest critique

- **No human has played v0.14.** The real times will be longer, and whether it *feels* varied needs the owner's next playtest.
- **Wrong merges can overshoot.** A player who merges the Plank Bundle into a Crate, or the Twin Gears into a Gearbox, loses the exact part the contract needs. The opening crates and the producers make up for it, but it costs time. One "hints ignored" run never built the Workshop in 5 minutes.
- **Gift crates arrive fast** (frame, level-ups, robot). The hint line now suggests opening them, but the floor can still feel busy around minute 2.
- **The scripted personas are fast and literal.** They cannot judge whether the intro card, the badges and the chip text are read and understood.
- **Robots slow the bot's rocket.** Robot parts compete with building parts, so the assembly mode finishes later than the no-robot mode in the bot model. This was already true in v0.13.

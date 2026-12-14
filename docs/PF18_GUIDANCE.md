# Pocket Foundry v0.18.0 — Unified Gameplay UX

Built on v0.17.0 (`d30aec1`). There are no new mechanics, currencies or buildings, and the economy, automation, progression and art are unchanged. Saves load as they are, because v0.18 changes no state fields.

## The problem

The owner's v0.17 playtest showed the Workshop ready to finish and two truck orders ready to deliver. At that moment the tutorial card told the player to spend 20 coins refilling a machine.

The screenshot attachment did not reach this session. The scenario was rebuilt from the description as `tests/fixtures/pf18-scenarios.cjs` → `playtest`. Loaded into live v0.17, that save gives the same contradiction: the card says "Tap the empty machine to refill it. A full batch costs 20 coins" while the goal chip says "Finish". See `docs/pf18/before-after.jpg`.

**Root cause.** Four systems each decided independently what to tell the player:

1. `coach.mjs` `K.pick`: lessons triggered by board state ("an empty machine exists → teach refill").
2. `task.mjs` first walk-throughs: first building, robot and truck.
3. The active task card (`nextStep`).
4. The idle hint (`C.nextAction`), the goal chip and badges.

None of them knew what the others were saying, and none of them checked whether its advice served the current objective.

## The fix: `v5/guide.mjs`

One pure function, `decide(state, {task, ui, hold})`, now chooses the single instruction shown on screen. The card, hint hand, highlights, badges and goal chip all read from it.

Priority order:

1. **The player's explicitly chosen task** (from the task sheet). It is never overridden.
2. **A building that can be finished now** (`siteReady`) → "Tap the pin: finish the X".
3. **A Workbench part that can be delivered now.**
4. A task that is already running continues.
5. The first walk-throughs (first building, robot and truck).
6. **A lesson only if it agrees with the plan.** `agrees()` applies these rules:
   - a refill lesson only when the plan's next step is that refill;
   - make/fuel lessons only for the planned machine;
   - truck lessons only for an order that uses no plan part;
   - upgrade and press lessons never consume a part the building or robot needs;
   - a merge lesson never triggers the over-merge warning.
7. The plan's next step as a quiet hint, with no card.
8. A spare truck order as a hint.
9. Nothing. The player explores freely.

**The plan** (`planKey`/`planStep`) is the current building. If that building can only wait or ask for a paid refill while the Workbench robot has a free step, the robot becomes the plan. In `task.mjs`, a paid refill is held back while any other need has a free step.

**Lessons are suspended, not lost.** If a lesson is skipped because it disagrees with the plan, it comes back when it agrees (tested). If the player dismisses or ignores an automatic task, it is not offered again for 15 moves.

## UI changes

- **Guide card:** about half the size of the v0.17 task card. The kind pill (BUILD orange, ROBOT blue, TRUCK teal) is followed by the name and progress, then a single instruction. The chain row is dropped when the instruction is a delivery, and so is the "for X" line when it repeats the goal. A narrow-screen layout applies at 360 px and below. On 320×568 the card covers under 14% of the screen (browser test).
- **Inspect vs deliver:**
  - Tapping the goal chip or the building pin opens the task sheet and never builds. The green **Finish/Deliver** pill on the chip builds.
  - Tapping a truck that is not ready opens its sheet, with no error buzz. Dragging an item that doesn't fit still gives the error.
  - The sheet's **Deliver** button now actually delivers. In v0.17 it only started guidance.
- **Requirement kinds:** the sheet labels each requirement BUILDING / ROBOT / TRUCK ORDER · OPTIONAL. Board badges use a hammer for building parts, a robot for robot parts and a truck for orders. Each part shows one badge only, in the order building > robot > truck. A truck badge is never shown on a part the plan needs.
- **Machines:**
  - The level reads `Lv2`.
  - The upgrade bubble appears only when a board part fits and the plan doesn't need it.
  - The automatic upgrade toast no longer appears over a card.
  - An empty machine is a neutral teal. It turns marigold with a pulse only when the plan's next step is refilling it.
- **Highlights:**
  - Chain rings are removed.
  - The target is a quiet inset ring.
  - There is at most one hand at a time, and none for refill.
- **Notes** (short info cards) wait while the card asks for a delivery.
- The goal chip always lists the contract parts, with ready ones ticked.

## Usability audit

`tools/pf18-audit.mjs` plays the whole game (fresh start → 6 buildings → rocket → launches) for 90 minutes on seeds 21, 4 and 77. At every state it records what v0.17's sources would have said and what the v0.18 guide says, and classifies conflicts. The bot follows the guide but sometimes plays on its own, and sometimes picks a truck task explicitly.

| Conflict at the same state | v0.17 | v0.18 |
|---|---|---|
| readyBuild: building ready but something else is asked | 165 | 0 |
| needlessPay: paid refill while free progress exists | 49 | 0 |
| usesPlan: lesson asks to consume a part the plan needs (mostly upgrade) | 389 | 0 |
| offPlanMake: make at a machine the plan doesn't need | 5 | 0 |
| planSale: truck walk-through sells a plan part | 2 | 0 |
| overMerge: guide says merge, guard says "keep it" | 7 | 0 |
| States with a doable step but no instruction | – | 0 |

6,446 states were sampled. Every run reached the rocket in 18–23 minutes and made 14–18 launches in 90 minutes. Data: `docs/pf18/audit-90min.json`.

`tools/pf18-ui-audit.cjs` loads 36 checkpoints from those runs into the real page (iPhone 13). It measures the card text and size, the number of asks, hands and hints, and whether anything covers the target. It flagged no state with two asks, a hand pointing away from the card, or a ready building ignored. Mid and late game mostly shows no card, with 1–2 hint cells. Delivery cards cover 7.7% of the screen. Screens: `docs/pf18/late-game.jpg`.

### Issues found and fixed

1. A refill lesson overrode a ready building (the owner's screenshot).
2. A refill lesson appeared while the Workbench had free work.
3. The upgrade lesson asked the player to drop a part the building needed.
4. The over-merge "KEEP IT" warning contradicted the guide's merge toward a needed toy through the Toy Press.
5. The first-truck walk-through sold a part the building needed.
6. Tapping the goal chip delivered immediately, so inspecting wasn't possible.
7. The sheet's Deliver button only started guidance.
8. An error buzz played when inspecting a truck or the pin.
9. Badges were cluttered: one part could carry two badges, and truck badges appeared on building parts.
10. Upgrade bubbles were always on.
11. Every empty machine had a loud orange refill pill.
12. Chain rings lit up half the board.
13. Notes interrupted delivery cards.
14. The automatic upgrade toast appeared during tasks.
15. The task card covered 17.5% of an iPhone screen; it is now 7.7–15%.

## Tests

- `tests/pf18-guide.test.mjs` (7 tests, in CI):
  - the exact screenshot scenario: `K.pick` still wants refill, but `decide` says finish the Toy Workshop and `agrees` rejects refill;
  - a deferred lesson comes back;
  - an explicit task beats a ready building, an automatic task doesn't;
  - bench first when no building is ready;
  - no sale or upgrade of plan parts;
  - the press-input over-merge case;
  - a 40-minute whole-game audit with zero v0.18 conflicts.
- `tests/pf18-browser.cjs` (iPhone 13, 320×568, desktop mouse; in CI):
  - Screenshot scenario: the card says finish, with no refill text or highlight, at most one hand, and the card under 14%.
  - The chip and pin inspect without building; a truck tap inspects without spending coins.
  - The Finish pill builds, and no refill appears for 6 s afterwards.
  - The sheet's Deliver delivers.
  - The Robot Line is ready first.
  - A chosen truck task is kept over a ready building.
  - No page errors.
- The existing pf5/pf17 browser tests were updated for the chip-inspect change. All core and browser suites pass.

## Honest critique

- **All evidence comes from bots and scripts. No human played v0.18.** Zero conflicts means the rules hold in the states the bot reached. It does not show that players feel guided, or that the game is fun.
- The owner's screenshot never arrived. The scenario was reconstructed from the description and may differ in detail.
- The bot plays in a guide-friendly way. A real player who hoards items or fills the board may hit states the audit didn't sample.
- `forWhat` still counts a Brass Gear as a building part when a higher gear already covers the need. That hides a truck badge that could be shown. It is harmless but conservative.
- The opening "Merge two Planks" card is still 15.1% of the iPhone 13 screen, because it carries the chain. Rerun on the final build: no flags in 36 states (`tools/pf18-ui-audit.cjs`).
- With guidance quieter, the mid game often shows no card. That is intended, so the player can explore, but a human test should check that players don't feel lost.

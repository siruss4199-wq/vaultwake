# Pocket Foundry v0.17: Long-Term Gameplay & Factory Automation

Status: playable build `0.17.0`, deployed to the test URL. All numbers below come from scripts (`tools/pf17-sim.mjs`) and automated tests. **No human playtest has been done.** Bot completion times are not evidence of human engagement.

## 1. Research: transferable principles (no mechanics or art copied)

| Source | Principle we took |
|---|---|
| [Travel Town deconstruction (PocketGamer.biz)](https://www.pocketgamer.biz/deconstructing-magmatic-games-travel-town), [Naavik on Travel Town](https://naavik.co/digest/why-travel-town-is-dominating-mobile-merge/) | New production chains open as buildings are built, so a building is a tool as well as a reward. *Not taken:* the energy gate. |
| [Deconstructor of Fun: Merge-2 vs Match-3](https://www.deconstructoroffun.com/blog/does-merge-2-monetize-better-than-match-3) | Merge games thin out at high levels: quests become scarce and the board clogs. Board congestion is the main thing to design against. |
| [Emergence genre analysis (factory games)](https://leafwing-studios.github.io/Emergence/high-level/genre-analysis.html) | Automate what you have already done by hand. The tension between "treadmill" and "tech" must be kept low. |
| [shapez (Steam)](https://store.steampowered.com/app/1318690), [shapez 2 1.0 (PC Gamer)](https://www.pcgamer.com/games/strategy/shapez-2-leaves-early-access-with-a-new-game-mode-all-about-building-massive-factories-this-isnt-just-a-game-is-finished-release/) | Requests unlock upgrades. There are no timers. After the levels end, generated requirements keep players optimizing their lines. |
| Merge Mansion, Merge Mayor, Idle Factory Tycoon (genre knowledge, no new source) | Clear current, next and long goals. Idle income while away, with a cap. Simple upgrade levels with visible payoff. |

## 2. Audit of v0.16: where repetition starts and why players stop

1. **Rocket wall.** The final Toy Rocket needs toy7 + power6. With manual merging only, the bot reached it at 49–54 minutes in 2 of 3 seeds. In seed 21 it never did, and that run spent 22 manual actions/min on low-tier pairs.
2. **Nothing after the rocket.** The game simply ended.
3. **Coins have no sink.** In design A, coins rose to ~2,200 at 60 minutes with nothing to buy.
4. **Robots were cosmetic perks.** In guided play they were rarely built, and they never reduced work.
5. **Gift crates and the Workbench golden slot** sent guidance into a loop. This was a v0.16 bug and is now fixed with a "golden" step.

## 3. Designs compared (60-minute bot, seeds 21, 4 and 77)

- **A:** v0.16 as shipped.
- **B:** robot lines drop parts onto the board.
- **C:** robot lines fill **Storage**, with **Auto** targets and **Dispatch** (lines follow what is needed).
- **D:** Storage, with the player setting fixed levels.

The bot charges 2 s per tap, 3 s per drag and 4 s per manage step. It manages once a minute. Values are averages of 3 seeds. Full data is in `docs/pf17/sim-60min.json`.

| min | A built / milestones | B built / launches / board | C built / launches / robot share | D built / launches / robot share |
|---|---|---|---|---|
| 1 | 1 / 1 | 1 / 0 / 9 | 1 / 0 / 0% | 1 / 0 / 0% |
| 3 | 2.7 / 2.7 | 2.7 / 0 / 9 | 2.7 / 0 / 0% | 2.7 / 0 / 0% |
| 5 | 3 / 4.3 | 3 / 0 / 11 | 3 / 0 / 36% | 3 / 0 / 36% |
| 10 | 3.7 / 6 | 4.3 / 0 / 22 | 4.3 / 0 / 63% | 4.3 / 0 / 63% |
| 20 | 4 / 7.3 | 5 / 0 / 40 | 5 / 0 / 66% | 5 / 0 / 79% |
| 30 | 5 / 8.3 | 5.7 / 0.7 / 49 | 5.3 / 0 / 75% | 5.7 / 1.7 / 84% |
| 60 | 5.7 / 13.3 | 5.7 / 2.7 / **63 (full)** | 6 / 8 / 89% | 6 / 10.3 / 93% |

| | A | B | C | D |
|---|---|---|---|---|
| Rocket (per seed) | –, 54.5, 49.0 | 27.5, –, 26.6 | 30.4, 29.4, 31.6 | 36.1, 20.4, 27.6 |
| Milestones at 60 min | 13 | 17 | 35 | 35 |
| Milestones in min 30–60 | 4–6 | 0–6 | 18–24 | 15–24 |
| Bot decisions (line/job changes) | 0 | 11–18 | 26–34 | 45–94 |
| Board fill at 60 min (of 63) | 37 | **63, congested** | 39 | 42 |
| Coins at 60 min | 2,235 (idle) | 373 | 913 | 1,519 |
| Stuck waits | 0 | 0 | 0 | 0 |

**Robot payback** is the robot's cost divided by the value of parts its line made, measured in minutes (C, by seed):
- Pup 0.1–0.7
- Sorter 0.9–2.1
- Courier 6.6–10.6
- Lucky 8–34
- Titan 8.5–13.5

The Crane worked on Dispatch, so its value is shipped orders, not parts made. That is why its parts-based number is not meaningful. In D, where the Crane runs a line, it paid back in 3–8 minutes.

**Repetitive actions per minute** stay at 20–23 in every design, because the bot always acts. The meaningful figure is **manual actions per milestone**: A ~100, C ~37, D ~31. Automation removes the low-tier grind, and the hands move on to higher-tier merges and decisions.

**Decision.** B is rejected because it clutters the board, the exact problem the Deconstructor of Fun analysis warns about. C and D use the same rules and differ only in a player choice: Auto, or a fixed level. Both ship. Auto is the easy default. Fixed levels reward players who want to optimize: in the sims D gets more launches, but takes about twice as many decisions.

## 4. What shipped

**Stages.** Each stage is announced with a card and shown as "Stage n/4" in the Factory.

| Stage | Unlocked by | What changes for the player |
|---|---|---|
| 1. Manual Workshop | start | Everything is merged by hand (v0.16 guidance). |
| 2. Semi-Automated Factory | Robot Line | Robots take a job on the Metal, Wood, Power or Toy line. Parts go to **Storage**, not the board. Line level up to 3, speed up to Lv 2. |
| 3. Smart Factory | Machine Shop | **Auto** level: lines make what the plan needs and rest otherwise. **Dispatch** job: ships any order Storage can fill. Up to level 4, speed up to Lv 3. |
| 4. Industrial Expansion | Warehouse, then Rocket | Storage holds 10 per line. Up to level 5–6, speed up to Lv 5. **Rocket Launches** begin after the Rocket Tower. |

**Economy.**
- A line makes 1 starter part every 8 s × speed [1, 1.5, 2, 2.6, 3.2]. A level-L part costs 2^(L−1) starter units of time. A golden robot counts as 1.5 workers.
- Line speed upgrades cost 90 / 240 / 520 / 1000 coins. Together with robots, this is the long-term coin sink.
- Storage holds 6 per line (10 with the Warehouse), +3 per Storage perk.
- Away time is capped at 4 hours. Lines keep producing while the player is away, and a "While you were away" card shows the result. There is no energy and no waiting gate: everything can still be done by hand.

**After the rocket.** Rocket Launch n:
- needs 3–8 toys and parts from cycling chains, with level-7 pieces from launch 2;
- pays 150 + 60n coins;
- offers a choice of 3 upgrades: line speed, storage, truck pay or rush shipping, each up to 5 levels.

When upgrades are maxed, launches still pay coins and count as milestones. Earlier buildings and robots keep their full value, because launches are built from the same lines.

**Manual merging stays relevant.**
- Lines stop at the stage cap (3, 4, 5 or 6), so top-tier toys and every golden part still come from the player's merges.
- Players can drag any board part onto the Factory button to stash it.
- Storage parts fly to the site, the truck or the Workbench with one tap.

**Guidance (v0.16, extended).**
- The task sheet shows a hint for each needed part, for example "Metal line: is making level 4".
- A "take X out of Storage" step comes before merging smaller pairs.
- A new lesson ("Tap Factory: robots run lines") and a help-guide entry explain the factory.

## 5. Tests

- **Core suites:** pf5-core 48, pf2-core 35, dispatch-core 7, v4-simulation 2, pf15-coach 9, pf16-task 9, pf17-factory 10. All pass.
- **`tests/pf17-browser.cjs`:** runs on iPhone 13, 320×568 and desktop mouse. It covers the stage card, the Factory sheet, assigning a job, the level cap, line production, Workbench from Storage, the away card, launch + upgrade pick, the next launch task, the sheet fitting the screen, and drag-stash with the mouse.
- **`tests/pf5-browser.cjs`:** the regression suite for all four setups.
- **Old saves:** saves load through `validate()`. A missing `lines` or `store` is added fresh, and robots get no job until the player assigns one.

## 6. Critique

- **Every number here is bot behaviour.** The targets (10+ minute average session, 60–90 minute sessions, multi-day return) are **unverified**. Getting evidence needs real players: about 10 or more, ideally with the existing playtest export. Measure session length, the first-Factory-open rate, and whether launches feel like content or a chore.
- **The pacing assumes the bot's speed.** A human who stops to look around reaches the Rocket later. That moves launches past minute 30 for many players. Meanwhile minutes 10–30 rely on stage cards and robots more than on new toys.
- **Launches are generated requests.** That is the shapez freeplay principle. They could still feel samey after about 10. Cheap next steps:
  - named contracts with their own art;
  - a weekly special contract.
- **The Factory sheet is long on a 320 px phone,** around two screens at the Industrial stage. It scrolls and was checked, but it is the most "management" screen in the game.
- **Auto gets fewer launches than fixed levels** in the sims (8 vs 10 at 60 minutes), because it rests lines when nothing is needed. This is acceptable for a casual default, but Auto could pre-make the next launch's parts.
- **The 4-hour away cap and the storage caps are guesses.** They exist so that returning is rewarded without making active play pointless.

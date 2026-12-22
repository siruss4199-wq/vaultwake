# Pocket Foundry 1.0: product gap audit

Starting point: v0.26.1 Variant B, commit `2acca02`. Branch: `pf-commercial-release`.

**Evidence.** Code read in full; simulations of the real core (4 strategies x 4 seeds x 90 min); screens at
25 and 55 minutes. The only human evidence is the owner's own session on v0.25 P1: it was hard to understand what
is happening, what to do and how the systems fit together. Simulations describe what the rules allow. They say
nothing about whether people enjoy the game.

## Baseline at 90 minutes (simulated medians)

| Strategy | Rocket at | Identical launches after it | Coins earned | Coins unspent |
|---|---|---|---|---|
| casual | 33 min | 18 | 16.5k | 8.6k |
| builder | 21 min | 21 | 10.6k | 2.5k |
| orders | 25 min | 24 | 29.8k | 21.2k |
| automation | 24 min | 24 | 21.4k | 12.6k |

## Gaps

| # | Gap | Evidence | Decision for 1.0 |
|---|---|---|---|
| 1 | Coins lose their purpose | The only real sink is line speed (7,400 in total, bought out by ~35 min) | Building levels, robot tune-ups and landmarks all cost coins |
| 2 | Buildings never change | No upgrade exists; a finished building is scenery | 3 levels each, visible on the street, last level is a choice of two |
| 3 | After the Rocket: one repeated task | 18-24 launches that differ only in quantity | A district: 6 landmarks, 7 kinds of job, player picks the order; then endless seasons |
| 4 | Too many small systems | Refills, rescue batches, fuel, robot arm, iron crates, wrenches, trades, line speeds, line levels, 4 perks, golden robot editions | Removed. One rule: parts build, coins upgrade |
| 5 | Robots are hard to value | Work is hidden in a sheet of sliders; "Auto" plus manual levels | Lines always follow the plan; robots have levels; a robot's card says what it makes and who it is for |
| 6 | Storage management | Per-line caps, take-out, stash, levels, speeds in one long sheet | One shelf; robots only make what is needed |
| 7 | Iron-crate card never leaves | Seen at 25 and at 55 minutes in the screens | Iron crates removed |
| 8 | Specialisation is missing | No lasting decision between building 1 and the Rocket | Level 3 of each building is a choice, and can be changed for coins |
| 9 | Settings are scattered | Three dock buttons: sound, help, restart | One settings sheet |
| 10 | No long-term goals besides the plan | Only the parts collection | Milestones, paid in coins |
| 11 | Saves are split by variant | `v9-cxb` does not import v9/v8/v7 | One 1.0 save that imports all of them |
| 12 | Street hides overflow | "making" bubble cut at the left edge on desktop | Keep bubbles inside the frame |

## Kept

The 7x9 bench, merge chains, Toy Press, Workbench robots, trucks, exact-part building contracts, the three-stage
Rocket, gift crates, golden parts, the responsive layouts, the art direction and Variant B's visible links.

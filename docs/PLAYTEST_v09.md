# Toy Factory v0.9.0: uncoached playtest kit

## Goal

Find out with **real players**:

1. Do the robot companions create attachment?
2. Does the early first robot keep people playing through minutes 10–30?
3. Do players understand and use the free truck swap?
4. Is the music welcome?

No results are recorded in this file. Do not fill it in from the pacing model.

## Groups

| Group | Players | Address suffix (first open) |
|---|---|---|
| A: early robot (default) | 5–7 | `?playtest&reset` |
| B: late robot (v0.8 timing) | 3–4 | `?playtest&reset&bot1=late` |
| Optional C: robot from the start | 1–2 | `?playtest&reset&bot1=start` |

- Alternate the groups in order of arrival, and write the group on the sheet.
- The book's playtest buttons can also start a new factory with any variant.

## Setup (5 minutes, per player)

1. Use the single offline file `Pocket_Foundry_ToyFactory_v0.9.0.html` on the player's own phone, or serve `v5/index.html` locally.
2. Add the group's suffix the first time.
3. Sound on at about half volume, portrait. Leave the music on, and note it if the player turns it off.
4. Sessions can last up to **40 minutes**.
5. All data stays on the phone until you export it.

## Script (say exactly this, then stay quiet)

> "This is an early game. Please play it the way you would on your own, for as long as you want,
> up to 40 minutes. Think out loud if you like. I can't answer questions while you play. Tell me
> when you would normally stop."

Do **not** explain the robots, the Workbench, the ↻ swap, island zoom or the sound button. If a player is stuck for more than 2 minutes and asks, say only: "What would you try?" Note this as an **assist**.

## Observation sheet (one per player)

| Field | Notes |
|---|---|
| Player id / age range / plays merge games? (never / sometimes / daily) | |
| Device, screen width, group | |
| Grey Pup on the island: noticed? tapped? (time, quote) | |
| "Blueprint found" card: read it, or skipped it at once? | |
| Did they mention wanting the robot before the Workbench arrived? (quote) | |
| Workbench: how did they work out what to put in? (ring / glow / blue dots / card / by accident) | |
| Assembly event: reaction (smile / sound / "aww" / skipped) | |
| Tapped a robot on the island? Which one, how often? Read the line? | |
| Noticed a robot doing its job (Pup fetching, Courier flying, Titan stomping…)? | |
| Tapped the island to zoom? On purpose or by accident? | |
| ↻ swap: noticed? used? understood the two taps? Any wrong swaps? | |
| Any order that still felt too long? (time + which) | |
| Minutes 10–30: bored, steady, or eager? (look-away, mindless tapping, "one more") | |
| Music: kept on, turned down or off? (time and comment) | |
| Narrow phone only: mis-taps on the island, unreadable text? | |
| Moments of delight (time + what) | |
| Moments of confusion or frustration (time + what) | |
| Assists given (time + what) | |
| When and why they stopped. Would they play again tomorrow? (their words) | |
| Ask after: "Which robot do you like most? What does it do?" (attachment and understanding) | |

## Export after the session

1. Tap the book → **Copy playtest data** (or **Save file**).
2. Save it as `playtest-<player>-<group>.json`.
3. Read the `summary` block first:

| Field | What it holds |
|---|---|
| `reached` | level, buildings, robots (`*` = golden) |
| `firstsActiveS` | active seconds to firsts: spawn, merge, delivery, `slot` (first Workbench part), buildings |
| `counts.botTap`, `counts.peek` | robot taps, island zooms |
| `counts.swap` | trucks swapped (events `swapOffered` and `swap` hold the wait in seconds and the old order) |
| `counts.blueprint` | Workbench card opened |
| events `tease`, `benchArrived`, `assembled`, `sound` | anticipation timing; the sound mode changes |
| `gapsOver20s`, `quietOver90s` | waiting, lost, or nothing to celebrate |

The session log also records `firstBot` and the starting sound mode. The telemetry key is `pf9-telemetry`; `?reset` clears it.

## What would change the design

| Signal (several players, not one) | Likely change |
|---|---|
| Group A stops no later than group B, and is no less bored in minutes 10–30 | the early robot is not the lever; go back to `late` and look elsewhere |
| Robots rarely tapped, and nobody can name a robot's job afterwards | larger robots by default, a short "robot parade" when one joins, fewer robots on screen |
| ↻ never used, yet long orders reported | show ↻ sooner (90 s), or explain it once with a hand hint |
| ↻ used very often (most orders) | orders are too hard: lower order tiers rather than encourage swapping |
| Music turned off by most | quieter mix or "Sounds only" by default |
| Island zoom triggered by accident while trying to play | only zoom on a long press, or with a small magnifier button |
| Players keep playing after the rocket and ask "what next" | consider prototyping the Harbour Toy Port (`docs/PF9_COMPANIONS.md` §8) |

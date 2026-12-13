# Toy Factory v0.8.0: uncoached playtest kit

## Goal

Find out with **real players** whether the robot Workbench (the `assembly` experiment) makes minutes 10–45 more enjoyable than the same game without it (`none`).

No results are recorded in this file yet. Do not fill it in from the pacing model.

## Groups

| Group | Players | Address suffix (first open) |
|---|---|---|
| A: robots (main) | 5–7 | `?playtest&reset` (assembly is the default) |
| Control | 2–3 | `?playtest&reset&exp=none` |
| Optional | 1–2 each | `&exp=tools` or `&exp=focus` |

Alternate the groups in order of arrival, and write the group on the sheet.

## Setup (5 minutes, per player)

1. Use the single offline file `Pocket_Foundry_ToyFactory_v0.8.0.html` on the player's own phone, or serve `v5/index.html` locally.
2. Add the group's suffix the first time.
3. Sound on, about half volume, portrait.
4. All data stays on the phone until you export it.
5. A longer session is wanted this time: up to **45 minutes**. The robots start at about minute 7 in the model and could be later for people.

## Script (say exactly this, then stay quiet)

> "This is an early game. Please play it the way you would on your own, for as long as you want,
> up to 45 minutes. Think out loud if you like. I can't answer questions while you play. Tell me
> when you would normally stop."

Do **not** explain the Workbench, robots, golden parts or perks. If a player is stuck for more than 2 minutes and asks, say only: "What would you try?" Note this as an **assist**.

## Observation sheet (one per player)

| Field | Notes |
|---|---|
| Player id / age range / plays merge games? (never / sometimes / daily) | |
| Device, screen width, group | |
| Workbench lands: noticed? Tapped it to read the card? (time) | |
| First part on the Workbench: how did they work it out? (blue dots / card / by accident) | |
| First robot card: reaction (smile / comment / skip at once)? Read the perk? | |
| Noticed the robot walking on the island? (ask after if unclear) | |
| Said or showed "I want the next robot"? (quote) | |
| Golden part: delivered it or saved it for a robot? Did they know the choice existed? | |
| Any order that felt impossible or too long? (time + which) | |
| Narrow phone only: could they read the order bubbles? Any mis-taps on the island? | |
| Moments of delight (time + what) | |
| Moments of confusion or frustration (time + what) | |
| Moments of boredom (look-away, sighing, mindless tapping) (time) | |
| Assists given (time + what) | |
| When and why they stopped. Would they play again tomorrow? (their words) | |
| Ask after: "Which robot do you like most? Why did you keep playing after the rocket (if you did)?" | |

## Export after the session

1. Tap **book** → **Copy playtest data** (or **Save file**).
2. Save it as `playtest-<player>-<group>.json`.
3. Read the `summary` block first:

| Field | What it holds |
|---|---|
| `reached` | level, buildings, `exp`, `robots` (`*` marks a golden robot), focus |
| `firstsActiveS` | active seconds to the first spawn, merge, delivery, toy, `slot` (first Workbench part), each frame and building |
| `perMinute` | taps, merges, deliveries, `slots` |
| `counts` | `blueprint` (card opened), `slot`, `fetch` (Pup), `blocked_full` |
| `gapsOver20s`, `quietOver90s` | waiting, lost, or nothing to celebrate |

The telemetry key is `pf8-telemetry`. `?reset` clears it.

## What would change the design

| Signal (several players, not one) | Likely change |
|---|---|
| Workbench not noticed for minutes, or `blueprint` count is 0 | a one-time arrival card ("Build your first robot!") and a hand hint from the first fitting part |
| Players fill it but skip the robot card at once | shorter card; let the robot walk out of the bench instead |
| Robot on the island unnoticed | bigger robots, or a "robot parade" moment when one joins |
| Robots group no better than control on boredom and quiet stretches | drop robots back to a collection only; revisit the tools experiment |
| Golden parts never saved for robots | show the golden shortcut on the part's toast ("fits the Workbench"), or remove the rule |
| People stop soon after the Rocket despite robots | Chapter 2 is needed sooner, or robot perks need to be stronger |
| Any order reported as impossible | log the order (export) and add the case to `reachable()` |

# Toy Factory v0.7.0 — uncoached playtest kit

Goal: find out whether **real players** enjoy minutes 1–30 without help: what they notice, where
they stall, and whether `pair` or `burst` producers feel better. No results are recorded in this
file yet. Do not fill it in from the pacing model.

## Setup (5 minutes, per player)

1. Use the single offline file `Pocket_Foundry_ToyFactory_v0.7.0.html` on the player's own phone
   (AirDrop / USB / any file share), or serve `v5/index.html` locally.
2. Open it with **`?playtest&reset`** added to the address the first time:
   `…/Pocket_Foundry_ToyFactory_v0.7.0.html?playtest&reset`
   - Half the players: default (pair). The other half: `?playtest&reset&spawn=burst`.
     Alternate in order of arrival; write the mode on the sheet.
3. Sound on and volume at about half. Portrait.
4. Nothing is sent anywhere. All data stays on the phone until you export it.

## Script (say exactly this, then stay quiet)

> "This is an early game. Please play it the way you would on your own, for as long as you want,
> up to 30 minutes. Think out loud if you like. I can't answer questions while you play. Tell me
> when you would normally stop."

Do **not** explain merging, the press, building, trucks or gifts. If the player is stuck for more
than 2 minutes and asks, say only: "What would you try?" Note it as an **assist**.

## Observation sheet (one per player)

| Field | Notes |
|---|---|
| Player id / age range / plays merge games? (never / sometimes / daily) | |
| Device and spawn mode (pair / burst) | |
| Time to first merge (s) | |
| First delivery: did they tap the truck bubble or drag onto it? | |
| Noticed the build sign without help? When? | |
| Understood the two steps (START frame → FINISH)? Quote: | |
| First toy from the press: how long, what confused them? | |
| Reaction to the first **special order** (golden truck): noticed? read the name? | |
| Reaction to the first **golden part**: noticed the shimmer? understood "pays double"? | |
| Big merge (tier 5+): visible reaction? (smile / comment / none) | |
| Opened the Collection book on their own? | |
| Moments of visible delight (time + what) | |
| Moments of confusion or frustration (time + what) | |
| Moments of boredom (phone look-away, sighing, fast mindless tapping) (time) | |
| Assists given (time + what) | |
| When and why they stopped. Would they play again tomorrow? (their words) | |
| Producer feel: "Did tapping the producers feel good or like a chore?" (ask after) | |

## Export after the session

1. Tap the **book** button (bottom bar) → **Copy playtest data** (or **Save file** if copy fails).
2. Paste it into a file named `playtest-<player>-<mode>.json`.
3. The `summary` block is the part to read first:
   - `reached`: level, buildings, discovered and golden counts, spawn mode
   - `firstsActiveS`: active seconds to first spawn, merge, delivery, toy, each frame and building
   - `perMinute`: taps, manual merges and deliveries per active minute (compare pair vs burst)
   - `counts.blocked_spent` / `counts.blocked_full`: refused producer taps (burst recharge, full board)
   - `gapsOver20s`, `longestGapS`: no input for 20 s or more (waiting or lost)
   - `quietOver90s`, `longestQuietS`: 90 s or more of active play with nothing celebrated
4. To reset for the next player, reopen with `?playtest&reset` (this also clears the telemetry).

## What would change the design

| Signal (several players, not one) | Likely change |
|---|---|
| Frames not understood, or players wait for the full price | label the first step "Start building", or show the scaffold before the first payment |
| Special orders ignored or seen as normal trucks | stronger arrival (camera nudge to the truck, one-line banner) |
| Golden parts unnoticed | bigger first-gold moment, a gold counter in the HUD |
| `burst` gets fewer taps/min and no complaints about recharging | make `burst` the default |
| `quietOver90s` > 2 per player in minutes 10–30 | shorten the Machine-to-Rocket costs, or more special orders |
| Long gaps right after the Toy Workshop | earlier press tutorial hand, toy order bubble pulse |
| Players stop before 15 minutes | do **not** build chapter 2 yet; fix the first 15 minutes first |

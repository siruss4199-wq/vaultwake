# Pocket Foundry v0.24: unassisted playtest protocol

Goal: learn whether **new players**, with **no help**, understand the game, keep playing, and want to come back.
This is the only way to answer the questions in `PF24_VALIDATION.md`. Bots and simulations cannot answer them.

Baseline build: v0.23 "Job Rack" desktop layout, unchanged (v0.24 adds only telemetry and the facilitator page).

## 1. One-page checklist (print this)

**Before each player**
- [ ] Player has never seen Pocket Foundry. Not a game developer. Ideally plays casual or browser games.
- [ ] The device is charged. Sound is on at a normal level. Notifications are off.
- [ ] Open `…/playtest.html`. Choose the frame (see section 2). Type a player code (P01, P02, …): **no names**.
- [ ] Press **Start new player**. The previous player's file must already be saved.
- [ ] Start a timer (phone stopwatch) when the player first sees the game.

**Say only this:** *"This is a new game. Play it the way you would if you found it on a games website. Stop whenever you'd normally stop. I can't answer questions while you play. Please think out loud if you can."*

**During play (do not help)**
- [ ] Do not point, explain, or answer. If asked: *"What do you think?"* or *"Do what you'd do at home."*
- [ ] Write down times and quotes on the observer sheet (section 4).
- [ ] If the player is completely stuck for **90 seconds** and says they would quit, note the time as **"would have quit"**, then you may give **one** neutral nudge ("Try anything you like"). Mark it. Never show the move.
- [ ] Let them stop when they want. The cap is 20 minutes for a session. At 20 min say: *"You can stop here, or keep going if you want."* Note their answer: **this is a key signal.**

**After play**
- [ ] Press Back (phone) or Esc (computer). Press **Save session file**. Rename nothing.
- [ ] Do the exit interview (section 5). Write their words, not your summary.
- [ ] Copy the file and your notes into one folder per player.

**After all players:** `node tools/pf-playtest-report.mjs <folder>/*.json > report.md`

## 2. Frames and devices

| Frame | How | Input | Why |
|---|---|---|---|
| **907 × 510** | `playtest.html`, frame "907 × 510", on a laptop or desktop with a window larger than 950×560 | mouse or trackpad | the CrazyGames desktop embed size: most CrazyGames traffic sees this |
| **1280 × 720** | `playtest.html`, frame "1280 × 720", on a screen of at least 1366×800 | mouse | large desktop embed |
| **Phone portrait** | open `…/playtest.html` on the phone, frame "Full screen" | touch | the mobile layout; portrait only |

Rotate frames between players: do not test all desktop players first. Aim for **at least 5 players per frame** (15 total) before deciding anything. Fewer players can find big problems, but cannot measure rates.

The game runs entirely in the page. The session file stays on the device until you save it. Nothing is uploaded.

## 3. What we want to learn, by time window

| Window | Question | Evidence (observer) | Evidence (session file) |
|---|---|---|---|
| **First 30 s** | Do they understand what to touch, and does the first merge feel good? | First thing they touch. Time to first merge. Do they read the objective or the tip? Facial reaction at the first merge. | `1st merge`, tips acted/shown, off-target presses |
| **First 3 min** | Do they understand the goal (build the Toy Shop) and the order trucks? | Can they say what they are building? Do they deliver to a truck on purpose? First "aha" or first "huh?" | `1st truck`, `1st building`, `@3 min` level and buildings |
| **First 10 min** | Does the robot and factory street give a reason to keep going? | Do they watch the street? Do they react to the robot? Do they say what they want next? Any boredom (sighs, phone checks, random clicking)? | `@10 min`, gaps >20 s, quiet >90 s, trucks sent away |
| **First 20 min** | Do they want to keep playing? | Their answer at 20 min (continue / stop). What they say they were "working towards". | `@20 min`, active time, how the visit ended, idle seconds before leaving |

## 4. Observer sheet (one per player)

Player code ______ Frame ______ Device/browser ______ Plays casual games? Y / N

| Time (m:ss) | What happened (actions, quotes) | Code |
|---|---|---|
| | | |

Codes: **C** confused (says it or hesitates more than 10 s) · **M** misread a tip or the objective · **R** repetitive or boring ("again?", random clicking) · **W** weak reward (completes something, no reaction) · **D** delight (smile, "oh nice", leans in) · **S** looks at the street · **Q** would have quit · **N** nudge given.

Tick when observed (record the time):
- [ ] First merge ___ · [ ] Reads the objective card ___ · [ ] Follows a tip ___ · [ ] Delivers to a truck ___
- [ ] Builds the Toy Shop ___ · [ ] Notices the robot ___ · [ ] Sends a truck away ___ · [ ] Says what they're aiming for ___
- [ ] On desktop: the eyes go from the tip (right column) to the board and back several times while stuck ___ (the tip-distance question)

## 5. Exit interview (about 3 minutes; ask in this order, don't lead)

1. "In your own words, what is this game about?"
2. "What were you trying to do at the end?"
3. "Was there a moment you didn't know what to do? When?"
4. "What was the most satisfying moment? The most boring?"
5. "What were the coins for?" (*Write the answer exactly. This checks the coin-purpose risk.*)
6. "What did the trucks do? The robots?"
7. "If you found this on a games website, would you play again tomorrow? 1–5." Then: "Why that number?"
8. Anything else they want to say.

Do not ask "Did you like it?" and do not explain anything until all the questions are answered.

## 6. Decision rules (fixed before testing)

These were written before any human data. Count a problem only when it meets the rule. Do not re-decide afterwards.

| Question | Act if… | Otherwise |
|---|---|---|
| **Tip distance (desktop Job Rack)** | at 907×510, the median tip→act time is more than **2×** the portrait median, **or** at least **30%** of tips get an off-target press first, **or** at least **2 of 5** desktop players are seen searching between the tip and the board | keep the v0.23 layout. No layout change |
| First minute | at least **2 of 5** players in a frame do not merge within 30 s, or say they don't know what to do | the opening is fine |
| Goal clarity | at least **half** cannot say they are building something at 3 min | fine |
| Coins | at least **half** cannot say what coins are for (question 5) | coin purpose is not the top problem |
| Mid-game interest | median gaps over 20 s grow after 10 min, **or** at least **2 of 5** players say "boring", "same thing" or stop before 10 min | pacing is not the top problem |
| Willingness to continue | fewer than **half** choose to keep going at 20 min, or the median "play again" score is 3 or lower | encouraging, not proof |

A single player's strong reaction is a note, not a rule. Write it down, look for it again.

## 7. What the session file contains (and doesn't)

Contains: active time, idle gaps and quiet stretches, firsts (merge, delivery, each building), level and buildings at 30 s, 1, 3, 5, 10 and 20 min, orders arrived / delivered / sent away / replaced and their ages, guided-tip timing (shown, acted on, time to act, presses on other cells first), layout and frame size, how the visit ended.

Does not contain: names, any text the player typed, anything outside this game. It is never sent anywhere by the game.

**The observer sheet is the main source.** The file only adds timing.

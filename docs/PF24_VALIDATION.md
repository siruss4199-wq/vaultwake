# Pocket Foundry v0.24: playtest readiness and commercial validation

Baseline: **v0.23 "Job Rack" layout, unchanged.** No layout, economy or content change in v0.24.
v0.24 adds: playtest telemetry, the facilitator page `playtest.html`, a report tool, a Firefox/WebKit compatibility test, and this analysis.

> **No human has played v0.24 or v0.23.** Every number below is **SIMULATION** (a scripted bot driving the real built game in Chromium, or the pacing model) or **CODE ANALYSIS**. None of it measures fun, clarity, or retention. A bot does not get bored, confused or curious. The human answers come only from `PF24_PLAYTEST.md`.

## 1. What was run

| Run | What | Frame | Length |
|---|---|---|---|
| SIM-A | real UI bot, seed 21 (`tools/pf-record.cjs`) | 907×510 mouse | 20 min |
| SIM-B | real UI bot, seed 4 | 1280×720 mouse | 20 min |
| SIM-C | real UI bot, seed 77 | iPhone (390×844, touch) | 20 min |
| PROBE | bot that stands still 6.5 s at each new guided step (`PF_TIPPROBE=1`) | 907×510 and iPhone | 4 min each |
| MODEL | `tools/pf5-pacing.mjs` (no UI) | – | 20 min |
| COMPAT | `tests/pf24-compat.py` in Firefox 162 and WebKitGTK 2.52 | 907×510, 1280×720, portrait | – |

The bot plays the core's own next-action policy, about one move every 1.2 s, and taps through every card. It is faster and more single-minded than a person, so **real players will be slower**. Where a person would differ, it is noted.

**First attempt invalid:** in the first set of 20-minute runs the bot opened the Factory sheet from the "Stage 2" card and never closed it, so the runs stopped at about 4 minutes. That was a bot bug (a person taps outside the sheet). Fixed in the bot; all numbers below are from the rerun.

## 2. Findings by time window (SIMULATION)

| Window | SIM-A 907 | SIM-B 1280 | SIM-C phone | Reading |
|---|---|---|---|---|
| **0–30 s** | first merge 1 s, Toy Shop built 14 s, first truck 7 s | merge 1 s, Toy Shop 17 s, truck 7 s | merge 1 s, Toy Shop 10 s, no truck | The opening is fast and continuous. Nothing blocks. *A human's reading time is not modelled.* |
| **3 min** | L5, 2 buildings; robot built 3:13 | L5, 2 buildings; robot 4:09 | L4, 2 buildings; robot 3:57 | A steady stream of rewards. 6–7 cards and banners in 3 min (level-up, "gift crate", building, robot). |
| **10 min** | L8–9, 4 buildings (Machine Shop 7:03–7:20); 2 golden robots | L9, 4 buildings | L9, 4 buildings | Still rewarding. Stage 2 and Stage 3 Factory cards at 3:20–4:20 and 7:10–7:25. |
| **20 min** | **L10, 5 buildings since 12:14. Nothing new for the last 8.0 min** | **L10, 5 since 11:54; nothing new for 8.4 min** | **L10, 5 since 13:55; nothing new for 6.3 min** | **Plateau.** Next goal is the Rocket Tower (2 high-tier parts). The bot made 154–169 merges and about 85 taps in that window with no new building, level or robot. |

Other measures over 20 min (all three runs): no gaps over 20 s and no quiet stretches over 90 s (the bot never pauses, so this says nothing about players). The longest stretch without a "moment" was 64–76 s. There were 22 pop-up moments per run, about 1.1 per minute, mostly in the first 8 minutes.

![plateau at 907](pf24/907_18min_rocket_plateau.jpg)

## 3. Motivation analysis: decorative or meaningful? (CODE ANALYSIS + SIMULATION)

| System | Meaningful now | Weak spots (evidence) |
|---|---|---|
| **Construction** (street buildings) | Yes. It is the main goal: the objective card always shows the next building and its parts. Buildings come at 0:14, ~1:10, ~3:30, ~7:10, ~12:30 in the bot runs. | Gaps grow (≈1 → 2.5 → 3.5 → 5 → 6+ min), and the 6th goal (Rocket Tower) was not finished in 6–8.5 minutes. |
| **Orders / trucks** | Weak. Trucks are optional buyers. They never leave, never penalise, and only pay coins. | Over 20 min trucks **arrived 5–11, delivered 1–6** (bot policy). Ready orders waited 8–20 min (one paying 153 coins at 18 min). The hint hand points at trucks only until the 2nd delivery (`showHint`: `state.stats.delivered < 2`). |
| **Coins** | Weak. They pay for hopper refills (`core.mjs:453`) and line speed upgrades (`core.mjs:1089`) only. Buildings cost parts, not coins. | When a player does not sell, coins stay at 1–94 and hoppers run on **free "rescue" refills** (59–70 per 20 min, about 3.5 per minute): coins never matter. When a player sells a lot, the model says coins pile up (1,800 unspent at 20 min). **Either way coins don't create a want.** |
| **Robots / automation** | Visible and celebrated: "Robot built!", golden robots at ~6–11 min, robots move on the street. | Robot lines fill **Storage**: the lines read "Storage full" at the first Factory sheet (~3–4 min), and the Storage badge showed **"40 !"** in the late screenshots checked (907 at 18 min, phone at 20 min). The Factory sheet says "Storage full: use, sell or upgrade", and shows red "No robot: pick one under Robots" on lines without robots. Automation output mostly **sits unused**. That is the definition of decorative progression. |
| **Factory sheet** | Opened by the Stage 2 and Stage 3 cards ("Open Factory"). | A management screen (robot assignment, line targets, speed upgrades, Storage) at about 3–4 min. Watch whether players understand it or just close it. |

**Summary (hypothesis, to be tested with people):** the first ~10 minutes are well paced and rewarding in simulation. After that, the loop risks becoming "merge for one distant goal". Trucks, coins and robot Storage do not yet feed that goal in a way players feel. This is the main commercial gameplay risk for average playtime, more than any layout issue.

## 4. Objective tip vs board target distance (desktop Job Rack)

Question: on desktop, the tip sits in the right column, farther from the board than in v0.22. Is that a real usability problem?

| Measure (SIMULATION, first ~3.5 min) | 907×510 | 1280×720 | phone |
|---|---|---|---|
| Tip on screen together with the objective | 138 / 138 s | 129 / 129 s | 149 / 150 s |
| Median distance tip → nearest highlighted part | 443 px (≈7° at 60 cm) | 589 px | 226 px |
| Tip covers the objective's parts list | 0 s | 0 s | 150 s (by design since v0.21: the tip uses the objective's middle lane; the token and the action stay visible) |

PROBE (the bot stands still 6.5 s at each new guided step):

| | 907×510 | phone |
|---|---|---|
| Guided steps checked | 18 | 16 |
| Step's parts glowing on screen | 18 / 18 | 16 / 16 |
| Moving hand shown after the wait | 18 / 18 | 16 / 16 |
| Hand on a glowing board part | 14 / 18 | 12 / 16 |
| Other steps | 4 / 4 "Tap the pin or Finish/Deliver": the hand points at the street pin, as designed | 4 / 4 same |

**Conclusion:** the distance is real (about 1.7–2.6× the phone distance). But every actionable step also marks its target **on the board itself** (glow, plus a moving hand once the player hesitates), so a player who looks only at the board is still shown the move. **No evidence of a usability problem → no layout change** (as instructed). Whether people *notice* the tip at all can only be answered by humans: the pre-registered rule in `PF24_PLAYTEST.md` §6 (median tip→act time over 2× portrait, ≥30% off-target presses, or ≥2 of 5 players seen searching) decides it.

## 5. Telemetry added (local only, nothing is sent)

- **Engagement:** active time, inputs, gaps over 20 s, quiet stretches over 90 s, longest of each, moments per minute (`telemetry.mjs`).
- **Abandoned orders:** each order's arrival, delivery, send-away or auto-replacement, and its age; orders still open at export (`tel.order`).
- **Progression:** level, buildings and coins at 30 s, 1, 3, 5, 10 and 20 min; firsts (merge, delivery, each building frame and build) (`funnel.mjs`).
- **Session end:** how it ended (hidden, closed) and idle seconds before leaving (`funnel.end`).
- **Guidance:** per guided step: shown, acted on, time to act, presses on other cells first (`tipTrack` in `game.mjs`).
- **Export:** `playtest.html` → "Save session file" (or `?playtest` + the existing export); `node tools/pf-playtest-report.mjs files…` makes one table.

Verified: an end-to-end Playwright run of `playtest.html` (start, play, Esc, save, report). The bot values in §2 came through the same counters. The **bot's** tip timings (median ≈1.0 s) are meaningless as human data.

## 6. Browser compatibility (automated, real engines)

| Engine | Result | Notes |
|---|---|---|
| Chromium (Playwright) | pass: all existing browser suites (pf5, pf17, pf18, pf22, pf22 real SDK) | |
| **Firefox 162** (geckodriver) | **pass**: 907×510, 1280×720, portrait 500×900 (Firefox's minimum width); layout, cell size, real mouse drag-merge, producer click, no errors; CrazyGames build with the real SDK (local mode), gameplayStart ×1 | `tests/pf24-compat.py firefox` |
| **WebKitGTK 2.52** (Safari's engine family) | **pass**: same checks; portrait 447 wide (WebKitGTK minimum) | `tests/pf24-compat.py webkit` |
| **Real Safari (macOS) / iOS Safari** | **NOT TESTED**: no Apple device in this environment | WebKitGTK is close but not the same (different compositor, touch, audio unlock, memory). Test on a real iPhone during the human playtest. |
| Android Chrome (real device) | NOT TESTED (emulated only) | |

The facilitator page `playtest.html` was also checked in Firefox 162 and WebKitGTK 2.52 (`tests/pf24-playtest-compat.py`). Both pass: start a new player, the game loads at 907×510 in the desktop layout, and the session file exports.

Minor: at 907×510 the tip text can end in "…" when long (e.g. "…taps left in th…"). It is cosmetic; the step's target glows on the board.

## 7. Prioritized commercial risks

| # | Risk | Evidence type | Why it matters | Cheapest next step |
|---|---|---|---|---|
| 1 | **No human data at all** (clarity, fun, return intent unknown) | fact | Every decision so far is from bots and design reasoning | Run `PF24_PLAYTEST.md` with 15 people (5 per frame) |
| 2 | **Mid-game plateau after the 5th building (~12–14 min)**: the Rocket Tower goal took 6–8.5+ min without a new reward | SIMULATION | Average playtime on CrazyGames depends on the 10–20 min window | Watch for boredom codes R/Q after 10 min. If confirmed, add an intermediate goal or reward before the Rocket, not a new system |
| 3 | **Robot automation looks decorative**: "Storage full" from ~3–4 min, "40 !" late; output unused | SIMULATION + CODE | Automation is the game's promise ("factory"); if it doesn't help the goal, it doesn't motivate | Exit question 6; watch whether players open Storage. Possible fix: let stored parts feed the current building directly |
| 4 | **Coins have no felt purpose** (free rescue refills or unspent piles) | CODE + SIM + MODEL | Trucks and coins become noise | Exit question 5. Possible fix: make coins buy something tied to the building goal. No new currency |
| 5 | **Trucks are ignored after the tutorial** (hand stops at the 2nd delivery; ready orders wait 8–20 min) | CODE + SIM | Half of the HUD (Orders) may become wallpaper | Count deliveries per human session (report column) |
| 6 | Factory sheet at ~3–4 min is a management screen (robots, targets, speed, Storage) | CODE + screenshot | Possible confusion at a key moment; the constraint says no complex management screens | Observe the first Factory sheet: does the player read it, use it, or close it? |
| 7 | Real Safari / iOS untested | fact | iPhone is a large share of mobile web traffic | Use a real iPhone in the playtest; check audio and save after reload |
| 8 | CrazyGames Data module on the real portal (cloud save) is untested; tested only in SDK local mode | fact | Save loss would kill return visits | Check in the CrazyGames developer preview before submitting (not submitted) |
| 9 | Phone: the tip covers the objective's parts list while shown (by design) | SIMULATION | Players may lose track of the build progress | Observer: "Can they say what they are building?" at 3 min |
| 10 | Tip text truncated with "…" at 907×510 | COMPAT screenshot | Cosmetic | Shorten the longest step texts if humans misread them |

**Not a risk on current evidence:** the desktop tip-to-board distance (§4). Keep the v0.23 layout.

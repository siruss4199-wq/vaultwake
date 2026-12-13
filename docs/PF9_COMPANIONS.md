# Toy Factory v0.9.0: robot companions

Starting point: v0.8.0 (`0f3f43c`). The approved 3D art, pair spawning, merge feel, saves and portrait controls are unchanged.

**Evidence labels**

- **[bot]**: `tools/pf5-pacing.mjs`, a goal-driven bot playing the real rules with assumed seconds per action. It is a model, not players. Unless noted, figures average 12 seeds × 45 minutes.
- **[design]**: a designer judgement.
- **[screens]**: Playwright screenshots of the real build at phone sizes (`docs/pf9/`).
- **No human has played v0.9.** This document contains no playtest results.

## 1. What changed, by priority

| # | Brief | v0.9 change | Evidence |
|---|---|---|---|
| 1 | Robot personality | Each robot has its own gait, voice, tap line and a visible job tied to its perk (table in §2) | [screens], browser test |
| 2 | Anticipate the first robot | Pup silhouette on the island from minute one; the building that brings the Workbench shows the Pup on its sign; "Blueprint found" card after the 2nd delivery; Workbench moved from building 3 to building 2 | [bot] §3 |
| 3 | Workbench readability, assembly | Progress ring around the robot face, glow while a fitting part is on the board, five-beat assembly event (§4), "next robot" on the card | [screens] |
| 4 | Long orders | Free truck swap after 2 minutes of active play (§5) | [bot] §5 |
| 5 | Small portrait screens | Tap the island to zoom (peek); robots ≥30 px with a larger hit area; toasts and speech never run off screen or over the HUD | browser test at 320×568, [screens] |
| 6 | Music and sound | Original procedural music, 12 new machine and robot sounds, 3-way sound button (§6) | [design] |
| 7 | Minutes 10–30 | Robot ladder re-spaced so robots no longer arrive in clumps (§3) | [bot] |
| 8 | Second island | Concept only, gated on playtests (§8) | [design] |
| 9 | Visual review | 17 screenshots at 390×844, 375×667 and 320×568; issues found and fixed are listed in §7 | [screens] |
| 10 | Preserve | v0.8 and v0.7 saves load (v0.8 keeps its Robot Line Workbench); art, pair spawning and controls untouched | core tests |

## 2. Robot personalities [design]

| Robot | Gait on the island | Voice | Activity linked to its perk |
|---|---|---|---|
| Clockwork Pup | quick hopping trot | two-note bark | after a delivery it jumps, barks and runs a part onto the board |
| Sorter Bot | smooth roll | beep-beep | spins and beeps when the Robot Line merges a stray up to level 3 (only the Sorter allows level 3) |
| Crane Bot | slow sway | clank and winch | lifts and clanks when a producer drops a level 3 part (it removed level 1 parts) |
| Courier Bot | hovers | zoom | flies to the truck on delivery and shows "Courier +N" (its 25%) |
| Lucky Bot | wobble | rising chime | spins and says "Lucky!" when a golden part appears |
| Titan Mech | heavy stomp, larger | two-tone horn plus a ground shake | stomps and says "Special order!" when a special truck arrives |

Tapping a robot plays its move and voice, and shows its line in a bubble (for example "Woof! I fetch a part after every delivery."), so the perk can be learned without reading menus. Activities are rate-limited, so the island never becomes noisy.

## 3. First robot and the robot ladder [bot]

Three placements of the Workbench were compared (`?bot1=start|early|late`, or the playtest book buttons):

| Variant (all with the 2-minute swap) | First robot (min) | Rocket (min) | Longest stretch without a robot or building step, min 10–30 |
|---|---|---|---|
| late: with the Robot Line (v0.8) | 7.5 | 29.3 | 5.1 |
| **early: with the Power Station (default)** | **4.9** | **28.6** | **5.0** |
| start: on the board from second one | 4.1 | 29.4 | 4.8 |

- **Decision: `early`.** It brings the first robot about 2.5 minutes sooner without moving the rocket.
- `start` is only 0.8 minutes faster. It also puts a big unfamiliar object on the board during the merge tutorial **[design]**.
- `start` stays in the build as a playtest option. The silhouette, sign badge and teaser card build anticipation from minute one in every variant.

The v0.8 robots arrived in clumps (Pup and Sorter often within a minute of each other). The Sorter, Crane and Titan needs were changed. Each figure below is the first time that robot appeared, averaged over 12 seeds with `early` in both versions:

| | Pup | Sorter | Crane | Courier | Lucky | Titan | Robots < 1.5 min apart |
|---|---|---|---|---|---|---|---|
| v0.8 needs | 7.3 | 8.9 | 11.5 | 17.6 | 21.2 | 30.2 | 13 pairs |
| **v0.9 needs** | **4.9** | **8.8** | **14.5** | **18.4** | **23.7** | **33.2** | **3 pairs** |

- Each robot now has room to be noticed and used before the next one arrives: roughly one every 4–5 minutes.
- In 3 of 12 runs the Titan came after minute 45. People may be slower or faster than the bot.
- **Honest limit:** the simulator shows no clear change in the count of milestones within minutes 10–30 (3.7–4.3 robots, gap 4.5–5.2 minutes in every variant). The v0.9 bet for minutes 10–30 is qualitative: robots spaced out, each visibly doing its job, and the next blueprint always named. Only playtests can confirm it.

## 4. Robot assembly event [design, screens]

The event is about 2.5 seconds before the card, and shortened with reduced motion:

1. **Clamp:** the bench locks with a thunk.
2. **Weld:** three bursts of blue-white sparks with crackle, then a ratchet.
3. **Light:** a beam rises from the bench with a rising chord; the robot's white silhouette floats up inside it.
4. **Pop:** colour floods in with a burst, screen shake and the robot's own voice.
5. **Card, then home:** the card shows the next robot. The island peeks open, the robot flies home and says its line.

## 5. Long orders: free swap [bot]

- After a truck has waited **2 minutes of active play** (no idle time, not before the 2nd delivery, never on a ready order), a small ↻ appears on its bubble.
- **First tap:** explains "Tap ↻ again for a new truck".
- **Second tap:** the truck drives off and a new one brings a quicker job. If the board already holds a twin pair, the job is that pair merged; otherwise it is a part the player can make.
- No coins, XP, timer or limit are involved. Rewards follow the normal formula, so swapping is not a farming trick.

| Variant (early bench) | Longest wait (min) | Orders over 3 min | Swaps per 45 min | Rocket (min) |
|---|---|---|---|---|
| no swap | 5.0 | 4.8 | 0 | 28.2 |
| swap after 3 min | 3.1 | 4.8 | 5.0 | 28.4 |
| **swap after 2 min (default)** | **2.2** | **0** | **13.2** | **28.6** |
| v0.8 (no swap, late bench) | 6.9 | 4.5 | 0 | 28.0 |

- The bot always swaps, so 13 per 45 minutes is a ceiling. People will swap only when they want to.
- The 2-minute threshold can be changed in one place (`SWAP_AFTER` in `v5/game.mjs`; `?debug&swapAfter=N` overrides it in seconds).

## 6. Music and sound [design]

- **Music:** an original procedural tune generated in WebAudio. Nothing is downloaded.
  - C major, 92 bpm, a 16-bar loop.
  - A music-box melody over a soft pad, a walking triangle bass, a felt kick and a clockwork tick.
  - Small variations each pass: octave changes and occasional rests.
  - Low volume. It ducks under big moments and stops when the tab is hidden.
- **New sounds:** servo, weld, clamp, air-brake hiss, ratchet, stomp, whirr, light beam, and the robot voices bark, beep, crane, zoom, chime and horn.
- **Sound button** cycles Music and sounds → Sounds only → Off. A v0.8 "muted" setting is kept as Off.

## 7. Visual review at phone resolution [screens]

Screenshots: `docs/pf9/01…17` (390×844, 375×667, 320×568, 2× pixel density).

| Found | Fix |
|---|---|
| Swap arrow covered the reward number; its "New order?" label grew over the neighbouring bubble | Arrow moved to the bubble's lower-right; the explanation moved to the toast |
| Long swap toast cut off at 320 px and sat over the zoomed island | Shorter copy, max width, toast moves below the island during a peek |
| Workbench progress ring invisible (the grey "not built yet" filter also greyed the ring) | Ring drawn on its own layer: green arc on light grey |
| Robot speech bubble covered the level bar | Bubbles never go above the HUD's bottom edge |
| Pup silhouette hidden behind the first truck | Moved to open pavement between the trucks |
| Teaser badge on the Power Station sign hidden under the coin pill | Badge moved to the sign's lower-left |
| First assembly beam looked like a pale rectangle | Tapered, blurred column with glow |

Still weak, and not fixed:

- At the default zoom, six robots plus three trucks crowd the short road on 320–375 px screens. The island peek makes them readable, but the default view is busy.
- The not-yet-built robot face on the Workbench is a dark grey silhouette. It reads as "mystery", but it is small on 320 px.
- The music has not been heard on real phone speakers.

## 8. Second island: concept only [design]

**Harbour Toy Port.** It is not built, and should not be built until §9 says so. It would be the place the finished toys ship from: a dock, a crane gantry and boats instead of trucks. Robots would get jobs that use their existing perks:

| Robot | Job at the port |
|---|---|
| Pup | runs mooring lines: a docked boat waits one extra minute |
| Sorter | stacks containers: two half-loaded containers merge |
| Crane | loads ships: big parts go aboard in one drag |
| Courier | delivers to the lighthouse: occasional bonus routes |
| Lucky | spots treasure floating in: a rare golden crate |
| Titan | tows the cargo ship in on special days |

- **Entry:** the Rocket Tower launches a toy and the camera follows it to the port. It is the same board, with new boat orders.
- **No new currencies and no new screens.**
- **Gate:** build it only if human playtests show:
  - most players reach the rocket;
  - most still want to play after it;
  - players name the robots or their jobs unprompted.

## 9. What to test with people next

See `docs/PLAYTEST_v09.md`. The key questions:

- Do players notice and look forward to the first robot?
- Do they tap their robots?
- Do they understand and use the ↻ swap?
- Does minutes 10–30 feel like progress?
- Is the music welcome?

## 10. How to reproduce

```bash
node --test tests/pf5-core.test.mjs
node tools/pf5-pacing.mjs v9 45
node tools/pf5-pacing.mjs exp 45
node scripts/build-v5.mjs
PF_BASE=http://127.0.0.1:8080 node tests/pf5-browser.cjs
```

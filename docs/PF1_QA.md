# Pocket Foundry 1.0.0-rc.1: QA evidence

**Everything here is automated, or was checked by looking at screenshots. No person has playtested 1.0.**

| Check | Result |
|---|---|
| Unit tests, 8 files (`tests/*.test.mjs` for pf5, 15, 16, 17, 18, 22, 26, 100) | 113 passed |
| 1.0 in Chromium (`tests/pf100-browser.cjs`): opening, buildings, robots, district, freight, landmark, saves, away, tips, 7 screen sizes | 59 passed |
| Older rule sets still work (`pf5`, `pf17`, `pf18`, `pf22`, `pf26` browser suites) | Passed |
| Real CrazyGames SDK, local mode (`pf22-realsdk`) | 6 passed |
| Firefox and WebKitGTK, local and deployed build (`pf24-compat.py`) | Passed |
| Random play (`tests/pf100-stress.mjs`): 60 seeds, 148,493 accepted moves, save and reload during play | No invalid state, no dead end |
| Long sessions: 80 x 90 minutes | 0 stuck, see `PF1_ECONOMY.md` |

The deployed preview was tested itself: 59 of 59 in Chromium, and the compatibility script in Firefox and WebKitGTK.
WebKitGTK is Safari's engine family, not Safari. The two compatibility runs cover starting, layout, merging and tapping, not the whole game.

## Loading and speed (`tests/pf100-perf.cjs`, throttled Chromium on a server, not real devices)
| Condition | Playable after |
|---|---|
| Cable | 0.8 s |
| 9 Mbit/s, CPU 4x slower | 1.5 s |
| 1.6 Mbit/s, CPU 6x slower | 4.7 s |

Full district: 16.7 ms per frame. With the CPU 4x slower the 95th percentile is 33 ms and the worst frame 50 ms. Memory: 10 MB of JavaScript heap.

## Faults found and fixed in this round
- The Pup robot filled the bench with metal nobody needed.
- On desktop, a building upgrade could happen off screen; the camera now turns to it.
- On phones, the goal bar overflowed when its button appeared.
- Switching tips off during a guided step let the tip come back.
- Text under 11 px in the smallest CrazyGames frames.

## What only people can answer
1. Does a new player know what to do in the first 2 minutes without help?
2. Do they understand that parts build and coins upgrade?
3. Do they notice what robots make, and for whom?
4. Do they want to go on after the Rocket Tower?
5. How long do they play, and do they return the next day?

Suggested test: 5 new players on their own phones, 20 minutes, no explanation, then those five questions. `?playtest` adds an export button to the book.

# Pocket Foundry 1.1: fun and engagement overhaul

Branch `pf-commercial-engagement`. 1.0.0-rc.1 stays frozen on `pf-v1.0.0-rc.1-baseline`.

**How to read this.** Every claim is one of three kinds:
- **[bot]** a script played it. It shows pace, economy and that nothing breaks. It says nothing about fun.
- **[judgment]** my design opinion, from recordings and screenshots.
- **[human]** a person played it. **There is none yet.** `PF11_PLAYTEST.md` is the plan to get it.

## 1. What was wrong with 1.0 [judgment]
| Finding in the 1.0 footage | Why it hurts |
|---|---|
| Robots are small sprites in street traffic; all play is on a bench where no robot appears | The game's one distinctive asset is out of sight |
| Where a part lies means nothing | Merging needs no thought, so it turns into sorting |
| It opens with planks, a card and a pointing hand; first robot after 97 s to 3 min, depending on the run | The first minute is a lesson, not a wish |
| 3 to 6 pieces on 63 cells for the first minutes | Nothing to look forward to on the main screen |
| After the Rocket: "100/230", "488/800" | Same work, larger number |
| Late bench: 25 identical Brass Gears | No decisions left |

## 2. Benchmark
Secondary sources; no title publishes first-minute figures, so gaps are stated as gaps. Learned principles only, no content or look was copied.

| Reference | What it does well | 1.0 | 1.1 |
|---|---|---|---|
| Gossip Harbor, Travel Town (merge-2) | Several goals share one board, so one move serves two of them. Reported 41 vs 32 sessions a week for the two [1] | Site, truck and robot already shared parts | Kept, plus crates opened by merging beside them, and chains |
| Merge Mansion | A story reason to clear the next thing [2] | Rocket Plan | The first goal is somebody to wake, not something to build |
| Idle Miner Tycoon | The whole loop is visible and moving on one screen; the studio reported D1 of 63 to 81% on bare prototypes [3] | Automation was off to the side | Robots work on the bench itself |
| Mini Motorways | You see how well your network runs at a glance [4] | Numbers in a sheet | An idle robot sleeps, a working one carries |
| Dorfromantik | Placement is the pleasure; small, calm animation [5] | Placement did not matter | Chains reward placement; effects stay short |
| Merge titles on CrazyGames (Merge Tools 8.8, Merge Clash 9.2) [6] | Instantly readable first drag | Yes, with a text card | Yes, without one |

Where 1.1 is still behind [judgment]: no story or characters with a voice, no live events, one location, far less content than any title above, and no evidence of retention.

[1] https://naavik.co/digest/gossip-harbors-meteoric-rise-in-merge/ · [2] https://www.blog.udonis.co/mobile-marketing/mobile-games/merge-mansion-monetization · [3] https://www.gameanalytics.com/blog/making-a-hit-idle-game-eight-lessons-from-kolibri-games · [4] https://www.gamedeveloper.com/audio/-i-mini-motorways-i-and-the-delicate-art-of-marrying-complexity-and-minimalism · [5] https://www.gamedeveloper.com/disciplines/sparking-joy-through-tile-placement-in-idyllic-village-builder-i-dorfromantik-i- · [6] https://www.crazygames.com/t/merge

## 3. Three playable prototypes
All three run from this build: `?en=a`, `?en=b`, `?en=c` (`?en=0` is plain 1.0). Each keeps its own save.
Stills: `pf110/prototypes-first-140s.jpg` and `pf110/prototypes-midgame.jpg`, rows in the order 1.0, A, B, C, all from the same seed or the same save.

| | A. Bench Crew | B. Awakening | C. Chain Reactions |
|---|---|---|---|
| Idea | Robots live on the bench, walk, carry and do one trick each | Wake one sleeping robot with one gear; choose who comes next | A merged part runs on into a twin beside it; puzzles and new jobs |
| Bets on | Attachment, a living factory | Wanting something from second one | Skill and surprise |
| Strongest at | Minute 5 onward | The first minute | The late game |
| What the footage showed | The only one that changes how the mid-game looks: 5 robots at work instead of a still picture | The only one that changes the first minute | Little to see in the first 140 s |
| Weak alone | Opening unchanged | After the first minute it plays like 1.0 | Chains were rare: about one a minute, and a chain of three almost never [bot] |

**Decision [judgment]: combine all three.** Each fixes a different part of the session and none covers the whole. What the comparison forced me to change:
- The bench was nearly empty in all four versions, so 1.1 starts with 12 crates to open instead of 3.
- Chains now also run through corners; a bot that takes every chain on offer sets off about 155 in an hour, about 15 of them chains of three [bot].
- Robots never take a chain: setting it off is the player's moment.
- The bench holds still while a part is in the player's hand, so the ×3 shown is the ×3 you get.

## 4. The first minute
A dark street, one small workshop, one sleeping robot with a gear-shaped hole in its side.

| Moment | What happens | Purpose |
|---|---|---|
| 0 s | Sleeping Pup, hole glowing, "Wake the Clockwork Pup". No card, no tutorial. | An obvious wish |
| first drag | Nut onto nut runs on into the bolt: a Brass Gear, next to the Pup | A chain in the first action |
| second drag | The gear drops in, the key turns three times, a beat of silence, it jumps up; the street goes from night to day, the first truck pulls in | Visible transformation, first robot |
| right after | The Pup runs to a crate and digs out the Sawmill by itself | Discovery; it is alive and on your side |
| then | Trucks, the other crates, the first lot marked out | Reasons to go on |

The same two minutes side by side: `pf110/before-after-first-78s.mp4` (left 1.0, right 1.1), `pf110/desktop-first-70s.mp4`. The hand in the footage is the recorder's pointer or the idle hint.

### The first ten minutes
One scripted 10-minute game of each version on a phone, same seed [bot]. A script does not hesitate, so a person will be slower. This shows the order of events, not how they feel.

| | 1.0 | 1.1 |
|---|---|---|
| Explanation cards shown | 21 | 0 |
| First robot | 3:13 | within the first two moves |
| First merge | 2 s | 2 s, and it is a chain |
| Toy Workshop open | 0:33 | 0:29 |
| Power Station open | 2:03 | 1:32 |
| Choice of next robot | none | 0:42 (Sorter or Crane) |
| Robot Line open | 4:15 | 3:57 |
| Machine Shop open | 6:45 | 6:11 |
| Warehouse open | not yet | 7:46, first Rocket stage 8:24 |
| Robots at 10:00 | 1 | 3 |
| Chain reactions | rule does not exist | 24 |
| Trucks delivered | 12 | 6 |
| Parts and machines on the bench | 9 to 13 | 15 to 21 |

What I take from it [judgment]:
- Minute 0 to 1 is much stronger: a wish, a chain, a robot, daylight.
- Minute 1 to 4 is still the weakest stretch. Two buildings go up in the same way (bring parts, tap Finish) and no new robot comes.
- Half as many trucks left in this game: chains and robots pull attention to the bench. If testers ignore the street, look here first.
- Around second 15 a level-up, a gift and a golden part can arrive almost together. It is close to the noise the brief warns about.

## 5. The whole 90 minutes
| Unlock | How play changes |
|---|---|
| Pup | Fetches pairs, digs out crates |
| Toy Workshop | Two materials become one toy; the Workbench arrives with a choice of two robots |
| Sorter **or** Crane first | The bench tidies itself, or the press feeds itself |
| Robot Line | Drag a robot to a machine to give it that job |
| Courier, Lucky, Titan | Trucks leave by themselves; parts turn golden; every pair merges at once |
| Repair cases (every 14 trucks) | A small tray, 1 to 3 moves: a thinking break. 31 puzzles, each solved by computer first |
| Rocket, then the district | Six landmarks. Jobs: Toy Hospital (puzzles), Lost Container (clear space), Domino Day (find where the run starts), launches, catalogues, golden clients |
| Seasons | One rule changes each time: golden chains at two, triple mice, double-speed robots, or golden trucks |

Removed for new games: "Freight Train 100/230" and "Robot Shift 488/800". Both were counters.

Bots, 4 play styles × 4 games × 90 minutes [bot]; 1.0 figures are from its own 20-game run:

| | Casual | Builder | Orders only | Automation |
|---|---|---|---|---|
| Stuck games | 0 | 0 | 0 | 0 |
| Rocket, minutes (1.0) | 24.0 (25.0) | 12.6 (15.1) | 18.6 (16.5) | 14.3 (15.9) |
| Longest wait for something new, minutes (1.0) | 5.6 (8.3) | 5.5 (4.5) | **13.3 (5.8)** | 3.9 (4.8) |
| Coins unspent at the end | 9k of 93k | 14k of 163k | **133k of 181k** | 18k of 229k |

Following the hints alone found two real faults, both fixed: Domino Day asked for chains without giving the parts, and Lost Container could stall for 40 minutes without saying why.

## 6. Technical checks
| Check | Result |
|---|---|
| Rule tests | 113 older + 11 new, all pass |
| New browser suite for 1.1 | 16 of 16 (Chromium) |
| 1.0 browser suite with 1.1 rules off | 59 of 59 |
| 1.0 browser suite with 1.1 rules on | 55 of 59 earlier in this work. The 4 failures test Freight Train, which 1.1 removes on purpose |
| Older suites (layout, offline file, clarity, CrazyGames frames) | Pass |
| Real CrazyGames SDK, local mode | 6 of 6. Not tested on the CrazyGames site |
| Firefox | Pass |
| WebKitGTK (Safari's engine family, not Safari) | 4 of 5 runs clean. One run measured 20 px cells in the first window; it did not come back and the cause is unknown |
| Deployed preview | New game on phone and desktop, and a 1.0 save with six robots: no errors |

| Speed (same machine, CrazyGames build) | 1.0 | 1.1 |
|---|---|---|
| Playable, fast 4G and 4x slower CPU | 1.8 s | 1.6 s |
| Playable, slow 4G and 6x slower CPU | 5.4 s | 4.9 s |
| Downloaded before play | 795 KB | 837 KB |
| Full district, 4x slower CPU: 95th percentile frame / worst | 67 / 100 ms | 50 / 83 ms |

Load times vary by a few tenths between runs; read them as equal. Two faults were found and fixed at this stage: some saves with a Lost Container job stopped the game from opening, and six robots starting at once froze a slow computer for about 0.3 s.

Saves: a 1.0 save is upgraded once and keeps its robots, buildings, coins and landmarks. A counter job already begun is left to finish.

## 7. Remaining weaknesses
1. **No person has played 1.1.** Everything about fun above is opinion.
2. A player who only sells ends with far more coins than there is to buy, and waits longer than in 1.0.
3. The late bench is busy: six robots plus parts on a phone may be too much. Watch for this in the playtest.
4. Chains are never explained. The ×2 badge and the first drag have to carry it.
5. Seasons still draw from seven job kinds. The rule of the season adds variety, not new content.
6. Robots do useful merging. Some players may feel the game plays itself.
7. Robots leave chains to the player. An idle bench full of twins therefore stays full until the player acts.
8. Not tried on a real iPhone, a real Safari or a low-end Chromebook.

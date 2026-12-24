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
| It opens with planks, a card and a pointing hand; first robot at about 97 s | The first minute is a lesson, not a wish |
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
- The bench was nearly empty in all four versions, so 1.1 starts with 12 crates to open instead of 4.
- Chains now also run through corners; offered chains rose from about 54 to 105 in a 60-minute bot game, and chains of three from about 1 to 11 [bot].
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
| then | Trucks, eleven more crates, the first lot marked out | Reasons to go on |

@TEN@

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
@TECH@

## 7. Remaining weaknesses
1. **No person has played 1.1.** Everything about fun above is opinion.
2. A player who only sells ends with far more coins than there is to buy, and waits longer than in 1.0.
3. The late bench is busy: six robots plus parts on a phone may be too much. Watch for this in the playtest.
4. Chains are never explained. The ×2 badge and the first drag have to carry it.
5. Seasons still draw from seven job kinds. The rule of the season adds variety, not new content.
6. Robots do useful merging. Some players may feel the game plays itself.
7. Not tried on a real iPhone, a real Safari or a low-end Chromebook.

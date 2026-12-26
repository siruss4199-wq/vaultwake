# Three creative directions, playable

Status: three prototypes to choose from. No direction has been picked and 1.0 and 1.1 are untouched.
Preview: https://pf-directions-pocket-foundry-test.siruss4199.workers.dev/ · Branch: `pf-creative-directions` · Code: `v6/`

How to read this: **[bot]** = a scripted player, **[judgment]** = my design opinion, **[source]** = published by others. **No person has played any of these three.** There is no evidence here that any of them is fun.

![The current game and the three directions](directions/compare-phone.jpg)

## 1. What was wrong [judgment]
| Problem | Cause | Why polish could not fix it |
|---|---|---|
| Mostly empty wooden board | 63 cells (7×9) take most of the screen, and early play fills a handful | The emptiness is the layout |
| Ordinary items | A nut, a bolt and a gear are small means to an end. Nobody wants a nut | Better rendering gives a nicer nut |
| Decorative factory | The factory is a strip above the board. Merging feeds a counter that feeds the strip | The cause and the result are in two different places |
| Fragmented UI | Orders, board, street, storage and robots each need their own panel | Every system added another panel |

So all three prototypes drop the 7×9 board and obey one rule: **the thing you merge is the thing you want, and it lives in the world.**

**The commercial reason to leave the old board:** merge-2 boards are a proven but crowded format. Merge-2 made about $2.7bn in the first 11 months of 2026, up 81%, and one game took 41% of it [[1]](https://www.pocketgamer.biz/the-rise-of-merge-2-and-whats-driving-competition-in-the-27bn-market/). A small game with the same board and orders competes with that head on. A game that looks different in one screenshot has a better chance of being clicked on a web portal [judgment].

## 2. The three directions
| | A. Living Miniature Factory | B. Premium Merge Workshop | C. Factory Tycoon Merge |
|---|---|---|---|
| In one line | Merge the **machines**. What you build changes what rolls down the belt | Merge **fine parts**, finish a grand automaton, wind it up | Merge **buildings** and grow a toy company across a town |
| Screen | One hall fills it. A belt runs round the floor to a truck | A lit stage above a small velvet tray (5×6) | A town map you own plot by plot |
| What you merge | Press, Paint Shop, Fitter, Helper Robot; 4 grades each | Movement, Light, Carving; 7 grades each, 21 different pieces | Timber Yard, Toy Works, Toy Shop; 5 grades each |
| What grabs the eye | The line of toys changing shape as it moves | The unfinished automaton with its missing parts as ghosts | Your skyline |
| The factory | Is the game | Is a craftsman's bench | Is a chain: timber → works → shop, carried by trucks |
| First action | Drag the press to the belt: crates turn into cars | Merge two brass parts | Drop a shop on the empty plot: the first trucks set off |
| Main decision | Which machine touches the belt, and where robots help | Which drawer to pull, which enamel to finish it in | What to build next, on which land, and whether spare goods go by train or ship |
| Emotional reward | A new toy appears on the shelf; the shed becomes a factory | You hold the key, wind it, and it performs with its own tune | Head office rebuilds bigger; the map opens |
| Reason to continue | 16 toys to discover, two bigger halls | The next automaton, 21 pieces, a growing display | The narrowest link always shows what to do next; land and rank |

None of them has energy, waiting, a second currency, a tutorial or a management screen.

![A over time](directions/A-stages.jpg)
![B over time](directions/B-stages.jpg)
![C over time](directions/C-stages.jpg)
![Desktop](directions/compare-desktop.jpg)

Recordings: [A](directions/A-living-factory.mp4) · [B](directions/B-merge-workshop.mp4) · [C](directions/C-factory-tycoon.mp4). They show the real game, drawn frame by frame while the scripted player plays. The white circle is its finger. They are cut between moments and **do not show the real frame rate**.

## 3. Pace [bot, one run each, seed 7]
| | A | B | C |
|---|---|---|---|
| First result | first toy type at 16 s | first automaton performs at 22 s | first income within 8 s |
| Middle | Workshop at 2:03 | second automaton at 2:07 | first new head office at 2:34 |
| Later | Factory at 5:30, 15 of 16 toys at 6:01 | third at 3:36 | highest building at 5:50, next rank at 6:37 |
| Runs out of new things | about 8 minutes | about 4 minutes, then the works repeat | about 10 minutes |

A person will be slower. These are prototypes of the first session, not whole games.

## 4. Benchmark
| Reference | What it does well | Used here |
|---|---|---|
| Gossip Harbor, Travel Town, Merge Mansion ([1](https://www.pocketgamer.biz/the-rise-of-merge-2-and-whats-driving-competition-in-the-27bn-market/), [2](https://naavik.co/digest/gossip-harbors-meteoric-rise-in-merge/), [3](https://www.blog.udonis.co/mobile-marketing/mobile-games/merge-mansion-monetization)) | Merging always pays for something you want to see finished | B's ghost parts; the thing being built is never off screen |
| Kolibri's idle games ([4](https://www.gameanalytics.com/blog/making-a-hit-idle-game-eight-lessons-from-kolibri-games)) | A visible chain where one link is always the slowest | C's three bars, with piles of timber and queues of customers |
| Mini Motorways ([5](https://www.gamedeveloper.com/audio/-i-mini-motorways-i-and-the-delicate-art-of-marrying-complexity-and-minimalism)) | State is read from the world, not from panels | A has almost no UI |
| Dorfromantik ([6](https://www.gamedeveloper.com/disciplines/sparking-joy-through-tile-placement-in-idyllic-village-builder-i-dorfromantik-i-)) | Where you place something matters | C's land bonuses, A's machine places |

I did not play these games for this report. The table rests on the linked articles and general knowledge. My search found no reliable 2026 data on factory or idle games, so there is no market number for A or C.

Naming risk: "idle tycoon" has reportedly been registered as a trademark by Kolibri. Avoid the phrase in a title until someone qualified has checked it.

## 5. Honest weaknesses [judgment]
- **A:** the shelf of 16 toys and the toys on the belt are small on a phone. The big hall looks empty once machines have merged into a few. The order of machines may not be obvious to a new player.
- **B:** the most beautiful, but the furthest from "a factory game". Every automaton is hand-made and used up in a couple of minutes, so it needs the most new art for the longest time. Plain merge play with few decisions.
- **C:** the clearest reason to continue, but the most familiar look. It is the one most easily mistaken for other mobile town games. Buildings get small when the whole map is open.

## 6. Recommendation [judgment]
| | A | B | C |
|---|---|---|---|
| Is "a factory game powered by merging" | 5 | 2 | 4 |
| Recognisable in one screenshot | 5 | 4 | 2 |
| Items you want to own | 3 | 5 | 3 |
| Satisfying to touch | 4 | 5 | 3 |
| Reason to continue | 3 | 3 | 5 |
| Cost to fill with content | 4 | 2 | 4 |

**Build A, and take one thing from each of the others.**
- **From B:** the finishing ceremony and the material quality. When a new toy is invented, the line stops, the toy is lifted into the light large, and you wind it.
- **From C:** the glanceable bottleneck and expansion you own: new halls on a map instead of one hall that gets bigger.

A is the only one where a merge changes the factory in front of you within a second, which is what the brief asks for. Its two weak rows are the ones B and C are strong in.

If the priority is the widest audience for merge games, choose B. If it is long-term retention with the least new art, choose C.

**Before building for months:** put the three links in front of 5 to 10 people for five minutes each, ask which one they would open again, and why. That would be the first real evidence.

## 7. Checks
- `tests/v6-directions.cjs`: 36 of 36 pass in Chromium (12 each: phone and desktop, opening, eight minutes of play, live run, reload, no scrolling, no page errors). The same test also passes on the live preview for A and B; C's files are served there but its play test was run locally only.
- Problems found and fixed while testing: aiming at a tall building or machine dropped the piece on the plot behind it; A's belt could stop for good after the hall grew; B's second lap could not be finished; loaded games could throw an error on the first frame.
- Size: about 200 KB compressed code per prototype, plus one or two fonts.
- **Not measured:** frame rate on real phones, battery use, Safari on iPhone. C is the heaviest, with about 450 draw calls late in the game, and would need work.
- 1.x saves are not touched and not used; each prototype keeps its own.
- Not done: ads, SDK, sound mix, accessibility, languages, balance beyond the first session. Nothing was sent to CrazyGames and nothing was bought.

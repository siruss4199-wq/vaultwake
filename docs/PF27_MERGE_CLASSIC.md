# The merge game, restored (classic-1)

Preview: https://pf-classic-pocket-foundry-test.siruss4199.workers.dev/ · branch `pf-merge-classic` · code `v10/` · nothing published, earlier branches and previews untouched.

## 1. What the history showed
| Version | Worth keeping | What made it dull |
|---|---|---|
| 0.6-0.9 | Full 7x9 board from the first second, boxes among the parts, toys made from metal + wood, buildings rising on a street | Result of every merge known in advance, one right move at a time |
| 0.10-0.18 | Construction paid with parts, machines that grow | Empty board at the start, cards, hands and tutorials, machines dropping exactly the pair you needed |
| 0.20-1.0 | The bench look, item art, street with construction stages, collection | Single-item orders, about 25 identical gears late on, 12-26 minute gap to one goal |
| 1.1 | Merges that run on into a neighbour, robots as characters on the board, the sleeping Pup | Robots finished the player's merges |
| 2.0-core | none kept | Left the merge genre |

Kept: 7x9 board, the four original chains, toys from components, building sites paid with parts, robots on the board, neighbour chains, the Pup, the collection, the original 3D art.

## 2. Research, and its limits
Gameplay footage could **not** be watched here, and six full articles were blocked by the network. What follows comes from search summaries of wikis, guides and trade articles, not from first-hand play.
- **Merge Mansion**: cobwebbed items cannot move until merged with a match, which also frees space; boxes open when you merge beside them. [Beginner guide](https://www.levelwinner.com/merge-mansion-beginners-guide-tips-tricks-strategies/), [Toolbox wiki](https://merge-mansion.fandom.com/wiki/Toolbox).
- **Travel Town**: several orders share one board; buildings mainly grant new generators. [Buildings wiki](https://travel-town-mobile-game.fandom.com/wiki/Buildings).
- **Merge Dragons**: players plan ahead because holding back a merge can pay more. [Tips](https://mergedragons.com/tips-and-tricks).
- **Merge Mayor**: only thin store reviews found, nothing useful on its board play.
- **Browser merge games**: [CrazyGames merge list](https://www.crazygames.com/t/merge); only the catalogue page was seen.

Not taken: energy, timers, paid item skips, names, characters or art.

## 3. What the player decides
1. **Merge on or use it.** A yellow dot marks a part that an order or the building site wants now. Merging it further loses that.
2. **Where to merge.** A result that touches its own twin runs on. Gold marks show ×2, ×3, ×4 before release. Chains pay coins, three or more bring a gift. A run can also carry a part past the level you needed.
3. **Which line.** Metal + wood of one level make a toy. Toy + power make an electric toy. Green marks a twin, blue a partner.
4. **Space.** The board starts mostly sealed: strapped parts need a twin, boxes open when you merge beside them. Each building brings a new sealed delivery.
5. **Sell, deliver or build.** The same parts serve orders and the site. Prices are one fixed table. Orders for several things pay 25-75% more than the parts alone.
6. **Robots.** They work for whatever they touch, so moving one chooses what is automated. They stop when their places are full and leave a part that an order wants.

Six buildings: Toy Workshop, Power Station, Robot Line, Machine Shop, Warehouse, Rocket Tower. No energy, no timers, no expiring orders. Orders can be swapped free. After the rocket, orders continue; there is no further endgame on purpose.

The board uses the original 3D models pre-rendered as pictures, as in the original game, not live 3D. Seven electric toys and the straps are new models.

## 4. Simulated results (a script, not people)
| Player | Rocket within 45 min | Buildings at minute (median) | Orders a minute |
|---|---|---|---|
| Plans ahead | 24 of 24 | 0.9, 2.0, 3.3, 5.3, 9.0, 12.8 | 3.3 |
| Mostly sells, rarely builds | 6 of 10 | 1.5, 5.8, 18, 24, 32, 43 | 4.3 |
| Random merges | 5 of 10 | 0.8, 2.8, 5.3, 11.8, 23.9, most never | 0.8 |

The planning player needs about 560 actions. At a guessed 1.7-2 seconds each, that is roughly 15-20 minutes for a person. **That is an estimate**, not a measurement.

## 5. Checks
15 rule tests pass. Scripted real touch and mouse play passed at 320x568, 360x640, 390x844 and 1280x720 with no missed input, nothing off screen and saves kept. Frame time stayed near 16.7 ms with the processor slowed four times in desktop Chromium. All 94 preview files match the build. Not tested: real phones, Safari, Firefox, and how it sounds.

## 6. My own criticism (judgement)
- It is still a merge-2 game. If the act of merging itself is what bores the player, chains and recipes soften that but do not remove it.
- In simulation the board never filled up. Space is tight in the first two minutes, then about half the board is free. Real players tidy less, so this needs watching.
- The last two buildings take almost 8 of the 13 simulated minutes.
- Random merging still reaches the early buildings quickly; choices matter mostly from the third building on.
- Metal + wood = toys is shown once when the Workshop opens and by blue marks after that. Someone may miss it.

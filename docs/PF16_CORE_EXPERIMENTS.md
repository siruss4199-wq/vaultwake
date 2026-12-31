# Core gameplay experiments (A, B, C)

The owner played the factory economy build (3.0.0-e1) and rejected the core loop: merging is boring, the right move is obvious, everything repeats. This round replaces the loop instead of tuning it. Three small games. No unlocks, no currency, no timers. Merging two equal machines is gone from all three.

**No person other than the author's scripts has played these. Nothing here says they are fun. Only the owner's playtest can.**

## What the research says

Sources were read through search summaries, not in full. No first-hand designer interview was found for Suika Game, Backpack Battles or Factorio.

| Game | What seems to carry it | What we took |
|---|---|---|
| Balatro | [Hides the score preview for suspense](https://gmtk.substack.com/p/balatros-cursed-design-problem); a familiar base that modifiers bend | C shows no forecast; the total climbs while you watch |
| Luck be a Landlord | [Add one symbol after each spin, early ones simple](https://blog.trampolinetales.com/questions-and-danswers/) | C offers one of three machines a shift; stronger ones come later |
| Suika Game | [Still until you act](https://jboger.substack.com/p/lessons-from-a-smart-watermelon), then physics decides the rest | B: one flick, then watch |
| Peggle | [Aim the first bounce, luck takes the later ones](https://gamedeveloper.com/design/why-is-peggle-so-addictive-) | B shows the first contact and which way it gets pushed, nothing further |
| Ballionaire | Chains delight; reviewers say [luck can ruin a run](https://www.siliconera.com/review-ballionaire-is-a-satisfying-numbers-go-up-experience/) | C has no luck after you press Go |
| Mini Motorways | [Few rules whose overlap makes the depth](https://gamedeveloper.com/audio/-i-mini-motorways-i-and-the-delicate-art-of-marrying-complexity-and-minimalism) | A has one rule and six machines |
| Backpack Hero | [Placement changes what an item does](https://store.steampowered.com/app/1970580) | C: neighbours and order matter |
| Zachtronics | [Open-ended puzzles were "the biggest thing we did right"](https://gamedeveloper.com/design/postmortem-zachtronics-industries-i-spacechem-i-) | A accepts any belt that works and shows the shortest length |
| Merge games | A reviewer: free movement [removes the need to plan](https://www.commonsensemedia.org/app-reviews/merge-magic) | Matches the owner's verdict |

## The three games

### A. Belt Bender (spatial puzzle)
Draw one belt from the hatch to the truck. A machine works once for **every** belt tile that touches it. Red, blue and yellow machines add a block, one turns the tower over, one cuts the top off, one copies the top. Match the ordered tower. 36 orders; in some, one machine is on wheels and can be moved.

- **What makes the next action interesting?** Every tile may change the toy, so the way there matters as much as the place.
- **Alternatives?** Go round a machine for a second block, or avoid it. Turn over early or late. Move the machine on wheels.
- **Surprising results?** Building upside down and turning over, or adding too much and cutting it.
- **Replay?** Only for a shorter belt. An order that is solved is solved. This is its weak point.
- **Fun without unlocks?** Depends on liking puzzles.
- **Strengths:** clearest idea, factory theme fits, fair, no luck. **Weaknesses:** can feel like homework; content must be made; least excitement. The first six orders and two later ones have only one machine sequence that works (the belts differ).

### B. Shove (physical chain reaction)
A shuffleboard table. Pull back, let go. Two equal toys that touch become the next toy, which **pulls in its own kind and shoves the rest away**. A shot that joins nothing brings one more toy. Toys that come to rest in the red are lost; at four the game ends.

- **What makes the next action interesting?** The table is different after every shot.
- **Alternatives?** Direct hit, bank off a wall or post, knock two others together, or swap to the other toy.
- **Surprising results?** Yes, chains nobody planned.
- **Replay?** Score, and another table each time.
- **Fun without unlocks?** The flick is the whole game, so it stands or falls on feel.
- **Strengths:** quickest to understand, most physical, short rounds. **Weaknesses:** still "two equal toys join", which the owner may be tired of; a lot of luck in long chains; the factory theme is thin; close to a known family (Suika, billiard merge games), so harder to stand out.

### C. Loop Line (combination roguelite)
Ten places round a looping belt. Each shift take one of three machines, put it anywhere, choose where the crate starts and which way, press Go. A machine acts **every time** the crate meets it, until the fuel is gone. Pay is toys times price. Twelve rising targets, three misses allowed. 14 machines.

- **What makes the next action interesting?** The same machine is weak or huge depending on where it stands.
- **Alternatives?** Which machine, which place, what to replace, how to reorder, where to start.
- **Surprising results?** Two bouncers trap the crate between them; a copycat beside them repeats the effect each time.
- **Replay?** Other offers force other plans.
- **Fun without unlocks?** Planning, then watching the plan run.
- **Strengths:** deepest, most like a factory, most room to grow. **Weaknesses:** most to read; hard to predict the result by eye, so early choices can feel like guesses; less to do with your hands.

## Measured by scripts (not evidence of fun)

| | Careless play | Thoughtful script | Reading |
|---|---|---|---|
| A | 1 to 5% of all belts work (after the first two orders) | all 36 solved | guessing does not work |
| B | random flicks: median 12 shots, 1,660 points | aims at a twin at one fixed power: 16 shots, 4,180. Tries 30 shots in its head: 64,130, still playing at 150 shots | aim matters, but one lucky chain can beat it |
| B, shots with a chain of 2 or more | 19% | 31% | chains can be hunted |
| C | random: 0% win, shift 5 | one step ahead: 45%; also reorders: 55% | thought matters, winning is not certain |

An earlier B setting (five spare toys, two new toys per miss) let random flicks score as well as simple aiming, so it was changed. A round between random flicks and simple aiming probably lasts one to two minutes (estimated from the number of shots), shorter than the 3 to 5 minutes asked for; a perfect player would go on too long. In C, on average 2.1 of the 3 machines offered come within 85% of the best pay, but only 3.4 of 10 places do: the choice of machine is open, the place is the puzzle. Copycat, Fuel pump, Painter and Counter are in most winning lines; Press is rarely in one at the end. B's first two groups are 60 games, the rest 8 to 20, so read the figures as rough. All use the script's perfect view of the result, which people do not have.

## Author's judgement (opinion)

- Interaction feel: B, then A, then C.
- Decisions and depth: C, then A, then B.
- Replay: C, then B, then A.
- Risk of repeating the rejected feeling: highest in B, because it still joins equal things.

No winner is chosen here.

## Checks

9 rule tests; real pointer input through all 36 orders of A, a full run of C, rounds of B to the end card, on 320x568, 360x640, 390x844 and 1280x720 (not every game on every size); reload keeps a round. Only Chromium was used, with software graphics. Not tried on a real phone. Sound was not listened to.

Code: `v9/`, `scripts/build-v9.mjs`, `scripts/v9-*.mjs`, `tests/v9-*`. `v7/art.mjs` got one added export (`bare`, machines without level numbers); earlier builds are unchanged.

## What to notice while playing

1. Did you want one more try without being asked?
2. Did you ever think "what if I..."?
3. When you failed, did you know why?
4. When did it start to repeat?

If none of the three passes, that is a useful answer: say what was missing and we drop them.

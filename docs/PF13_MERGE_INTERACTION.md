# Direction A: three ways to merge machines

Branch `pf-merge-interaction`. Preview: https://pf-merge-pocket-foundry-test.siruss4199.workers.dev/ (switch with 1 / 2 / 3 in the corner). Old Direction A is unchanged at https://pf-directions-pocket-foundry-test.siruss4199.workers.dev/a.html

These are interaction tests, not content. Nobody but the author and a script has played them yet.

## What was wrong with merging in old A

- Machines stood taller than their plot and covered the machine behind them.
- The four levels of a machine shared one outline, so finding a match meant reading details.
- The finger hid the machine being carried, and the target was judged by the finger.
- Workers walked across the targets.
- Where a machine should stand (belt rules) competed with which machine it matches.

## What all three prototypes share

Same 3 machine families × 5 levels, same deliveries in the same order, same prices, same production rules, same merge animation. Only the floor and the drag rules differ.

- **Matching:** each level is a different object on a different base, with a large number at the front. Pick one up and only its twins keep their colour.
- **Dragging:** the machine lifts on touch and rides above the finger. With a mouse it stays under the pointer.
- **Target:** it snaps onto the twin and shows a picture and name of the machine you will get before you let go. Anywhere else, a marker shows where it will land. Putting a machine back never merges it.
- **Result:** the new machine springs up. If the toy gets better, light runs to a display stand, where the toy and its price change. If not, the line runs faster and says so.
- **First 30 seconds:** two identical machines and nothing else to do. If you wait, they lean towards each other. There are no instructions.

## The three approaches

| | 1. Machine slots | 2. Merge yard | 3. Free floor |
|---|---|---|---|
| Floor | 12 marked slots beside one winding belt | 3 large stations on a belt, 12 pads below | No slots. Machines stand anywhere and keep apart |
| A machine works | Wherever it stands | Only on a station | Wherever it stands |
| Steps to improve the toy | Merge | Merge, then sometimes carry it to the station | Merge |
| Strongest at | Factory and merging are one thing | Clearest view of what you are building | Most physical, toys hop from machine to machine |
| Weakest at | Smaller machines, belts take floor space | The yard is close to a separate merge board, and there is an extra step | Untidy when full, hardest to scan |

## Measured by script (phone, 390 × 844)

| | Old A | 1 | 2 | 3 |
|---|---|---|---|---|
| Pressing on or up to 26 px around a machine's centre picks that machine | 71% | 100% | 100% | 100% |
| Those points covered by another machine | 13% | 0% | 0% | 0% |
| Held machine released 30 px off its twin still merges | not measured | 100% | 100% | 100% |
| Finger released 30 px off the twin still merges | not measured | 94% | 97% | 91% |

Notes:

- The release test did not drive old A reliably, so no number is given for it.
- Machines in the new versions are 64 px wide (84 px on the stations in 2). Old A's cell was 67 px early on. The gain comes from less covering and more forgiving picking, not from bigger machines.
- With the scripted player all three reach the same toy at 31, 60, 100 and 150 seconds. A person will be slower.

## Recommendation (design judgment)

**Approach 1, machine slots.** One gesture does everything, every machine is visibly working, and there is no separate board. From 2 I would keep the larger machines as an idea to test, because its stations show most clearly what you are building. Approach 3 is the most playful to watch but gets harder to read as the floor fills.

## How to judge them

Play each for a minute on a phone, then ask:

1. Did you know what to do without reading?
2. Did a merge ever go somewhere you did not intend?
3. Could you find the matching machine at a glance with 6 or more on the floor?
4. Did you notice the toy change after a merge?
5. Which one would you keep playing?

## Checks

54 of 54 checks pass on the live preview (3 prototypes, phone and desktop sizes, Chromium with a scripted player): hand merge, putting back, whole session, no overlaps, reload, no scrolling, no errors. Passing means it works as written, not that it is enjoyable. Recordings and stills are in `docs/merge/`; they show the scripted player.

## Not done

No long-term progression, no new content, and no human playtest. Not tried in Firefox or Safari. Performance on real phones has not been measured. Each session ends after 28 machines.

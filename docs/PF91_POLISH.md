# Pocket Foundry: Toy Factory v0.9.1 visual polish

Visual polish only: no new gameplay systems, same save format (`pocket-foundry-v9`), same rules.

## What changed
- **Order rail.** Order cards moved off the trucks into a slim rail under the island. The cards keep their place (van, truck, pickup from left to right). The rail tucks over the island's base, below the road, so the factory is no longer covered. The truck whose order is ready gives a small hop, so the card and the truck read as one. Drag-to-deliver, tap-to-deliver and the free swap work as before.
- **Board size.** The board takes all the width it can, and the factory gets the height that is left. Cell size, before → after:

  | Screen | Before | After |
  |---|---|---|
  | 320×568 | 35 | 35 |
  | 375×667 | 43 | 43 |
  | 390×844 | 47 | 48 |
  | 430×932 | 52 | 54 |
  | desktop 1280×800 | 48 | 50 |

  At 390 and 430 the factory band is the same height or taller, and nothing covers it.
- **Workshop backdrop.** The flat beige is replaced by a rendered wooden workbench: planks, a few loose parts at the edges, and a steel kick plate under the buttons. It is made with `tools/art3d/backdrop.html` and saved as `v5/assets/world-bench.webp` (24 KB). On desktop it also shows, darkened, behind the game column.
- **Even part size.** `tools/item-fit.py` measures every board sprite and writes `v5/item-fit.mjs`, a scale and offset per sprite. Flat parts (planks, thin gears) no longer look tiny beside tall blocks, and every part sits centred in its cell.
- **Machines on steel.** Producers, the Toy Press and the Workbench sit on a dark steel tile. Producers have a yellow hazard edge, the press an orange one, the Workbench a cyan one. They no longer share the yellow of golden parts.
- **Feedback.**
  - Drag: the empty origin cell shows a dashed outline, and the green target ring is cleaner.
  - Drop: a part dropped on nothing glides back to its cell instead of vanishing.
  - Merge: the parts next to a merge rock away and settle. Sparks are fewer and smaller.
  - Discovery: the part drops in onto a small plinth, and the rays are quieter.
- **Restraint.** Fewer stacked glows on high levels (one gentle sheen), a thinner board frame, no extra text.
- **Fix.** On first load the factory band no longer animates its height, so the board no longer slides into place. This was also the cause of an intermittent failure in the desktop drag test.

## Screenshots
`docs/pf91/01..12`: before v0.9.0 and after v0.9.1 at identical game states. There are three states (opening, mid-game with the first robot, late game with 5 robots and level 5–7 parts) on 390, 320, 430 and desktop. `13-feedback-after.jpg` shows drag-over, merge impact, a level-6 merge and the discovery card.

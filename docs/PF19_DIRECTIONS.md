# Pocket Foundry rebuild — three creative directions (phase 2)

All three prototypes play **the same first minute**, using `proto/slice.mjs` (identical rules):
1. Tap machines for parts.
2. Merge Planks → Plank Bundle and Nuts → Bolt → Brass Gear.
3. Deliver both to the Toy Workshop, which gets built.
4. A truck arrives with the first order.

So the comparison is about presentation and feel, not content. Each prototype has the same layered synthesized sound kit (`proto/sfx.mjs`). Open them with `/proto/a.html`, `/proto/b.html` and `/proto/c.html` on the local server.

Evidence:
- `docs/pf19/proto-abc-start.jpg`: the first screen of each, side by side.
- `docs/pf19/proto-*-film.jpg`: filmstrips of the first merge, a delivery and the building completing. These are frame-stepped captures by a scripted player (`tools/proto-film.cjs`), not a person.

## A — Living Street + Workbench
- **Top:** the factory street as a live three.js scene with smoke, a swinging crane and trucks. The building under construction rises from the ground (clipping-plane reveal) as parts arrive.
- **Bottom:**
  - A dark walnut workbench with round wells.
  - Parts drawn at ~110% of their well, so the board reads full and chunky even with 5 parts on it.
  - The machines leave the grid for a dock with big press-able buttons and charge lamps.
- **Feel:**
  - Merge: suck-in, white flash, shockwave ring, sparks, elastic pop, bench shake and the part's name.
  - Make: the part arcs out of the machine.
  - Deliver: the part flies up into the 3D street.

**Verdict.** It looks like a product at first glance: big, tactile, warm, with the world above. The weaknesses:
- The street camera is too far out. The site gets lost behind scaffolding and the road band.
- The full street costs a lot to render every frame (9 fps in software rendering).

## B — One Floor
- The whole screen is one live 3D floor: parts and machines stand on floor plates, and the building rises right behind the board.
- It has the strongest single moment of the three: the camera pushes toward the finished building, confetti falls and the truck rolls in.

**Verdict.** It is the most "3D game", but:
- **readability suffers.** Perspective shrinks the far rows, and parts are small against plates.
- The floor turns into a pale tile grid, which is the v0.18 spreadsheet problem again in 3D.
- It is the slowest: 3 fps in software rendering.
- Every UI surface (sheets, tickets, bubbles) would have to be re-projected from 3D.
- The risk is too high for the whole game.

## C — Screen-print Poster
- A flat vector identity: thick ink outlines, five flat colours, hard offset shadows, a comic "pow" star on merge, a flat cutaway street with a moving belt and turning cogs.
- It runs at 60 fps everywhere.

**Verdict.** It is distinctive and crisp, but:
- the parts read as icons rather than toys, and lose the tactile "collect this" charm;
- the world is a flat backdrop;
- to ship, all 68 parts and 6 buildings would need redrawing in code-drawn vector. At that level they would look like a generic flat UI kit, which is the "AI-generic" risk the brief warns about.

**Rejected as the main direction.** Its UI language (ink outline, flat paper, hard shadow, bold labels) is the best of the three, so it is kept for the interface chrome.

## Decision: A's board + B's world moments + C's interface

| | A | B | C | Chosen |
|---|---|---|---|---|
| Board readability at 390 px | ★★★ big parts in wells | ★ perspective, small parts | ★★ crisp but small | A |
| World reacts to the player | ★★ | ★★★ building rises in place, camera push | ★ flat swap | B's moments in A's world |
| Identity in the first 30 s | ★★★ walnut + live street | ★★ | ★★★ | A + C chrome |
| Performance / low-end | ★★ (fixable: render the static world on demand) | ★ | ★★★ | A, static world rendered only when it changes |
| Cost to carry through 68 parts, 6 buildings, all systems | ★★★ reuses the 3D art kit | ★ | ★ | A |

**The rebuild ("Workbench"):**
1. **A live 3D factory street** at the top, framed tightly on the current construction site.
   - The static street is rendered only when it changes.
   - Trucks, the crane, smoke, robots and sparks are animated on a light layer.
   - Buildings rise part by part where they stand; completion gets a camera push and celebration (from B).
2. **A walnut workbench board:**
   - big parts in round wells;
   - machines on marigold pads, clearly not parts;
   - one badge at most per part.
3. **Ink-and-paper interface** (from C): flat paper cards, a dark ink outline, one hard shadow and bold labels. No gloss and no gradients on UI.
4. **Feedback:** the merge, make and deliver sequences from the prototypes, plus coins flying to the counter, trucks loading and leaving, and a new layered sound kit with a factory ambience bed.

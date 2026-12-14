# Pocket Foundry v0.12.0 — "Foundry Street" visual overhaul

Base: v0.11.0 (`c6c1059`). Gameplay rules and economy unchanged (`v5/core.mjs` differs only in `VERSION`).
Save key, save format and migrations are unchanged, so v0.11 saves load as-is.

## What was wrong with v0.11 (self-critique of real phone screenshots)

1. **Two worlds.** A floating isometric island on a sky band, then a separate wooden board.
   A belt strip and order bubbles floated between them. Nothing connected the factory to the board.
2. **Duplicated information.**
   - The build progress (e.g. 286/380) appeared twice: in the HUD pill and in the island bubble.
   - The "Build" pill and the island's "START" bubble were both calls to action.
3. **Prototype chrome.**
   - Generic pills for the level, XP and coins.
   - A brown wooden frame around a beige tile board: a sea of identical raised tiles.
   - Dark riveted steel plates, brass plates and green pip bars on every machine.
4. **Sticker outlines.** Every sprite had a drawn dark-brown outline, so 3D renders looked like clip-art.
5. **Loose bottom bar.** Floating round buttons with the Pup hovering between them.

## Direction

One continuous place, read top to bottom:

**sky → factory street → loading dock → factory floor (board) → console**

- **Factory street.**
  - The island was rebuilt as a front-facing street (`tools/art3d/factory.mjs`).
  - It shows a back row of halls (Machine Shop, Toy Workshop, Power House, Warehouse) and a front row (starting workshop, Robot Line, launch pad).
  - The straight road runs edge to edge across the screen; low hills sit behind.
  - Trucks drive along the road and park exactly above their order ticket.
- **Loading dock.** A concrete lip under the curb with painted bay dividers. Orders are paper tickets (teal header strip, reward chip).
- **Factory floor.** The board is a sage epoxy floor.
  - A hazard edge marks where the dock ends.
  - Empty cells are quiet painted bays, not raised tiles. A faint gear stencil marks the floor.
  - Machines stand in bays ringed with floor tape: marigold for producers, coral for the press, teal for the bench.
- **Console.** One teal bar with quiet buttons; the Pup stands on a marigold plate in its notch.
- **House palette.**
  - Foundry teal `#2f6a64` and marigold `#f0b43f`.
  - Paper `#fbf6ea` and ink `#25312e`.
  - Sage floor `#b2c7ac`, coral `#d9603f` as the accent.
  - Muted on purpose, so the toys stay the loudest thing. No gloss, no gradients on UI chips.

## Changes

- **Art**
  - New street scene with richer architecture:
    - sawtooth Toy Workshop with an awning and a toy sign;
    - gabled brick Machine Shop with a brass gear and a striped stack;
    - teal Power House with a cooling stack, transformers and the coil;
    - corrugated Warehouse with roof vents and a forklift;
    - the robot line with a control booth.
  - Street life: lamps, a bench, cones, a hydrant, a cable spool, a zebra walkway and a water tower.
  - The anchors file was regenerated.
  - The new `front` layer (the starting workshop and street props) is always drawn last.
  - Factory shadows switched to soft PCF, which removes the VSM speckle on large roofs.
- **Sprites**
  - All 68 sprites were re-rendered with a sky/ground fill light and a cooler, wider rim.
  - Saturation boost lowered from 1.15 to 1.06.
  - **No sticker outline** (`post.py`, restorable with `OUTLINE=1`). Parts sit on the floor by their contact shadow.
- **Layout (`layout()` in `game.mjs`)**
  - The street keeps about 93% of its height and gives height back only to keep cells at least 40px.
  - On tall phones the street grows into the spare sky.
  - The dock tucks over the far curb.
- **HUD**
  - The level is a ring around a teal disc; the XP bar is gone.
  - Goal and coins are paper chips.
  - The island sign became a **build pin standing on the lot**. Its coin ring fills, but it shows no numbers; the numbers live only in the goal chip.
  - When ready, the pin turns green with a hammer badge.
- **Producers**
  - The steel plates are gone. The level is a small teal disc; the hopper is a teal gauge with marigold pips.
  - The upgrade badge is a paper disc.
- **Toasts** sit in the sky under the HUD, never on the board.
- **Feel**
  - Merges send an elliptical ripple through the floor and add a low "thunk" to the merge sound.
  - Building a frame or a finished building zooms the street in on the lot. The new building goes up big, then the view returns before the new machines fly to the board. Touching the board ends the zoom at once.
- **Size**: `v5/assets` is 1.38 MB, down from 1.74 MB (no outlines, leaner layers).

## Verification

- Core tests: 91/91. Browser tests: 4/4 (iPhone 13 touch, 320×568, desktop mouse drag, offline single file).
- Pacing bot (`tools/pf5-pacing.mjs v9 45`): unchanged from v0.11 (rocket ≈ 26 min). It is a bot model, not human play.
- Before/after screenshots were taken at four identical states (`start`, `early`, `mid`, `late`) on two phones: iPhone 13 and 360×640.
- Recordings: the opening (fresh save, guided play through the first building) and late-game trades.

## Known weaknesses (honest)

- The board is still a uniform 7×9 grid. Early on, most of it is empty floor. It is calmer than v0.11's tiles, but it is still a lot of nothing.
- On 390×664 the street's chimney tops sit under the HUD; on 320×568 up to about 30% of the street (sky and roof tops) is cropped.
- Order tickets are small when three orders share a narrow phone.
- The starting workshop is small and sits at the far left. The first impression is the empty yard and the lot.
- No human playtest was run. Readability and appeal are my own judgement from phone-resolution screenshots.

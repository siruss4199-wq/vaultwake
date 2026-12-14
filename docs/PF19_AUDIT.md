# Pocket Foundry — critical product audit of v0.18 (rebuild phase 1)

Method: a scripted player plays the deployed v0.18 build at human pace on an iPhone 13 screen. It makes one move every 1–1.5 s, uses real pointer drags and has sound on (`tools/pf-record.cjs`). I reviewed the recording frame by frame, along with late-game states from the v0.18 audit runs. I wrote this as an external publisher reviewing a pitch build. It is **an expert review, not a player test**.

Evidence: `docs/pf19/v18-first-2min.jpg` (frames every 15 s), `docs/pf19/v18-items.png` (all main sprites).

## The first 30 seconds (what a CrazyGames visitor actually judges)

| Time | What the player sees | Problem |
|---|---|---|
| 0 s | A dimmed screen and a paper modal, "THE PLAN: Build a rocket factory", with 3 lines of text, 6 tiny icons and two buttons | The first thing on screen is reading. There is no motion, no sound cue and nothing to touch. It looks like a settings dialog. |
| 2–10 s | A 7×9 grid of pale sage squares, 63 cells with 8 items, every item ~45 px | **Around 85% of the play area is empty grey-green squares.** It reads as a spreadsheet with stickers, and this is the strongest "prototype" signal. |
| 10–20 s | Merge: the items slide, a small puff, a "+1" | The key verb has almost no weight: no anticipation, no impact frame, no shake, no rising object. |
| 20–30 s | A card "Merge two Planks" over the board | Instruction-first. The game explains instead of showing. |

## Weaknesses by area

**Visual identity**
- The sprites are clean 3D toys, but they look like generic stock renders. Nothing about them says "Pocket Foundry".
- The tiers don't read as one family:
  - Gear chain: nut → bolt → gear → gear pair → gearbox → engine → fan.
  - Power chain: spool → battery → bulb → cells → coil → tesla → crystal.
  - The size and colour don't grow with tier, so a level 6 item isn't obviously "bigger" than a level 2.
- Palette: sage, beige, pastel teal, marigold. It is pleasant but low contrast. With no focal point and no dark values, the screen looks washed out on a phone in daylight.
- The world strip is ~22% of the screen height and crammed with 30+ props at a tiny scale. It is a static picture with trucks sliding across it, and the buildings are ~60 px tall.

**World ↔ action connection**
- The factory doesn't react to what you do on the board.
- A merge changes nothing in the world, and producing a part changes nothing in the world.
- When a building completes, a static layer swaps, with a short camera zoom. This zoom is the best moment in the build, and it lasts about 1 s.
- Robots are sprites standing on the console.

**Interaction**
- Generators, items, the press, the bench and gifts all sit in identical cells. Machines carry `Lv1` badges, pip bars and coin tags.
- At any time there are 6–12 small labels on the board.
- Delivery is a tap on a 40 px ticket or on the goal chip.

**Animation and feel**
- Spawns pop in place. There is no "make" arc from the machine and no trail.
- Merges have no squash or stretch and no hit-stop. Construction is a layer fade.
- Nothing on screen moves while the player is idle, apart from the trucks. The factory isn't alive.

**Sound**
- The synthesized pings are tidy but thin. There is no low end on impacts, no mechanical texture (clanks, servo whirs, belt rumble) and no ambient bed of factory life.

**UI**
- Several visual languages compete: pills, paper cards, teal buttons, ticket stubs, round badges and coloured pips.
- The bottom console has six icon buttons, most of them unused in the first minutes.

**Progression and rewards**
- Every reward is a number in a small toast. "LEVEL 2" is gold text over the board for 1 s.
- Unlocking a building is the biggest event, but it doesn't feel like one: no slow-down, no reveal, no new thing appearing in the world that keeps working.

**First hour**
- The core loop is sound: merge parts → construction contracts → automation (bot audit: rocket at ~20 min, launches after that).
- The loop is presented as admin: tickets, badges, sheets and Factory menus.
- Automation (v0.17) lives in a menu screen, not in the world. The most satisfying idle-game fantasy, *watching your factory work*, is never on screen.

## Benchmark notes (genre conventions, from published games)

- **Merge-2 (Travel Town, Merge Mansion, Gossip Harbor):**
  - Items fill their cells, usually with a soft tray or bubble. Boards look full, not empty.
  - A bottom info bar shows the selected item's chain.
  - The world is a reward space shown between sessions.
- **Idle factory (Idle Miner Tycoon, Idle Factory Tycoon, Egg, Inc.):** the hook is **visible production**: conveyor belts, workers walking and things leaving the building. Upgrades change what you *see*.
- **Strong graphic identity (Mini Motorways, Alto, Monument Valley):**
  - A restricted palette with one hero hue.
  - Deliberate silhouettes, motion as identity, very little chrome.
- **CrazyGames merge tag (Dec 2026):**
  - Most-popular titles: Piece of Cake: Merge and Bake, Mergest Kingdom, Designville, Farm Merge Valley.
  - Highly rated 2026 releases: Merge Clash, Merge Miner (idle merge mining empire), Merge a Fruit.
  - Web merge games win on instant readability and juicy merges in the first seconds.

## What must change (requirements for the rebuild)

1. **Within 3 s, something alive and touchable:**
   - no modal;
   - the factory visibly running;
   - one obvious glowing thing to tap.
2. **A full, chunky board:**
   - fewer and larger cells;
   - items sized to their cell;
   - machines visually different from items, not one more square.
3. **The world reacts to every verb:**
   - making a part runs the machine;
   - delivering sends the part into the world;
   - construction happens in front of you.
4. **Tiers read as a family:** consistent silhouette growth, a family colour and a clear "bigger = better".
5. **A merge has weight:** anticipation → impact → reveal, with layered sound.
6. **One UI language, far fewer labels:** information appears when relevant.
7. **Progress moments are events:**
   - building reveal, first robot, first truck;
   - the rocket as a cinematic beat;
   - each one leaves something new working in the world.
8. Keep what works:
   - the economy and contract loop;
   - the guide arbiter (v0.18);
   - automation, saves, portrait and mouse support.

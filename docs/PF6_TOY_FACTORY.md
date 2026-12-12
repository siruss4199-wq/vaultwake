# Pocket Foundry: Toy Factory v0.6.0 — milestone notes

Builds on the owner-approved Toy Factory art direction (v0.5 slice). Same visual identity, same portrait board and controls; the factory is now the progression, not a backdrop.

## The loop
1. **Merge** parts on the 7×9 board (gear, crate and later power chains, 7 tiers each).
2. **Manufacture**: the Toy Press takes one metal part + one wood part → a toy (tier = lower input tier, +1 once powered). Toys are a 4th collectible chain (Toy Blocks → Toy Rocket) and pay best.
3. **Deliver**: trucks on the island road show what they want; tap to ship, coins fly to the wallet.
4. **Expand**: coins build the next building on the island. One lot at a time, with a sign showing icon, progress and cost. Each building drops into the island and changes the board:

| Building | Board effect | Sim time |
|---|---|---|
| Toy Workshop (45) | Places the Toy Press, toy orders start | ~1 min |
| Power Station (140) | Charger producer + 2 power boxes, press makes +1 tier, power orders | ~3 min |
| Robot Line (300) | Automation: fresh starter parts merge themselves into a match | ~7 min |
| Machine Shop (540) | Every producer upgraded (often spawns tier 2–3: less tapping) | ~13 min |
| Warehouse (820) | Third truck, three iron-bound crates (two nearby merges to open) | ~20 min |
| Rocket Tower (1150) | Finale card + three high-tier gift crates; play continues | ~28 min |

Level-ups drop a **gift crate** (tap to open). First-time discoveries pay a few coins, and a **collection book** (dock) shows all 28 items with silhouettes for the unknown ones. Quick merges build a **combo** (escalating pitch; ×3 and above tips 1–3 coins). There is still one currency, no energy, no timers and no menus beyond the book.

## First 1 / 5 / 10 / 30 minutes (pacing model, `tools/pf5-pacing.mjs`)
- **1 min:** scripted opening (hand hint, box reveals, NEW! cards, two deliveries); first building is affordable and built.
- **5 min:** Toy Press is in use, power is on, level ~5, toys up to Rubber Duck.
- **10 min:** the Robot Line automates the starter tier, level ~8, next goal Machine Shop.
- **30 min:** all six buildings done, level ~15, every chain past tier 4.

This is a bot model with assumed seconds per action (merge 2.8 s, spawn 1.2 s, feed 3 s, deliver 3.5 s, plus time for discovery cards). **It is not player data.** It shows the loop has no dead ends (stuck = 0) and the build spacing widens (1 → 2 → 4 → 5 → 7 → 8 min apart). Robot automation was deliberately capped at tier 1→2: a version that cascaded to tier 4 made play mostly tapping (merges fell to ~3/min).

## Feel
- Items are drawn 20% larger than their cells; the dragged item leans with motion.
- Tap-tap merges fly together before fusing. The burst colours follow the chain, and tier 5+ shakes the screen.
- New synthesized sound set (`v5/audio.mjs`): bubbly pop + bell ladder by tier and combo, press stamp + arpeggio, robot servo, box rip, iron crack, gift, coin clinks, truck horn, building hammers + fanfare, discovery shimmer, finale.
- Building: hammer + dust → the building drops in with a squash → confetti → its machine flies from the roof onto the board.

## Art (original, rendered in-repo)
No image-generation model is available here. All new art is original three.js models (`tools/art3d/`) with the same lighting and post-processing as v0.5:
- the toy chain (7);
- Toy Press (plain and powered);
- iron box, gift crate, robot arm;
- upgraded producers (3);
- 6 building icons;
- two road vehicles;
- the island in 13 aligned layers (`factory.mjs` → `render-factory.cjs` → `post-factory.py`, which also writes `v5/factory-anchors.mjs`).

Re-render with a static server on :8090 and `npm i --no-save three@0.170.0 esbuild@0.25.11`.

## Verification
- `node --test tests/pf5-core.test.mjs`: 15 tests. They cover the rules, every building, the press, robot, iron boxes, a 6,000-action fuzz and the pacing bounds.
- `tests/pf5-browser.cjs` on four setups: iPhone 13 touch, 320×568, desktop mouse drag and the offline single file. Each checks merge, reveal, delivery, spawn, the build sign on screen, building the workshop, feeding the press to get a toy, the book, and reload persistence.
- **No human playtests.** Next step: give the offline file to 5 new players with no instructions. Note when they first build, whether they understand the press without the hint, and where they stop.

## Known limits
- The art is good programmer 3D, not a professional artist's. There are no characters.
- Spawning is still the most frequent action (~15 taps/min in the model).
- The finale is a celebration only; there is no chapter 2 yet.
- Saves from v0.5 (`pocket-foundry-v3`) are not migrated. v0.6 starts fresh under `pocket-foundry-v6`.

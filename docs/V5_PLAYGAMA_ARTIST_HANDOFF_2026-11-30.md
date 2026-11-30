# Vaultwake Merge: art direction and asset handoff for a human artist (2026-11-30)

**Why.** Playgama Extended QA found: "Fully AI-generated graphics." That is accurate (`docs/V5_PLAYGAMA_VISUAL_ASSET_AUDIT_2026-11-30.md`):

- every image was generated with AI tools, or rendered by code that AI agents wrote;
- the edits on record were made by tools those agents wrote;
- no human has painted or retouched any of it.

Rule 4.3.1 asks for "substantial human refinement of the visuals". Only a person can provide that. This handoff tells that person what to work on first, and how.

**What this is not.**

- Nothing here has been refined by a human yet. No file, document or listing may say otherwise until the work is done.
- The art has not been regenerated or replaced. That needs the owner's approval, and an AI regeneration would not answer the finding.

**The pack:** `release/playgama/art-handoff/`

| File | Content |
|---|---|
| `ASSET_LIST.csv` | 70 files: priority, current size, where each is seen, at what size, the problem, the brief, the delivery spec |
| `1-worksite-renders-to-replace.png` | the 21 worksite renders |
| `1b-target-style-painted-places.png` | the style to match: the game's own painted places |
| `2-home-and-logo.png` | Home picture, logo, Play button, story intro |
| `3-crew-portraits.png` | the four crew portraits |
| `4-early-board-items.png` | generators and the first chapter's board items |

## Priorities, by what a player and a reviewer see first

| # | Assets | Files | Why first |
|---|---|---:|---|
| **P1** | The **Survey Worksite** places, `v5/assets/premium/coast/place-ws-*.webp` (camp, scope, ropes, steps, pool, hoist, door; 3 stages each) | 21 | The one visibly unfinished set. Flat, untextured 3D renders on sand tiles, unlike every other place; the steps read as white blobs. They are on the coast screen from the second area on. |
| **P2** | **Home picture** `coast/home/home-bg.webp`, **logo** `coast/home/logo.webp`, **Play button** `coast/home/button.webp`, the **story intro** `coast/story/*.webp` | 6 | The first screen, the covers and the first launch. The most typical "image model" look: over-detailed stone, uniform glow. |
| **P3** | **Crew portraits** `coast/ui/crew-{bram,ivo,nara,sela}.webp` | 4 | Generated glossy faces, on every order card (28 px) and in every story line (64–76 px). |
| **P4** | **First-chapter board items:** generators `gen-*`, shells, ropes, charts, lamps, the two hand tools, and the three rare items (`copper-offcut`, `pocket-winch`, `route-fold`) | 35 | On the board the whole session, at 37–60 px per cell. `rope-0`, `split-spanner-v2` and `grip-tool-v2` have weak silhouettes. The rare items are flatter than the rest. |
| P5 | The rig chain `rig-4`…`rig-7` (Crawler jack, Bridge rig, Dune hauler, Expedition crawler) | 4 | **Owner decision only.** Modern machinery in a vintage seaside setting is by design (the "Fieldworks" chain of the Rivet Rover). Redraw it only if the owner wants it changed. |

P1–P4 is about 66 files: what a reviewer sees in the first minutes.

## Art direction

**Keep the game's look; make it the hand's.** The game already has a consistent style: bright painted cartoon, warm sand, teal sea, gold trims.

**The brief is refinement, not a new style:**

- **Shapes:** simplify. One clear silhouette per object, fewer micro-details, no AI "noise" in stone, wood or rope.
- **Light:**
  - one key light from the upper left, warm;
  - soft shadow down and to the right;
  - no glow everywhere, only on what matters (the Vault's seam, a lit lamp).
- **Line:**
  - board items: a darker outline of the object's own colour, about 3 px at 192 px, even all round;
  - places: painted edges, no outline (as in the target sheet 1b).
- **Perspective:** places use the same isometric view as sheet 1b, about 30° from above, the object standing on a small patch of ground, transparent around it.
- **Readability at size:** every board item must read at **40 px**. Check each one at that size on the sand cell colour `#f3ede2`.
- **Faces:** the portraits are people the player meets again and again. Give them a drawn, friendly character style that sits next to the item icons, not photographic skin.

**Palette** (from the interface; match it, do not move away from it):

| Use | Colours |
|---|---|
| Sea and teal | `#14a9b0` `#0d8a91` `#38c3cf` |
| Gold | `#f5b40a` `#ffc94a` `#e9a521` |
| Sand and cream | `#fbecd0` `#f4dcb0` `#fffaf0`; board cell `#f3ede2` |
| Coral accents | `#f2663e` `#ff7a59` |
| Ink | `#173a52` `#4a6375` |

## Delivery and integration

**Files:**

- the same **file names and sizes** as listed in `ASSET_LIST.csv`;
- PNG with alpha (or lossless WebP);
- sources (PSD, KRA, SVG) kept by the owner.

**How the code side swaps them in** (any developer or agent):

1. Replace the files in `v5/assets/premium/...`. No code changes are needed: the names stay the same.
2. Run the checks:
   - `node --test tests/v5-*.test.mjs`;
   - the square UI and viewport tests, `tests/v5-playgama-square-ui-browser.cjs` and `tests/v5-playgama-viewport-browser.cjs`. Their screenshots show every screen at 360–1080 squares and on a phone.
3. Rebuild with `node tools/coast-playgama.mjs` and upload the ZIP to the existing draft.

**Records:**

- add each delivered file to `docs/release/VAULTWAKE_ART_RIGHTS_REGISTER.csv`, with the artist, the date and "human-painted" or "human-retouched";
- keep the old line, which records the AI origin;
- update the audit document.

**Rights:** the artist's agreement must assign or licence the work for commercial distribution on Playgama and its partners. Credit is the owner's choice.

## Acceptance checklist

- [ ] Each P1 place reads as the same world as sheet 1b, and stage 1 → 2 → 3 shows clear progress.
- [ ] Home, logo and story look like one hand. The logo reads at 240 px wide.
- [ ] The four portraits read at 28 px on an order card and look like the same artist made the icons.
- [ ] Each P4 item reads at 40 px. Twins are recognisably the same family across tiers.
- [ ] The square UI test and the viewport test pass, and their screenshots look right.
- [ ] The rights register and audit are updated; nothing claims more human work than was done.

**Then:** reply to Playgama support, which item 2 of `release/playgama/SUPPORT_CLARIFICATION_EXTENDED_QA.md` covers, naming the files a human refined.

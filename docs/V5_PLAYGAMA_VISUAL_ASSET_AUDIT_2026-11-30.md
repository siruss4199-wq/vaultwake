# Vaultwake Merge: visual asset audit and improvement plan (2026-11-30)

**Finding (Playgama Extended Certification):** "This game appears to be fully AI-generated."

That is accurate, and this document does not dispute or hide it. See `docs/V5_PLAYGAMA_AI_ART_AUDIT_2026-11-25.md`:

- 264 images, all generated with AI image tools or rendered by code that AI agents wrote;
- processed (cut, framed, recoloured, composited) by tools that AI agents wrote;
- **no human retouching on record.**

Rule 4.3.1 (live, 2026-11-30): "Games can use AI-generated assets, but they shouldn't be built entirely from them … we don't take games that are 100% AI-generated without substantial human refinement of the visuals."

**What this audit is, and is not.** It is an inventory of the shipped build (`dist/playgama`, 263 image files), a defect review done by an AI agent, and a plan. It is **not** human visual refinement, and nothing below claims that any happened.

## 1. Inventory of the shipped build

| Group (folder) | Files | Size (px) | Provenance (rights register) | Quality notes |
|---|---:|---|---|---|
| Item and generator icons (`coast/icons`) | 60 | 192×192, transparent | AI-generated, cut and normalised by scripts | One consistent glossy cartoon style. Framing is consistent: the longest side fills 85–96% of the canvas (median 92%). No halo fringes found by a pixel scan. **Theme outlier:** the "rig" chain (`gen-rig-pilot`, `rig-4`…`rig-7`) is modern construction machinery (excavator, dump trucks) in a vintage seaside setting. **Weak silhouettes at board size:** `rope-0` (thin line, 17% fill), `split-spanner-v2`, `grip-tool-v2`. |
| Interface chrome (`coast/ui`) | 16 | 109–720 | AI-generated, cut | HUD pills, cell, order card, ice overlays and buttons are consistent. **Faces:** the crew portraits (`crew-*.webp`) are the most "generated-looking" files, with glossy faces typical of image models. |
| Places, chapter 1 (`coast/place-*`, beach and observatory) and 2 views (`harbour-view`, `vault-door-thumb`) | 36 + 2 | 256–360 | AI-generated, cut | Consistent painted isometric style. |
| **Places, worksite (`coast/place-ws-*`)** | **21** | 360 | **Rendered by WebGL code written by an AI agent** | **Clear defect: a different style.** Flat, untextured clay-like models on sand tiles with grey drop shadows. `place-ws-steps-*` read as white blobs. Every other place is a detailed painted illustration. They look like placeholders. |
| Places and stories, chapters 3–6 (`hidden-harbour`, `answering-light`, `keepers-promise`, `lowwater-passage`) | 108 | 241–1024 | AI-generated, cut, composited | Consistent with chapter 1. Story panels are full illustrations. |
| Home, logo, button (`coast/home`) | 3 | 900–1200 | AI-generated; logo subtitle redrawn by a script (Liberation Serif) | The Home picture and the logo are the first things a reviewer sees. Typical image-model rendering (over-detailed stonework, glowing orb). |
| Story intro (`coast/story`) | 3 | 941×1672 | AI-generated | Same style as Home. |
| Chapter banners, maps, rare items (`premium/*`) | 14 | 192–1200 | AI-generated | `copper-offcut`, `pocket-winch` and `route-fold` are rare-item art in a slightly different, flatter style from the board icons. |
| Marketing (covers, screenshots in `release/playgama/`) | – | – | The covers reuse the Home art and logo; the screenshots are of the game | They inherit everything above. |

**Interface code:**

- Layout, CSS, typography and the line icons were all written by AI coding agents.
- **Typography:** no bundled font. The page uses the device's system UI font, with `ui-rounded` on Apple devices only, so lettering differs between Windows, Android and Apple. One label uses Georgia italic.
- **Shadows and corners:** 15 different `drop-shadow` values and 13 `border-radius` values across `coastal.css`. The variation is moderate, not jarring.

## 2. Changes made in this round (by an AI agent, not a human artist)

- **The page under the game is the coast's own sea colour on Playgama.** No dark strip can show at any window size. See the square-window finding in `docs/V5_PLAYGAMA_EXTENDED_QA_2026-11-30.md`.
- **No art was regenerated, repainted or replaced.** Regenerating the art style needs the owner's approval, and an AI regeneration would not answer this finding anyway.
- **Not changed, and why:**
  - **Icon resizing:** the framing is already consistent; resizing by filled area would enlarge thin items and shrink round ones.
  - **Unifying shadows and corner radii:** these styles are shared with the CrazyGames build and its visual tests. The gain would be small for the risk, and it is not what 4.3.1 asks for.

## 3. What needs a human (REQUIRES HUMAN VISUAL REVIEW)

In priority order, by how often the player and the reviewer see it:

| # | Asset(s) | Problem | What a human artist should do |
|---|---|---|---|
| 1 | `place-ws-*` (21 renders) | Placeholder-looking 3D renders in a different style | Paint or redraw the worksite places in the painted isometric style of the other places, or replace the worksite area's art |
| 2 | `coast/home/home-bg.webp`, `logo.webp` | First impression; typical image-model look | Retouch: simplify the stonework detail, unify the lighting, hand-letter or hand-correct the logo |
| 3 | `coast/ui/crew-*.webp` (4 portraits) | Glossy generated faces | Redraw or retouch the portraits so they match the icons' outline and shading |
| 4 | First-chapter board items: `shell-*`, `rope-*`, `chart-*`, `lamp-*`, `gen-*` (about 30) | AI rendering; `rope-0` and the hand tools have weak silhouettes | Retouch outlines and silhouettes, then check them at 50–64 px |
| 5 | `rig` chain (`gen-rig-pilot`, `rig-4`…`rig-7`) | Theme mismatch (modern construction machinery) | Redesign as period rigging or salvage gear, or confirm the owner wants it |
| 6 | Rare items (`copper-offcut`, `pocket-winch`, `route-fold`) | Flatter style than the board icons | Match the icon style |
| 7 | Interface typography | System font differs by device | Choose and bundle one rounded display font (OFL) for titles and numbers (owner decision; adds about 50–100 KB) |
| 8 | Covers and screenshots | Inherit the above | Re-shoot after 1–4 |

Options 1–4 cover what a reviewer sees in the first minutes (about 60 files), which is the "substantial human refinement" the footnote describes. None of this has been started, and none of it can be done by this agent.

## 4. Copyright and licence risk

- The images are AI-generated with ChatGPT, per the owner's statement (`docs/release/VAULTWAKE_ART_RIGHTS_REGISTER.csv`). There is no third-party art in the build.
- Audio is CC0 (`v5/assets/audio/LICENSES.md`). The logo font is Liberation Serif (OFL). The Bridge is LGPL (`playgama-bridge.LICENSE`).
- **Known risk:**
  - the copyright status of purely AI-generated images, which a human retouch would also strengthen;
  - the open owner decisions D (OpenAI policy) and F (trademark and name) in the release checklist.

## 5. Support question

See `release/playgama/SUPPORT_CLARIFICATION_EXTENDED_QA.md`, item 2: which of (a) retouching about 60 most-seen files, (b) replacing specific assets, or (c) something else Playgama requires for 4.3.1.

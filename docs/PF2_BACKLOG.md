# Pocket Foundry 2.0 — backlog & status
Status legend: **coded** (in repo) · **tested** (automated checks pass) · **measured** (human data) · **open**.
Human playtest data: **none yet** — every gate below that needs testers is UNVALIDATED.

| ID | Scope | Status | Evidence |
|---|---|---|---|
| PF2-00 | Audit HEAD `a312b85` (CI run 48926059930 green), freeze baseline A (`v4/index.html`, save `pocket-foundry-v1`), spec in `docs/PF2_DESIGN.md` | done | baseline tests re-run locally, still pass |
| PF2-01 | Pure core: `v4/core/factory-config.mjs`, `factory-engine.mjs`, `factory-presentation.mjs`; 4x4 board, Press recipe, exact event simulation, save validation | coded + tested | `tests/pf2-core.test.mjs` (24 tests incl. 10k fuzz) |
| PF2-02 | Portrait UI `v4/machine.html`, first-minute flow, L2 upgrades with before/after income, Standard/Precision, belt + machine motion from real job progress | coded + tested | `tests/pf2-browser.cjs` — 6 viewports, touch + mouse, reload, hide/resume, settings, offline build |
| PF2-03 | Economy simulator `scripts/pf2-economy-sim.mjs`; quick sale removed; commissions added | coded + simulated | `docs/PF2_EXPERIMENTS.md`; no human C/A comparison yet |
| PF2-04 | Art: original inline-SVG parts (4 families × 5 tiers), 3 machines × 4 levels with real moving mechanisms, tokens, icons; synthesized SFX | first pass coded | contact sheet `tools/contact-sheet.html`; needs owner art review on a real phone |
| PF2-05 | Workshop (5x5, L3, stock assist), commissions | coded + tested | engine + browser tests; pacing unmeasured |
| PF2-06 | Export bay (6x6, fluid/electronics, L4) | coded + tested | 6x6 layout test at 320x568 (cells ≥40px) |
| PF2-08 | v0.3 review: assist removed, tool sockets, player-chosen goals, no solved hints | coded + tested + simulated | E5/E7/E8; `tests/pf2-core.test.mjs` (30), `tests/pf2-browser.cjs` (tools mouse + touch) |
| PF2-09 | Line B "kit line" (3 designs compared, kit chosen), Advanced floor, finite commission book | coded + tested + simulated | E6/E7; `scripts/pf2-line2-configs.mjs`; browser test `line B` |
| PF2-10 | Save schema v2 + v1 migration | coded + tested | fixture `tests/fixtures/pf2-v1-save.json` in node + browser |
| PF2-07 | Release QA, cover, platform review | open | owner approval required; nothing published |

## Next actions (in order)
1. Owner / fresh testers play `Pocket_Foundry_v0.3.0.html` for 20–30 minutes and send the playtest log (Settings → Download playtest log). Key questions are in `docs/PF2_EXPERIMENTS.md` → Open questions.
2. Measure real action pace from the logs. If players reach "all content" before ~20 min, add a Line B product or more Lv-4 cost. If they stall, lower the Second line cost.
3. If testers miss tools, add a one-time pulse on a machine the first time a T2 part is made.
4. Device art review of Line B silhouettes at 320 px; sound pass for Line B (bend, strap).

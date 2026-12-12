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
| PF2-06 | Export bay (6x6, fluid/electronics, L4) coded; **line 2 not built** | partial | 6x6 layout test at 320x568 (cells ≥40px) |
| PF2-07 | Release QA, cover, platform review | open | owner approval required; nothing published |

## Next actions (in order)
1. Owner / fresh testers play `Pocket_Foundry_Machine.html` (Gate 1: understand first machine, install < 30 s, first crate < 60 s). Collect the Settings → "Download playtest log" JSON.
2. If Gate 1 passes: line 2 (independent buffers already supported by the engine) so content reaches 15–30 min.
3. Art review on device; second art pass where silhouettes confuse (Gearbox vs Relay at 40px is the likeliest risk).
4. Contract v2 (ship N Precision crates for a one-off bonus) only if testers lack mid-term goals.

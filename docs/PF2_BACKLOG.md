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
| PF2-11 | v0.4 game feel: merge pitch ladder + combo, tier spark rings, install jolt/dust/rate tag, tool snap, coin arc + wallet count-up, haptics (toggle) | coded + tested | browser suite 16 scenarios; feel itself unvalidated |
| PF2-12 | v0.4 pacing: tools at 3rd build, milestone fork, post-fork costs ×1.2 | coded + tested + simulated | E9/E10; first-5-min idle 19→6 % (bot) |
| PF2-13 | v0.4 merge quality: chain merges (preview badge, setting), 6 s undo | coded + tested + simulated | E11; core + browser tests |
| PF2-14 | v0.4 A→B clarity: conveyor strip under the line, feed token, "stops kits" warning | coded + tested | E12; phone screenshots at @2x/@3x |
| PF2-15 | Playtest kit + telemetry summary (first-times, chains, undos, gaps >20 s) | coded | `docs/PF2_PLAYTEST.md`; **no human data** |
| PF2-16 | CI: pipefail, server readiness loop, sim sanity gate, no fixed sleeps in flaky checks | coded | workflow `dispatch-test.yml` |
| PF2-07 | Release QA, cover, platform review | open | owner approval required; nothing published |

## Next actions (in order)
1. Run the uncoached playtest in `docs/PF2_PLAYTEST.md` with 5–8 new players on v0.4.0 and collect the logs.
2. Apply the decision rules in that file before changing anything else.
3. Only after the playtest: decide on content length (fast players finish in about 20 min). Line C and prestige stay frozen until humans show that the core loop holds.
4. Art: grow the hall visibly with progress; record or design richer foley for the press, strap and ship sounds.

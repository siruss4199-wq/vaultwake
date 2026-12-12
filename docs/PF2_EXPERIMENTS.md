# Pocket Foundry 2.0 — experiments log
Distinguishes **simulated** (bot through the real engine), **automated** (Playwright) and **human** evidence. No human sessions recorded yet.

## E1 — Simulation contract (automated)
Hypothesis: an exact integer-time event scheduler gives the spec rates with no rounding drift.
Evidence: `tests/pf2-core.test.mjs` measures steady-state throughput over 120 s for six slot/recipe combinations; all within ±0.5 crates/min of `min(press/stock, assembler, packer)`. First crate 8.8–9.0 s after install (spec ~9 s). Buffers never exceed 6 incl. in-flight reservations; long block then unblock releases at most 1 crate per step; reload restores identical state and identical future.
Decision: keep the event scheduler (1 min = 3,326,400 units; 100 ms step = 5,544 units).

## E2 — Quick sale (simulated reasoning)
Hypothesis (spec): selling parts for 3×2^tier must never beat machines.
Finding: stock is free, so one stock tap (2 × T0) + 2 sell taps = 6 G per 3 actions. At 2–3 actions/s that is 240–360 G/min, above L1 factory income (90 G/min). Any non-zero part price is a tap-farm.
Decision: **quick sale removed** (spec permits). Scrap stays free and gives nothing.

## E3 — Dead waiting (simulated, 600 active seconds, `scripts/pf2-economy-sim.mjs`)
Hypothesis: with spec costs, players always have a meaningful action.
Finding (before commissions, casual 3 s/action bot): 100 of 200 action slots had nothing useful to do; longest wait with parts ready but coins short: 120 s (Export bay 400 G). At 1.5 s/action: 295 of 400 idle.
Change: optional 3-part **commissions** after the Workshop (fixed reward = 1.2 × Σ 3·2^tier, next one after 10 crates ship, no expiry, free skip, deterministic rotation).
Result (same bot): idle slots 100 → 39 (3 s pace) and 295 → 159 (1.5 s pace). Income +18–41 %; commissions stay below passive income because availability is tied to crates shipped.

| policy (3 s/action, 600 s) | crates | earned G | end levels P/A/K | notes |
|---|---:|---:|---|---|
| balanced (bottleneck-first + commissions) | 320 | 2219 | 4/4/4 | all L4 by 588 s |
| balanced, ignores commissions | 314 | 1885 | 4/3/4 | 100 idle action slots |
| press-first | 195 | 1216 | 3/3/1 | stage time ~31 % blocked (press outruns line) |
| assembler-first | 237 | 1476 | 1/4/3 | ~25 % starved (press-limited) |
| packer-first | 236 | 1471 | 1/3/4 | ~25 % starved |
| idle after Press | 177 | 885 | 1/1/1 | baseline |

Interpretation: upgrade choice matters (bottleneck reasoning beats single-stage rushing by ~50 %), which is the intended depth. Timeline of the balanced bot: Press 3 s → first crate 12 s → first upgrade 33 s → Workshop 102 s → Export bay 312 s → all L4 588 s. **These are bot times, not human times.** Humans will be slower; content for a fast player currently ends around minute 10–15 (line 2 not built).

## E4 — Layout (automated)
320×568: 4x4 cells 48 px; 6x6 cells ≥ 40 px after the compact-height layout (header floats in the factory wall band, goal chips icon-only, stock + Build + Settings on one row). No clipping or horizontal overflow at 320/360/390/430 px phones and 768/1280 desktop.

## Open questions for human tests
- Do players read the line (stock → goods → crate) without coaching?
- Is the bottleneck hint enough to make upgrade choice feel like a decision?
- Is free T1 stock assist making merges feel pointless? (bot uses it heavily)

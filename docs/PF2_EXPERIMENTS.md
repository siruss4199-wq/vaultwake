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

## E5 — Critical player review of 0.2 (`3cbe5a6`), written before changes
Played as a player (bot traces + manual reasoning; no human testers).
- **Merging went hollow after the Workshop.** The free "Stock assist" handed out T1 parts. In a 30-min balanced bot run it was used 257 times against 144 merges; without it the same bot merged 282 times. One button made half of the core verb optional.
- **The game solved itself.** The goal card always pointed at the bottleneck, the info bar said "Bottleneck: X — upgrade it", the product bar showed computed G/min per product and the Machines drawer showed "Best product". There was no decision left to make.
- **Content ran out at about 10 active minutes.** The last machine was built at 588 s. After that, 20 minutes of the same commissions repeated (39 delivered). This is the grind the brief warns against.
- **Line 2 did not exist.** The 6×6 board and the extra families had nothing new to feed.

## E6 — Line 2 design comparison (`scripts/pf2-line2-configs.mjs`, steady-state model, cost multiplier 2.2)
Three candidates were tested with a greedy bot, line-A-first and rush-B orders, and 300 random upgrade orders:

| design | greedy G | random median G | best/worst spread | product flips | coupling to Line 1 |
|---|---:|---:|---:|---:|---:|
| **Kit line** (B needs a Line A good per kit) | 10 033 | 5 749 | 1.75 | 3 | 28 % |
| Furnace (batch line) | 10 909 | 6 350 | 1.72 | 1 | 0 % |
| Duplicate line, bigger numbers | 10 784 | 6 437 | 1.68 | 1 | 0 % |

Chosen: **Kit line**. It earns slightly less on paper, but it is the only design where the two lines interact:
- Precision on Line A starves kits.
- Line A packer upgrades lose value while kits absorb A's goods.
- Brackets are the independent fallback.

The other two designs reduce to "the same decisions twice". With a cost multiplier of 1, all designs ended equal and content maxed out at about 18 minutes, so costs were raised.

## E7 — v0.3 economy (`scripts/pf2-economy-sim.mjs 1800 3000`, one bot action every 3 s, 30 simulated active minutes)
Cells are earned G / income G·min⁻¹ / milestones bought. Idle% is the share of bot actions with nothing useful to do, per window (0–5, 5–10, 10–20 and 20–30 min).

| strategy | 5 min | 10 min | 20 min | 30 min | idle% | longest gap between unlocks | all content done |
|---|---|---|---|---|---|---:|---|
| smart (best gain/gold, knows the model) | 1004/210/1 | 3090/412/3 | 9759/675/4 | 20074/999/4 | 19/0/0/0 | 150 s | 26.0 m |
| greedy (cheapest first) | 932/180/1 | 2789/380/3 | 9816/726/4 | 19650/891/4 | 19/0/0/0 | 201 s | 27.5 m |
| random order | 672/150/1 | 2475/380/3 | 8795/624/4 | 17532/933/4 | 31/0/0/0 | 156 s | 28.1 m |
| rush Line 2 | 834/144/1 | 2557/294/3 | 8615/693/4 | 17950/905/4 | 19/8/0/0 | 192 s | 28.3 m |
| Line A only | 1020/210/1 | 2511/220/2 | 8012/405/2 | 13270/450/2 | 19/0/0/28 | 147 s | 12.2 m |
| no tools | 1004/180/1 | 2429/342/3 | 8804/542/4 | 16632/740/4 | 27/27/13/10 | 171 s | 28.9 m |
| no commissions | 754/216/1 | 2083/330/3 | 7831/768/4 | 17665/1110/4 | 19/0/0/25 | 186 s | 28.2 m |
| Line B on brackets only | 1004/210/1 | 2967/327/3 | 8537/505/4 | 15356/648/4 | 19/0/0/6 | 183 s | 29.4 m |
| Line A kept on Precision | 932/238/1 | 2974/352/3 | 8678/432/3 | 14330/432/3 | 23/0/0/0 | 924 s | never |
| idle (press only) | 435/90/0 | 885/90/0 | 1785/90/0 | 2685/90/0 | ~100 | — | — |

Findings:
- **No dominant strategy.** Smart, greedy, random and rush finish within 13 % of each other at 30 minutes. Mistakes cost a few minutes, not the run, which matches the recoverable-mistakes goal. Ignoring Line 2 costs about 35 %.
- **Tools carry the mid-game.** Without them the bot has nothing useful to do 27 % of the time in minutes 5–10. With them it is never idle between 5 and 30 minutes.
- **Commissions are now worth a little, not mandatory.** Skipping them gives 12 % less at 30 minutes. An earlier v0.3 draft had flat rewards: skipping earned *more* (a trap). Rewards now add 45 s of current income. The deck is finite (12 cards) and the gaps grow.
- **Brackets were a dead end in a draft.** Advanced Floor required 20 kits, so the bracket bot stalled for 828 s. The requirement became "25 Line B crates", and brackets now finish at 29.4 min.
- **Known trap (by design, with feedback): keeping Line A on Precision starves kits.** The bot never adapts and stalls for 924 s. In the game the Kit Bench shows "Needs A goods" and a banner says "Waiting: Line A makes Precision". Whether players notice is **unvalidated**.
- **Cliffs:** the longest wait between unlocks is 150–200 s for engaged strategies. The first 5 minutes have the most dead time (about 19 % of actions), saving 110 G for the Workshop.
- **Content length depends on pace.** At 1.5 s per action (an expert who never misclicks) content runs out at about 20 min, and idle reaches 76–84 % in minutes 20–30. At 3 s it lasts 26–29 min. At 6 s it is still unfinished at 30 min. Real human pace is **unmeasured**.

## E8 — v0.3 changes driven by E5–E7
1. **Stock assist removed.** Stock taps give 2 raw parts at first, then 3 after the Workshop and 4 after the Advanced Floor. Every T1+ part is merged by the player.
2. **Tool sockets** (Workshop): fit any merged part onto any machine for +10/20/35/50 % (T1–T4). The old tool swaps back into the same cell. Tools are removable, so mistakes are recoverable. They give merges a permanent sink.
3. **The player chooses goals.** Tapping a machine makes it "YOUR GOAL". Previews show only that machine's own speed (for example 32 → 44/min). After building, a toast reports what the *factory* gained, or says "output is unchanged — another machine is holding the line back". The bottleneck tip, the "best product" row and per-product income were removed. Status lights still show what each machine waits for.
4. **Line B (Second line milestone, 800 G):**
   - Frame Press → Kit Bench → Strapper, with new silhouettes (press brake, rotary table, strapping arch) and a different hall (hazard band, green-grey wall).
   - Kits sell for 16 G and consume one Line A Standard good each. Brackets sell for 6 G and are independent.
   - The A/B switch sits in the product bar, and a banner shows the feed (A goods n/6) or the starvation cause.
5. **Commissions:** a finite order book of 12 cards, a gap of 12 + 6·n crates, and rewards that scale with income. "Later" moves a card to the back of the book.
6. **Advanced Floor (1600 G):** Line B Lv 3–4 and 4 parts per tap.
7. **Save schema v2 with migration from v1** (0.2 saves keep coins, board, machines, job progress and a pending commission). Tested in node and in the browser with a real 0.2 save fixture.

## Open questions for human tests
- Do players read the line (stock → goods → crate) without coaching?
- Without the bottleneck hint, do players find the slow machine from status lights + post-build feedback, or do they feel lost?
- Do players discover tools (drag a merged part onto a machine) from the one-line tip?
- Do players notice that Precision on Line A starves kits?
- Real action pace: is it nearer 3 s (content ≈ 27 min) or 1.5 s (≈ 20 min)?

## E9 — v0.4 diagnosis: idle in the first five minutes
Script: bot run with per-window idle counts (`scripts/pf2-economy-sim.mjs`, idle% column). In v0.3, idle in minutes 0–5 was 19 % (smart), 19 % (greedy) and 31 % (random).
Cause: before the Workshop (110 G), the bench had **no merge sink**. Tools opened only with the Workshop, so after the first two upgrades a player could only wait for coins. The "gap" was a missing decision, not a missing reward.

Changes (no new currency, no timers):
1. **Tool sockets open at the 3rd build** (`TOOL_GATE_BUILDS = 3`), not at the Workshop. Merged parts become worth something from about minute 2. A toast plus a pulse on the machines introduce them.
2. **Milestone fork.** Export bay and Second line both need only the Workshop, so the player chooses which one comes first. When both are met, the goal card says "Choose your next expansion". Advanced floor needs both.
3. **Costs after the fork ×1.2.** Without this, content ran out at 23.8 min at the 3 s pace.

## E10 — v0.4 economy (bots, not humans)
`node scripts/pf2-economy-sim.mjs 1800 <pace>`. Cells: earned G / income per minute / milestones.

| pace | strategy | 5 m | 10 m | 30 m | idle % (0–5 / 5–10 / 10–20 / 20–30) | all content |
|---|---|---|---|---|---|---|
| 3 s | smart | 1227/252/2 | 3629/478/3 | 22013/999/4 | **6**/0/0/0 | 25.9 m |
| 3 s | exportFirst | 1273/216/2 | 3877/454/3 | 21030/999/4 | 6/0/0/0 | 26.8 m |
| 3 s | greedy | 1227/240/2 | 3745/384/3 | 20677/999/4 | 6/0/0/0 | 27.3 m |
| 3 s | random | 1178/198/2 | 2859/313/3 | 18111/933/4 | **9**/0/0/4 | 29.3 m |
| 3 s | noTools | 1076/210/2 | 3050/364/3 | 16905/740/4 | 38/15/18/6 | — |
| 3 s | precisionA (trap) | 1400/319/2 | 3392/346/3 | 14082/432/3 | 6/0/9/0 | stall 957 s |
| 1.5 s | smart / random | 1694 / 1560 | 6376 / 5409 | 28077 / 24026 | 12/0/13/**99** | 20.3 m / 23.9 m |
| 6 s | smart / random | 937 / 625 | 2243 / 2007 | 13714 / 12211 | 2/0/0/0 | not finished |

Findings:
- **First-five-minute idle fell from 19 % to 6 % (smart) and from 31 % to 9 % (random).**
- **The thoughtful player's advantage grew without becoming dominant.** Smart vs random was about +15 % at 30 min in v0.3. Now it is +22 % at 30 min, +27 % at 10 min, and income is +53 % at 10 min. Every strategy still finishes the content, so mistakes cost minutes, not the run.
- **The fork is balanced but feels different.** At 30 min, Second-line-first and Export-first differ by about 5 %. Export-first is ahead at 10 min, and Second-line-first is ahead at 20 min.
- **Fast experts still run out of content at about 20 min** (1.5 s pace, idle 99 % in minutes 20–30). This is a content-length problem that v0.4 deliberately does not solve: the content freeze applies.
- The sim now **fails** (exit 1) if, at a pace of 3 s or faster, the planned bot cannot finish, or if random play out-earns planned play. CI runs it with pipefail.

## E11 — merge quality after hundreds of actions
A 30-min bot run makes about 400 merges. That count is right for a merge game. The issue was that every merge was the same pair tap.
- **Chain merges:** a merge result fuses with an identical orthogonal neighbour, and so on (value is conserved, and chains are previewed with a "×N" badge on the target). Placement becomes the skill, and one decisive tap replaces several taps. Chains can be turned off in Settings.
- **Measured on bots:** smart did 436 merges with 386 taps (11 % fewer taps) and about +7 % G at 30 min compared with `noChain`. The bot does **not** arrange parts for chains, so a human who plans placement should get more. That is unmeasured.
- **Undo** (6 s, last merge only, bench only, never factory time) makes experimenting with chains safe.
- **Escalating feedback:** pitch steps up with tier, chain length and quick combos (merges within 1.6 s); the spark ring grows with tier; chain steps land 130 ms apart.

## E12 — making A→B visible
Old: a text pill ("A goods 3/6") sat over the line art, and on phones it covered the wallet (screenshot review at 390×844 @3x).
New: a **conveyor strip** under the line, outside the HUD:
- On Line A it shows Standard ▸ [6 good slots] ▸ Line B. A token flies from the assembler into the strip each time a good is fed.
- On Line B it shows Line A ▸ [slots] ▸ Kit Bench.
- When Line A makes Precision, the strip turns rust red with a crossed-out Precision box ("Line A on Precision · No kits").
- The Precision button on Line A says **"stops kits"** before the player taps it.

The player is told in advance, sees the effect happen, and the effect can be undone with one tap. Whether players notice it is **unvalidated**.

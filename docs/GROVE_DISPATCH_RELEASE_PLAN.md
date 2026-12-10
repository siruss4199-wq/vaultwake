# Grove Dispatch — 14-day MVP plan
Status: proposed working plan, 2026-12-10. Preserve Vaultwake main; work on grove-dispatch only; no paid services. Desktop mouse and mobile portrait touch, no landscape requirement. Reuse merge engine, art pipeline, persistence, SDK adapter and tests; make gameplay and visual identity distinct rather than a reskin.

## Evidence and internal targets
See VAULTWAKE_RETENTION_BASELINE.md. Previous all-device average 3:36, mobile 2:54, desktop 4:18; 21.91% of page visitors reach 1 min (mobile 14.34%, desktop 40%); 4.12% reach 10 min; D1 0%, CTR 1.2%, loading 4.2s, gameplay crashes 0.98%. Aim for 10–15 min average, mobile 10+ min, 60%+ visit-to-1min including mobile, 20%+ visit-to-10min, D1 10%+, CTR 2.5%+, load around 3s and gameplay crash below 0.2%. These are internal stretch targets, not confirmed platform thresholds. Funnel stages indicate where losses occur, not their causes. Exact launch build and cohort window remain unknown.

## Work plan
| Days | Work | Acceptance gate |
|---|---|---|
| 1–2 | Redesign first-use experience: one prominent goal, starter pair and free space, large readable item silhouettes, tap/tap and drag, first order one tap, defer secondary HUD. Inspect SDK timing and no dead-end board. | New testers independently identify action in <=5s, first merge <=10s, first delivery <=30s (targets); core and 320/360/390px portrait plus desktop smoke tests. |
| 3–5 | Make factory core distinct: first automation trial within 60–90s target, unlock based on action not a mandatory timer, visible production modes (focus chain vs balanced, speed vs yield), preview drops; upgrade meaningful, reserve spaces and recovery. | At least two genuinely useful play strategies; no forced energy/timer, no unattended/background metric inflation, automated and manual controls coexist. |
| 6–7 | Rebalance order generation and restoration; add special contracts and visible factory expansions; avoid runaway repeat deliveries. Design first 15 min and 30+ min path. | Simulation covers 2,400+ actions with valid state; no unrecoverable full board; actual novice session times documented separately. |
| 8–10 | Establish original art identity, readable tier silhouettes, workshop upgrade visuals, compact HUD, consistent board, animation and sound. Produce two truthful thumbnail variants. | Human visual review on physical portrait phone and desktop, no clipping/rotation; original assets/licensing review. |
| 11–12 | Human playtests (aim 10–20 fresh volunteers, balanced devices); capture first action, first merge, delivery, auto unlock/activation, 1/3/5/10/15 min and optional next-day return; ask why they stopped. Fix largest observed friction first. | Report sample and denominator, no forced play, no simulated humans, no proxy claims about CrazyGames KPIs. |
| 13–14 | Prepare standalone live test build and separate release package, verify current CrazyGames policies and SDK requirements; check load, save/resume, audio, pause/visibility and responsive layout. | All release-blocking defects resolved, user approves test build after major changes, actual publication only when readiness gates pass. |

## First-session pacing (hypotheses)
0–10s first merge; 10–30s first delivery; 30–60s board opens and next visible goal; 1–2m trial automatic production; 2–4m second workshop and choose production focus; 4–6m multi-chain contract; 6–10m meaningful machine upgrade and expansion; 10–15m export contract and next long-term goal. Unlock by progress, not wall clock.

## Measurement and ownership
Game design: core loop, pacing, economy and original art direction. Engineering: branch implementation and build. QA: repeatable simulation, browser and actual device checks. Release: cover assets, package and platform compliance. Roles describe responsibility, not separate active agents.
Use local or consented playtest events only, no personal data, no analytics manipulation. CrazyGames actual conversion is 1-minute reach / visits; report start-to-1min separately. Average active playtime is not guaranteed by a long level. Stage targets: internal test first 6 min mean, then 10+; small samples are directional, not launch guarantees. Check current platform scoring before submission.

## Current state
As of creation, existing combo and optional auto-production 4/10/20-delivery baseline is implemented. GitHub Actions runs 48453506788 and 48453996176 passed. First-minute redesign, new art, real human playtests, independent live deploy, verified launch performance not complete. Day 1–2 tasks are next. Do not publish solely because 14 days elapsed.

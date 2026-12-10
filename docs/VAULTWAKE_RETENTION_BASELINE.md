# Vaultwake launch evidence — Grove Dispatch design baseline
Source: owner-supplied CrazyGames Developer Portal screenshots showing November 11–12, 2026 chart dates. The exact submitted build and cohort windows are not established; don't equate the current V4.5 source to the published build without checking.

| Metric | Reported |
|---|---:|
| Average playtime, all devices | 3m36s |
| Desktop playtime | 4m18s |
| Mobile/tablet playtime | 2m54s |
| Conversion to 1-minute play, all devices | 21.91% |
| Desktop conversion | 40.00% |
| Mobile/tablet conversion | 14.34% |
| 10-minute funnel, all devices | 4.12% |
| D1 / D7 retention | 0% / 0% |
| CTR | 1.2% |
| Impressions | ~30k |
| Players / plays | 155 / 165 |
| Load time | 4.2s |
| Load / gameplay crash rate | 0% / 0.98% |
| Old scoring, desktop and mobile | 3/15 each |

Funnel counts: 388 visited, 191 load started, 177 play started, 85 reached 1 minute, 16 reached 10, 4 reached 30, 1 reached 60. Conditional transitions: 92.7% loading to play, 48.0% play to 1 min, 18.8% 1 min to 10 min. Mobile conversion is 25.66 percentage points below desktop. Reasons for pre-load exits and early play exits are unknown. Dashboard totals and funnel counts may differ by metric definition; don't force reconciliation.

## New priorities (design decisions, not proven fixes)
P0: first interaction within 5s of usable board, first satisfying merge within 10s, first order in 20–30s, one clear action at a time. Prefer one free starter lane with visually distinct matching pieces and no mandatory extra confirmation; verify on actual portrait phone and mouse. Preserve 8x8 engine but avoid exposing unnecessary complexity at start.
P0: show first automation benefit by first 2–3 deliveries or 60–90s in novice testing; no waiting gate. Existing 4/10/20 delivery unlock experiment is a baseline to compare, not a proven pacing curve.
P0: verify 360/390px portrait, touch accuracy, no overlays and all core actions accessible. Fix any deadlocked board with a clear deterministic recovery action.
P1: meaningful production choices, visible next unlock, longer-term workshop goals, continue save and next-day reason to return.
P1: distinct truthful cover artwork; target clarity at thumbnail size.
P1: locally measure first merge/delivery/automation activation, 60s, 3m, 5m, 10m and next-day returns in consented playtests; avoid external tracking by default.

## Proposed experiment targets (internal, not platform acceptance thresholds)
First iteration: 40% visit-to-1min, 6 min average, 10% visit-to-10min; longer goal 60%+ visit-to-1min, 10+ min average, 20% visit-to-10min, D1 10%+, CTR 2.5%+. Report each device separately. No fake activity, passive-tab time or synthetic analytics. Human tests required; simulator validates only game rules.
Current official Basic Launch guide: CTR joins playtime, conversion and D1 for launches/restarts from 2026-11-23. Strong titles often achieve 10+ min and D1 10–15%; top performers conversion 80%+. These are reference benchmarks, not a guarantee of Full Launch. https://docs.crazygames.com/resources/basic-launch-metrics/

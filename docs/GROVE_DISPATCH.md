# Grove Dispatch (working title)
Independent prototype branch based on Vaultwake V4.5 commit 11896b9a33870b3d09e9ca090de775b08539bd21. Original main branch is untouched.

- Existing 8×8 merge board, 60 items, 3 producers, 18 restoration milestones and local vector art retained.
- Energy is no longer consumed or required; board space is the limiting resource.
- Consecutive deliveries to different slots earn +10/20/30/40% coins, repeating a slot resets the chain. No clock pressure. Order rewards preview the actual bonus.
- New requests have no timed bonus. Independent local save key. Reused artwork and restoration content are temporary; this is not a commercial release.
- Open v4/index.html through a static HTTP server; use v4/crazygames.html only for SDK integration testing.
- Test: node --test tests/dispatch-core.test.mjs. Physical-device QA, session length, visual polish and independent deployment remain unverified.

## Retention experiment 02: goal 10+ minutes average
Vaultwake reported average below 4 minutes; actual churn distribution unavailable. Hypothesis: repetitive manual production and late changes in play cause early exits. First 3 milestones are cheaper and use more accessible crafts, with new workshop at milestone 3. Optional auto production unlocks after 4 deliveries, faster after 10 and 20. Active visible game only, no offline production, pauses at three empty cells. No energy gate or mandatory timer. Target 0–2 minutes early rewards, 2–4 new workshop and auto, 4–8 speed upgrade, 8–15 export loom; timings are hypotheses, not measured. Avoid claiming 10 minute average before real user sessions. Record first delivery, first restoration, auto unlock/activation, second producer, 5/10/15 minute reach in playtest. CrazyGames official Basic Launch guide cites successful titles often averaging 10+ minutes: https://docs.crazygames.com/resources/basic-launch-metrics/. Existing browser fixture incorrectly expected hidden fourth order; select from full order panel instead.

## First-minute experiment 03
Baseline evidence: docs/VAULTWAKE_RETENTION_BASELINE.md. Fresh board has five free cells, a single starter request requiring one merge of the two highlighted seeds, and one-tap explicit delivery. Other requests become visible after delivery. Auto trial unlocks at three deliveries instead of four. No changes to existing saves. Compare actual fresh-user first action/merge/delivery times and mobile conversion. This does not yet establish improved human retention.

# Grove Dispatch (working title)
Independent prototype branch based on Vaultwake V4.5 commit 11896b9a33870b3d09e9ca090de775b08539bd21. Original main branch is untouched.

- Existing 8×8 merge board, 60 items, 3 producers, 18 restoration milestones and local vector art retained.
- Energy is no longer consumed or required; board space is the limiting resource.
- Consecutive deliveries to different slots earn +10/20/30/40% coins, repeating a slot resets the chain. No clock pressure. Order rewards preview the actual bonus.
- New requests have no timed bonus. Independent local save key. Reused artwork and restoration content are temporary; this is not a commercial release.
- Open v4/index.html through a static HTTP server; use v4/crazygames.html only for SDK integration testing.
- Test: node --test tests/dispatch-core.test.mjs. Physical-device QA, session length, visual polish and independent deployment remain unverified.

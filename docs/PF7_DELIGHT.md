# Pocket Foundry: Toy Factory v0.7.0 — "Delight" milestone

Builds on v0.6.0 (commit `fc9cacd`). The art direction, merge board, growing island and core
loop are unchanged. This milestone is about **how play feels minute to minute**: more and better
celebrations, less tapping, a livelier factory, and goals between the big buildings.

Play: `dist/Pocket_Foundry_ToyFactory_v0.7.0.html` (one offline file) or `v5/index.html`.
Playtest build: add `?playtest` (export buttons and the producer experiment switch in the
Collection book). Nothing is uploaded; the observer exports the JSON by hand.

All numbers below come from the **pacing model** (`tools/pf5-pacing.mjs`): a goal-driven bot that
plays the real rules with assumed seconds per action. It is a model, not player data. No human
playtest has happened yet.

## What changed

| Area | v0.6.0 | v0.7.0 |
|---|---|---|
| Producer tap | 1 part | **a matching pair** (merge it at once). `single` and `burst` kept as experiments |
| Robot Line | merged every fresh part | tidies **strays** only: a fresh part joins an older match, never its own twin |
| Building | one payment | **two steps**: START (frame + scaffolding + crew gift), then FINISH |
| Special orders | — | every 4th order: a named mix (Wind-up Kit, Toy Crate, Glow Toy, Factory Set, Deluxe Toy) in a **golden truck** with a ribbon, a horn, confetti and a big gift crate |
| Rare items | — | **golden parts** (shimmer, star, pay double on delivery, ×3 when recycled), a golden collection in the book |
| Collection | silhouettes | every 4th discovery from the 8th drops a gift; the book shows the next gift goal and golden badges |
| Gifts | plain | wobble and pop open, 30 % chance of a bonus part, and a reason label (Level, Crew, "12 found!", Bonus) |
| High-tier merge | burst + shake | tier 5–7: flash, "Great! / Amazing! / Legendary!", low thump + chord, confetti at 6+ |
| Factory life | smoke, belt, tesla, rocket | + spinning Machine Shop gear, buildings **hop and show what they made** (toys pop from the Workshop roof, crates at the Warehouse, the tesla flashes on power merges, the gear kicks on every spawn), idling trucks with exhaust |
| Sound | 20 sounds | + gold, special-order horn, big merge, frame hammering, bonus part |
| Telemetry | v4 module (500 events, old summary) | new local module: counts instead of per-action logs, notable moments with active-time stamps, **quiet stretches** (90 s of active play with nothing to celebrate), gaps, firsts, spawn mode |

## Spawn experiment (priority 2)

Three producer interactions, same bot and costs, five seeds, 30 minutes:

| Mode | Taps / min | Manual merges / min | Manual merges per tap | Note |
|---|---|---|---|---|
| `single` (v0.6) | 12.6 | 6.9 | 0.55 | most tapping, least merging |
| **`pair` (default)** | **7.1** | **9.1** | **1.29** | every tap is an instant merge; no gate |
| `burst` | 5.0 | 10.4 | 2.08 | 3 mixed parts, then 2 merges to recharge |

`burst` taps least in the model, but its recharge is a gate on the main action: close to an
energy system, which the brief rules out, and it adds a refused-tap state ("Recharging").
A spent producer always works when no merge is left, so it can never lock the player out.
**Decision: `pair` is the default; `burst` is the one to A/B with real players.** Switch with
`?spawn=single|pair|burst` or the buttons in the book (with `?playtest`).

The Robot Line had to change for pairs: merging the fresh twin made every tap a finished tier-2
part. That meant up to 29 taps in a row with nothing to merge (the model's longest run), and no
tier-1 parts left for the powered press. Now the longest tapping run is 2.

## The 30-minute progression (priority 4)

Pacing model, default `pair`, average of five seeds (minutes):

| Building | Frame (step 1) | Finished (step 2) | Gap before it |
|---|---|---|---|
| Toy Workshop | 0.5 | 0.9 | — |
| Power Station | 1.8 | 3.1 | 0.9 |
| Robot Line | 4.6 | 6.6 | 1.5 |
| Machine Shop | 8.8 | 13.3 | 2.2 |
| Warehouse | 15.4 | 18.8 | 2.1 |
| Rocket Tower | 23.0 | 29.1 | 4.2 |

Level 5 at 2.9 min, 10 at 9.1, 15 at 18.4. Costs: 45 / 190 / 480 / 950 / 1550 / 2600.

**What fills the long gaps (after minute 10):** a frame halfway through each building, a special
order about every 2 minutes (about 15 in 30 minutes), a level-up gift about every 1.5 minutes,
collection gifts at 8/12/16/20/24/28 found, golden finds (about 15 in 30 minutes, the first
golden part of each chain gets the big card), and discoveries until about 26 of 28 parts.
Celebrations per 5-minute window stay level: 40, 28, 29, 27, 26, 25. The longest stretch without
any celebration is about 1.1 minutes.

## Special manufacturing orders (priority 5)

Every 4th order after the first toy order is special, never two at once. Each needs a combination
across chains, so the player plans instead of just merging one chain higher:

- **Wind-up Kit** = toy + gear (from the Toy Workshop)
- **Toy Crate** = toy + crate one tier higher
- **Glow Toy** = toy + power part (from the Power Station)
- **Factory Set** = gear + crate + power part, same tier
- **Deluxe Toy** = two toys, one a tier higher (from the Robot Line)

The tier follows the level (2 to 5). They pay units × 4 + 10 coins and leave a gift crate a tier
higher. Visual identity: golden truck, name ribbon, gift icon on the reward, a horn on arrival,
confetti and "Wind-up Kit shipped!" on delivery.

## Critical review against commercial merge games (priority 8)

Compared with what successful merge games do well (Merge Mansion, Travel Town, Gossip Harbor,
EverMerge and Merge Dragons are the usual reference points). This is a design judgement, not
measured data:

**Where v0.7 is now competitive**
- Orders read at a glance (trucks with bubbles, green ticks on parts you have).
- A spawn tap now always produces a merge (pair), the same "one tap, one satisfying action"
  rhythm the genre relies on, without an energy meter.
- Gifts, discoveries, level-ups and buildings each have their own sound and animation, and the
  biggest merges get a hit-stop-like flash.
- The world visibly changes as you play. Most merge games put the renovation in a separate
  screen; here it is always on screen.

**Where it is still behind**
- **No narrative or characters.** Commercial merge games carry 30+ minutes on story beats and a
  cast. The factory has no person in it, and no reason why beyond "build the next building".
- **Board variety is thin.** Four chains of 7, one machine. Hits ship with 10–20 chains at launch,
  producers that unlock other producers, and items that are themselves producers.
- **Item art is consistent but static.** Merged items do not animate on the board (no idle loops).
  Commercial games give tier 5+ items idle sparkles or motion.
- **No session hooks yet.** There is no daily reason to return. That is deliberate (no forced
  waiting), but a second chapter or a light daily delivery is the usual answer and is unproven here.
- **The island band is small on phones** (about 31 % of the height). Building reactions are
  readable on iPhone 13 but subtle on a 320 px screen.
- **Audio is synthesized.** It is cohesive and never clips, but it is thinner than recorded
  sound design. A short music loop is still missing.

## Second island / chapter concept (priority 7: concept only, not built)

**Chapter 2: Harbour Toy Port.** When the Rocket Tower is finished, the rocket lifts off (the
finale already exists) and lands on a second island across the water: a small harbour.

- Same board, same four chains. Two new chains arrive one at a time: **paint** (pots → spray rig)
  and **fabric** (thread → plush). They feed a second machine, the **Sewing Bench** (fabric + paint
  → plush toys), which gives a second toy line.
- Buildings: Dock Crane, Paint Shed, Plush Studio, Lighthouse, Cargo Ship (finale).
  Orders arrive by **boat** instead of truck.
- The Toy Factory island stays visible as a smaller backdrop, so earlier progress is still on
  screen.
- What carries over: level, collection book (two new rows), golden collection. Coins reset, so
  the chapter has its own economy.
- Art cost: about 14 new item renders, 5 buildings with frames, 1 base island and 1 boat. All of it
  uses the existing three.js pipeline.

**Validate before building it.** Chapter 2 is only worth making if real players finish chapter 1
and ask for more. The playtest should first show that minutes 15–30 hold attention (the model
says they do; humans may disagree).

## Remaining weaknesses (honest)

1. **No human has played v0.7.** Every number above is the bot. Real players will be slower at
   first, will miss the tap-tap merge, and may not notice the two-step building until told.
2. **The bot over-delivers on celebrations.** It opens every gift instantly and knows every order.
   A human will have longer quiet stretches. The telemetry's `quietOver90s` is the check.
3. **Pair spawning halves the economy's "cost" of parts.** Costs were retuned, but late orders now
   sometimes need 3–4 merges. Whether that feels like work or like play is unknown.
4. **The build sign covers part of the frame scaffolding** on narrow phones.
5. **Golden parts are a modifier, not a mechanic.** They pay more and shimmer, but you never have
   to plan around them. That could be enough (players like found money) or could feel shallow.
6. **Special orders sometimes need a tier the player cannot make yet** (power parts before the
   charger is upgraded). They stay until done, and the other two trucks keep the game moving.
7. **The level curve caps at 30** and the order mix stops growing after the Rocket. Play after
   chapter 1 is endless but flat.
8. **Burst vs pair is unresolved.** The model favours burst on tapping, and design taste favours
   pair (no gate). Only a human A/B can settle it.

## Files

- Rules: `v5/core.mjs` (VERSION 0.7.0, save `pocket-foundry-v7`, state `v:3`)
- Presentation: `v5/game.mjs`, `v5/game.css`, `v5/audio.mjs`, `v5/telemetry.mjs` (new)
- Art: `tools/art3d/factory.mjs` (frame scaffolding, reaction anchors) →
  `v5/assets/layer-frame-*.webp`
- Model: `tools/pf5-pacing.mjs` (`node tools/pf5-pacing.mjs compare 30`)
- Tests: `tests/pf5-core.test.mjs` (18), `tests/pf5-browser.cjs` (4 devices)
- Playtest: `docs/PLAYTEST_v07.md`
- Screenshots: `docs/pf7/`

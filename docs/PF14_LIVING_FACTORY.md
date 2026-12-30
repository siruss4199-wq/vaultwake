# Living Factory (2.0.0-rc.1)

Branch `pf-living-factory`, code in `v7/`. Preview: https://pf-living-pocket-foundry-test.siruss4199.workers.dev/
Not published anywhere. All earlier branches, builds and previews are unchanged.

**No person other than the author has played this yet.** Times below come from scripts. "Clear", "satisfying" and similar words are design judgment.

## The game

You start with two identical machines on a small floor. Dragging one onto the other makes a better machine, which makes a better toy. Toys ride a belt past your other machines and onto a truck that pays you. You buy, merge, rearrange, build bigger, and open the next hall on the street.

| Hall | Machines | What is new about it |
|---|---|---|
| Toy Works | shape, paint, fit, motor | Finishing steps must keep up with shaping. A motor speeds up the machines beside it, so position matters |
| Plush Loft | cut, dye, sew, wrap, motor | Fourth step, a foreman who runs the first hall, a golden middle slot |
| Glass Hall | blow, tint, tune, wrap, motor | Larger speed goals; choose more output or stronger finishers |
| Candy Kitchen | cook, swirl, top, wrap, motor | Cookers share heat when they stand side by side |
| Grand Assembly | pack, light, wrap, motor | Uses one toy from each hall. It runs only as fast as your slowest hall |

16 machine families with 5 levels each, all different models. Interaction 1 (slots) is the base. Machines are larger than in the prototype, about 76 px wide on a 390 px phone.

**Choices:** which of two machines to take as a reward, one of two hall styles, what to buy next, where motors and cookers stand, whether to widen the hall or strengthen it, when to go back to an older hall.

**After the finale:** ten masterpieces, two per hall. They reverse what you learned: at most 6 machines, no motors at all, very high speed with nothing unfinished. Each one turns part of the hall gold and raises its income. They need rebuilding, not saving up.

**Helpers:** a drone (Pip) merges low levels, one more level each time it is upgraded. Foremen run older halls. Both arrive as rewards and both step back during masterpieces.

There is no energy, no forced wait, one currency, no ads and no purchases.

## Progression (scripts, not people)

A script plays by the game's own advice with a fixed time per action.

| Seconds per action | Finale, 6 runs each |
|---|---|
| 3 | 34 to 40 min |
| 4.5 | 40 to 49 min |
| 6 | 52 to 58 min |

- Longest time with nothing affordable to do: 16 to 29 s, depending on the run.
- 163 to 218 merges and 199 to 264 purchases to the finale.
- The masterpieces add roughly 14 to 20 minutes, counted as actions with perfect planning: 52, 66 and 76 minutes in total at 3.5, 5 and 7 s per action. Rebuilding halls to feed the last one comes on top. In the slowest of these runs one candy goal was not counted, because the planner found no layout; a separate search proves that goal can be met.
- So 60 to 90 minutes is plausible for a person, who also looks, thinks and makes mistakes. **It is not proven.**

One run at 5 s per action:

| Minute | What happens |
|---|---|
| 0 | First merge, first new toy, second machine family |
| 1 | First extension, first choice of machine |
| 2 | Third family, drone |
| 4 to 5 | Hall style, Plush Loft opens |
| 7 | Foreman takes over the first hall |
| 13 | Glass Hall |
| 23 | Candy Kitchen |
| 33 | Grand Assembly |
| 41 | Grand Carousel (finale), masterpieces begin |

## Automated checks

| Check | Result |
|---|---|
| Rules (`tests/v7-core.test.mjs`) | 20 of 20. Includes: every masterpiece can be built, a full floor never dead-ends |
| Two complete games from empty to past the finale with real pointer events (62 and 72 game minutes, phone and desktop) | Finale at 45.6 and 47.2 min, 0 errors, picture and rules always agreed |
| Live clock (`tests/v7-live.cjs`): touch, mouse, reload, damaged saves, settings, selling, golden hall | Pass |
| Layout on 10 screen sizes, 320×568 to 1920×1080, early and late | No overlap, no scrolling, nothing covered |
| Real CrazyGames SDK in local mode (`tests/v7-realsdk.cjs`) | Pass: one start signal, saves kept in the Data module and restored from it |
| Memory over 20 game minutes | JavaScript memory flat at 72 MB. Models in graphics memory are a limited set |
| Download | 224 KB code + 31 KB font, compressed. CrazyGames zip 263 KB |

The two complete games were played before the last small changes (card wording, model memory limit, gold hall buttons, display stands). Rules did not change after them, and shorter runs from the start and through the finale passed on the final build. The full-game script does not attempt masterpieces; one was completed on the live clock, all ten were checked against the rules.

## Problems found and fixed on the way

- A full floor with nothing matching could stop progress for more than 30 minutes. The shop now offers the match for your weakest machine.
- The third goal took twice as long as the others in the first minute. Goals now scale with output.
- Discoveries washed out the screen. The room now dims and the product is shown large.
- After the finale, or when a foreman arrived, a hall's display stand stayed empty.
- Each small picture redrew the whole factory during start-up.
- On 320 px wide phones the goal card and shop covered machines.

## Not known, or weak

- **Whether it is fun**, whether people understand motors and the red "% keeps up" label without help, and whether they return.
- Speed on real phones. This container has no graphics card. Late views need 300 to 440 draw calls on a phone and about 800 to 1,000 on a desktop, which older phones may feel.
- Firefox and Safari. Only Chromium is available here.
- Sound has been checked for errors, not listened to.
- Scripts merged about once every 15 s for most of the game. That may feel busy or repetitive; only play will tell.
- Halls 2 to 4 share a rhythm (shape, colour, detail, wrap). Their special rules help, but this is where I expect interest to dip first, around minutes 15 to 30.
- After the finale the endless orders are a bonus, not new content.

## Files

- Recordings: `docs/living/opening.mp4` (first 75 s), `new-hall.mp4`, `finale.mp4`, `desktop.mp4`. The real game played by a script, without sound.
- Build: `node scripts/build-v7.mjs` or `--cg` for CrazyGames. Pacing: `scripts/v7-sim.mjs`, `scripts/v7-masters.mjs`.

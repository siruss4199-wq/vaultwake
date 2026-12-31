# Factory economy 3.0.0-e1: audit, new rules, comparison

Branch `pf-factory-economy`, code `v8/` (it reuses the Living Factory art, engine and street from `v7/`, which is unchanged).
Preview: https://pf-economy-pocket-foundry-test.siruss4199.workers.dev/ . Not published anywhere. It uses its own save.

Three kinds of statement are kept apart here. **Human**: what a person who played said. **Measured**: scripted players and the rules themselves. **Judgement**: my opinion.

## 1. Why the old economy felt wrong

**Human:** the owner played 2.0.0-rc.1 and reported four problems: prices rise with income, expansion is too easy, progress is automatic, and it is not believable as a factory. The code explains each of them.

| Old rule (`v7/core.mjs`) | What it does |
|---|---|
| `cost = usual(best levels) x pace(machines bought) x ...` | `usual` is the typical income for your best levels. A price was therefore a fixed number of *seconds of income*, not a number of coins. Every merge that raised income raised every price in the same moment. |
| `pace` grows from 4 to 14 seconds with each purchase | The price also depended on how much you had bought before. |
| Room price = 14 / 20 / 28 seconds of typical income | Building bigger was the same treadmill. |
| Best level of a family applies to all output, and `rate` counts only the first stage | Paint and parts were bonuses. The first stage alone could sell. There was no bottleneck. |
| A merge gives 2.1x capacity and about 2.4-3x value | Merging was nearly always right. |
| The shop always sells the twin of your weakest machine, and one button glows | The next move was chosen for you. |
| Orders size themselves to your output; rewards include free machines and are collected without a tap; a new hall is an order's reward | Progress happened to you. |

**Measured**, same factory floor, price of one level 1 press:

| Best machines (press/paint/parts) | Old: coins | Old: seconds of income | New: coins | New: seconds of income |
|---|---|---|---|---|
| 1/0/0 | 8 | 2.7 | 80 | 40 |
| 2/1/0 | 71 | 3.1 | 80 | 11.1 |
| 3/2/1 | 780 | 4.4 | 80 | 5.6 |
| 3/3/2 | 1400 | 3.0 | 80 | 3.0 |
| 4/3/3 | 4250 | 2.4 | 80 | 1.3 |
| 5/4/4 | 15000 | 1.3 | 80 | 0.6 |

The old price of the same machine rose almost 1900 times. The new one never moves.

## 2. The new rules

1. **One price per machine and level, for ever.** Press 80, paint 80, parts 120, motor 250, and so on. Level 2 costs 2.4x and level 3 costs 5.6x: ready-made is dearer than merging, but it saves hands and slots. Selling returns half of the level 1 price of the material.
2. **A line is as fast as its slowest stage.** Every product passes shape, finish, parts and sometimes wrapping. Each shop button shows the speed of its stage; the slowest is red, on the button and on the floor.
3. **A product needs a certain level at each stage.** Machines below it stand idle and turn grey.
4. **Merging buys capability and space, not speed.** One merged machine is about 10-20% slower than the two it came from. It opens better products and frees a slot. Before you let go, the game shows the true effect, including a loss or "Same output".
5. **Products have fixed sale prices**, shown as "each". You can choose what to make, or leave it to the manager.
6. **Contracts have fixed terms**: this product, this fast, sometimes with a share of machine time in use. They pay a new ability and a fee, never a machine. You collect them with a tap.
7. **A new factory needs a licence**: finished contracts plus inspections of real performance held for ten seconds. Then you pay a fixed build price and press Build. Coins alone cannot open one (tested).

| Factory | Its own problem | Licence |
|---|---|---|
| Toy Works | balance three stages | - |
| Plush Loft | sewing takes three times as long | 9 contracts, 4.5 rockets a second, 9 machines 85% busy |
| Glass Hall | tint and music must stand beside a furnace | 8 contracts, speed in two factories |
| Candy Kitchen | a cooker alone is slow, neighbours heat each other | 7 contracts, speed in two factories, 85% busy |
| Grand Assembly | every set takes one piece from each other factory | 7 contracts, speed in three factories |

Removed: the glowing advice button, free machines, Pip who merged for you, and foremen who bought and merged. A foreman now speeds up the slowest stage by 20%.

## 3. Old and new compared (measured with scripts, not people)

Random situations on a full floor:

| | Raises income | Changes nothing | Lowers income |
|---|---|---|---|
| Merge any pair, old | 67% | 30% | 3% |
| Merge any pair, new | 20% | 66% | 14% |
| Buy any machine, old | 64% | 31% | 5% |
| Buy any machine, new | 27% | 73% | 0% |

Whole games, one action every 5 seconds:

| Player | Finished | Finale (median) | Factories opened at (min) | Machines bought |
|---|---|---|---|---|
| Old, follows the glow | 5 of 5 | 46 min | 6 / 15 / 25 / 40 | 216 |
| Old, buys anything | 1 of 2 in 200 min | 53 min for the one | 7 / 21 / 31 / not in one game | 289 |
| New, plans the whole floor | 5 of 5 | 42 min | 7 / 16 / 25 / 35 | 137 |
| New, fixes the red stage | 5 of 5 | 44 min | 6 / 14 / 25 / 37 | 256 |
| New, buys and merges anything | 1 of 2 in 200 min | 182 min for the one | 26 / 177 / - / - | 1545 |

The rows with two games are small samples.

- **Decisions matter.** Looking at the bottleneck is at least four times faster than buying anything. In the old game a careless player still opened three factories by minute 31.
- **Planning saves money, not time.** Planning needs about half the machines but finishes only two minutes earlier than fixing the red stage.
- **Affordability.** A typical purchase costs 4-7 seconds of income in every factory. Older factories become cheap to improve, which is where you feel richer.
- **Payback.** When one purchase helps by itself, it returned its price after 2 to 150 seconds (median, depending on the moment); old: 65 to 230. But in the new game only 0-33% of *single* purchases help at once: improvements usually come from two or three moves together.

Recovery, with every coin gone and every slot of every open factory filled with the wrong level 1 machine: old income was back after 4 minutes (ruined at minute 4) to 15.5 minutes (ruined at 12 and 33). After a full hour of buying anything, a player who starts to look at the red stage opens the next factory in about 4 minutes. A test proves that no floor is a dead end: something can always be sold, and the remaining machine always earns.

Two complete games with real pointer input in the real build: phone, finale at 36.3 minutes; desktop, 47.8. No errors, and floor and rules never disagreed. Longest pause 61 seconds, saving for a new factory.

Checks: 18 rule tests, 10 screen sizes with three saves each, damaged saves, mouse and touch, the CrazyGames SDK in local mode. The preview is byte-identical to the build, and all earlier previews still answer with their own versions.

## 4. What I am not sure of (judgement)

- **The first new factory still opens after about 6 minutes for a script that never hesitates.** A person will be slower, but I cannot say how much. I did not stretch it, because the brief forbids padding. If it still feels too early, the honest fix is a harder inspection, not a higher price.
- **"Buy the red one" may become a routine.** It is nearly as fast as planning. Placement in the Glass Hall and Candy Kitchen, and full floors, are what break the routine. Watch minutes 8 to 15.
- **More merges show "Same output" or a minus.** That is what was asked for, but it may take away some of the pleasure of merging. This is the biggest risk to fun.
- **Is a grey, idle machine understood without words?** Unknown.
- Not tested: real phones, Firefox, Safari, and how it sounds.

## 5. Run it

`node scripts/build-v8.mjs` builds. `scripts/v8-compare.mjs`, `v8-payback.mjs`, `v8-recover.mjs` and `v8-audit-old.mjs` print the numbers above. Tests: `node --test tests/v8-core.test.mjs`, `node tests/v8-live.cjs 1` to `8`. Recordings: `docs/economy/`.

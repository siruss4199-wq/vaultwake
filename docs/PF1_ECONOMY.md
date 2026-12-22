# Pocket Foundry 1.0: progression and economy

**These numbers come from bots playing the real rules.** 4 strategies x 20 seeds x 90 minutes = 80 sessions.
They show what the rules allow. They say nothing about fun, clarity or whether people come back.
Repeat: `node tools/pf25-econ.mjs --strat casual --seeds 20 --min 90 --json out/casual.json`, then `node tools/pf100-report.mjs out`.

## One rule: parts build, coins upgrade

| Coins come from | Coins go to |
|---|---|
| Trucks, district jobs, milestones | Building levels 2 and 3 (90 to 3,000 each), robot levels 2 to 5, landmarks (600 to 6,000), changing a level 3 choice (300) |

Refills, fuel, line speeds and the other small costs of v0.26 are gone. Machines are free to tap. There is no energy and no waiting timer.

## Before and after (medians at 90 minutes)

| | v0.26.1 B | 1.0 |
|---|---|---|
| Rocket Tower | 21-33 min | 15-25 min |
| After the Rocket | 18-24 launches that differ only in quantity | 7 kinds of job, 6 landmarks, then seasons |
| Coins unspent, casual | 8.6k of 16.5k earned (52%) | 3.3k of 37.3k earned (9%) |
| Sessions that got stuck | 0 | 0 of 80 |

The v0.26.1 figures are from 4 seeds, the 1.0 figures from 20.

## Progress by minute
In these tables "landmarks" also counts each Toy Fair (one per season), so it can pass 6.


### casual (20 seeds)

| minute | buildings | robots | building levels | jobs | landmarks | seasons | all steps so far |
|---|---|---|---|---|---|---|---|
| 5 | 2 | 1 | 1 | 0 | 0 | 0 | 3 |
| 15 | 4 | 1 | 2 | 0 | 0 | 0 | 9 |
| 30 | 6 | 3 | 4 | 3 | 0 | 0 | 24 |
| 60 | 6 | 6 | 6 | 13 | 4 | 0 | 56 |
| 90 | 6 | 6 | 10 | 19 | 6 | 0 | 79 |

Longest wait between steps: median 4.2 min, worst run 6.9 min. Stuck: 0. Rocket: 20.7–28.8 min (median 25.0).

### builder (20 seeds)

| minute | buildings | robots | building levels | jobs | landmarks | seasons | all steps so far |
|---|---|---|---|---|---|---|---|
| 5 | 3 | 1 | 1 | 0 | 0 | 0 | 5 |
| 15 | 6 | 2 | 3 | 0 | 0 | 0 | 16 |
| 30 | 6 | 4 | 6 | 7 | 2 | 0 | 35 |
| 60 | 6 | 6 | 9 | 20 | 6 | 0 | 79 |
| 90 | 6 | 6 | 12 | 37 | 12 | 6 | 113 |

Longest wait between steps: median 4.3 min, worst run 6.7 min. Stuck: 0. Rocket: 12.3–16.5 min (median 15.1).

### orders (20 seeds)

| minute | buildings | robots | building levels | jobs | landmarks | seasons | all steps so far |
|---|---|---|---|---|---|---|---|
| 5 | 2 | 1 | 2 | 0 | 0 | 0 | 5 |
| 15 | 5 | 2 | 5 | 0 | 0 | 0 | 18 |
| 30 | 6 | 3 | 7 | 6 | 2 | 0 | 37 |
| 60 | 6 | 6 | 10 | 20 | 6 | 0 | 81 |
| 90 | 6 | 6 | 12 | 39 | 13 | 7 | 116 |

Longest wait between steps: median 5.4 min, worst run 7.4 min. Stuck: 0. Rocket: 14.6–23.2 min (median 16.5).

### automation (20 seeds)

| minute | buildings | robots | building levels | jobs | landmarks | seasons | all steps so far |
|---|---|---|---|---|---|---|---|
| 5 | 3 | 1 | 1 | 0 | 0 | 0 | 5 |
| 15 | 5 | 2 | 4 | 0 | 0 | 0 | 16 |
| 30 | 6 | 3 | 7 | 7 | 2 | 0 | 36 |
| 60 | 6 | 6 | 11 | 21 | 6 | 0 | 84 |
| 90 | 6 | 6 | 12 | 39 | 12 | 6 | 116 |

Longest wait between steps: median 4.7 min, worst run 5.8 min. Stuck: 0. Rocket: 14.3–21.0 min (median 15.9).

## What to watch
- A casual bot needs the full 90 minutes for its 6 landmarks. Fast bots reach the sixth near 60 minutes and then play seasons, which are the thinnest content.
- The longest wait for the next step is 4-5 minutes in a typical run and 7.4 in the worst one. People are slower and less even than bots.
- Robots stand idle 40-50% of the time because they only make what is needed. That keeps Storage clear, but may look lazy.

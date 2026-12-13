# Pocket Foundry v0.9.3: the coin economy

v0.9.3 has one economy, with coins as the only resource. Production is no longer free. Every producer tap buys a matching pair of parts. Merging and the Toy Press turn cheap parts into valuable products, and trucks pay for them. The profit then goes to three places:

- more production (pairs and producer upgrades);
- factory buildings;
- robots, which are built from parts and so cost production too.

There is no energy, no cooldown, no waiting, no ads and no second currency. The old spawn experiments (single and burst) and the experiment switches are retired, so every new factory is the same game. Older saves keep their coins, board and robots.

The pacing numbers below come from the rules simulator `tools/pf5-pacing.mjs`, a goal-driven bot with an assumed number of seconds per action. **They are a model, not playtest data.** No human playtests were run for this version.

## The loop

| Step | What it costs | What it pays |
|---|---|---|
| Tap a producer | A pair price, shown on the producer before the tap (8 / 10 / 13 at producer levels 1 / 2 / 3; the Sorter Bot takes 2 off) | Two identical parts |
| Merge | Free | A part worth twice as much, plus a premium for every level |
| Toy Press | Free (one metal part + one wood part) | A toy, which counts double; powered, it comes out one level higher |
| Deliver | The parts | `worth × units + 2` (+4 for toys); specials pay ×4/3 + 10 and leave a gift |
| Recycle | The part | About half of what it cost to make (never a profit) |
| Upgrade a producer | 100 for level 2 (any time), 400 for level 3 (after the Machine Shop) | Bigger parts from every tap: about 21% and 18% more value per coin |
| Build | 45 / 190 / 480 / 950 / 1550 / 2600, each in two steps (frame, then finish) | A new machine, automation, a third truck, the finale |

**Value of a part:** `worth(c, t) = 2^(t-1) × (toy ? 2 : 1) × (3 + 0.5 × (t-1))`. Bigger products earn more per part that went in, so merging deeper is the profitable move, and a powered press doubles the margin on toys.

**Value per pair** (expected, in level-1 parts):

| Producer level | Parts per pair | Pair price | Coins per level-1 part |
|---|---|---|---|
| 1 | 2.24 | 8 | 3.6 |
| 2 | 3.4 | 10 | 2.9 |
| 3 | 5.2 | 13 | 2.5 |

Robots and buildings cut production costs:

- **Machine Shop:** every producer goes up one level for free.
- **Crane Bot:** no level-1 parts.
- **Sorter Bot:** pairs cost 2 less, and strays merge up to level 3.
- **Clockwork Pup:** fetches a free part after each delivery.
- **Courier Bot:** +25% on every delivery.

Gift crates are one size smaller than in v0.9.2, so that producers are the main source of parts.

## Never stuck, never free

The recovery steps, in order:

1. **Ship, merge or open.** A producer you can't afford turns grey, with a red price tag. Tapping it says how many coins are missing and what to do: ship a ready order, merge toward one, or recycle a spare part. Nothing is spent.
2. **Sell what you have.** Out of coins, no merge left, but parts in hand: the ↻ button shows on every truck at once. A swapped truck becomes a **Buyer** for the cheapest part already on the board, at the full order price. You recover by selling, not by borrowing.
3. **Supplier credit (last resort).** Only when you can't pay for any pair, have nothing to sell, merge or open, and an order is waiting. Every producer's tag then reads **Credit**, and a tap fronts the kit for the cheapest open order: a pair one merge below the part, or the two press inputs for a toy.
   - About half its production cost goes on your tab, shown under the coins as `tab −N`.
   - Half of every delivery pays the tab back, so you always keep the other half.
   - Credit can't be free production: it only appears when nothing on the board is sellable, and it always costs coins later.

Checks:

- Unit tests run three careless random players for 4000 actions each: random taps, random merges, builds whenever possible, rare deliveries.
  - At every step a way forward exists.
  - Coins and the tab never go negative.
  - The tab stays small (under 40 credits, under 200 coins of tab).
- In the efficient bot model credit is never needed. The buyer truck appears 0–8 times in 35 minutes.

## Consequences of inefficient play (recoverable)

| Mistake | Consequence | Recovery |
|---|---|---|
| Tapping without a plan | Coins become parts no order wants | Merge up, use the Workbench, sell to a buyer, or recycle at half value |
| Merging past what an order wants | Money tied up in a big part | Bigger parts earn more per part from later orders and robots |
| Spending everything on a building | No money for the next pair | Ship what you have; buyer truck; credit as a last resort |
| Skipping upgrades | Each coin buys fewer parts, so more tapping | Upgrade later; the Machine Shop also upgrades everyone |

## 30-minute pacing (bot model, 12 seeds, median)

| Building | Frame (min) | Finished (min) | Finished, range |
|---|---|---|---|
| Toy Workshop (45) | 0.3 | 0.6 | 0.5–0.8 |
| Power Station (190) | 1.6 | 2.7 | 1.9–3.1 |
| Robot Line (480) | 7.6 | 10.1 | 8.8–11.4 |
| Machine Shop (950) | 12.4 | 15.4 | 13.6–16.3 |
| Warehouse (1550) | 18.4 | 21.3 | 18.7–22.6 |
| Rocket Tower (2600) | 24.6 | 28.8 | 26.6–31.0 |

- Coins in hand at minutes 1 / 5 / 10 / 20 / 30: 51 / 75 / 168 / 402 / 1309.
- Income splits between the three uses:
  - pairs take about 18% of the income in a 35-minute run (1888 of ~10300);
  - upgrades about 600 more;
  - buildings 6265.
- Taps: 5.3 a minute, with 1.3 merges per tap. Longest stretch without a celebration: 1.7 min. Robots by minute 30: 4. Level at minute 30: 19.
- Opening: you start with 16 coins (two pairs). The first Bolt pays 9, which covers the first frame. No credit was needed in the first two minutes on any modelled seed (this is a test).
- Upgrades are a real choice. With early upgrades the rocket comes about a minute sooner and with fewer taps, but the Robot Line comes later.

Real players will be slower than this bot, especially early on.

## Where it shows in the game

- **Producer price tag:** a coin and a number at the bottom of the producer. Grey and red when you can't pay; amber "CREDIT" when the supplier will front parts.
- **Green ▲ badge** on a producer whose upgrade you can afford. Tapping it opens a card with the parts and price now and after, the gain per coin, and one "Upgrade for N" button.
- **Floating labels:** −8 when you pay; +N on recycling; `−N tab` on a delivery that repays credit.
- **Buyer ribbon** on a truck that buys a part you already have.

## Files

- `v5/core.mjs`: `PAIR_COST`, `UPGRADE_COST`, `pairCost`, `upgrade`, `worth`, `refund`, `stuck`, `sellable`, `creditFor`; repayment in `deliver`; buyer orders in `quickOrder`; save migration in `validate`.
- `v5/game.mjs` / `game.css` / `index.html`: price tags, upgrade card, credit tab, buyer ribbon, toasts.
- `tools/pf5-pacing.mjs`: the bot pays for pairs, buys upgrades, swaps for buyers, and logs coin flows, item sources and debt.
- `tests/pf5-core.test.mjs`: economy, credit, buyer, upgrade and profitability tests, plus careless-play softlock tests.
- `tests/pf5-browser.cjs`: price tag, refusal, credit and upgrade flows on phone, small phone, desktop and offline.

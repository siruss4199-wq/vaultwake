# Pocket Foundry v0.11.0: Specialist Machines

Built on v0.10.0 (`120092e`). The loop is still **Merge → Build → Automate**. The economy was not redesigned. This release does three things:

- it gives each producer its own identity and visible growth;
- it makes scarcity matter;
- it brings the art and UI up to one art direction.

## 1. Gameplay

### Producers grow into different machines

Every level is a new model on the board, not a star or a border.

| Producer | Lv2 (a level 2 part) | Lv3 specialty (a level 4 part) | Lv4 trade (a level 5 part, Machine Shop) |
|---|---|---|---|
| Toolbox (metal) | **Tool Cart**: 6 pairs | **Precision Lathe**: makes Bolts (level 2) | **Tool Forge**: the last pull of every batch also forges a Wild Wrench |
| Sawmill (wood) | **Log Rack**: 6 pairs | **Crate Saw**: one whole Crate (level 3) per tap | **Crate Packer**: the last pull also packs a sealed level 4 crate (opens when you merge next to it) |
| Charger (power) | **Capacitor**: 6 pairs | **Transformer**: makes Batteries (level 2) | **Power Grid**: spends one charge per pressed toy, and the toy comes out one level higher |

- **Self-Loading is gone.** It refilled machines for free after every sale, which removed the coin decision in the late game. Now nothing refills itself. Automation adds things to make (wrenches, sealed crates, better toys) instead of removing play.
- **Power is fuel.** A power part dropped on a metal or wood machine adds 2^(level−1) pairs, up to a full batch. Every power part now has three uses: sell it, invest it in the Charger, or burn it.
  - On a failed refill, the game points to your cheapest power part.
  - A one-time lesson appears the first time a machine runs dry next to a small power part.
- **Sell or invest, made visible.** The machine-upgrade toast now says "DROP AN IRON CRATE HERE · OR SELL IT FOR ~36", so the opportunity cost is on screen at the moment of choice.
- **Refills cost real money.** Prices are 12 / 20 / 34 coins by level. Per level-1 part, investing still makes every coin go further.
  - Refills are now 8.3% of sales income in the bot model (v0.10: 2.4%).
  - The free rescue for a truly idle board is unchanged, so there is still no softlock, no waiting and no energy.
- **Robots:** the Clockwork Pup (Runner) now winds a machine with its own spring after every sale. It makes a free pair of what the trucks want, even from an empty machine, without using your paid batch. Sorter, Crane and Courier keep their jobs.
- **Orders follow the machines.** An order never asks a line for a part below what its machine now makes, so a Crate Saw never gets a Plank Bundle order.
- **Bug fix: half pairs.** When only one cell was free, a tap used a whole pair and lost the second part. Now the rest stays owed: it shows as a half pip and comes out first on the next tap, and the machine cannot be refilled until it does.
- **Save compatibility.** v0.10 saves load as they are. Level 4 machines keep level 4 and get their trade, and impossible owed counts are dropped. A test covers this.

### Removed and changed

- `selfLoaded` events and the robot-arm overlay.
- The opening is unchanged in steps: tap → merge → drop the Bolt on the Toolbox (it becomes the Tool Cart) → sell a Bolt for 12.

## 2. Art and UI

- **Producer stages:** 9 new three.js models (`tools/art3d/stages.mjs`). Each has its own silhouette, in the same kit, lighting and outline as the items.
  - Toolbox: cart → lathe → forge with chimney and anvil.
  - Sawmill: log rack → saw table → timber shed with a conveyor.
  - Charger: capacitor drums → finned transformer → lattice pylon.
- **Items:** all 54 sprites re-rendered with a calmer colour grade (saturation ×1.15, was ×1.28).
  - The Container (crate 6) was rebuilt with corrugation, doors and a stencil.
  - The Twin Gears (gear 4) now stand upright on a bracket, so they read at board size.
- **Board:** a warm kraft work mat with slots pressed in, so parts stand out. Machines stand on riveted steel plates and are drawn about 12% larger than parts, with a brass level plate.
- **High levels:** items at level 5 to 7 sit on a soft brass glow (with the existing sheen), so they read as collectibles.
- **Typography:** Baloo 2 (OFL) is now bundled (33 KB), so every device shows the same face. Before, the CSS named it but never loaded it, so most phones fell back to a generic sans. Ink, cream and brass tokens are shared by the HUD, toasts and order bubbles. The text uses "an Iron Crate", not "a Iron Crate".
- **Feel:**
  - A machine upgrade now squashes, flashes and leaves a dust ring as the new body lands.
  - Fuel, the Power Grid and the forge get sparks or a lightning bolt.
  - A forged wrench flies out of the forge; a packed crate drops from the packer.
- **Sky:** softened to sit in the same warm light as the workshop.

## 3. Verification

- **Tests:**
  - Core 91/91 (new: specialist machines, fuel, half pairs, Crate Saw orders, v0.10 save).
  - Browser 4/4: iPhone 13 touch, 320×568, desktop mouse drag, offline single file.
  - CI pacing `pf5-pacing v9 45` runs.
- **Bot model** (12 seeds, 35 min). These are numbers from a scripted bot, not from players:

  | Building | Finished (median min) |
  |---|---|
  | Toy Workshop | 1.2 |
  | Power Station | 4.1 |
  | Robot Line | 9.0 |
  | Machine Shop | 13.8 |
  | Warehouse | 20.3 |
  | Rocket Tower | 26.8 (range 22.7–28.7) |

  - Stuck 0. Free rescues in 3 of 12 runs, at about 2.5–3 min.
  - Refills 8.3% of income. Pup runs about 100 per session.
- **Phone walk** (iPhone 13 viewport), with recordings and screenshots: opening → Tool Cart → sale → Toy Workshop → press → refills → Log Rack → Lathe → Power Station, with no page errors.
- **Staged late-game run, through real taps:** the Tool Forge wrench, fuel into an empty Crate Packer, a packed crate, a Power Grid toy one level higher, and the wrench lifting a toy.

## 4. Critical evaluation

The design is more varied. Passing tests do not mean it is fun.

- **Spawning did not go down.**
  - Bot taps per job are about 1.5 (v0.10: 1.4) and taps per minute 6.2 (v0.10: 5.4).
  - Scarcity and removing free Self-Loading cost the tap savings that the Lathe, Crate Saw and Pup bring back.
  - **The brief asked to reduce repetitive spawning; in this model it did not.**
  - A first attempt, the "Twin Saw" (two pairs per tap), made tapping much worse (9.7 taps per minute) and was replaced.
- **The late game still floats on coins.** The bot holds about 2,600 coins at 30 minutes. Refills are a real decision early and mid-game, but late buildings are the only big sink.
- **The press rule is not taught.** "A toy's level is the lower of its two parts" is never explained. My walk script failed at it several times, and a new player probably will too.
- **The island was not rebuilt.** The factory island's architecture and animation are unchanged from v0.9.2; only the sky changed. Its connection to the board is still the existing reactions and the belt.
- **The board is mostly empty for the first minutes.** That is normal for the genre, but it shows.
- **Still unknown:** whether players notice the machine transformations, whether "fuel" is understood without the one-time lesson, and whether the sell-or-invest toast changes behaviour. None of this was tested with people.

## 5. Media

The recordings and phone screenshots for this release are in the session's `pf11_media` folder. They are not in the repository.

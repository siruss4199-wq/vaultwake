# Playgama support: questions from the Extended Certification of Vaultwake Merge (draft, for the owner to send)

Game: Vaultwake Merge (draft `cmwus3b7d09r6li0hl4k3c1th`).

The latest build (see `release/playgama/README.md`) fixes the platform-pause finding. Two findings need Playgama's guidance before more work:

---

Hello Playgama team,

Extended Certification of Vaultwake Merge reached 100% with four findings. We have fixed the platform pause in the new build, and we checked the square window (details below). We would like your guidance on the other two.

**1. "No sign-in option found."** The game is guest-first. It never asks the player to sign in (items 1.2.1–1.2.2), and progress is saved through the Bridge storage module only. It has no feature that needs an account: no leaderboards, no purchases, no multiplayer.

- Is an optional sign-in required to pass Extended Certification, or is this finding informational for a guest-first game?
- If you recommend one: when a guest who already has progress calls `bridge.player.authorize()` on Playgama, does the Bridge/cloud storage carry that guest progress over to the account, or does the storage switch to the account's own (possibly empty) data? We do not want a sign-in to overwrite or hide a player's existing progress.

If an optional sign-in is wanted and guest progress carries over, we will add a "Sign in to keep your progress across devices" button in the game menu. It will be shown only when `bridge.player.isAuthorizationSupported` is true and the player is not already authorized, and it will never block play.

**2. "This game appears to be fully AI-generated."** This is correct, and we have not hidden it.

- The artwork was generated with AI image tools.
- It was then cut, framed, recoloured and composited for the game by our tools. No human painted over or retouched the images by hand.
- The game design, the economy, the six chapters and the story were directed by us over many builds.
- The sound effects and music are CC0 recordings.
- The interface uses icons drawn for this game, not emoji.

We would like to know which of these you require for item 4.3.1:

- (a) a human artist retouching the most-seen art (the Home picture, the logo, the interface chrome and the first chapter's board items, about 60 files);
- (b) replacing specific assets you consider low quality (for example, the 21 flat 3D renders used for the second area's places);
- (c) something else.

**3. Square window (1:1).** We could not reproduce empty bars in our own tests: the game fills 1:1 windows from 360×360 to 1080×1080 in Chromium, Firefox and WebKit, and down to 240×240 in Chromium. That covers Home, the board, the coast screen and the shop, and holds after resizing a running game. To be safe, the page under the game now always has the game's own sea colour.

If the bars were seen on a specific screen or device, a screenshot or the window size would help us fix it exactly. Note that before the game starts, the dark "BRIDGE playgama" loading screen belongs to the Bridge itself.

Thank you!

---

Before sending: paste a fresh QA-tool link from the console. The latest build (`63b7693`, archive `cmx2wze4v4v2cn70hcrn515j3`) passed CI run 46367779961 in all three engines.

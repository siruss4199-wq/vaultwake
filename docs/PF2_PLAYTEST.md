# Pocket Foundry v0.4.0 — uncoached playtest kit

No results yet. This file is the plan, the script and the record sheet. **Do not fill it with bot or browser-test numbers**: those do not show whether anyone enjoys the game.

## Setup (per tester)
- Build: `Pocket_Foundry_v0.4.0.html` (CI artifact `pocket-foundry-v0.4.0`). It works offline. Open it on the tester's own phone in portrait. If a save from an earlier test exists, use a private tab.
- Telemetry is local only. At the end: Settings → **Download playtest log**. The JSON starts with a `summary` block. Nothing is uploaded.
- Recruit 5–8 people who have never seen the game. At least 2 should not play merge or idle games.

## Script (read aloud, then stay silent)
> "This is an early game. Play it however you like, for as long as you want, up to 30 minutes. Please think out loud. I can't answer questions while you play; that's what we're testing. Stop whenever you'd stop at home."

Do not explain controls, tools, chains, Line B or Precision. If the tester is stuck for more than 2 minutes, write down the time and what they were trying. Help only if they are about to quit, and mark it as **assisted**.

## Observe (write a timestamp for each)
| Moment | What to note |
|---|---|
| First merge | Did they find drag/tap merging alone? |
| First Press install | Did they understand "Build & Install"? |
| Tool sockets toast (3rd build) | Did they try to fit a part? How? |
| First chain merge | Did they notice it? Did they cause one on purpose afterwards? |
| Undo | Did they ever use it? |
| Expansion choice | Did they read both options? What did they pick, and why (ask afterwards)? |
| Line B | Did they switch tabs? Did they say anything about Line A feeding it? |
| Precision on Line A after kits start | Did they notice "stops kits" / the red strip? How long until they recovered? |
| Quit | Minute, and the last thing they did or said. |

## Questions after play (open first, then specific)
1. Tell me what this game is about, in your own words.
2. What was the most satisfying moment? The most annoying?
3. Was there a moment you didn't know what to do next?
4. (Show Line B) How do the two lines affect each other?
5. What does a tool do? What happens when parts are next to the same part?
6. If this were on your phone, would you open it again tomorrow? Why / why not? (Record the answer word for word.)
7. Rate 1–5: controls feel good · I knew what to do · I wanted to keep playing.

## Telemetry summary fields (from the log)
`activeMin`, `firstMerge`, `firstInstall`, `firstSale`, `firstUpgrade`, `firstTool`, `firstChain`, `firstLineB` (active seconds), `chains`, `longestChain`, `undos`, `invalidTaps`, `gapsOver20s`, `longestGapS`.

## Decision rules (set before testing)
| Signal | Threshold | Response |
|---|---|---|
| Median active play | < 10 min | first-session problem: look at quit moments before adding anything |
| Tool used by 10 min | < half of testers | make the tool-socket introduction physical (ghost drag) |
| Deliberate chain after the first one | < half | chain preview is not readable: enlarge the badge or add a short demo |
| Precision trap recovered in < 60 s | < half | the strip is not enough: pause the Kit Bench art visibly |
| `gapsOver20s` per 10 active min | > 3 | pacing gap: inspect which goal was on screen |
| Content finished | before 20 min | content length is the next phase (after the freeze) |

## Record sheet
| Tester | Device | Played (min) | Assisted? | Quit reason | Q6 answer | 1–5 ratings | Log file |
|---|---|---|---|---|---|---|---|
| | | | | | | | |

# Pocket Foundry v0.22: human playtest protocol (first visit, no coaching)

**Purpose.** Find out whether unfamiliar players get from "page opened" to "I want to keep going" without help, and where they stop. The automated runs in `docs/PF22_LAUNCH.md` cannot answer this. A script that follows `core.nextAction` is not a person and is never used as evidence of retention or conversion.

**Status.** A plan only. No sessions have been run. No results exist yet.

## Who

- **10–20 people** who have never seen Pocket Foundry, or any earlier Toy Factory build.
- **Mix of devices:** at least 6 on phones (iOS and Android; include one older or low-end Android), and at least 4 on a desktop or laptop with a mouse.
- **Mix of players:** at least half play casual browser or mobile games at least weekly, and at least 3 rarely play games.
- **Exclusions:** no one who worked on the game, and no one who has watched it being played.

## Setup

1. **Build.** Use the preview URL (`https://v0-19-rebuild-pocket-foundry-test.siruss4199.workers.dev/`) with `?playtest` added.
   - That adds only the export buttons in the Collection book. The game itself is unchanged.
   - Desktop: open `tools/frame-907.html` in a browser. It plays the preview in a 907×510 frame, the CrazyGames desktop embed size.
2. **Start state.** Use a fresh browser profile, or a private window, so there is no save.
3. **Network.** At least 3 of the phone sessions on mobile data, not Wi-Fi.
4. **Recording.** Screen recording with sound, plus a note of the wall-clock time the link was opened.
5. **Instruction to the player.** Say only this: *"This is a game someone is making. Play it for as long as you would if you'd found it yourself, and stop whenever you'd normally stop. Please think aloud if you can."*
6. **During play:**
   - no hints, no answers to "what do I do?" (reply "what would you try?");
   - no reminders to continue;
   - note the time of every question, hesitation over 5 s, wrong tap, or visible frustration.
7. **Stopping.** Stop at the player's choice or at 20 minutes, whichever comes first. Record which it was.

## Measure for each player

| Measure | How |
|---|---|
| Time from link opened to board visible | Video, and the funnel record `t.ready` |
| Time to first tap / first merge | Funnel `firstInput`, `firstMerge` |
| Could they say what a merge does after 60 s? | Ask after the session |
| First building finished? When? | Funnel `firstBuild` |
| First robot? When? | Funnel `firstRobot` |
| Active play time; stopped by choice or at 20 min | Funnel `act`, `end`; observer note |
| Moments of confusion (time + what) | Observer notes from the video |
| Anything that covered the board or interrupted them | Observer notes |
| Would they come back tomorrow? (1–5) and why | Ask after the session |
| What they thought the game was about, in their words | Ask after the session |

**Export.** Collection book → Export (with `?playtest`) gives the playtest log plus the funnel and platform records. Save one file per player.

## Report

- Report each player separately. Then give counts, for example "7 of 12 finished the Toy Workshop within 3 minutes".
- Use no averages with fewer than 10 players.
- Quote confusion moments verbatim, with their time.
- List what to change, with the number of players who hit each issue.
- **Keep this separate from CrazyGames data.** Ten observed players say nothing about the portal's conversion rate or D1. They show where people get stuck.

## Questions this playtest must answer before Basic Launch

1. Does a first-time phone player make a merge within 10 s without help?
2. Do they understand the Toy Workshop objective by the time it is half built?
3. Does anything in the first minute stop them or make them wait?
4. Do desktop players in a 907×510 frame read the board comfortably?
5. At the moment they stop, what is the reason? (bored, confused, done, interrupted)

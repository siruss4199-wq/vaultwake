# CrazyGames submission package: Pocket Foundry 1.0.0-rc.1

**Not submitted.** Submitting needs the owner's explicit approval. Requirements read on docs.crazygames.com on 2026-12-22.

## Files
| What | File |
|---|---|
| Game package | `docs/crazygames/pocket-foundry-1.0.0-rc.1-crazygames.zip` |
| Covers | `media/cover-land-1920x1080.png`, `media/cover-port-800x1200.png`, `media/cover-square-800x800.png` |
| Preview videos | `media/preview-land.mp4` (1920x1080, 18.8 s), `media/preview-port.mp4` (1080x1620, 18.9 s) |

The covers are rendered from the game's own 3D models. The videos are screen captures of the running game, started from prepared saves.

## Text
**Title:** Pocket Foundry

**Short description:** Merge parts, build toy machines and grow a tiny workshop into a whole factory district.

**Description:** Start with one toolbox and an empty lot. Merge matching parts into better ones, press them into toys and load the trucks waiting outside. Parts put up new buildings; coins make them bigger. Build six robots that keep working beside you, choose what each building becomes, and raise the Rocket Tower. Then the district opens: freight trains, golden orders, launches and six landmarks to finish.

**Features:** 28 parts to discover. 6 buildings with 3 levels and a choice at the top. 6 robots. 6 landmarks, 12 milestones, and new seasons after that. Robots keep working while you are away.

**Controls:** Mouse or touch. Tap a machine to make parts. Drag a part onto the same part to merge. Tap a ready truck to send it. Tap a building to improve it. Esc closes a card.

**Suggested category and tags:** Casual; merge, factory, management, building, robots. **Orientation:** landscape and portrait on desktop, portrait on mobile.

## Checklist
| Requirement | Result |
|---|---|
| Total under 250 MB, under 1,500 files | 1.9 MB, 130 files |
| Initial download under 20 MB (mobile homepage) | under 0.8 MB |
| Relative paths, no other external files than the SDK | Pass (`pf22-browser`) |
| `gameplayStart` from the SDK when play begins | Pass with the real SDK in local mode (`pf22-realsdk`) |
| New players land in the game, no click | Pass |
| Text at least 11 px, smallest frame 800x450 | Pass at 5 frame sizes, resting text; the count badge dips just under during its pop animation |
| Landscape on desktop | Pass, 320x568 to 1920x1080 (`pf100-browser`) |
| Chrome, Firefox, WebKit engine | Pass. WebKitGTK is not Safari |
| Progress kept with the CrazyGames account | Uses the SDK Data module; tested in local mode only |
| No fullscreen button, links or outside ads | Pass |
| Suitable for age 13+, PEGI 12 | Content review: toys, no violence |
| Covers: 3 sizes, only the title as text | Pass |
| Videos: 15-20 s, under 50 MB, silent, cover first | Pass |
| Real iPhone and Safari; sound after leaving the app | **Open: needs a device** |
| Chromebook with 4 GB | **Open: needs a device** |
| SDK on CrazyGames' own preview tool | **Open: needs the developer account** |
| Name free to use | **Open: owner's decision, no clearance claimed here** |

## Known issues
- Ads are not built in. They are off in Basic Launch and needed only for Full Launch.
- English only.
- One-time tips can cover the top edge of the street for about 3 seconds.
- After the sixth landmark, seasons repeat the same 7 kinds of job with new amounts and destinations.

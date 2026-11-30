# Vaultwake Merge: Playgama build (DRAFT)

Full reports:
- `docs/V5_PLAYGAMA_AD_AUDIO_FIX_2026-11-30.md` (latest: sound back under the ad layer after an early `closed`/`failed`, fixed)
- `docs/V5_PLAYGAMA_AD_AUDIO_FIX_2026-11-29.md` (music under the rewarded ad)
- `docs/V5_PLAYGAMA_RELEASE_2026-11-25.md` (this round: audio, icons, dialogs, readiness)
- `docs/V5_PLAYGAMA_RELEASE_2026-11-24.md` (the Bridge integration)
- `docs/V5_PLAYGAMA_AI_ART_AUDIT_2026-11-25.md`

| | |
|---|---|
| ZIP | `vaultwake-merge-playgama-f100895.zip` (17,710,648 bytes, 352 files, `index.html` at the root) |
| SHA-256 | `45fbe6379b44d7fcb390a7483732622698e0bac75517f7de664543d68aa75101` (`sha256sum -c SHA256SUMS`) |
| Rebuild | `git checkout f100895 && node tools/coast-playgama.mjs` → `dist/vaultwake-merge-playgama.zip`, the same bytes |
| Playgama draft | game `cmwus3b7d09r6li0hl4k3c1th`; archive `cmx2nspto4gphn50hz1qo8s7j` `vaultwake-merge-playgama-f100895-adhold` (build check PASSED, Bridge 2.4.4 found); earlier archives `cmx1x09f13nton70hkogc6rwt` (bd2e78b), `cmwvpzgaq1qoeii0hsdc139pj` (5087987) and `cmwuwhibd0nuzii0hhsuks85w` (b95d967) are superseded |
| QA tool | https://developer.playgama.com/qa-tool/cmx2nspto4gphn50hz1qo8s7j |
| Listing | `METADATA.md`; `covers/` (uploaded); `screenshots/` (current set uploaded) |
| Audio licences | `v5/assets/audio/LICENSES.md` (all CC0) |

## Owner's checklist before moderation

1. **AI art (rule 4.3.1):** send `SUPPORT_INQUIRY_AI_ART.md` to Playgama support (paste a fresh QA link from the console), or decide to accept the rejection risk.
2. **Screenshots:** in the console, delete the four board and coast screenshots from 2026-11-24, which show emoji icons. Their replacements are uploaded; the Home ones are unchanged.
3. **Archive:** the draft keeps every uploaded archive. Before moderation, make sure `vaultwake-merge-playgama-f100895-adhold` (`cmx2nspto4gphn50hz1qo8s7j`) is the one selected, not an earlier one.
4. **QA tool:** play the build at the link above (desktop, the preset sizes, 1:1) and complete the certification. Listen for the music and sound, and press "Ad +25" (one ad watched to the end, one closed early): the game stays silent from the tap while the ad is on screen, with no result line under it; the sound and the result come back at your first tap on the game after the ad. If the music comes back while an ad is on screen, copy the `[VW ad]` lines from the browser console (or run `vwAdTrace()` in the game frame's console): they record every Bridge ad, pause and audio state, visibility and focus change with its time.
5. **Real phones:** iPhone Safari and Android Chrome:
   - the first tutorial to the first Build;
   - a reload (Continue);
   - "Ad +25" when energy is under 5 (silent for the whole ad; the sound returns at the first tap on the game after it);
   - minimise and come back (the music stops and resumes);
   - the Sound button.
6. **Decisions:**
   - legal D (OpenAI policy) and F (trademark and name);
   - the developer name "Sirus Games" in the console;
   - "Distribute everywhere";
   - the developer note (draft in `METADATA.md`).
7. **Only then, and only by you:** publish to the sandbox, then submit to moderation.

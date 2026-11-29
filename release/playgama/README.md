# Vaultwake Merge: Playgama build (DRAFT)

Full reports:
- `docs/V5_PLAYGAMA_AD_AUDIO_FIX_2026-11-29.md` (latest: music under the rewarded ad, fixed)
- `docs/V5_PLAYGAMA_RELEASE_2026-11-25.md` (this round: audio, icons, dialogs, readiness)
- `docs/V5_PLAYGAMA_RELEASE_2026-11-24.md` (the Bridge integration)
- `docs/V5_PLAYGAMA_AI_ART_AUDIT_2026-11-25.md`

| | |
|---|---|
| ZIP | `vaultwake-merge-playgama-bd2e78b.zip` (17,708,007 bytes, 352 files, `index.html` at the root) |
| SHA-256 | `5f81bb0f6a4af3057f501c9179cc152c4d0d009407cd9cd944356ffa4314b144` (`sha256sum -c SHA256SUMS`) |
| Rebuild | `git checkout bd2e78b && node tools/coast-playgama.mjs` → `dist/vaultwake-merge-playgama.zip`, the same bytes |
| Playgama draft | game `cmwus3b7d09r6li0hl4k3c1th`; archive `cmx1x09f13nton70hkogc6rwt` (build check PASSED, Bridge 2.4.4 found); earlier archives `cmwvpzgaq1qoeii0hsdc139pj` (5087987) and `cmwuwhibd0nuzii0hhsuks85w` (b95d967) are superseded |
| QA tool | https://developer.playgama.com/qa-tool/cmx1x09f13nton70hkogc6rwt |
| Listing | `METADATA.md`; `covers/` (uploaded); `screenshots/` (current set uploaded) |
| Audio licences | `v5/assets/audio/LICENSES.md` (all CC0) |

## Owner's checklist before moderation

1. **AI art (rule 4.3.1):** send `SUPPORT_INQUIRY_AI_ART.md` to Playgama support (paste a fresh QA link from the console), or decide to accept the rejection risk.
2. **Screenshots:** in the console, delete the four board and coast screenshots from 2026-11-24, which show emoji icons. Their replacements are uploaded; the Home ones are unchanged.
3. **Archive:** the draft keeps every uploaded archive. Before moderation, make sure `vaultwake-merge-playgama-bd2e78b-admute` (`cmx1x09f13nton70hkogc6rwt`) is the one selected, not the earlier 5087987 one.
4. **QA tool:** play the build at the link above (desktop, the preset sizes, 1:1) and complete the certification. Listen for the music and sound, and press "Ad +25": the music must stop from the tap and come back after the ad.
5. **Real phones:** iPhone Safari and Android Chrome:
   - the first tutorial to the first Build;
   - a reload (Continue);
   - "Ad +25" when energy is under 5 (the music is silent for the whole ad and resumes after it);
   - minimise and come back (the music stops and resumes);
   - the Sound button.
6. **Decisions:**
   - legal D (OpenAI policy) and F (trademark and name);
   - the developer name "Sirus Games" in the console;
   - "Distribute everywhere";
   - the developer note (draft in `METADATA.md`).
7. **Only then, and only by you:** publish to the sandbox, then submit to moderation.

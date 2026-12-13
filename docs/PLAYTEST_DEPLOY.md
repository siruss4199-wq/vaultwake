# Toy Factory live playtest on Cloudflare

| | |
|---|---|
| Live test URL (always the latest passing `pocket-foundry` build) | https://pocket-foundry-test.siruss4199.workers.dev |
| Playtest mode | https://pocket-foundry-test.siruss4199.workers.dev/?playtest |
| Fixed v0.8.0 preview (does not change) | https://v0-8-0-pocket-foundry-test.siruss4199.workers.dev |
| What is live | https://pocket-foundry-test.siruss4199.workers.dev/version.json (version + commit) |

- Cloudflare Worker `pocket-foundry-test`, free tier, `workers.dev` subdomain. No custom domain, nothing purchased.
- The other Workers (`joltfall-test`, `little-mass-test`) and any Pages projects (Vaultwake) are separate and untouched.
- The game is served from the root. It is the multi-file `v5/` folder: `index.html`, the modules, and `assets/*.webp`.
- Saves and playtest telemetry live in the player's browser (`localStorage`) for that URL. They survive new deploys: keys `pocket-foundry-v9` (v0.8 saves are migrated) and `pf9-telemetry`.
- Every file revalidates (`no-cache` + ETag), so a new deploy shows on the next load.

## Future deploys

`.github/workflows/dispatch-test.yml`, job `deploy-playtest`:

- runs only on a **push to `pocket-foundry`** and only **after the `test` job passes**;
- stages `v5/` with `scripts/stage-pf-site.mjs`;
- deploys with `deploy/pocket-foundry-test.jsonc` (Workers Static Assets);
- then checks that `version.json` on the live URL shows the pushed commit.

**One-time setup by the repository owner:**

1. Add the repository secret `CLOUDFLARE_API_TOKEN` (GitHub: Settings → Secrets and variables → Actions).
2. Use a token with *Account → Workers Scripts: Edit*.
3. Until the secret exists, the job skips with a notice and the live URL stays as it is.

## Manual deploy (fallback)

```bash
node scripts/stage-pf-site.mjs
npx wrangler deploy -c deploy/pocket-foundry-test.jsonc
```

Some proxied environments replace the asset-upload token, and the static-assets upload then fails with 401. In those environments, embed the files in the script instead:

```bash
node deploy/embed-worker.mjs
npx wrangler deploy -c deploy/pocket-foundry-test.embedded.jsonc
```

The first deploy (2026-12-13) used this fallback. The next CI deploy switches the same Worker to Static Assets; the URLs do not change.

To add a fixed preview of a build, use `wrangler versions upload --preview-alias <name>`. That build is then served at `https://<name>-pocket-foundry-test.siruss4199.workers.dev`.

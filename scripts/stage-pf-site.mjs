// Stage the Toy Factory for the Cloudflare playtest Worker (pocket-foundry-test).
// v0.22: the staged site is the launch build (scripts/build-web.mjs): one minified script and
// stylesheet, preloaded opening art, the boot guard, relative paths, cache headers, version.json.
// Usage: node scripts/stage-pf-site.mjs [outDir=site]
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
execFileSync(process.execPath, [resolve(root, 'scripts/build-web.mjs'), process.argv[2] || 'site'], { cwd: root, stdio: 'inherit' });

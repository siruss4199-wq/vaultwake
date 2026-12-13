// Stage the Toy Factory for the Cloudflare playtest Worker (pocket-foundry-test).
// Copies the playable v5/ folder (not the concept mock-ups) into site/, adds cache
// headers and a version.json so the live URL can be checked against a commit.
// Usage: node scripts/stage-pf-site.mjs [srcDir=v5] [outDir=site]
import { cpSync, rmSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..');
const src = resolve(root, process.argv[2] || 'v5'), out = resolve(root, process.argv[3] || 'site');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: p => !p.includes('/concepts') });
// file names are not hashed, so every file revalidates (ETag): a new deploy shows at once
writeFileSync(resolve(out, '_headers'), ['/*', '  Cache-Control: no-cache', '  X-Content-Type-Options: nosniff', '/assets/*', '  Cache-Control: public, max-age=300, must-revalidate', ''].join('\n'));
const version = (readFileSync(resolve(out, 'core.mjs'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1] || 'unknown';
let commit = process.env.GITHUB_SHA || ''; try { commit ||= execSync('git rev-parse HEAD', { cwd: root }).toString().trim(); } catch { /* not a checkout */ }
writeFileSync(resolve(out, 'version.json'), JSON.stringify({ game: 'Pocket Foundry: Toy Factory', version, commit, staged: new Date().toISOString() }, null, 1));
console.log(`staged ${version} (${commit.slice(0, 7)}) -> ${out}`);

// Launch build of Pocket Foundry (v0.22): what a portal visitor downloads.
//   node scripts/build-web.mjs [outDir=site]            the web build (preview, any host)
//   node scripts/build-web.mjs dist/crazygames --cg      the CrazyGames build (+ the SDK v3 script, a zip)
// v0.21 loaded 4 stylesheets, then game.mjs, then 9 more modules, then the art: three waves before
// the first board picture was even asked for (slow 4G, low-end phone: board at ~4.7 s).
// Here: one minified stylesheet and one minified script, the font and the opening board art
// preloaded beside them, and the boot guard (loading screen, Try again) inline in the page.
// Relative paths only; no files the game does not use (concept art, dev tools) are copied.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, readdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execSync } from 'node:child_process';
import { build, transform } from 'esbuild';
const root = resolve(import.meta.dirname, '..'), src = resolve(root, 'v5');
const args = process.argv.slice(2), cg = args.includes('--cg');
const out = resolve(root, args.find(a => !a.startsWith('--')) || 'site');
const VERSION = (readFileSync(resolve(src, 'core.mjs'), 'utf8').match(/VERSION = '([^']+)'/) || [])[1] || '0';
rmSync(out, { recursive: true, force: true }); mkdirSync(join(out, 'assets'), { recursive: true });

// art the game never shows (concept-only street pieces) stays out
const SKIP = /^world-(diorama|dioramaNight|belt|hopper|junk|crane|yard|truck|van)\.webp$/;
for (const f of readdirSync(join(src, 'assets'))) if (!SKIP.test(f)) cpSync(join(src, 'assets', f), join(out, 'assets', f));

const js = await build({ entryPoints: [join(src, 'game.mjs')], bundle: true, write: false, format: 'iife', target: ['es2019', 'safari13'], minify: true, legalComments: 'none' });
writeFileSync(join(out, 'game.js'), js.outputFiles[0].text);
let html = readFileSync(join(src, 'index.html'), 'utf8');
const sheets = [...html.matchAll(/<link rel="stylesheet" href="([\w.-]+\.css)">\n?/g)];
const css = await transform(sheets.map(m => readFileSync(join(src, m[1]), 'utf8')).join('\n'), { loader: 'css', minify: true, target: ['safari13', 'chrome80'] });
writeFileSync(join(out, 'game.css'), css.code);
const v = VERSION.replace(/\W/g, '');
// the opening board, the street under it and the font: asked for together with the code
const PRELOAD = ['tex-maple', 'tex-paint', 'layer-base', 'layer-front', 'layer-plot-toyshop', 'icon-toyshop', 'gen-toolbox', 'gen-lumber', 'gear1', 'gear2', 'gear3', 'crate1', 'crate2', 'box-gear', 'box-crate', 'veh-truck'];
for (const k of PRELOAD) statSync(join(out, 'assets', k + '.webp')); // fails the build if one is renamed
const head = [`<link rel="preload" href="assets/baloo2.woff2" as="font" type="font/woff2" crossorigin>`, `<link rel="preload" href="game.css?v=${v}" as="style">`, `<link rel="preload" href="game.js?v=${v}" as="script">`, ...PRELOAD.map(k => `<link rel="preload" href="assets/${k}.webp" as="image">`)].join('\n') + '\n';
sheets.forEach((m, i) => { html = html.replace(m[0], i === 0 ? head : ''); });
// the stylesheet sits after the loading screen in <body>: the loading screen paints at once instead of
// waiting for the game's 125 KB of CSS (the deferred script still runs only after the CSS is in)
const boot = html.match(/<div id="boot"[^\n]*\n/); if (!boot) throw Error('boot screen not found');
html = html.replace(boot[0], boot[0] + `<link rel="stylesheet" href="game.css?v=${v}">\n`);
const entry = /<script type="module" src="game\.mjs"( onerror="[^"]*")><\/script>/;
if (!entry.test(html)) throw Error('entry script tag not found');
html = html.replace(entry, (_, onerr) => (cg ? `<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>\n` : '') + `<script defer src="game.js?v=${v}"${onerr}></script>`);
if (cg) html = html.replace('<html lang="en">', '<html lang="en" data-platform="crazygames">');
writeFileSync(join(out, 'index.html'), html);
// the font url inside the stylesheet is relative to it: both sit at the root, so assets/... resolves
if (!css.code.includes('assets/baloo2.woff2')) throw Error('font url lost');

let commit = process.env.GITHUB_SHA || ''; try { commit ||= execSync('git rev-parse HEAD', { cwd: root }).toString().trim(); } catch { /* not a checkout */ }
writeFileSync(join(out, 'version.json'), JSON.stringify({ game: 'Pocket Foundry: Toy Factory', version: VERSION, build: cg ? 'crazygames' : 'web', commit, staged: new Date().toISOString() }, null, 1));
if (!cg) cpSync(join(src, 'playtest.html'), join(out, 'playtest.html')); // the facilitator page (web build only, never in the portal zip)
if (!cg) writeFileSync(join(out, '_headers'), ['/*', '  Cache-Control: no-cache', '  X-Content-Type-Options: nosniff', '/assets/*', '  Cache-Control: public, max-age=300, must-revalidate', ''].join('\n'));
const size = d => readdirSync(d).reduce((n, f) => { const p = join(d, f); return n + (statSync(p).isDirectory() ? size(p) : statSync(p).size); }, 0);
const count = d => readdirSync(d).reduce((n, f) => { const p = join(d, f); return n + (statSync(p).isDirectory() ? count(p) : 1); }, 0);
console.log(`${cg ? 'CrazyGames' : 'web'} build ${VERSION} -> ${out}: ${count(out)} files, ${(size(out) / 1024).toFixed(0)} KB (game.js ${(js.outputFiles[0].text.length / 1024).toFixed(0)} KB, game.css ${(css.code.length / 1024).toFixed(0)} KB)`);
if (cg) { const zip = out + '.zip'; rmSync(zip, { force: true }); execSync(`zip -qr -X ${JSON.stringify(zip)} .`, { cwd: out }); console.log('zip', zip, (statSync(zip).size / 1024).toFixed(0), 'KB (not submitted: owner approval needed)'); }

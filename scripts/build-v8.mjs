// Build the factory economy build: node scripts/build-v8.mjs [outDir=dist/economy] [--cg] [--dev]
// --cg adds the CrazyGames SDK tag; nothing is uploaded anywhere.
import { build } from 'esbuild'; import { cpSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'; import { resolve } from 'node:path'; import { gzipSync } from 'node:zlib';
const root = resolve(import.meta.dirname, '..'), a = process.argv.slice(2), cg = a.includes('--cg'), out = resolve(root, a.find(x => !x.startsWith('--')) || (cg ? 'dist/economy-cg' : 'dist/economy')); mkdirSync(out + '/fonts', { recursive: true });
await build({ entryPoints: [`${root}/v8/game.mjs`], outdir: out, bundle: true, minify: !a.includes('--dev'), format: 'esm', target: 'es2022', logLevel: 'error', nodePaths: [`${root}/node_modules`] });
let html = readFileSync(`${root}/v8/index.html`, 'utf8'); if (cg) html = html.replace('<link rel="preload"', '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script><link rel="preload"').replace('<meta name="robots" content="noindex">', ''); writeFileSync(out + '/index.html', html);
for (const f of ['game.css', 'fonts/outfit-latin-wght-normal.woff2']) cpSync(`${root}/v8/${f}`, `${out}/${f}`);
const js = readFileSync(out + '/game.js'); console.log(`${cg ? 'CrazyGames' : 'web'} build: game.js ${Math.round(js.length / 1024)} KB, ${Math.round(gzipSync(js).length / 1024)} KB compressed, font ${Math.round(statSync(out + '/fonts/outfit-latin-wght-normal.woff2').size / 1024)} KB`);

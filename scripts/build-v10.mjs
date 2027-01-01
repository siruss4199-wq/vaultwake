// Build the merge game: node scripts/build-v10.mjs [outDir=dist/classic]
import { build } from 'esbuild'; import { cpSync, mkdirSync, statSync, readdirSync } from 'node:fs'; import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), out = resolve(root, process.argv[2] || 'dist/classic'); mkdirSync(out + '/fonts', { recursive: true }); mkdirSync(out + '/art', { recursive: true });
await build({ entryPoints: [`${root}/v10/game.mjs`], outfile: out + '/game.js', bundle: true, minify: !process.argv.includes('--dev'), format: 'esm', target: 'es2022', logLevel: 'error' });
for (const f of ['index.html', 'x.css']) cpSync(`${root}/v10/${f}`, `${out}/${f}`); cpSync(`${root}/v5/assets/baloo2.woff2`, `${out}/fonts/baloo2.woff2`);
const want = /^(gear\d|crate\d|power\d|toy\d|gen-.*|box-.*|bot-(pup|pupsleep|sorter|mouse)|mach-(gift|wrench|ironbox)|icon-(toyshop|power|robot|machine|warehouse|rocket)|layer-(base|front)|layer-(plot|frame|bld)-(toyshop|power|robot|machine|warehouse|rocket)|veh-.*|world-(coin|mystery)|tex-maple)\.webp$/;
let n = 0, b = 0; for (const d of ['v5/assets', 'v10/art']) for (const f of readdirSync(`${root}/${d}`)) if (d !== 'v5/assets' || want.test(f)) { cpSync(`${root}/${d}/${f}`, `${out}/art/${f}`); n++; b += statSync(`${root}/${d}/${f}`).size; }
console.log(`game.js ${Math.round(statSync(out + '/game.js').size / 1024)} KB, ${n} pictures ${Math.round(b / 1024)} KB`);

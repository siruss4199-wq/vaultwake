// Build the three merge-interaction prototypes: node scripts/build-merge.mjs [outDir=dist/merge]
import { build } from 'esbuild'; import { cpSync, mkdirSync, statSync, existsSync } from 'node:fs'; import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), out = resolve(root, process.argv[2] || 'dist/merge'); mkdirSync(out + '/fonts', { recursive: true });
await build({ entryPoints: [`${root}/v6/m.mjs`], outdir: out, bundle: true, minify: !process.argv.includes('--dev'), format: 'esm', target: 'es2022', logLevel: 'error', nodePaths: [`${root}/node_modules`] });
for (const [a, b] of [['m1.html'], ['m2.html'], ['m3.html'], ['m.css'], ['merge.html', 'index.html'], ['m1.jpg'], ['m2.jpg'], ['m3.jpg'], ['fonts/outfit-latin-wght-normal.woff2']]) if (existsSync(`${root}/v6/${a}`)) cpSync(`${root}/v6/${a}`, `${out}/${b || a}`);
console.log(`m.js ${Math.round(statSync(`${out}/m.js`).size / 1024)} KB`);

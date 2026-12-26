// Build the three creative-direction prototypes: node scripts/build-v6.mjs [outDir=dist/directions]
import { build } from 'esbuild'; import { cpSync, mkdirSync, existsSync, statSync } from 'node:fs'; import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), out = resolve(root, process.argv[2] || 'dist/directions'); mkdirSync(out, { recursive: true });
const ids = ['a', 'b', 'c'].filter(k => existsSync(`${root}/v6/${k}.mjs`));
await build({ entryPoints: ids.map(k => `${root}/v6/${k}.mjs`), outdir: out, bundle: true, minify: true, format: 'esm', target: 'es2020', logLevel: 'error', nodePaths: [`${root}/node_modules`] });
for (const f of ['index.html', 'a.jpg', 'b.jpg', 'c.jpg', ...ids.map(k => k + '.html')]) if (existsSync(`${root}/v6/${f}`)) cpSync(`${root}/v6/${f}`, `${out}/${f}`); cpSync(`${root}/v6/fonts`, `${out}/fonts`, { recursive: true });
console.log(ids.map(k => `${k}.js ${Math.round(statSync(`${out}/${k}.js`).size / 1024)} KB`).join(', '));

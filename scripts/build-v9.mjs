// Build the three core-gameplay experiments: node scripts/build-v9.mjs [outDir=dist/core]
import { build } from 'esbuild'; import { cpSync, mkdirSync, statSync, existsSync } from 'node:fs'; import { resolve } from 'node:path';
const root = resolve(import.meta.dirname, '..'), out = resolve(root, process.argv[2] || 'dist/core'); mkdirSync(out + '/fonts', { recursive: true });
await build({ entryPoints: ['a', 'b', 'c'].map(k => `${root}/v9/${k}.mjs`), outdir: out, bundle: true, splitting: true, chunkNames: 'e-[hash]', minify: !process.argv.includes('--dev'), format: 'esm', target: 'es2022', logLevel: 'error', nodePaths: [`${root}/node_modules`] });
for (const f of ['a.html', 'b.html', 'c.html', 'index.html', 'x.css', 'a.jpg', 'b.jpg', 'c.jpg', 'fonts/outfit-latin-wght-normal.woff2']) if (existsSync(`${root}/v9/${f}`)) cpSync(`${root}/v9/${f}`, `${out}/${f}`);
console.log(['a', 'b', 'c'].map(k => `${k}.js ${Math.round(statSync(`${out}/${k}.js`).size / 1024)} KB`).join(', '));

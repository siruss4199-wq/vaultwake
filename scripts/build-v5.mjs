// Offline single-file build of Pocket Foundry: Toy Factory: code, CSS and every
// rendered WebP sprite inlined. Output: dist/Pocket_Foundry_ToyFactory_v<ver>.html
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { VERSION } from '../v5/core.mjs';
const root = resolve('v5');
const assets = {};
// concept-only sprites (old diorama, night shift, scrapyard) stay out of the game file
const SKIP = /^world-(diorama|dioramaNight|belt|hopper|junk|crane|yard|truck|van)\.webp$/;
for (const f of readdirSync(resolve(root, 'assets'))) if (f.endsWith('.webp') && !SKIP.test(f)) assets[f.slice(0, -5)] = 'data:image/webp;base64,' + readFileSync(resolve(root, 'assets', f)).toString('base64');
const result = await build({ entryPoints: [resolve(root, 'game.mjs')], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true });
let html = readFileSync(resolve(root, 'index.html'), 'utf8');
const font = 'data:font/woff2;base64,' + readFileSync(resolve(root, 'assets', 'baloo2.woff2')).toString('base64');
html = html.replace('<link rel="stylesheet" href="game.css">', () => '<style>' + readFileSync(resolve(root, 'game.css'), 'utf8').replace('url(assets/baloo2.woff2)', `url(${font})`) + '</style>');
html = html.replace('<link rel="stylesheet" href="rebuild.css">', () => '<style>' + readFileSync(resolve(root, 'rebuild.css'), 'utf8') + '</style>');
html = html.replace('<link rel="stylesheet" href="hud.css">', () => '<style>' + readFileSync(resolve(root, 'hud.css'), 'utf8') + '</style>');
html = html.replace('<link rel="stylesheet" href="one.css">', () => '<style>' + readFileSync(resolve(root, 'one.css'), 'utf8') + '</style>');
html = html.replace('<link rel="stylesheet" href="boards.css">', () => '<style>' + readFileSync(resolve(root, 'boards.css'), 'utf8').replace(/url\(assets\/(tex-[a-z]+\.webp)\)/g, (_, f) => `url(data:image/webp;base64,${readFileSync(resolve(root, 'assets', f)).toString('base64')})`) + '</style>');
html = html.replace(/src="assets\/([\w-]+)\.webp"/g, (_, k) => { if (!assets[k]) throw Error('missing asset ' + k); return `src="${assets[k]}"`; });
const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const tag = /<script type="module" src="game\.mjs"[^>]*><\/script>/;
if (!tag.test(html)) throw Error('entry script tag not found');
html = html.replace(tag, () => `<script>globalThis.PF_ASSETS=${JSON.stringify(assets)};</script><script>${code}</script>`);
mkdirSync('dist', { recursive: true });
const out = `dist/Pocket_Foundry_ToyFactory_v${VERSION}.html`;
writeFileSync(out, html); writeFileSync('dist/Pocket_Foundry_ToyFactory.html', html);
console.log('Toy Factory build:', out, Buffer.byteLength(html), 'bytes');

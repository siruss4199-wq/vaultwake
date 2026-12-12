// Standalone offline build of Pocket Foundry 2.0 (machine line): one HTML file,
// no network, no external assets (all art is inline SVG generated in JS).
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { GAME_VERSION } from '../v4/core/factory-config.mjs';
const root = resolve('v4');
const result = await build({ entryPoints: [resolve(root, 'factory-app.mjs')], bundle: true, write: false, format: 'iife', target: 'es2020', minify: true });
let html = readFileSync(resolve(root, 'machine.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="\.\/([^"]+)">/g, (_, name) => '<style>' + readFileSync(resolve(root, name), 'utf8') + '</style>');
const code = result.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
if (!html.includes('<script type="module" src="./factory-app.mjs"></script>')) throw Error('entry script tag not found');
html = html.replace('<script type="module" src="./factory-app.mjs"></script>', () => '<script>' + code + '</script>');
mkdirSync('dist', { recursive: true });
// Versioned file for sharing; the stable name is what the browser tests open.
const versioned = `dist/Pocket_Foundry_v${GAME_VERSION}.html`;
writeFileSync(versioned, html);
writeFileSync('dist/Pocket_Foundry_Machine.html', html);
console.log('Standalone build:', versioned, Buffer.byteLength(html), 'bytes');

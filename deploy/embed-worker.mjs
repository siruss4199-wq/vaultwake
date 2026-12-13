// Fallback deploy for pocket-foundry-test: bundle site/ into the Worker script itself
// (every file becomes a Data module), for environments where the Static Assets upload
// cannot run. Same files, same URLs, same headers as the Static Assets deploy.
// Usage: node scripts/stage-pf-site.mjs && node deploy/embed-worker.mjs
//        npx wrangler deploy -c deploy/pocket-foundry-test.embedded.jsonc
import { readdirSync, statSync, mkdirSync, copyFileSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { resolve, relative, dirname } from 'node:path';
import { createHash } from 'node:crypto';
const root = resolve(import.meta.dirname, '..'), site = resolve(root, 'site'), out = resolve(root, 'site-embed');
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const files = []; const walk = d => { for (const n of readdirSync(d)) { const p = resolve(d, n); statSync(p).isDirectory() ? walk(p) : files.push(p); } }; walk(site);
const TYPES = { html: 'text/html; charset=utf-8', mjs: 'text/javascript; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8' };
const imports = [], table = [];
files.filter(f => !f.endsWith('_headers')).forEach((f, k) => {
  const rel = relative(site, f), bin = resolve(out, 'f', rel + '.bin'); mkdirSync(dirname(bin), { recursive: true }); copyFileSync(f, bin);
  const etag = '"' + createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 16) + '"';
  imports.push(`import f${k} from './f/${rel}.bin';`);
  table.push(`  ['/${rel}', [f${k}, ${JSON.stringify(TYPES[rel.split('.').pop()] || 'application/octet-stream')}, ${JSON.stringify(etag)}]]`);
});
writeFileSync(resolve(out, 'index.mjs'), `${imports.join('\n')}
const FILES = new Map([\n${table.join(',\n')}\n]);
export default {
  async fetch(req) {
    const url = new URL(req.url); let path = decodeURIComponent(url.pathname);
    if (path.endsWith('/')) path += 'index.html';
    const hit = FILES.get(path);
    if (!hit) return new Response('Not found', { status: 404 });
    if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Method not allowed', { status: 405 });
    const [body, type, etag] = hit;
    const headers = { 'content-type': type, etag, 'x-content-type-options': 'nosniff', 'cache-control': path.startsWith('/assets/') ? 'public, max-age=300, must-revalidate' : 'no-cache' };
    if (req.headers.get('if-none-match') === etag) return new Response(null, { status: 304, headers });
    return new Response(req.method === 'HEAD' ? null : body, { headers });
  }
};
`);
console.log('embedded', files.length - 1, 'files ->', out);

// Renders the 1.0 building levels and landmarks: node tools/art3d/render-growth.cjs <regex of layers> [--icons mark|level]
const { chromium } = require('playwright'); const fs = require('fs');
const BASE = process.env.ART_BASE || 'http://127.0.0.1:8090', OUT = 'tools/art3d/out';
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; });
  await p.goto(`${BASE}/tools/art3d/render.html`); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const put = (f, d) => fs.writeFileSync(`${OUT}/${f}.png`, Buffer.from(d.split(',')[1], 'base64'));
  if (process.argv[2] === '--icons') { for (const id of ['clock', 'wheel', 'turbine', 'airship', 'dome', 'monument', 'fair']) put('icon-mark-' + id, await p.evaluate(id => jobs.mark(id), id)); }
  else { const r = await p.evaluate(only => jobs.factory({ only }), process.argv[2]); for (const [k, d] of Object.entries(r.layers)) put('grow-' + k, d); if (process.argv[3]) fs.writeFileSync(`${OUT}/anchors-growth.json`, JSON.stringify(r.anchors)); console.log(Object.keys(r.layers).join(' ')); }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

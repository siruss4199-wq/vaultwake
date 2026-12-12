// Renders the factory island layers + building icons.
// node tools/art3d/render-factory.cjs  -> tools/art3d/out/layer-*.png, icon-*.png, anchors.json
const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.ART_BASE || 'http://127.0.0.1:8090';
const OUT = 'tools/art3d/out'; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', e => { console.error('PAGE', e.message); process.exitCode = 1; });
  await p.goto(`${BASE}/tools/art3d/render.html`); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  const r = await p.evaluate(() => jobs.factory());
  for (const [k, d] of Object.entries(r.layers)) fs.writeFileSync(`${OUT}/layer-${k}.png`, Buffer.from(d.split(',')[1], 'base64'));
  fs.writeFileSync(`${OUT}/anchors.json`, JSON.stringify({ size: r.size, anchors: r.anchors }, null, 1));
  if (!process.argv.includes('--no-icons')) for (const id of ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket']) {
    const d = await p.evaluate(id => jobs.icon(id), id); fs.writeFileSync(`${OUT}/icon-${id}.png`, Buffer.from(d.split(',')[1], 'base64'));
  }
  for (const k of ['truck', 'van']) { const d = await p.evaluate(k => jobs.veh(k), k); fs.writeFileSync(`${OUT}/veh-${k}.png`, Buffer.from(d.split(',')[1], 'base64')); }
  console.log(Object.keys(r.layers).join(' '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

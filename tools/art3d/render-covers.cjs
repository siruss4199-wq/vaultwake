// Store covers from the game's own 3D models. node tools/art3d/render-covers.cjs [land,port,square]   (art server on 8090)
const { chromium } = require('playwright'), fs = require('fs'); const BASE = process.env.ART_BASE || 'http://127.0.0.1:8090', OUT = 'docs/crazygames/media';
const town = [['b:toyshop:3a', -4.6, -2.6, 0.12], ['b:power:3a', 0.2, -4.2, 0], ['b:warehouse:3b', 5.6, -2.6, -0.14], ['mark:wheel', -9.2, -6, 0.2, 1.3], ['mark:dome', 9.8, -5, -0.2, 1.2], ['mark:clock', -7.6, -2.8, 0.1, 1.1]];
const S = {
  land: { w: 1920, h: 1080, cam: [0, 5.6, 17.5], look: [0, 2.95, 0], fov: 32, title: 'land', place: [...town, ['item:toy:6', 3.1, 1.2, -0.2, 1.75, 0.35, -0.1], ['bot:pup', -2.5, 4.4, -0.45, 1.25], ['bot:lucky', -5.6, 3.4, 0.4, 0.95], ['bot:courier', 0.2, 3.6, 0.1, 0.9], ['bot:titan', 6.6, 2.6, -0.2, 1.05], ['item:gear:2', -0.6, 5.1, 0.2, 0.45], ['item:crate:3', 1.2, 4.6, 0.3, 0.5], ['item:toy:3', -4.6, 4.9, 0.4, 0.45], ['item:power:1', 2.9, 4.8, 0.2, 0.4]] },
  port: { w: 800, h: 1200, cam: [0, 7.2, 20], look: [0, 4.0, 0], fov: 36, title: 'port', place: [['b:toyshop:3a', -3.4, -2.6, 0.14], ['b:warehouse:3b', 3.6, -3.0, -0.14], ['mark:wheel', -5.4, -7, 0.2, 1.3], ['item:toy:6', 1.5, 0.6, -0.2, 2.1, 0.35, -0.1], ['bot:pup', -0.6, 5.2, -0.45, 1.35], ['bot:lucky', -2.8, 3.4, 0.35, 0.95], ['bot:courier', 2.9, 4.6, -0.1, 0.85], ['item:gear:2', 1.3, 7.8, 0.2, 0.45], ['item:toy:3', -2.6, 7.2, 0.4, 0.45]] },
  square: { w: 800, h: 800, cam: [0, 6, 18], look: [0, 3.4, 0], fov: 33, title: 'square', place: [['b:toyshop:3a', -3.4, -2.6, 0.14], ['b:warehouse:3b', 3.9, -3.0, -0.14], ['item:toy:6', 1.9, 1.2, -0.2, 1.5, 0.35, -0.1], ['bot:pup', -0.9, 4.4, -0.45, 1.3], ['bot:lucky', -3.2, 3.0, 0.35, 1], ['item:gear:2', 1.3, 6.2, 0.2, 0.45]] }
};
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); p.on('pageerror', e => console.error('PAGE', e.message)); await p.goto(`${BASE}/tools/art3d/render.html`); await p.waitForFunction(() => window.ready, null, { timeout: 30000 });
  for (const k of (process.argv[2] || 'land,port,square').split(',')) {
    const o = S[k], art = await p.evaluate(o => jobs.cover(o), o), q = await b.newPage({ viewport: { width: o.w, height: o.h } });
    const fs1 = { land: 196, port: 168, square: 146 }[k];
    await q.setContent(`<style>@font-face{font-family:B;src:url(data:font/woff2;base64,${fs.readFileSync('v5/assets/baloo2.woff2').toString('base64')});font-weight:400 900}*{margin:0}body{width:${o.w}px;height:${o.h}px;overflow:hidden;position:relative;background:linear-gradient(#5db7e8,#aee0f5 52%,#eaf6ee 70%)}
      .c{position:absolute;border-radius:99px;background:#fff;opacity:.85}img.a{position:absolute;inset:0;filter:saturate(1.18) contrast(1.05)}h1{position:absolute;left:0;right:0;top:${{ land: 22, port: 40, square: 16 }[k]}px;text-align:center;font:900 ${fs1}px/.8 B;letter-spacing:-.02em;color:#fff8e6;-webkit-text-stroke:${Math.round(fs1 * .17)}px #17443f;paint-order:stroke fill;filter:drop-shadow(0 ${Math.round(fs1 * .05)}px 0 #0d2b28) drop-shadow(0 12px 18px rgba(10,40,40,.35))}h1 i{font-style:normal;color:#ffc43d}</style>
      <div class=c style="left:6%;top:24%;width:13%;height:4%"></div><div class=c style="left:10%;top:21.5%;width:6%;height:5%"></div><div class=c style="right:5%;top:30%;width:12%;height:3.6%"></div><img class=a src="${art}"><h1>${k === 'land' ? 'Pocket <i>Foundry</i>' : 'Pocket<br><i>Foundry</i>'}</h1>`);
    await q.evaluate(() => document.fonts.load('900 100px B')); await q.evaluate(() => document.fonts.ready); await q.waitForTimeout(300);
    await q.screenshot({ path: `${OUT}/cover-${k}-${o.w}x${o.h}.png` }); await q.close(); console.log(k);
  }
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });

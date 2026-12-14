// Records a scripted play session at human pace (a script, not a person).
// Moves are chosen by core.nextAction (the same advice the game shows) and performed
// with real pointer input on the visible page, so animations and sounds play.
//
//   PF_BASE=http://127.0.0.1:8080 PF_PATH=/v5/index.html node tools/pf-record.cjs <outDir> [seconds=90] [seed=21] [device=iphone|desktop]
// Writes outDir/play.webm plus outDir/t<sec>.png every 15 s.
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080', PATH = process.env.PF_PATH || '/v5/index.html';
const OUT = process.argv[2] || 'rec', SECS = +process.argv[3] || 90, SEED = +process.argv[4] || 21, DEV = process.argv[5] || 'iphone';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch();
  const dev = DEV === 'desktop' ? { viewport: { width: 1280, height: 800 } } : { ...devices['iPhone 13'], hasTouch: false };
  const ctx = await b.newContext({ ...dev, recordVideo: { dir: OUT, size: dev.viewport } });
  const p = await ctx.newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${BASE}${PATH}?debug&reset&seed=${SEED}`);
  await p.waitForTimeout(1500);
  const t0 = Date.now(), T = () => (Date.now() - t0) / 1000;
  let shot = 0, moves = 0;
  const center = async sel => { const r = await p.locator(sel).first().boundingBox().catch(() => null); return r && { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const cell = i => center(`.cell[data-i="${i}"]`);
  const drag = async (a, z) => { if (!a || !z) return; await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / 12, a.y + (z.y - a.y) * k / 12); await p.waitForTimeout(16); } await p.mouse.up(); };
  const click = async q => { if (!q) return; await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); };
  while (T() < SECS) {
    if (T() >= shot * 15) { await p.screenshot({ path: path.join(OUT, `t${String(shot * 15).padStart(3, '0')}.png`) }); shot++; }
    // dismiss overlays (intro, discovery cards, rewards) the way a player taps through them
    const ov = await p.$('.disc, .bookSheet');
    if (ov) { const go = await ov.$('button.go, button'); if (go) await go.click().catch(() => {}); else await ov.dispatchEvent('pointerdown').catch(() => {}); await p.waitForTimeout(700); continue; }
    const a = await p.evaluate(() => { const s = __pf5.state, C = __pf5.C; return C.nextAction(s); });
    if (!a) { await p.waitForTimeout(900); continue; }
    if (a.k === 'merge') await drag(await cell(a.pair[0]), await cell(a.pair[1]));
    else if (a.k === 'press' || a.k === 'bench') await drag(await cell(a.from), await cell(a.at));
    else if (a.k === 'make' || a.k === 'open' || a.k === 'refill' || a.k === 'rescue') await click(await cell(a.at));
    else if (a.k === 'build') { const g = await center('#goal .go'); if (g) await click(g); else await p.evaluate(() => __pf5.build()); }
    else if (a.k === 'sell') { const q = await center(`.bubble[data-slot="${a.slot}"]`); if (q) await click(q); }
    else { await p.waitForTimeout(500); }
    moves++;
    await p.waitForTimeout(950 + Math.random() * 500);
  }
  const st = await p.evaluate(() => ({ built: __pf5.state.built, coins: __pf5.state.coins }));
  const v = p.video(); await ctx.close(); const vp = await v.path();
  fs.renameSync(vp, path.join(OUT, 'play.webm'));
  console.log(JSON.stringify({ moves, secs: SECS, ...st, errors }));
  await b.close();
})();

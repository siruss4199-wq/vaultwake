// Plays a creative-direction prototype at human pace and records it (a script, not a person).
//   node tools/proto-record.cjs <url> <outDir> [seconds=40]
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const [,, URL, OUT, SECS = 40] = process.argv; fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const dev = { ...devices['iPhone 13'], hasTouch: false, deviceScaleFactor: 1 };
  const ctx = await b.newContext({ ...dev, recordVideo: { dir: OUT, size: dev.viewport } }); const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(URL); await p.waitForTimeout(2500);
  const t0 = Date.now(); let shot = 0, n = 0;
  const drag = async (a, z) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 14; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / 14, a.y + (z.y - a.y) * k / 14); await p.waitForTimeout(18); } await p.mouse.up(); };
  const click = async q => { await p.mouse.move(q.x, q.y); await p.mouse.down(); await p.waitForTimeout(70); await p.mouse.up(); };
  while ((Date.now() - t0) / 1000 < SECS) {
    if ((Date.now() - t0) / 1000 >= shot * 5) { await p.screenshot({ path: path.join(OUT, `s${String(shot * 5).padStart(2, '0')}.png`) }); shot++; }
    const h = await p.evaluate(() => __proto.slice.hint());
    if (!h) { await p.waitForTimeout(600); continue; }
    if (h.k === 'merge') await drag(await p.evaluate(i => __proto.pt(i), h.a), await p.evaluate(i => __proto.pt(i), h.b));
    else if (h.k === 'make') await click(await p.evaluate(i => __proto.pt(i), h.i));
    else if (h.k === 'deliver') await drag(await p.evaluate(i => __proto.pt(i), h.i), await p.evaluate(() => __proto.sitePt()));
    n++; await p.waitForTimeout(1000 + Math.random() * 400);
  }
  const st = await p.evaluate(() => ({ goal: __proto.slice.S.goal, made: __proto.slice.S.made, merges: __proto.slice.S.merges }));
  const v = p.video(); await ctx.close(); fs.renameSync(await v.path(), path.join(OUT, 'play.webm'));
  console.log(JSON.stringify({ moves: n, ...st, errs })); await b.close();
})();

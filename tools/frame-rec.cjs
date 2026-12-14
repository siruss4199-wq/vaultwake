// Frame-stepped recorder: freezes the page clock (Date, timers, requestAnimationFrame,
// performance.now), advances it one frame at a time and screenshots every frame, so a
// smooth video can be made even where WebGL runs in software. A scripted player (not a
// person) chooses moves from the page's own hint and performs them with real pointer input.
//
//   node tools/frame-rec.cjs <url> <outDir> [seconds=30] [fps=24] [mode=proto|game]
// mode proto: window.__proto.{slice.hint(), pt(i), sitePt()}
// mode game : window.__pf5 (v0.19 rebuild: __pf5.C.nextAction + __pf5.pt(i))
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [,, URL, OUT, SECS = 30, FPS = 24, MODE = 'proto'] = process.argv;
fs.mkdirSync(path.join(OUT, 'f'), { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices['iPhone 13'], hasTouch: false, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.clock.install({ time: new Date('2026-12-14T10:00:00') });
  await p.goto(URL); await p.waitForLoadState('load');
  const dt = 1000 / FPS; let frame = 0, vt = 0;
  const snap = async () => { await p.clock.runFor(dt); vt += dt; await p.screenshot({ path: path.join(OUT, 'f', String(frame++).padStart(5, '0') + '.png') }); };
  for (let k = 0; k < FPS * 1.5; k++) await snap(); // settle
  const pt = i => p.evaluate(i => (window.__proto || window.__pf5).pt(i), i);
  const drag = async (a, z) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); await snap(); const n = Math.round(FPS * 0.35); for (let k = 1; k <= n; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / n, a.y + (z.y - a.y) * k / n); await snap(); } await p.mouse.up(); };
  const click = async q => { await p.mouse.move(q.x, q.y); await p.mouse.down(); await snap(); await p.mouse.up(); };
  let moves = 0;
  while (vt < SECS * 1000) {
    const h = await p.evaluate(m => m === 'proto' ? __proto.slice.hint() : __pf5.move(), MODE);
    if (h?.k === 'merge') await drag(await pt(h.a), await pt(h.b));
    else if (h?.k === 'make' || h?.k === 'tap') await click(await pt(h.i));
    else if (h?.k === 'deliver') await drag(await pt(h.i), await p.evaluate(i => (window.__proto || window.__pf5).sitePt(i), h.i));
    else if (h?.k === 'click') await click(h.at);
    if (h) moves++;
    for (let k = 0; k < FPS * 0.9; k++) await snap(); // a human pause between moves
  }
  await ctx.close(); await b.close();
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-framerate', String(FPS), '-i', path.join(OUT, 'f', '%05d.png'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '28', '-preset', 'slow', path.join(OUT, 'play.mp4')]);
  console.log(JSON.stringify({ frames: frame, moves, errs }));
})();

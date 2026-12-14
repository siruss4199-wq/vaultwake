// Filmstrips of key moments in each prototype (a scripted player; frames every 60 ms of
// page time with a frozen clock): first merge, a machine making a part, a delivery.
//   node tools/proto-film.cjs <url> <out.png>
const { chromium, devices } = require('playwright');
const { execFileSync } = require('child_process'); const fs = require('fs'), path = require('path');
const [,, URL, OUT] = process.argv; const tmp = OUT + '.d'; fs.mkdirSync(tmp, { recursive: true });
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await (await b.newContext({ ...devices['iPhone 13'], hasTouch: false, deviceScaleFactor: 1 })).newPage();
  await p.clock.install({ time: new Date('2026-12-14T10:00:00') }); await p.goto(URL); await p.waitForLoadState('load'); await p.clock.runFor(1500);
  const pt = i => p.evaluate(i => __proto.pt(i), i); let n = 0; const shots = [];
  const film = async (tag, k = 8, step = 70) => { for (let j = 0; j < k; j++) { await p.clock.runFor(step); const f = path.join(tmp, `${String(n++).padStart(3, '0')}.png`); await p.screenshot({ path: f }); shots.push(f); } };
  const drag = async (a, z) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 6; k++) { await p.mouse.move(a.x + (z.x - a.x) * k / 6, a.y + (z.y - a.y) * k / 6); await p.clock.runFor(16); } await p.mouse.up(); };
  for (let guard = 0; guard < 30; guard++) {
    const h = await p.evaluate(() => __proto.slice.hint()); if (!h) break;
    if (h.k === 'merge') { await drag(await pt(h.a), await pt(h.b)); if (!shots.length) await film('merge'); else await p.clock.runFor(900); }
    else if (h.k === 'make') { const q = await pt(h.i); await p.mouse.click(q.x, q.y); await p.clock.runFor(900); }
    else if (h.k === 'deliver') { const z = await p.evaluate(() => __proto.sitePt()); await drag(await pt(h.i), z); if (shots.length < 9) { await p.clock.runFor(450); await film('deliver', 8, 160); } else await p.clock.runFor(1200); }
    if (await p.evaluate(() => __proto.slice.S.goal) >= 1) { await film('built', 4, 500); break; }
  }
  await b.close();
  execFileSync('python3', ['-c', `
import sys
from PIL import Image
fs=sys.argv[2:]; ims=[Image.open(f).convert('RGB') for f in fs]; w,h=ims[0].size; cols=10; rows=(len(ims)+cols-1)//cols
s=Image.new('RGB',(cols*w//2,rows*h//2),'white')
for i,a in enumerate(ims): s.paste(a.resize((w//2,h//2)),((i%cols)*w//2,(i//cols)*h//2))
s.save(sys.argv[1],quality=80)`, OUT, ...shots]);
  console.log(shots.length, 'frames');
})();

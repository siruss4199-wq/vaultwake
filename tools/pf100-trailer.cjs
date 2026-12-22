// Gameplay preview videos from the running game (real rules and real animations; the starting points are prepared saves).
// node tools/pf100-trailer.cjs <land|port> <workdir>  -> docs/crazygames/media/preview-<kind>.mp4 (no sound, no cursor, cover first)
const { chromium } = require('playwright'), fs = require('fs'), { execFileSync } = require('child_process');
const K = process.argv[2] || 'land', W = process.argv[3] || '/tmp/trailer-' + K, BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const V = K === 'land' ? { width: 1280, height: 720, dsf: 1.5, out: [1920, 1080], cover: 'cover-land-1920x1080.png' } : { width: 440, height: 660, dsf: 1080 / 440, out: [1080, 1620], cover: 'cover-port-800x1200.png' };
(async () => {
  const C = await import('../v5/core.mjs'); fs.mkdirSync(W, { recursive: true });
  const part = (c, t) => ({ k: 'item', c, t }), clear = s => { s.cells = s.cells.map(x => (['item', 'box', 'gift'].includes(x?.k) ? null : x)); return s; };
  const put = (s, ...a) => { for (const [i, c, t] of a) if (!s.cells[i]) s.cells[i] = part(c, t); return s; }, fill = s => { C.contract(s).filter(n => !n.done).forEach(n => { s.cells[s.cells.findIndex((x, i) => !x && i > 13)] = part(n.c, n.t); }); return s; };
  const factory = (ids, patch = {}) => { let s = C.createState({ seed: 7, cx: 'r' }); for (const id of ids) for (let g = 0; g < 9 && !s.built.includes(id); g++) s = C.build(fill(clear(s))).state; clear(s); s.tut.off = true; s.tut.intro = 1; s.tut.met.swapTip2 = 1; s.tut.met.swapTip = 1; return Object.assign(s, patch); };
  const ALL = ['toyshop', 'power', 'robot', 'machine', 'warehouse', 'rocket'], bots = ['pup', 'sorter', 'crane', 'courier', 'lucky'].map((id, k) => ({ id, g: 0, lv: 3, job: ['gear', 'crate', 'power', 'toy', 'crate'][k] }));
  const G = n => p => p.evaluate(n), wait = ms => p => p.waitForTimeout(ms);
  const drag = (a, z) => async p => { const f = async i => { const r = await p.locator(`.cell[data-i="${i}"]`).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }; const [x, y] = await f(a), [u, v] = await f(z); await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(u, v, { steps: 9 }); await p.mouse.up(); };
  const merge = put(factory(ALL, { coins: 1200, robots: [...bots, { id: 'titan', g: 0, lv: 2, job: 'crate' }], bp: 6 }), [8, 'gear', 1], [9, 'gear', 1], [10, 'gear', 2], [11, 'gear', 3], [12, 'gear', 4], [2, 'toy', 5], [3, 'toy', 5], [45, 'toy', 2], [46, 'toy', 1], [44, 'crate', 3], [50, 'power', 2]);
  const rich = o => { const s = factory(ALL, { coins: 6000, robots: bots, bp: 5, up: { toyshop: 2, power: 2, robot: 2, machine: 2, warehouse: 2, rocket: 2 }, ...o }); return put(s, [15, 'crate', 3], [16, 'toy', 4], [17, 'gear', 5], [22, 'power', 3], [23, 'toy', 3], [44, 'crate', 5], [45, 'gear', 3], [46, 'toy', 5], [51, 'power', 4]); };
  const launch = rich(), mk = rich({ up: { toyshop: 3, power: 3, robot: 3, machine: 3, warehouse: 3, rocket: 2 }, spec: { toyshop: 'a', power: 'b', robot: 'b', machine: 'a', warehouse: 'b' } });
  let L = structuredClone(launch); L.dist.jobs.forEach(j => { j.ok = true; j.got = j.need; }); L.dist.cur = -1; L = C.build(fill(L)).state; if (C.canPay(L)) L = C.build(L).state; L.miles = Object.fromEntries(C.MILESTONES.map(m => [m.id, 1])); fill(L);
  mk.dist.marks = ['clock', 'wheel', 'turbine', 'airship']; mk.dist.ch = 4; mk.dist.jobs.forEach(j => { j.ok = true; j.got = j.need; }); mk.dist.cur = -1; fill(mk); const M = C.build(mk).state; M.miles = L.miles; merge.miles = { ...L.miles };
  merge.orders.forEach((o, k) => { o.needs = [[{ c: 'crate', t: 6 }], [{ c: 'toy', t: 7 }], [{ c: 'power', t: 6 }]][k]; });
  const clips = [
    ['merge', merge, 2.9, [drag(8, 9), wait(230), drag(9, 10), wait(230), drag(10, 11), wait(230), drag(11, 12), wait(260), drag(2, 3)]],
    ['build', fill(factory(['toyshop'], { miles: L.miles })), 3.4, [G(() => __pf5.build())], 0.5],
    ['robots', rich({ miles: L.miles }), 2.2, [G(() => { __pf5.peek(true, 6000); __pf5.tick(30); })], 0.4],
    ['raise', rich({ miles: L.miles }), 3.3, [G(() => __pf5.raise('toyshop')), wait(650), p => p.click('.bld .buy[data-a="a"]')], 0],
    ['launch', L, 2.9, [G(() => __pf5.build())], 1.3],
    ['landmark', M, 3.2, [G(() => __pf5.build())], 1.0]
  ];
  const b = await chromium.launch(), list = [];
  for (const [name, state, secs, acts, skip = 0] of clips) {
    if (process.argv[4] && !process.argv[4].split(',').includes(name)) { list.push(name); continue; } // re-record only some clips
    const p = await b.newPage({ viewport: { width: V.width, height: V.height }, deviceScaleFactor: V.dsf }); p.on('pageerror', e => console.log(name, e.message)); state.clock = Date.now();
    await p.addInitScript(s => localStorage.setItem('pocket-foundry-1', s), JSON.stringify(state)); await p.goto(`${BASE}/v5/index.html?debug&nosdk&swapAfter=99999`); await p.waitForFunction(() => window.__pf5 && !document.getElementById('boot')); await p.waitForTimeout(1800);
    const c = await p.context().newCDPSession(p), fr = []; c.on('Page.screencastFrame', e => { fr.push([e.metadata.timestamp, e.data]); c.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}); });
    await c.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: V.out[0], maxHeight: V.out[1], everyNthFrame: 1 }); await p.waitForTimeout(120);
    const t0 = Date.now() / 1000; for (const a of acts) await a(p); while (Date.now() / 1000 - t0 < skip + secs + 0.2) await p.waitForTimeout(50); await c.send('Page.stopScreencast');
    const use = fr.filter(f => f[0] >= t0 + skip && f[0] <= t0 + skip + secs); console.log(name, use.length, 'frames', (use.length / secs).toFixed(0), 'fps'); let txt = '';
    use.forEach(([t, d], i) => { const f = `${W}/${name}-${String(i).padStart(4, '0')}.jpg`; fs.writeFileSync(f, Buffer.from(d, 'base64')); txt += `file '${f}'\nduration ${((use[i + 1]?.[0] ?? t0 + skip + secs) - t).toFixed(4)}\n`; });
    fs.writeFileSync(`${W}/${name}.txt`, txt); execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', `${W}/${name}.txt`, '-vf', `fps=30,scale=${V.out[0]}:${V.out[1]}:flags=lanczos,setsar=1`, '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', `${W}/${name}.mp4`]); list.push(name); await p.context().close();
  }
  await b.close();
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-loop', '1', '-t', '0.8', '-i', `docs/crazygames/media/${V.cover}`, '-vf', `fps=30,scale=${V.out[0]}:${V.out[1]}:flags=lanczos,setsar=1`, '-c:v', 'libx264', '-crf', '17', '-pix_fmt', 'yuv420p', `${W}/cover.mp4`]);
  fs.writeFileSync(`${W}/all.txt`, ['cover', ...list].map(n => `file '${W}/${n}.mp4'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', `${W}/all.txt`, '-c:v', 'libx264', '-crf', '21', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `docs/crazygames/media/preview-${K}.mp4`]);
})().catch(e => { console.error(e); process.exit(1); });

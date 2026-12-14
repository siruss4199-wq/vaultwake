// v0.15 independent-learner check (a script, not a person).
//
// A scripted "player" on an iPhone 13 screen that may use a mechanic only after the game
// has taught it (a lesson, contextual help or a note was on screen), and that decides
// only from what is visible: part pictures, badges (site hammer, robot dot), glowing
// pins, ready trucks, machine dots and badges, the goal bar's part icons, the
// Workbench slots. It never reads nextAction, the hint line or the pointing hand.
//
//   follow  : does what the lesson highlights until the first robot, then plays alone
//   alone   : never follows highlights; cards only teach it which moves exist
//
// Usage: PF_BASE=http://127.0.0.1:8080 NODE_PATH=... node tools/pf15-learner.cjs <follow|alone> <seed> <minutes>
const { chromium, devices } = require('playwright');
const BASE = process.env.PF_BASE || 'http://127.0.0.1:8080';
const MODE = process.argv[2] || 'follow', SEED = +process.argv[3] || 21, MINUTES = +process.argv[4] || 20;
// which card teaches which move
const TEACH = {
  merge: ['merge'], build: ['build', 'h-pin'], make: ['make', 'refill', 'rescue', 'h-gen-toolbox', 'h-gen-lumber', 'h-gen-charger'],
  refill: ['refill', 'rescue', 'h-gen-lumber'], gift: ['gift', 'h-gift'], truck: ['truck', 'h-truck', 'bot-pup'], press: ['press', 'h-press'],
  bench: ['bench'], upgrade: ['upgrade'], fuel: ['fuel'], plan: ['plan'], wrench: ['wrench', 'h-wrench'], capsule: ['capsule', 'h-capsule'],
  bin: ['bin'], swap: ['swap'], powered: ['powered'], trade: ['trade']
};
const parse = k => { const m = /^(gear|crate|toy|power)(\d)$/.exec(k || ''); return m ? { c: m[1], t: +m[2] } : null; };

(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ ...devices['iPhone 13'] })).newPage();
  const errors = []; p.on('pageerror', e => errors.push(e.message));
  await p.goto(`${BASE}/v5/index.html?debug&reset&seed=${SEED}`); await p.waitForSelector('.disc.intro');
  await p.locator('.disc.intro').dispatchEvent('pointerdown');
  const t0 = Date.now(), T = () => +((Date.now() - t0) / 60000).toFixed(2);
  const seen = new Set(), known = new Set(), log = [], acts = {}, miles = {};
  let followed = 0, alone = 0, idle = 0, idleRun = 0, longestIdle = 0, lastCard = 0, memNeeds = [], lastMile = '';
  const learn = id => { if (!id || seen.has(id)) return; seen.add(id); lastCard = T(); log.push(`${T()} card ${id}`); for (const [m, ids] of Object.entries(TEACH)) if (ids.includes(id)) known.add(m); };
  const snap = () => p.evaluate(() => {
    const key = img => { const m = img?.getAttribute('src')?.match(/([\w-]+)\.webp/); return m ? m[1] : null; };
    const R = e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
    const cells = [...document.querySelectorAll('.cell')].map(d => ({ i: +d.dataset.i, cls: ' ' + d.className + ' ', key: key(d.querySelector('.pc')), pips: d.querySelectorAll('.hop i.on').length, hop: d.querySelector('.hop')?.textContent || '', upg: d.querySelector('.upg') && { key: key(d.querySelector('.upg img')), ready: d.querySelector('.upg').classList.contains('ready') }, slots: [...d.querySelectorAll('.slots i')].map(i => ({ on: i.classList.contains('on'), key: key(i.querySelector('img')) })), ...R(d) }));
    const coach = document.querySelector('.coach.show:not(.away)');
    return {
      cells, needs: [...document.querySelectorAll('#goal .need:not(.done) img')].map(key), chipNeeds: document.querySelectorAll('#goal .need').length,
      bubbles: [...document.querySelectorAll('.bubble')].map(x => ({ slot: x.dataset.slot, ready: x.classList.contains('ready'), swap: x.classList.contains('canSwap'), needs: [...x.querySelectorAll('.need img')].map(key), ...R(x) })),
      site: document.querySelector('.site.ready') && R(document.querySelector('.site')), coins: +document.getElementById('coins').textContent,
      coach: coach && { id: coach.dataset.id, lesson: coach.classList.contains('m-lesson'), doit: coach.classList.contains('k-do'), skip: !!coach.querySelector('.cskip') },
      src: document.querySelector('.cell.tsrc')?.dataset.i, dst: document.querySelector('.cell.tdst')?.dataset.i, pin: !!document.querySelector('.site.tdst'), truck: document.querySelector('.bubble.tdst')?.dataset.slot,
      overlay: document.querySelector('.choice') ? 'choice' : document.querySelector('.bookSheet') ? 'sheet' : document.querySelector('.disc') ? 'disc' : null,
      plan: [...document.querySelectorAll('.planSheet .prow.cur .pn i:not(.done) img')].map(key), bin: R(document.getElementById('bin'))
    };
  });
  const tapAt = async ({ x, y }) => { await p.touchscreen.tap(x, y); };
  const cellOf = (s, i) => s.cells[i];
  const act = async (name, fn) => { acts[name] = (acts[name] || 0) + 1; await fn(); };
  const pair = async (s, a, b2) => { await tapAt(cellOf(s, a)); await p.waitForTimeout(90); await tapAt(cellOf(s, b2)); };
  const end = Date.now() + MINUTES * 60000;
  while (Date.now() < end) {
    let s = await snap();
    if (s.coach) learn(s.coach.id);
    if (s.overlay) {
      if (s.overlay === 'choice') await p.locator('.choice button').first().click();
      else if (s.overlay === 'sheet') { if (s.plan.length) memNeeds = s.plan; await p.evaluate(() => document.querySelectorAll('.bookSheet').forEach(d => (d.classList.contains('helpSheet') ? d.remove() : d.dispatchEvent(new Event('pointerdown'))))); }
      else await p.evaluate(() => document.querySelectorAll('.disc').forEach(d => d.dispatchEvent(new Event('pointerdown'))));
      await p.waitForTimeout(300); continue;
    }
    // milestones
    const st = await p.evaluate(() => ({ built: __pf5.state.built.slice(), robots: __pf5.state.robots.length, framed: __pf5.state.framed, bench: __pf5.state.cells.some(x => x?.k === 'bench'), empties: __pf5.state.cells.filter(x => !x).length }));
    if (st.bench && !miles.bench) { miles.bench = { min: T(), moves: followed + alone }; log.push(`${T()} workbench on board`); }
    for (const id of st.built) if (!miles[id]) { miles[id] = { min: T(), moves: followed + alone }; log.push(`${T()} BUILT ${id} after ${followed + alone} moves`); }
    if (st.robots && !miles.firstRobot) { miles.firstRobot = { min: T(), moves: followed + alone }; log.push(`${T()} FIRST ROBOT after ${followed + alone} moves`); }
    if (st.built.length >= 6) break;
    const following = MODE === 'follow' && !miles.firstRobot;
    let did = false;
    // 1) a lesson asking for a move: do what it highlights (follow mode, before the first robot)
    if (following && s.coach?.lesson && s.coach.doit) {
      if (s.pin && s.site) { await act('follow', () => tapAt(s.site)); did = true; }
      else if (s.truck) { const bb = s.bubbles.find(x => x.slot === s.truck); if (bb?.ready) { await act('follow', () => tapAt(bb)); did = true; } }
      else if (s.src !== undefined && s.dst !== undefined) { await act('follow', () => pair(s, +s.src, +s.dst)); did = true; }
      else if (s.dst !== undefined) { await act('follow', () => tapAt(cellOf(s, +s.dst))); did = true; }
      if (did) { followed++; await p.waitForTimeout(900); continue; }
    }
    // 2) on its own, from what is visible
    const items = s.cells.filter(c => c.cls.includes(' item ')).map(c => ({ ...c, ...parse(c.key) })).filter(c => c.c);
    const has = (c, t) => items.some(x => x.c === c && x.t === t);
    if (s.needs.length) memNeeds = s.needs; else if (s.chipNeeds) memNeeds = [];
    const bench = s.cells.find(c => c.cls.includes(' bench ')), press = s.cells.find(c => c.cls.includes(' mach '));
    const powered = press?.key === 'mach-press2' && known.has('powered');
    const targets = [...memNeeds, ...(bench ? bench.slots.filter(x => !x.on).map(x => x.key) : [])].map(parse).filter(Boolean);
    // toys come from the press: the inputs it takes are the toy's level (one less once powered)
    const goals = targets.flatMap(n => (n.c === 'toy' && known.has('press') ? [n, { c: 'gear', t: n.t - (powered ? 1 : 0), via: 'press' }, { c: 'crate', t: n.t - (powered ? 1 : 0), via: 'press' }] : [n])).filter(n => n.t >= 1);
    const wantKey = new Set(targets.map(n => n.c + n.t));
    const empties = s.cells.filter(c => !c.key).length;
    const gens = s.cells.filter(c => c.cls.includes(' gen '));
    const chainOf = g => (g.key.includes('toolbox') ? 'gear' : g.key.includes('lumber') ? 'crate' : 'power');
    const moves = [
      // the building pin glows: deliver
      () => known.has('build') && s.site && ['build', () => tapAt(s.site)],
      // a part wears the robot badge: onto the Workbench
      () => known.has('bench') && bench && (() => { const c = s.cells.find(x => x.cls.includes(' bwant ')); return c && ['bench', () => pair(s, c.i, bench.i)]; })(),
      () => known.has('gift') && (() => { const g = s.cells.find(x => x.cls.includes(' gift ')); return g && ['gift', () => tapAt(g)]; })(),
      () => known.has('capsule') && (() => { const g = s.cells.find(x => x.key === 'mach-capsule'); return g && ['capsule', () => tapAt(g)]; })(),
      () => known.has('wrench') && (() => { const w = s.cells.find(x => x.key === 'mach-wrench'); const tg = items.filter(x => x.t < 7).sort((a, b2) => b2.t - a.t)[0]; return w && tg && ['wrench', () => pair(s, w.i, tg.i)]; })(),
      // a machine's badge glows: the part it shows goes into it (unless the plan needs that part)
      () => known.has('upgrade') && (() => { for (const g of gens) if (g.upg?.ready && !wantKey.has(g.upg.key)) { const it = items.find(x => x.key === g.upg.key); if (it) return ['upgrade', () => pair(s, it.i, g.i)]; } return null; })(),
      // a metal or wood machine is empty and a power part is at hand: fuel it
      () => known.has('fuel') && (() => { const g = gens.find(x => x.cls.includes(' empty ') && chainOf(x) !== 'power'); const pw = items.filter(x => x.c === 'power' && !wantKey.has(x.key)).sort((a, b2) => a.t - b2.t)[0]; return g && pw && ['fuel', () => pair(s, pw.i, g.i)]; })(),
      // the press: load the parts a wanted toy needs
      () => known.has('press') && press && (() => { for (const n of goals.filter(g => g.via === 'press')) { const side = n.c === 'gear' ? 0 : 1; if (press.slots[side]?.on) continue; const it = items.find(x => x.c === n.c && x.t === n.t); if (it) return ['press', () => pair(s, it.i, press.i)]; } return null; })(),
      // merge toward what is wanted: the biggest pair below a wanted level
      () => known.has('merge') && (() => { for (const n of goals) { if (has(n.c, n.t) && !n.via) continue; for (let k = n.t - 1; k >= 1; k--) { const two = items.filter(x => x.c === n.c && x.t === k && !x.cls.includes(' swant ')); if (two.length >= 2) return ['merge', () => pair(s, two[0].i, two[1].i)]; } } return null; })(),
      // a truck is ready: sell what the plan does not need (or anything when short of coins)
      () => known.has('truck') && (() => { const bb = s.bubbles.find(x => x.ready && (s.coins < 12 || x.needs.every(k => !wantKey.has(k)))); return bb && ['sell', () => tapAt(bb)]; })(),
      // make parts of a line the plan needs (any line otherwise)
      () => known.has('make') && empties > 2 && (() => { const lines = new Set(goals.map(n => n.c)); const g = gens.filter(x => x.pips > 0).sort((a, b2) => (lines.has(chainOf(b2)) ? 1 : 0) - (lines.has(chainOf(a)) ? 1 : 0))[0]; return g && ['make', () => tapAt(g)]; })(),
      () => known.has('refill') && (() => { const g = gens.find(x => x.cls.includes(' empty ') && (/Free/.test(x.hop) || s.coins >= (+x.hop.replace(/\D/g, '') || 99))); return g && ['refill', () => tapAt(g)]; })(),
      // any pair: bigger parts are worth more
      () => known.has('merge') && (() => { for (const x of items) { if (x.t >= 5) continue; const y = items.find(z => z !== x && z.key === x.key); if (y) return ['merge-any', () => pair(s, x.i, y.i)]; } return null; })(),
      () => known.has('bin') && empties <= 2 && (() => { const x = items.filter(z => !wantKey.has(z.key)).sort((a, b2) => a.t - b2.t)[0]; return x && ['bin', async () => { await p.mouse.move(x.x, x.y); await p.mouse.down(); for (let k = 1; k <= 8; k++) await p.mouse.move(x.x + (s.bin.x - x.x) * k / 8, x.y + (s.bin.y - x.y) * k / 8); await p.mouse.up(); }]; })(),
      () => known.has('truck') && (() => { const bb = s.bubbles.find(x => x.ready); return bb && ['sell-any', () => tapAt(bb)]; })(),
      () => known.has('swap') && idleRun > 4 && (() => { const bb = s.bubbles.find(x => x.swap); return bb && ['swap', async () => { await p.locator(`.bubble[data-slot="${bb.slot}"] .swapBtn`).dispatchEvent('click'); await p.waitForTimeout(150); await p.locator(`.bubble[data-slot="${bb.slot}"] .swapBtn`).dispatchEvent('click'); }]; })(),
      // the plan sheet (taught by the plan lesson) shows what the next building takes
      () => known.has('plan') && !memNeeds.length && !s.site && ['plan', () => p.locator('#goal').click()]
    ];
    for (const m of moves) { const r = m(); if (r) { await act(r[0], r[1]); did = true; alone++; break; } }
    if (!did) { idle++; idleRun++; longestIdle = Math.max(longestIdle, idleRun); if (idleRun === 20) log.push(`${T()} stuck: no visible move it knows (known: ${[...known].join(',')})`); }
    else idleRun = 0;
    // an info card it has read: close it (a do card it ignores: it plays on)
    if (s.coach?.lesson && !s.coach.doit && s.coach.skip && Math.random() < 0.5) await p.locator('.coach .cskip').click().catch(() => {});
    const key = st.built.join() + st.robots; if (key !== lastMile) lastMile = key;
    await p.waitForTimeout(did ? 750 : 1200);
  }
  const final = await p.evaluate(() => ({ coach: __pf5.coach(), bench: __pf5.state.cells.find(x => x?.k === 'bench'), empties: __pf5.state.cells.filter(x => !x).length, built: __pf5.state.built, robots: __pf5.state.robots.map(r => r.id), level: __pf5.state.level, done: Object.keys(__pf5.state.tut.done).length }));
  console.log(JSON.stringify({ mode: MODE, seed: SEED, minutes: T(), milestones: miles, final, lastLessonCard: lastCard, followedMoves: followed, ownMoves: alone, idleChecks: idle, longestIdle, actions: acts, known: [...known], cards: [...seen], errors }, null, 1));
  console.log(log.join('\n'));
  await b.close();
})();

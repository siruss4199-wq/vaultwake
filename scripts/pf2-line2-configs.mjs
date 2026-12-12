// Design experiment: compare three candidate Line 2 designs with a steady-state
// economy model (no workbench, coins only). Measures how much strategy matters,
// whether product choice flips over time, and whether Line 2 changes Line 1 decisions.
// Usage: node scripts/pf2-line2-configs.mjs
const MIN = 60;
const A_RATES = { press: [0, 24, 36, 54, 72], assembler: [0, 18, 30, 42, 60], packer: [0, 20, 32, 44, 64] };
const A_COST = { press: [0, 0, 50, 130, 360], assembler: [0, 0, 35, 145, 380], packer: [0, 0, 45, 120, 340] };
const B_COST = { press: [0, 0, 220, 420, 800], assembler: [0, 0, 240, 460, 850], packer: [0, 0, 200, 400, 780] };
const LINE2_COST = 650;

const CONFIGS = {
  kit: { // B: frame press, kit assembler (frame + Line A standard good), kit packer
    rates: { press: [0, 12, 20, 30, 45], assembler: [0, 10, 16, 26, 40], packer: [0, 14, 22, 34, 48] },
    recipes: ['bracket', 'kit'],
    income(st) {
      const a = st.a, b = st.b;
      const stockPer = st.ra === 'precision' ? 2 : 1, priceA = st.ra === 'precision' ? 8 : 5;
      const goodsA = Math.min(A_RATES.press[a.press] / stockPer, A_RATES.assembler[a.assembler]);
      if (!b) return Math.min(goodsA, A_RATES.packer[a.packer]) * priceA;
      const capB = Math.min(this.rates.press[b.press], this.rates.assembler[b.assembler], this.rates.packer[b.packer]);
      if (st.rb === 'bracket' || st.ra === 'precision') return Math.min(goodsA, A_RATES.packer[a.packer]) * priceA + (st.rb === 'bracket' ? capB * 6 : 0);
      const toB = Math.min(goodsA, capB);
      return Math.min(goodsA - toB, A_RATES.packer[a.packer]) * 5 + toB * 15;
    }
  },
  furnace: { // B: press, batch furnace (batch b every 12 s), packer; independent
    rates: { press: [0, 14, 22, 32, 46], assembler: [0, 4 * 5, 6 * 5, 9 * 5, 12 * 5], packer: [0, 14, 22, 34, 48] },
    recipes: ['treated'],
    income(st) {
      const a = st.a, b = st.b;
      const stockPer = st.ra === 'precision' ? 2 : 1, priceA = st.ra === 'precision' ? 8 : 5;
      const ia = Math.min(A_RATES.press[a.press] / stockPer, A_RATES.assembler[a.assembler], A_RATES.packer[a.packer]) * priceA;
      return ia + (b ? Math.min(this.rates.press[b.press], this.rates.assembler[b.assembler], this.rates.packer[b.packer]) * 9 : 0);
    }
  },
  duplicate: { // B: same machines, bracket product at 7 G, independent
    rates: { press: [0, 24, 36, 54, 72], assembler: [0, 18, 30, 42, 60], packer: [0, 20, 32, 44, 64] },
    recipes: ['bracket'],
    income(st) {
      const a = st.a, b = st.b;
      const stockPer = st.ra === 'precision' ? 2 : 1, priceA = st.ra === 'precision' ? 8 : 5;
      const ia = Math.min(A_RATES.press[a.press] / stockPer, A_RATES.assembler[a.assembler], A_RATES.packer[a.packer]) * priceA;
      return ia + (b ? Math.min(this.rates.press[b.press], this.rates.assembler[b.assembler], this.rates.packer[b.packer]) * 7 : 0);
    }
  }
};

function bestRecipes(cfg, st) {
  let best = null;
  for (const ra of ['standard', 'precision']) for (const rb of st.b ? cfg.recipes : [null]) {
    const inc = cfg.income({ ...st, ra, rb });
    if (!best || inc > best.inc) best = { ra, rb, inc };
  }
  return best;
}
function options(st) {
  const out = [];
  for (const k of ['press', 'assembler', 'packer']) if (st.a[k] < 4) out.push({ line: 'a', k, cost: A_COST[k][st.a[k] + 1] });
  if (!st.b) out.push({ line: 'unlock', cost: LINE2_COST });
  else for (const k of ['press', 'assembler', 'packer']) if (st.b[k] < 4) out.push({ line: 'b', k, cost: B_COST[k][st.b[k] + 1] });
  return out;
}
function apply(st, o) {
  const n = { a: { ...st.a }, b: st.b ? { ...st.b } : null };
  if (o.line === 'unlock') n.b = { press: 1, assembler: 1, packer: 1 };
  else n[o.line][o.k]++;
  return n;
}
// Run 30 minutes. chooser(cfg, st, opts) picks the next purchase.
const MULT = +(process.env.MULT ?? 2.2);
function run(cfg, chooser, minutes = 30) {
  let st = { a: { press: 1, assembler: 1, packer: 1 }, b: null }, coins = 0, flips = 0, last = null, earned = 0, at12 = 0, done = null;
  const log = [];
  let target = null;
  for (let t = 0; t < minutes * MIN; t++) {
    const rec = bestRecipes(cfg, st);
    if (last && (rec.ra !== last.ra || rec.rb !== last.rb)) flips++;
    last = rec;
    coins += rec.inc / MIN; earned += rec.inc / MIN;
    if (t === 12 * MIN) at12 = rec.inc;
    if (!target) target = chooser(cfg, st, options(st).map(o => ({ ...o, cost: o.line === 'a' && st.a[o.k] < 2 ? o.cost : Math.round(o.cost * MULT) })));
    if (!target && done === null) done = t / MIN;
    if (target && coins >= target.cost) { coins -= target.cost; st = apply(st, target); log.push(`${Math.round(t / 6) / 10}m ${target.line}${target.k ? '.' + target.k : ''}`); target = null; }
  }
  return { income: Math.round(earned), at12, flips, log, st, done: done ?? '>30' };
}
const greedy = (cfg, st, opts) => {
  const base = bestRecipes(cfg, st).inc;
  let best = null;
  for (const o of opts) {
    let gain = bestRecipes(cfg, apply(st, o)).inc - base;
    // one-step lookahead so enabling purchases (no immediate gain) are valued
    if (gain <= 0) for (const o2 of options(apply(st, o))) gain = Math.max(gain, (bestRecipes(cfg, apply(apply(st, o), o2)).inc - base) / 2);
    const score = gain / o.cost;
    if (!best || score > best.score) best = { ...o, score };
  }
  return best;
};
function seeded(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }
const randomChooser = rnd => (cfg, st, opts) => opts[Math.floor(rnd() * opts.length)];
const lineAFirst = (cfg, st, opts) => opts.find(o => o.line === 'a') ?? greedy(cfg, st, opts);
const rushB = (cfg, st, opts) => opts.find(o => o.line === 'unlock') ?? opts.find(o => o.line === 'b') ?? greedy(cfg, st, opts);

// Coupling: after Line 2 exists, how often does the best Line A upgrade differ from the Line-A-alone best?
function coupling(cfg) {
  let differ = 0, total = 0;
  const lv = [1, 2, 3, 4];
  for (const p of lv) for (const a of lv) for (const k of lv) for (const bp of [1, 2, 3]) for (const ba of [1, 2, 3]) {
    const st = { a: { press: p, assembler: a, packer: k }, b: { press: bp, assembler: ba, packer: 2 } };
    const solo = { a: st.a, b: null };
    const pick = s => ['press', 'assembler', 'packer'].filter(x => s.a[x] < 4).map(x => ({ x, g: (bestRecipes(cfg, { ...s, a: { ...s.a, [x]: s.a[x] + 1 } }).inc - bestRecipes(cfg, s).inc) / A_COST[x][s.a[x] + 1] })).sort((m, n) => n.g - m.g)[0]?.x;
    const x1 = pick(st), x2 = pick(solo);
    if (x1 && x2) { total++; if (x1 !== x2) differ++; }
  }
  return total ? differ / total : 0;
}

for (const [name, cfg] of Object.entries(CONFIGS)) {
  const g = run(cfg, greedy), aF = run(cfg, lineAFirst), rb = run(cfg, rushB);
  const rnd = seeded(7);
  const randoms = Array.from({ length: 300 }, () => run(cfg, randomChooser(rnd)).income).sort((a, b) => a - b);
  const median = randoms[150];
  console.log(`\n== ${name}`);
  console.log(`content exhausted (greedy): ${g.done} min · income/min at 12 min: greedy ${g.at12}, lineA-first ${aF.at12}, rush ${rb.at12}`);
  console.log(`30-min total G: greedy ${g.income} · lineA-first ${aF.income} · rush line 2 ${rb.income} · random median ${median} (p10 ${randoms[30]}, p90 ${randoms[270]})`);
  console.log(`strategy spread (greedy / random median): ${(g.income / median).toFixed(2)} · product-choice flips during greedy run: ${g.flips}`);
  console.log(`Line 1 best-upgrade changes because Line 2 exists: ${(coupling(cfg) * 100).toFixed(0)}% of states`);
  console.log('greedy order: ' + g.log.join(', '));
}

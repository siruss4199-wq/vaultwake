// Pacing simulator for the Toy Factory loop. A simple goal-driven bot plays the
// real core rules; every action costs an assumed number of seconds. This gives
// the build timeline for the first 1/5/10/30 minutes. It is a model, not
// player data: real players will be slower at first and faster later.
// node tools/pf5-pacing.mjs [minutes]
import * as C from '../v5/core.mjs';

// seconds per action, including a moment to look and decide
export const COST = { merge: 2.8, spawn: 1.2, feed: 3.0, deliver: 3.5, build: 6, open: 1.5, recycle: 2.5, discover: 2.0, level: 2.5 };

export function simulate({ minutes = 35, cost = COST } = {}) {
  let s = C.createState();
  let t = 0; const log = { builds: {}, levels: {}, at: {}, counts: {}, spawnStreak: 0, stuck: 0, perMin: [] };
  let streak = 0;
  const marks = [1, 5, 10, 20, 30];
  const act = (kind, r) => {
    if (!r.ok) return false;
    s = r.state; t += cost[kind]; log.counts[kind] = (log.counts[kind] || 0) + 1;
    const m = Math.floor(t / 60); (log.perMin[m] ||= {})[kind] = (log.perMin[m][kind] || 0) + 1;
    streak = kind === 'spawn' ? streak + 1 : 0; log.spawnStreak = Math.max(log.spawnStreak, streak);
    for (const e of r.events) { if (e.type === 'discovered') t += cost.discover; if (e.type === 'levelUp') t += cost.level; if (e.type === 'built') log.builds[e.id] = +(t / 60).toFixed(1); if (e.type === 'levelUp') log.levels[e.level] = +(t / 60).toFixed(1); }
    return true;
  };
  const items = (c, k) => s.cells.map((x, i) => (x?.k === 'item' && x.c === c && x.t === k ? i : -1)).filter(i => i >= 0);
  const genOf = c => s.cells.findIndex(x => x?.k === 'gen' && C.GENS[x.g] === c);
  const reserved = () => { const r = new Set(); for (const o of s.orders) for (const n of o.needs) s.cells.forEach((x, i) => { if (x?.k === 'item' && x.c === n.c && x.t <= n.t) r.add(i); }); return r; };
  function work(c, k, depth = 0) {
    if (depth > 8) return null;
    const have = items(c, k);
    if (c === 'toy') {
      const p = C.press(s); if (p < 0) return null;
      const pw = s.powered ? 1 : 0, direct = k - pw;
      if (k > 1 && items('toy', k - 1).length >= 2) { const [a, b] = items('toy', k - 1); return () => act('merge', C.drop(s, a, b)); }
      if (direct >= 1 && direct <= 3) {
        const m = s.cells[p];
        for (const ch of C.PRESS_INPUTS) if (!m.load[ch]) { const it = items(ch, direct); if (it.length) return () => act('feed', C.drop(s, it[0], p)); return work(ch, direct, depth + 1); }
      }
      return k > 1 ? work('toy', k - 1, depth + 1) : null;
    }
    if (k > 1) { const lo = items(c, k - 1); if (lo.length >= 2) return () => act('merge', C.drop(s, lo[0], lo[1])); return work(c, k - 1, depth + 1); }
    const g = genOf(c); return g >= 0 ? () => act('spawn', C.spawn(s, g)) : null;
  }
  const end = minutes * 60;
  while (t < end) {
    for (const m of marks) if (t >= m * 60 && !log.at[m]) log.at[m] = { level: s.level, built: s.built.length, coins: s.coins };
    const ready = s.orders.find(o => C.orderCells(s, o));
    if (ready && act('deliver', C.deliver(s, ready.id))) continue;
    if (C.nextProject(s) && s.coins >= C.nextProject(s).cost && act('build', C.build(s))) continue;
    const gift = s.cells.findIndex(x => x?.k === 'gift'); if (gift >= 0 && act('open', C.open(s, gift))) continue;
    // what is still missing, counting duplicates (an order can want two of the same)
    const needs = [];
    for (const o of s.orders) { const used = new Set(); for (const n of o.needs) { const i = s.cells.findIndex((x, k) => !used.has(k) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); else needs.push(n); } }
    needs.sort((a, b) => C.value(a.t) - C.value(b.t));
    let done = false;
    for (const n of needs) { const f = work(n.c, n.t); if (f && f()) { done = true; break; } }
    if (done) continue;
    // fallback: tidy the board (merge the lowest pair), else recycle the least useful part
    const p = C.hintPair(s); if (p && act('merge', C.drop(s, p[0], p[1]))) continue;
    const res = reserved(); let worst = -1;
    s.cells.forEach((x, i) => { if (x?.k === 'item' && !res.has(i) && (worst < 0 || x.t < s.cells[worst].t)) worst = i; });
    if (worst >= 0 && act('recycle', C.recycle(s, worst))) continue;
    log.stuck++; t += 5; if (log.stuck > 50) break;
  }
  log.final = { minutes, level: s.level, built: [...s.built], coins: s.coins, stats: s.stats, seen: Object.keys(s.seen).length };
  return log;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const r = simulate({ minutes: +(process.argv[2] || 35) });
  console.log(JSON.stringify({ builds: r.builds, levels: r.levels, at: r.at, counts: r.counts, spawnStreak: r.spawnStreak, stuck: r.stuck, final: r.final }, null, 1));
  console.log('per minute (spawn/merge/feed/deliver):', r.perMin.map((m, i) => `${i}:${m?.spawn || 0}/${m?.merge || 0}/${m?.feed || 0}/${m?.deliver || 0}`).join(' '));
}

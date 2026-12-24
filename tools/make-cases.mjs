// Makes the repair cases: random trays, solved by brute force, kept when the shortest answer takes exactly m moves
// and only a few first moves lead to it. Writes v5/cases-data.mjs. Usage: node tools/make-cases.mjs [seed]
import { writeFileSync } from 'fs';
import { move, solved, parse, W } from '../v5/cases.mjs';
let seed = +process.argv[2] || 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, ri = n => Math.floor(rnd() * n);
const key = c => c.map(x => (!x ? '..' : x === '#' ? '##' : x.c + x.t)).join('');
function moves(c) { const o = []; c.forEach((a, i) => { if (!a || a === '#') return; c.forEach((b, j) => { if (i !== j && b !== '#') { const r = move(c, i, j); if (r) o.push(r.cells); } }); }); return o; }
const pot = (c, g) => c.reduce((n, x) => n + (x && x !== '#' && x.c === g.c ? 2 ** (x.t - 1) : 0), 0) >= 2 ** (g.t - 1);
export function solve(c, g, max) { // number of first moves that lead to a shortest answer, and its length
  for (let d = 1; d <= max; d++) {
    const memo = new Map(), dfs = (s, left) => { if (solved(s, g)) return true; if (!left || !pot(s, g)) return false; const k = left + key(s); if (memo.has(k)) return memo.get(k); let ok = false; for (const n of moves(s)) if (dfs(n, left - 1)) { ok = true; break; } memo.set(k, ok); return ok; };
    const good = moves(c).filter(n => dfs(n, d - 1)).length; if (good) return { len: d, good };
  }
  return null;
}
if (process.argv[1].endsWith('make-cases.mjs')) {
  // m: moves, T: goal level, k: splits, rows, holes, extra: decoys, max: first moves that may be right
  const plan = [[1, 3, 2, 3, 2, 0, 9, 1], [1, 4, 3, 3, 3, 0, 9, 1], [2, 4, 4, 3, 2, 0, 12, 3], [2, 4, 4, 4, 4, 1, 8, 3], [2, 5, 5, 4, 4, 1, 6, 4], [2, 5, 5, 4, 5, 2, 5, 4], [3, 5, 6, 4, 5, 2, 12, 5], [3, 5, 6, 5, 8, 2, 12, 5], [3, 6, 7, 5, 8, 2, 12, 5]];
  const out = [], T0 = Date.now(); const L = 'gwpt';
  for (const [m, T, k, rows, holes, extra, max, count] of plan) {
    let made = 0, tries = 0;
    while (made < count && Date.now() - T0 < 55000) {
      tries++; const c = L[(out.length) % 4], it = [T]; for (let q = 0; q < k; q++) { const big = it.filter(t => t > 1); const t = big[ri(big.length)]; it.splice(it.indexOf(t), 1, t - 1, t - 1); }
      const cells = Array(rows * W).fill(null), free = [...cells.keys()], put = v => { cells[free.splice(ri(free.length), 1)[0]] = v; };
      for (let q = 0; q < holes; q++) put('#'); for (const t of it) put({ c, t }); for (let q = 0; q < extra; q++) put({ c: L[(out.length + 1 + q) % 4], t: 1 + ri(3) });
      const g = { c, t: T }; if (solved(cells, g)) continue; const r = solve(cells, g, m); if (!r || r.len !== m || r.good > max) continue;
      out.push({ s: key(cells), g: c + T, m }); made++;
    }
    console.log(`moves ${m} goal ${T}: ${made}/${count} in ${tries} tries, ${((Date.now() - T0) / 1000).toFixed(0)} s`);
  }
  writeFileSync(new URL('../v5/cases-data.mjs', import.meta.url), '// made by tools/make-cases.mjs: s the tray (5 wide), g the part to make, m the moves\nexport const DATA = [\n' + out.map(x => '  ' + JSON.stringify(x)).join(',\n') + '\n];\n');
}

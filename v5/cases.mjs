// Pocket Foundry 1.1: repair cases. A broken toy on a small tray: a few parts, a few moves, one part to make.
// The same rules as the bench: drag onto a twin to merge, and a merged part that lands beside its twin runs on.
// Cases are made and solved by tools/make-cases.mjs, so each one is known to be possible in exactly `m` moves.
import { DATA } from './cases-data.mjs';
export const W = 5;
// (all eight cells around, straight ones first: the bench's own rule)
const around = (i, n) => { const r = Math.floor(i / W), c = i % W, o = []; for (const [a, b] of [[-1, 0], [0, 1], [1, 0], [0, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]]) { const k = (r + a) * W + c + b; if (r + a >= 0 && k < n && k >= 0 && c + b >= 0 && c + b < W) o.push(k); } return o; };
export const CH = { g: 'gear', w: 'crate', p: 'power', t: 'toy' };
// a tray is a string of two letters a cell: '..' empty, '##' closed, 'g3' a metal part of level 3
export const parse = str => str.match(/../g).map(x => (x === '..' ? null : x === '##' ? '#' : { c: x[0], t: +x[1] }));
const same = (a, b) => a && b && a !== '#' && b !== '#' && a.c === b.c && a.t === b.t && a.t < 7;
// one move. Returns null when it is not allowed, else { cells, steps } (steps: every merge, [from, to, c, t])
export function move(cells, from, to) {
  const a = cells[from], b = cells[to]; if (from === to || !a || a === '#' || b === '#') return null;
  const out = cells.slice(), steps = [];
  if (!b) { out[to] = a; out[from] = null; return { cells: out, steps }; }
  if (!same(a, b)) return null;
  let f = from, at = to;
  for (;;) { const x = out[f]; out[f] = null; out[at] = { c: x.c, t: x.t + 1 }; steps.push([f, at, x.c, x.t + 1]); const j = around(at, out.length).find(k => same(out[at], out[k])); if (j === undefined) break; f = at; at = j; }
  return { cells: out, steps };
}
export const solved = (cells, goal) => cells.some(x => x && x !== '#' && x.c === goal.c && x.t >= goal.t);
// The n-th case. Past the last one they come back mirrored and in other materials, so none looks the same.
export const CASES = DATA;
export function caseOf(n) {
  const base = DATA[n < DATA.length ? n : 6 + (n - 6) % (DATA.length - 6)], lap = n < DATA.length ? 0 : Math.floor((n - 6) / (DATA.length - 6));
  let cells = parse(base.s); const map = { g: 'gwpt', w: 'wptg', p: 'ptgw', t: 'tgwp' }, col = c => map[c][lap % 4];
  if (lap % 2) { const rows = cells.length / W; cells = cells.map((_, i) => cells[Math.floor(i / W) * W + (W - 1 - i % W)]); void rows; }
  return { n, moves: base.m, goal: { c: CH[col(base.g[0])], t: +base.g[1] }, cells: cells.map(x => (x && x !== '#' ? { c: CH[col(x.c)], t: x.t } : x)) };
}

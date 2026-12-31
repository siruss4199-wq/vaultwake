// A. Belt Bender. Draw one belt from the hatch to the truck. EVERY belt tile that touches a machine uses that machine once.
// The toy is a tower of blocks. Machines: R B Y put a block of that colour on top; F turns the tower over; X takes the top block off; D copies the top block.
export const W = 5, H = 6, DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], MAXH = 7; // clockwise from the top: the order in which one tile uses its neighbours
export const idx = (x, y) => y * W + x, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H, near = i => DIR.map(([a, b]) => { const x = i % W + a, y = (i / W | 0) + b; return inside(x, y) ? idx(x, y) : -1; });
const N = Array.from({ length: W * H }, (_, i) => near(i));
export function use(t, m) { if (m === 'F') return [...t].reverse().join(''); if (m === 'X') return t.slice(0, -1); if (m === 'D') return t && t.length < MAXH ? t + t.at(-1) : t; if ('RBY'.includes(m)) return t.length < MAXH ? t + m : t; return t; }
export const touch = (g, i) => N[i].filter(j => j >= 0 && g[j] && g[j] !== '#').map(j => j);
export const tile = (g, i, t) => touch(g, i).reduce((a, j) => use(a, g[j]), t);
export const make = (g, path) => path.reduce((t, i) => tile(g, i, t), '');
export const adjacent = (a, b) => N[a].includes(b);
// every belt that solves a level, shortest first. moves: machines that may stand elsewhere are tried by the caller
export function solve(g, s, e, goal, max = 30, cap = 4000) { const out = [], seen = new Uint8Array(W * H); let nodes = 0; const go = (i, t, path) => { if (++nodes > 400000 || out.length >= cap) return; t = tile(g, i, t); path.push(i); seen[i] = 1; if (i === e) { if (t === goal) out.push([...path]); } else if (path.length < max) for (const j of N[i]) if (j >= 0 && !seen[j] && !g[j]) go(j, t, path); seen[i] = 0; path.pop(); }; go(s, '', []); return out.sort((a, b) => a.length - b.length); }

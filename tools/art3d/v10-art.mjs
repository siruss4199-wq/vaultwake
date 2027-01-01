// New art for the merge game: electric toys (the original toys, plugged in) and the straps that hold a part down.
import { THREE, M, rbox, cyl, torus, sphere, group, at, halo } from './kit.mjs'; import { chains } from './items.mjs';
const PI = Math.PI, BULB = ['#ffb400', '#ff3b2a', '#12b5ff', '#35d435'];
// a lit stage under the toy: dark plate, cyan neon ring, coloured bulbs round the edge, a battery pack at the back
const stage = (r, n) => group(at(cyl(r, r * 1.05, .2, M.paint('#27455c', .4)), 0, .1), at(cyl(r * .86, r * .86, .05, M.paint('#3f7fa3', .3)), 0, .22), at(torus(r * .97, .055, M.glow('#19c8f0', .9)), 0, .2, 0, PI / 2),
  ...Array.from({ length: n }, (_, i) => { const a = PI * (.08 + .84 * i / (n - 1)); return at(sphere(.13, M.glow(BULB[i % 4], .55), 16), Math.cos(a) * r * 1.02, .1, Math.sin(a) * r * 1.02); }),
  at(halo('#62e6ff', r * 2.6, .22), 0, .5, -r * .6));
const fit = (o, w) => { const b = new THREE.Box3().setFromObject(o), s = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3()), k = w / Math.max(s.x, s.z); const g = group(o); o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b.min.y; g.scale.setScalar(k); g.position.y = .24; return g; };
const bolt = (x, y, z) => { const s = new THREE.Shape([[.05, .5], [-.22, -.05], [-.02, -.05], [-.1, -.5], [.24, .1], [.03, .1], [.16, .5]].map(p => new THREE.Vector2(...p))); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), M.glow('#ffb300', .55)); m.position.set(x, y, z); return m; };
export const etoy = t => group(stage(.98, 7), fit(chains.toy[t](), [1.75, 1.75, 1.75, 2, 1.55, 2.25, 1.35][t]), bolt(.95, 1.35 + (t > 3 ? .5 : 0), .5));
// two ratchet straps crossed over a part, seen from above, with a steel buckle
export const strap = () => { const s = M.paint('#c94f14', .8), g = group(); for (const a of [1, -1]) { const b = rbox(3.05, .06, .2, .03, s); g.add(at(b, 0, a * .03, 0, 0, a * .78)); for (const e of [-1, 1]) g.add(at(rbox(.26, .12, .34, .05, M.darkSteel()), Math.cos(.78) * 1.5 * e, .02, -Math.sin(.78) * 1.5 * e * a, 0, a * .78)); } g.add(at(rbox(.46, .16, .46, .08, M.darkSteel()), 0, .1, 0, 0, .78), at(rbox(.22, .1, .22, .05, M.brass()), 0, .2, 0, 0, .78)); return g; };

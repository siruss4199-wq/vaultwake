// Direction A, "Living Miniature Factory": the hall is the board. You merge the machines themselves,
// and what you build decides what rolls down the belt.
import { THREE, stage, mat, rb, cyl, sph, tor, at, grp, live, model, blob, halo, canvasTex, el, $, Q, FILM, sfx, buzz, rnd, pickOf, lerp, clamp, fmt, ease, store, PI } from './engine.mjs';
import { mech, toy, ghostToy, truck, hopper, hookBlock, FAM, TNAME, TOY, hazard } from './a-art.mjs';
const U = 1.28, V3 = (x, y, z) => new THREE.Vector3(x, y, z), db = store('pf-dir-a');
export const STAGE = [ // the hall grows in place
  { n: 3, m: 4, w: 4, h: 3, every: 1.9, truck: 5, cost: 0, name: 'Shed' }, { n: 4, m: 6, w: 6, h: 4, every: 1.25, truck: 8, cost: 320, name: 'Workshop' }, { n: 5, m: 7, w: 7, h: 5, every: .85, truck: 12, cost: 16000, name: 'Factory' }];
const WORTH = [1, 3, 9, 26, 75], CD = { press: 2.7, paint: 2.4, fit: 2.4 };
export const value = (p, q, f) => Math.round(WORTH[p] * (1 + q * .8) * (1 + f * .6));

const E = stage({ sky: '#1c2a35', sun: { c: '#ffe9c4', i: 2.9, d: [-5, 10, 5] }, exposure: 1.02, hemi: ['#dff1ff', '#7a5c44', .75], env: { room: '#7b8791', key: 10, fill: 4, i: .7 } });
let s = db.load() || { st: 0, coins: 0, cells: [], buys: 0, shipped: 0, seen: {}, next: null, t: 0 };
s.land ??= innerWidth > innerHeight * 1.05; // a wide screen starts with a wide hall
if (s.land) for (const q of STAGE) [q.n, q.m] = [q.w, q.h];
const G = () => STAGE[s.st], idx = (c, r) => r * G().n + c, cr = i => [i % G().n, Math.floor(i / G().n)];
const pos = i => { const [c, r] = cr(i); return V3((c - (G().n - 1) / 2) * U, 0, (r - (G().m - 1) / 2) * U); };
const face = i => { const [c, r] = cr(i); return r === G().m - 1 ? 0 : c === 0 ? -PI / 2 : r === 0 ? PI : null; }; // which side touches the belt
const world = new THREE.Group(), hall = new THREE.Group(), mover = new THREE.Group(); E.scene.add(world); world.add(hall, mover);

// ---------------------------------------------------------------- the belt: along the back, down the left, across the front
let path = [], len = 0, slats, workAt = {};
const at_ = d => { d = clamp(d, 0, len); let i = 0; while (i < path.length - 2 && d > path[i].d + path[i].l) i++; const a = path[i], b = path[i + 1], k = (d - a.d) / a.l; return { x: lerp(a.x, b.x, k), z: lerp(a.z, b.z, k), a: a.a }; };
function layout() {
  const { n, m } = G(), x0 = -(n + 1) / 2 * U, x1 = (n + .55) / 2 * U, z0 = -(m + 1) / 2 * U, z1 = -z0, R = .5; path = [];
  const pts = [[x1, z0]]; const arc = (cx, cz, a0) => { for (let k = 0; k <= 8; k++) { const a = a0 - k / 8 * PI / 2; pts.push([cx + Math.cos(a) * R, cz - Math.sin(a) * R]); } }; arc(x0 + R, z0 + R, PI / 2 + PI * 0); 
  // the arcs run counter-clockwise seen from above
  pts.length = 1; for (let k = 0; k <= 8; k++) { const a = PI / 2 + k / 8 * PI / 2; pts.push([x0 + R + Math.cos(a) * R, z0 + R - Math.sin(a) * R]); } for (let k = 0; k <= 8; k++) { const a = PI + k / 8 * PI / 2; pts.push([x0 + R + Math.cos(a) * R, z1 - R - Math.sin(a) * R]); } pts.push([x1, z1]);
  len = 0; pts.forEach(([x, z], i) => { const nx = pts[i + 1]; const l = nx ? Math.hypot(nx[0] - x, nx[1] - z) : 0; path.push({ x, z, d: len, l, a: nx ? Math.atan2(nx[0] - x, nx[1] - z) : 0 }); len += l; });
  workAt = {}; for (let i = 0; i < n * m; i++) { const f = face(i); if (f === null) continue; const p = pos(i), tx = p.x + Math.sin(f) * 1.14, tz = p.z + Math.cos(f) * 1.14; let best = 0, bd = 9; for (let d = 0; d < len; d += .05) { const q = at_(d), e = Math.hypot(q.x - tx, q.z - tz); if (e < bd) bd = e, best = d; } workAt[i] = best; }
}
const lampG = [];
function buildHall() {
  hall.clear(); lampG.length = 0; const { n, m } = G(), w = (n + 2.1) * U, d = (m + 2.3) * U, z0 = -d / 2, st = s.st;
  const floorC = ['#6b5847', '#54707a', '#3f6a72'][st], tileC = ['#7c6753', '#5f7f89', '#4a7a82'][st], wall = ['#8a4a37', '#c9573c', '#f3e7cf'][st];
  const S = grp(); S.add(at(rb(w + .7, .5, d + .7, .12, mat.paint(['#3a3029', '#2d3a44', '#2d3a44'][st], .8)), 0, -.27), at(rb(w + .3, .1, d + .3, .04, mat.paint(floorC, .75)), 0, -.05));
  // floor plates: working pads next to the belt carry a yellow edge
  for (let i = 0; i < n * m; i++) { const p = pos(i), f = face(i); S.add(at(rb(U * .95, .06, U * .95, .06, mat.paint(tileC, .7)), p.x, .0, p.z)); if (f !== null) S.add(at(rb(U * .62, .02, .07, .01, mat.paint('#f5b21c', .6)), p.x + Math.sin(f) * U * .42, .035, p.z + Math.cos(f) * U * .42, 0, f)); }
  // belt frame and rollers
  for (let i = 0; i < path.length - 1; i++) { const a = path[i]; const mid = at_(a.d + a.l / 2); S.add(at(rb(.78, .16, a.l + .06, .03, mat.dark()), mid.x, .28, mid.z, 0, a.a)); for (const q of [-1, 1]) S.add(at(rb(.08, .2, a.l + .08, .03, mat.paint(['#a9703a', '#f5b21c', '#f5b21c'][st], .5)), mid.x + Math.cos(a.a) * .42 * q, .36, mid.z - Math.sin(a.a) * .42 * q, 0, a.a)); }
  for (let k = .4; k < len; k += 1.1) { const q = at_(k); for (const e of [-.34, .34]) S.add(at(cyl(.05, .06, .28, mat.dark(), 10), q.x + Math.cos(q.a) * e, .13, q.z - Math.sin(q.a) * e)); }
  // back wall with the toy shelf, windows, and a side wall
  const wh = [3.5, 4.0, 4.6][st], wz = z0 - .12, Wm = st === 2 ? mat.paint(wall, .8) : mat.map('brick' + st, () => canvasTex(128, 128, g => { g.fillStyle = st ? '#e2a184' : '#5b3529'; g.fillRect(0, 0, 128, 128); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = `hsl(${st ? 11 : 13} ${st ? 56 : 42}% ${(st ? 47 : 33) + ((x * 7 + y * 5) % 5) * 1.6}%)`; g.fillRect(x * 32 + (y % 2) * 16 + 1.5, y * 16 + 1.5, 29, 13); } }, 1), .85);
  if (Wm.map) Wm.map.repeat.set(1.2, 1.2);
  S.add(at(rb(w + .7, wh, .3, .05, Wm), 0, wh / 2, wz), at(rb(w + .86, .16, .44, .05, mat.paint('#2d3a44', .6)), 0, wh, wz));
  S.add(at(rb(.3, wh * .42, d + .3, .05, Wm), -w / 2 - .2, wh * .21, 0), at(rb(.42, .12, d + .4, .05, mat.paint('#2d3a44', .6)), -w / 2 - .2, wh * .42, 0));
  for (const y of [1.15, 1.85]) S.add(at(rb(w * .9, .07, .42, .02, mat.paint(['#a9703a', '#a9703a', '#c98d52'][st], .6)), 0, y, wz + .32));
  const winN = [2, 3, 4][st]; for (let i = 0; i < winN; i++) { const x = (i - (winN - 1) / 2) * w / winN * .92; S.add(at(rb(w / winN * .62, .56 + st * .3, .08, .04, mat.paint('#2d3a44', .5)), x, wh - .55 - st * .1, wz + .14), at(rb(w / winN * .54, .46 + st * .3, .06, .02, mat.glow(['#ffb765', '#cfefff', '#dff6ff'][st], st ? .75 : .9)), x, wh - .55 - st * .1, wz + .17), at(rb(.05, .5 + st * .3, .1, .01, mat.paint('#2d3a44', .5)), x, wh - .55 - st * .1, wz + .18)); }
  if (st > 0) for (let i = 0; i < st + 1; i++) { const x = -w / 2 + .7 + i * .9; S.add(at(cyl(.24, .3, 1.6 + i * .3, mat.paint('#f3e7cf', .7)), x, wh + .6, wz - .5), at(cyl(.27, .27, .22, mat.paint('#e4492f', .6)), x, wh + 1.1 + i * .15, wz - .5)); lampG.push(V3(x, wh + 1.5 + i * .3, wz - .5)); }
  // the yard and road in front
  S.add(at(rb(60, .1, 60, .02, mat.paint(['#31424a', '#5b9150', '#649a55'][st], .95)), 0, -.55, 0), at(rb(60, .1, 1.9, .02, mat.paint('#39454d', .9)), 0, -.46, d / 2 + 1.25)); for (let k = -9; k < 10; k++) S.add(at(rb(.7, .02, .07, .01, mat.paint('#e9e2cf', .8)), k * 1.6, -.4, d / 2 + 1.98));
  const tree = (x, z, k) => { S.add(at(cyl(.08, .11, .6, mat.paint('#7a5230', .8)), x, -.2, z), at(sph(.52 * k, mat.paint(st ? '#4f9d55' : '#2c5049', .85), 14), x, .4, z), at(sph(.36 * k, mat.paint(st ? '#62b060' : '#335a50', .85), 14), x + .25, .72, z - .1)); }; for (let k = 0; k < 9; k++) tree(-w / 2 - 1.6 - (k % 3) * 1.3, -d / 2 + k * 1.2, 1 + (k % 2) * .3), tree(w / 2 + 1.7 + (k % 3) * 1.3, -d / 2 - .6 + k * 1.05, 1 + (k % 3) * .2);
  const B = model('hall' + st, () => S, { shade: 0 }); hall.add(B);
  const H = hopper(); H.position.set(path[0].x + .35, 0, path[0].z); hall.add(H);
  // slats of the belt, moved every frame
  const sl = new THREE.InstancedMesh(rb(.7, .05, .2, .02, mat.dark()).geometry, new THREE.MeshStandardMaterial({ color: ['#4b4038', '#3a4750', '#3a4750'][st], roughness: .8 }), Math.floor(len / .24)); sl.receiveShadow = true; slats = sl; hall.add(sl);
  // toy shelf: every body in every finish; what you have not made yet is a dark shape
  shelf.clear(); shelf.position.set(0, 0, wz + .34); hall.add(shelf); slots.clear();
  for (let p = 1; p <= 4; p++) for (let q = 1; q <= 4; q++) { const k = (p - 1) * 4 + q - 1, col = k % 8, row = k >> 3, h = new THREE.Group(); h.position.set((col - 3.5) * w * .9 / 8.2, row ? 1.18 : 1.88, 0); h.scale.setScalar(.62 + st * .1); h.rotation.y = -.5; shelf.add(h); slots.set(`${p}${q}`, h); h.add(s.seen[`${p}${q}`] ? toy(p, q, s.seen[`${p}${q}`] - 1) : ghostToy(p)); }
  const night = st === 0; E.scene.background.set(['#1b2733', '#bfe3ea', '#a9ddec'][st]); E.key.intensity = night ? 1.7 : 2.9; E.key.color.set(night ? '#ffcf95' : '#fff1d6'); E.scene.environmentIntensity = night ? .42 : .75; E.scene.children.find(o => o.isHemisphereLight).intensity = night ? .45 : .85;
  if (night) { const l = halo('#ffb765', 3.4, .35); l.position.set(0, wh - .5, wz + .7); hall.add(l); }
  E.sun(V3(0, 0, .3), Math.max(w, d) * .82);
}
const shelf = new THREE.Group(), slots = new Map();
function cameraTo(dur = 0) { const pts = () => { const { n, m } = G(), w = (n + 2.1) * U / 2, d = (m + 2.3) * U / 2; return E.wide ? [V3(-w - .3, 0, -d), V3(w + .3, 0, -d), V3(-w - .3, 2.6 + s.st * .5, -d), V3(w + .3, 2.6 + s.st * .5, -d), V3(-w - .3, 0, d + 1.9), V3(w + .3, 0, d + 1.9)] : [V3(-w - .02, 0, -d), V3(w + .02, 0, -d), V3(0, 3.6 + s.st * .5, -d), V3(-w + .1, 0, d + 1.9), V3(w - .1, 0, d + 1.9)]; };
  return E.frame(pts, () => ({ pitch: E.wide ? .8 : .86, yaw: E.wide ? .0 : 0, inset: E.wide ? { t: 14, b: 14, l: 16, r: 16 } : { t: 58, b: 84, l: 2, r: 2 } }), dur); }

// ---------------------------------------------------------------- machines
const units = new Map(); // cell -> {f,t,o,cd,job}
function put(i, f, t) { const o = new THREE.Group(), m = mech(f, t); m.scale.setScalar(1.12); o.add(m, blob(1.35, 1.35, .45)); o.userData = { pick: { cell: i }, m }; const u = { f, t, o, m, cd: .3 + rnd(), k: rnd() * 9, i }; o.userData.pick = u; o.position.copy(pos(i)); mover.add(o); units.set(i, u); turn(u, 0); s.cells[i] = { f, t }; return u; }
function turn(u, dur = .25) { const f = u.f === 'bot' ? 0 : face(u.i) ?? .45, a = u.m.rotation.y; let b = f; while (b - a > PI) b -= 2 * PI; while (a - b > PI) b += 2 * PI; if (!dur) u.m.rotation.y = f; else E.tw(dur, k => { u.m.rotation.y = lerp(a, b, k); }); u.on = u.f === 'bot' || face(u.i) !== null; }
const free = () => { const a = []; for (let i = 0; i < G().n * G().m; i++) if (!units.has(i)) a.push(i); return a; };
const near = (a, b) => { const [c, r] = cr(a), [x, y] = cr(b); return Math.max(Math.abs(c - x), Math.abs(r - y)) === 1; };
const boost = i => { let b = 1; for (const [j, u] of units) if (u.f === 'bot' && near(i, j)) b += .45 * u.t; return b; };

// ---------------------------------------------------------------- the line
const toys = []; let feed = 0, beltT = 0; const SP = 1.05;
const T = { o: truck(), x: 0, load: [], state: 'here' }; mover.add(T.o); T.bed = new THREE.Group(); T.o.add(T.bed);
const truckPos = () => V3(G().n * U / 2 - .75 - s.st * .2, -.42, (G().m + 2.3) * U / 2 + 1.12);
function show(t) { const o = toy(t.p, t.q, t.f); if (t.m) t.o.remove(t.m); t.m = o; t.o.add(o); }
function newToy(d = 0) { const t = { d, p: 0, q: 0, f: 0, o: new THREE.Group(), hold: 0, done: {} }; show(t); mover.add(t.o); t.o.scale.setScalar(1.12); toys.push(t); toys.sort((a, b) => b.d - a.d); return t; }
async function work(u, t) {
  const F = { press: 'p', paint: 'q', fit: 'f' }[u.f]; t.hold = 9; u.busy = 1; u.cd = CD[u.f] / boost(u.i); const heads = u.m.userData.parts.head || [], v = (.17 / Math.sqrt(boost(u.i)));
  if (u.f === 'press') { const h = heads[0], y = h.userData.home.p.y; await E.to(h.position, { y: .98 }, v, { ease: ease.in }); t[F] = u.t; show(t); sfx('press', { tier: u.t }); E.bump(.025 + u.t * .012); E.bits(V3(t.o.position.x, .7, t.o.position.z), ['#dcab72', '#c98d52'], 5, 1.7, .06); E.pop(t.o, .35, .4, 1.12); await E.to(h.position, { y }, .34); }
  else if (u.f === 'paint') { const c = ['#ef4a30', '#138a83', '#4d8dff', '#ffcf45'][u.t - 1]; E.puff(V3(t.o.position.x, .75, t.o.position.z), c, .42, 5, .35, .75); sfx('hiss'); await E.wait(v); t[F] = u.t; show(t); E.pop(t.o, .22, .4, 1.12); await E.wait(.16); }
  else { sfx('servo'); await Promise.all(heads.map(h => E.to(h.rotation, { x: .42 }, v, { ease: ease.in }))); t[F] = u.t; show(t); sfx('ratchet'); E.bits(V3(t.o.position.x, .9, t.o.position.z), '#ffe48a', 4, 1.5, .045); E.pop(t.o, .22, .4, 1.12); heads.forEach(h => E.to(h.rotation, { x: 0 }, .4, { ease: ease.back })); }
  t.hold = 0; u.busy = 0; first(t);
}
// the first toy of each kind goes up on the shelf
function first(t) { if (!t.p || !t.q) return; const k = `${t.p}${t.q}`; if ((s.seen[k] || 0) >= t.f + 1) return; const fresh = !s.seen[k]; s.seen[k] = t.f + 1; const h = slots.get(k), c = toy(t.p, t.q, t.f); const w = h.getWorldPosition(V3()), g = new THREE.Group(); g.add(c); g.position.copy(t.o.position); g.scale.setScalar(1.12); mover.add(g); const big = fresh ? 2.1 : 1.3;
  E.tw(1.15, k2 => { g.position.lerpVectors(t.o.position, w, clamp((k2 - .35) / .65)); g.position.y += Math.sin(clamp(k2 * 1.1) * PI) * 2.4 * (1 - k2 * .5); const z = k2 < .5 ? lerp(1.12, big, ease.back(k2 * 2)) : lerp(big, h.scale.x, (k2 - .5) * 2); g.scale.setScalar(z); g.rotation.y = -.5 + (1 - k2) * 7; }, { ease: ease.io }).then(() => { mover.remove(g); h.clear(); h.add(c); E.pop(h, .3, .5, h.scale.x); sfx('discover'); }); if (fresh) { const n = Object.keys(s.seen).length; E.float(V3(t.o.position.x, 2.2, t.o.position.z), `${['', 'Red', 'Striped', 'Chrome', 'Golden'][t.q]} ${TOY[t.p]}`, 'new'); sfx('reveal'); hud(); } }
function depart() {
  T.state = 'away'; const pay = T.load.reduce((a, t) => a + value(t.p, t.q, t.f), 0), p0 = truckPos(); sfx('ship'); E.puff(V3(T.o.position.x - 1.7, .1, p0.z), '#e9edf0', .4, 4, .7, .5);
  E.float(V3(T.o.position.x, 1.7, p0.z), `+${fmt(pay)}`, 'pay'); s.coins += pay; s.shipped += T.load.length; earn.push([E.t, pay]); sfx('coin'); hud(true); save();
  E.tw(1.15, k => { T.o.position.x = p0.x + k * 13; T.o.rotation.z = -.03 * Math.sin(k * PI); }, { ease: ease.in }).then(() => { T.bed.clear(); T.load.length = 0; return E.tw(1.25, k => { const q = truckPos(); T.o.position.set(lerp(q.x - 14, q.x, k), q.y, q.z); }, { ease: ease.out }); }).then(() => { T.state = 'here'; });
}
const earn = [];
function tick(dt, t) {
  s.t += dt; beltT += dt * SP; const gap = .82; // slats
  if (slats) { const n = slats.count, st = len / n, o = tick.o ||= new THREE.Object3D(); for (let i = 0; i < n; i++) { const q = at_((i * st + beltT) % len); o.position.set(q.x, .385, q.z); o.rotation.y = q.a; o.updateMatrix(); slats.setMatrixAt(i, o.matrix); } slats.instanceMatrix.needsUpdate = true; }
  feed -= dt; if (feed <= 0 && (!toys.length || toys.at(-1).d > gap)) { feed = G().every; newToy(); }
  for (let i = 0; i < toys.length; i++) { const q = toys[i]; q.hold = q.hold > 5 ? q.hold : Math.max(0, q.hold - dt); if (!q.hold && !q.load) { const lim = i && !toys[i - 1].load ? toys[i - 1].d - gap : len - .35; q.d = Math.min(q.d + SP * dt, lim); }
    if (!q.load) { const w = at_(q.d); q.o.position.set(w.x, .42, w.z); let da = w.a + PI / 2 - q.o.rotation.y; q.o.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 8); }
    if (!q.load && q.d >= len - .4 && T.state === 'here' && T.load.length < G().truck) { q.load = 1; const k = T.load.length; T.load.push(q); const cols = G().truck > 8 ? 4 : G().truck > 5 ? 4 : 3, b = V3(-1.2 + (k % cols) * (1.55 / (cols - 1)), .58 + Math.floor(k / (cols * 2)) * .42, (Math.floor(k / cols) % 2 - .5) * .52); const e = b.clone().add(T.o.position); E.hop(q.o, e, 1.1, .42).then(() => { toys.splice(toys.indexOf(q), 1); T.bed.add(q.o); q.o.position.copy(b); q.o.scale.setScalar(.9); sfx('feed'); E.tw(.25, z => { T.o.position.y = -.42 - Math.sin(z * PI) * .05; }, { ease: ease.lin }); if (T.load.length >= G().truck && T.load.every(x => x.o.parent === T.bed)) E.wait(.25).then(depart); }); } }
  for (const [i, u] of units) { u.cd -= dt; const P = u.m.userData.parts, on = u.on && u !== E.drag?.u; for (const w of P.wheel || []) { const sp = on ? (u.busy ? 9 : 2.2) * boost(i) : 0; if (u.f === 'press') w.rotation.x += dt * sp * (u.t === 1 ? 0 : 1); else w.rotation.y += dt * sp; }
    if (u.f === 'press' && u.t === 1 && P.wheel) P.wheel[0].rotation.x = u.busy ? 1.1 : lerp(P.wheel[0].rotation.x, 0, dt * 8);
    if (on && u.f !== 'bot' && !u.busy && u.cd <= 0) { const F = { press: 'p', paint: 'q', fit: 'f' }[u.f], q = toys.find(x => !x.hold && !x.load && x[F] < u.t && Math.abs(x.d - workAt[i]) < .16); if (q) { q.d = lerp(q.d, workAt[i], .7); work(u, q); } }
    if (u.f === 'bot') bot(u, dt, t); else if (!u.on && u !== E.drag?.u) u.m.position.y = Math.max(0, Math.sin(t * 9 + u.k)) * .07 * (Math.sin(t * 1.3 + u.k) > .55 ? 1 : 0); else u.m.position.y = 0; }
  if (lampG.length && Math.floor(t * 1.6) !== Math.floor((t - dt) * 1.6)) E.puff(lampG[Math.floor(t * 1.6) % lampG.length], '#ffffff', .35, 1, .7, .5);
  while (earn.length && earn[0][0] < E.t - 40) earn.shift();
}
// robots walk to the machines around them and hurry them along
function bot(u, dt, t) { const P = u.m.userData.parts, A = P.arm || [], N = P.neck?.[0]; if (u === E.drag?.u) { A.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (2.2 + Math.sin(t * 14) * .3); }); return; }
  if (!u.goal || t > u.until) { const l = [...units.values()].filter(x => x.f !== 'bot' && near(u.i, x.i)); u.goal = l.length ? l[(u.gi = (u.gi || 0) + 1) % l.length] : 'home'; u.until = t + (l.length ? 2.6 : 3); }
  const h = pos(u.i), g = u.goal !== 'home' && units.get(u.goal.i) === u.goal ? pos(u.goal.i) : null, tgt = g ? g.clone().sub(h).multiplyScalar(.27) : V3(0, 0, 0), d = tgt.clone().sub(u.m.position); d.y = 0; const L = d.length(), walking = L > .03;
  if (walking) { u.m.position.addScaledVector(d.normalize(), Math.min(L, dt * 1.3)); u.m.position.y = Math.abs(Math.sin(t * 12)) * .06; } else u.m.position.y = 0; const want = walking ? Math.atan2(d.x, d.z) : g ? Math.atan2(g.x - h.x, g.z - h.z) : Math.sin(t * .4 + u.k) * .8, da = want - u.m.rotation.y; u.m.rotation.y += Math.atan2(Math.sin(da), Math.cos(da)) * Math.min(1, dt * 9);
  A.forEach((a, i) => { a.rotation.x = walking ? Math.sin(t * 12 + i * PI) * .7 : g ? (i ? -1.5 + Math.sin(t * 13) * .5 : -.9) : 0; a.rotation.z = 0; }); if (N) { N.rotation.z = Math.sin(t * 3 + u.k) * .07; N.position.y = N.userData.home.p.y + Math.abs(Math.sin(t * 6)) * .02; } if (g && !walking && Math.sin(t * 13) > .98 && rnd() > .5) E.bits(V3(h.x + u.m.position.x * 1.7, .75, h.z + u.m.position.z * 1.7), '#ffe48a', 2, 1.1, .035); }

// ---------------------------------------------------------------- the crane brings the next machine; it hangs in plain sight before you can pay for it
const hook = new THREE.Group(); mover.add(hook); let hang = null;
const cost = () => [0, 8, 14, 20, 28][s.buys] ?? Math.round(28 * 1.155 ** (s.buys - 4));
function choose() { const script = [['press', 1], ['paint', 1], ['press', 1], ['fit', 1], ['paint', 1], ['bot', 1], ['press', 1], ['fit', 1]]; if (s.buys < script.length) return script[s.buys]; const pow = { press: 0, paint: 0, fit: 0, bot: 2.2 }; for (const u of units.values()) pow[u.f] += 2 ** (u.t - 1); const l = Object.entries(pow).sort((a, b) => a[1] - b[1]), r = rnd(); const f = l[r < .55 ? 0 : r < .82 ? 1 : r < .95 ? 2 : 3][0]; return [f, s.st > 1 && rnd() < .4 ? 2 : s.st > 0 && rnd() < .12 ? 2 : 1]; }
const hookPos = () => V3(G().n * U / 2 + .1, 1.55 + s.st * .1, -(G().m) * U / 2 + 1.05);
function newHang() { s.next ||= choose(); hook.clear(); const m = mech(...s.next); m.scale.setScalar(.95); m.rotation.y = -.5; hook.add(hookBlock(), at(m, 0, -m0(m) * .95, 0)); hang = m; const p = hookPos(); hook.position.set(p.x + 5, p.y + 1.2, p.z); E.to(hook.position, { x: p.x, y: p.y }, .8, { ease: ease.back }); hud(); }
const m0 = m => new THREE.Box3().setFromObject(m).max.y;
let craneBusy = false;
async function buy() {
  const f = free(); if (craneBusy || !s.next) return; if (s.coins < cost()) { sfx('error'); E.pop($('#buy').__o ||= { scale: { set() {}, setScalar() {} } }); $('#buy').classList.remove('no'); void $('#buy').offsetWidth; $('#buy').classList.add('no'); return; } if (!f.length) { sfx('error'); $('#buy').classList.add('no'); hintTwin(); return; }
  s.coins -= cost(); const [fm, t] = s.next, mid = f.filter(i => face(i) === null), edge = f.filter(i => face(i) !== null); // it lands in the middle when it can: where it works is your call
  const i = fm === 'bot' ? (mid[0] ?? edge[0]) : s.buys < 4 && mid.length ? mid[0] : (edge.length ? pickOf(edge) : mid[0]); s.buys++; s.next = null; craneBusy = true; hud(); const p = pos(i); sfx('crane');
  await E.to(hook.position, { x: p.x, z: p.z, y: 2.6 }, .55, { ease: ease.io }); await E.to(hook.position, { y: 1.05 }, .3, { ease: ease.in }); const spot = units.has(i) ? free()[0] : i; if (spot === undefined) { s.next = [fm, t]; craneBusy = false; return newHang(); } hook.remove(hang); const u = put(spot, fm, t); land(u); await E.to(hook.position, { y: 6 }, .3); craneBusy = false; save(); newHang();
}
function land(u, big = 0) { u.o.scale.set(1.25, .7, 1.25); E.tw(.55, k => { const q = Math.cos(k * 14) * (1 - k) * .28; u.o.scale.set(1 + q, 1 - q, 1 + q); }, { ease: ease.lin }); sfx('clamp'); buzz('tap'); E.bump(.04 + big * .02); E.puff(V3(u.o.position.x, .1, u.o.position.z), '#d9cdb8', .55, 5, .15, .5); }

// ---------------------------------------------------------------- hands: carry machines, merge twins
const ring = new THREE.Mesh(new THREE.RingGeometry(.5, .6, 40), new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0 })); ring.rotation.x = -PI / 2; ring.position.y = .06; world.add(ring);
const cellAt = p => { const c = Math.round(p.x / U + (G().n - 1) / 2), r = Math.round(p.z / U + (G().m - 1) / 2); return c < 0 || r < 0 || c >= G().n || r >= G().m ? -1 : idx(c, r); };
const twin = (a, b) => a && b && a !== b && a.f === b.f && a.t === b.t && a.t < 4;
const hintTwin = () => { for (const a of units.values()) for (const b of units.values()) if (twin(a, b)) { E.pop(a.o, .15); E.pop(b.o, .15); return; } };
E.input({
  down(x, y) { const u = E.hit(x, y, [...units.values()].map(q => q.o)); idleT = 0; if (!u) { if (E.hit(x, y, [hook]) || false) buy(); return; } E.drag = { u, x, y, moved: 0 }; sfx('select'); },
  move(x, y, held) { const d = E.drag; if (!d || !held) return; if (!d.moved && Math.hypot(x - d.x, y - d.y) < 7) return; if (!d.moved) { d.moved = 1; sfx('servo'); d.u.cd = 1; for (const q of units.values()) if (twin(d.u, q)) E.pop(q.o, .12, .6); } const g = E.ground(x, y, .55); if (!g) return; d.to = g; const c = E.aim(x, y, units.values(), d.u, twin, cellAt(E.ground(x, y, .1) || V3(99, 0, 99))); d.cell = c; ring.material.opacity = c >= 0 ? .95 : 0; if (c >= 0) { const p = pos(c), t = units.get(c); ring.position.set(p.x, .06, p.z); ring.material.color.set(twin(d.u, t) ? '#7dffb0' : '#fff3b0'); ring.scale.setScalar(twin(d.u, t) ? 1.12 : 1); if (d.over !== c) { d.over = c; sfx('select'); d.u.f !== 'bot' && turnTo(d.u, face(c)); } } },
  up() { const d = E.drag; E.drag = null; ring.material.opacity = 0; if (!d) return; const u = d.u; if (!d.moved) { E.pop(u.o, .18); u.cd = 0; sfx(u.f === 'bot' ? 'beep' : 'click'); return; } const g = d.to, c = d.cell ?? -1;
    if (c < 0 && g && g.z > (G().m + 1.9) * U / 2 + .3 && units.size > 1) return scrap(u); const t = units.get(c);
    if (c < 0 || c === u.i) { E.to(u.o.position, { ...pos(u.i) }, .25, { ease: ease.back }); turn(u); return; }
    if (twin(u, t)) return merge(u, t); const from = u.i; units.delete(from); delete s.cells[from]; if (t) { units.set(from, t); t.i = from; s.cells[from] = { f: t.f, t: t.t }; E.hop(t.o, pos(from), .8, .35); turn(t); } units.set(c, u); u.i = c; s.cells[c] = { f: u.f, t: u.t }; const p = pos(c); E.to(u.o.position, { x: p.x, y: 0, z: p.z }, .14, { ease: ease.in }).then(() => land(u)); turn(u, .14); save(); }
});
function turnTo(u, f) { const a = u.m.rotation.y; let b = f ?? .45; b = a + Math.atan2(Math.sin(b - a), Math.cos(b - a)); E.tw(.2, k => { u.m.rotation.y = lerp(a, b, k); }); }
function scrap(u) { units.delete(u.i); delete s.cells[u.i]; const v = Math.round(cost() * .4 * 1.8 ** (u.t - 1)); s.coins += v; E.float(u.o.position.clone(), `+${fmt(v)}`, 'pay'); sfx('coin'); E.tw(.3, k => { u.o.scale.setScalar(1 - k); }).then(() => mover.remove(u.o)); hud(true); save(); }
async function merge(a, b) {
  const i = b.i, p = pos(i); units.delete(a.i); delete s.cells[a.i]; units.delete(i); a.gone = b.gone = 1; sfx('whirr');
  E.to(a.o.position, { x: p.x, y: 1.15, z: p.z }, .16); await E.wait(.16); E.to(a.o.position, { y: .1 }, .12, { ease: ease.in }); await E.tw(.13, k => { b.o.scale.set(1 + k * .35, 1 - k * .6, 1 + k * .35); a.o.scale.set(1 + k * .3, 1 - k * .5, 1 + k * .3); }, { ease: ease.in }); mover.remove(a.o, b.o);
  const u = put(i, a.f, a.t + 1); sfx(u.t > 2 ? 'bigmerge' : 'merge', { tier: u.t + 1, c: 'gear' }); buzz('big'); E.bump(.07 + u.t * .025); E.bits(V3(p.x, .8, p.z), [FAM[u.f].c, '#fbf1dc', '#c3ccd2'], 8 + u.t * 2, 3); E.puff(V3(p.x, .1, p.z), '#efe6d6', .7, 7, .2, .6);
  // it builds itself up out of the floor
  E.tw(.75, k => { const y = clamp(k * 1.7), w = 1 + Math.sin(k * PI * 4) * .12 * (1 - k); u.o.scale.set(w, Math.max(.05, ease.back(y)), w); }, { ease: ease.lin }).then(() => u.o.scale.setScalar(1)); u.cd = .7;
  s.best ||= {}; if ((s.best[u.f] || 1) < u.t) { s.best[u.f] = u.t; E.float(V3(p.x, 2.6, p.z), TNAME[u.f][u.t - 1], 'new'); setTimeoutE(.35, () => sfx('discover')); } hud(); save();
}
const setTimeoutE = (t, f) => E.wait(t).then(f);

// ---------------------------------------------------------------- the hall grows
async function grow() {
  const nx = STAGE[s.st + 1]; if (!nx || s.coins < nx.cost || craneBusy || growing) return; growing = 1; s.coins -= nx.cost; const old = [...units.values()], oc = G().n; sfx('grow'); E.bump(.16); buzz('build');
  await E.tw(.45, k => { hall.position.y = -k * .5; hall.scale.set(1 + k * .02, 1 - k * .25, 1 + k * .02); }, { ease: ease.in });
  const at0 = old.map(u => cr(u.i)); s.st++; s.cells = []; units.clear(); const len0 = len; layout(); old.forEach((u, k) => { const [c, r] = at0[k], i = idx(c + (at0[k][0] >= oc - 0 ? 1 : 0), r === STAGE[s.st - 1].m - 1 ? G().m - 1 : r); u.i = i; units.set(i, u); s.cells[i] = { f: u.f, t: u.t }; E.hop(u.o, pos(i), 1.4, .8, { delay: k * .03 }).then(() => land(u)); turn(u, .6); }); toys.forEach(t => { t.d *= len / len0; }); // a toy may have joined the belt while the walls came down
  buildHall(); cameraTo(1.5); hall.scale.set(1, .02, 1); sfx('build'); E.tw(1.3, k => { hall.position.y = 0; hall.scale.y = Math.max(.02, k); }, { ease: ease.spring }); const p = truckPos(); if (T.state === 'here') E.to(T.o.position, { ...p }, 1); for (let k = 0; k < 6; k++) E.puff(V3((k - 2.5) * 1.3, .1, (G().m + 2) * U / 2), '#efe6d6', .9, 2, .5, .6);
  await E.wait(1.3); E.float(V3(0, 2.4, 0), G().name, 'big'); sfx('level'); growing = 0; hook.position.copy(hookPos()); hud(); save();
}
let growing = 0;

// ---------------------------------------------------------------- the little interface there is
const ui = el('ui', `<div id="coins"><i class="c"></i><b>0</b></div><div id="found"><b></b></div><div id="dock"><button id="buy"><i class="pic"></i><span><em></em><strong><i class="c"></i><b></b></strong></span></button><button id="grow"><span><em>Bigger hall</em><strong><i class="c"></i><b></b></strong></span><u></u></button></div>`);
$('#buy').onclick = () => { sfx('click'); buy(); }; $('#grow').onclick = () => { if (s.coins < (STAGE[s.st + 1]?.cost ?? 1e9)) return sfx('error'); grow(); };
let shown = 0; function hud(jump) { if (!$('#buy')) return; const nx = STAGE[s.st + 1], b = $('#buy'), n = s.next; b.classList.toggle('ok', s.coins >= cost() && !!n && free().length > 0); b.querySelector('em').textContent = !n ? '…' : !free().length ? 'Hall is full' : TNAME[n[0]][n[1] - 1]; b.querySelector('strong b').textContent = cost() ? fmt(cost()) : 'Free'; b.style.setProperty('--c', n ? FAM[n[0]].c : '#999'); const g = $('#grow'); g.style.display = nx && s.buys > 4 ? '' : 'none'; if (nx) { g.querySelector('b').textContent = fmt(nx.cost); g.querySelector('u').style.width = clamp(s.coins / nx.cost) * 100 + '%'; g.classList.toggle('ok', s.coins >= nx.cost); } $('#found b').textContent = `${Object.keys(s.seen).length}/16`; if (jump) { $('#coins').classList.remove('hop'); void $('#coins').offsetWidth; $('#coins').classList.add('hop'); } }
let idleT = 0;
E.ticks.add((dt, t) => { tick(dt, t); shown = Math.abs(shown - s.coins) < 1 ? s.coins : lerp(shown, s.coins, Math.min(1, dt * 7)); $('#coins b').textContent = fmt(shown); const d = E.drag; if (d?.moved && d.to) { const p = d.u.o.position; p.x = lerp(p.x, d.to.x, Math.min(1, dt * 22)); p.z = lerp(p.z, d.to.z, Math.min(1, dt * 22)); p.y = lerp(p.y, .55, Math.min(1, dt * 16)); d.u.o.rotation.z = clamp((p.x - d.to.x) * .5, -.3, .3); } else for (const u of units.values()) if (u.o.rotation.z) u.o.rotation.z *= .7;
  if (hang) hook.rotation.z = Math.sin(t * 1.6) * .05; idleT += dt; if (idleT > 7 && !E.drag) { idleT = 2; hintTwin(); } });
let saveT = 0; function save() { db.save(s); }
layout(); E.size(); buildHall(); s.cells.forEach((c, i) => c && put(i, c.f, c.t)); T.o.position.copy(truckPos()); cameraTo(); newHang(); shown = s.coins;
if (!units.size && !s.buys) { for (let d = .5; d < len - .6; d += 1.7) newToy(d); put(s.land ? 5 : 7, 'press', 1); s.buys = 1; s.next = ['paint', 1]; newHang(); s.best = {}; } else for (let d = .5; d < len - .6; d += 1.7) newToy(d); hud();
E.onSize(() => cameraTo()); E.run();
window.__pf = { at: (x, y) => E.hit(x, y, [...units.values()].map(q => q.o)), info: () => JSON.stringify({ t: Math.round(s.t), coins: Math.round(s.coins), rate: +(earn.reduce((a, b) => a + b[1], 0) / 40).toFixed(1), buys: s.buys, st: s.st, seen: Object.keys(s.seen).length, m: [...units.values()].map(u => u.f[0] + (u.f[1]) + u.t).join(' '), toys: toys.map(t => [t.d.toFixed(1), t.hold, t.load || 0].join('/')).slice(0, 3).join(' '), truck: T.state + T.load.length }), E, get s() { return s; }, units, toys, pos, cost, buy, grow, face, free, twin, cellAt, STAGE, value, hud, rate: () => earn.reduce((a, b) => a + b[1], 0) / 40, xy: i => E.screen(pos(i).setY(.45)), T };

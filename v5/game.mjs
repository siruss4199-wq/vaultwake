// Pocket Foundry: Toy Factory (presentation layer).
// Rules live in core.mjs. This file is input, the living factory, and feel.
// Every action applies its new state at once, then plays its events in order.
import * as C from './core.mjs';
import * as K from './coach.mjs';
import * as T from './task.mjs';
import { mountCrew } from './crew.mjs';
import { caseOf, move as caseMove, solved as caseSolved, W as CASE_W } from './cases.mjs';
import * as G from './guide.mjs';
import { ASPECT, ANCHORS } from './factory-anchors.mjs';
import { FIT } from './item-fit.mjs';
import { BOXES } from './factory-boxes.mjs';
import { GROW, MARK_AT } from './growth-boxes.mjs';
import { sfx, unlockAudio, setMuted, setMusic, musicPlaying, buzz, setHaptics } from './audio.mjs';
import { createTelemetry } from './telemetry.mjs';
import { store, storageOk } from './store.mjs';
import { createFunnel } from './funnel.mjs';
import * as PF from './platform.mjs';
PF.initPlatform(); // starts the portal SDK (if this build has one) without waiting for it

const $ = id => document.getElementById(id);
const ART = k => globalThis.PF_ASSETS?.[k] || `assets/${k}.webp`; // the offline build inlines the art
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (reduced) document.body.classList.add('reduced');
const params = new URLSearchParams(location.search);
// v0.26 comprehension prototypes: ?cx=a|b|c|d picks a variant (its own save slot, so v0.24/P1 saves are untouched);
// ?cx=0 plays the P1 game. CX_DEFAULT is the variant a plain visit gets.
// 1.0 is 'r'. The other rule sets stay for the regression tests.
const CX_DEFAULT = 'r';
const CXQ = params.get('cx') === '0' ? null : C.CX.includes(params.get('cx')) ? params.get('cx') : CX_DEFAULT;
const ONE = CXQ === 'r';
// 1.1: ?en=a|b|c|abc picks the engagement rules (0: plain 1.0); each prototype keeps its own save
const ENQ = !ONE ? '' : params.get('en') === '0' ? '' : /^[abc]{1,3}$/.test(params.get('en') || '') ? params.get('en') : C.EN_ALL;
const CREW = ENQ.includes('a');
const SAVE = ONE ? C.V1_SAVE_KEY + (ENQ && ENQ !== C.EN_ALL ? '-en' + ENQ : '') : CXQ ? C.SAVE_KEY + '-cx' + CXQ : C.SAVE_KEY;
document.documentElement.dataset.cx = CXQ || '';
// v0.20 board looks (prototype switch: ?board=bench|panel|mat)
document.documentElement.dataset.board = ['bench', 'panel', 'mat'].includes(params.get('board')) ? params.get('board') : 'bench';
// v0.21 task HUD layouts (prototype switch: ?hud=a|b|c)
const HUD = ['a', 'b', 'c'].includes(params.get('hud')) ? params.get('hud') : 'a';
document.documentElement.dataset.hud = HUD;
// layout b: the objective is a nameplate on the bench frame above the board; the strip below is for instructions
if (HUD === 'b') { const pl = document.createElement('section'); pl.className = 'plate'; pl.id = 'plate'; pl.appendChild(document.getElementById('goal')); document.getElementById('tray').before(pl); }
// v0.23 desktop / landscape layout: the job rack (b), chosen over a stacked column (a) and a street overlay (c),
// see docs/PF23_DESKTOP.md and commit 5ab4ff4 for the prototypes. ?dl=v22 brings back the v0.22 layout.
const DL = params.get('dl') === 'v22' ? 'v22' : 'b';
document.documentElement.dataset.dl = DL;
const desk = () => DL !== 'v22' && app.classList.contains('wide');
const uiz = () => desk() ? +app.style.getPropertyValue('--uiz') || 1 : 1;
const debug = params.has('debug');
const wait = ms => new Promise(r => setTimeout(r, reduced ? Math.min(ms, 40) : ms));
const GOLD_FX = ['#fff6c2', '#ffd34d', '#ffffff', '#ffb000', '#fff0a0'];
const CHAIN_FX = { gear: ['#fff6c2', '#ffd34d', '#ffffff', '#ffb347'], crate: ['#fff1d6', '#ffb35c', '#ffffff', '#ff8f3a'], power: ['#e9fdff', '#7fe9ff', '#ffffff', '#5fb8ff'], toy: ['#ffe3f1', '#ff7ab8', '#ffffff', '#ffd34d', '#7fe0ff', '#9be86a'] };

// ---------------------------------------------------------------- state
let returning = false, imported = false;
let state = load();
// sound: 'all' (music + sounds), 'sfx' (sounds only) or 'off'; v0.8 prefs only knew muted
let prefs = store.json('pf6-prefs', {});
if (!['all', 'sfx', 'off'].includes(prefs.sound)) prefs.sound = prefs.muted ? 'off' : 'all';
// the portal's mute (CrazyGames muteAudio) wins over the game's own setting
let siteMuted = false;
const applySound = () => { setMuted(siteMuted || prefs.sound === 'off'); setMusic(!siteMuted && prefs.sound === 'all'); };
PF.onMute(m => { siteMuted = m; applySound(); });
applySound(); setHaptics(true);
function load() {
  if (params.has('reset')) { store.remove(SAVE); for (const k of [...(CXQ ? [] : C.OLD_SAVE_KEYS), 'pf7-telemetry', 'pf8-telemetry', 'pf9-telemetry']) store.remove(k); store.set('pf-reset-at', Date.now()); if (ONE) store.set('pf1-imported', 1); clearLegacy(); }
  // one economy (v0.9.3): every new factory is the same game; older saves keep playing
  let saved = C.validate(store.get(SAVE));
  if (!saved && !params.has('reset') && !CXQ) for (const k of C.OLD_SAVE_KEYS) { saved = C.validate(store.get(k)); if (saved) break; }
  // 1.0: the newest older save is brought over once; the old save itself is left as it was
  if (!saved && ONE && !store.get('pf1-imported')) { for (const k of C.IMPORT_KEYS) { saved = C.toV1(C.validate(store.get(k))); if (saved) { imported = true; break; } } store.set('pf1-imported', 1); }
  if (saved && ENQ) C.toEn(saved, ENQ);
  returning = !!saved;
  const s = saved || C.createState({ seed: +params.get('seed') || 1 + Math.floor(Math.random() * 2e9), cx: CXQ, en: ENQ });
  // v0.15: tutorial flags moved from loose localStorage keys into the save (a new game resets them all)
  if (s.tut.mig) { const t = store.get('pf10-told'); if (t) s.tut.told = t.split(',').filter(Boolean); if (store.get('pf13-intro')) s.tut.intro = 1; K.migrate(s); }
  clearLegacy();
  return s;
}
function clearLegacy() {
  for (const k of ['pf13-intro', 'pf10-told', 'pf9-swapTip', 'pf13-swapTip', 'pf13-rescueTip']) store.remove(k);
  for (const k of store.keys()) if (k.startsWith('pf9-tease-')) store.remove(k);
}
let resetting = false; // a new game is loading: nothing may write the old board back
const tel = createTelemetry('pf9-telemetry', C.VERSION, { spawnMode: state.spawnMode, exp: state.exp, firstBot: state.firstBot, sound: prefs.sound, layout: wideOk() ? 'desk-' + DL : 'portrait' });
let booted = false; // the board is up (set on the first frame after boot)
const funnel = createFunnel({ version: C.VERSION, platform: PF.platformInfo.sdk || globalThis.CrazyGames ? 'crazygames' : 'web', returning, layout: wideOk() ? 'desk-' + DL : 'portrait', progress: () => ({ lv: state.level, b: state.built.length, c: state.coins }) });
// the funnel hears the moments the playtest log already marks
{ const F = { merge: 'firstMerge', spawn: 'firstMake', deliver: 'firstDeliver', supplied: 'firstDeliver' };
  const first = tel.first, moment = tel.moment, count = tel.count;
  tel.first = (type, extra) => { first(type, extra); if (F[type]) funnel.mark(F[type]); };
  tel.count = (type, n) => { count(type, n); if (F[type]) funnel.mark(F[type]); };
  // the portal's celebration (CrazyGames happytime) only for the big moments: a building opens, the first robot
  tel.moment = (type, extra) => { moment(type, extra); if (type === 'build') { funnel.mark('firstBuild'); PF.happytime(); } if (type === 'assembled' && funnel.record.t.firstRobot == null) { funnel.mark('firstRobot'); PF.happytime(); } }; }
// saves go to this browser and, on CrazyGames, to the Data module (PF.dataSet coalesces the writes)
function save() { if (resetting) return; const raw = JSON.stringify(state); store.set(SAVE, raw); PF.dataSet(SAVE, raw); tel.save(); }
function apply(r) {
  state = r.state; for (const e of r.events || []) if (e.type === 'assembled' && crew) crew.holdFor(e.id); // a new robot makes its entrance first

  const learnt = K.settle(state); save(); moves++; lastEv = new Set((r.events || []).map(e => e.type));
  coachEvents(r.events || []); if (learnt.length) onLearned(learnt); noteMoments(r.events || []);
  // v0.13: no truck was doable, so one was replaced at once by a job you can do now
  const sw = r.events?.find(e => e.type === 'orderSwapped' && e.auto);
  if (sw) { tel.count('autoSwap'); tel.order('auto', orderAge.get(sw.old) || 0); setTimeout(() => { if (!delivering) syncVehicles(); const n = state.orders.find(o => o.slot === sw.slot); if (n) toast(`<img src="${ART(n.needs[0].c + n.needs[0].t)}" alt=""><span><small>${n.buyer ? 'A BUYER ARRIVED' : 'NEW TRUCK'}</small>${n.buyer ? 'It buys a part you already have' : 'A job you can do right now'}</span>`, 2600); }, 450); }
}
const an = w => (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w;
const artOf = x => !x ? '' : x.k === 'gen' ? ART('gen-' + x.g + (x.lv >= 2 ? Math.min(4, x.lv) : '')) : x.k === 'mach' ? ART(state.powered ? 'mach-press2' : 'mach-press') : x.k === 'case' ? ART('mach-case') : x.z ? ART('bot-pupsleep') : x.k === 'bench' ? ART('mach-bench') : x.k === 'lot' ? ART(C.projectIcon(C.nextProject(state))) : x.k === 'tool' ? ART('mach-' + x.tool)
  : x.k === 'box' ? boxArt(x) : x.k === 'gift' ? ART('mach-gift') : ART(x.c + x.t);
// every board sprite is scaled and centred so parts read at an even size (tools/item-fit.py)
const FIT_URL = new Map(Object.entries(FIT).map(([k, v]) => [ART(k), v]));
function fitImg(img, url) { const f = FIT_URL.get(url); img.style.scale = f ? f[0] : ''; img.style.setProperty('--tx', f ? f[1] + '%' : '0%'); img.style.setProperty('--ty', f ? f[2] + '%' : '0%'); }
// a sealed cell is packed the way its line packs things: parts crate, lumber chest, power canister, toy carton
const BOX_ART = { gear: 'box-gear', crate: 'box-crate', power: 'box-power', toy: 'box-toy' };
function boxArt(x) { return ART(x.hp > 1 ? 'mach-ironbox' : BOX_ART[x.c] || 'world-mystery'); }
const GEN_NAME = { toolbox: 'Toolbox', lumber: 'Sawmill', charger: 'Charger' };
const nameOf = x => x.k === 'gen' ? C.machineInfo(x).name || GEN_NAME[x.g] || 'Producer' : x.k === 'mach' ? 'Toy Press' : x.k === 'bench' ? 'Workbench: ' + C.blueprint(state).name : x.k === 'lot' ? 'Building site: ' + (C.nextProject(state)?.stageName || C.nextProject(state)?.name || '') : x.k === 'tool' ? C.TOOLS[x.tool].split(':')[0] : x.k === 'box' ? 'Mystery box' : x.k === 'gift' ? (x.g ? 'Golden gift' : 'Gift') : (x.g ? 'Golden ' : '') + C.itemName(x.c, x.t);

// ---------------------------------------------------------------- layout
const grid = $('grid'), app = $('app'), fx = $('fx'), stage = $('stage');
// the camera glides: keep the build sign on screen where the glide ends, not where it began
stage.addEventListener('transitionend', e => { if (e.target === stage) dodgeSign(); });
// the workbench the whole factory sits on (rendered with tools/art3d/backdrop.html)
// the Clockwork Pup is the face of the game, down to the browser tab
{ const l = document.createElement('link'); l.rel = 'icon'; l.href = ART('bot-pup'); document.head.appendChild(l); }
document.documentElement.style.setProperty('--bench', `url("${ART('world-bench')}")`);
let lookX = null, lookT = null; // 1.0, beside the board: where the street camera looks for a moment
let peeking = false, peekT = null, peekAt = null; // peekAt: the x (in % of the street) a peek centres on
const cells = [];
let crew = null; // 1.1: the robots on the bench (crew.mjs)
for (let i = 0; i < C.N; i++) {
  const d = document.createElement('div'); const [r, c] = C.rc(i);
  d.className = 'cell' + ((r + c) % 2 ? ' alt' : ''); d.dataset.i = i; grid.appendChild(d); cells.push(d);
}
// v0.19: the street is filmed by a camera. It frames the lot being built (close while the
// floor is small, pulling back as the hall grows) and pans to the next lot after each building.
let camFx = null; // the x (in % of the street) the camera centres on; null: the next lot
function camFocus() { if (camFx != null) return camFx; if (C.asleep(state)) return 14; // 1.1: your tiny workshop, before anything else stands
  const p = C.nextProject(state); const a = p && ANCHORS['site-' + sid(p)]; return a ? a[0] : 50; }
// v0.22: a landscape frame (CrazyGames' desktop embeds are 16:9, 907 x 510 the most common) puts the
// street beside the board instead of above it: the same board, the same pieces, cells ~44px not 24px.
function wideOk() { const VW = document.documentElement.clientWidth, VH = innerHeight; return VW >= 640 && VW >= VH * 1.25; }
function layoutWide() {
  const VW = document.documentElement.clientWidth, H = app.clientHeight, short = H < 700, tiny = H < 620;
  app.classList.toggle('short', short); app.classList.toggle('tiny', tiny);
  const gap = tiny ? 2 : short ? 3 : 4, pad = short ? 8 : 10, side = 6, edge = 8, rows = C.ROWS, cols = C.COLS;
  const guideH = $('guide').offsetHeight || 48;
  let cell = Math.floor(Math.min(88, (H - guideH - 2 * pad - (rows - 1) * gap - edge - 10) / rows));
  const boardW = Math.ceil(cols * cell + (cols - 1) * gap + 2 * pad + 2 * side + 8);
  const leftW = Math.floor(Math.max(300, Math.min(VW - boardW, 820, H * 1.6)));
  app.style.width = leftW + boardW + 'px'; app.style.setProperty('--leftW', leftW + 'px'); app.style.setProperty('--boardW', boardW + 'px');
  grid.style.setProperty('--cell', cell + 'px'); grid.style.setProperty('--gap', gap + 'px'); grid.style.setProperty('--pad', pad + 'px');
  sizeRail(leftW, short);
  const navH = document.querySelector('.dock').offsetHeight || 54, railH = $('rail').offsetHeight || 58;
  $('rail').style.marginTop = '0px';
  const worldH = Math.max(120, H - railH - navH);
  app.style.setProperty('--worldH', worldH + 'px'); app.style.setProperty('--peekH', worldH + 'px');
  $('world').style.height = worldH + 'px'; $('world').style.marginBottom = '0px';
  camera(leftW, worldH, worldH);
}
// v0.23: the board gets the full height and is the centre of the frame; the factory keeps a real
// street view (not a 3x close-up); orders, the objective and its tip sit right against the board.
// The UI around the board scales with the frame (--uiz), so 1080p is not a phone HUD in a big room.
function layoutDesk() {
  const VW = document.documentElement.clientWidth, H = app.clientHeight;
  const z = Math.max(0.86, Math.min(1.6, H / 580));
  app.style.setProperty('--uiz', z.toFixed(3));
  app.classList.remove('short', 'tiny');
  const gap = H < 620 ? 3 : 4, pad = H < 620 ? 8 : 10, side = 6, edge = 8, M = Math.round(10 * z), cols = C.COLS, rows = C.ROWS;
  const rackW = Math.round(Math.max(150 * z, Math.min(VW * 0.17, 200 * z)));
  const chrome = 2 * pad + 2 * side + 8 + 2 * M;
  // the board as tall as the frame, but the factory keeps at least 36% of the width
  const byH = (H - 2 * M - 2 * pad - (rows - 1) * gap - edge) / rows, byW = (VW * 0.64 - rackW - chrome - (cols - 1) * gap) / cols;
  const cell = Math.floor(Math.min(112, byH, byW));
  const boardW = Math.ceil(cols * cell + (cols - 1) * gap + chrome);
  const leftW = Math.floor(Math.min(VW - boardW - rackW, H * 1.3));
  app.style.width = leftW + boardW + rackW + 'px';
  app.style.setProperty('--leftW', leftW + 'px'); app.style.setProperty('--boardW', boardW + 'px'); app.style.setProperty('--rackW', rackW + 'px');
  grid.style.setProperty('--cell', cell + 'px'); grid.style.setProperty('--gap', gap + 'px'); grid.style.setProperty('--pad', pad + 'px');
  sizeRail(rackW * 3, false, z); // one ticket per row: each gets the rack's width
  const hOf = id => $(id)?.getBoundingClientRect().height || 0;
  $('rail').style.marginTop = '0px';
  const worldH = Math.max(140, Math.floor(H - hOf('guide') - document.querySelector('.dock').getBoundingClientRect().height));
  app.style.setProperty('--worldH', worldH + 'px'); app.style.setProperty('--peekH', worldH + 'px');
  $('world').style.height = worldH + 'px'; $('world').style.marginBottom = '0px';
  camera(leftW, worldH, worldH);
}
function layout() {
  const isWide = wideOk(); app.classList.toggle('wide', isWide);
  if (isWide) return DL === 'v22' ? layoutWide() : layoutDesk();
  app.style.width = '';
  const H = app.clientHeight, W = app.clientWidth, short = H < 700;
  app.classList.toggle('short', short);
  // one world, top to bottom: the factory street, the loading dock with the order tickets,
  // the factory floor (the board: only its open part, as big as it fits), the console.
  const tiny = H < 620; app.classList.toggle('tiny', tiny); // 320 x 568 class phones: the street yields so parts stay >= 34px
  const gap = tiny ? 2 : short ? 3 : 4, pad = short ? 8 : 10, side = 6, edge = 8;
  const navH = document.querySelector('.dock').offsetHeight || 54;
  sizeRail(W, short);
  const railH = $('rail').offsetHeight || 58;
  const streetH = W / ASPECT, tuck = Math.round(streetH * 0.07); // the dock lip covers the far curb
  $('rail').style.marginTop = -tuck + 'px';
  const cols = C.COLS, rows = C.ROWS; // v0.20: the full 7 x 9 board, always
  const cellW = (W - 2 * side - 2 * pad - (cols - 1) * gap) / cols;
  const guideH = ($('guide').offsetHeight || 48) + ($('plate')?.offsetHeight || 0);
  const cellFor = world => (H - world - (railH - tuck) - navH - guideH - 2 * pad - (rows - 1) * gap - edge) / rows;
  // the street keeps at least a good look at the lot; the floor gets the rest (parts at least 40px)
  const want = Math.round(Math.max(streetH * 0.93, H * (short ? 0.3 : 0.33))), floor = Math.round(streetH * (tiny ? 0.52 : 0.7));
  let cell = Math.min(cellW, cellFor(want), 68);
  if (cell < 40) cell = Math.min(cellW, 40, cellFor(floor));
  cell = Math.floor(cell);
  grid.style.setProperty('--cell', cell + 'px'); grid.style.setProperty('--gap', gap + 'px'); grid.style.setProperty('--pad', pad + 'px');
  const boardH = rows * cell + (rows - 1) * gap + 2 * pad + edge;
  const worldH = Math.max(floor, Math.floor(H - boardH - (railH - tuck) - navH - guideH));
  app.style.setProperty('--worldH', worldH + 'px');
  // peek: the street band grows over the board for a closer look at the factory and its robots
  const peekH = peeking ? Math.round(Math.max(worldH * 1.55, H * 0.52)) : worldH;
  $('world').style.height = peekH + 'px'; $('world').style.marginBottom = worldH - peekH + 'px'; app.style.setProperty('--peekH', peekH + 'px');
  camera(W, worldH, peekH);
}
// the street camera and the trucks over their tickets, for a band W wide
function camera(W, worldH, peekH) {
  // the camera: the street is a little taller than the band (the sky crops), never narrower than the screen
  // the camera crops the curb and the sky, never the top of the building it is looking at
  const p = C.nextProject(state), box = p && BOXES['bld-' + sid(p)], CURB = 0.05, topOk = box ? Math.max(0.02, box[1] / 100 - 0.02) : 0.1;
  const tall = Math.min(1.35, 1 / (1 - CURB - topOk));
  const zoomCap = desk() ? 2.25 : app.classList.contains('wide') ? 3 : 1.7; // v0.23: a street, not a close-up
  const stageW = peeking ? Math.min(W * 2, (peekH - 6) * ASPECT) : Math.max(W, Math.min(W * zoomCap, worldH * tall * ASPECT)), stageH = stageW / ASPECT;
  const fx = peeking && peekAt != null ? peekAt : lookX ?? camFocus();
  stage.style.width = stageW + 'px'; stage.style.height = stageH + 'px';
  stage.style.top = peekH - stageH * (peeking ? 1 : 1 - CURB) + 'px';
  const left = Math.min(0, Math.max(W - stageW, W / 2 - stageW * fx / 100)); stage.style.left = left + 'px'; stage.style.transform = 'none';
  // each truck parks right above its ticket on the dock
  const wx = $('world').getBoundingClientRect().left;
  if (!peeking) for (const [slot, s] of Object.entries(SLOT)) {
    const el = $('rail').querySelector(`.slot[data-slot="${slot}"]`); if (!el) continue;
    // the tickets are under the street (or, in the rack layout, the trucks line up along the visible road)
    const r = el.getBoundingClientRect(), k = Object.keys(SLOT).indexOf(slot);
    const cx = desk() ? W * (0.2 + 0.3 * k) : r.left + r.width / 2 - wx; s.u = Math.min(0.95, Math.max(0.05, (cx - left) / stageW));
    const v = vehicles.get(slot); if (v) pos(v, roadAt(s.u));
  }
  dodgeSign();
}
// Order cards share the rail evenly; their part icons shrink only when a card would not fit.
function sizeRail(W = app.classList.contains('wide') ? $('world').clientWidth : app.clientWidth, short = app.clientHeight < 700, z = uiz()) {
  W /= z; // in the rail's own (unscaled) pixels
  const per = (W - 16 - 2 * 8) / 3, base = desk() ? 46 : Math.min(40, Math.max(28, W * (short ? 0.082 : 0.092)));
  $('rail').style.setProperty('--rb', Math.floor(base) + 'px');
  for (const [slot, v] of vehicles) {
    const n = state.orders.find(o => o.slot === slot)?.needs.length || 1;
    v._b.style.setProperty('--bi', Math.floor(Math.min(base, (per - 14) / n - 2)) + 'px');
  }
}

// ---------------------------------------------------------------- board rendering
function setArt(i, key, cls) {
  const d = cells[i]; let img = d.querySelector('.pc');
  if (!key) { if (img) img.remove(); return; }
  if (!img) { img = document.createElement('img'); img.className = 'pc'; img.alt = ''; img.draggable = false; d.appendChild(img); }
  if (img.dataset.k !== key) { img.src = key; img.dataset.k = key; fitImg(img, key); }
  if (cls) { img.classList.remove('born', 'land', 'squash', 'pop'); void img.offsetWidth; img.classList.add(cls); }
}
function renderCell(i, cls) {
  const x = state.cells[i], d = cells[i];
  for (const k of ['case', 'item', 'gen', 'box', 'mach', 'gift', 'iron', 'gold', 'spent', 'bench', 'lot', 'tool', 't5', 't6', 't7']) d.classList.remove(k);
  // high levels are alive: they breathe, shine and (at the top) sparkle
  if (x?.k === 'item' && x.t >= 5) d.classList.add('t' + x.t);
  if (x) { d.classList.add(x.k); if (x.k === 'box' && x.hp > 1) d.classList.add('iron'); if (x.g && (x.k === 'item' || x.k === 'gift')) d.classList.add('gold'); }
  // producers wear their hopper (pairs left, or the refill price) and the part they want next
  let tag = d.querySelector('.hop');
  if (x?.k === 'gen') { if (!tag) { tag = document.createElement('span'); tag.className = 'hop'; d.appendChild(tag); } }
  else { tag?.remove(); for (const k of ['.upg', '.lvMark', '.armMark']) d.querySelector(k)?.remove(); d.classList.remove('poor', 'empty', 'free'); delete d.dataset.lv; }
  setArt(i, crew?.hidden(i) ? null : artOf(x), cls);
  d.classList.toggle('asleep', !!x?.z);
  let slots = d.querySelector('.slots');
  if (x?.k === 'mach') {
    if (!slots) { slots = document.createElement('div'); slots.className = 'slots'; d.appendChild(slots); }
    slots.innerHTML = C.PRESS_INPUTS.map(c => `<i class="${x.load[c] ? 'on' : ''}"><img src="${ART(c + (x.load[c] || 1))}" alt=""></i>`).join('');
  } else if (x?.k === 'bench') {
    // the Workbench shows its blueprint: the parts it still wants, ticked when slotted
    if (!slots) { slots = document.createElement('div'); slots.className = 'slots'; d.appendChild(slots); }
    const bp = C.blueprint(state);
    slots.innerHTML = bp.needs.map((n, k) => `<i class="${x.load[k] ? 'on' : ''}${bp.gold && k === 0 ? ' gneed' : ''}"><img src="${ART(n.c + n.t)}" alt=""></i>`).join('');
    slots.classList.toggle('n4', bp.needs.length > 3);
    if (x.z) { d.querySelector('.bpFace')?.remove(); slots.className = 'slots heart'; } else {
    slots.classList.remove('heart');
    let face = d.querySelector('.bpFace'); if (!face) { face = document.createElement('span'); face.className = 'bpFace'; face.innerHTML = '<img alt="">'; d.appendChild(face); }
    const fim = face.querySelector('img'); if (fim.dataset.k !== bp.id) { fim.src = ART('bot-' + bp.id); fim.dataset.k = bp.id; } face.classList.toggle('gold', bp.gold); face.classList.toggle('built', bp.gold || state.robots.some(r => r.id === bp.id));
    // a progress ring around the robot's face: how close this robot is
    const done = x.load.filter(Boolean).length; face.style.setProperty('--p', Math.round(done / bp.needs.length * 100)); face.classList.toggle('near', done === bp.needs.length - 1);
    // 1.1: two robots to choose from: the Workbench shows both until one is picked
    const two = C.botChoice(state); let alt = d.querySelector('.bpAlt'); if (two && !alt) { alt = document.createElement('span'); alt.className = 'bpAlt'; alt.innerHTML = '<img alt="">'; d.appendChild(alt); } if (alt) { if (two) alt.firstChild.src = ART('bot-' + two[1]); else alt.remove(); }
    }
  } else if (x?.k === 'lot') {
    // v0.26: the building site on the board: the building, and the parts it takes (filled as they go in)
    if (!slots) { slots = document.createElement('div'); slots.className = 'slots'; d.appendChild(slots); }
    const con = C.contract(state), take = new Set(C.siteCells(state).map(([k]) => k)), st = new Set(C.siteStore(state).map(([k]) => k));
    const h = con.map((n, k) => `<i class="${n.done ? 'on' : take.has(k) ? 'ready' : st.has(k) ? 'stored' : ''}"><img src="${ART(n.c + n.t)}" alt=""></i>`).join('');
    if (slots.dataset.h !== h) { slots.innerHTML = h; slots.dataset.h = h; }
    slots.classList.toggle('n4', con.length > 3);
    const done = con.filter(n => n.done).length; d.style.setProperty('--p', Math.round(done / Math.max(1, con.length) * 100));
    d.classList.toggle('canTake', take.size > 0 || st.size > 0);
  } else if (slots) slots.remove();
  if (x?.k !== 'bench') { d.querySelector('.bpFace')?.remove(); d.querySelector('.bpAlt')?.remove(); }
  if (x) d.setAttribute('aria-label', nameOf(x)); else d.removeAttribute('aria-label');
  if (x?.k === 'gen') genTag(i);
}
// A producer shows what it can do right now: pips for the pairs left in its hopper
// (or the refill price when it is empty), the part it takes to learn its next
// ability (glowing when you have one), stars for its level and, once it is
// its level plate (the art itself changes at every level).
// the plan's next step, worked out once per board state (machines ask for it while drawing)
let planMemo = { s: null, v: null };
const planStepNow = () => { if (planMemo.s !== state) planMemo = { s: state, v: G.planStep(state) }; return planMemo.v; };
// a part the building or the robot is counting on (as it is, or on its way up)
const planCounts = i => { const f = T.forWhat(state, state.cells[i]); return !!f && f.o.kind !== 'order'; };
function genTag(i) {
  const d = cells[i], x = state.cells[i], tag = d.querySelector('.hop'); if (!tag || x?.k !== 'gen') return;
  const one = C.v1(state);
  const cap = C.HOPPER[x.lv], n = x.n, owed = x.h > 0, empty = n <= 0 && !owed, cost = C.refillCost(state, i);
  const free = C.rescue(state, i), poor = false; // v0.13: never too poor to produce
  // pips: the pairs left; a half pip is a pull the board could not take yet (it comes out first)
  const html = !empty ? (owed ? '<i class="on half"></i>' : '') + '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(Math.max(0, cap - n)) : free ? '<b>Free refill</b>' : `<b>↻</b><img src="${ART('world-coin')}" alt="">${cost}`;
  // 1.0: machines never run dry; the dots count up to the next lucky tap (none while there is no such tap)
  let luck = ''; if (one) { let n = 1; while (n < 7 && !C.tapBonus(state, x, (x.q || 0) + n)) n++; if (n < 7) { let P = n; for (let b = 1; b < 7; b++) if ((x.q || 0) + n - b >= 0 && C.tapBonus(state, x, (x.q || 0) + n - b) || (x.q || 0) + n - b === 0) { P = b; break; } P = Math.max(P, n); luck = '<i class="on"></i>'.repeat(P - n) + '<i></i>'.repeat(n - 1) + '<b class="star">★</b>'; } }
  if (one) tag.hidden = !luck;
  if (tag.dataset.h !== (one ? luck : html)) { tag.innerHTML = one ? luck : html; tag.dataset.h = one ? luck : html; }
  tag.classList.toggle('pips', !empty); tag.classList.toggle('big', cap > 3);
  d.classList.toggle('empty', empty); d.classList.toggle('poor', poor); d.classList.toggle('free', free);
  // v0.18: a refill costs coins: the price is shown, but it only lights up when the plan's next step is this refill
  const ps = empty && !free ? planStepNow() : null; d.classList.toggle('fillWant', !!ps && ps.k === 'refill' && ps.at === i);
  // the next ability: the part to drop on it
  // v0.18: the next ability shows only when a part you hold fits it (and the plan is not counting on that part):
  // otherwise it is one more badge to read. Its price is on the machine's info toast.
  const fit = state.cells.findIndex(y => C.fitsMachine(state, y, i));
  const spare = fit >= 0 && !planCounts(fit);
  const need = spare ? C.upgradeNeed(state, i) : null; let u = d.querySelector('.upg');
  if (need && !u) { u = document.createElement('span'); u.className = 'upg'; u.innerHTML = '<img alt=""><b>▲</b>'; d.appendChild(u); }
  else if (!need && u) { u.remove(); u = null; }
  if (u) {
    const src = ART(need.c + need.t), im = u.querySelector('img'); if (im.dataset.k !== src) { im.src = src; im.dataset.k = src; }
    const ready = state.cells.some(y => C.fitsMachine(state, y, i)); u.classList.toggle('ready', ready);
    // the first time you hold a part that would teach this machine something, say what (once per ability)
    const key = x.g + need.lv;
    // (v0.15: the first upgrade is a tutorial of its own; the told list lives in the save)
    if (ready && state.built.length && !state.tut.told.includes(key) && !building && !delivering && !coachCard && !task && (!coachOn() || state.tut.done.upgrade)) { state.tut.told.push(key); save(); setTimeout(() => upgInfo(i), 600); }
  }
  // the machine itself changes at every level (new art); a small plate names its level
  if (d.dataset.lv !== String(x.lv)) {
    d.dataset.lv = x.lv; d.querySelector('.lvMark')?.remove(); d.querySelector('.armMark')?.remove();
    const m = document.createElement('span'); m.className = 'lvMark'; m.textContent = 'Lv' + x.lv; d.appendChild(m);
  }
  d.setAttribute('aria-label', `${nameOf(x)}, level ${x.lv}: ${C.machineDoes(state, x)}. ${one ? 'Tap for a pair' : empty ? (free ? 'Free refill' : `Refill for ${cost} coins`) : `${n} of ${cap} pairs left`}${need ? `. Drop ${an(C.itemName(need.c, need.t))} on it: ${C.MACHINES[x.g][need.lv].name}` : ''}`);
}
function renderGens() { state.cells.forEach((x, i) => { if (x?.k === 'gen') genTag(i); }); }
// v0.26 (cx b/d): the world shows how things connect
const showLinks = () => C.v1(state) || state.cx === 'b' || state.cx === 'd';
// v0.26: variants without blocking cards (robot built, factory stage): the street and the links show it
const calm = () => C.v1(state) || C.lean(state) || state.cx === 'b';
// what each building brings, shown beside its parts (the reason to build it)
function unlockIcons(p) {
  if (!p) return [];
  if (p.dist) return [];
  if (p.n || p.stages) return C.v1(state) ? ['world-coin'] : ['icon-rocket', 'world-coin'];
  const late = state.firstBot === 'late';
  const mid = state.firstBot === 'mid';
  return ({ toyshop: C.lean(state) ? ['mach-press', 'veh-truck'] : ['mach-press', 'mach-bench'], power: mid ? ['gen-charger', 'mach-bench'] : ['gen-charger', 'mach-press2'], robot: late ? ['mach-bench', 'bot-pup'] : C.lean(state) ? ['bot-pup', 'icon-robot'] : ['icon-robot', 'mach-arm'], machine: ['gen-toolbox4'], warehouse: ['veh-van'], ...(C.v1(state) ? { robot: ['bot-pup', 'icon-robot'], machine: ['gen-toolbox4', 'veh-truck'] } : {}) })[p.id] || [];
}
// parts and machines on the way to the building: lower levels of a part it takes, and the machine that makes it
function markPath() {
  const on = showLinks(), need = on ? C.contract(state).filter(n => !n.done) : [], bonus = state.powered ? 1 : 0;
  const top = c => Math.max(0, ...need.filter(n => n.c === c).map(n => n.t), ...(C.PRESS_INPUTS.includes(c) ? need.filter(n => n.c === 'toy').map(n => n.t - bonus) : []));
  // B: an empty machine shows the power part that refuels it, and that part gets a blue dot (power is fuel, shown, not told)
  const fuelFor = new Map(), fuelPart = new Set();
  if (on && !C.lean(state)) state.cells.forEach((x, i) => { if (x?.k === 'gen' && !x.n) { const f = C.bestFuel(state, i); if (f >= 0) { fuelFor.set(i, state.cells[f]); fuelPart.add(f); } } });
  state.cells.forEach((x, i) => {
    const d = cells[i];
    // only a part with a twin on the board: the merge that moves the building forward
    d.classList.toggle('spath', on && x?.k === 'item' && x.t < top(x.c) && !d.classList.contains('swant') && state.cells.some((y, j) => j !== i && C.canMerge(x, y)));
    d.classList.toggle('fpath', fuelPart.has(i));
    let tg = d.querySelector('.goalTag');
    const c = x?.k === 'gen' ? C.GENS[x.g] : null, t = c ? top(c) : 0, fu = fuelFor.get(i);
    if (fu) {
      if (!tg) { tg = document.createElement('span'); tg.className = 'goalTag'; tg.innerHTML = '<img alt="">'; d.appendChild(tg); }
      tg.classList.add('fuel'); const k = ART(fu.c + fu.t), im = tg.querySelector('img'); if (im.dataset.k !== k) { im.src = k; im.dataset.k = k; }
      tg.title = `Empty: drop a ${C.itemName(fu.c, fu.t)} on it to refill`;
    } else if (on && t) { tg?.classList.remove('fuel'); if (!tg) { tg = document.createElement('span'); tg.className = 'goalTag'; tg.innerHTML = '<img alt="">'; d.appendChild(tg); } const k = ART(c + Math.min(7, t)); const im = tg.querySelector('img'); if (im.dataset.k !== k) { im.src = k; im.dataset.k = k; } tg.title = `The building needs a ${C.itemName(c, Math.min(7, t))}: tap this machine, then merge`; }
    else tg?.remove();
  });
}
function renderBoard() { for (let i = 0; i < C.N; i++) renderCell(i); markWants(); }
function markWants() {
  const want = new Set();
  for (const o of state.orders) { const cs = C.orderCells(state, o); if (cs) cs.forEach(i => want.add(i)); }
  // v0.14: parts the building site takes get a marigold badge (building comes first)
  const site = new Set(C.siteCells(state).map(([, i]) => i)); cells.forEach((d, i) => d.classList.toggle('swant', site.has(i)));
  // v0.18: one badge per part, plan first: building (hammer), then robot (robot), then truck (truck);
  // a truck badge never sits on a part the building or the robot is counting on
  cells.forEach((d, i) => d.classList.toggle('want', want.has(i) && !site.has(i) && !planCounts(i) && !(C.bench(state) >= 0 && C.benchSlot(state, state.cells[i]) >= 0)));
  // parts the Workbench can take get a small robot badge (unless a truck is waiting for them)
  const bi = C.bench(state);
  let take = false;
  cells.forEach((d, i) => { const f = bi >= 0 && C.benchSlot(state, state.cells[i]) >= 0; take ||= f; d.classList.toggle('bwant', f && !site.has(i)); });
  if (bi >= 0) cells[bi].classList.toggle('canTake', take); // the Workbench glows while a part on the board fits it
  renderGens(); markPath();
  for (const o of state.orders) { const v = vehicles.get(o.slot); if (v && v.dataset.order === String(o.id)) updateBubble(v._b, o); }
  renderSign();
  // the lesson on screen follows the board (its parts may have moved)
  if (coachCard?.mode === 'lesson') { const c = K.card(state, coachCard.id, coachUi()); if (c?.live) refreshCoach(c); else if (c && coachCard.kind === 'do') hideCoach(); }
  if (task) tickSoon();
}

// ---------------------------------------------------------------- HUD
const SOUND_LABEL = { all: 'Music and sounds', sfx: 'Sounds only', off: 'Sound off' };
let shownCoins = state.coins;
function renderHud(animate) {
  $('lvlNum').textContent = state.level;
  const lo = C.LEVEL_XP[state.level - 1] ?? 0, hi = C.LEVEL_XP[state.level] ?? lo + 300;
  const xp = Math.min(100, (state.xp - lo) / (hi - lo) * 100); $('xpFill').style.width = xp + '%'; $('lvl').style.setProperty('--xp', xp.toFixed(1));
  if (!animate) { shownCoins = state.coins; $('coins').textContent = shownCoins; }
  renderGens();
  $('mute').classList.toggle('off', prefs.sound === 'off'); $('mute').classList.toggle('music', prefs.sound === 'all');
  $('mute').setAttribute('aria-label', SOUND_LABEL[prefs.sound]);
  renderSign();
}
function countCoins() {
  const target = state.coins;
  const step = () => { if (shownCoins === target) return; shownCoins += Math.max(1, Math.ceil(Math.abs(target - shownCoins) / 6)) * Math.sign(target - shownCoins); $('coins').textContent = shownCoins; requestAnimationFrame(step); };
  step(); bump($('coinPill'));
}
const bump = el => { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); };

// ---------------------------------------------------------------- the factory island
const pos = (el, [x, y]) => { el.style.left = x + '%'; el.style.top = y + '%'; return el; };
function stagePoint(name) { const [x, y] = ANCHORS[name]; const r = stage.getBoundingClientRect(), a = app.getBoundingClientRect(); return { x: r.left - a.left + r.width * x / 100, y: r.top - a.top + r.height * y / 100, w: r.width * 0.08 }; }
const layers = new Map();
// 1.0: landmarks have a place and a box like any building; higher levels are trimmed pictures placed by percent
const BACK_MARKS = ['clock', 'wheel', 'turbine', 'airship', 'dome'];
for (const [k, at] of Object.entries(MARK_AT)) { const [l, t, w, h] = GROW[k]; ANCHORS['site-' + k] = at; ANCHORS[k + '-top'] = [l + w / 2, t]; BOXES['bld-' + k] = [l, t, l + w, t + h]; }
const bldName = id => { const lv = C.v1(state) ? C.upLv(state, id) : 1; return 'bld-' + id + (lv >= 3 ? '-3' + C.specOf(state, id) : lv === 2 ? '-2' : ''); };
const bldLayer = id => [...layers.values()].find(im => im.dataset.layer === 'bld-' + id || im.dataset.layer.startsWith(`bld-${id}-`));
const originOf = (name, at) => { const [x, y] = ANCHORS[at], g = GROW[name]; return g ? `${(x - g[0]) / g[2] * 100}% ${(y - g[1]) / g[3] * 100}%` : `${x}% ${y}%`; };
function layer(name, on) {
  let im = layers.get(name);
  if (on && !im) { im = document.createElement('img'); im.className = 'layer'; im.alt = ''; im.draggable = false; im.src = ART('layer-' + name); im.dataset.layer = name; const g = GROW[name]; if (g) Object.assign(im.style, { inset: 'auto', left: g[0] + '%', top: g[1] + '%', width: g[2] + '%', height: g[3] + '%' }); $('layers').appendChild(im); layers.set(name, im); sortLayers(); }
  if (!on && im) { im.remove(); layers.delete(name); }
  return im;
}
// later buildings in the list sit in front (the art was drawn back to front)
const ORDER = ['base', ...BACK_MARKS.map(m => 'mark-' + m), ...C.PROJECTS.flatMap(p => [...(p.id === 'rocket' ? ['mark-monument', 'mark-fair'] : []), 'plot-' + p.id, ...['', '-2', '-3a', '-3b'].map(v => 'bld-' + p.id + v), 'frame-' + p.id]), 'front'];
// how much of the building stands: the parts delivered so far (a little of the ground floor from the first one)
function riseClip(id) {
  const con = C.contract(state), k = id === 'rocket' && C.nextProject(state)?.stages ? C.rocketProgress(state) : con.length ? con.filter(n => n.done).length / con.length : 0, [, t, , b] = BOXES['bld-' + id] || [0, 0, 0, 100];
  return `inset(${(b - (b - t) * Math.max(0.12, Math.min(1, k * 0.92))).toFixed(2)}% 0 0 0)`;
}
function sortLayers() { [...layers.values()].sort((a, b) => ORDER.indexOf(a.dataset.layer) - ORDER.indexOf(b.dataset.layer)).forEach(im => $('layers').appendChild(im)); }
function renderIsland() {
  layer('base', true); layer('front', true);
  const next = C.nextProject(state);
  for (const p of C.PROJECTS) {
    const cur = next?.id === p.id, up = cur && state.framed;
    const nm = state.built.includes(p.id) ? bldName(p.id) : 'bld-' + p.id; for (const v of ['', '-2', '-3a', '-3b']) if ('bld-' + p.id + v !== nm) layer('bld-' + p.id + v, false);
    const b = layer(nm, state.built.includes(p.id) || up); layer('plot-' + p.id, cur && !state.framed); layer('frame-' + p.id, up);
    // v0.19: the building rises inside its scaffolding, part by part, where it stands
    if (b) { if (up) { b.classList.add('rising'); b.style.clipPath = riseClip(p.id); } else if (!b.classList.contains('rising') || state.built.includes(p.id)) b.style.clipPath = ''; }
  }
  // 1.0: the landmarks; the one being built rises with the parts delivered
  if (C.v1(state)) for (const m of [...BACK_MARKS, 'monument', 'fair']) {
    const cur = next?.mark === m && !markUp(m) && !moments.some(e => e.type === 'landmark' && e.id === m), con = cur ? C.contract(state) : [], k = cur ? con.filter(n => n.done).length / con.length : 0, im = layer('mark-' + m, markUp(m) && !moments.some(e => e.type === 'landmark' && e.id === m) || k > 0);
    if (im) { im.classList.toggle('rising', cur); im.style.clipPath = cur ? `inset(${(100 - Math.max(12, k * 80)).toFixed(0)}% 0 0 0)` : ''; }
  }
  renderLife(); renderBots();
  renderSign();
}
// Hide what is not useful yet: the level, the build sign and the bin arrive with the
// first sale, the book with the Toy Workshop, the Pup's spot with the Workbench.
function revealStage() {
  const fresh = !state.stats.merges && !state.built.length && !state.framed; // v0.14: the pin is in view from the first second
  app.classList.toggle('s-fresh', fresh);
  app.classList.toggle('s-early', !state.built.length); app.classList.toggle('dawn', C.asleep(state));
  app.classList.toggle('s-nobot', C.bench(state) < 0 && !state.robots.length);
}
// Build sign floating over the next lot: what it is, what it costs, how close you are.
let signEl = null;
// a few lots sit behind a parked truck: lift their sign clear of the order bubble
const SIGN_NUDGE = {};
// v0.17: a rocket launch uses the Rocket Tower's lot
const JOB_AT = { set: 'toyshop', launch: 'rocket', freight: 'warehouse', trucks: 'warehouse', special: 'warehouse', craft: 'machine', robots: 'robot', fix: 'toyshop', chain: 'machine', spill: 'warehouse' };
const sid = p => (p.dist ? (p.mark ? 'mark-' + p.mark : JOB_AT[p.kind]) : p.n ? 'rocket' : p.id);
function renderSign() {
  const p = C.nextProject(state); renderGoal(p); revealStage();
  if (C.v1(state)) renderUpTag();
  // (a district job without a place of its own has no sign: the goal bar has it)
  if (!p || (p.dist && p.kind !== 'launch' && !p.mark)) { signEl?.remove(); signEl = null; return; }
  if (building) { if (signEl) signEl.style.display = 'none'; return; }
  if (!signEl || signEl.dataset.id !== p.id) {
    signEl?.remove();
    signEl = document.createElement('button'); signEl.type = 'button'; signEl.className = 'site'; signEl.dataset.id = p.id;
    signEl.innerHTML = `<img src="${ART(C.projectIcon(p))}" alt=""><span class="steps"><i></i><i></i></span><span class="bar"><i></i></span><span class="cost"><b></b></span><span class="go"></span>`;
    signEl.setAttribute('aria-label', `Build ${p.name}: ${p.does}`);
    signEl.onclick = e => { e.stopPropagation(); if (!C.siteReady(state)) { const k = T.siteKey(state); sfx('select'); return k ? openTask(k) : openPlan(); } doBuild(); };
    $('signs').appendChild(signEl);
  }
  // once the frame is up, the sign rises above the scaffolding so the frame stays in view
  const [x, y] = ANCHORS[(state.framed ? 'frame-' : 'site-') + sid(p)], [nx, ny] = SIGN_NUDGE[sid(p)] || [0, 0];
  pos(signEl, [x + nx, Math.max(16, y + ny - (state.framed ? 4 : 0))]);
  signEl.style.display = '';
  // v0.13: the ring fills with delivered parts; the pin glows when a part on the board fits the site
  const con = C.contract(state), done = con.filter(n => n.done).length, take = [...C.siteCells(state), ...C.siteStore(state)], k = done / con.length, ready = take.length > 0 || C.canPay(state);
  signEl.querySelector('.bar i').style.width = k * 100 + '%'; signEl.style.setProperty('--k', k);
  signEl.querySelector('.cost b').textContent = `${done}/${con.length}`;
  if (state.cx === 'b' || C.v1(state)) { let nd = signEl.querySelector('.sneeds'); if (!nd) { nd = document.createElement('span'); nd.className = 'sneeds'; signEl.appendChild(nd); } const tk = new Set(take.map(([k]) => k)); const h = con.map((n, k) => `<i class="${n.done ? 'on' : tk.has(k) ? 'ready' : ''}"><img src="${ART(n.c + n.t)}" alt=""></i>`).join(''); if (nd.dataset.h !== h) { nd.innerHTML = h; nd.dataset.h = h; } }
  if (p.mark && done === con.length) { signEl.querySelector('.cost b').textContent = `${Math.min(state.coins, p.coins)}/${p.coins}`; }
  signEl.querySelector('.go').textContent = p.mark && done === con.length ? 'BUILD' : done + take.length >= con.length ? 'FINISH' : state.framed ? 'ADD' : 'START';
  signEl.setAttribute('aria-label', `${p.name}: ${done} of ${con.length} parts delivered${ready ? ', tap to deliver' : ''}`);
  signEl.querySelectorAll('.steps i').forEach((el, n) => el.classList.toggle('on', n < (state.framed ? 1 : 0)));
  signEl.classList.toggle('framed', state.framed);
  // the building that brings the Workbench shows the robot it will let you make
  const tease = state.exp === 'assembly' && C.bench(state) < 0 && p.id === benchProject();
  let t = signEl.querySelector('.botTease');
  if (tease && !t) { t = document.createElement('img'); t.className = 'botTease'; t.alt = 'brings a robot Workbench'; t.src = ART('bot-pup'); signEl.appendChild(t); }
  if (!tease && t) t.remove();
  if (ready && !signEl.classList.contains('ready')) { signEl.classList.add('ready'); sfx('select'); }
  signEl.classList.toggle('ready', ready);
  dodgeSign();
}
// The next objective, always in the same place at the top: a lesson step, or the next building and how close you are.
function renderGoal(p) {
  // v0.21: the objective bar. The building (its art in a progress ring), the parts it takes (each in a
  // pocket: missing, ready, delivered) and one action button (Deliver / Finish). Instructions live apart.
  const g = $('goal');
  renderPlanRow();
  if (C.asleep(state)) {
    g.hidden = false; g.classList.remove('dist', 'ready', 'framed'); g.classList.add('plan', 'job', 'k-site'); g.style.setProperty('--k', 0);
    const im = g.querySelector('img'), src = ART('bot-pupsleep'); if (im.dataset.k !== src) { im.src = src; im.dataset.k = src; }
    const have = state.cells.some(x => x?.c === 'gear' && x.t === 3), b = g.querySelector('b'), h = `<span class="gname">Wake the Clockwork Pup</span><span class="needs"><i class="need${have ? ' have' : ''}"><img src="${ART('gear3')}" alt=""></i></span>`;
    if (b.dataset.h !== h) { b.innerHTML = h; b.dataset.h = h; } g.setAttribute('aria-label', 'Wake the Clockwork Pup: it needs a Brass Gear'); return;
  }
  if (!p || building) { g.hidden = true; return; }
  g.hidden = false;
  g.classList.toggle('dist', !!p.dist);
  if (p.dist) return renderJobGoal(g, p);
  const im = g.querySelector('img'), src = ART(C.projectIcon(p)); if (im.dataset.k !== src) { im.src = src; im.dataset.k = src; }
  const con = C.contract(state), done = con.filter(n => n.done).length, take = [...C.siteCells(state), ...C.siteStore(state)], ready = take.length > 0;
  g.style.setProperty('--k', (done / con.length).toFixed(3));
  g.querySelector('.gbar i').style.transform = `scaleX(${done / con.length})`;
  const sk = T.objective(state, T.siteKey(state)), sst = sk ? T.status(state, sk) : [];
  const finish = ready && done + take.length >= con.length;
  const unl = showLinks() ? unlockIcons(p) : [];
  const html = `<span class="gname">${p.stages && !state.site?.legacy ? `${p.stageName} <small>· stage ${p.stage + 1} of ${p.stages.length}</small>` : p.name}</span><span class="gcount">${done}/${con.length}</span><span class="needs">` + con.map((n, k) => `<i class="need${n.done ? ' done' : sst[k] === 'ready' || sst[k] === 'stored' ? ' have' : ''}"><img src="${ART(n.c + n.t)}" alt=""></i>`).join('') + '</span>' + (unl.length ? `<span class="unl" title="What it brings"><s>▸</s>${unl.map(k => `<img src="${ART(k)}" alt="">`).join('')}</span>` : '') + (ready ? `<em class="go${finish ? ' fin' : ''}">${finish ? 'Finish' : 'Deliver'}</em>` : '');
  const b = g.querySelector('b'); if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
  g.classList.toggle('ready', ready); g.classList.toggle('framed', state.framed); g.classList.add('plan', 'job', 'k-site');
  g.setAttribute('aria-label', `${p.name}: needs ${con.filter(n => !n.done).map(n => C.itemName(n.c, n.t)).join(', ')}${ready ? `. ${finish ? 'Finish' : 'Deliver'} button: put the ready parts in` : ''}. Tap to see how to make them`);
  if (coachCard) placeCoach();
}
// 1.0: a district job or a landmark in the same bar: what it is, how far along, one button
function renderJobGoal(g, p) {
  const src = ART(p.icon), im = g.querySelector('img'); if (im.dataset.k !== src) { im.src = src; im.dataset.k = src; }
  const con = C.contract(state), take = [...C.siteCells(state), ...C.siteStore(state)], done = con.filter(n => n.done).length, pay = p.mark && done === con.length;
  const [got, need] = pay ? [Math.min(state.coins, p.coins), p.coins] : con.length ? [done, con.length] : [C.jobGot(state, state.dist.cur), p.job.need];
  const ready = C.siteReady(state), k = need ? got / need : 0, st = C.contract(state).map((n, q) => (n.done ? ' done' : take.some(([t]) => t === q) ? ' have' : ''));
  g.style.setProperty('--k', k.toFixed(3)); g.querySelector('.gbar i').style.transform = `scaleX(${k})`;
  const lack = C.pourLack(state), say = p.kind === 'spill' ? (lack ? `Clear ${lack} more ${lack === 1 ? 'cell' : 'cells'}` : 'Here it comes!') : '';
  const mid = con.length && !pay ? `<span class="needs n${con.length}">${con.map((n, q) => `<i class="need${st[q]}"><img src="${ART(n.c + n.t)}" alt=""></i>`).join('')}</span>` : p.kind === 'freight' ? `<span class="how"><img src="${ART(p.job.c + 3)}" alt=""><img src="${ART(p.job.c + 4)}" alt=""><img src="${ART(p.job.c + 5)}" alt=""></span>` : `<span class="how">${pay ? 'Coins to finish it' : say || p.does}</span>`;
  const go = p.kind === 'fix' ? 'Repair' : !ready ? '' : pay ? 'Build' : p.kind === 'freight' ? 'Load' : done + take.length >= con.length && !p.mark ? 'Finish' : 'Deliver';
  const html = `<span class="gname">${p.name}</span><span class="gcount">${pay ? `<img src="${ART('world-coin')}" alt="">` : ''}${got}/${need}</span>${mid}${go ? `<em class="go${pay || go === 'Finish' ? ' fin' : ''}">${go}</em>` : ''}`;
  const b = g.querySelector('b'); if (b.dataset.h !== html) { b.innerHTML = html; b.dataset.h = html; }
  g.classList.toggle('ready', ready); g.classList.remove('framed'); g.classList.add('plan', 'job', 'k-site');
  g.setAttribute('aria-label', `${p.name}: ${p.does}. ${got} of ${need}${go ? `. ${go} button` : ''}. Tap for the district`);
  if (coachCard) placeCoach();
}
// layouts b and c keep a quiet line under the objective when nothing needs saying: the Rocket Plan, building by building
function renderPlanRow() {
  const r = $('planRow'); if (!r) return;
  const next = C.nextProject(state)?.id;
  if (state.dist && C.v1(state)) { // the district: its landmarks in place of the six buildings
    const n = state.dist.marks.length, h = C.LANDMARKS.map((m, k) => `<i class="${markUp(m.id) ? 'b' : k === n ? 'n' : ''}"><img src="${ART('icon-mark-' + m.id)}" alt=""></i>`).join('<s></s>') + `<span>${n < 6 ? `District ${n}/6` : `Season ${state.dist.seasons + 1}`}</span>`;
    if (r.dataset.h !== h) { r.innerHTML = h; r.dataset.h = h; } return;
  }
  const html = C.PROJECTS.map(p => `<i class="${state.built.includes(p.id) ? 'b' : p.id === next ? 'n' : ''}"><img src="${ART(C.projectIcon(p))}" alt=""></i>`).join('<s></s>') + `<span>Rocket Plan ${state.built.length}/${C.PROJECTS.length}</span>`;
  if (r.dataset.h !== html) { r.innerHTML = html; r.dataset.h = html; }
}
// The sign must never sit on an order bubble (it would also steal its taps):
// slide it sideways, toward the side with more room, until it clears every bubble.
function dodgeSign() {
  if (!signEl) return;
  signEl.style.marginLeft = '0px'; signEl.style.marginTop = '0px';
  let r = signEl.getBoundingClientRect(); const a = appRect(); if (!r.width) return;
  // never above the top of the screen
  // (with room for its idle bob)
  if (r.top < a.top + 6) { signEl.style.marginTop = a.top + 6 - r.top + 'px'; r = signEl.getBoundingClientRect(); }
  // never on the level, the coin pill or the goal chip: drop just below them (v0.14: the pin is the opening's first target)
  for (const h of [$('lvl'), $('coinPill')].filter(e => e && !e.hidden).map(e => e.getBoundingClientRect()).filter(h => h.width)) if (r.left < h.right && r.right > h.left && r.top < h.bottom + 2) { signEl.style.marginTop = (parseFloat(signEl.style.marginTop) || 0) + h.bottom + 3 - r.top + 'px'; r = signEl.getBoundingClientRect(); }
  const hits = [...document.querySelectorAll('.bubble')].map(b => b.getBoundingClientRect()).filter(b => b.right > r.left - 4 && b.left < r.right + 4 && b.bottom > r.top - 4 && b.top < r.bottom + 4);
  if (!hits.length) return;
  const left = Math.min(...hits.map(b => b.left)), right = Math.max(...hits.map(b => b.right));
  const goRight = right + 6, goLeft = left - 6 - r.width;
  const fitsR = goRight + r.width <= a.right - 4, fitsL = goLeft >= a.left + 4;
  const x = fitsR && (!fitsL || Math.abs(goRight - r.left) <= Math.abs(goLeft - r.left)) ? goRight : fitsL ? goLeft : null;
  if (x !== null) signEl.style.marginLeft = x - r.left + 'px';
}
// Life: chimney smoke, crates on the robot line, tesla sparks, the rocket glow, clouds.
function renderLife() {
  const life = $('life'); const has = id => state.built.includes(id);
  const want = new Set(['smoke0', ...(has('machine') ? ['machine-smoke', 'gear'] : []), ...(has('robot') ? ['belt'] : []), ...(has('power') ? ['tesla'] : []), ...(has('rocket') ? ['rocket'] : [])]);
  for (const el of [...life.children]) if (!want.has(el.dataset.k)) el.remove();
  for (const k of want) {
    if (life.querySelector(`[data-k="${k}"]`)) continue;
    const el = document.createElement('div'); el.dataset.k = k; life.appendChild(el);
    if (k === 'belt') { el.className = 'beltRun'; for (let n = 0; n < 3; n++) { const b = document.createElement('img'); b.src = ART(['toy1', 'crate3', 'toy4'][n]); b.alt = ''; b.className = 'onBelt'; el.appendChild(b); if (!reduced) b.animate([{ left: ANCHORS['robot-beltA'][0] + '%', top: ANCHORS['robot-beltA'][1] + '%' }, { left: ANCHORS['robot-beltB'][0] + '%', top: ANCHORS['robot-beltB'][1] + '%' }], { duration: 4200, iterations: Infinity, delay: -n * 1400 }); else pos(b, ANCHORS['robot-beltA']); } }
    else if (k === 'tesla') { el.className = 'zap'; pos(el, ANCHORS['power-tesla']); el.style.top = ANCHORS['power-tesla'][1] - 5 + '%'; }
    else if (k === 'rocket') { el.className = 'rocketGlow'; pos(el, ANCHORS['rocket-nozzle']); }
    else if (k === 'gear') { el.className = 'spinGear'; pos(el, ANCHORS['machine-gear']); el.innerHTML = GEAR_SVG; }
    else el.className = 'chimney', pos(el, ANCHORS[k]);
  }
}
// Robots you assembled live on the island. Each has its own gait, voice and job:
// what it does on the island is what its perk does for you on the board.
const walkAt = u => { const [x, y] = roadAt(u); return [x + 1.5, y - 7]; };
const PERSONA = {
  pup: { walk: 7000, voice: 'bark', act: 'hop', line: 'Woof! I run a machine for you after every sale.' },
  sorter: { walk: 10000, voice: 'beep', act: 'spin', line: 'Beep! I merge stray parts up to level 3.' },
  crane: { walk: 14000, voice: 'crane', act: 'lift', line: 'Clank! I load leftover parts into the Toy Press.' },
  courier: { walk: 8000, voice: 'zoom', act: 'fly', line: 'Zoom! I drive: every order pays 25% more.' },
  lucky: { walk: 11000, voice: 'chime', act: 'spin', line: 'Ding! I polish: golden parts turn up twice as often.' },
  titan: { walk: 17000, voice: 'horn', act: 'stomp', line: 'HONK! I bring special orders more often.' }
};
const benchProject = () => ({ start: null, early: 'toyshop', mid: 'power', late: 'robot' })[state.firstBot || 'late'];
function ghostLine() {
  if (C.bench(state) >= 0) return 'Fill the Workbench to build me!';
  const p = C.PROJECTS.find(x => x.id === benchProject());
  return `The ${p ? p.name : 'next building'} brings my Workbench!`;
}
function renderBots() {
  if (CREW) { renderMascot(); app.classList.add('crewOn'); crew?.tick(); return; } // they live on the bench
  let host = $('bots'); if (!host) { host = document.createElement('div'); host.id = 'bots'; host.className = 'botLayer'; stage.insertBefore(host, $('lot')); }
  const ghost = state.exp === 'assembly' && !state.robots.length;
  for (const el of [...host.children]) { if (el.classList.contains('ghost')) { if (!ghost) el.remove(); continue; } const r = state.robots.find(x => x.id === el.dataset.id); if (!r || !!r.g !== el.classList.contains('gold')) el.remove(); }
  // before the first robot: the Clockwork Pup waits on the island as a silhouette, something to look forward to
  if (ghost && !host.querySelector('.ghost')) {
    const el = document.createElement('button'); el.type = 'button'; el.className = 'bot ghost'; el.dataset.id = 'pup';
    el.innerHTML = `<img src="${ART('bot-pup')}" alt=""><i>?</i>`; el.setAttribute('aria-label', 'A robot to build: Clockwork Pup');
    host.appendChild(pos(el, walkAt(0.6))); // in the open, between the parked trucks
  }
  renderMascot();
  state.robots.filter(r => r.id !== 'pup').forEach((r, k) => {
    if (host.querySelector(`[data-id="${r.id}"]:not(.ghost)`)) return;
    const per = PERSONA[r.id] || PERSONA.pup, name = C.BLUEPRINTS.find(b => b.id === r.id)?.name || '';
    const el = document.createElement('button'); el.type = 'button'; el.className = `bot b-${r.id}` + (r.g ? ' gold' : ''); el.dataset.id = r.id;
    el.innerHTML = `<span class="body"><img src="${ART('bot-' + r.id)}" alt=""></span>`; el.setAttribute('aria-label', name);
    host.appendChild(el);
    const u0 = 0.14 + k * 0.105, u1 = u0 + 0.12 + (k % 2) * 0.05, A = walkAt(u0), B = walkAt(u1);
    if (reduced) { pos(el, A); return; }
    const kf = (x, y, sx) => ({ left: x + '%', top: y + '%', transform: `translate(-50%,-90%) scaleX(${sx})` });
    el.animate([kf(...A, 1), kf(...B, 1), { ...kf(...B, -1), offset: 0.5 }, kf(...A, -1), { ...kf(...A, 1), offset: 1 }].map((f, n) => n === 1 ? { ...f, offset: 0.47 } : n === 3 ? { ...f, offset: 0.97 } : f), { duration: per.walk + k * 900, iterations: Infinity, delay: -k * 2300 });
  });
}
const botEl = id => $('bots')?.querySelector(`.bot[data-id="${id}"]:not(.ghost)`);
const lastAct = {};
// a robot does its thing: a move of its own, its voice, and (sometimes) a word
function botAct(id, { say, voice = true, gap = 1200 } = {}) {
  const el = botEl(id); if (!el) return;
  const now = performance.now(); if (now - (lastAct[id] ?? -1e9) < gap) return; lastAct[id] = now;
  const per = PERSONA[id]; if (voice) sfx(per.voice);
  if (!reduced) { el.classList.remove('act-' + per.act); void el.offsetWidth; el.classList.add('act-' + per.act); setTimeout(() => el.classList.remove('act-' + per.act), 1000); }
  if (id === 'titan') { shakeScreen(2); sfx('stomp'); }
  if (say) botSay(el, say);
}
function botSay(el, text, ms = 2200) {
  // the bubble lives in the effects layer (the robot itself flips as it walks), kept on screen
  document.querySelector(`.say[data-id="${el.dataset.id}"]`)?.remove();
  const r = el.getBoundingClientRect(), a = appRect(), W = a.width;
  const hud = $('coinPill').getBoundingClientRect().bottom - a.top;
  const b = add('say', r.left - a.left + r.width / 2, r.top - a.top - 4); b.dataset.id = el.dataset.id; b.textContent = text;
  if (b.getBoundingClientRect().top - a.top < hud + 4) b.style.top = r.top - a.top - 4 + (hud + 4 - (b.getBoundingClientRect().top - a.top)) + 'px'; // never over the HUD
  const bw = b.offsetWidth, x = Math.max(6 + bw / 2, Math.min(W - 6 - bw / 2, r.left - a.left + r.width / 2)); b.style.left = x + 'px';
  setTimeout(() => b.remove(), ms);
}
// the Courier zips to the truck with the bonus and back
function courierRun(target, n) {
  const el = botEl('courier'); botAct('courier', { gap: 0 }); if (!el || reduced) return;
  const r = el.getBoundingClientRect(), a = appRect(), from = { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 };
  el.style.visibility = 'hidden';
  flyImg(ART('bot-courier'), from, { x: target.x, y: target.y + 10 }, { size: r.width * 1.3, dur: 380, arc: -50 })
    .then(() => { plus(`Courier +${n}`, { x: target.x, y: target.y + 26 }, 'gift perkTxt'); return flyImg(ART('bot-courier'), { x: target.x, y: target.y + 10 }, from, { size: r.width * 1.3, dur: 420, arc: -40 }); })
    .then(() => { el.style.visibility = ''; });
}
function tapBot(el) {
  unlockAudio(); tel.count('botTap');
  if (el.classList.contains('ghost')) { sfx('servo'); if (!reduced) el.animate([{ scale: '1' }, { scale: '1.2', translate: '0 -4px' }, { scale: '1' }], { duration: 360 }); botSay(el, ghostLine(), 2600); tel.log('ghostTap'); return; }
  const id = el.dataset.id; lastAct[id] = -1e9; botAct(id, { say: C.v1(state) ? V1_LINE[id] : PERSONA[id].line });
}
const GEAR_SVG = '<svg viewBox="-12 -12 24 24"><path fill="#ffd34d" stroke="#8a5a12" stroke-width="1" d="' + Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2, b = a + 0.32; const P = (r, t) => `${(Math.cos(t) * r).toFixed(2)} ${(Math.sin(t) * r).toFixed(2)}`; return `${k ? 'L' : 'M'}${P(8, a)} L${P(11, a + 0.08)} L${P(11, b - 0.08)} L${P(8, b)} L${P(8, a + 0.628)}`; }).join(' ') + 'Z"/><circle r="3" fill="#8a5a12"/></svg>';
// Buildings react to what the player does: they hop, puff and show what they made.
function react(id, icon) {
  if (reduced || !state.built.includes(id)) return;
  const im = bldLayer(id); if (!im) return;
  im.style.transformOrigin = originOf(im.dataset.layer, 'site-' + id);
  im.animate([{ transform: 'none' }, { transform: 'scale(1.025, .975)' }, { transform: 'scale(.99, 1.02)' }, { transform: 'none' }], { duration: 380, easing: 'ease-out' });
  const top = ANCHORS[id + '-top'];
  if (icon && top) { const b = document.createElement('img'); b.className = 'pop'; b.src = icon; b.alt = ''; $('life').appendChild(pos(b, top)); b.animate([{ transform: 'translate(-50%,-30%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-120%) scale(1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%,-220%) scale(.9)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => b.remove(); }
  if (id === 'machine') $('life').querySelector('.spinGear')?.animate([{ rotate: '0deg' }, { rotate: '200deg' }], { duration: 500, easing: 'ease-out', composite: 'add' });
  if (id === 'power') { const z = $('life').querySelector('.zap'); if (z) { z.classList.remove('flash'); void z.offsetWidth; z.classList.add('flash'); } }
}
function puff() {
  if (document.hidden || reduced) return;
  for (const c of $('life').querySelectorAll('.chimney')) { const p = document.createElement('div'); p.className = 'puff'; p.style.left = c.style.left; p.style.top = c.style.top; $('life').appendChild(p); setTimeout(() => p.remove(), 3300); }
}
setInterval(puff, 1000);
// parked trucks idle: a little engine shake and an exhaust puff now and then
setInterval(() => {
  if (document.hidden || reduced) return;
  for (const v of vehicles.values()) {
    if (Math.random() < 0.5) continue;
    v.querySelector('.v').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-1.5px)' }, { transform: 'translateY(0)' }, { transform: 'translateY(-1px)' }, { transform: 'translateY(0)' }], { duration: 420 });
    const e = document.createElement('i'); e.className = 'exhaust'; v.appendChild(e); setTimeout(() => e.remove(), 1300);
  }
}, 1700);
for (let k = 0; k < 3; k++) { const c = document.createElement('div'); c.className = 'cloud'; Object.assign(c.style, { top: (6 + k * 11) + '%', width: (40 + k * 14) + 'px', animationDuration: (38 + k * 11) + 's', animationDelay: (-k * 13) + 's' }); $('world').insertBefore(c, stage); }

// ---------------------------------------------------------------- the Clockwork Pup, at your side
// Before it is built it waits at the bench as a blueprint; once built it reacts to what you do (no words).
const mascotEl = $('mascot');
function renderMascot() {
  const pup = state.robots.find(r => r.id === 'pup');
  mascotEl.classList.toggle('alive', !!pup); mascotEl.classList.toggle('gold', !!pup?.g);
  mascotEl.setAttribute('aria-label', pup ? 'Clockwork Pup' : 'Clockwork Pup: build me at the Workbench');
}
// moods are Web Animations on the sprite (no class restarts, so no forced layout inside an input handler)
const MOODS = {
  happy: [[{ transform: 'scale(1.1, .85)' }, { transform: 'translateY(-34%) scale(.92, 1.1) rotate(-6deg)', offset: 0.35 }, { transform: 'scale(1.12, .86)', offset: 0.65 }, { transform: 'none' }], 600],
  look: [[{ transform: 'none' }, { transform: 'translateY(-8%) rotate(-10deg)', offset: 0.3 }, { transform: 'translateY(-8%) rotate(-10deg)', offset: 0.7 }, { transform: 'none' }], 900],
  spin: [[{ transform: 'none' }, { transform: 'scaleX(-1) translateY(-14%)' }, { transform: 'translateY(-20%)' }, { transform: 'scaleX(-1) translateY(-8%)' }, { transform: 'none' }], 600]
};
function mascot(mood) {
  if (reduced || !mascotEl.classList.contains('alive')) return;
  mascotEl.classList.remove('sleep'); const [kf, dur] = MOODS[mood];
  mascotEl.firstElementChild.animate(kf, { duration: dur, easing: 'cubic-bezier(.3,.7,.4,1)' });
}
setInterval(() => { if (mascotEl.classList.contains('alive') && !document.hidden) mascotEl.classList.toggle('sleep', performance.now() - lastInputAt > 25000); }, 2000);
mascotEl.addEventListener('click', e => {
  e.stopPropagation(); unlockAudio(); tel.count('mascotTap');
  if (mascotEl.classList.contains('alive')) { sfx('bark'); mascot('spin'); botSay(mascotEl, PERSONA.pup.line); return; }
  sfx('servo'); if (!reduced) mascotEl.animate([{ transform: 'none' }, { transform: 'translateY(-8px)' }, { transform: 'none' }], { duration: 300 });
  if (C.bench(state) >= 0) openBlueprint(false); else toast(`<img src="${ART('bot-pup')}" alt=""><span>${ghostLine()}</span>`, 2400);
});

// v0.18: the chip's Deliver button delivers; the rest of the chip shows what the building needs
$('goal').addEventListener('click', e => { e.stopPropagation(); unlockAudio(); clearHint(); if (C.asleep(state)) return idle(); if (e.target.closest('.go') && C.jobCase(state) >= 0) return openCase(-1); if (e.target.closest('.go') && C.siteReady(state)) return doBuild(); if (state.dist && C.v1(state)) return openDistrict(); const k = T.siteKey(state); if (k) openTask(k); else openPlan(); });

// ---------------------------------------------------------------- trucks and orders
// parking spots along the road (0 = left end, 1 = right end), clear of the build signs
const SLOT = { van: { u: 1 / 6, art: 'veh-van', w: 12, bi: 0.86 }, truck: { u: 0.5, art: 'veh-truck', w: 17, bi: 1 }, pickup: { u: 5 / 6, art: 'veh-van', w: 12, bi: 0.86, tint: true } };
const roadAt = u => { const [ax, ay] = ANCHORS.roadL, [bx, by] = ANCHORS.roadR; return [ax + (bx - ax) * u, ay + (by - ay) * u]; };
const vehicles = new Map();
function kickDust(v) {
  if (reduced) return;
  for (let k = 0; k < 2; k++) { const d = document.createElement('i'); d.className = 'roadDust'; d.style.left = 28 + k * 40 + '%'; v.appendChild(d); d.animate([{ transform: 'translate(-50%,0) scale(.4)', opacity: 0.8 }, { transform: `translate(${-50 + (k ? 50 : -50)}%,-40%) scale(1.4)`, opacity: 0 }], { duration: 650, easing: 'ease-out' }).onfinish = () => d.remove(); }
}
// The shipment: the delivered parts go into a parcel that rides the loading belt and drops into the truck bed.
async function loadTruck(v, from, n) {
  if (reduced || !v?.isConnected) return;
  const r = v.getBoundingClientRect(), a = appRect(), to = { x: r.left - a.left + r.width * 0.55, y: r.top - a.top + r.height * 0.42 };
  $('rail').classList.add('run'); setTimeout(() => $('rail').classList.remove('run'), 900);
  await flyImg(ART('world-mystery'), from, to, { size: Math.min(44, r.width * 0.5), dur: 420, arc: -60, scaleTo: 0.7 });
  sfx('click'); kickDust(v);
  await v.querySelector('.v').animate([{ transform: 'none' }, { transform: 'scale(1.03, .9) translateY(4%)' }, { transform: 'scale(.99, 1.03)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }).finished;
}
function roadVec(dist) { const [ax, ay] = ANCHORS.roadL, [bx, by] = ANCHORS.roadR; const r = stage.getBoundingClientRect(); const dx = (bx - ax) * r.width / 100, dy = (by - ay) * r.height / 100, l = Math.hypot(dx, dy); return [dx / l * dist, dy / l * dist]; }
function makeVehicle(o, enter) {
  const s = SLOT[o.slot];
  const v = document.createElement('div'); v.className = 'veh' + (s.tint ? ' tint' : '') + (o.special ? ' vip' : ''); v.dataset.order = o.id; v.dataset.slot = o.slot;
  pos(v, roadAt(s.u)); v.style.width = s.w + '%';
  v.innerHTML = `<img class="v" src="${ART(s.art)}" alt="" draggable="false">`;
  // the order card rides in the rail under the island, in the same left-to-right order as the trucks
  const b = document.createElement('button'); b.type = 'button'; b.className = 'bubble' + (o.special ? ' vip' : ''); b.dataset.slot = o.slot;
  v._b = b; b._v = v; $('lot').appendChild(v); vehicles.set(o.slot, v);
  $('rail').querySelector(`.slot[data-slot="${o.slot}"]`).appendChild(b); sizeRail();
  updateBubble(b, o, true);
  b.onclick = e => { if (e.target.closest('.swapBtn')) { e.stopPropagation(); return swapTap(o.slot); } tryDeliver(o.slot, { tap: true }); };
  if (enter && !reduced) {
    const [dx, dy] = roadVec(-stage.clientWidth * 0.7);
    v.animate([{ transform: `translate(-50%,-78%) translate(${dx}px, ${dy}px)` }, { transform: 'translate(-50%,-78%)' }], { duration: 950, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
    b.animate([{ transform: 'translateY(30%) scale(.4)', opacity: 0 }, { transform: 'translateY(30%) scale(.4)', opacity: 0, offset: 0.55 }, { transform: 'translateY(-6%) scale(1.06)', opacity: 1, offset: 0.82 }, { transform: 'none', opacity: 1 }], { duration: 1150, easing: 'ease-out' });
    setTimeout(() => sfx(o.special ? 'vip' : 'arrive'), 100);
    // brakes: the body dips forward as it stops, a little dust at the wheels
    setTimeout(() => { if (!v.isConnected) return; v.querySelector('.v').animate([{ transform: 'none' }, { transform: 'rotate(3deg) translateY(2%)' }, { transform: 'rotate(-1deg)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); kickDust(v); }, 880);
  }
  if (o.special && enter && C.hasBot(state, 'titan')) setTimeout(() => botAct('titan', { gap: 0, say: 'Special order!' }), 700);
  if (o.special && enter) { tel.log('specialArrived', { id: o.special }); setTimeout(() => toast(`<img src="${ART('mach-gift')}" alt=""><span><small>SPECIAL ORDER</small>${o.name}: big gift inside</span>`, 2600), 900); }
}
async function leave(slot) {
  const v = vehicles.get(slot); if (!v) return; vehicles.delete(slot);
  const b = v._b; b.disabled = true;
  b.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-20%) scale(.6)', opacity: 0 }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).onfinish = () => b.remove();
  if (!reduced) {
    v.querySelector('.v').animate([{ transform: 'none' }, { transform: 'rotate(-3deg) translateY(1%)', offset: 0.5 }, { transform: 'rotate(-2deg)' }], { duration: 300, fill: 'forwards' });
    const e = document.createElement('i'); e.className = 'exhaust big'; v.appendChild(e);
    const [dx, dy] = roadVec(stage.clientWidth * 0.8); await v.animate([{ transform: 'translate(-50%,-78%)' }, { transform: `translate(-50%,-78%) translate(${dx}px, ${dy}px)` }], { duration: 800, delay: 150, easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' }).finished; }
  v.remove(); b.remove();
}
// Bring the vehicles in line with the orders: stale ones drive off, new ones arrive.
async function syncVehicles(enter = true) {
  const jobs = [];
  for (const [slot, v] of vehicles) { const o = state.orders.find(x => x.slot === slot); if (!o || v.dataset.order !== String(o.id)) jobs.push(leave(slot)); }
  await Promise.all(jobs);
  for (const o of state.orders) if (!vehicles.has(o.slot)) makeVehicle(o, enter);
  markWants(); setTimeout(dodgeSign, enter ? 1300 : 0);
}
function updateBubble(b, o, build) {
  if (build) {
    b.innerHTML = o.needs.map(n => `<span class="need"><img src="${ART(n.c + n.t)}" alt="${C.itemName(n.c, n.t)}" draggable="false"></span>`).join('') +
      `<span class="reward"><img src="${ART('world-coin')}" alt="">${o.reward}${o.mat ? `<img class="matMark${C.planWants(state).some(n => n.c === o.mat.c && n.t >= o.mat.t) ? ' useful' : ''}" src="${ART(o.mat.c + o.mat.t)}" alt="and a ${C.itemName(o.mat.c, o.mat.t)}">` : ''}${o.special ? `<img class="giftMark" src="${ART('mach-gift')}" alt="and a gift">` : ''}</span>` + (o.special ? `<span class="ribbon">${o.name}</span>` : o.buyer ? '<span class="ribbon buy">Buyer</span>' : '') +
      `<span class="swapBtn" role="button" aria-label="Swap for a quicker order"><b>↻</b></span>`;
    b.setAttribute('aria-label', `Order: ${o.needs.map(n => C.itemName(n.c, n.t)).join(' and ')}. Pays ${o.reward} coins${o.mat ? ` and a ${C.itemName(o.mat.c, o.mat.t)}` : ''}`);
    b.classList.toggle('mat', !!o.mat);
  }
  const used = new Set();
  b.querySelectorAll('.need').forEach((el, k) => { const n = o.needs[k]; const i = state.cells.findIndex((x, j) => !used.has(j) && x?.k === 'item' && x.c === n.c && x.t === n.t); if (i >= 0) used.add(i); el.classList.toggle('have', i >= 0); });
  const ready = C.ready(state, o), was = b.classList.contains('ready');
  b.classList.toggle('ready', ready); b._v?.classList.toggle('ready', ready);
  if (ready && !was && !build) { sfx('select'); mascot('look'); }
}

// ---------------------------------------------------------------- island peek
// Tap the island (or meet a new robot): the band grows for a few seconds, then settles back.
function peek(on, ms = 4200) {
  clearTimeout(peekT);
  if (on && app.classList.contains('wide')) { // the street is already big beside the board: only the camera turns
    if (C.v1(state) && peekAt != null) { lookX = peekAt; peekAt = null; clearTimeout(lookT); stage.classList.add('pan'); layout(); lookT = setTimeout(() => { lookX = null; layout(); setTimeout(() => stage.classList.remove('pan'), 500); }, ms); }
    return;
  }
  if (on === peeking) { if (on) { layout(); peekT = setTimeout(() => peek(false), ms); } return; }
  peeking = on; app.classList.toggle('peek', on); layout(); if (!on) peekAt = null;
  setTimeout(dodgeSign, 380);
  if (on) { peekT = setTimeout(() => peek(false), ms); tel.count('peek'); sfx('servo'); }
}

// ---------------------------------------------------------------- swapping a slow truck
// A truck that has waited a while (active play only) offers a free swap: the
// new truck brings a quicker job. No cost, no cooldown, no penalty.
const SWAP_AFTER = debug && params.get('swapAfter') ? +params.get('swapAfter') : 120;
const orderAge = new Map();
tel.openOrders = () => [...orderAge.values()];
let armedSwap = null, lastInputAt = performance.now();
function tickOrders() {
  if (document.hidden || performance.now() - lastInputAt > 60000) return;
  for (const o of state.orders) {
    if (!orderAge.has(o.id)) tel.order('seen');
    const age = (orderAge.get(o.id) || 0) + 1; orderAge.set(o.id, age);
    const b = vehicles.get(o.slot)?._b; if (!b || vehicles.get(o.slot).dataset.order !== String(o.id)) continue;
    const can = (age >= SWAP_AFTER && state.stats.delivered >= 2 || !C.feasible(state, o)) && !o.buyer && !C.ready(state, o) && !delivering && !building && !document.querySelector('.disc');
    if (can && !b.classList.contains('canSwap')) {
      b.classList.add('canSwap'); tel.log('swapOffered', { age });
      if (coachOn()) { /* the swap lesson explains it */ }
      else if (!C.feasible(state, o) && !state.tut.met.swapTip) { state.tut.met.swapTip = 1; save(); toast(`<span class="swapIcon">↻</span><span><small>OUT OF REACH FOR NOW?</small>Tap ↻ for a job you can do</span>`, 3400); }
      else if (!state.tut.met.swapTip2) { state.tut.met.swapTip2 = 1; save(); toast(`<span class="swapIcon">↻</span><span><small>TAKING TOO LONG?</small>Tap ↻ for a quicker order</span>`, 3400); }
    } else if (!can && b.classList.contains('canSwap')) b.classList.remove('canSwap', 'armed');
  }
  for (const id of orderAge.keys()) if (!state.orders.some(o => o.id === id)) orderAge.delete(id);
}
setInterval(tickOrders, 1000);
function swapTap(slot) {
  const o = state.orders.find(x => x.slot === slot), b = vehicles.get(slot)?._b; if (!o || !b) return;
  unlockAudio();
  if (armedSwap !== slot) { // first tap: say what it does; the second tap swaps
    document.querySelectorAll('.bubble.armed').forEach(x => x.classList.remove('armed'));
    armedSwap = slot; b.classList.add('armed'); sfx('select');
    toast(`<span class="swapIcon">↻</span><span><small>FREE SWAP</small>Tap ↻ again for a new truck</span>`, 2600);
    setTimeout(() => { if (armedSwap === slot) { armedSwap = null; b.classList.remove('armed'); } }, 3000);
    return;
  }
  armedSwap = null;
  const r = C.swapOrder(state, o.id); if (!r.ok) return;
  tel.count('swap'); tel.order('swap', orderAge.get(o.id) || 0); tel.log('swap', { needs: o.needs.map(n => n.c + n.t).join('+'), age: orderAge.get(o.id) || 0 });
  apply(r); sfx('hiss'); clearHint();
  syncVehicles().then(() => { const n = state.orders.find(x => x.slot === slot); if (n) toast(`<img src="${ART(n.needs[0].c + n.needs[0].t)}" alt=""><span><small>${n.buyer ? 'A BUYER' : 'NEW TRUCK'}</small>${n.buyer ? 'Sells a part you already have' : 'A quicker job'}</span>`, 2200); idle(); });
}

// ---------------------------------------------------------------- effects
const appRect = () => app.getBoundingClientRect();
function centerOf(el) { const r = el.getBoundingClientRect(), a = appRect(); return { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2, w: r.width }; }
const cellPt = i => centerOf(cells[i]);
function add(cls, x, y, style = {}) { const d = document.createElement('div'); d.className = cls; Object.assign(d.style, { left: x + 'px', top: y + 'px' }, style); fx.appendChild(d); return d; }
// A merge lands with weight: the parts next to it rock away and settle.
function nudge(i, t) {
  if (reduced) return;
  const r0 = Math.floor(i / C.COLS), c0 = i % C.COLS, d = (t >= 5 ? 5 : 3);
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    const r = r0 + dr, c = c0 + dc; if (r < 0 || c < 0 || c >= C.COLS || r >= C.N / C.COLS) continue;
    const im = cells[r * C.COLS + c].querySelector('.pc'); if (!im) continue;
    im.animate([{ transform: 'none' }, { transform: `translate(${dc * d}px, ${dr * d}px) rotate(${dc * 4}deg)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,.6,.4,1)' });
  }
}
// Every merge reaches the island: the part joins the robot line, and from level 3 the building
// that makes that line hops and shows it off (throttled so the island never gets busy).
const CHAIN_BLD = { gear: 'machine', crate: 'warehouse', power: 'power', toy: 'toyshop' };
let beltK = 0, lastShow = 0;
// the building that makes this line holds up what you made (a small sprite: the big building layer is not repainted)
function showOff(id, icon) {
  if (reduced || !state.built.includes(id)) return;
  const top = ANCHORS[id + '-top']; if (!top) return;
  const b = document.createElement('img'); b.className = 'pop'; b.src = icon; b.alt = ''; $('life').appendChild(pos(b, top));
  b.animate([{ transform: 'translate(-50%,-30%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-120%) scale(1)', opacity: 1, offset: 0.3 }, { transform: 'translate(-50%,-200%) scale(.9)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }).onfinish = () => b.remove();
}
function feedFactory(c, t) {
  const belt = $('life').querySelectorAll('.onBelt'); if (belt.length) belt[beltK++ % belt.length].src = ART(c + t);
  const now = performance.now();
  if (t >= 3 && now - lastShow > 1400) { lastShow = now; showOff(CHAIN_BLD[c], ART(c + t)); }
  else if (c === 'power') react('power');
}
function burst(i, t, chain = 'gear', scale = 1) {
  if (reduced) return;
  const cellEl = cells[i], { x, y, w } = cellPt(i), big = (1 + t * 0.13) * scale;
  // v0.19: a flash of light where the parts meet, then the bench takes the weight (heavier parts shake it)
  const fl = add('mflash', x, y, { width: w * 1.9 * big + 'px', height: w * 1.9 * big + 'px' });
  fl.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.35)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.15)' }], { duration: 320, easing: 'ease-out' }).onfinish = () => fl.remove();
  if (t >= 4 && t < 7) $('tray').animate([{ transform: 'none' }, { transform: `translateY(${(t - 3) * 0.6}px)` }, { transform: `translateY(${-(t - 3) * 0.25}px)` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
  const g = document.createElement('div'); g.className = 'glowUnder ' + chain; cellEl.insertBefore(g, cellEl.firstChild);
  g.animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1.3)', offset: 0.25 }, { opacity: 0, transform: 'scale(1.7)' }], { duration: 700, easing: 'ease-out' }).onfinish = () => g.remove();
  // the part lands on the floor: an elliptical ripple runs out through the epoxy from under it
  const fr = add('floorRing' + (t >= 4 ? ' big' : ''), x, y + w * 0.3, { width: w * 1.6 * big + 'px', height: w * 0.62 * big + 'px' }); setTimeout(() => fr.remove(), 760);
  const cols = chain === 'gold' ? GOLD_FX : CHAIN_FX[chain] || CHAIN_FX.gear;
  for (const [k, d] of [[0, 0], [1, 90]]) {
    const r = add('ring', x, y, { width: w + 'px', height: w + 'px', borderColor: k ? '#fff' : cols[1] });
    r.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.5)', borderWidth: '8px' }, { opacity: 0, transform: `translate(-50%,-50%) scale(${(2.1 + k * 0.5) * big})`, borderWidth: '1px' }], { duration: 560, delay: d, easing: 'cubic-bezier(.1,.7,.3,1)', fill: 'backwards' }).onfinish = () => r.remove();
  }
  const n = Math.round((7 + t * 2) * scale);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + Math.random() * 0.4, dist = w * (0.7 + Math.random() * 0.7) * big, sz = 6 + Math.random() * 9 + t;
    const s = add('spark', x, y, { background: cols[k % cols.length], width: sz + 'px', height: sz + 'px' });
    s.animate([{ transform: 'translate(0,0) scale(.4) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * dist * 0.75}px, ${Math.sin(a) * dist * 0.75}px) scale(1.1) rotate(${Math.random() * 200}deg)`, opacity: 1, offset: 0.45 }, { transform: `translate(${Math.cos(a) * dist}px, ${Math.sin(a) * dist + 16}px) scale(.1) rotate(${Math.random() * 360}deg)`, opacity: 0 }], { duration: 560 + Math.random() * 320, easing: 'cubic-bezier(.1,.8,.3,1)' }).onfinish = () => s.remove();
  }
  if (t >= 7) shakeScreen(2);
}
function shakeScreen(p) { if (!reduced) app.animate([{ transform: 'none' }, { transform: `translate(${p}px,${-p * 0.7}px)` }, { transform: `translate(${-p}px,${p * 0.7}px)` }, { transform: `translate(${p * 0.6}px,${p * 0.3}px)` }, { transform: 'none' }], { duration: 240 }); }
function flyImg(src, from, to, { size = 48, dur = 520, arc = -60, scaleTo = 1, delay = 0, spin = 0 } = {}) {
  return new Promise(res => {
    if (reduced) return res();
    const im = document.createElement('img'); im.src = src; im.className = 'fly'; im.alt = '';
    Object.assign(im.style, { width: size + 'px', height: size + 'px', left: from.x - size / 2 + 'px', top: from.y - size / 2 + 'px' }); fx.appendChild(im);
    const dx = to.x - from.x, dy = to.y - from.y;
    im.animate([{ transform: 'translate(0,0) scale(1) rotate(0)' }, { transform: `translate(${dx * 0.5}px, ${dy * 0.5 + arc}px) scale(${(1 + scaleTo) / 2 + 0.15}) rotate(${spin / 2}deg)`, offset: 0.5 }, { transform: `translate(${dx}px, ${dy}px) scale(${scaleTo}) rotate(${spin}deg)` }], { duration: dur, delay, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both' }).onfinish = () => { im.remove(); res(); };
  });
}
function plus(text, at, cls = '') { if (reduced) return; const W = appRect().width, m = cls.includes('big') ? 90 : 50; const p = add('plus ' + cls, Math.max(m, Math.min(W - m, at.x)), at.y); p.innerHTML = text;
  const hw = p.offsetWidth / 2 + 6; if (hw > m) p.style.left = Math.max(hw, Math.min(W - hw, at.x)) + 'px'; // wide labels stay whole on screen
  p.animate([{ transform: 'translate(-50%,-50%) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: 'translate(-50%,-230%) scale(1)', opacity: 0 }], { duration: 1100, easing: 'ease-out' }).onfinish = () => p.remove(); }
let toastT;
function toast(html, ms = 2000) { const t = $('toast'); t.innerHTML = html; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
function coinRain(from, n) {
  const pill = centerOf($('coinPill'));
  return Promise.all(Array.from({ length: n }, (_, k) => flyImg(ART('world-coin'), { x: from.x + (Math.random() - 0.5) * 34, y: from.y }, pill, { size: 28, dur: 620, arc: -90 - Math.random() * 60, scaleTo: 0.8, delay: k * 55 }).then(() => sfx('coin'))))
    .then(() => { countCoins(); renderHud(true); });
}
function confetti(cx, cy, n = 40) {
  if (reduced) return;
  for (let k = 0; k < n; k++) {
    const c = add('confetti', cx, cy, { background: ['#ff5d3a', '#ffd34d', '#6fd650', '#4fb6ff', '#c58bff'][k % 5] });
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 180;
    c.animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 260}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 600, easing: 'cubic-bezier(.15,.6,.4,1)' }).onfinish = () => c.remove();
  }
}

// Discovery: a new item gets a moment of its own (tap anywhere to continue).
const discQueue = [];
function discover(c, t, coins, gold = false, at = -1) {
  if (!gold && t <= 1 && c !== 'toy') return;
  // everyday discoveries are a label on the board; the card is for rare and golden finds
  if (!gold && t < 5) { if (at >= 0) { const p = cellPt(at); plus(`New: ${C.itemName(c, t)}`, { x: p.x, y: p.y - p.w * 0.55 }, 'newItem'); } sfx('discover'); tel.moment('discover', { c, t }); return; }
  discQueue.push([c, t, coins, gold]); if (discQueue.length === 1) showDisc();
}
// v0.22: a rare or golden find is a spotlight over the street, not a card over the board. Play goes
// on underneath (in v0.21 a "GOLDEN!" card covered the board mid-merge, ~60 s into a first visit).
function showDisc() {
  const [c, t, coins, gold] = discQueue[0];
  sfx(gold ? 'gold' : 'discover'); buzz('milestone'); tel.moment(gold ? 'goldFound' : 'discover', { c, t });
  if (t >= 5 && !gold) { sfx('bigmerge', { tier: t }); mascot('happy'); }
  const d = document.createElement('div'); d.className = `spot c-${c}` + (gold ? ' golden' : '') + (t >= 5 ? ` rare t${t}` : ''); d.setAttribute('role', 'status');
  const sub = gold ? '<em>Golden parts pay double</em>' : coins ? `<em><img src="${ART('world-coin')}" alt="">+${coins}</em>` : '';
  d.innerHTML = `<img class="hero" src="${ART(c + t)}" alt=""><span><small>${gold ? 'GOLDEN FIND' : t >= 7 ? 'LEGENDARY' : 'NEW PART'}</small><b>${gold ? 'Golden ' : ''}${C.itemName(c, t)}</b>${sub}</span>`;
  app.appendChild(d);
  if (coins) { countCoins(); renderHud(true); }
  setTimeout(() => { d.classList.add('out'); setTimeout(() => { d.remove(); discQueue.shift(); if (discQueue.length) setTimeout(showDisc, 120); }, 320); }, reduced ? 1800 : 2400);
}
// v0.26 (lean): the level badge sends a part toward the building onto the board
function levelPartFx(e) {
  const from = centerOf($('lvl')), to = cellPt(e.at);
  flyImg(ART(e.c + e.t), from, to, { size: to.w, dur: 700, arc: -60 }).then(() => { renderCell(e.at, 'born'); chips(e.at, '#f2b730'); markWants(); });
  plus(`+ ${C.itemName(e.c, e.t)}`, { x: to.x, y: to.y - to.w * 0.6 }, 'gift');
}
function levelUp(level) {
  sfx('level'); buzz('milestone'); tel.moment('level', { level });
  document.querySelectorAll('.lvlUp').forEach(n => n.remove()); // several levels at once: show the last
  const l = document.createElement('div'); l.className = 'lvlUp'; l.innerHTML = `<b>LEVEL ${level}</b><span>${C.lean(state) ? 'A part for your building' : 'A gift crate arrived!'}</span>`; app.appendChild(l);
  confetti(appRect().width / 2, appRect().height * 0.42);
  setTimeout(() => l.remove(), 1700);
}

// A high-tier merge gets its own beat: flash, a word, a heavier sound.
const BIG_WORD = { 5: 'Great!', 6: 'Amazing!', 7: 'Legendary!' };
function bigMerge(e) {
  sfx('bigmerge', { tier: e.t }); buzz('milestone'); tel.moment('bigMerge', { c: e.c, t: e.t });
  const at = cellPt(e.to);
  burst(e.to, e.t, e.g ? 'gold' : e.c, 1.5);
  if (reduced) return;
  plus(BIG_WORD[e.t] || 'Great!', { x: at.x, y: at.y - at.w * 0.4 }, 'big t' + e.t);
  if (e.t >= 7) confetti(at.x, at.y, 22);
}
// Gift crates arrive from the sky with a reason: a level, the frame crew, a collection milestone, a special order.
const GIFT_WHY = { level: 'Level gift', frame: 'Crew gift', collection: n => `${n} found!`, special: 'Bonus gift', robot: 'Robot gift' };
async function giftDrop(e) {
  const to = cellPt(e.at), why = GIFT_WHY[e.why];
  await flyImg(ART('mach-gift'), { x: to.x, y: -40 }, to, { size: to.w * 1.2, dur: 600, arc: 0 });
  renderCell(e.at, 'land'); sfx('click'); chips(e.at, e.why === 'special' ? '#ffd34d' : '#4cbf5a');
  if (why) plus(typeof why === 'function' ? why(e.count) : why, to, 'gift');
  tel.log('gift', { why: e.why });
}

const nextBp = e => { const b = C.blueprint(state); return e.first !== false && !b.gold && !state.robots.some(r => r.id === b.id) ? ` · next: <b>${b.name}</b>` : ''; };
// A robot is assembled: its own card (who it is, what it now does for you), then it walks onto the island.
function robotCard(e) {
  // v0.26 lean and B: no card to close; a short banner, and the robot walks onto the street
  if (calm()) {
    sfx('finale'); buzz('milestone'); tel.moment('assembled', { id: e.id, g: e.g ? 1 : 0, edition: e.edition ? 1 : 0 });
    banner({ id: 'robot', icon: 'bot-' + e.id, name: `${e.g ? 'Golden ' : ''}${e.name} built`, does: C.v1(state) ? C.botPerk(state, e.id) : !C.lean(state) && e.perk ? `${e.role}: ${e.perk}` : state.built.includes('robot') ? 'It joins a line and makes parts' : 'It will work a line at the Robot Line' });
    countCoins(); renderHud(true); return new Promise(res => setTimeout(res, 900));
  }
  return new Promise(res => {
    sfx('finale'); buzz('milestone'); tel.moment('assembled', { id: e.id, g: e.g ? 1 : 0, edition: e.edition ? 1 : 0 });
    const d = document.createElement('div'); d.className = 'disc robotCard' + (e.g ? ' golden' : '');
    const n = state.robots.length, total = C.BLUEPRINTS.length;
    d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">${e.g ? 'GOLDEN ROBOT!' : 'ROBOT BUILT!'}</span><img class="hero" src="${ART('bot-' + e.id)}" alt=""><b>${e.g ? 'Golden ' : ''}${e.name}</b>` +
      `<span class="perk">${e.first || !e.edition ? `<b>${e.role}:</b> ${e.perk}` : 'Golden edition: shines on the island'}</span><span class="bonus"><img src="${ART('world-coin')}" alt="">+${e.coins}</span>` +
      `<div class="tiers bots">${C.BLUEPRINTS.map(b => { const r = state.robots.find(x => x.id === b.id); return `<i class="${r ? '' : 'q'}${r?.g ? ' g' : ''}${b.id === e.id ? ' cur' : ''}"><img src="${ART('bot-' + b.id)}" alt=""></i>`; }).join('')}</div><span class="sub">${n}/${total} robots${nextBp(e)}</span></div>`;
    app.appendChild(d); confetti(appRect().width / 2, appRect().height * 0.4, 50);
    const close = () => { if (!d.isConnected) return; d.remove(); countCoins(); renderHud(true); res(); };
    d.addEventListener('pointerdown', ev => { ev.stopPropagation(); close(); });
    setTimeout(close, 3400);
  });
}
// Robot assembly is an event in five beats: clamp, weld, light, pop, and the walk home.
async function assembly(e) {
  if (CREW) crew.holdFor(e.id);
  const at = cellPt(e.at), d = cells[e.at];
  setArt(e.at, ART('mach-bench')); d.classList.add('assembling');
  await wait(180); sfx('clamp'); buzz('tap');
  for (let k = 0; k < 3; k++) { weldSparks(at); sfx('weld'); await wait(260); }
  sfx('ratchet'); await wait(220);
  // a beam of light rises from the bench, the robot's silhouette inside it
  const beam = reduced ? null : add('beam', at.x, at.y + at.w * 0.3, { width: at.w * 1.1 + 'px' });
  sfx('beam'); sfx('whirr');
  const ghost = reduced ? null : add('popBot', at.x, at.y - at.w * 0.2, { width: at.w * 1.5 + 'px' });
  if (ghost) { ghost.innerHTML = `<img src="${ART('bot-' + e.id)}" alt="">`; ghost.animate([{ transform: 'translate(-50%,-50%) scale(.2)', filter: 'brightness(0) invert(1)', opacity: 0 }, { transform: 'translate(-50%,-70%) scale(1)', filter: 'brightness(0) invert(1)', opacity: 1, offset: 0.6 }, { transform: 'translate(-50%,-75%) scale(1.05)', filter: 'brightness(0) invert(1)', opacity: 1 }], { duration: 650, easing: 'ease-out', fill: 'forwards' }); }
  await wait(650);
  // pop: colour floods in, burst, shake
  d.classList.remove('assembling'); renderCell(e.at, 'born');
  if (ghost) ghost.animate([{ transform: 'translate(-50%,-75%) scale(1.05)', filter: 'brightness(4)' }, { transform: 'translate(-50%,-80%) scale(1.35)', filter: 'brightness(1)', offset: 0.4 }, { transform: 'translate(-50%,-75%) scale(1.2)', filter: 'brightness(1)' }], { duration: 420, fill: 'forwards' });
  burst(e.at, 7, e.g ? 'gold' : 'toy', 1.3); shakeScreen(2); sfx('bigmerge', { tier: 7 }); sfx(PERSONA[e.id]?.voice || 'beep');
  beam?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, fill: 'forwards' });
  await wait(450); ghost?.remove(); beam?.remove();
  if (CREW) { crew.enter(e.id, crewDoor(e.at), 1.2); await robotCard(e); sfx(PERSONA[e.id]?.voice || 'beep'); crew.cheer(0.5); return; }
  await robotCard(e);
  // the Pup stays at your bench: it hops down beside the buttons and says hello
  if (e.id === 'pup') {
    renderBots(); const m = mascotEl.getBoundingClientRect(), a = appRect();
    if (!reduced) { mascotEl.style.visibility = 'hidden'; await flyImg(ART('bot-pup'), at, { x: m.left - a.left + m.width / 2, y: m.top - a.top + m.height / 2 }, { size: at.w * 1.6, dur: 700, arc: -120, scaleTo: m.width / (at.w * 1.6) }); mascotEl.style.visibility = ''; }
    sfx('bark'); mascot('happy'); botSay(mascotEl, e.first || !e.edition ? (C.v1(state) ? V1_LINE.pup : PERSONA.pup.line) : 'Shiny!'); return;
  }
  // the walk home: the island opens up, the robot flies over and says hello
  peek(true, 3800); await wait(reduced ? 0 : 380);
  renderBots(); const el = botEl(e.id);
  if (el && !reduced) { el.style.visibility = 'hidden'; const r = el.getBoundingClientRect(), a = appRect(); await flyImg(ART('bot-' + e.id), at, { x: r.left - a.left + r.width / 2, y: r.top - a.top + r.height / 2 }, { size: at.w * 1.6, dur: 800, arc: -140, scaleTo: r.width / (at.w * 1.6) }); el.style.visibility = ''; }
  lastAct[e.id] = -1e9; botAct(e.id, { say: e.first || !e.edition ? (C.v1(state) ? V1_LINE[e.id] : PERSONA[e.id]?.line) : 'Shiny!' });
}
function weldSparks(at) {
  if (reduced) return;
  for (let j = 0; j < 9; j++) { const c = ['#fff6c2', '#7fe9ff', '#ffffff', '#ffd34d'][j % 4]; const s = add('spark', at.x + (Math.random() - 0.5) * at.w * 0.6, at.y + (Math.random() - 0.2) * at.w * 0.4, { background: c, width: '5px', height: '5px', boxShadow: `0 0 6px ${c}` }); const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6, v = 20 + Math.random() * 30;
    s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 18}px)`, opacity: 0 }], { duration: 380 + Math.random() * 200, easing: 'cubic-bezier(.2,.6,.5,1)' }).onfinish = () => s.remove(); }
  const fl = add('weldFlash', at.x, at.y); fl.animate([{ opacity: 1, transform: 'translate(-50%,-50%) scale(.5)' }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.6)' }], { duration: 220 }).onfinish = () => fl.remove();
}
// Before the first Workbench: a teaser of the robot that is coming
function teaseRobot() {
  if (state.exp !== 'assembly' || state.robots.length || C.bench(state) >= 0 || state.tut.met.tease) return;
  state.tut.met.tease = 1; save(); tel.moment('tease');
  const d = document.createElement('div'); d.className = 'disc robotCard tease';
  d.innerHTML = `<div class="card"><span class="tag">BLUEPRINT FOUND!</span><img class="hero" src="${ART('bot-pup')}" alt=""><b>Clockwork Pup</b><span class="perk">${ghostLine().replace('my', 'its')}</span><span class="sub">Your first robot companion</span></div>`;
  app.appendChild(d); sfx('discover');
  const close = () => { if (d.isConnected) { d.remove(); peek(true, 2600); } };
  d.addEventListener('pointerdown', ev => { ev.stopPropagation(); close(); }); setTimeout(close, 3200);
}
// Tap the Workbench: the blueprint in one small card (robot, parts, what it will do).
function openBlueprint(fresh = false) {
  const bi = C.bench(state); if (bi < 0) return;
  if (T.benchKey(state)) return openTask(T.benchKey(state), { fresh });
  sfx(fresh ? 'servo' : 'select'); tel.count('blueprint');
  const bp = C.blueprint(state), load = state.cells[bi].load, built = state.robots.find(r => r.id === bp.id);
  const d = document.createElement('div'); d.className = 'bookSheet bpSheet';
  d.innerHTML = `<div class="sheet">${fresh ? '<span class="newTag">NEW: ROBOT WORKBENCH</span>' : ''}<header><b>${bp.gold ? 'Golden ' : ''}${bp.name}</b><span>${state.robots.length}/${C.BLUEPRINTS.length}</span></header>` +
    `<div class="bpHero${built && !bp.gold ? '' : ' q'}${bp.gold ? ' gold' : ''}"><img src="${ART('bot-' + bp.id)}" alt=""></div>` +
    `<p class="perk">${bp.gold ? 'Needs one golden part' : `<b>${bp.role}:</b> ${bp.perk}`}</p>` +
    `<div class="bpNeeds">${bp.needs.map((n, k) => `<i class="${load[k] ? 'on' : ''}${bp.gold && k === 0 ? ' gneed' : ''}"><img src="${ART(n.c + n.t)}" alt=""><small>${C.itemName(n.c, n.t)}</small></i>`).join('')}</div>` +
    `<p class="tip">Drag the parts onto the Workbench. <b>★ Golden parts</b> fit up to 2 levels early.</p><footer>Tap to close</footer></div>`;
  app.appendChild(d); d.addEventListener('pointerdown', () => d.remove());
}
async function toolDrop(e) {
  const to = cellPt(e.at), forged = e.from !== undefined;
  // a forged wrench comes out of the Tool Forge, red hot; other tools drop from the sky
  if (forged) { const from = cellPt(e.from); renderCell(e.from, 'squash'); spark(from); await flyImg(ART('mach-wrench'), from, to, { size: from.w, dur: 460, arc: -from.w * 1.3, spin: 540 }); }
  else await flyImg(ART('mach-' + e.tool), { x: to.x, y: -40 }, to, { size: to.w * 1.2, dur: 600, arc: 0, spin: 360 });
  renderCell(e.at, 'land'); sfx('bonus'); chips(e.at, forged ? '#ff9a3c' : '#c58bff'); plus(forged ? 'Forged!' : e.tool === 'wrench' ? 'Wild Wrench!' : 'Surprise!', to, 'gift');
  if (!state.stats.toolTip && !coachOn()) { state.stats.toolTip = 1; setTimeout(() => toast(`<img src="${ART('mach-' + e.tool)}" alt=""><span><small>NEW TOOL</small>${C.TOOLS[e.tool].split(': ')[1]}</span>`, 3200), 500); }
}
// Focus experiment: the Machine Shop asks which line to run.
function askFocus() {
  if (document.querySelector('.choice')) return;
  const d = document.createElement('div'); d.className = 'choice';
  d.innerHTML = `<div class="sheet"><header><b>Machine Shop</b><span>Pick your line</span></header>` + Object.entries(C.FOCUS).map(([k, f]) => `<button type="button" data-k="${k}"><img src="${ART(k === 'toys' ? 'toy5' : 'gen-toolbox2')}" alt=""><b>${f.name}</b><small>${f.does}</small></button>`).join('') + `</div>`;
  app.appendChild(d);
  d.addEventListener('click', ev => { const k = ev.target.closest('button')?.dataset.k; if (!k) return; const r = C.choose(state, k); if (!r.ok) return; d.remove(); apply(r); tel.moment('chosen', { pick: k }); banner({ id: 'machine', name: C.FOCUS[k].name, does: C.FOCUS[k].does }); play(r.events).then(() => { syncVehicles(); idle(); }); });
}

// ---------------------------------------------------------------- event playback
let combo = 0, lastMerge = -1e9;
async function play(events, { viaDrag = false } = {}) {
  for (const e of events) {
    switch (e.type) {
      case 'awake': await wakeFx(e); break;
      case 'dug': { chips(e.at, '#b9884c'); burst(e.at, 4, 'crate'); sfx('reveal'); sfx('clamp'); buzz('big'); await wait(90); renderCell(e.at, 'born'); plus(GEN_NAME[e.g] + '!', cellPt(e.at), 'gift'); tel.moment('dug', { g: e.g }); break; }
      case 'chain': {
        if (e.robot) break; const p = cellPt(e.at);
        if (e.n >= 3) { shakeScreen(Math.min(4, e.n - 1)); sfx('bonus'); buzz('milestone'); crew?.cheer(0.4); }
        plus(`Chain ×${e.n}`, { x: p.x, y: p.y - p.w * 0.5 }, 'big chainTxt n' + Math.min(e.n, 5));
        if (e.gold) { await wait(140); renderCell(e.at, 'born'); burst(e.at, 6, 'gold', 1.1); sfx('gold'); }
        tel.count('chain'); if (e.n >= 3) tel.log('chain', { n: e.n }); break;
      }
      case 'polished': renderCell(e.at, 'born'); burst(e.at, 4, 'gold', 0.8); sfx('gold'); break;
      case 'stomp': shakeScreen(5); sfx('stomp'); buzz('milestone'); crew?.cheer(0.5); await wait(90); break;
      case 'spill': spillFx(e); break;
      case 'caseArrived': { const to = cellPt(e.at); setArt(e.at, null); await flyImg(ART('mach-case'), { x: to.x, y: -30 }, to, { size: to.w * 1.1, dur: 620, arc: 0 }); renderCell(e.at, 'land'); sfx('clamp'); break; }
      case 'spawned': {
        if (e.by === 'pup' && e.k === 0) await pupRun(e.from);
        const from = cellPt(e.from), to = cellPt(e.to);
        setArt(e.to, null); sfx('spawn', { c: e.c });
        if (e.k === 0) react('machine');
        // a pair comes out together; the second part trails by a beat
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: 340, arc: -from.w * 0.9, delay: e.k ? 40 : 0 });
        setArt(e.to, ART(e.c + e.t), 'land'); renderCell(e.to);
        if (e.g) { burst(e.to, 3, 'gold', 0.6); sfx('gold'); if (C.hasBot(state, 'lucky')) botAct('lucky', { gap: 0 }); }
        if (e.lucky && e.k === 0) { plus('★ Level up', { x: from.x, y: from.y - from.w * 0.5 }, 'gift goldTxt'); sfx('bonus'); }
        if (e.k === 0 && e.t >= 3 && C.hasBot(state, 'crane') && !C.v1(state)) botAct('crane', { gap: 7000 }); // the Crane lifts the bigger parts in
        break;
      }
      case 'merged': {
        if (e.robot && CREW) { // the robot carried it there: the parts meet under its hands
          setArt(e.from, null); renderCell(e.from); if (passes(events, e)) setArt(e.to, ART(e.c + e.t), 'born'); else renderCell(e.to, 'born'); burst(e.to, e.robot === 'titan' ? 2 : Math.min(4, e.t), e.g ? 'gold' : e.c, 0.6); sfx('robot', { tier: e.t }); tel.count('robot'); if (e.chain || e.robot === 'titan') await wait(70); break;
        }
        if (e.chain) { // the part runs on into its twin next door, one step higher each time
          const from = cellPt(e.from), to = cellPt(e.to); await wait(70); setArt(e.from, null);
          await flyImg(ART(e.c + (e.t - 1)), from, to, { size: from.w * 1.08, dur: 150, arc: -from.w * 0.28 });
          renderCell(e.from); if (passes(events, e)) setArt(e.to, ART(e.c + e.t), 'born'); else renderCell(e.to, 'born');
          burst(e.to, Math.min(7, e.t + e.chain), e.g ? 'gold' : e.c, 0.8 + e.chain * 0.12); nudge(e.to, e.t); feedFactory(e.c, e.t);
          sfx('merge', { tier: Math.min(7, e.t + 1), combo: Math.min(e.chain, 4), c: e.c }); buzz('big'); tel.count('merge'); break;
        }
        if (e.robot) {
          await wait(120); const from = cellPt(e.from), to = cellPt(e.to);
          setArt(e.from, null); robotArm(to);
          await flyImg(ART(e.c + (e.t - 1)), from, to, { size: from.w, dur: 260, arc: -from.w * 0.5 });
          setArt(e.to, ART(e.c + e.t), 'born'); renderCell(e.to); burst(e.to, e.t, e.g ? 'gold' : e.c, 0.7); sfx('robot', { tier: e.t }); buzz('tap'); tel.count('robot');
          if (e.t >= 3 && C.hasBot(state, 'sorter')) botAct('sorter', { gap: 2500 }); // only the Sorter tidies up to level 3
          react('robot');
          break;
        }
        if (!viaDrag) { const from = cellPt(e.from), to = cellPt(e.to); setArt(e.from, null); await flyImg(ART(e.c + (e.t - 1)), from, to, { size: from.w * 1.05, dur: 170, arc: -from.w * 0.4 }); }
        setArt(e.from, null); setArt(e.to, ART(e.c + e.t), 'born'); if (!passes(events, e)) renderCell(e.to);
        if (e.t >= 5 && !passes(events, e)) bigMerge(e); else burst(e.to, e.t, e.g ? 'gold' : e.c);
        nudge(e.to, e.t); feedFactory(e.c, e.t);
        if (e.t >= 4) mascot('happy');
        const now = performance.now(); combo = now - lastMerge < 2200 ? combo + 1 : 0; lastMerge = now;
        sfx('merge', { tier: e.t, combo: Math.min(combo, 4), c: e.c }); buzz(e.t >= 4 ? 'big' : 'merge');
        if (combo >= 1 && !state.en?.includes('c')) comboFx(e.to);
        tel.first('merge'); tel.count('merge'); if (e.t >= 4) tel.log('merge', { c: e.c, t: e.t });
        break;
      }
      case 'revealed': reveal(e.at, e); break;
      case 'cracked': setArt(e.at, boxArt(state.cells[e.at] || {}), 'squash'); cells[e.at].classList.remove('iron'); sfx('crack'); chips(e.at, '#5b6670'); break;
      case 'discovered': { const { c, t, coins, at } = e; setTimeout(() => discover(c, t, coins, false, at), 380); break; }
      case 'goldFound': {
        const { c, t } = e;
        if (e.big) setTimeout(() => discover(c, t, 0, true), 420);
        else { burst(e.at, t, 'gold', 0.8); plus(`★ Golden ${C.itemName(c, t)}`, cellPt(e.at), 'gift goldTxt'); sfx('gold'); tel.log('goldFound', { c, t }); }
        if (C.hasBot(state, 'lucky')) botAct('lucky', { gap: 0, say: 'Lucky!' });
        break;
      }
      case 'gift': await giftDrop(e); break;
      case 'bonusPart': {
        await wait(250); const from = cellPt(e.from), to = cellPt(e.to); setArt(e.to, null);
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: 380, arc: -from.w, spin: 180 });
        setArt(e.to, ART(e.c + e.t), 'born'); burst(e.to, 2, e.c, 0.6); plus('Bonus!', to, 'gift'); sfx('bonus'); break;
      }
      case 'fed': {
        if (e.robot && CREW) { renderCell(e.from); sfx('feed'); renderCell(e.at, 'squash'); break; }
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.from, null);
        if (e.robot) { await wait(150); botAct('crane', { gap: 4000 }); robotArm(from); }
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: viaDrag ? 120 : e.robot ? 380 : 260, arc: -from.w * (e.robot ? 1.1 : 0.6), scaleTo: 0.35 });
        sfx('feed'); buzz('tap'); renderCell(e.at, 'squash'); tel.first('feed');
        if (e.robot) plus('Loader', to, 'gift perkTxt');
        break;
      }
      case 'invested': {
        // the part goes back into its machine for good: the machine learns something new
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.from, null); renderCell(e.from);
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: viaDrag ? 160 : 340, arc: -from.w * 0.9, scaleTo: 0.3, spin: 200 });
        await transformFx(e.at); burst(e.at, 8, e.g ? 'gold' : e.c, 1.4); shakeScreen(3); sfx('upgrade'); sfx('bigmerge', { tier: 5 }); buzz('milestone');
        plus(`${e.name}!`, { x: to.x, y: to.y - to.w * 0.55 }, 'big upTxt');
        const x = state.cells[e.at];
        setTimeout(() => toast(`<img src="${artOf(x)}" alt=""><span><small>${nameOf(x).toUpperCase()} · LEVEL ${e.lv}</small>${e.name}: ${C.v1(state) ? C.machineDoes(state, x) : e.does}</span>`, 3000), 500);
        tel.moment('invest', { c: e.c, lv: e.lv }); tel.count('invest'); mascot('happy');
        break;
      }
      case 'unlocked': renderCell(e.at, 'born'); burst(e.at, 4, 'gear'); sfx('upgrade'); await wait(160); break;
      case 'pressed': {
        await wait(160); renderCell(e.at, 'squash'); sfx('press', { tier: e.t });
        const from = cellPt(e.at), to = cellPt(e.to); setArt(e.to, null);
        await flyImg(ART('toy' + e.t), from, to, { size: from.w * 1.1, dur: 420, arc: -from.w * 1.3, spin: 360 });
        setArt(e.to, ART('toy' + e.t), 'born'); renderCell(e.to); burst(e.to, e.t + 1, e.g ? 'gold' : 'toy'); buzz('big'); tel.first('toy'); tel.count('toy');
        react('toyshop', ART('toy' + e.t)); if (e.g) sfx('gold');
        break;
      }
      case 'opened': {
        // the crate wobbles, the lid pops, then the part jumps out
        cells[e.at].classList.add('opening'); sfx('gift'); await wait(260); cells[e.at].classList.remove('opening');
        setArt(e.at, ART(e.c + e.t), 'born'); renderCell(e.at); burst(e.at, e.t + 1, e.g ? 'gold' : e.c, 1.1); buzz('big'); chips(e.at, e.g ? '#ffd34d' : '#4cbf5a');
        tel.moment('opened', { c: e.c, t: e.t, g: e.g ? 1 : 0 }); break;
      }
      case 'moved': case 'swapped': renderCell(e.from); renderCell(e.to, 'land'); sfx('click'); break;
      case 'slotted': {
        if (events.some(q => q.wake)) { setArt(e.from, null); sfx('feed'); break; }
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.from, null); cells[e.from].classList.remove('gold');
        await flyImg(ART(e.c + e.t), from, to, { size: from.w, dur: viaDrag ? 140 : 300, arc: -from.w * 0.7, scaleTo: 0.4 });
        renderCell(e.at, 'squash'); burst(e.at, 3, e.g ? 'gold' : e.c, 0.7); sfx('feed'); buzz('tap'); tel.first('slot'); tel.count('slot');
        plus(`${e.n}/${e.of}`, to, e.g ? 'gift goldTxt' : 'gift');
        break;
      }
      case 'assembled': if (!e.wake) await assembly(e); break;
      case 'levelUp': levelUp(e.level); break;
      case 'levelPart': levelPartFx(e); break;
      case 'tool': await toolDrop(e); break;
      case 'capsule': cells[e.at].classList.add('opening'); sfx('gift'); await wait(240); cells[e.at].classList.remove('opening'); renderCell(e.at); chips(e.at, '#e8443a'); tel.moment('capsule'); break;
      case 'wrenched': {
        const from = cellPt(e.from), to = cellPt(e.to); setArt(e.from, null); renderCell(e.from);
        await flyImg(ART('mach-wrench'), from, to, { size: from.w, dur: 300, arc: -from.w, spin: 300 });
        setArt(e.to, ART(e.c + e.t), 'born'); renderCell(e.to); burst(e.to, e.t + 1, e.g ? 'gold' : e.c); sfx('upgrade'); plus('Level up!', to, 'gift'); tel.moment('wrench', { c: e.c, t: e.t }); break;
      }
      case 'upgraded': renderCell(e.at, 'born'); burst(e.at, 4, 'gear'); sfx('upgrade'); await wait(160); break;
      case 'selfLoaded': await restockFx(e); break;
      case 'fueled': {
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.from, null); renderCell(e.from);
        await flyImg(ART('power' + e.t), from, to, { size: from.w, dur: viaDrag ? 150 : 320, arc: -from.w * 0.8, scaleTo: 0.3 });
        renderCell(e.at, 'squash'); fillFx(e.at); spark(to); sfx('feed'); buzz('tap'); genTag(e.at);
        plus(`+${e.add} pair${e.add > 1 ? 's' : ''}`, { x: to.x, y: to.y - to.w * 0.5 }, 'gift fuelTxt'); tel.count('fuel');
        if (!state.stats.fuelTip && !coachOn()) { state.stats.fuelTip = 1; setTimeout(() => toast(`<img src="${ART('power2')}" alt=""><span><small>POWER IS FUEL</small>Batteries refill metal and wood machines</span>`, 3200), 500); }
        break;
      }
      case 'packed': {
        const from = cellPt(e.from), to = cellPt(e.at); setArt(e.at, null);
        await flyImg(ART(BOX_ART[e.c]), from, to, { size: from.w, dur: 420, arc: -from.w * 1.2, spin: 0 });
        renderCell(e.at, 'land'); chips(e.at, '#b9884c'); sfx('gift'); plus('Packed!', { x: to.x, y: to.y - to.w * 0.5 }, 'gift');
        if (!state.stats.packTip && !coachOn()) { state.stats.packTip = 1; setTimeout(() => toast(`<img src="${ART(BOX_ART[e.c])}" alt=""><span><small>SEALED CRATE</small>Merge next to it to open: a level ${e.t} part inside</span>`, 3200), 500); }
        break;
      }
      case 'grid': {
        const from = cellPt(e.from), to = cellPt(e.at); genTag(e.from);
        if (!reduced) bolt(from, to); spark(to); sfx('upgrade'); plus('Power Grid +1', { x: to.x, y: to.y - to.w * 0.6 }, 'gift fuelTxt');
        break;
      }
      case 'fetched': {
        // the Clockwork Pup runs off the island with a part in its mouth
        const to = cellPt(e.to), a = appRect(), m = mascotEl.getBoundingClientRect(); setArt(e.to, null);
        const home = { x: m.left - a.left + m.width / 2, y: m.top - a.top + m.height / 2 }, road = stagePoint('road1');
        if (!reduced && mascotEl.classList.contains('alive')) {
          mascotEl.style.visibility = 'hidden'; sfx('bark');
          await flyImg(ART('bot-pup'), home, road, { size: m.width, dur: 430, arc: -90 });
          await flyImg(ART(e.c + e.t), road, to, { size: to.w, dur: 520, arc: -70 });
          flyImg(ART('bot-pup'), road, home, { size: m.width, dur: 480, arc: -60 }).then(() => { mascotEl.style.visibility = ''; mascot('happy'); });
        } else await flyImg(ART(e.c + e.t), { x: to.x, y: -30 }, to, { size: to.w, dur: 620, arc: -90 });
        setArt(e.to, ART(e.c + e.t), 'land'); renderCell(e.to); burst(e.to, 2, e.c, 0.6); plus('Fetch!', to, 'gift'); sfx('bonus'); tel.count('fetch'); break;
      }
      case 'choose': askFocus(); break;
      // v0.15: a machine that could not land on a full board arrives as soon as a cell is free
      case 'benchArrived': case 'placed': if (e.late) { renderCell(e.at, 'born'); burst(e.at, 5, 'power'); sfx('clamp'); plus(e.type === 'benchArrived' ? 'Workbench!' : 'Toy Press!', cellPt(e.at), 'gift'); } break;
    }
  }
  renderBoard();
  if (events.some(e => e.type === 'newOrder')) syncVehicles();
}
function comboFx(i) {
  const n = combo + 1;
  plus(`Combo ×${n}`, cellPt(i), 'combo c' + Math.min(n, 5)); sfx('combo', { n });

}
function robotArm(to) {
  if (reduced) return;
  const a = add('arm', to.x, to.y - to.w * 0.55); a.innerHTML = `<img src="${ART('mach-arm')}" alt="">`;
  a.animate([{ opacity: 0, transform: 'translate(-50%,-80%) rotate(-25deg) scale(.6)' }, { opacity: 1, transform: 'translate(-50%,-60%) rotate(8deg) scale(1)', offset: 0.35 }, { opacity: 1, transform: 'translate(-50%,-55%) rotate(0) scale(1)', offset: 0.7 }, { opacity: 0, transform: 'translate(-50%,-90%) rotate(-10deg) scale(.7)' }], { duration: 620, easing: 'ease-out' }).onfinish = () => a.remove();
}
function chips(i, color) {
  if (reduced) return; const { x, y, w } = cellPt(i);
  for (let k = 0; k < 5; k++) { const b = add('boxBits', x, y, { width: w * 0.34 + 'px', height: w * 0.34 + 'px', background: k % 2 ? color : '#c99a5f', borderRadius: '4px' }); const a = -Math.PI / 2 + (k - 2) * 0.6;
    b.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * w * 0.95 - w * 0.17}px, ${Math.sin(a) * w * 0.9 + w * 0.7}px) rotate(${(k - 2) * 160}deg)`, opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.6,.4,1)' }).onfinish = () => b.remove(); }
}
function reveal(i, e) {
  chips(i, '#b9884c');
  setTimeout(() => { setArt(i, ART(e.c + e.t), 'born'); cells[i].classList.remove('box', 'iron'); burst(i, e.t, e.c, 0.6); sfx('reveal'); }, 90);
  tel.log('reveal');
}

// ---------------------------------------------------------------- actions
function doDrop(from, to, viaDrag) {
  if (state.cells[to]?.k === 'lot') { if (C.lotSlot(state, state.cells[from]) >= 0) { lotDrop(from, to); return true; } sfx('error'); shake(to); renderCell(from); lotWrongTip(to); return false; }
  if (guardMerge(from, to)) return false;
  const r = C.drop(state, from, to);
  if (!r.ok) {
    if (r.reason === 'boxed' || r.reason === 'max') { sfx('error'); shake(to); }
    if (r.reason === 'wrong') { sfx('error'); shake(to); pressTip(); }
    if (r.reason === 'wrong_bench') { sfx('error'); shake(to); toast(`<img src="${ART('mach-bench')}" alt=""><span><small>WORKBENCH</small>Tap it to see the parts it needs</span>`); }
    if (r.reason === 'loaded') { sfx('error'); shake(to); toast(`<img src="${ART(state.powered ? 'mach-press2' : 'mach-press')}" alt=""><span>Now add the other part</span>`); }
    if (r.reason === 'wrong_part' || r.reason === 'locked' || r.reason === 'maxed') { sfx('error'); shake(to); upgInfo(to); }
    if (r.reason === 'full_batch') { sfx('error'); shake(to); toast(`<img src="${artOf(state.cells[to])}" alt=""><span><small>BATCH IS FULL</small>Fuel it once it runs low</span>`); }
    renderCell(from); return false;
  }
  apply(r); clearHint();
  if (crew) for (const e of r.events) { if (e.type === 'moved' || e.type === 'swapped') { crew.keep(e.to, 25); if (e.type === 'swapped') crew.keep(e.from, 25); } if (e.type === 'merged') crew.keep(e.to, 6); }
  play(r.events, { viaDrag }).then(() => { idle(); });
  return true;
}
function pressTip() { toast(`<img src="${ART('gear2')}" alt=""><b class="plus">+</b><img src="${ART('crate2')}" alt=""><span>make a toy</span>`, 2400); }
function shake(i) { const d = cells[i]; d.classList.remove('full'); void d.offsetWidth; d.classList.add('full'); }
function doSpawn(i) {
  const img = cells[i].querySelector('.pc'); if (img) { img.classList.remove('squash'); void img.offsetWidth; img.classList.add('squash'); }
  if (state.cells[i]?.n <= 0 && !(state.cells[i]?.h > 0)) return doRefill(i);
  const r = C.spawn(state, i);
  if (!r.ok) {
    sfx('error'); buzz('error'); shake(i); tel.count('blocked_' + r.reason);
    toast(`<img src="${ART('world-mystery')}" alt=""><span>Board full: merge, sell or recycle</span>`);
    return;
  }
  apply(r); if (crew) for (const e of r.events) if (e.type === 'spawned') crew.keep(e.to, 5);
  buzz('tap'); tel.first('spawn'); tel.count('tap'); genTag(i);
  play(r.events).then(idle);
}
// An empty hopper: one tap refills the whole batch (coins fly into the machine), or free when you are stuck.
function doRefill(i) {
  const r = C.refill(state, i);
  if (!r.ok) {
    sfx('error'); buzz('error'); shake(i); tel.count('blocked_refill');
    const need = C.refillCost(state, i) - state.coins;
    const fuelAt = C.bestFuel(state, i);
    if (fuelAt >= 0) { toast(`<img src="${ART(state.cells[fuelAt].c + state.cells[fuelAt].t)}" alt=""><span><small>${need} MORE COIN${need > 1 ? 'S' : ''}, OR FUEL IT</small>Drop ${an(C.itemName('power', state.cells[fuelAt].t))} on it: +${C.FUEL(state.cells[fuelAt].t)} pairs</span>`, 3200); hintFuel(fuelAt, i); return; }
    toast(`<img src="${ART('world-coin')}" alt=""><span><small>${need} MORE COIN${need > 1 ? 'S' : ''} TO REFILL</small>${state.orders.some(o => C.ready(state, o)) ? 'Sell a ready order' : 'Sell a part to a truck'}</span>`, 2600);
    return;
  }
  apply(r); clearHint(); const e = r.events[0], at = cellPt(i);
  tel.count(e.free ? 'rescue' : 'refill'); tel.log('refill', { cost: e.cost, free: e.free ? 1 : 0 });
  if (e.cost) {
    plus(`−${e.cost}`, { x: at.x, y: at.y - at.w * 0.3 }, 'cost'); countCoins(); bump($('coinPill')); $('coinPill').classList.add('spend'); setTimeout(() => $('coinPill').classList.remove('spend'), 400);
    if (!reduced) flyImg(ART('world-coin'), centerOf($('coinPill')), at, { size: 26, dur: 320, arc: -30, scaleTo: 0.5 });
  } else {
    plus('Free refill', { x: at.x, y: at.y - at.w * 0.5 }, 'gift');
    if (!coachOn() && !state.tut.met.rescueTip) { state.tut.met.rescueTip = 1; save(); toast(`<img src="${ART('world-coin')}" alt=""><span><small>SHORT OF COINS? NEVER STUCK</small>A small batch, free. Sell to trucks for full ones</span>`, 3600); }
  }
  renderCell(i, 'squash'); fillFx(i); sfx('upgrade'); buzz('tap'); renderHud(true); markWants(); idle();
}
// What this machine wants next, and what it will learn (tap the badge, or drop a part that does not fit)
function upgInfo(i) {
  const x = state.cells[i]; if (x?.k !== 'gen') return;
  const need = C.upgradeNeed(state, i);
  if (!need) return toast(`<img src="${artOf(x)}" alt=""><span><small>${nameOf(x).toUpperCase()} · LEVEL ${x.lv}</small>${C.v1(state) ? C.machineDoes(state, x) + (x.lv === 3 ? '. Level 4 comes with the Machine Shop' : '') : x.lv >= 4 ? C.machineInfo(x).does : 'The Machine Shop teaches it a trade'}</span>`, 2600);
  const nx = C.MACHINES[x.g][need.lv], price = Math.round(C.worth(need.c, need.t));
  toast(`<img src="${ART(need.c + need.t)}" alt=""><span><small>DROP ${an(C.itemName(need.c, need.t)).toUpperCase()} HERE · OR SELL IT FOR ~${price}</small>${nx.name}: ${C.v1(state) ? C.machineDoes(state, x, need.lv) : nx.does}</span>`, 3400);
}
function doOpen(i) { const r = C.open(state, i); if (!r.ok) return; apply(r); play(r.events).then(idle); }
let delivering = false;
async function tryDeliver(slot, { tap = false } = {}) {
  if (delivering) return;
  const o = state.orders.find(x => x.slot === slot); if (!o) return;
  const v = vehicles.get(slot), b = v?._b; if (!b) return;
  const r = C.deliver(state, o.id);
  // v0.18: tapping a truck that is not ready simply shows what it needs (no error: looking is not a mistake)
  if (!r.ok && tap) { sfx('select'); openTask(T.orderKey(state, slot)); return; }
  if (!r.ok) { setTimeout(() => openTask(T.orderKey(state, slot)), 320); sfx('error'); b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(0)' }], { duration: 300 }); b.querySelectorAll('.need:not(.have) img').forEach(im => im.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], { duration: 320 })); return; }
  delivering = true; unlockAudio(); clearHint();
  const ev = r.events.find(e => e.type === 'delivered'), target = centerOf(b), vip = !!o.special;
  await Promise.all([...ev.cells.map((i, k) => { const from = cellPt(i), x = state.cells[i]; setArt(i, null); cells[i].classList.remove('want'); return flyImg(ART(x.c + x.t), from, target, { size: from.w, dur: 520, arc: -80, scaleTo: 0.5, delay: k * 90 }); }), ...(ev.keys || []).map((k, n) => flyImg(ART(k), storePt(), target, { size: storePt().w, dur: 560, arc: -90, scaleTo: 0.5, delay: n * 90 }))]);
  apply(r); renderBoard();
  sfx(vip ? 'vip' : 'ship'); buzz('big'); tel.first('deliver'); tel.count('deliver'); tel.order('done', orderAge.get(o.id) || 0);
  if (vip) { tel.moment('special', { id: o.special }); confetti(target.x, target.y, 34); plus(`${o.name} shipped!`, { x: target.x, y: target.y - 30 }, 'big vipText'); }
  plus(`+${o.reward}` + (ev.bonus ? ` <b class="goldTxt">+${ev.bonus}</b>` : '') + (ev.perk ? ` <b class="perkTxt">+${ev.perk}</b>` : ''), target);
  if (ev.bonus) { sfx('gold'); tel.log('goldDelivered', { bonus: ev.bonus }); }
  if (ev.perk && !CREW && C.hasBot(state, 'courier')) courierRun(target, ev.perk);
  for (const m of r.events.filter(e => e.type === 'matReward')) {
    const to = m.at >= 0 ? cellPt(m.at) : storePt();
    flyImg(ART(m.c + m.t), target, to, { size: to.w, dur: 650, arc: -110 }).then(() => { if (m.at >= 0) { renderCell(m.at, 'born'); chips(m.at, '#4cbf5a'); } });
    plus(`+ ${C.itemName(m.c, m.t)}`, { x: target.x, y: target.y - 40 }, 'gift perkTxt'); tel.count('matReward');
    if (!state.tut.met.matOrder) { state.tut.met.matOrder = 1; save(); toast(`<img src="${ART(m.c + m.t)}" alt=""><span><small>SUPPLY ORDER</small>Paid in coins and a building part</span>`, 3200); }
  }
  coinRain(target, Math.min(12, 3 + Math.floor((o.reward + ev.bonus + (ev.perk || 0)) / 8)));
  react('warehouse', ART('crate3'));
  await loadTruck(v, target, ev.cells.length);
  mascot('happy');
  await leave(slot);
  for (const e of r.events) {
    if (e.type === 'levelUp') levelUp(e.level);
    if (e.type === 'levelPart') levelPartFx(e);
    if (e.type === 'caseArrived' || e.type === 'spill') play([e]);
    if (e.type === 'gift') { await wait(500); await giftDrop(e); }
    if (e.type === 'tool') { await wait(400); await toolDrop(e); }
  }
  // after the sale the factory works on: Self-Loading machines refill, the Pup runs a machine
  const after = r.events.slice(r.events.findIndex(e => e.type === 'selfLoaded' || e.by === 'pup')).filter(e => !['levelUp', 'gift', 'tool', 'delivered'].includes(e.type));
  if (r.events.some(e => e.type === 'selfLoaded' || e.by === 'pup')) play(after);
  renderHud(true);
  setTimeout(() => { syncVehicles(); delivering = false; idle(); }, 200);
}
// A Self-Loading machine refills after a sale: its robot arm loads the hopper.
async function restockFx(e) {
  const to = cellPt(e.at);
  robotArm(to); await wait(reduced ? 0 : 260);
  renderCell(e.at, 'squash'); fillFx(e.at); sfx('click');
  plus('Self-loaded', { x: to.x, y: to.y - to.w * 0.5 }, 'gift perkTxt');
  tel.count(e.type);
}
// A machine learns its next level: it drops into its new body with a flash and a dust ring.
async function transformFx(i) {
  const d = cells[i]; d.classList.remove('transform'); void d.offsetWidth; d.classList.add('transform');
  if (!reduced) await wait(170); renderCell(i, 'born'); genTag(i);
  const p = cellPt(i), ring = document.createElement('i'); ring.className = 'dustRing'; ring.style.left = p.x + 'px'; ring.style.top = p.y + 'px'; ring.style.width = ring.style.height = p.w * 1.6 + 'px'; fx.appendChild(ring); setTimeout(() => ring.remove(), 700);
  setTimeout(() => d.classList.remove('transform'), 700);
}
// small electric spark at a point, and a bolt between two points (Power Grid, fuel)
function spark(p) { if (reduced) return; for (let k = 0; k < 6; k++) { const s = document.createElement('i'); s.className = 'spark'; const a = k / 6 * Math.PI * 2 + Math.random(); s.style.left = p.x + 'px'; s.style.top = p.y + 'px'; s.style.setProperty('--dx', Math.cos(a) * p.w * 0.5 + 'px'); s.style.setProperty('--dy', Math.sin(a) * p.w * 0.5 + 'px'); fx.appendChild(s); setTimeout(() => s.remove(), 500); } }
function bolt(a, b) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'bolt'); svg.setAttribute('width', app.clientWidth); svg.setAttribute('height', app.clientHeight);
  const n = 7, pts = []; for (let k = 0; k <= n; k++) { const t = k / n, j = k && k < n ? (Math.random() - 0.5) * 18 : 0; pts.push([a.x + (b.x - a.x) * t + j, a.y + (b.y - a.y) * t + j]); }
  svg.innerHTML = `<polyline points="${pts.map(p => p.join(',')).join(' ')}" />`; fx.appendChild(svg); setTimeout(() => svg.remove(), 380);
}
// point at a power part and the machine it could refuel
function hintFuel(f, g) { cells[f].classList.add('pair'); cells[g].classList.add('pair'); setTimeout(() => { cells[f].classList.remove('pair'); cells[g].classList.remove('pair'); }, 1800); }
// The Clockwork Pup, the Runner: it hops over to a machine and works it for you.
async function pupRun(at) {
  const to = cellPt(at);
  if (!reduced && mascotEl.classList.contains('alive')) {
    const a = appRect(), m = mascotEl.getBoundingClientRect(), home = { x: m.left - a.left + m.width / 2, y: m.top - a.top + m.height / 2 };
    mascotEl.style.visibility = 'hidden'; sfx('bark');
    await flyImg(ART('bot-pup'), home, { x: to.x, y: to.y - to.w * 0.4 }, { size: m.width, dur: 420, arc: -80 });
    flyImg(ART('bot-pup'), { x: to.x, y: to.y - to.w * 0.4 }, home, { size: m.width, dur: 460, delay: 200, arc: -60 }).then(() => { mascotEl.style.visibility = ''; mascot('happy'); });
  }
  renderCell(at, 'squash'); plus('Runner', { x: to.x, y: to.y - to.w * 0.5 }, 'gift perkTxt'); tel.count('pupRun');
}
const fillFx = i => { const h = cells[i].querySelector('.hop'); if (!h || reduced) return; h.classList.remove('fill'); void h.offsetWidth; h.classList.add('fill'); };
function doRecycle(i) {
  const x = state.cells[i]; const r = C.recycle(state, i); if (!r.ok) return;
  const from = cellPt(i), to = centerOf($('bin'));
  apply(r); renderCell(i); plus(`+${r.events[0].coins}`, { x: to.x, y: to.y - to.w * 0.6 });
  flyImg(artOf(x), from, to, { size: from.w, dur: 380, arc: -40, scaleTo: 0.3 }).then(() => { sfx('coin'); countCoins(); renderHud(true); markWants(); });
}

// Building: hammers, dust, the building drops into place, then its gift lands on the board.
let building = false;
async function doBuild() {
  if (haulP) await haulP;
  const p = C.nextProject(state); if (!p || building) return;
  const r = C.build(state);
  if (!r.ok) {
    sfx('error'); if (signEl) { signEl.classList.remove('nope'); void signEl.offsetWidth; signEl.classList.add('nope'); }
    if (r.reason === 'parts') setTimeout(() => openTask(T.siteKey(state)), 260);
    return;
  }
  building = true; unlockAudio(); clearHint();
  // v0.13: the parts fly off the board to the building site
  const sup = r.events.find(e => e.type === 'supplied') || { parts: [], left: 0 }, li = C.lotAt(state), dest = li >= 0 ? cellPt(li) : signEl ? centerOf(signEl) : stagePoint('site-' + sid(p));
  apply(r); tel.count('supplied');
  await Promise.all(sup.parts.map((q, n) => { const from = q.at >= 0 ? cellPt(q.at) : storePt(); if (q.at >= 0) renderCell(q.at); return flyImg(ART(q.c + q.t), from, dest, { size: from.w, dur: 520, arc: -90, delay: n * 90, scaleTo: 0.5 }); }));
  return afterSupply(p, r, sup);
}
// v0.26: one part dragged onto the building site tile goes in
async function lotDrop(from, to) {
  if (haulP) await haulP;
  // a quick second drop waits for the first part's animation instead of bouncing back
  for (let k = 0; building && k < 60; k++) await new Promise(res => setTimeout(res, 50));
  const p = C.nextProject(state); if (!p || building) { renderCell(from); return; }
  const r = C.deliverLot(state, from); if (!r.ok) { sfx('error'); shake(to); renderCell(from); return; }
  building = true; unlockAudio(); clearHint();
  const sup = r.events.find(e => e.type === 'supplied');
  apply(r); tel.count('lotDrop'); renderCell(from); renderCell(to, 'squash'); burst(to, 3, sup.parts[0].c, 0.9);
  return afterSupply(p, r, sup);
}
async function siteDrop(from, freight = false) {
  if (haulP) await haulP;
  for (let k = 0; building && k < 60; k++) await new Promise(res => setTimeout(res, 50));
  const p = C.nextProject(state); if (!p || building) { renderCell(from); return; }
  const r = freight ? C.loadFreight(state, [from]) : C.deliverLot(state, from); if (!r.ok) { sfx('error'); renderCell(from); return; }
  building = true; unlockAudio(); clearHint(); apply(r); tel.count('siteDrop'); renderCell(from);
  return afterSupply(p, r, r.events.find(e => e.type === 'supplied'));
}
function lotWrongTip(i) {
  const con = C.contract(state).filter(n => !n.done);
  toast(`<span class="arow">${con.map(n => `<img src="${ART(n.c + n.t)}" alt="">`).join('')}</span><span><small>THIS BUILDING TAKES</small>${con.map(n => C.itemName(n.c, n.t)).join(', ')}</span>`, 2600);
}
async function afterSupply(p, r, sup) {
  sfx('clamp'); renderHud(true); signEl?.remove(); signEl = null; renderFactory();
  if (p.dist) { // a district job or a landmark: the big moments come by themselves (runMoments)
    const at = signEl ? centerOf(signEl) : centerOf($('goal')); building = false; if (sup.freight) sfx('ship');
    if (sup.left > 0) plus(`${sup.left} more part${sup.left > 1 ? 's' : ''}`, at, 'gift'); renderBoard(); renderIsland(); renderHud(true); idle(); return;
  }
  if (p.n) return launchDone(p, r, sup);
  const rs = r.events.find(e => e.type === 'rocketStage');
  if (rs) return rocketStageDone(p, r, rs);
  const framed = r.events.some(e => e.type === 'framed'), built = r.events.some(e => e.type === 'built');
  if (framed) await doFrame(p, r, built);
  if (built) await finishBuild(p, r);
  if (!built) { if (!framed) { const at = stagePoint('site-' + p.id); hammer(at); sfx('rise'); dust(at, 6); const li = C.lotAt(state); plus(`${sup.left} more part${sup.left > 1 ? 's' : ''}`, li >= 0 ? cellPt(li) : at, 'gift'); } building = false; renderBoard(); renderIsland(); idle(); }
  const lv = r.events.filter(e => e.type === 'levelUp' || e.type === 'levelPart' || (e.type === 'gift' && e.why === 'level')); if (lv.length) play(lv);
}
async function finishBuild(p, r) {
  tel.moment('build', { id: p.id }); tel.first('build_' + p.id);
  sfx('build'); buzz('build');
  // the street zooms in on the lot, so the new building goes up big in front of you
  peekAt = ANCHORS['site-' + p.id][0]; peek(true, 4600); await wait(reduced ? 0 : 400);
  const site = stagePoint('site-' + p.id), top = stagePoint(p.id + '-top');
  dust(site, 9);
  await wait(500); dust(site, 7); await wait(450);
  layer('plot-' + p.id, false);
  const im = layer('bld-' + p.id, true);
  if (!reduced && im.classList.contains('rising')) { im.style.clipPath = 'inset(0% 0 0 0)'; sfx('frame'); await wait(800); dust(site, 8); }
  im.classList.remove('rising'); im.style.clipPath = ''; layer('frame-' + p.id, false);
  if (!reduced) { const [ox, oy] = ANCHORS['site-' + p.id]; im.style.transformOrigin = `${ox}% ${oy}%`; im.animate([{ transform: 'translateY(-14%) scale(1, 1.1)', opacity: 0 }, { transform: 'translateY(0) scale(1.06, .9)', opacity: 1, offset: 0.55 }, { transform: 'scale(.97, 1.04)', offset: 0.78 }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.3,0,.4,1)' }); }
  await wait(380); dust(site, 12); shakeScreen(3); confetti(top.x, top.y, 28);
  renderLife();
  banner(p);
  await wait(700);
  // back to the board before the new machines fly onto it
  if (peeking) { peek(false); await wait(reduced ? 0 : 360); }
  for (const e of r.events) {
    if (e.type === 'placed' && e.why !== 'sawmill') { const to = cellPt(e.at); await flyImg(artOf(e.x), top, to, { size: to.w * 1.3, dur: 700, arc: -120, scaleTo: 0.8 }); renderCell(e.at, 'land'); burst(e.at, 3, e.x.c || 'gear', 0.8); sfx('click'); await wait(120); }
    if (e.type === 'powered') { renderCell(e.at, 'born'); burst(e.at, 5, 'power'); sfx('upgrade'); await wait(200); }
    if (e.type === 'upgraded') { renderCell(e.at, 'born'); burst(e.at, 4, 'gear'); sfx('upgrade'); await wait(160); }
    if (e.type === 'robotArrived') { const at = stagePoint('robot-top'); plus(`${e.name} joins the line`, at, 'gift perkTxt'); sfx('servo'); tel.moment('robotArrived'); }
    if (e.type === 'benchArrived') { renderCell(e.at, 'born'); burst(e.at, 5, 'power'); sfx('clamp'); tel.moment('benchArrived', { firstBot: state.firstBot }); }
  }
  renderBoard(); layout(); // the camera moves on to the next lot
  await syncVehicles();
  building = false;
  if (p.id === 'toyshop' && !coachOn() && !ENQ.includes('b')) setTimeout(pressTip, 400);
  if (p.id === 'rocket') finale();
  if (['robot', 'machine'].includes(p.id) && !calm()) setTimeout(() => stageCard(C.stageOf(state)), 700);
  if (r.events.some(e => e.type === 'choose')) setTimeout(askFocus, 600);
  if (r.events.some(e => e.type === 'benchArrived') && ENQ.includes('b')) setTimeout(() => { if (C.botChoice(state)) openChoice(); }, 1400);
  else if (r.events.some(e => e.type === 'benchArrived') && !coachOn()) setTimeout(() => openBlueprint(true), 900);
  renderIsland(); idle();
}
// Step one of a building: the crew pours a slab and raises scaffolding, then leaves a gift.
async function doFrame(p, r, more = false) {
  tel.moment('frame', { id: p.id }); tel.first('frame_' + p.id);
  sfx('frame'); buzz('build');
  peekAt = ANCHORS['site-' + p.id][0]; peek(true, 3000); await wait(reduced ? 0 : 400);
  const site = stagePoint('site-' + p.id);
  dust(site, 8); await wait(380);
  layer('plot-' + p.id, false);
  const im = layer('frame-' + p.id, true);
  if (!reduced) { const [ox, oy] = ANCHORS['site-' + p.id]; im.style.transformOrigin = `${ox}% ${oy}%`; im.animate([{ transform: 'scale(1, .2)', opacity: 0 }, { transform: 'scale(1, 1.08)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.3,0,.4,1)' }); }
  await wait(300); dust(site, 6); hammer(stagePoint('frame-' + p.id));
  plus('Construction started!', { x: site.x, y: site.y - site.w * 0.6 }, 'gift');
  await wait(reduced ? 0 : 500); if (peeking) { peek(false); await wait(reduced ? 0 : 360); }
  for (const e of r.events) if (e.type === 'gift' && e.why === 'frame') { await wait(250); await giftDrop(e); }
  for (const e of r.events) if (e.type === 'placed' && e.why === 'sawmill') { // the workshop needs wood: the Sawmill flies in from the lot
    await wait(200); const to = cellPt(e.at); await flyImg(artOf(e.x), site, to, { size: to.w * 1.3, dur: 700, arc: -120, scaleTo: 0.8 });
    renderCell(e.at, 'land'); burst(e.at, 3, 'crate', 0.8); sfx('click'); plus(`New: ${nameOf(e.x)}`, to, 'gift'); }
  if (r.events.some(e => e.type === 'newOrder') && !more) syncVehicles();
  if (more) { await wait(reduced ? 0 : 300); return; }
  building = false; renderBoard(); renderIsland(); idle();
}
function hammer(at) {
  if (reduced) return;
  for (let k = 0; k < 3; k++) setTimeout(() => { for (let j = 0; j < 5; j++) { const s = add('spark', at.x + (Math.random() - 0.5) * at.w, at.y, { background: '#ffd34d', width: '6px', height: '6px' }); const a = -Math.PI / 2 + (Math.random() - 0.5) * 2; s.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * 30}px, ${Math.sin(a) * 30 + 10}px)`, opacity: 0 }], { duration: 420 }).onfinish = () => s.remove(); } }, k * 260);
}
function dust(at, n) {
  if (reduced) return;
  for (let k = 0; k < n; k++) { const d = add('dust', at.x + (Math.random() - 0.5) * at.w * 3, at.y + (Math.random() - 0.3) * at.w); const s = 0.6 + Math.random();
    d.animate([{ transform: `translate(-50%,-50%) scale(${s * 0.4})`, opacity: 0.9 }, { transform: `translate(calc(-50% + ${(Math.random() - 0.5) * 60}px), calc(-50% - ${20 + Math.random() * 30}px)) scale(${s * 1.6})`, opacity: 0 }], { duration: 900 + Math.random() * 400, easing: 'ease-out' }).onfinish = () => d.remove(); }
}
function banner(p) {
  const b = document.createElement('div'); b.className = 'banner';
  b.innerHTML = `<img src="${ART(C.projectIcon(p))}" alt=""><div><b>${p.name}</b><span>${p.does}</span></div>`;
  app.appendChild(b); setTimeout(() => b.remove(), 2600);
  if (C.v1(state) && app.classList.contains('wide')) { // over the street, where it happened, not over the board
    const w = $('world').getBoundingClientRect(), z = appRect(); Object.assign(b.style, { left: w.left - z.left + w.width / 2 + 'px', top: 'auto', bottom: z.bottom - w.bottom + 10 + 'px', maxWidth: w.width - 14 + 'px' });
  }
}
function finale() {
  sfx('finale'); buzz('milestone'); tel.moment('finale');
  const d = document.createElement('div'); d.className = 'disc finale';
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">LIFT-OFF!</span><img class="hero" src="${ART('icon-rocket')}" alt=""><b>Your factory built a rocket</b><span class="sub">${C.v1(state) ? 'Now the whole district is yours: new jobs, six landmarks, bigger buildings' : 'From one Toolbox to a rocket factory. Orders and robots keep coming: collect every toy!'}</span>${C.v1(state) ? '<span class="sub go">Tap to go on</span>' : ''}</div>`;
  app.appendChild(d); for (let k = 0; k < 3; k++) setTimeout(() => confetti(appRect().width * (0.25 + k * 0.25), appRect().height * 0.35, 36), k * 250);
  d.addEventListener('pointerdown', () => d.remove());
}

// Collection book: every chain, every tier; unknown items are silhouettes.
function openBook() {
  if (C.v1(state)) return openBookV1();
  sfx('select');
  const total = Object.keys(C.CHAINS).length * C.MAX_TIER, have = Object.keys(state.seen).filter(k => C.CHAINS[k.replace(/\d+$/, '')]).length;
  const golds = Object.keys(state.gold).length, next = Math.max(8, Math.floor(have / 4) * 4 + 4);
  const d = document.createElement('div'); d.className = 'bookSheet';
  d.innerHTML = `<div class="sheet"><header><b>Collection</b><span>${have}/${total}</span></header>` +
    `<p class="goal">${have < total ? `<img src="${ART('mach-gift')}" alt="">Gift at ${next} found` : 'Every part found!'}<span class="gcount">★ ${golds} golden</span></p>` +
    (state.exp === 'assembly' ? `<div class="row bots">${C.BLUEPRINTS.map(b => { const r = state.robots.find(x => x.id === b.id); return `<i class="${r ? '' : 'q'}${r?.g ? ' g' : ''}" title="${r ? b.name : '?'}"><img src="${ART('bot-' + b.id)}" alt="${r ? b.name : 'Unknown robot'}"></i>`; }).join('')}<i class="lbl">${state.robots.length}/${C.BLUEPRINTS.length}</i></div>` : '') +
    C.CHAIN_ORDER.map(c => `<div class="row">${Array.from({ length: C.MAX_TIER }, (_, k) => { const id = c + (k + 1), s = state.seen[id], g = state.gold[id]; return `<i class="${s ? '' : 'q'}${g ? ' g' : ''}" title="${s ? C.itemName(c, k + 1) : '?'}"><img src="${ART(id)}" alt="${s ? (g ? 'Golden ' : '') + C.itemName(c, k + 1) : 'Unknown'}"></i>`; }).join('')}</div>`).join('') +
    (params.has('playtest') ? `<div class="pt"><button type="button" data-a="copy">Copy playtest data</button><button type="button" data-a="save">Save file</button></div>` : '') + `<footer>Tap to close</footer></div>`;
  app.appendChild(d);
  d.addEventListener('pointerdown', e => { const a = e.target.closest?.('button')?.dataset.a; if (a) { e.stopPropagation(); exportPlaytest(a); return; } d.remove(); });
}
// v0.13 Rocket Plan: the whole goal on one sheet. Six buildings, each a contract
// for parts you make; each one changes how the factory works; the last launches a rocket.
function openPlan() {
  if (state.dist && C.v1(state)) return openDistrict();
  sfx('select'); tel.count('plan');
  if (!state.tut.done.plan) { state.tut.done.plan = 1; save(); onLearned(['plan']); }
  const next = C.nextProject(state)?.id;
  const d = document.createElement('div'); d.className = 'bookSheet planSheet';
  d.innerHTML = `<div class="sheet"><header><b>Rocket Plan</b><span>${state.built.length}/${C.PROJECTS.length}</span></header>` +
    `<p class="psub">Make the parts, then tap the pin over the lot to deliver them.</p>` +
    C.PROJECTS.map(p => {
      const built = state.built.includes(p.id), cur = p.id === next, con = cur ? C.contract(state) : p.needs.map(([c, t]) => ({ c, t, done: built }));
      return `<div class="prow${built ? ' built' : ''}${cur ? ' cur' : ''}"><img class="pic" src="${ART('icon-' + p.id)}" alt=""><span class="pt"><b>${p.name}</b><small>${p.does}</small></span><span class="pn">${con.map(q => `<i class="${q.done ? 'done' : ''}"><img src="${ART(q.c + q.t)}" alt="${C.itemName(q.c, q.t)}" title="${C.itemName(q.c, q.t)}"></i>`).join('')}</span></div>`;
    }).join('') + `<footer>Tap to close</footer></div>`;
  app.appendChild(d);
  d.addEventListener('pointerdown', () => d.remove());
}
// The first second: what the whole game is for, before the first tap.
function intro(force = false) {
  if (!force && (state.tut.intro || state.stats.taps || state.built.length || params.has('nointro'))) return;
  state.tut.intro = 1; save(); tel.moment('intro');
  const d = document.createElement('div'); d.className = 'disc intro';
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">THE PLAN</span><img class="hero" src="${ART('icon-rocket')}" alt=""><b>Build a rocket factory</b>` +
    `<span class="sub">Grow this workshop into a factory that builds a Toy Rocket. Every building is made from parts you craft.</span>` +
    `<div class="tiers">${C.PROJECTS.map(p => `<i><img src="${ART('icon-' + p.id)}" alt="${p.name}"></i>`).join('')}</div><span class="sub go">Tap to start</span>` +
    (force ? '' : `<button type="button" class="skipTut">I know how to play: no tutorial</button>`) + `</div>`;
  app.appendChild(d);
  d.addEventListener('pointerdown', e => {
    // experienced players can skip every tutorial at once (the ? guide turns them back on)
    if (e.target.closest('.skipTut')) { state.tut.off = true; save(); tel.log('tutOff', { from: 'intro' }); }
    d.remove(); unlockAudio(); idle(); setTimeout(coachTick, 500);
  });
}
// Playtest export (only with ?playtest): the observer copies or saves the local log by hand.
function playtestJson() {
  tel.save(); funnel.save();
  let json = tel.export(state); try { json = JSON.stringify({ ...JSON.parse(json), funnel: JSON.parse(funnel.export() || '[]'), platform: PF.platformInfo }, null, 1); } catch { /* the playtest log alone */ }
  return json;
}
// v0.24: the facilitator page (playtest.html, same origin) saves the session without opening anything in the game
window.PFPlaytest = { export: playtestJson };
function exportPlaytest(how) {
  const json = playtestJson();
  if (how === 'copy') navigator.clipboard?.writeText(json).then(() => toast('<span style="padding-left:8px">Copied playtest data</span>'), () => toast('<span style="padding-left:8px">Copy failed: use Save file</span>'));
  else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' })); a.download = `toy-factory-playtest-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
}

// ---------------------------------------------------------------- input (pointer: touch + mouse)
let press = null, drag = null, selected = -1;
const targetAt = (x, y) => { const el = document.elementFromPoint(x, y); if (el?.closest?.('#bin')) return { bin: true }; if (el?.closest?.('#factory') && app.classList.contains('s-lines')) return { store: true }; if (C.v1(state) && el?.closest?.('#goal, .site')) return { site: true }; const b = el?.closest?.('.bubble'); if (b) return { slot: b.dataset.slot }; const c = el?.closest?.('.cell'); return c ? { cell: +c.dataset.i } : {}; };
addEventListener('pointerdown', () => { lastInputAt = performance.now(); funnel.input(); }, true);
$('world').addEventListener('click', e => {
  if (e.target.closest('.bubble, .site')) return;
  unlockAudio(); tel.input();
  const b = e.target.closest('.bot'); if (b) { tapBot(b); if (!peeking) peek(true, 3200); return; }
  if (C.v1(state) && !building) { const h = streetHit(e); if (h?.id) return openBuilding(h.id); if (h?.mark) return tapMark(h.mark); }
  peek(!peeking);
});
grid.addEventListener('pointerdown', e => {
  if (peeking) peek(false);
  const c = e.target.closest?.('.cell'); if (!c) return;
  unlockAudio(); tel.input(); idle(true);
  const i = +c.dataset.i;
  if (crew?.hidden(i)) return; // a robot is carrying it
  if (crew?.grab(e, i)) return;
  if (tipNow) { if (tipNow.targets.has(i)) tipEnd(true); else tipNow.miss++; }
  press = { i, x0: e.clientX, y0: e.clientY, id: e.pointerId, item: state.cells[i], vx: 0, lx: e.clientX, lt: performance.now() };
  grid.setPointerCapture?.(e.pointerId);
});
addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id) return;
  const dx = e.clientX - press.x0, dy = e.clientY - press.y0;
  if (!drag && press.item && press.item.k !== 'box' && press.item.k !== 'gift' && press.item.k !== 'bench' && press.item.k !== 'case' && press.item.k !== 'lot' && Math.hypot(dx, dy) > 7) startDrag(e);
  if (drag) moveDrag(e);
});
addEventListener('pointerup', e => { if (!press || e.pointerId !== press.id) return; if (drag) endDrag(e); else tap(press.i); press = null; });
addEventListener('pointercancel', () => { if (drag) cancelDrag(); press = null; });
// a part can go into a machine: the press, the Workbench, or its own producer (as an upgrade)
const canFeed = (a, b, k) => (a?.k === 'item' && b?.k === 'mach' && C.PRESS_INPUTS.includes(a.c) && !b.load[a.c])
  || (a?.k === 'item' && b?.k === 'bench' && C.benchSlot(state, a) >= 0) || (b?.k === 'lot' && C.lotSlot(state, a) >= 0) || (a?.tool === 'wrench' && b?.k === 'item' && b.t < C.MAX_TIER)
  || (b?.k === 'gen' && k !== undefined && (C.fitsMachine(state, a, k) || C.canFuel(state, a, k)));
function startDrag(e) {
  const i = press.i, d = cells[i];
  clearSel(); clearHint();
  const url = artOf(state.cells[i]), im = document.createElement('img'); im.src = url; im.className = 'drag'; im.alt = ''; fitImg(im, url);
  const w = d.getBoundingClientRect().width * 1.15; Object.assign(im.style, { width: w + 'px', height: w + 'px' }); document.body.appendChild(im);
  d.classList.add('lift'); drag = { i, im, key: null, tilt: 0 };
  sfx('select'); buzz('tap');
  const a = state.cells[i];
  state.cells.forEach((x, k) => { if (k !== i && (C.canMerge(a, x) || canFeed(a, x, k))) cells[k].classList.add('pair'); });
  if (ENQ.includes('c') && a?.k === 'item') state.cells.forEach((x, k) => { if (k !== i && C.canMerge(a, x)) { const n = C.chainLen(state, i, k).n; if (n > 1) { cells[k].dataset.chain = '×' + n; cells[k].classList.toggle('chGold', n >= 3); } } });
  moveDrag(e);
}
const clearChain = () => cells.forEach(c => { delete c.dataset.chain; c.classList.remove('chPath', 'chGold'); });
function moveDrag(e) {
  // the lifted part leans into the motion
  const now = performance.now(), vx = (e.clientX - press.lx) / Math.max(8, now - press.lt); press.lx = e.clientX; press.lt = now;
  drag.tilt = drag.tilt * 0.7 + Math.max(-1, Math.min(1, vx)) * 14 * 0.3;
  drag.im.style.left = e.clientX + 'px'; drag.im.style.top = e.clientY + 'px'; drag.im.style.setProperty('--tilt', drag.tilt + 'deg');
  attract(e.clientX, e.clientY);
  const t = targetAt(e.clientX, e.clientY), key = JSON.stringify(t);
  if (key === drag.key) return; drag.key = key;
  cells.forEach(c => c.classList.remove('can', 'swap')); $('bin').classList.remove('hot'); document.querySelectorAll('.bubble.hot').forEach(b => b.classList.remove('hot'));
  const a = state.cells[drag.i];
  let over = false; cells.forEach(c => c.classList.remove('chPath'));
  if (ENQ.includes('c') && t.cell !== undefined && t.cell !== drag.i) { const ch = C.chainLen(state, drag.i, t.cell); if (ch.n > 1) for (const q of ch.path) cells[q].classList.add('chPath'); }
  if (t.cell !== undefined && t.cell !== drag.i) { const b = state.cells[t.cell]; if (C.canMerge(a, b) || canFeed(a, b, t.cell)) { cells[t.cell].classList.add('can'); over = true; buzz('tap'); sfx('select'); } else if (b?.k !== 'box' && b?.k !== 'gift') cells[t.cell].classList.add('swap'); }
  if (t.slot || t.site) over = true;
  drag.im.classList.toggle('over', over);
  if (t.bin && a?.k === 'item') $('bin').classList.add('hot');
  $('factory').classList.toggle('hot', !!t.store && a?.k === 'item');
  if (t.slot) vehicles.get(t.slot)?._b?.classList.add('hot');
}
let pulled = null, pairRects = null;
// partners are measured once per drag; the pull itself is a compositor-only translate
function attract(x, y) {
  if (!pairRects) pairRects = [...grid.querySelectorAll('.cell.pair')].map(c => { const r = c.getBoundingClientRect(); return { c, x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; });
  let best = null, bd = 1e9;
  for (const q of pairRects) { const d = Math.hypot(x - q.x, y - q.y); if (d < q.w * 1.6 && d < bd) { bd = d; best = q; } }
  if (pulled && pulled !== best?.c) { const im = pulled.querySelector('.pc'); im?.style.removeProperty('--mx'); im?.style.removeProperty('--my'); pulled = null; }
  if (!best || reduced) return;
  const im = best.c.querySelector('.pc'); if (!im) return; pulled = best.c;
  const k = Math.min(0.18, 0.14 * best.w / Math.max(bd, 1)) * Math.min(1, best.w * 1.6 / Math.max(bd, 1) - 1);
  im.style.setProperty('--mx', (x - best.x) * k + 'px'); im.style.setProperty('--my', (y - best.y) * k + 'px');
}
function releasePull() { pairRects = null; if (pulled) { const im = pulled.querySelector('.pc'); im?.style.removeProperty('--mx'); im?.style.removeProperty('--my'); pulled = null; } }
function endDrag(e) {
  releasePull(); clearChain();
  const t = targetAt(e.clientX, e.clientY), from = drag.i, im = drag.im;
  cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); $('bin').classList.remove('hot'); document.querySelectorAll('.bubble.hot').forEach(b => b.classList.remove('hot'));
  drag = null;
  if (t.cell !== undefined && t.cell !== from) {
    const merge = C.canMerge(state.cells[from], state.cells[t.cell]) || canFeed(state.cells[from], state.cells[t.cell], t.cell);
    if (merge && !reduced) {
      // the dragged part snaps into its partner before they fuse
      const r = cells[t.cell].getBoundingClientRect();
      im.animate([{ left: im.style.left, top: im.style.top }, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', transform: 'translate(-50%,-50%) scale(.9)' }], { duration: 90, fill: 'forwards' }).onfinish = () => { im.remove(); doDrop(from, t.cell, true); };
      return;
    }
    im.remove(); doDrop(from, t.cell, true); return;
  }
  if (t.bin) { im.remove(); return doRecycle(from); }
  if (t.store) { $('factory').classList.remove('hot'); im.remove(); return doStash(from); }
  // 1.0: a part can be dropped on the goal bar or the building's sign
  if (t.site) { const x = state.cells[from]; if (C.lotSlot(state, x) >= 0) { im.remove(); return siteDrop(from); } if (x?.k === 'item' && C.nextProject(state)?.kind === 'freight' && x.c === C.nextProject(state).job.c) { im.remove(); return siteDrop(from, true); } }
  if (t.slot) { im.remove(); renderCell(from); return tryDeliver(t.slot); }
  // dropped on nothing: the part glides home instead of vanishing
  sfx('click');
  if (reduced) { im.remove(); renderCell(from); return; }
  cells[from].classList.add('lift');
  const r = cells[from].getBoundingClientRect();
  im.animate([{ left: im.style.left, top: im.style.top }, { left: r.left + r.width / 2 + 'px', top: r.top + r.height / 2 + 'px', transform: 'translate(-50%,-50%) scale(1)' }], { duration: 160, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' })
    .onfinish = () => { im.remove(); cells[from].classList.remove('lift'); if (!drag) renderCell(from, 'land'); };
}
function cancelDrag() { releasePull(); clearChain(); drag.im.remove(); cells.forEach(c => c.classList.remove('can', 'swap', 'lift', 'pair')); renderCell(drag.i); drag = null; }
function clearSel() { if (selected >= 0) cells[selected].classList.remove('sel'); cells.forEach(c => c.classList.remove('pair')); selected = -1; }
function tap(i) {
  const x = state.cells[i];
  // v0.15: the first tap on something new explains it (and still does its job)
  const helped = !(selected >= 0 && selected !== i) && firstHelp(K.helpKey(state, x), { at: i });
  // a selected part tapped onto its producer goes in (tap-tap investing); otherwise the producer makes a pair
  if (x?.k === 'gen' && selected >= 0 && canFeed(state.cells[selected], x, i)) { const from = selected; clearSel(); doDrop(from, i, false); return; }
  if (x?.k === 'gen') { clearSel(); return doSpawn(i); }
  if (x?.k === 'case') { clearSel(); return openCase(i); }
  if (x?.z) { clearSel(); renderCell(i, 'squash'); sfx('servo'); plus('z z z', cellPt(i), 'gift'); return idle(); }
  if (x?.k === 'bench' && selected < 0 && C.botChoice(state)) { clearSel(); return openChoice(); }
  if (x?.k === 'gift') { clearSel(); return doOpen(i); }
  if (x?.k === 'tool' && x.tool === 'capsule') { clearSel(); const r = C.useTool(state, i); if (r.ok) { apply(r); play(r.events).then(idle); } return; }
  if (x?.k === 'lot' && selected >= 0 && canFeed(state.cells[selected], x)) { const from = selected; clearSel(); lotDrop(from, i); return; }
  if (x?.k === 'lot') { clearSel(); renderCell(i, 'squash'); if (C.siteReady(state)) return doBuild(); const k = T.siteKey(state); sfx('select'); return k ? openTask(k) : openPlan(); }
  if (x?.k === 'bench' && selected >= 0 && canFeed(state.cells[selected], x)) { const from = selected; clearSel(); doDrop(from, i, false); return; }
  if (x?.k === 'bench' && C.benchStoreReady(state)) { clearSel(); return benchStore(i); }
  if (x?.k === 'bench') { clearSel(); renderCell(i, 'squash'); return openBlueprint(); }
  if (x?.k === 'box' && helped) { sfx('error'); shake(i); return; } // the help card already says it
  if (x?.k === 'box') { sfx('error'); shake(i); toast(`<img src="${boxArt(x)}" alt=""><span>${x.hp > 1 ? 'Merge next to it twice' : 'Merge next to it to open'}</span>`); return; }
  // tap-tap: merge, feed or move, for players who do not drag
  if (selected >= 0 && selected !== i) {
    const from = selected, a = state.cells[from]; clearSel();
    if (C.canMerge(a, x) || canFeed(a, x, i) || !x) { doDrop(from, i, false); return; }
  }
  clearSel();
  if (x?.k === 'mach') { pressTip(); renderCell(i, 'squash'); return; }
  if (x) {
    selected = i; cells[i].classList.add('sel'); sfx('select');
    state.cells.forEach((y, k) => { if (k !== i && (C.canMerge(x, y) || canFeed(x, y, k))) cells[k].classList.add('pair'); });
    if (x.k === 'tool') toast(`<img src="${artOf(x)}" alt=""><span><small>${C.TOOLS[x.tool].split(':')[0].toUpperCase()}</small>${C.TOOLS[x.tool].split(': ')[1]}</span>`, 2600);
    // no label while the next move is obvious (a partner glows) or a lesson is on screen
    else if (!coachCard && partGoal(x)) toast(partGoal(x), 2400);
    else if (!coachCard && !state.cells.some((y, k) => k !== i && (C.canMerge(x, y) || canFeed(x, y, k)))) toast(`<img src="${ART(x.c + x.t)}" alt=""><span><small>LEVEL ${x.t}${x.g ? ' · GOLDEN' : ''}</small>${C.itemName(x.c, x.t)}${C.benchSlot(state, x) >= 0 ? ' · fits the Workbench' : ''}</span>`);
  }
}

// ---------------------------------------------------------------- tutorials (v0.15)
// The coach card teaches how a mechanic works, at its first real use: a picture of the
// move, what to do, why, and what you get. The real source and destination glow and a
// hand shows the move. It never blocks the board (taps go through it), it ends when
// the player does the thing (a green check confirms it), and one card at a time.
// Lessons are picked by coach.mjs from the state; the hint chip keeps saying what is next.
let tipNow = null; // v0.24 telemetry: the guided step on screen (see tipTrack)
let coachCard = null, coachEl = null, coachTimer = null, coachUntil = 0, moves = 0, demoT = null;
const snoozed = {}, snoozes = {}, noteQ = [];
const coachOn = () => !state.tut.off;
// tips switched off: the guided step ends too, or its card would come back
function tipsOff() { if (task && !task.explicit) suspendTask(); hideCoach(); }
const coachUi = () => ({ swap: [...vehicles.entries()].find(([, v]) => v._b?.classList.contains('canSwap'))?.[0] || null });
const coachBusy = () => !!(drag || building || delivering || peeking || document.querySelector('.disc, .bookSheet, .choice'));
const held = () => Object.fromEntries(Object.entries(snoozed).filter(([, m]) => m > moves).map(([k]) => [k, 1]));
const TAG = { lesson: 'HOW IT WORKS', info: 'GOOD TO KNOW', note: 'GOOD TO KNOW', help: 'WHAT IS THIS?', demo: 'HOW IT WORKS', ok: 'NICE!' };
const demoHtml = d => d.map(t => (['+', '=', '→'].includes(t) ? `<i>${t}</i>` : `<img src="${ART(t)}" alt="">`)).join('');
function coachTick() {
  if (!coachEl) return;
  const busy = coachBusy();
  coachEl.classList.toggle('away', busy);
  if (busy) return;
  // timed cards (a confirmation, a note, contextual help, an info lesson) run their clock only while seen
  if (coachCard?.ms && !coachTimer) coachTimer = setTimeout(() => { const c = coachCard; coachTimer = null; if (c?.kind === 'info' && c.mode === 'lesson') { K.skip(state, c.id); save(); } hideCoach(); coachUntil = performance.now() + 500; coachTick(); }, coachCard.ms);
  if (coachCard && coachCard.mode !== 'lesson' && coachCard.mode !== 'task') return;
  // a note (something new happened by itself) waits while the card asks for a delivery: that comes first
  if (noteQ.length && coachOn() && !(coachCard?.mode === 'task' && ['site', 'truck', 'bench', 'benchStore'].includes(coachCard.step?.k))) return showCoach(noteQ.shift());
  if (coachCard?.forced) return forcedTick();
  if (performance.now() < coachUntil) return;
  // v0.18: one guide decides (guide.mjs): a chosen task, a building ready to finish, a part
  // for the Workbench, a first walk-through, a lesson that agrees with the plan, or nothing
  const d = guideNow();
  if (!coachOn() && d.by !== 'task') { if (task && !task.explicit) suspendTask(); if (coachCard) hideCoach(); return; }
  if (d.by === 'task') return tickTask();
  if (d.by === 'build' || d.by === 'bench') {
    if (task?.key === d.key) return tickTask();
    if ((quiet[d.key] || 0) > moves) { if (coachCard?.mode === 'lesson' || coachCard?.mode === 'task') hideCoach(); return; }
    if (task) suspendTask(); // a walk-through steps aside; it comes back when it is the best thing to do again
    if (coachCard?.mode === 'lesson') hideCoach(true);
    return startTask(d.key, -1, null, { auto: true });
  }
  if (d.by === 'first') return startTask(d.key, -1, d.id);
  if (d.by !== 'lesson') { if (coachCard?.mode === 'lesson' || coachCard?.mode === 'task') { hideCoach(); coachUntil = performance.now() + 600; } return; }
  const c = d.lesson;
  // a lesson the player keeps ignoring steps aside (back later; for good after the second time)
  if (coachCard?.kind === 'do' && coachCard.mode === 'lesson' && moves - coachCard.atMove >= 8) {
    const id = coachCard.id; snoozes[id] = (snoozes[id] || 0) + 1; snoozed[id] = moves + 25; tel.log('tutSnooze', { id });
    if (snoozes[id] >= 2) { K.skip(state, id); save(); }
    hideCoach(); coachUntil = performance.now() + 1500; return;
  }
  if (coachCard?.id === c.id) return refreshCoach(c);
  // keep a fresh card a moment even if another lesson becomes more urgent (if it still agrees with the plan)
  if (coachCard?.mode === 'lesson' && performance.now() - coachCard.t0 < 3500) { const r = K.card(state, coachCard.id, coachUi()); if (r?.live && G.agrees(state, r)) return refreshCoach(r); }
  showCoach({ ...c, mode: 'lesson' });
}
// a lesson replayed from the help guide stays until it is done or closed
function forcedTick() {
  if (coachCard.mode !== 'lesson') return;
  const r = K.card(state, coachCard.id, coachUi());
  if (r?.live && !state.tut.done[coachCard.id]) refreshCoach(r);
}
const guideNow = () => G.decide(state, { task: task && { key: task.key, explicit: task.explicit }, ui: coachUi(), hold: held() });
// auto-guidance the player walked away from stays quiet for a while (the goal chip still has it)
const quiet = {};
function showCoach(c) {
  // a note or a help card can cover a lesson for a moment: the lesson still gets its confirmation
  const under = c.mode !== 'lesson' && c.mode !== 'ok' ? (coachCard?.mode === 'lesson' ? coachCard : coachCard?.under) : null;
  hideCoach(true);
  coachCard = { ...c, under, t0: performance.now(), atMove: moves, ms: c.ms ?? (c.mode === 'lesson' && c.kind === 'info' ? 9000 : c.mode === 'lesson' ? 0 : 2800) };
  if (c.mode === 'lesson') { if (!state.tut.shown[c.id]) { state.tut.shown[c.id] = 1; save(); } tel.log('tut', { id: c.id, kind: c.kind }); tel.count('tut'); }
  const el = coachEl;
  el.className = `coach show m-${c.mode} k-${c.kind || 'info'}`;
  // v0.18: smaller: a "do" lesson needs no label line, and what you get sits on the reason's line
  const tag = c.mode === 'lesson' && c.kind === 'do' ? '' : c.mode === 'lesson' && c.kind === 'info' ? TAG.info : TAG[c.mode] || '';
  el.innerHTML = `<span class="demo">${demoHtml(c.demo || [])}</span><span class="txt">${tag ? `<small>${tag}</small>` : ''}<b>${c.do}</b>${c.why || c.get ? `<span>${c.why || ''}${c.get ? `<em>${c.why ? ' · ' : ''}${c.get}</em>` : ''}</span>` : ''}</span>` +
    (c.mode === 'lesson' || c.mode === 'demo' ? `<button type="button" class="cskip">${c.mode === 'demo' ? 'Close' : c.skip}</button>` : '');
  el.dataset.id = c.id || ''; el.setAttribute('aria-label', [c.do, c.why, c.get && 'You get: ' + c.get].filter(Boolean).join('. '));
  playDemo(); markTargets(); placeCoach(); sfx('select');
  clearHint(); if (c.mode === 'lesson' && c.live) setTimeout(() => { if (coachCard?.id === c.id && coachCard.mode === 'lesson') coachHand(); }, 450);
  renderGoal(C.nextProject(state));
}
function refreshCoach(c) { Object.assign(coachCard, { focus: c.focus, live: c.live, demo: c.demo }); markTargets(); placeCoach(); }
function hideCoach(quiet) {
  clearTimeout(coachTimer); coachTimer = null; clearInterval(demoT);
  if ((coachCard?.mode === 'lesson' || coachCard?.mode === 'task') && hand) clearHint();
  coachCard = null; markTargets(); markChain(null); coachEl?.classList.remove('stepok', 'chainOpen');
  if (coachEl) { coachEl.classList.remove('show'); coachEl.dataset.id = ''; }
  if (!quiet) renderGoal(C.nextProject(state));
}
// the picture plays itself: the parts come in one by one, then the result pops
function playDemo() { clearInterval(demoT); const run = () => { const d = coachEl.querySelector('.demo'); if (!d) return; d.classList.remove('play'); void d.offsetWidth; d.classList.add('play'); }; run(); if (!reduced) demoT = setInterval(run, 4500); }
const targetEls = () => {
  const f = coachCard?.focus || {}, out = [];
  if (f.from >= 0) out.push([cells[f.from], 'tsrc']);
  if (f.at >= 0) out.push([cells[f.at], 'tdst']);
  if (f.pin && signEl) out.push([signEl, 'tdst']);
  if (f.goal) out.push([$('goal'), 'tdst']);
  if (f.slot) { const b = vehicles.get(f.slot)?._b; if (b) out.push([b, 'tdst']); }
  if (f.bin) out.push([$('bin'), 'tdst']);
  if (f.mascot) out.push([mascotEl, 'tdst']);
  if (f.factory) out.push([$('factory'), 'tdst']);
  return out;
};
// v0.24 telemetry: a guided step on the board (its parts glow) from the moment it shows until the player
// presses one of its parts; presses on other cells meanwhile are counted (searching, or doing something else)
function tipEnd(hit) { if (!tipNow) return; tel.tip({ id: tipNow.id, ms: Math.round(performance.now() - tipNow.t), miss: tipNow.miss, hit: hit ? 1 : 0 }); tipNow = null; }
function tipTrack() {
  const c = coachCard, f = c?.focus, on = c && ['lesson', 'task'].includes(c.mode) && c.kind !== 'info' && f;
  const tg = on ? [f.from, f.at].filter(x => x >= 0) : [], key = on && tg.length ? c.id + ':' + tg.join(',') : null;
  if (tipNow?.key === key) return;
  if (tipNow) tipEnd(false);
  if (key) tipNow = { key, id: c.id, t: performance.now(), targets: new Set(tg), miss: 0 };
}
function markTargets() {
  tipTrack();
  document.querySelectorAll('.tsrc, .tdst').forEach(e => e.classList.remove('tsrc', 'tdst'));
  if (coachCard && ['lesson', 'help', 'note', 'task'].includes(coachCard.mode)) for (const [e, k] of targetEls()) e.classList.add(k);
}
// over the top rows of the board, or the bottom rows when the lesson's parts are up there
// v0.19: guidance always sits in the guide strip under the bench (over the next-building line), never on the parts
function placeCoach() {
  if (!coachEl || !coachCard) return;
  const g = $('guide');
  if (desk()) {
    // the job rack layout: the step sits on its own row under the objective, nothing of the objective is covered
    const z = uiz(), a = app.getBoundingClientRect(), gb = g.getBoundingClientRect(), goal = $('goal'), gr = goal.hidden ? null : goal.getBoundingClientRect();
    const top = gr ? gr.bottom + 6 * z : gb.top + 6 * z;
    coachEl.style.left = (gb.left - a.left + 8 * z) / z + 'px'; coachEl.style.right = (a.right - gb.right + 8 * z) / z + 'px';
    coachEl.style.top = (top - a.top) / z + 'px'; coachEl.style.setProperty('height', (gb.bottom - 6 * z - top) / z + 'px', 'important');
  } else if (HUD === 'a') {
    // the lane between the building's token and its action button: progress and the action stay in view
    const goal = $('goal'), on = !goal.hidden, tok = on ? goal.querySelector('img').getBoundingClientRect() : null, go = on ? goal.querySelector('.go')?.getBoundingClientRect() : null, a = app.getBoundingClientRect();
    const z = uiz(), gb = g.getBoundingClientRect(); // the tip scales with the UI: its own lengths are in scaled pixels
    coachEl.style.left = (tok ? tok.right - a.left + 6 : gb.left - a.left + 8) / z + 'px'; coachEl.style.right = (go ? a.right - go.left + 6 : a.right - gb.right + 8) / z + 'px';
    const gr = on ? goal.getBoundingClientRect() : null;
    coachEl.style.top = (gr ? gr.top - a.top : gb.top - a.top + 5) / z + 'px'; coachEl.style.setProperty('height', (gr ? gr.height : gb.height - 10) / z + 'px', 'important');
  } else if (HUD === 'c') { const row = $('planRow'); coachEl.style.top = g.offsetTop + row.offsetTop + 'px'; coachEl.style.height = row.offsetHeight + 'px'; }
  else { coachEl.style.top = g.offsetTop + 4 + 'px'; coachEl.style.height = g.offsetHeight - 8 + 'px'; }
}
function coachHand() {
  const c = coachCard; if (!c?.live || reduced) return;
  const f = c.focus; clearHint();
  if (f.pin && signEl) return pointHand(centerOf(signEl), null);
  if (f.bin && f.from >= 0) return pointHand(cellPt(f.from), centerOf($('bin')));
  if (f.slot) { const b = vehicles.get(f.slot)?._b; if (b && c.kind === 'do') return pointHand(centerOf(b), null); }
  if (f.from >= 0 && f.at >= 0) return pointHand(cellPt(f.from), cellPt(f.at));
  if (f.at >= 0 && c.kind === 'do' && !f.wait) return pointHand(cellPt(f.at), null);
}
// learned: the card on screen turns into a green check with what it gave you
function onLearned(ids) {
  const c = coachCard?.mode === 'lesson' ? coachCard : coachCard?.under;
  if (!c || !ids.includes(c.id)) return;
  const at = c.focus?.at >= 0 ? cellPt(c.focus.at) : c.focus?.pin && signEl ? centerOf(signEl) : null;
  tel.log('tutLearned', { id: c.id, ms: Math.round(performance.now() - c.t0) });
  showCoach({ id: c.id, mode: 'ok', kind: c.kind, demo: c.demo, do: K.confirmText(state, c.id), why: '', get: '', ms: 1500 });
  if (at && !reduced) { const ring = document.createElement('i'); ring.className = 'okRing'; ring.style.left = at.x + 'px'; ring.style.top = at.y + 'px'; fx.appendChild(ring); setTimeout(() => ring.remove(), 900); }
  sfx('discover'); buzz('tap');
  coachUntil = performance.now() + 1800;
}
// first appearances that happen by themselves get a one-line explanation as they happen
function coachEvents(evs) {
  if (!coachOn()) return;
  const t = state.tut, note = (key, n) => { if (t.done[key]) return; t.done[key] = 1; noteQ.push({ id: key, mode: 'note', kind: 'info', ...n }); };
  for (const e of evs) {
    if (e.type === 'revealed' && !t.shown.box) { t.done.box = 1; note('n-box', { demo: [K.boxArt({ c: e.c }), '→', e.c + e.t], do: 'A merge next to a crate opened it', why: 'Sealed crates hold parts' }); }
    if (e.type === 'cracked' && !t.shown.iron) { const x = state.cells[e.at]; t.done.iron = 1; note('n-iron', { demo: ['mach-ironbox', '→', x ? x.c + x.t : 'world-mystery'], do: 'Cracked! One more merge next to it', why: 'Iron crates take two merges' }); }
    if (e.type === 'merged' && e.robot) note('n-arm', { demo: [e.c + (e.t - 1), '+', e.c + (e.t - 1), '=', e.c + e.t], do: 'The robot arm merged that for you', why: 'New parts join a matching small part' });
    if ((e.type === 'fetched' || e.by === 'pup' && e.k === 0) && !t.shown['bot-pup']) { t.done['bot-pup'] = 1; note('n-pup', { demo: ['bot-pup', '→', e.c + e.t], do: 'Your Pup made a free pair', why: 'It runs a machine after every sale' }); }
    if (e.type === 'fed' && e.robot) note('n-crane', { demo: ['bot-crane', '→', 'mach-press'], do: 'Crane Bot loaded the press', why: 'Leftover small parts become toys' });
    if (e.type === 'grid') note('n-grid', { demo: ['gen-charger4', '→', 'mach-press2'], do: 'Power Grid: this toy is a level higher', why: 'Each toy spends one charge' });
    if (e.type === 'packed') note('n-pack', { demo: ['gen-lumber4', '=', K.boxArt({ c: e.c })], do: 'Crate Packer packed a sealed crate', why: 'Merge next to it to open it' });
    if (e.type === 'goldFound' && !e.big) note('n-gold', { demo: [e.c + e.t], do: 'A golden part!', why: 'Golden parts pay double on a truck' });
    if (e.type === 'delivered' && e.perk && !CREW && C.hasBot(state, 'courier')) note('n-courier', { demo: ['bot-courier', '→', 'world-coin'], do: `Courier Bot: +${e.perk} coins`, why: 'Every sale pays 25% more' });
  }
  if (noteQ.length) setTimeout(coachTick, 700);
}
// contextual help: the first tap on something new says what it is (tutorials on only)
function firstHelp(key, focus) {
  if (!key || !coachOn() || state.tut.met[key]) return false;
  state.tut.met[key] = 1; save();
  const h = K.helpFor(state, key); if (!h) return false;
  const c = coachCard;
  // the lesson on screen already explains this thing
  if ((c?.mode === 'lesson' || c?.mode === 'task') && (c.focus?.at === focus.at && focus.at !== undefined || c.focus?.slot && c.focus.slot === focus.slot || c.focus?.pin && focus.pin)) return false;
  tel.log('help', { key });
  showCoach({ id: 'h-' + key, mode: 'help', kind: 'info', demo: h.demo, do: h.do, why: h.why, get: '', focus, ms: 3800 });
  return true;
}
// The illustrated guide (the ? button): every mechanic in the order the game brings it,
// "Show me" replays it on the real board, and the tips switch lives here.
function openHelp() {
  sfx('select'); tel.count('help');
  const GD = K.guideFor(state), learned = GD.filter(g => state.tut.done[g.replay]).length;
  const d = document.createElement('div'); d.className = 'bookSheet helpSheet';
  d.innerHTML = `<div class="sheet"><header><b>How to play</b><span>${C.v1(state) ? '' : `${learned}/${GD.length}`}</span></header><div class="hlist">` +
    GD.map(g => { const open = K.unlocked(state, g), p = C.PROJECTS.find(q => q.id === g.unlock);
      return `<div class="hrow${open ? '' : ' locked'}${state.tut.done[g.replay] ? ' learnt' : ''}"><span class="demo">${demoHtml(g.demo)}</span><span class="ht"><b>${g.title}</b><small>${open ? g.text : `Unlocks with the ${p.name}`}</small></span>${open && g.replay ? `<button type="button" data-r="${g.replay}">Show me</button>` : ''}</div>`; }).join('') +
    `</div><div class="pt modes"><span>Tutorial tips</span><button type="button" data-a="tips" class="${state.tut.off ? '' : 'on'}">${state.tut.off ? 'Off' : 'On'}</button><button type="button" data-a="intro">The goal</button></div><footer>Tap outside to close</footer></div>`;
  app.appendChild(d);
  d.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('button');
    if (!b) { if (!e.target.closest('.sheet')) d.remove(); return; }
    e.stopPropagation();
    if (b.dataset.a === 'tips') { state.tut.off = !state.tut.off; save(); tel.log('tutOff', { off: state.tut.off ? 1 : 0, from: 'guide' }); b.classList.toggle('on', !state.tut.off); b.textContent = state.tut.off ? 'Off' : 'On'; if (state.tut.off) tipsOff(); return; }
    d.remove();
    if (b.dataset.a === 'intro') return intro(true);
    showMe(b.dataset.r);
  });
}
function showMe(id) {
  tel.log('showMe', { id });
  if (id === 'factory') return openFactory();
  if (id === 'task') { const k = T.siteKey(state) || T.benchKey(state); return k ? openTask(k) : openPlan(); }
  K.replay(state, id); save(); clearSel();
  const c = K.card(state, id, coachUi());
  if (!c) return;
  if (c.live) showCoach({ ...c, mode: 'lesson', forced: true });
  // nothing on the board for it right now: the picture alone, until closed
  else showCoach({ ...c, mode: 'demo', kind: 'info', ms: 8000, focus: {} });
}

// ---------------------------------------------------------------- task guidance (v0.16)
// Lessons say how a mechanic works; task guidance helps finish what you are working
// on. Tap the top bar, a truck's ticket or the Workbench: a sheet shows every part
// that job needs, how each is made (the producer, every level up to the goal, the
// Toy Press recipe for toys), what is on the board, what is delivered and what is
// missing. "Guide me" walks through it on the board, one step at a time, until the
// job is done: the source and the destination of each step glow, the parts of that
// chain are ringed and the part that is already at the goal level is marked to keep.
// The first building, the first robot and the first truck are walked through by the
// tutorial from start to finish (once each; skipped when already done).
let task = null, lastEv = new Set(), guard = null;
// lessons a task step already teaches: while a task runs they come inside its card
const ABSORB = Object.fromEntries(['merge', 'make', 'build', 'press', 'bench', 'truck', 'rescue', 'refill', 'fuel', 'gift', 'bin', 'bot-pup', 'upgrade', 'wrench', 'capsule', 'box', 'swap'].map(k => [k, 1]));
const STEP_EV = { merge: 'merged', room: 'merged', make: 'spawned', press: 'fed', site: 'supplied', bench: 'slotted', truck: 'delivered', fuel: 'fueled', rescue: 'refilled', refill: 'refilled', open: 'opened', bin: 'recycled' };
const doneCount = key => T.objective(state, key)?.needs.filter(n => n.done).length || 0;
function startTask(key, first = -1, id = null, { auto = false } = {}) {
  const o = key && T.objective(state, key); if (!o) return;
  // explicit: the player chose it (Guide me); auto: the guide offered it (a building ready, a Workbench part)
  task = { key, first, id, auto, explicit: !id && !auto, kind: o.kind, name: o.name, icon: o.icon, sig: '', since: moves, done: doneCount(key), mark: { built: state.built.length, assembled: state.stats.assembled || 0, delivered: state.stats.delivered || 0 } };
  tel.log('task', { key, by: id || (auto ? 'guide' : 'player') }); clearHint();
  if (!state.tut.done.task) { state.tut.done.task = 1; save(); }
  if (coachCard && coachCard.mode !== 'task') hideCoach(true);
  coachUntil = 0; if (!coachBusy()) tickTask();
}
function endTask(why) {
  if (!task) return;
  if (task.id) { state.tut.done[task.id] = 1; save(); }
  if (task.auto) quiet[task.key] = moves + 15; // offered, not wanted: the goal chip keeps it, the card waits
  tel.log('taskEnd', { key: task.key, why });
  task = null; markChain(null); if (coachCard?.mode === 'task') hideCoach();
}
// another objective came first: this one steps aside without being marked done
function suspendTask() { if (!task) return; tel.log('taskEnd', { key: task.key, why: 'suspended' }); task = null; markChain(null); if (coachCard?.mode === 'task') hideCoach(true); }
function finishTask() {
  const t = task, m = t.mark; task = null; markChain(null);
  if (t.id) { state.tut.done[t.id] = 1; save(); }
  const text = t.kind === 'site' && state.built.length > m.built ? `${t.name} built!` : t.kind === 'bench' && (state.stats.assembled || 0) > m.assembled ? `${t.name} built!` : t.kind === 'order' && (state.stats.delivered || 0) > m.delivered ? 'Sold! Coins pay for refills' : null;
  tel.log('taskEnd', { key: t.key, why: text ? 'done' : 'gone' });
  if (!text) { if (coachCard?.mode === 'task') hideCoach(); return; }
  const next = t.kind === 'site' ? C.nextProject(state) : null;
  showCoach({ id: 'task-done', mode: 'ok', kind: 'do', demo: [t.icon], do: text, why: next ? `Next goal: ${next.name}. Tap the top bar for its parts` : t.kind === 'bench' ? 'Its job is shown above the robot' : '', get: '', ms: 2600 });
  sfx('discover'); buzz('tap'); coachUntil = performance.now() + 2800;
}
function tickTask() {
  const st = T.nextStep(state, task.key, task.first);
  if (st.k === 'done') return finishTask();
  const dn = doneCount(task.key);
  if (dn > task.done) {
    // a part went into the building or the robot: confirm it, then on to the next part
    const o = T.objective(state, task.key), left = o.needs.length - dn; task.done = dn; task.sig = '';
    showCoach({ id: 'task-part', mode: 'ok', kind: 'do', demo: [task.icon], do: `${o.kind === 'bench' ? 'In!' : 'Delivered!'} ${left} more part${left > 1 ? 's' : ''}`, why: '', get: '', ms: 1500 });
    coachUntil = performance.now() + 1600; return;
  }
  const sig = [st.k, st.from, st.at, st.slot, st.need].join(':');
  if (task.sig !== sig) {
    // the step changed: if the player just did it, a small check confirms it
    const prev = coachCard?.mode === 'task' ? coachCard.step : null;
    if (prev && lastEv.has(STEP_EV[prev.k])) stepOk(prev);
    task.sig = sig; task.since = moves;
  } else if (moves - task.since >= 12) { endTask('ignored'); coachUntil = performance.now() + 1500; return; } // left alone: the top bar still has it
  if (coachCard?.mode === 'task' && coachCard.sig === sig) return;
  showTask(st, sig);
}
const tickSoon = () => setTimeout(() => { if (task && !coachBusy() && (!coachCard || coachCard.mode === 'task')) { if (guideNow().key === task.key) tickTask(); else coachTick(); } }, 60);
function stepOk(prev) {
  const at = prev.pin && signEl ? centerOf(signEl) : prev.slot ? null : prev.at >= 0 ? cellPt(prev.at) : null;
  if (at && !reduced) { const ring = document.createElement('i'); ring.className = 'okRing'; ring.style.left = at.x + 'px'; ring.style.top = at.y + 'px'; fx.appendChild(ring); setTimeout(() => ring.remove(), 900); }
  coachEl.classList.remove('stepok'); void coachEl.offsetWidth; coachEl.classList.add('stepok'); buzz('tap');
}
const focusOf = st => ({ from: st.from, at: st.at, pin: !!st.pin, slot: st.slot, bin: !!st.bin, factory: st.k === 'take' });
function showTask(st, sig) {
  const was = coachEl.classList.contains('stepok');
  hideCoach(true);
  const o = T.objective(state, task.key), goal = st.goal || { c: st.c, t: st.t };
  const [lid, teach] = T.teachOf(state, st.k);
  // v0.26 variants: the explaining line once, then only the step (P1 repeats it until the player does it)
  const learn = coachOn() && lid && !state.tut.done[lid] && !(state.cx && state.tut.shown[lid]) ? teach : '';
  if (learn && !state.tut.shown[lid]) { state.tut.shown[lid] = 1; save(); }
  coachCard = { mode: 'task', kind: 'do', id: 'task', sig, step: st, live: true, focus: focusOf(st), t0: performance.now(), atMove: moves, ms: 0 };
  const done = o.needs.filter(n => n.done).length;
  // v0.18: what kind of job (building, robot, truck) in its own colour, the name, how far along; one step below
  const head = o.kind === 'order' ? `<i class="kind k-order">TRUCK</i>${o.name} · ${o.reward} coins` : `<i class="kind k-${o.kind}">${o.kind === 'bench' ? 'ROBOT' : 'BUILD'}</i>${o.name} ${done}/${o.needs.length}`;
  const why = o.kind === 'order' ? '' : st.goal && (st.goal.c !== st.c || st.goal.t !== st.t) ? `for the ${C.itemName(st.goal.c, st.goal.t)}` : '';
  coachEl.className = `coach show m-task k-do t-${o.kind}` + (was ? ' stepok' : '');
  // v0.21: the job's own art (building, robot, truck) marks whose step this is; the chain opens on demand
  const chain = ['site', 'truck', 'bench', 'benchStore'].includes(st.k) ? '' : stepChain(goal, st);
  coachEl.innerHTML = `<span class="tjob k-${o.kind}"><img src="${ART(o.icon)}" alt=""></span><span class="thead"><small>${head}</small></span>` +
    `<span class="txt"><b>${stepWords(st)}</b>${learn ? `<span>${learn}</span>` : why && !chain ? `<span>${why}</span>` : ''}</span>` +
    (chain ? `<button type="button" class="chainBtn" aria-label="How it is made"><img src="${ART(goal.c + goal.t)}" alt=""></button><span class="tline">${chain}</span>` : '') +
    `<button type="button" class="cskip" aria-label="Hide the guide">✕</button>`;
  coachEl.dataset.id = 'task'; coachEl.setAttribute('aria-label', [T.stepText(state, st), learn, T.purpose(state, st)].filter(Boolean).join('. '));
  markTargets(); markChain(goal); placeCoach();
  if (!reduced) setTimeout(() => { if (coachCard?.mode === 'task' && coachCard.sig === sig) coachHand(); }, 350);
  renderGoal(C.nextProject(state));
}
// v0.21: a delivery step says the same thing as the button right beside it, in as few words
const stepWords = st => (st.k === 'site' ? (C.onLot(state) ? (st.ready >= st.left ? 'Tap the building site to finish' : 'Drag the part onto the building site') : `Tap the pin or ${st.ready >= st.left ? 'Finish' : 'Deliver'}`) : T.stepText(state, st));
// the parts of the goal's chain on the board: ringed on the way up, marked at the goal level
function markChain(goal) {
  document.querySelectorAll('.tchain, .ttarget').forEach(e => e.classList.remove('tchain', 'ttarget'));
  if (!goal || coachCard?.mode !== 'task') return;
  const { up, at } = T.chainCells(state, goal.c, goal.t);
  const mine = i => cells[i].classList.contains('tsrc') || cells[i].classList.contains('tdst');
  // v0.18: only the step's own two cells glow; parts already at the goal level get a small 'keep' tick (no more rings on the way up)
  void up; at.forEach(i => { if (!mine(i)) cells[i].classList.add('ttarget'); });
}
// ---- pictures of a chain: the producer, each level (how many are on the board), the goal
const nodeHtml = (art, cls = '', n = 0, tag = '') => `<i class="tn ${cls}${n ? ' has' : ''}"><img src="${ART(art)}" alt="">${n ? `<u>×${n}</u>` : ''}${tag ? `<s>${tag}</s>` : ''}</i>`;
function chainHtml(r, st, goalTag = 'GOAL') {
  const now = st && st.c === r.c ? st : null;
  const gen = nodeHtml(r.gen, 'gen' + (r.locked ? ' lock' : '') + (now && (now.k === 'make' || now.k === 'refill' || now.k === 'rescue' || now.k === 'fuel') && st.at === r.genAt ? ' now' : ''));
  return gen + r.parts.map(p => '<b>›</b>' + nodeHtml(p.c + p.t, (p.target ? 'goal' : '') + (now && (now.k === 'merge' || now.k === 'room') && now.t === p.t ? ' now' : '') + (p.target && p.n ? ' ok' : ''), p.n, p.target ? goalTag : '')).join('');
}
function pressHtml(r, st) {
  const pa = ART(state.powered ? 'mach-press2' : 'mach-press');
  if (r.locked) return nodeHtml('toy' + r.t, 'goal lock', r.toys, 'GOAL') + `<em class="tlock">${r.locked === 'crates' ? 'Found in crates and gifts' : 'Unlocks with the ' + r.locked}</em>`;
  return r.inputs.map(inp => nodeHtml(inp.c + inp.t, (inp.loaded ? 'in' : '') + (st?.k === 'press' && st.c === inp.c ? ' now' : ''), inp.loaded ? 0 : T.count(state, inp.c, inp.t), inp.loaded ? 'IN' : '')).join('<b>+</b>') +
    `<b>→</b><i class="tn press${st?.k === 'press' ? ' now' : ''}"><img src="${pa}" alt=""></i><b>=</b>` + nodeHtml('toy' + r.t, 'goal' + (r.toys ? ' ok' : ''), r.toys, 'GOAL');
}
// the card's strip: the chain the current step works on
function stepChain(goal, st) {
  const r = T.recipe(state, goal.c, goal.t);
  if (r.kind === 'chain') return chainHtml(r, st);
  const side = st.side || (C.PRESS_INPUTS.includes(st.c) && st.k !== 'press' ? st.c : null);
  if (side && r.inputs.length) { const inp = r.inputs.find(x => x.c === side); return chainHtml(inp, st, 'NEED') + `<b>→</b><i class="tn press"><img src="${ART(state.powered ? 'mach-press2' : 'mach-press')}" alt=""></i><b>=</b>` + nodeHtml('toy' + goal.t, 'goal', r.toys, 'GOAL'); }
  return pressHtml(r, st);
}
// ---- the task sheet: every part of a job, how it is made, and where it stands
const STATUS = { done: ['✓ Delivered', 'done'], ready: ['Ready', 'ready'], stored: ['In Storage', 'ready'], missing: ['To make', 'miss'] };
// the three kinds of jobs, named the same everywhere (task card, task sheet)
const KIND = { site: 'BUILDING', bench: 'ROBOT', order: 'TRUCK ORDER · OPTIONAL' };
// a part that is ready goes where it belongs, straight from the sheet
function deliverNeed(o, k) {
  if (o.kind === 'site') return doBuild();
  if (o.kind === 'order') return tryDeliver(o.slot);
  const bi = C.bench(state), at = T.alloc(state, o)[k];
  if (at >= 0) return doDrop(at, bi, false);
  if (at === T.STORE) return benchStore(bi);
}
function openTask(key, { fresh = false } = {}) {
  const o = key && T.objective(state, key); if (!o) return;
  document.querySelector('.taskSheet')?.remove();
  document.querySelectorAll('.banner').forEach(n => n.remove()); // a sheet replaces any passing banner
  sfx(fresh ? 'servo' : 'select'); tel.count('taskSheet'); tel.log('taskSheet', { key });
  const st = T.status(state, o), done = st.filter(x => x === 'done').length, allIn = st.every(x => x === 'ready' || x === 'stored');
  const sub = o.kind === 'site' ? 'Make these parts. Deliver puts ready ones into the building.' : o.kind === 'order' ? `Optional buyer: pays <b>${o.reward} coins</b>${o.special ? ' and a gift' : ''}. Tap the truck when every part is ready.` : `Drop these parts on the Workbench. <b>${o.role}:</b> ${o.perk}`;
  const rows = o.needs.map((n, k) => {
    const r = T.recipe(state, n.c, n.t), [lab, cls] = STATUS[st[k]];
    const label = st[k] === 'done' && o.kind === 'bench' ? '✓ In' : lab;
    const how = r.kind === 'chain' ? `<span class="tline">${chainHtml(r)}</span>${r.locked ? `<em class="tlock">Unlocks with the ${r.locked}</em>` : ''}`
      : `<span class="tline">${pressHtml(r)}</span>${r.inputs.map(inp => `<span class="tline sub">${chainHtml(inp, null, 'NEED')}</span>`).join('')}${r.locked ? '' : `<em class="tnote">Level ${r.inTier} metal + level ${r.inTier} wood${r.bonus ? `, +${r.bonus} powered` : ''}. Toy level = the lower part</em>`}`;
    // v0.17: the production line that can make it for you
    const line = st[k] === 'missing' && linesOn() && C.jobOpen(state, n.c) ? (() => { const cap = C.targetMax(state), lt = Math.min(cap, n.t), ws = C.workers(state, n.c).length, L = state.lines[n.c], on = L.target === 'auto' ? C.lineTarget(state, n.c) === lt : L.target === lt;
      return `<em class="tline2"><img src="${ART('icon-robot')}" alt="">${C.LINES[n.c]}${ws ? (on ? ` is making level ${lt}` : C.v1(state) ? ' makes it when it is next' : `: set it to Lv ${lt}`) : ': give it a robot'}${n.t > cap ? `, then merge up to ${n.t}` : ''}</em>`; })() : '';
    // v0.18: Deliver delivers (Guide me guides): two different buttons for two different things
    const has = st[k] === 'ready' || st[k] === 'stored', canGo = has && (o.kind !== 'order' || allIn);
    return `<div class="trow s-${cls}"><span class="ttop"><b>${C.itemName(n.c, n.t)}</b><span class="tst">${label}</span>${st[k] === 'done' || (has && !canGo) ? '' : canGo ? `<button type="button" class="tdo" data-do="${k}">${o.kind === 'order' ? 'Sell' : 'Deliver'}</button>` : `<button type="button" data-k="${k}">Guide me</button>`}</span>${how}${line}</div>`;
  }).join('');
  const plan = o.kind === 'site' ? `<button type="button" data-a="plan" class="tsPlan${state.tut.done.plan ? '' : ' tdst'}"><img src="${ART('icon-rocket')}" alt="">Rocket Plan ${state.built.length}/${C.PROJECTS.length}</button>` : '';
  const d = document.createElement('div'); d.className = 'bookSheet taskSheet';
  d.innerHTML = `<div class="sheet">${fresh ? '<span class="newTag">NEW: ROBOT WORKBENCH</span>' : ''}<header><b><img class="hi" src="${ART(o.icon)}" alt="">${o.name}</b><span>${done}/${o.needs.length}</span></header><small class="kind k-${o.kind}">${KIND[o.kind]}</small>` +
    `<p class="psub">${sub}</p><div class="tlist">${rows}</div><div class="pt">${plan}${linesOn() && st.some(x => x === 'missing') ? `<button type="button" data-a="factory" class="tsFac"><img src="${ART('icon-robot')}" alt="">Factory</button>` : ''}${st.some(x => x !== 'done') ? '<button type="button" data-a="guide" class="tgo">Guide me</button>' : ''}</div><footer>Tap outside to close</footer></div>`;
  app.appendChild(d);
  d.addEventListener('pointerdown', e => {
    const b = e.target.closest?.('button');
    if (!b) { if (!e.target.closest('.sheet')) d.remove(); return; }
    e.stopPropagation(); d.remove();
    if (b.dataset.a === 'plan') return openPlan();
    if (b.dataset.a === 'factory') return openFactory();
    if (b.dataset.do !== undefined) return deliverNeed(o, +b.dataset.do);
    startTask(key, b.dataset.k !== undefined ? +b.dataset.k : -1);
  });
}
// a merge that would use up a part something is waiting for (for a bigger part nothing
// needs) asks once: drop again within a few seconds to merge anyway
function guardMerge(from, to) {
  const om = T.overMerge(state, from, to); if (!om) return false;
  const k = [from, to].sort().join('>');
  if (guard && guard.k === k && performance.now() - guard.t < 6000) { guard = null; tel.log('overMerge', { c: om.c, t: om.t, anyway: 1 }); return false; }
  guard = { k, t: performance.now() }; tel.log('overMerge', { c: om.c, t: om.t });
  sfx('error'); shake(to); renderCell(from);
  [from, to].forEach(i => { cells[i].classList.remove('keep'); void cells[i].offsetWidth; cells[i].classList.add('keep'); setTimeout(() => cells[i].classList.remove('keep'), 1600); });
  toast(`<img src="${ART(om.c + om.t)}" alt=""><span><small>KEEP IT: ${om.for.toUpperCase()} NEEDS IT</small>Drop again to merge anyway</span>`, 2800);
  return true;
}
// tapping a part says what it is on its way to
function partGoal(x) {
  const f = T.forWhat(state, x); if (!f) return null;
  const what = f.o.kind === 'order' ? `the ${f.o.name.toLowerCase()}` : `the ${f.o.name}`;
  if (f.exact) return `<img src="${ART(x.c + x.t)}" alt=""><span><small>READY · KEEP IT FOR ${what.replace(/^the /, '').toUpperCase()}</small>${C.itemName(x.c, x.t)}</span>`;
  const to = f.press ? 'toy' + f.n.t : f.n.c + f.n.t, lv = f.press ? f.n.t - T.bonus(state) : f.n.t;
  return `<img src="${ART(x.c + x.t)}" alt=""><b class="plus">→</b><img src="${ART(to)}" alt=""><span><small>FOR ${what.replace(/^the /, '').toUpperCase()}</small>${f.press ? `Level ${lv}, then press: ${C.itemName(f.n.c, f.n.t)}` : `Merge to level ${lv}: ${C.itemName(f.n.c, f.n.t)}`}</span>`;
}

// ---------------------------------------------------------------- hints
let idleT, hinted = [], hand = null;
function clearHint() { hinted.forEach(i => cells[i].classList.remove('hint')); hinted = []; if (!drag) $('factory')?.classList.remove('hot'); if (hand) { hand.remove(); hand = null; } }
function idle(soft) { clearHint(); clearTimeout(idleT); idleT = setTimeout(showHint, !state.built.length ? 1200 : soft ? 7000 : 5000); }
function showHint() {
  if (drag || building || delivering || document.querySelector('.disc, .bookSheet')) return idle();
  if ((coachCard?.mode === 'lesson' || coachCard?.mode === 'task') && coachCard.live) { coachHand(); return; } // the lesson shows its own move
  if (task) return; // a guided task is between cards: no other hint meanwhile
  // v0.18: the quiet hint is the guide's own next step (never a different idea of what to do)
  const d = guideNow(), a = d.step;
  if (!a || !['hint', 'build', 'bench'].includes(d.by)) return;
  const teach = state.built.length < 2;
  // v0.25 (P1): past the first buildings the quiet hint is a glow, never a pointing hand
  const hintHand = (p, q) => (state.built.length < 3 ? pointHand(p, q) : a.k === 'take' ? factoryEl.classList.add('hot') : null);
  if (a.k === 'site') { if (signEl) hintHand(centerOf(signEl), null); return; }
  if (a.k === 'truck') { const b = vehicles.get(a.slot)?._b; if (b && state.stats.delivered < 2) hintHand(centerOf(b), null); return; }
  if (a.k === 'take' || a.k === 'benchStore') { if (a.k === 'take') hintHand(storePt(), null); else if (a.at >= 0) { hinted = [a.at]; cells[a.at].classList.add('hint'); } return; }
  if (a.k === 'upgrade') { hinted = [a.from, a.at]; hinted.forEach(i => cells[i].classList.add('hint')); return; }
  if (a.k === 'refill') { hinted = [a.at]; cells[a.at].classList.add('hint'); return; } // costs coins: shown, never pushed
  if (a.from >= 0 && a.at >= 0) { hinted = [a.from, a.at]; hinted.forEach(i => cells[i].classList.add('hint')); if (teach || a.k !== 'merge' || state.stats.merges < 3) hintHand(cellPt(a.from), cellPt(a.at)); return; }
  if (a.from >= 0 && a.bin) { hinted = [a.from]; cells[a.from].classList.add('hint'); return hintHand(cellPt(a.from), centerOf($('bin'))); }
  if (a.at >= 0) { hinted = [a.at]; cells[a.at].classList.add('hint'); if (teach || a.k !== 'make' || state.stats.taps < 8) hintHand(cellPt(a.at), null); }
}
function pointHand(a, b) {
  if (reduced) return;
  hand = document.createElement('div'); hand.className = 'hand';
  hand.innerHTML = '<svg viewBox="0 0 48 48"><path d="M19 4c2 0 3.5 1.5 3.5 3.5V20l1.2-.6c1.6-.8 3.6-.1 4.3 1.6l.3.6 1.3-.5c1.7-.6 3.5.3 4.1 2l.2.5 1-.3c1.8-.5 3.6.6 4 2.4l1.6 7.4c.6 3-.3 6.2-2.5 8.4L34 44H18l-7.4-10.4a3.5 3.5 0 0 1 4.9-4.9l.5.4V7.5C16 5.5 17.3 4 19 4z" fill="#fff" stroke="#3a2a1e" stroke-width="2.4" stroke-linejoin="round"/></svg>';
  Object.assign(hand.style, { left: a.x - 10 + 'px', top: a.y + 'px' }); fx.appendChild(hand);
  const kf = b ? [{ transform: 'translate(0,0) scale(1)' }, { transform: 'translate(0,0) scale(.85)', offset: 0.15 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(.85)`, offset: 0.65 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(1)`, opacity: 1, offset: 0.8 }, { transform: `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(1)`, opacity: 0 }]
    : [{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(-6px) scale(.85)' }, { transform: 'translateY(0) scale(1)' }];
  hand.animate(kf, { duration: b ? 1700 : 800, iterations: Infinity });
}

// ---------------------------------------------------------------- settings
// the sound button cycles: music + sounds -> sounds only -> off
$('mute').onclick = () => {
  unlockAudio(); prefs.sound = { all: 'sfx', sfx: 'off', off: 'all' }[prefs.sound]; prefs.muted = prefs.sound === 'off';
  applySound(); store.set('pf6-prefs', JSON.stringify(prefs)); renderHud(); if (prefs.sound !== 'off') sfx('select');
  toast(`<span style="padding-left:8px">${SOUND_LABEL[prefs.sound]}</span>`, 1200); tel.log('sound', { mode: prefs.sound });
};
$('book').onclick = () => { unlockAudio(); openBook(); };
// a new factory starts everything over: the board, every tutorial and the Rocket Plan intro
// v0.22: an in-game question (a native confirm() can be blocked inside a portal's iframe)
$('restart').onclick = () => {
  if (document.querySelector('.choice')) return;
  const d = document.createElement('div'); d.className = 'choice confirm';
  d.innerHTML = `<div class="sheet"><header><b>Start a new factory?</b><span>Your current board is lost</span></header><button type="button" data-k="yes"><b>Start over</b></button><button type="button" data-k="no"><b>Keep playing</b></button></div>`;
  app.appendChild(d);
  d.addEventListener('click', async ev => {
    const k = ev.target.closest('button')?.dataset.k; if (!k && ev.target !== d) return; d.remove(); if (k !== 'yes') return;
    resetting = true; for (const k of [SAVE, ...(CXQ ? [] : C.OLD_SAVE_KEYS)]) store.remove(k); store.set('pf-reset-at', Date.now()); clearLegacy();
    tel.log('restart'); funnel.end('restart'); PF.dataSet(SAVE, ''); await PF.flush(); location.reload();
  });
};
$('help').onclick = () => { unlockAudio(); openHelp(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') { clearSel(); const d = document.querySelector('.disc, .bookSheet'); if (d?.classList.contains('helpSheet')) d.remove(); else d?.dispatchEvent(new Event('pointerdown')); } });
// the tab goes to the background: save, and tell the portal gameplay paused (it resumes on return)
document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); PF.flush(); funnel.hidden(); PF.setPlaying(false); } else if (booted) PF.setPlaying(true); });
addEventListener('pagehide', () => { save(); PF.flush(); funnel.end('pagehide'); });
addEventListener('error', e => funnel.error(e.message, booted ? 'run' : 'boot'));
addEventListener('unhandledrejection', e => funnel.error('rejection: ' + (e.reason?.message || e.reason), booted ? 'run' : 'boot'));
setInterval(() => { tel.tick(1000, !document.hidden); funnel.tick(); }, 1000);
addEventListener('resize', layout);

// ---------------------------------------------------------------- boot

// ---------------------------------------------------------------- v0.17 the factory: lines, Storage, launches
// The Factory button (bottom bar, from the Robot Line) opens the factory sheet: each
// production line with its robots, the level it makes, its speed and its Storage, the
// dispatch dock, and every robot's job. Lines run on a one-second clock (core tick), and
// on return the time away is caught up in one go (up to four hours, until Storage is full).
const factoryEl = $('factory');
factoryEl.querySelector('img').src = ART('icon-robot');
factoryEl.addEventListener('click', e => { e.stopPropagation(); unlockAudio(); clearHint(); openFactory(); });
const storePt = () => centerOf(factoryEl);
const stored = () => Object.values(state.store || {}).reduce((a, b) => a + b, 0);
const linesOn = () => !!state.lines && state.built.includes('robot');
const STAGE_ART = ['icon-toyshop', 'icon-robot', 'icon-machine', 'icon-rocket'];
const fmtSec = x => (x < 90 ? `${Math.round(x)} s` : x < 5400 ? `${Math.round(x / 60)} min` : `${(x / 3600).toFixed(1)} h`);
function renderFactory() {
  const on = linesOn(); app.classList.toggle('s-lines', on); if (C.v1(state)) renderChip(); if (!on) return;
  const n = stored(); factoryEl.querySelector('.fbadge').textContent = n ? String(n) : '';
  const working = C.LINE_IDS.some(c => C.lineRate(state, c) > 0 && !['full', 'inputs', 'idle', 'low'].includes(state.lines[c].wait));
  factoryEl.classList.toggle('busy', working); app.classList.toggle('lines-busy', working); C.v1(state) ? renderChip() : renderBoost();
  // v0.25: the belt on the street runs while the lines work and stops when they wait
  $('life')?.querySelectorAll('.onBelt').forEach(b => b.getAnimations().forEach(a => (working ? a.play() : a.pause())));
  renderMaking();
  // robots with no job: the button asks to be opened
  factoryEl.classList.toggle('ask', state.robots.some(r => !r.job) || (!C.v1(state) && C.LINE_IDS.some(c => state.lines[c].wait === 'full')));
  factoryEl.setAttribute('aria-label', `Factory: ${n} parts in Storage${working ? ', lines working' : ''}`);
}
function lineStatus(c) {
  const L = state.lines[c], ws = C.workers(state, c);
  if (!C.jobOpen(state, c)) return c === 'power' ? 'Opens with the Charger' : 'Needs the Toy Press';
  if (!ws.length) return 'No robot: pick one under Robots';
  if (L.wait === 'full') return 'Storage full: use, sell or upgrade';
  if (L.wait === 'idle') return 'Auto: nothing needed right now';
  if (L.wait === 'inputs' || L.wait === 'low') { const it = C.lineTarget(state, c) - T.bonus(state); return it >= 1 ? `Waiting for level ${it} metal + wood in Storage` : 'Set a higher toy level'; }
  const t = C.lineTarget(state, c), cost = c === 'toy' ? C.value(Math.max(1, t - T.bonus(state))) : C.value(t), r = C.lineRate(state, c);
  return `A ${C.itemName(c, t)} every ${fmtSec(cost / r)}`;
}
let fsheet = null;
function openFactory(scroll) {
  if (!linesOn()) return;
  document.querySelectorAll('.banner').forEach(n => n.remove());
  sfx('select'); tel.count('factory');
  if (!state.tut.done.lines) { state.tut.done.lines = 1; save(); onLearned(['lines']); }
  fsheet?.remove();
  fsheet = document.createElement('div'); fsheet.className = 'bookSheet factorySheet';
  fsheet.innerHTML = '<div class="sheet"></div>';
  app.appendChild(fsheet); drawFactory();
  if (scroll) fsheet.querySelector(`[data-sec="${scroll}"]`)?.scrollIntoView({ block: 'nearest' });
  fsheet.addEventListener('pointerdown', e => { if (e.target === fsheet || e.target.closest('footer')) { fsheet.remove(); fsheet = null; renderFactory(); idle(); } });
  fsheet.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; e.stopPropagation();
    if (C.v1(state) && factoryActV1(b)) return;
    const c = b.closest('[data-c]')?.dataset.c, a = b.dataset.a, L = c && state.lines[c];
    let r = null;
    if (a === 'take') r = C.takeOut(state, b.dataset.k);
    if (a === 'minus' || a === 'plus') { const cur = L.target === 'auto' ? C.lineTarget(state, c) || 2 : L.target; r = C.setTarget(state, c, Math.max(1, Math.min(C.targetMax(state), cur + (a === 'plus' ? 1 : -1)))); }
    if (a === 'auto') r = C.setTarget(state, c, L.target === 'auto' ? (C.lineTarget(state, c) || L.base || 2) : 'auto');
    if (a === 'up') r = C.upgradeLine(state, c);
    if (!r) return;
    if (!r.ok) { sfx('error'); b.animate([{ transform: 'translateX(-3px)' }, { transform: 'translateX(3px)' }, { transform: 'none' }], 200); if (r.reason === 'coins') toast(`<img src="${ART('world-coin')}" alt=""><span><small>${C.lineUpCost(state, c) - state.coins} MORE COINS</small>Sell to trucks, or ship from Storage</span>`); if (r.reason === 'full') toast('<span><small>BOARD FULL</small>Merge or sell first</span>'); return; }
    apply(r); tel.log('factory', { a, c });
    if (a === 'take') { const e2 = r.events[0], to = cellPt(e2.to); setArt(e2.to, null); flyImg(ART(e2.c + e2.t), centerOf(b), to, { size: to.w, dur: 420, arc: -60 }).then(() => { renderCell(e2.to, 'land'); markWants(); }); sfx('click'); }
    if (a === 'up') { sfx('upgrade'); buzz('big'); plus(`${C.LINES[c]} level ${state.lines[c].lv}`, centerOf(b), 'big'); }
    if (a !== 'take') sfx('select');
    renderHud(true); drawFactory(); renderFactory(); tickSoon();
  });
  fsheet.addEventListener('change', e => {
    const sel = e.target.closest('select'); if (!sel) return;
    const r = C.setJob(state, sel.dataset.r, sel.value || null); if (!r.ok) { sfx('error'); drawFactory(); return; }
    apply(r); sfx('clamp'); tel.log('assign', { id: sel.dataset.r, job: sel.value }); drawFactory(); renderFactory(); renderBots();
  });
}
function drawFactory() {
  if (!fsheet) return;
  if (C.v1(state)) { fsheet.classList.add('one'); return drawFactoryV1(); }
  const st = C.stageOf(state), S = C.STAGES[st], cap = C.storeCap(state), auto = C.autoOpen(state);
  const bots = r => `<img src="${ART('bot-' + r.id)}" alt="${C.BLUEPRINTS.find(b => b.id === r.id)?.name}" class="${r.g ? 'g' : ''}">`;
  const line = c => {
    const L = state.lines[c], open = C.jobOpen(state, c), ws = C.workers(state, c), t = C.lineTarget(state, c), shown = L.target === 'auto' ? t : L.target;
    const keys = Object.keys(state.store).filter(k => k.replace(/\d+$/, '') === c).sort((a, b) => +b.slice(c.length) - +a.slice(c.length));
    const up = C.lineUpCost(state, c);
    return `<div class="fline${open ? '' : ' locked'}${ws.length ? '' : ' empty'}" data-c="${c}">
      <span class="fhead"><img class="fic" src="${ART(c === 'toy' ? 'mach-press' : 'gen-' + C.CHAINS[c].gen)}" alt=""><span class="fname"><b>${C.LINES[c]}</b><small>${lineStatus(c)}</small></span><span class="fw">${ws.map(bots).join('') || '<i>—</i>'}</span></span>
      ${open && ws.length ? `<span class="fctl"><span class="ftier"><button type="button" data-a="minus" aria-label="Lower level"${L.target !== 'auto' && L.target <= 1 ? ' disabled' : ''}>−</button>${shown ? `<img src="${ART(c + shown)}" alt="${C.itemName(c, shown)}">` : '<img class="none" src="' + ART(c + '1') + '" alt="">'}<b>Lv ${shown || '–'}</b><button type="button" data-a="plus" aria-label="Higher level"${L.target !== 'auto' && L.target >= C.targetMax(state) ? ' disabled' : ''}>+</button></span>
        ${auto ? `<button type="button" class="fauto${L.target === 'auto' ? ' on' : ''}" data-a="auto">Auto</button>` : ''}
        <button type="button" class="fup" data-a="up"${up ? '' : ' disabled'}>${up ? `Speed ${L.lv}→${L.lv + 1}<span><img src="${ART('world-coin')}" alt="">${up}</span>` : `Speed ${L.lv} · max`}</button></span>
      ` : ''}${open && (ws.length || keys.length) ? `<span class="fstore"><small>${C.storeCount(state, c)}/${cap}</small>${keys.map(k => `<button type="button" data-a="take" data-k="${k}" aria-label="Take a ${C.itemName(c, +k.slice(c.length))} out"><img src="${ART(k)}" alt=""><u>${state.store[k]}</u></button>`).join('')}</span>` : ''}
    </div>`;
  };
  const jobs = [['', 'Own talent only'], ...C.JOBS.filter(j => C.jobOpen(state, j)).map(j => [j, C.JOB_NAME[j]])];
  const ships = C.workers(state, 'ship');
  fsheet.querySelector('.sheet').innerHTML = `<header><b>Factory</b><span>Stage ${st + 1}/4</span></header>
    <p class="fstage"><img src="${ART(STAGE_ART[st])}" alt=""><span><b>${S.name}</b><small>${S.does}</small></span></p>
    <div class="frobots" data-sec="robots"><b>Robots</b>${state.robots.length ? state.robots.map(r => { const bp = C.BLUEPRINTS.find(b => b.id === r.id); return `<label class="frob">${bots(r)}<span><b>${bp.name}</b><small>${Math.round(r.made || 0)} parts of work made</small></span><select data-r="${r.id}" aria-label="${bp.name}'s job">${jobs.map(([j, nm]) => `<option value="${j}"${(r.job || '') === j ? ' selected' : ''}>${nm}</option>`).join('')}</select></label>`; }).join('') : '<small class="fnote">Build robots at the Workbench: each one runs a line.</small>'}</div>
    <div class="flines" data-sec="lines">${C.LINE_IDS.map(line).join('')}
    ${C.jobOpen(state, 'ship') ? `<div class="fline dock" data-c=""><span class="fhead"><img class="fic" src="${ART('veh-truck')}" alt=""><span class="fname"><b>Dispatch</b><small>${ships.length ? `Ships a truck Storage can fill every ${fmtSec(C.SHIP_SEC / ships.reduce((n, r) => n + (r.g ? 1.5 : 1), 0) / (state.perks?.rush ? 2 : 1))}` : 'No robot: trucks wait for you'}</small></span><span class="fw">${ships.map(bots).join('') || '<i>—</i>'}</span></span></div>` : `<p class="fnote">Machine Shop: lines on Auto, and a robot can ship trucks.</p>`}</div>
    ${Object.keys(state.perks || {}).length ? `<p class="fperks">${Object.entries(state.perks).map(([k, v]) => `<span>${C.PERKS[k].name} ×${v}</span>`).join('')}</p>` : ''}
    <footer>Lines keep working while you are away (up to 4 h) until Storage is full. Tap a stored part to take it out; drag a spare part onto Factory to store it. Tap here to close</footer>`;
}
// Workbench from Storage: the parts fly in from the Factory button
async function benchStore(i) {
  const r = C.benchFromStore(state); if (!r.ok) return openBlueprint();
  const to = cellPt(i), sl = r.events.filter(e => e.type === 'slotted');
  await Promise.all(sl.map((e, n) => flyImg(ART(e.c + e.t), storePt(), to, { size: to.w, dur: 500, arc: -80, scaleTo: 0.5, delay: n * 100 })));
  apply(r); sfx('clamp'); renderCell(i, 'squash'); renderFactory();
  if (r.events.some(e => e.type === 'assembled')) play(r.events.filter(e => e.type !== 'slotted')).then(idle); else { plus(`${sl.length} part${sl.length > 1 ? 's' : ''} in`, to, 'gift'); idle(); }
}
// a spare part dragged onto the Factory button goes into Storage
function doStash(i) {
  const x = state.cells[i], r = C.stash(state, i);
  if (!r.ok) { sfx('error'); renderCell(i); toast(r.reason === 'full' ? `<img src="${ART(x.c + x.t)}" alt=""><span><small>STORAGE FULL</small>Use or sell stored parts</span>` : r.reason === 'golden' ? `<img src="${ART(x.c + x.t)}" alt=""><span><small>GOLDEN</small>Golden parts stay on the board</span>` : '<span>Parts only</span>'); return; }
  const from = cellPt(i); apply(r); renderCell(i);
  flyImg(artOf(x), from, storePt(), { size: from.w, dur: 380, arc: -40, scaleTo: 0.3 }).then(() => { sfx('click'); renderFactory(); markWants(); });
}
// the one-second clock: lines make parts, dispatchers ship trucks
let pendSec = 0, lastTickAt = performance.now(), saveAt = 0, linesMadeSeen = 0;
function factoryTick(force) {
  const now = performance.now(); pendSec += Math.min(5, (now - lastTickAt) / 1000); lastTickAt = now;
  if (resetting || (document.hidden && !force)) return;
  if (!linesOn()) { pendSec = 0; state.clock = Date.now(); return; }
  if (building || delivering || haulP || drag || document.querySelector('.disc, .choice')) return; // the clock waits for the animation
  const r = C.tick(state, pendSec); pendSec = 0; state.clock = Date.now();
  if (!r.ok) return;
  state = r.state; K.settle(state);
  if (Date.now() - saveAt > 4000) { saveAt = Date.now(); save(); }
  const made = r.events.find(e => e.type === 'lineMade');
  if (made) {
    factoryEl.classList.remove('made'); void factoryEl.offsetWidth; factoryEl.classList.add('made');
    const keys = Object.keys(made.made); $('life')?.querySelectorAll('.onBelt').forEach((b, n) => { const k = keys[n % keys.length]; if (k) b.src = ART(k); });
    const first = keys[0]; if (first && !reduced) { const p = storePt(); flyImg(ART(first), { x: p.x, y: p.y - p.w * 1.4, w: p.w }, p, { size: p.w * 0.8, dur: 380, arc: -20, scaleTo: 0.4 }); }
  }
  for (const e of r.events) {
    if (e.type === 'gift' && e.at >= 0) renderCell(e.at, 'born');
    if (e.type === 'levelUp') levelUp(e.level);
    if (e.type === 'discovered') toast(`<img src="${ART(e.c + e.t)}" alt=""><span><small>NEW PART · MADE BY YOUR LINES</small>${C.itemName(e.c, e.t)}</span>`, 2200);
  }
  noteMoments(r.events); if (r.events.some(e => e.type === 'surplus')) countCoins();
  const ships = r.events.filter(e => e.type === 'shipped');
  if (ships.length) shipFx(ships, r.events);
  const hauls = r.events.filter(e => e.type === 'hauled');
  if (hauls.length) haulFx(hauls, r.events);
  renderHud(); renderFactory(); markWants(); renderSign(); drawFactorySoft(); tickSoon();
  for (const o of state.orders) { const v = vehicles.get(o.slot); if (v?._b && v.dataset.order === String(o.id)) updateBubble(v._b, o); }
}
// v0.25 (P1): the Robot Line's carts. A cart rolls off the belt, the parts fly from Storage to where
// they go: the building site (it rises), the Workbench, or onto the board as a pair to merge.
function cartRun(to) {
  if (reduced) return;
  const life = $('life'), c = document.createElement('img'); c.src = ART('veh-truck'); c.alt = ''; c.className = 'cart'; life.appendChild(c);
  const [ax, ay] = ANCHORS['robot-beltB'];
  c.animate([{ left: ax + '%', top: ay + '%', opacity: 0 }, { left: ax + 3 + '%', top: ay + 2 + '%', opacity: 1, offset: 0.2 }, { left: to[0] + '%', top: to[1] + '%', opacity: 1, offset: 0.85 }, { left: to[0] + '%', top: to[1] + '%', opacity: 0 }], { duration: 1500, easing: 'ease-in-out' }).finished.then(() => c.remove(), () => c.remove());
}
let haulP = null; // a cart animation in flight (the clock waits for it; a Finish tap waits for it too)
function haulFx(hauls, events) { haulP = haulRun(hauls, events).finally(() => { haulP = null; }); return haulP; }
async function haulRun(hauls, events) {
  try {
    for (const e of hauls) {
      if (e.to === 'site') {
        const p = C.nextProject(state) || {}, at = ANCHORS[(state.framed ? 'frame-' : 'site-') + sid(p)] || ANCHORS['site-rocket'];
        cartRun(at);
        const li = C.lotAt(state), dest = li >= 0 ? cellPt(li) : stagePoint('site-' + sid(p));
        await Promise.all(e.parts.map((q, n) => flyImg(ART(q.c + q.t), storePt(), dest, { size: storePt().w * 0.9, dur: 700, arc: -110, delay: 200 + n * 120, scaleTo: 0.5 })));
        sfx('clamp'); hammer(dest); dust(dest, 5);
        plus(`Robots delivered ${e.parts.length}`, { x: dest.x, y: dest.y - 24 }, 'gift perkTxt');
        tel.count('haulSite', e.parts.length);
        if (!state.tut.met.haulSite) { state.tut.met.haulSite = 1; save(); toast(`<img src="${ART('icon-robot')}" alt=""><span><small>ROBOT LINE · CARTS</small>Carts take Storage parts to the site</span>`, 3600); }
        if (events.some(x => x.type === 'framed')) renderIsland();
      } else if (e.to === 'bench') {
        const q = e.parts[0], to = cellPt(e.at);
        await flyImg(ART(q.c + q.t), storePt(), to, { size: to.w * 0.7, dur: 560, arc: -70, scaleTo: 0.6 });
        renderCell(e.at, 'squash'); sfx('click'); tel.count('haulBench');
      } else if (e.to === 'board') {
        await Promise.all(e.parts.map((q, n) => { const to = cellPt(q.at); return flyImg(ART(q.c + q.t), storePt(), to, { size: to.w, dur: 560, arc: -80, delay: n * 110 }).then(() => { renderCell(q.at, 'born'); chips(q.at, '#4cbf5a'); }); }));
        sfx('click'); tel.count('haulBoard', e.parts.length);
        if (!state.tut.met.haulBoard) { state.tut.met.haulBoard = 1; save(); toast(`<img src="${ART('icon-robot')}" alt=""><span><small>ROBOT LINE · CARTS</small>A cart brought a pair to merge</span>`, 3200); }
      }
    }
  } finally { if (!building) { renderBoard(); renderIsland(); } renderHud(true); }
}
// v0.26 (cx b/d): over the Robot Line, what the robots are making right now (no screen to open)
let makingEl = null;
function renderMaking() {
  const on = showLinks() && linesOn() && state.built.includes('robot');
  const now = on ? C.LINE_IDS.filter(c => C.workers(state, c).length && C.lineRate(state, c) > 0 && !['full', 'inputs', 'idle', 'low'].includes(state.lines[c].wait) && C.lineTarget(state, c)).map(c => c + C.lineTarget(state, c)) : [];
  if (!now.length) { makingEl?.remove(); makingEl = null; return; }
  if (!makingEl) { makingEl = document.createElement('div'); makingEl.className = 'making'; $('signs').appendChild(makingEl); pos(makingEl, [ANCHORS['robot-beltB'][0], ANCHORS['robot-beltB'][1] - 8]); }
  if (C.v1(state)) { // the robot, the part, and what it is for
    const one = now.slice(0, 2).map(k => { const f = T.forWhat(state, { k: 'item', c: k.slice(0, -1), t: +k.slice(-1) }); return `<img src="${ART(k)}" alt="">${f ? `<i>›</i><img src="${ART(f.o.icon)}" alt="">` : ''}`; }).join('<s></s>'), h1 = `<img class="mbot" src="${ART('bot-pup')}" alt="">${one}`;
    if (makingEl.dataset.h !== h1) { makingEl.innerHTML = h1; makingEl.dataset.h = h1; makingEl.setAttribute('aria-label', 'Robots are making: ' + now.map(k => C.itemName(k.slice(0, -1), +k.slice(-1))).join(', ')); }
    makingEl.style.marginLeft = ''; const m = makingEl.getBoundingClientRect(), w = $('world').getBoundingClientRect(); if (m.left < w.left + 4) makingEl.style.marginLeft = w.left + 4 - m.left + 'px'; else if (m.right > w.right - 4) makingEl.style.marginLeft = w.right - 4 - m.right + 'px';
    return;
  }
  const h = `<img class="mbot" src="${ART('bot-pup')}" alt=""><span>making</span>` + now.map(k => `<img src="${ART(k)}" alt="">`).join('');
  if (makingEl.dataset.h !== h) { makingEl.innerHTML = h; makingEl.dataset.h = h; makingEl.setAttribute('aria-label', 'Robots are making: ' + now.map(k => C.itemName(k.replace(/\d+$/, ''), +k.replace(/^\D+/, ''))).join(', ')); }
}
// v0.25 (P1): one line upgrade worth buying now, on the street by the Robot Line. Never forced, no pointer.
let boostEl = null, boostKey = '';
function renderBoost() {
  const o = !building && !delivering && linesOn() ? C.boostOffer(state) : null, k = o ? o.c + o.lv + ':' + o.cost : '';
  if (!o) { boostEl?.remove(); boostEl = null; boostKey = ''; return; }
  if (!boostEl) {
    boostEl = document.createElement('button'); boostEl.type = 'button'; boostEl.className = 'boostChip';
    boostEl.onclick = ev => {
      ev.stopPropagation(); const b = C.boostOffer(state); if (!b) return renderBoost();
      const r = C.upgradeLine(state, b.c); if (!r.ok) { sfx('error'); return; }
      const at = centerOf(boostEl); apply(r); sfx('upgrade'); buzz('big'); confetti(at.x, at.y, 14);
      plus(`${C.LINES[b.c]} Lv ${b.lv}`, at, 'gift perkTxt'); tel.log('boost', { c: b.c, lv: b.lv, cost: b.cost }); tel.count('boost');
      toast(`<img src="${ART(b.c + Math.min(4, b.lv))}" alt=""><span><small>LINE UPGRADED · ${b.cost} COINS</small>${C.LINES[b.c]} works faster</span>`, 2400);
      renderHud(true); renderFactory(); renderBoost();
    };
    app.appendChild(boostEl);
  }
  // it sits beside the coin counter (coins in, an upgrade out), on the HUD row, clear of the street's pins
  const cp = $('coinPill').getBoundingClientRect(), a = appRect(); boostEl.style.left = cp.left - a.left - 6 + 'px'; boostEl.style.top = cp.top - a.top + cp.height / 2 + 'px';
  if (k !== boostKey) {
    boostKey = k;
    boostEl.innerHTML = `<img src="${ART(o.c + Math.min(4, o.lv))}" alt=""><b>▲ Lv ${o.lv}</b><span><img src="${ART('world-coin')}" alt="">${o.cost}</span>`;
    boostEl.setAttribute('aria-label', `Upgrade ${C.LINES[o.c]} to level ${o.lv} for ${o.cost} coins: it is making parts for your plan`);
  }
}
// the sheet redraws with the clock, except while a job menu is open
function drawFactorySoft() { if (fsheet && document.activeElement?.tagName !== 'SELECT') drawFactory(); }
async function shipFx(ships, events) {
  if (delivering) return;
  delivering = true;
  const total = ships.reduce((n, e) => n + (e.net || 0), 0);
  for (const e of ships) { const v = vehicles.get(e.slot); if (!v?._b) continue; const p = centerOf(v._b); plus(`+${e.net}`, p); coinRain(p, Math.min(8, 2 + Math.floor(e.net / 10))); sfx('ship'); await leave(e.slot); }
  for (const e of events) if (e.type === 'gift' && e.at >= 0) await giftDrop(e);
  tel.count('shipped', ships.length); if (total) toast(`<img src="${ART('veh-truck')}" alt=""><span><small>DISPATCH · ${ships.length} TRUCK${ships.length > 1 ? 'S' : ''}</small>+${total} coins from Storage</span>`, 1800);
  countCoins(); renderHud(true);
  setTimeout(() => { syncVehicles(); delivering = false; }, 200);
}
// back after a while: the time away is worked off in one go, then a summary card
function awayCatchUp() {
  const away = state.clock ? (Date.now() - state.clock) / 1000 : 0; state.clock = Date.now();
  if (!linesOn() || away < 60) return;
  const r = C.tick(state, away, true); if (!r.ok) { save(); return; }
  state = r.state; save(); noteMoments(r.events);
  const made = r.events.find(e => e.type === 'lineMade')?.made || {}, ships = r.events.filter(e => e.type === 'shipped'), coins = ships.reduce((n, e) => n + (e.net || 0), 0);
  renderBoard(); renderHud(); renderFactory(); syncVehicles();
  const full = C.LINE_IDS.filter(c => state.lines[c].wait === 'full');
  if (!Object.keys(made).length && !ships.length && !(full.length && away >= 600)) return;
  const d = document.createElement('div'); d.className = 'disc away';
  d.innerHTML = `<div class="card"><span class="tag">WHILE YOU WERE AWAY · ${fmtSec(Math.min(away, C.awayMax(state)))}</span><b>${Object.keys(made).length ? (C.v1(state) ? 'Your robots kept working' : 'Your lines kept working') : 'Your lines stopped: Storage was full'}</b>
    <span class="arow">${Object.entries(made).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `<i><img src="${ART(k)}" alt="${C.itemName(k.replace(/\d+$/, ''), +k.replace(/^\D+/, ''))}"><u>×${n}</u></i>`).join('')}</span>
    ${ships.length ? `<span class="sub">Dispatch shipped ${ships.length} truck${ships.length > 1 ? 's' : ''}: +${coins} coins</span>` : ''}
    ${full.length ? `<span class="sub warn">${C.v1(state) ? 'Storage filled up: trucks and carts will empty it' : full.map(c => C.LINES[c]).join(', ') + ': Storage full. Use it, or upgrade, to keep them busy'}</span>` : ''}
    <span class="sub go">Tap to play</span></div>`;
  app.appendChild(d); sfx('reveal'); tel.moment('away', { away: Math.round(away), parts: Object.values(made).reduce((a, b) => a + b, 0), ships: ships.length });
  d.addEventListener('pointerdown', () => { d.remove(); idle(); });
}
// A stage begins: what changes in how you play
function stageCard(st, tries = 0) {
  const S = C.STAGES[st]; if (!S || st < 1) return;
  // after the level-up and gift moments, never on top of them
  if (tries < 20 && (building || document.querySelector('.disc, .robotCard, .lvlUp, .levelUp, .choice'))) { setTimeout(() => stageCard(st, tries + 1), 700); return; }
  const d = document.createElement('div'); d.className = 'disc stage';
  const how = ['', 'Give your robots a line each. They make parts into Storage; you do the big merges.', 'Set lines to Auto and they follow your plan. Put a robot on Dispatch to ship trucks.', 'Each launch pays coins and a factory upgrade you pick.'][st];
  d.innerHTML = `<div class="card"><span class="tag">STAGE ${st + 1} OF 4</span><img class="hero" src="${ART(STAGE_ART[st])}" alt=""><b>${S.name}</b><span class="sub">${S.does}</span><span class="sub">${how}</span><button type="button" class="go">Open Factory</button></div>`;
  app.appendChild(d); sfx('milestone'); tel.moment('stage', { st });
  d.addEventListener('pointerdown', e => { d.remove(); if (e.target.closest('button')) openFactory(); else idle(); });
}
// A rocket launch: the parts are in, the rocket lifts off, coins land, an upgrade to pick
async function launchDone(p, r, sup) {
  const done = r.events.find(e => e.type === 'built');
  if (!done) { const at = stagePoint('site-rocket'); hammer(at); plus(`${sup.left} more part${sup.left > 1 ? 's' : ''}`, at, 'gift'); building = false; renderBoard(); renderIsland(); idle(); return; }
  tel.moment('launch', { n: done.launch }); sfx('finale'); buzz('milestone');
  const d = document.createElement('div'); d.className = 'disc finale';
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">LAUNCH ${done.launch}!</span><img class="hero" src="${ART('icon-rocket')}" alt=""><b>+${done.coins} coins</b><span class="sub">Pick a factory upgrade</span></div>`;
  app.appendChild(d); for (let k = 0; k < 3; k++) setTimeout(() => confetti(appRect().width * (0.25 + k * 0.25), appRect().height * 0.35, 30), k * 220);
  await wait(reduced ? 300 : 1700); d.remove();
  countCoins(); renderHud(true); building = false; renderBoard(); renderIsland();
  const lv = r.events.filter(e => e.type === 'levelUp' || e.type === 'levelPart' || (e.type === 'gift' && e.why === 'level')); if (lv.length) { await play(lv); if (lv.some(e => e.type === 'levelUp')) await wait(reduced ? 300 : 1900); }
  openPerks();
}
// v0.25 (P1): a Rocket Tower stage is done: the tower climbs, a payout, an upgrade to pick, the next stage
async function rocketStageDone(p, r, rs) {
  tel.moment('rocketStage', { stage: rs.stage }); sfx('build'); buzz('milestone');
  peekAt = ANCHORS['site-rocket'][0]; peek(true, 3600); await wait(reduced ? 0 : 400);
  const site = stagePoint('site-rocket'), top = stagePoint('rocket-top');
  renderIsland(); dust(site, 10); shakeScreen(2);
  await wait(reduced ? 0 : 600);
  const d = document.createElement('div'); d.className = 'disc finale stageDone';
  d.innerHTML = `<div class="card"><div class="rays"></div><span class="tag">ROCKET TOWER · STAGE ${rs.stage} OF ${rs.of}</span><img class="hero" src="${ART('icon-rocket')}" alt=""><b>${rs.name} ready!</b><span class="sub"><img class="coinI" src="${ART('world-coin')}" alt="">+${rs.coins} coins${C.v1(state) ? '' : ' and a factory upgrade'}</span><span class="sub">Next: ${rs.next}</span><span class="steps3">${Array.from({ length: rs.of }, (_, n) => `<i class="${n < rs.stage ? 'on' : ''}"></i>`).join('')}</span></div>`;
  app.appendChild(d); confetti(top.x, top.y, 26);
  await wait(reduced ? 400 : 1900); d.remove();
  if (peeking) peek(false);
  countCoins(); renderHud(true); building = false; renderBoard(); renderIsland();
  const lv = r.events.filter(e => e.type === 'levelUp' || e.type === 'levelPart' || (e.type === 'gift' && e.why === 'level')); if (lv.length) { await play(lv); if (lv.some(e => e.type === 'levelUp')) await wait(reduced ? 300 : 1900); }
  openPerks();
}
function openPerks() {
  if (state.choice !== 'perk' || document.querySelector('.choice')) return;
  const offer = C.perkOffer(state);
  const d = document.createElement('div'); d.className = 'choice perks';
  d.innerHTML = `<div class="sheet"><header><b>${state.built.includes('rocket') ? `Launch ${state.launches}` : `Rocket stage ${state.site?.stage || 1} done`}</b><span>Pick an upgrade</span></header>` + offer.map(k => `<button type="button" data-k="${k}"><img src="${ART({ speed: 'gen-toolbox4', store: 'icon-warehouse', pay: 'world-coin', rush: 'veh-truck' }[k])}" alt=""><b>${C.PERKS[k].name}${state.perks?.[k] ? ` (${state.perks[k] + 1})` : ''}</b><small>${C.PERKS[k].does}</small></button>`).join('') + `</div>`;
  app.appendChild(d);
  d.addEventListener('click', ev => { const k = ev.target.closest('button')?.dataset.k; if (!k) return; const r = C.pickPerk(state, k); if (!r.ok) return; d.remove(); apply(r); sfx('upgrade'); banner({ id: 'rocket', icon: 'icon-rocket', name: C.PERKS[k].name, does: C.PERKS[k].does }); renderFactory(); renderSign(); idle(); });
}
// ================================================================ 1.0: parts build, coins upgrade
// Buildings and robots are raised with coins, on the street itself; after the Rocket Tower the
// district gives jobs and landmarks. Everything here reads the rules in core.mjs / growth.mjs.
const coinHtml = n => `<span class="cz"><img src="${ART('world-coin')}" alt="">${n}</span>`;
const pips = (n, of) => `<span class="lvp" aria-label="Level ${n} of ${of}">${Array.from({ length: of }, (_, k) => `<i class="${k < n ? 'on' : ''}"></i>`).join('')}</span>`;
const bldPic = (id, lv, sp) => ART(lv >= 2 ? `layer-bld-${id}-${lv >= 3 ? '3' + sp : '2'}` : 'icon-' + id);
const bldText = (id, lv, sp) => (lv >= 3 ? C.UPGRADES[id][sp].does : lv === 2 ? C.UPGRADES[id].l2 : C.PROJECTS.find(p => p.id === id).does);
const bldTitle = (id, lv, sp) => (lv >= 3 ? C.UPGRADES[id][sp].name : C.PROJECTS.find(p => p.id === id).name);
const V1_LINE = { pup: 'Woof! After every sale I fetch a free pair.', sorter: 'Beep! I merge stray parts for you.', crane: 'Clank! With me the carts run twice as often.', courier: 'Zoom! Every truck pays 25% more.', lucky: 'Ding! I find golden parts.', titan: 'HONK! I do the work of two.' };
const shortOf = cost => { sfx('error'); buzz('error'); toast(`<img src="${ART('world-coin')}" alt=""><span><small>${cost - state.coins} MORE COINS</small>Trucks${state.dist ? ' and district jobs' : ''} pay coins</span>`, 2200); };

// a sheet that closes on a tap outside it; act(button) handles its buttons
function sheet(cls, html, act) {
  document.querySelectorAll('.bookSheet.one').forEach(n => n.remove());
  document.querySelectorAll('.banner').forEach(n => n.remove());
  const d = document.createElement('div'); d.className = 'bookSheet one ' + cls; d.setAttribute('role', 'dialog');
  d.innerHTML = `<div class="sheet">${html}</div>`; app.appendChild(d); sfx('select');
  const close = () => { d.remove(); idle(); };
  d.addEventListener('pointerdown', e => { if (!e.target.closest?.('.sheet')) close(); });
  d.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); if (b.classList.contains('x')) return close(); act?.(b, close, d); });
  const sh = d.querySelector('.sheet'); sh.tabIndex = -1; sh.focus({ preventScroll: true });
  return d;
}
const X = '<button type="button" class="x" aria-label="Close">✕</button>';

// ---- a building's card: what it does now, what the next level brings, the price
function openBuilding(id) {
  const lv = C.upLv(state, id); if (!lv) return;
  const sp = C.specOf(state, id), cost = C.buildingCost(state, id), U = C.UPGRADES[id];
  const price = (c, k) => `<button type="button" class="buy${state.coins >= c ? '' : ' poor'}" data-a="${k}">${coinHtml(c)}</button>`;
  let next = '';
  if (lv === 1) next = `<div class="nx"><img src="${bldPic(id, 2)}" alt=""><span><small>LEVEL 2</small><b>${U.l2}</b></span>${price(cost, 'up')}</div>`;
  else if (lv === 2) next = `<p class="pickOne">Level 3: choose one</p>` + ['a', 'b'].map(k => `<div class="nx"><img src="${bldPic(id, 3, k)}" alt=""><span><small>${U[k].name.toUpperCase()}</small><b>${U[k].does}</b></span>${price(cost, k)}</div>`).join('');
  else { const o = sp === 'a' ? 'b' : 'a'; next = `<div class="nx alt"><img src="${bldPic(id, 3, o)}" alt=""><span><small>OR ${U[o].name.toUpperCase()}</small><b>${U[o].does}</b></span>${price(C.RESPEC, 'swap')}</div>`; }
  tel.count('buildingCard');
  sheet('bld', `<header><b>${bldTitle(id, lv, sp)}</b>${pips(lv, 3)}${X}</header><div class="now"><img src="${bldPic(id, lv, sp)}" alt=""><p><small>NOW</small>${bldText(id, lv, sp)}${lv === 3 && !(sp === 'a' && ['toyshop', 'power', 'machine', 'rocket'].includes(id)) ? `<br>${U.l2}` : ''}</p></div>${next}`, (b, close) => {
    const a = b.dataset.a; if (!a) return;
    const c = a === 'swap' ? C.RESPEC : cost; if (state.coins < c) return shortOf(c);
    if (building || delivering) return;
    const r = a === 'swap' ? C.changeSpec(state, id) : C.upgradeBuilding(state, id, a === 'up' ? null : a); if (!r.ok) return sfx('error');
    close(); fsheet?.remove(); fsheet = null; raise(r, id);
  });
}
// the building goes behind scaffolding for a moment and comes back a level bigger
async function raise(r, id) {
  const e = r.events.find(x => x.type === 'raised'), old = bldLayer(id); building = true;
  const pill = centerOf($('coinPill'));
  apply(r); countCoins(); tel.moment('raise', { id, lv: e.lv, pick: e.pick || '' }); tel.first('raise');
  peekAt = ANCHORS['site-' + id][0]; peek(true, 3800); await wait(reduced ? 0 : 420);
  const site = stagePoint('site-' + id), top = stagePoint(id + '-top');
  if (!reduced) for (let k = 0; k < 5; k++) flyImg(ART('world-coin'), pill, site, { size: 24, dur: 420, arc: -40, delay: k * 60, scaleTo: 0.5 });
  sfx('frame'); buzz('build'); const fr = layer('frame-' + id, true); dust(site, 8);
  if (!reduced) fr.animate([{ opacity: 0, transform: 'translateY(3%)' }, { opacity: 1, transform: 'none' }], { duration: 260 });
  await wait(420); hammer(site); await wait(620);
  // the new look must be decoded before the old one goes
  const name = bldName(id), im = layer(name, true); try { await Promise.race([im.decode(), wait(1500)]); } catch { /* it shows when it arrives */ }
  if (old && old !== im) layer(old.dataset.layer, false);
  layer('frame-' + id, false); dust(site, 12); sfx('build'); shakeScreen(3);
  if (!reduced) { im.style.transformOrigin = originOf(name, 'site-' + id); im.animate([{ transform: 'scale(1.04,.9)' }, { transform: 'scale(.98,1.05)', offset: 0.5 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }
  confetti(top.x, top.y, 26); buzz('milestone');
  banner({ icon: 'icon-' + id, name: e.lv >= 3 ? bldTitle(id, 3, e.pick) : `${bldTitle(id, 1)} · level ${e.lv}`, does: bldText(id, e.lv, e.pick) });
  await wait(1100); building = false;
  renderIsland(); renderBoard(); renderHud(true); renderFactory(); if (r.events.some(x => x.type === 'newOrder')) syncVehicles();
  idle();
}

// ---- the HUD chip: what coins can do next (it glows when they are there), or what they are saved for
function renderChip() {
  const p = C.nextProject(state), busy = building || delivering;
  let o = null;
  if (state.built.length && !busy) {
    const u = C.upgradeOffer(state), low = C.upgradeList(state)[0];
    if (u) o = { ...u, on: 1 };
    else if (p?.kind === 'landmark') o = { kind: 'mark', id: p.mark, cost: p.coins, icon: p.icon, on: 0 };
    else if (low) o = { ...low, on: 0 };
    else if (state.dist) { const m = C.landmark(state); o = { kind: 'mark', id: m.id, name: m.name, cost: m.coins, icon: 'icon-mark-' + m.id, on: 0 }; }
  }
  const k = o ? [o.kind, o.id, o.lv, o.cost, o.on, o.on ? 0 : Math.floor(state.coins / o.cost * 20)].join(':') : '';
  if (!o) { boostEl?.remove(); boostEl = null; boostKey = ''; return; }
  if (!boostEl) {
    boostEl = document.createElement('button'); boostEl.type = 'button'; boostEl.className = 'boostChip one';
    boostEl.onclick = ev => { ev.stopPropagation(); unlockAudio(); const q = boostEl._o; tel.count('chip'); if (q.kind === 'building') openBuilding(q.id); else if (q.kind === 'robot') openFactory('robots'); else openPlan(); };
    app.appendChild(boostEl);
  }
  boostEl._o = o;
  const cp = $('coinPill').getBoundingClientRect(), a = appRect(); boostEl.style.left = cp.left - a.left - 6 + 'px'; boostEl.style.top = cp.top - a.top + cp.height / 2 + 'px';
  if (k === boostKey) return; boostKey = k;
  const icon = o.kind === 'robot' ? 'bot-' + o.id : o.icon || 'icon-' + o.id;
  boostEl.classList.toggle('on', !!o.on); boostEl.style.setProperty('--p', Math.min(100, state.coins / o.cost * 100).toFixed(0) + '%');
  boostEl.innerHTML = `<img src="${ART(icon)}" alt="">${o.on ? '<b>▲</b>' : ''}<span>${o.on || state.coins >= o.cost ? '' : `${state.coins}/`}${o.cost}</span>`;
  const what = o.kind === 'mark' ? o.name || p.name : o.kind === 'robot' ? C.BLUEPRINTS.find(b => b.id === o.id).name : bldTitle(o.id, 1);
  boostEl.setAttribute('aria-label', o.on ? `Raise ${what} to level ${o.lv} for ${o.cost} coins` : `${what}: ${state.coins} of ${o.cost} coins`);
}
// the same offer on the street: a small arrow over the building it is about
let upTag = null;
function renderUpTag() {
  const o = !building && !delivering && state.built.length ? C.upgradeOffer(state) : null, id = o?.kind === 'building' ? o.id : null;
  if (!id) { upTag?.remove(); upTag = null; return; }
  if (!upTag) { upTag = document.createElement('button'); upTag.type = 'button'; upTag.className = 'upTag'; upTag.textContent = '▲'; upTag.onclick = e => { e.stopPropagation(); unlockAudio(); openBuilding(upTag.dataset.id); }; $('signs').appendChild(upTag); }
  if (upTag.dataset.id !== id) { upTag.dataset.id = id; const [x, y] = ANCHORS[id + '-top'], b = BOXES['bld-' + id]; pos(upTag, [x, Math.max(y, b[1] * 0.45 + b[3] * 0.55)]); upTag.setAttribute('aria-label', `Raise the ${bldTitle(id, 1)}`); }
}
// which building or landmark stands under a tap on the street (the nearest to the front wins)
function streetHit(e) {
  const r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 100, y = (e.clientY - r.top) / r.height * 100;
  const inB = b => b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
  for (const id of ['monument', 'fair']) if (markUp(id) && inB(BOXES['bld-mark-' + id])) return { mark: id };
  for (const p of [...C.PROJECTS].reverse()) if (state.built.includes(p.id) && inB(BOXES['bld-' + p.id])) return { id: p.id };
  for (const m of BACK_MARKS) if (markUp(m) && inB(BOXES['bld-mark-' + m])) return { mark: m };
  return null;
}
const markUp = id => (id === 'fair' ? (state.dist?.seasons || 0) > 0 : C.hasMark(state, id));
function tapMark(id) {
  const m = C.LANDMARKS.find(q => q.id === id), n = state.dist.seasons; sfx('select');
  toast(`<img src="${ART('icon-mark-' + id)}" alt=""><span><small>${(m ? m.name : 'Toy Fair').toUpperCase()}</small>${m ? m.does : `${n} held: robots ${5 * n}% faster, trucks pay ${5 * n}% more`}</span>`, 2600);
}

// ---- the plan: six buildings, then the district (three jobs and a landmark)
function openDistrict() {
  tel.count('plan');
  const d = state.dist, p = C.nextProject(state), m = C.landmark(state), cur = p?.kind === 'landmark' ? -1 : d.cur, left = d.jobs.filter(j => !j.ok).length;
  const job = (j, k) => {
    const got = C.jobGot(state, k);
    return `<div class="job${j.ok ? ' ok' : ''}${k === cur ? ' cur' : ''}"><img src="${ART(C.JOB_ICON[j.k])}" alt=""><span><b>${C.jobName(j)}</b><small>${j.ok ? 'Done' : C.jobHow(j)}</small>${j.ok ? '' : `<i class="jb"><u style="width:${(got / j.need * 100).toFixed(0)}%"></u><em>${got}/${j.need}</em></i>`}</span>${j.ok ? '<strong>✓</strong>' : `<span class="jr">${coinHtml('+' + C.jobReward(state))}${k === cur ? (j.k === 'fix' ? '<button type="button" data-a="fix">Repair</button>' : j.needs ? '<button type="button" data-a="parts">Parts</button>' : '<em>Now</em>') : `<button type="button" data-j="${k}">Do this</button>`}</span>`}</div>`;
  };
  const con = p?.kind === 'landmark' ? C.contract(state) : m.needs.map(([c, t]) => ({ c, t }));
  const html = `<header><b>${d.ch < C.LANDMARKS.length ? `District ${d.ch + 1} of ${C.LANDMARKS.length}` : `Season ${d.seasons + 1}`}</b>${X}</header>
    ${d.jobs.map(job).join('')}
    ${d.twist ? `<p class="twist"><b>${C.TWISTS[d.twist].name}</b> ${C.TWISTS[d.twist].does}</p>` : ''}
    <div class="mk${p?.kind === 'landmark' ? ' cur' : ''}"><img src="${ART('icon-mark-' + m.id)}" alt=""><span><small>${left ? `AFTER ${left === 1 ? 'THIS JOB' : `THESE ${left} JOBS`}` : 'BUILD NOW'}</small><b>${m.name}</b><em>${m.does}</em><span class="mn">${con.map(n => `<i class="${n.done ? 'done' : ''}"><img src="${ART(n.c + n.t)}" alt="${C.itemName(n.c, n.t)}"></i>`).join('')}${coinHtml(m.coins)}</span></span>${p?.kind === 'landmark' ? '<button type="button" data-a="parts">Parts</button>' : ''}</div>
    <div class="mrow">${C.LANDMARKS.map(q => `<i class="${C.hasMark(state, q.id) ? '' : 'q'}" title="${C.hasMark(state, q.id) ? q.name : '?'}"><img src="${ART('icon-mark-' + q.id)}" alt="${C.hasMark(state, q.id) ? q.name : 'Not built yet'}"></i>`).join('')}</div>`;
  sheet('dist', html, (b, close) => {
    if (b.dataset.a === 'fix') { close(); return openCase(-1); }
    if (b.dataset.a === 'parts') { close(); return openTask(T.siteKey(state)); }
    if (b.dataset.j === undefined || building) return;
    const r = C.pickJob(state, +b.dataset.j); if (!r.ok) return sfx('error');
    apply(r); tel.log('jobPick', { k: state.dist.jobs[state.dist.cur].k }); close(); sfx('clamp'); refreshAll();
  });
}
const refreshAll = () => { renderBoard(); renderIsland(); renderHud(true); renderFactory(); layout(); };

// ---- moments: a job done, a landmark, a milestone. One at a time, never over a build or a sheet.
const moments = []; let momentsOn = false;
const MOMENT = new Set(['jobDone', 'landmark', 'milestone', 'benchLeft']);
function noteMoments(evs) { if (!C.v1(state)) return; for (const e of evs) if (MOMENT.has(e.type)) moments.push(e); if (moments.length && !momentsOn) runMoments(); }
async function runMoments() {
  momentsOn = true;
  while (moments.length) {
    let guard = 0; do { await wait(240); } while ((building || delivering || drag || haulP || document.querySelector('.disc, .choice, .bookSheet, .robotCard')) && guard++ < 200);
    const e = moments.shift();
    try { if (e.type === 'jobDone') await jobFx(e); else if (e.type === 'landmark') await markFx(e); else if (e.type === 'milestone') await mileFx(e); else await leftFx(e); } catch { building = false; }
  }
  momentsOn = false; if (!building) refreshAll();
}
async function jobFx(e) {
  tel.moment('job', { k: e.kind }); buzz('milestone');
  if (e.kind === 'launch') await launchFx();
  sfx('milestone'); countCoins(); renderHud(true);
  const nx = C.nextProject(state);
  banner({ icon: C.JOB_ICON[e.kind], name: `${e.name}: done!`, does: `+${e.coins} coins · Next: ${nx ? nx.name : ''}` });
  const g = $('goal').getBoundingClientRect(), a = appRect(); coinRain({ x: g.left - a.left + g.width / 2, y: g.top - a.top }, 8);
  refreshAll(); await wait(2300);
}
// the packed rocket leaves the tower
async function launchFx() {
  building = true; peekAt = ANCHORS['site-rocket'][0]; peek(true, 4200); await wait(reduced ? 0 : 420);
  const top = stagePoint('rocket-top'), site = stagePoint('site-rocket'); sfx('finale'); shakeScreen(4); dust(site, 12);
  if (!reduced) {
    const w = top.w * 1.3, im = document.createElement('img'); im.src = ART('toy7'); im.alt = ''; im.className = 'liftoff'; Object.assign(im.style, { left: top.x + 'px', top: top.y + 'px', width: w + 'px' }); fx.appendChild(im);
    const puffs = setInterval(() => { const r = im.getBoundingClientRect(), a = appRect(); dust({ x: r.left - a.left + r.width / 2, y: r.bottom - a.top, w: w * 0.4 }, 3); }, 110);
    await im.animate([{ transform: 'translate(-50%,-50%) scale(.6)' }, { transform: 'translate(-50%,-62%) scale(1)', offset: 0.25 }, { transform: `translate(-50%, calc(-50% - ${top.y + w * 1.5}px)) scale(1)` }], { duration: 1700, easing: 'cubic-bezier(.5,0,.8,.4)' }).finished.catch(() => {});
    clearInterval(puffs); im.remove();
  }
  if (peeking) peek(false); building = false;
}
// a landmark rises out of the ground, and the street is a step bigger for good
async function markFx(e) {
  building = true; tel.moment('landmark', { id: e.id }); PF.happytime();
  const nm = 'mark-' + e.id, at = ANCHORS['site-' + nm]; peekAt = at[0]; peek(true, 5200); await wait(reduced ? 0 : 420);
  const site = stagePoint('site-' + nm); sfx('frame'); dust(site, 10); hammer(site); await wait(500);
  const im = layer(nm, true); im.classList.remove('rising'); im.style.clipPath = ''; try { await Promise.race([im.decode(), wait(1500)]); } catch { /* shows when it arrives */ }
  if (!reduced) await im.animate([{ clipPath: 'inset(92% 0 0 0)', transform: 'translateY(6%)' }, { clipPath: 'inset(0 0 0 0)', transform: 'none' }], { duration: 1300, easing: 'cubic-bezier(.3,0,.2,1)' }).finished.catch(() => {});
  dust(site, 12); shakeScreen(3); sfx('finale'); buzz('milestone');
  for (let k = 0; k < (e.id === 'fair' || e.id === 'monument' ? 5 : 2); k++) setTimeout(() => confetti(appRect().width * (0.2 + Math.random() * 0.6), site.y * 0.7, 30), k * 260);
  banner({ icon: 'icon-' + nm, name: e.name, does: e.does }); await wait(2600);
  if (peeking) peek(false); building = false; refreshAll(); countCoins();
}
async function mileFx(e) {
  sfx('bonus'); countCoins(); tel.moment('milestone', { id: e.id });
  toast(`<img src="${ART('world-coin')}" alt=""><span><small>MILESTONE · +${e.coins} COINS</small>${e.name}: ${e.does.toLowerCase()}</span>`, 2600);
  $('book').classList.add('ping'); setTimeout(() => $('book').classList.remove('ping'), 2600); await wait(1500);
}
async function leftFx() { renderBoard(); toast(`<img src="${ART('mach-bench')}" alt=""><span><small>ALL SIX ROBOTS BUILT</small>The Workbench makes room on the bench</span>`, 2800); await wait(900); }

// ---- the Factory sheet: who works on what, what coins can improve, what is in Storage
const WAIT_TXT = { inputs: 'Waiting for metal and wood', low: 'Waiting for metal and wood', idle: 'Nothing needed right now', full: 'Storage is full' };
function botNow(r) {
  if (!r.job) return ['', 'No job yet: pick one'];
  if (r.job === 'ship') return [ART('veh-truck'), 'Fills trucks from Storage'];
  const t = C.lineTarget(state, r.job), w = state.lines[r.job].wait;
  if (!t || w) return [ART(r.job === 'toy' ? 'mach-press' : 'gen-' + C.CHAINS[r.job].gen), WAIT_TXT[w] || WAIT_TXT.idle];
  const f = T.forWhat(state, { k: 'item', c: r.job, t });
  return [ART(r.job + t), `Makes ${C.itemName(r.job, t)}${f ? ` for ${f.o.kind === 'order' ? 'a truck' : f.o.name}` : ''}`];
}
function drawFactoryV1() {
  const keep = fsheet.querySelector('.sheet').scrollTop, cap = C.storeCap(state), keys = Object.keys(state.store).sort((a, b) => C.CHAIN_ORDER.indexOf(a.slice(0, -1)) - C.CHAIN_ORDER.indexOf(b.slice(0, -1)) || +b.slice(-1) - +a.slice(-1));
  const jobs = [['', 'Rest'], ...C.JOBS.filter(j => C.jobOpen(state, j)).map(j => [j, { gear: 'Metal', crate: 'Wood', power: 'Power', toy: 'Toys', ship: 'Trucks' }[j]])];
  const price = (c, attrs) => `<button type="button" class="buy${state.coins >= c ? '' : ' poor'}" ${attrs}>${coinHtml(c)}</button>`;
  const html = `<header><b>Factory</b>${X}</header>
    <h4 data-sec="robots">Robots</h4>${state.robots.map(r => {
      const bp = C.BLUEPRINTS.find(b => b.id === r.id), lv = r.lv || 1, cost = C.robotCost(state, r.id), [pic, txt] = botNow(r);
      return `<div class="fr"><img class="who" src="${ART('bot-' + r.id)}" alt=""><span class="nm"><b>${bp.name}</b>${pips(lv, 5)}</span><label class="jobSel"><select data-r="${r.id}" aria-label="${bp.name}'s job">${jobs.map(([j, n]) => `<option value="${j}"${(r.job || '') === j ? ' selected' : ''}>${n}</option>`).join('')}</select></label><span class="doing">${pic ? `<img src="${pic}" alt="">` : ''}${txt}</span>${cost ? `<span class="fu">Faster ${price(cost, `data-a="bot" data-id="${r.id}"`)}</span>` : '<span class="fu max">Top level</span>'}<small class="tal">${C.botPerk(state, r.id)}</small></div>`; }).join('') || '<p class="psub">Fill the Workbench to build a robot.</p>'}
    <h4>Storage <small>room for ${cap} of each material. Tap to take one out</small></h4>
    <div class="shelf">${keys.map(k => `<button type="button" data-a="take" data-k="${k}" aria-label="Take out a ${C.itemName(k.slice(0, -1), +k.slice(-1))}"><img src="${ART(k)}" alt=""><u>${state.store[k]}</u></button>`).join('') || '<p class="psub">Empty. What robots make waits here for carts and trucks.</p>'}</div>
    <h4>Buildings</h4><div class="blds">${state.built.map(id => { const lv = C.upLv(state, id), c = C.buildingCost(state, id); return `<button type="button" data-a="bld" data-id="${id}" class="${c && state.coins >= c ? 'can' : ''}"><img src="${bldPic(id, lv, C.specOf(state, id))}" alt=""><b>${bldTitle(id, lv, C.specOf(state, id))}</b>${pips(lv, 3)}</button>`; }).join('')}</div>`;
  const sh = fsheet.querySelector('.sheet'); if (sh.dataset.h === html) return; sh.innerHTML = html; sh.dataset.h = html; sh.scrollTop = keep;
}
function factoryActV1(b) {
  const a = b.dataset.a;
  if (b.classList.contains('x')) { fsheet.remove(); fsheet = null; renderFactory(); idle(); return true; }
  if (a === 'bld') { openBuilding(b.dataset.id); return true; }
  if (a !== 'bot') return false;
  const id = b.dataset.id, cost = C.robotCost(state, id); if (state.coins < cost) { shortOf(cost); return true; }
  const at = centerOf(b), r = C.upgradeRobot(state, id); if (!r.ok) return true;
  apply(r); countCoins(); sfx('upgrade'); buzz('big'); confetti(at.x, at.y, 16); plus(`Level ${r.events[0].lv}`, at, 'big'); tel.moment('robotUp', { id, lv: r.events[0].lv });
  renderBots(); renderHud(true); renderFactory(); drawFactoryV1(); return true;
}

// ---- the book: every part found, the robots, and the long goals
let bookTab = 'parts';
function openBookV1() {
  const have = Object.keys(state.seen).filter(k => C.CHAINS[k.slice(0, -1)]).length, done = C.MILESTONES.filter(m => state.miles[m.id]).length;
  const parts = `<div class="row bots">${C.BLUEPRINTS.map(b => { const r = state.robots.find(x => x.id === b.id); return `<i class="${r ? '' : 'q'}${r?.g ? ' g' : ''}" title="${r ? b.name : '?'}"><img src="${ART('bot-' + b.id)}" alt="${r ? b.name : 'Unknown robot'}"></i>`; }).join('')}<i class="lbl">${state.robots.length}/6</i></div>` +
    C.CHAIN_ORDER.map(c => `<div class="row">${Array.from({ length: C.MAX_TIER }, (_, k) => { const id = c + (k + 1), s = state.seen[id], g = state.gold[id]; return `<i class="${s ? '' : 'q'}${g ? ' g' : ''}" title="${s ? C.itemName(c, k + 1) : '?'}"><img src="${ART(id)}" alt="${s ? (g ? 'Golden ' : '') + C.itemName(c, k + 1) : 'Unknown'}"></i>`; }).join('')}</div>`).join('');
  const goals = [...C.MILESTONES].sort((a, b) => !!state.miles[a.id] - !!state.miles[b.id] || b.at(state) / b.of - a.at(state) / a.of).map(m => { const ok = state.miles[m.id], n = Math.min(m.of, m.at(state)); return `<div class="mile${ok ? ' ok' : ''}"><span><b>${m.name}</b><small>${m.does}</small></span><i class="jb"><u style="width:${ok ? 100 : (n / m.of * 100).toFixed(0)}%"></u><em>${ok ? m.of : n}/${m.of}</em></i>${ok ? '<strong>✓</strong>' : coinHtml(m.coins)}</div>`; }).join('');
  sheet('book', `<header class="tabs"><button type="button" data-t="parts" class="${bookTab === 'parts' ? 'on' : ''}">Parts ${have}/28</button><button type="button" data-t="goals" class="${bookTab === 'goals' ? 'on' : ''}">Milestones ${done}/${C.MILESTONES.length}</button>${X}</header>${bookTab === 'parts' ? parts : `<div class="miles">${goals}</div>`}${params.has('playtest') ? '<div class="pt"><button type="button" data-a="copy">Copy playtest data</button><button type="button" data-a="save">Save file</button></div>' : ''}`, b => {
    if (b.dataset.a) return exportPlaytest(b.dataset.a);
    if (b.dataset.t) { bookTab = b.dataset.t; openBookV1(); }
  });
}

// ---- settings
function setSound(mode) { prefs.sound = mode; prefs.muted = mode === 'off'; applySound(); store.set('pf6-prefs', JSON.stringify(prefs)); renderHud(); if (mode !== 'off') sfx('select'); tel.log('sound', { mode }); }
function openSettings() {
  const seg = [['all', 'Music + sounds'], ['sfx', 'Sounds'], ['off', 'Off']];
  sheet('set', `<header><b>Settings</b>${X}</header><p class="lab">Sound</p><div class="seg" role="radiogroup" aria-label="Sound">${seg.map(([k, n]) => `<button type="button" role="radio" aria-checked="${prefs.sound === k}" class="${prefs.sound === k ? 'on' : ''}" data-s="${k}">${n}</button>`).join('')}</div>${siteMuted ? '<p class="psub">The site has muted this game.</p>' : ''}
    <p class="lab">Tips while you play</p><div class="seg" role="radiogroup" aria-label="Tips">${[['on', 'On'], ['off', 'Off']].map(([k, n]) => `<button type="button" role="radio" aria-checked="${(state.tut.off ? 'off' : 'on') === k}" class="${(state.tut.off ? 'off' : 'on') === k ? 'on' : ''}" data-tips="${k}">${n}</button>`).join('')}</div>
    <button type="button" class="wide" data-a="help">How to play</button><button type="button" class="wide warn" data-a="restart">Start over</button><p class="ver">Pocket Foundry ${C.VERSION}${storageOk ? ' · saves by itself' : ' · this browser does not allow saving'}</p>`, (b, close) => {
    if (b.dataset.s) { setSound(b.dataset.s); return openSettings(); }
    if (b.dataset.tips) { state.tut.off = b.dataset.tips === 'off'; save(); if (state.tut.off) tipsOff(); return openSettings(); }
    close(); if (b.dataset.a === 'help') openHelp(); if (b.dataset.a === 'restart') $('restart').onclick();
  });
}

// ================================================================ 1.1: awakening, crew, cases
const passes = (evs, e) => evs.some(q => q !== e && q.type === 'merged' && q.chain && q.from === e.to && evs.indexOf(q) > evs.indexOf(e)); // the part does not stay here
const crewDoor = i => { const n = C.neighbours(i).filter(k => !state.cells[k]); return n.length ? n[n.length - 1] : i; };
function crewAct(r) { state = r.state; save(); lastEv = new Set(r.events.map(e => e.type)); noteMoments(r.events); if (r.events.some(e => e.type === 'wake')) moves++; return play(r.events.filter(e => e.type !== 'delivered')).then(() => { renderHud(true); if (signEl) renderSign(); }); }
const CREW_SAY = { pup: 'Woof!', sorter: 'Beep! Pairs are mine.', crane: 'Clank! Feed the press!', courier: 'Zoom! Trucks first!', lucky: 'Ding! Shiny things!', titan: 'HONK! Stand back!' };
if (CREW) {
  crew = mountCrew({
    cells, grid, ART, sfx, buzz, wait, reduced, setArt, renderCell, rect: appRect, act: crewAct,
    get: { state: () => state, touch: () => [drag?.i, selected, press?.i].filter(i => i >= 0), dragging: () => !!drag, blocked: () => building || peeking || C.asleep(state) || !!document.querySelector('.choice, .bookSheet, .disc') },
    jolt: i => { cells[i].classList.remove('full'); void cells[i].offsetWidth; cells[i].classList.add('full'); chips(i, '#b9884c'); },
    ship: async (slot, id) => { if (state.orders.find(o => o.slot === slot)?.id !== id || delivering) return; const st = state.robots.find(r => r.id === 'courier'); if (st) st.did = (st.did || 0) + 1; await tryDeliver(slot); },
    station: (id, line) => { const r = C.station(state, id, line), nm = C.BLUEPRINTS.find(b => b.id === id).name; if (!r.ok) { sfx('click'); toast(`<img src="${ART('bot-' + id)}" alt=""><span><small>${nm.toUpperCase()}</small>${state.built.includes('robot') ? 'That machine has no line yet' : 'Machines take robots once the Robot Line stands'}</span>`, 2400); return; }
      state = r.state; save(); sfx('clamp'); buzz('big'); tel.log('station', { id, line }); toast(`<img src="${ART('bot-' + id)}" alt=""><span><small>${nm.toUpperCase()}</small>Works at the ${line === 'toy' ? 'Toy Press' : GEN_NAME[Object.keys(C.GENS).find(g => C.GENS[g] === line)]} now</span>`, 2200); renderFactory(); },
    hello: (id, b) => { unlockAudio(); tel.count('botTap'); sfx(PERSONA[id].voice); if (id === 'titan') shakeScreen(2); const r = state.robots.find(x => x.id === id), w = C.crewWork(state, r); botSay(b.el, w || Math.random() < 0.5 ? C.crewDoes(state, r) : CREW_SAY[id] + ' Nothing to do right now.', 2600); }
  });
  app.classList.add('crewOn');
}
// the first robot: the gear drops into its side, the key turns, it wakes up
async function wakeFx(e) {
  const i = e.at, d = cells[i], p = cellPt(i); crew?.holdFor('pup');
  setArt(i, ART('bot-pupsleep')); d.classList.add('asleep', 'waking'); cells.forEach(c => c.classList.remove('bwant')); sfx('clamp'); buzz('big'); await wait(260);
  for (let k = 0; k < 3; k++) { sfx('ratchet'); d.querySelector('.pc')?.animate([{ transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg) scale(1.05)' }, { transform: 'none' }], { duration: 170 }); await wait(190); }
  await wait(240); // a beat of nothing
  app.classList.remove('dawn'); d.classList.remove('waking', 'asleep'); renderCell(i); burst(i, 7, 'gold', 1.4); shakeScreen(3); sfx('bigmerge', { tier: 7 }); sfx('bark'); buzz('milestone'); tel.moment('assembled', { id: 'pup', wake: 1 });
  if (crew) { const b = crew.enter('pup', i, 1.5); if (b) { b.el.classList.add('fresh'); setTimeout(() => b.el.classList.remove('fresh'), 1600); await wait(620); sfx('bark'); b.body.animate([{ transform: 'none' }, { transform: 'rotate(-360deg) translateY(-30%)', offset: 0.6 }, { transform: 'none' }], { duration: reduced ? 1 : 620 }); await wait(700); } }
  else { renderBots(); await wait(500); }
  // the noise wakes the street: the plot is marked out and the first truck pulls in
  renderHud(true); renderIsland(); layout(); syncVehicles(); idle();
}
function spillFx(e) {
  sfx('stomp'); shakeScreen(2); e.list.forEach((q, k) => { const to = cellPt(q.at); setArt(q.at, null); flyImg(ART(q.c + q.t), { x: to.x + (k - 3) * 14, y: -40 }, to, { size: to.w, dur: 520 + k * 60, delay: k * 70, arc: -20, spin: k % 2 ? 200 : -200 }).then(() => { renderCell(q.at, 'land'); sfx('spawn', { c: q.c }); chips(q.at, '#b9884c'); }); });
}
// Who comes next? The choice changes what the bench does by itself from now on.
function openChoice() {
  const ids = C.botChoice(state); if (!ids || document.querySelector('.bookSheet, .choice, .disc')) return; tel.count('botChoice');
  const bp = C.blueprint(state), card = id => `<button type="button" class="pick" data-id="${id}"><span class="stagep c-${id}"><img class="bt" src="${ART('bot-' + id)}" alt="">${{ sorter: ['gear2', 'gear2'], crane: ['gear3', 'crate3'], courier: ['toy3', 'world-coin'], lucky: ['toy4', 'toy4'], titan: ['gear3', 'crate3'], pup: ['gear1', 'gear1'] }[id].map((a, k) => `<img class="p${k}" src="${ART(a)}" alt="">`).join('')}</span><b>${C.BLUEPRINTS.find(b => b.id === id).name}</b><small>${C.CREW[id].does}</small></button>`;
  sheet('pickBot', `<header><b>Who do you build next?</b>${X}</header><div class="two">${ids.map(card).join('')}</div><p class="tipx">${bp.needs.map(n => `<img src="${ART(n.c + n.t)}" alt="${C.itemName(n.c, n.t)}">`).join('')}<span>either way</span></p>`, (b, close) => {
    const r = b.dataset.id && C.chooseBot(state, b.dataset.id); if (!r?.ok) return; apply(r); close(); tel.moment('botPicked', { id: b.dataset.id }); sfx('clamp'); sfx(PERSONA[b.dataset.id].voice); renderBoard(); const bi = C.bench(state); if (bi >= 0) { renderCell(bi, 'born'); burst(bi, 4, 'power'); } renderFactory();
  });
}

// ---- a wind-up mouse: now and then it runs across the bench with a part. Tap it before the crew does.
let mouseIn = 75, mouseEl = null;
function mouseTick() {
  if (!ENQ.includes('b') || document.hidden || mouseEl || !state.robots.length || !state.built.length || building || delivering || document.querySelector('.choice, .bookSheet, .disc') || performance.now() - lastInputAt > 60000) return;
  mouseIn -= state.dist?.twist === 'mice' ? 3 : 1; if (mouseIn > 0) return; mouseIn = 130 + Math.random() * 60; mouseRun();
}
function mouseRun() {
  const row = Math.floor(Math.random() * 7) + 1, a = cellPt(row * C.COLS), z = cellPt(row * C.COLS + C.COLS - 1), dir = Math.random() < 0.5 ? 1 : -1, w = a.w, ms = 5200;
  const el = document.createElement('button'); el.type = 'button'; el.className = 'mouse'; el.setAttribute('aria-label', 'A wind-up mouse'); el.innerHTML = `<img src="${ART('bot-mouse')}" alt="">`; Object.assign(el.style, { width: w * 1.05 + 'px', height: w * 1.05 + 'px' }); app.appendChild(el); mouseEl = el; sfx('squeak'); tel.count('mouse');
  const X0 = dir > 0 ? a.x - w * 1.4 : z.x + w * 1.4, X1 = dir > 0 ? z.x + w * 1.4 : a.x - w * 1.4, y = a.y, f = k => X0 + (X1 - X0) * k;
  el.firstChild.style.transform = `scaleX(${dir})`;
  const run = el.animate([[0, 0], [0.24, 0.3], [0.36, 0.3], [0.6, 0.66], [0.7, 0.62], [1, 1]].map(([o, k], q) => ({ offset: o, transform: `translate(-50%,-50%) translate(${f(k)}px, ${y + (q % 2 ? -w * 0.12 : w * 0.1)}px)` })), { duration: ms, fill: 'forwards' });
  const end = by => { if (mouseEl !== el) return; const r = el.getBoundingClientRect(), ar = appRect(), pt = { x: r.left - ar.left + r.width / 2, y: r.top - ar.top + r.height / 2, w }; mouseEl = null; el.remove(); const c = C.catchMouse(state, by); if (!c.ok) return; apply(c); const e = c.events[0]; setArt(e.at, null);
    if (by === 'you') { sfx('bonus'); buzz('big'); plus('Got it!', pt, 'gift'); crew?.cheer(0.4); tel.count('mouseCaught'); }
    flyImg(ART(e.c + e.t), by === 'you' ? pt : { x: Math.max(20, Math.min(ar.width - 20, pt.x)), y: pt.y }, cellPt(e.at), { size: w, dur: 460, arc: -60 }).then(() => { renderCell(e.at, 'land'); crew?.keep(e.at, 6); play(c.events.slice(1)); }); };
  el.addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); unlockAudio(); end('you'); });
  run.onfinish = () => end('crew');
  setTimeout(() => { const g = crew?.spot(row, dir > 0 ? 5 : 1); if (g && mouseEl === el) crew.chase('pup', g); }, 900);
}
setInterval(mouseTick, 1000);

// ---- repair cases: a tray, a few parts, a few moves
function openCase(cell) {
  const n = cell >= 0 ? state.cells[cell]?.n : C.jobCase(state); if (!(n >= 0) || document.querySelector('.casePlay')) return;
  const q = caseOf(n); let cs = q.cells.slice(), left = q.moves, past = [], busy = false, from = -1, dr = null; const rows = cs.length / CASE_W, goal = q.goal.c + q.goal.t, need = cell >= 0 ? null : state.dist.jobs[state.dist.cur];
  tel.moment('caseOpen', { n });
  const d = sheet('casePlay', `<header><b>Repair</b>${need ? `<span class="cnum">${need.got + 1}/${need.need}</span>` : ''}${X}</header><div class="ptop"><span class="toyx"><img src="${ART('toy5')}" alt=""></span><span class="pgoal"><small>MAKE</small><img src="${ART(goal)}" alt="${C.itemName(q.goal.c, q.goal.t)}"></span><span class="pmoves"><small>MOVES</small><b></b></span></div><div class="pgrid" style="--r:${rows}"></div><div class="pbtn"><button type="button" data-a="undo">Undo</button><button type="button" data-a="again">Again</button></div>`, (b, close) => { if (b.dataset.a === 'undo' && past.length && !busy) { [cs, left] = past.pop(); draw(); sfx('click'); } if (b.dataset.a === 'again' && !busy) { cs = q.cells.slice(); left = q.moves; past = []; draw(); sfx('click'); } if (b.dataset.a === 'take') close(); });
  const g = d.querySelector('.pgrid'); cs.forEach((x, i) => { const c = document.createElement('div'); c.className = 'pc0' + (x === '#' ? ' shut' : ''); c.dataset.i = i; g.appendChild(c); }); const el = [...g.children];
  const draw = pop => { cs.forEach((x, i) => { if (x === '#') return; el[i].innerHTML = x ? `<img src="${ART(x.c + x.t)}" alt="${C.itemName(x.c, x.t)}">` : ''; el[i].classList.remove('sel', 'pair'); if (pop === i) el[i].firstChild?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.22)' }, { transform: 'none' }], { duration: 240 }); }); d.querySelector('.pmoves b').textContent = left; d.querySelector('.pmoves').classList.toggle('out', !left); };
  const go = async (a, z) => {
    from = -1; const r = busy ? null : caseMove(cs, a, z); if (!r) { draw(); return; } if (!left) { draw(); sfx('error'); const bt = d.querySelector('[data-a="undo"]'); bt.animate([{ transform: 'none' }, { transform: 'scale(1.12)' }, { transform: 'none' }], { duration: 320 }); return; }
    past.push([cs, left]); left--; busy = true;
    if (!r.steps.length) { cs = r.cells; sfx('click'); draw(z); } else { let cur = cs.slice(); for (const [k, [f, t, c, tt]] of r.steps.entries()) { cur = cur.slice(); cur[f] = null; cur[t] = { c, t: tt }; cs = cur; draw(t); sfx('merge', { tier: tt, combo: k, c }); buzz('merge'); await wait(190); } cs = r.cells; draw(); }
    busy = false; if (caseSolved(cs, q.goal)) return win();
  };
  const win = async () => {
    busy = true; d.classList.add('won'); sfx('milestone'); buzz('milestone'); await wait(900); const r = cell >= 0 ? C.solveCase(state, cell) : C.solveJobCase(state); if (!r.ok) return d.remove(); tel.moment('caseDone', { n, used: q.moves - left });
    d.remove(); apply(r); const e = r.events.find(e => e.type === 'caseDone'); if (e) { renderCell(e.at, 'born'); burst(e.at, 7, 'gold', 1.3); plus(`★ ${C.itemName('toy', e.t)}`, cellPt(e.at), 'big goldTxt'); sfx('gold'); }
    renderHud(true); renderSign(); play(r.events.filter(q => ['levelUp', 'gift', 'spill'].includes(q.type))); if (C.jobCase(state) >= 0 && cell < 0) setTimeout(() => openCase(-1), 500); else idle();
  };
  g.addEventListener('pointerdown', e => { const i = +e.target.closest?.('.pc0')?.dataset.i; if (!(i >= 0) || busy) return; e.preventDefault(); if (from >= 0 && from !== i && cs[i] !== '#') return go(from, i); if (!cs[i] || cs[i] === '#') return; from = i; draw(); el[i].classList.add('sel'); cs.forEach((x, k) => { if (k !== i && x && x !== '#' && x.c === cs[i].c && x.t === cs[i].t) el[k].classList.add('pair'); }); sfx('select'); dr = { i, x: e.clientX, y: e.clientY, im: null }; g.setPointerCapture?.(e.pointerId); });
  g.addEventListener('pointermove', e => { if (!dr) return; if (!dr.im && Math.hypot(e.clientX - dr.x, e.clientY - dr.y) > 7) { dr.im = el[dr.i].firstChild?.cloneNode(); if (!dr.im) return; const w = el[dr.i].getBoundingClientRect().width; dr.im.className = 'drag'; Object.assign(dr.im.style, { width: w + 'px', height: w + 'px' }); document.body.appendChild(dr.im); if (el[dr.i].firstChild) el[dr.i].firstChild.style.opacity = 0; } if (dr.im) { dr.im.style.left = e.clientX + 'px'; dr.im.style.top = e.clientY + 'px'; } });
  const up = e => { if (!dr) return; const { im, i } = dr; dr = null; if (!im) return; im.remove(); const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pc0'), k = t ? +t.dataset.i : -1; if (k >= 0 && k !== i && cs[k] !== '#') go(i, k); else { from = -1; draw(); } };
  g.addEventListener('pointerup', up); g.addEventListener('pointercancel', () => { dr?.im?.remove(); dr = null; from = -1; draw(); }); draw();
}
$('settings').onclick = () => { unlockAudio(); openSettings(); };

coachEl = document.createElement('div'); coachEl.className = 'coach'; coachEl.setAttribute('role', 'status'); app.appendChild(coachEl);
coachEl.addEventListener('pointerdown', e => {
  if (e.target.closest('.chainBtn') || (e.target.closest('.tline') && coachEl.classList.contains('chainOpen'))) { e.stopPropagation(); coachEl.classList.toggle('chainOpen'); sfx('select'); tel.log('chainOpen'); return; }
  if (!e.target.closest('.cskip') || !coachCard) return;
  e.stopPropagation(); const c = coachCard;
  if (c.mode === 'task') { endTask('closed'); coachUntil = performance.now() + 1500; return; }
  if (c.mode === 'lesson') { K.skip(state, c.id); save(); tel.log('tutSkip', { id: c.id }); }
  hideCoach(); coachUntil = performance.now() + 1500;
});
layout(); renderIsland(); renderBoard(); renderHud(); syncVehicles(false); idle();
// v0.19: no opening card. The factory is already working when the game opens (the goal lives under ? > The goal).
setInterval(coachTick, 700); setTimeout(coachTick, 300);
// the first layout lands without the peek transition (the board must not slide in on load)
requestAnimationFrame(() => requestAnimationFrame(() => app.classList.add('settled')));
if (state.choice === 'perk') setTimeout(openPerks, 900); else if (state.choice) setTimeout(askFocus, 800);
renderFactory(); setTimeout(awayCatchUp, 600); if (imported) setTimeout(() => toast(`<img src="${ART('icon-toyshop')}" alt=""><span><small>WELCOME BACK</small>Your factory moved to version 1.0</span>`, 3600), 1200); setInterval(factoryTick, 1000);
tel.log('boot', { spawnMode: state.spawnMode, exp: state.exp, level: state.level, built: state.built.length, robots: state.robots.length, storage: storageOk ? 1 : 0 });
// v0.22: the board is up and playable: the loading screen goes, the portal hears gameplay started
// (once, guarded in platform.mjs), and the funnel notes when the board's pictures are all decoded
requestAnimationFrame(() => {
  booted = true; funnel.mark('ready'); try { performance.mark('pf:ready'); } catch { /* old browser */ }
  globalThis.__pfBoot?.done(); if (!document.hidden) PF.setPlaying(true);
  const imgs = [...grid.querySelectorAll('img')], left = imgs.filter(i => !i.complete);
  Promise.all(left.map(i => new Promise(r => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))).then(() => { funnel.mark('assets'); try { performance.mark('pf:assets'); } catch { /* old browser */ } });
});
// v0.22: on CrazyGames the Data module is the save of record (their docs: "fully rely on the Data
// Module save"). It answers after the board is up. Until the player first touches the board its save
// always wins; after that it wins only if it is further along (a slow SDK must not wipe a fresh
// session's moves, nor a fresh board wipe real progress). A save from before "Start over" is ignored.
// platform.mjs writes nothing to the Data module until this read has happened.
const progressOf = s => (s.level || 0) * 1e6 + (s.built?.length || 0) * 1e4 + (s.xp || 0) + Math.min(9999, s.stats?.merges || 0) / 1e4;
PF.dataGet(SAVE).then(raw => {
  const local = store.get(SAVE);
  if (!raw) { if (PF.platformInfo.data === 'ok') save(); return; } // first visit with the Data module: put ours there
  if (raw === local) return;
  const v = C.validate(raw); if (!v) return; // a save this build cannot read is never written over
  const resetAt = +(store.get('pf-reset-at') || 0), touched = funnel.record.t.firstInput != null;
  if ((resetAt && (v.clock || 0) <= resetAt) || (touched && progressOf(v) <= progressOf(state))) { save(); return; } // ours wins: write it there
  if (drag || building || delivering || document.querySelector('.disc, .choice')) { PF.holdWrites(); return; } // never mid-move; the next visit adopts it
  state = v; save(); /* replaces any fresh-board write still queued */ tel.log('adoptRemote', { level: v.level, touched: touched ? 1 : 0 });
  renderBoard(); renderHud(); renderIsland(); renderFactory(); syncVehicles(false); layout(); idle();
  if (touched || progressOf(v) > 0) toast(`<span style="padding-left:8px">Progress restored</span>`, 1600);
  setTimeout(awayCatchUp, 400);
}).catch(() => { /* the game plays on with the browser copy */ });
if (debug) window.__pf5 = {
  get state() { return state; }, C, drop: (a, b) => doDrop(a, b, false), spawn: doSpawn, deliver: tryDeliver, tap, build: doBuild, book: openBook,
  peek, swap: swapTap, tapBot: id => tapBot($('bots').querySelector(`.bot[data-id="${id}"]`)), tease: teaseRobot, orderAge, get sound() { return prefs.sound; }, music: musicPlaying,
  // test helper: set coins / place an item, then redraw
  set(patch) { state = { ...state, ...patch }; save(); renderBoard(); renderHud(); renderIsland(); },
  telemetry: () => JSON.parse(tel.export(state)), blueprint: openBlueprint,
  coach: () => coachCard && { id: coachCard.id, mode: coachCard.mode, kind: coachCard.kind, focus: coachCard.focus }, help: openHelp, K, T,
  task: () => task && { key: task.key, id: task.id, step: coachCard?.mode === 'task' ? coachCard.step : null }, openTask, startTask,
  funnel, platform: PF.platformInfo, find: (c, t, gold) => discover(c, t, 0, gold),
  factory: openFactory, raise: openBuilding, plan: openPlan, settings: openSettings, moments, tick: sec => { pendSec += sec; factoryTick(true); }, crew: () => crew, mouse: mouseRun, openCase, openChoice, crewDo: (id, w) => { const r = C.crewDo(state, id, [], w); if (r.ok) crewAct(r); return r.ok; }, away: sec => { state.clock = Date.now() - sec * 1000; awayCatchUp(); }
};

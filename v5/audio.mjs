// Toy Factory sounds: synthesized (no audio files), started after a user
// gesture, all routed through one compressor so big moments never clip.
let ctx = null, bus = null, mbus = null, muted = false, rev = null, wet = null, amb = null;
const last = {};
function context() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.18;
      bus = ctx.createGain(); bus.gain.value = 0.85; bus.connect(comp); comp.connect(ctx.destination);
      mbus = ctx.createGain(); mbus.gain.value = 0; mbus.connect(comp); // music has its own fader
      // v0.19: a small room (a decaying noise impulse) gives every hit a place to happen in
      const len = Math.floor(ctx.sampleRate * 0.8), ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4; }
      rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.2; rev.connect(rg); rg.connect(comp);
      wet = ctx.createGain(); wet.gain.value = 1; wet.connect(rev);
    } catch { return null; }
  }
  return ctx;
}
export function unlockAudio() { const c = context(); if (c?.state === 'suspended') c.resume().then(() => ambience(true)).catch(() => {}); else ambience(true); if (musicOn) startMusic(); }
export function setMuted(v) { muted = !!v; if (muted) { stopMusic(); ambience(false); } else if (musicOn) startMusic(); }

function tone(freq, dur, vol, type = 'sine', delay = 0, slide = 1, attack = 0.005, out = bus) {
  const c = context(); if (!c || c.state !== 'running') return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay = 0, q = 2.5, type = 'bandpass', sweep = 1, out = bus) {
  const c = context(); if (!c || c.state !== 'running') return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay;
  src.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur); f.Q.value = q; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(out); src.start(t);
}
const ping = (f, v, d = 0, dur = 0.22) => { tone(f, dur, v, 'sine', d); tone(f * 2.76, dur * 0.55, v * 0.4, 'sine', d); tone(f * 5.4, dur * 0.3, v * 0.18, 'sine', d); };
const bell = (f, v, d = 0, dur = 0.5) => { tone(f, dur, v, 'sine', d); tone(f * 2, dur * 0.7, v * 0.35, 'sine', d); tone(f * 3.01, dur * 0.4, v * 0.15, 'triangle', d); };
// v0.19 material voices: metal clanks are inharmonic partials, wood knocks are a damped low thud
function rt(f0, f1, dur, vol, delay = 0, type = 'sine', send = 0.4) {
  const c = context(); if (!c || c.state !== 'running') return; const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); if (send && wet) { const w = c.createGain(); w.gain.value = send; g.connect(w); w.connect(wet); } o.start(t); o.stop(t + dur + 0.05);
}
const clank = (f, v, d = 0) => { [1, 2.42, 3.93, 5.4].forEach((m, k) => rt(f * m, f * m * 0.995, 0.34 / (k + 1), v / (k + 1.4), d, 'sine', 0.5)); noise(0.03, v * 0.9, 4200, d, 1.2); };
const knock = (f, v, d = 0) => { rt(f, f * 0.7, 0.12, v, d, 'sine', 0.2); noise(0.05, v * 0.8, 900, d, 2); };
const MAT = { gear: 'metal', power: 'metal', crate: 'wood', toy: 'toy' };
const hit = (c, f, v, d = 0) => (MAT[c] === 'wood' ? knock(f * 0.4, v * 2.2, d) : MAT[c] === 'toy' ? (knock(f * 0.5, v * 1.6, d), rt(f * 2, f * 2.2, 0.08, v * 0.6, d, 'triangle', 0.3)) : clank(f, v, d));
// pentatonic ladder: merges climb it by tier and combo
const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
const note = k => LADDER[Math.max(0, Math.min(LADDER.length - 1, k))];

const SOUNDS = {
  select: () => tone(1500, 0.03, 0.02, 'triangle'),
  click: () => { noise(0.035, 0.12, 3200); tone(900, 0.04, 0.018, 'square', 0, 0.7); },
  // a machine runs: a quick servo whirr, a thunk, the part pops out
  spawn: ({ c = 'gear' } = {}) => { noise(0.12, 0.04, 700, 0, 3, 'bandpass', 2.6); rt(110, 48, 0.1, 0.22, 0.08, 'sine', 0.1); hit(c, 760, 0.04, 0.09); rt(480, 900, 0.07, 0.035, 0.12, 'sine', 0.2); },
  // a building rises a storey: hammer clanks and a rising tone
  rise: () => { for (let k = 0; k < 4; k++) clank(560 + (k % 3) * 80, 0.06, k * 0.16); [0, 2, 4].forEach((k, i) => bell(note(k), 0.035, 0.5 + i * 0.08, 0.4)); },
  // the hall grows: a low slide and a sweep of wells opening
  grow: () => { noise(0.6, 0.12, 300, 0, 0.8, 'lowpass', 3); for (let k = 0; k < 8; k++) knock(180 + k * 22, 0.12, 0.1 + k * 0.06); [0, 4, 7, 12].forEach((k, i) => bell(note(k), 0.035, 0.6 + i * 0.08, 0.6)); },
  // bubbly pop + bell on the ladder + sparkle; bigger tiers ring longer
  // v0.19 merge: a short suck-in, the impact (a low body plus the material: metal clank, wood knock,
  // toy plastic), then a bell on the ladder that climbs with tier and combo
  merge: ({ tier = 2, combo = 0, c = 'gear' } = {}) => {
    const n = note(tier - 2 + combo);
    noise(0.07, 0.05, 900, 0, 1, 'bandpass', 3.5);
    rt(150, 45, 0.2, 0.32, 0.06, 'sine', 0.1); noise(0.05, 0.16, 1600, 0.06, 0.8, 'lowpass');
    hit(c, 480 + tier * 60, 0.08, 0.06);
    [1, 2, 3].forEach((m, k) => rt(n * m, n * m, 0.55 - k * 0.14, 0.06 / (k + 1), 0.08, 'sine', 0.6));
    if (tier >= 4) [1.25, 1.5].forEach((m, k) => rt(n * m, n * m, 0.5, 0.035, 0.16 + k * 0.06, 'sine', 0.6));
    if (tier >= 6) { rt(n * 2, n * 2, 0.9, 0.03, 0.3, 'sine', 0.8); rt(n / 2, n / 2, 0.6, 0.04, 0.06, 'triangle', 0.3); }
  },
  robot: ({ tier = 2 } = {}) => { tone(300, 0.12, 0.025, 'sawtooth', 0, 1.8); ping(note(tier - 2) * 1.5, 0.025, 0.1, 0.18); },
  feed: () => { noise(0.08, 0.25, 260, 0, 1, 'lowpass'); tone(140, 0.1, 0.05, 'square', 0, 0.6); noise(0.03, 0.08, 3200, 0.06); },
  press: ({ tier = 1 } = {}) => {
    noise(0.14, 0.45, 160, 0, 0.8, 'lowpass'); tone(90, 0.16, 0.08, 'sine', 0, 0.5);
    for (let k = 0; k < 3; k++) bell(note(tier + k * 2), 0.04, 0.18 + k * 0.07, 0.35);
  },
  reveal: () => { noise(0.18, 0.18, 900, 0, 1.2, 'bandpass', 3); ping(1318.5, 0.03, 0.1, 0.25); },
  crack: () => { noise(0.06, 0.3, 1800, 0, 4); ping(740, 0.04, 0, 0.15); tone(110, 0.08, 0.05, 'square', 0, 0.7); },
  gift: () => { noise(0.1, 0.2, 1200, 0, 1, 'bandpass', 4); [0, 2, 4, 7].forEach((k, i) => bell(note(k), 0.035, 0.06 + i * 0.06, 0.4)); },
  coin: () => { ping(2093, 0.025, 0, 0.12); ping(2637, 0.02, 0.04, 0.16); },
  ship: () => { tone(392, 0.12, 0.035, 'square', 0, 1); tone(392, 0.16, 0.035, 'square', 0.16, 1); noise(0.4, 0.08, 500, 0.1, 0.8, 'lowpass'); },
  arrive: () => { noise(0.35, 0.06, 300, 0, 0.8, 'lowpass', 2); tone(523, 0.08, 0.02, 'triangle', 0.3); },
  build: () => {
    for (let k = 0; k < 4; k++) { noise(0.06, 0.35, 900, k * 0.22, 3); tone(160, 0.06, 0.05, 'square', k * 0.22, 0.7); }
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, 0.05, 1.0 + i * 0.09, 0.6));
    tone(261.6, 0.8, 0.04, 'triangle', 1.0);
  },
  upgrade: () => { [0, 2, 4, 6, 8].forEach((k, i) => ping(note(k), 0.03, i * 0.05, 0.3)); },
  combo: ({ n = 2 } = {}) => { tone(note(n + 2), 0.12, 0.03, 'triangle', 0, 1.5); },
  discover: () => { [0, 4, 7, 9, 11].forEach((k, i) => bell(note(k), 0.032, i * 0.07, 0.5)); },
  level: () => { [523.25, 659.25, 783.99].forEach((f, i) => bell(f, 0.05, i * 0.12, 0.5)); bell(1046.5, 0.06, 0.38, 0.9); tone(261.6, 0.9, 0.04, 'triangle', 0.38); },
  finale: () => { for (let r = 0; r < 2; r++) [0, 2, 4, 7, 9].forEach((k, i) => bell(note(k + r * 2), 0.04, r * 0.5 + i * 0.08, 0.7)); tone(130.8, 1.6, 0.05, 'triangle', 0.5); },
  // golden shimmer: a quick high glissando with a soft chime
  gold: () => { [7, 9, 11, 12, 14].forEach((k, i) => ping(note(k), 0.022, i * 0.035, 0.25)); bell(note(9) * 2, 0.02, 0.2, 0.7); },
  // the special truck: a two-tone horn and a fanfare chord
  vip: () => { tone(466, 0.16, 0.04, 'sawtooth', 0, 1); tone(587, 0.22, 0.04, 'sawtooth', 0.18, 1); [0, 4, 7].forEach((k, i) => bell(note(k + 2), 0.035, 0.45 + i * 0.05, 0.6)); },
  // tier 5+ merge: a low thump under a rising chord
  bigmerge: ({ tier = 5 } = {}) => { tone(80, 0.35, 0.09, 'sine', 0, 0.5); noise(0.3, 0.15, 400, 0, 0.8, 'lowpass'); [0, 4, 7, 11].forEach((k, i) => bell(note(k + tier - 4), 0.04, 0.05 + i * 0.06, 0.8)); tone(note(tier) / 2, 0.9, 0.035, 'triangle', 0.1); },
  // scaffolding goes up: three hammer knocks and a small rising arpeggio
  frame: () => { for (let k = 0; k < 3; k++) { noise(0.05, 0.3, 1100, k * 0.16, 3); tone(200, 0.05, 0.04, 'square', k * 0.16, 0.7); } [0, 2, 4].forEach((k, i) => bell(note(k), 0.04, 0.55 + i * 0.08, 0.45)); },
  bonus: () => { ping(note(6), 0.03, 0, 0.2); ping(note(8), 0.03, 0.07, 0.25); },
  error: () => tone(160, 0.08, 0.02, 'square', 0, 0.85),

  // ---- workshop machinery (v0.9)
  servo: () => { tone(420, 0.16, 0.018, 'sawtooth', 0, 1.9); tone(840, 0.12, 0.008, 'square', 0.02, 1.6); },
  weld: () => { for (let k = 0; k < 5; k++) noise(0.03 + Math.random() * 0.03, 0.14, 5200 + Math.random() * 2400, k * 0.035 + Math.random() * 0.02, 3, 'highpass'); tone(2400, 0.06, 0.006, 'square', 0, 0.8); },
  clamp: () => { noise(0.07, 0.35, 380, 0, 1, 'lowpass'); tone(120, 0.1, 0.07, 'square', 0, 0.55); noise(0.03, 0.12, 2600, 0.05, 6); },
  hiss: () => { noise(0.45, 0.1, 5200, 0, 0.8, 'highpass', 0.4); tone(300, 0.2, 0.012, 'triangle', 0.05, 0.7); },
  ratchet: () => { for (let k = 0; k < 6; k++) { noise(0.018, 0.16, 3000 + k * 150, k * 0.045, 7); tone(1400 + k * 60, 0.015, 0.008, 'square', k * 0.045); } },
  stomp: () => { tone(72, 0.28, 0.12, 'sine', 0, 0.55); noise(0.18, 0.25, 220, 0, 0.8, 'lowpass'); noise(0.05, 0.08, 1800, 0.02, 4); },
  whirr: () => { tone(180, 0.6, 0.02, 'sawtooth', 0, 4.5, 0.05); tone(360, 0.6, 0.01, 'square', 0.05, 3.8, 0.08); noise(0.5, 0.04, 900, 0, 1.5, 'bandpass', 3); },
  beam: () => { [0, 4, 7, 11, 14].forEach((k, i) => tone(note(k), 0.5, 0.012, 'triangle', i * 0.06, 1.01, 0.04)); noise(0.6, 0.03, 3000, 0, 0.7, 'bandpass', 2.5); },
  // robot voices: each companion sounds like itself
  squeak: () => { tone(2100, 0.06, 0.03, 'sine', 0, 0.7); tone(2600, 0.07, 0.03, 'sine', 0.1, 0.7); },
  bark: () => { tone(760, 0.07, 0.045, 'square', 0, 0.55); tone(880, 0.09, 0.045, 'square', 0.13, 0.5); noise(0.03, 0.06, 2400, 0.13, 3); },
  beep: () => { tone(1320, 0.07, 0.03, 'sine'); tone(1760, 0.07, 0.03, 'sine', 0.09); tone(1180, 0.1, 0.025, 'sine', 0.18, 1.3); },
  crane: () => { noise(0.06, 0.25, 600, 0, 2); tone(220, 0.25, 0.025, 'sawtooth', 0.04, 1.6); noise(0.05, 0.25, 500, 0.3, 2); tone(110, 0.08, 0.05, 'square', 0.3, 0.6); },
  zoom: () => { tone(500, 0.32, 0.025, 'sawtooth', 0, 2.6, 0.02); noise(0.3, 0.05, 1800, 0, 1, 'bandpass', 2.5); ping(1568, 0.02, 0.28, 0.2); },
  chime: () => { [9, 11, 12, 14, 16].forEach((k, i) => ping(note(k), 0.022, i * 0.05, 0.35)); },
  horn: () => { tone(196, 0.32, 0.045, 'sawtooth'); tone(247, 0.32, 0.035, 'sawtooth'); tone(196, 0.42, 0.045, 'sawtooth', 0.38); tone(294, 0.42, 0.035, 'sawtooth', 0.38); }
};
const DUCK = new Set(['finale', 'bigmerge', 'build', 'level', 'vip', 'beam']);

const GAP = { coin: 45, select: 40, robot: 60, spawn: 30, weld: 60, bark: 300, beep: 250, crane: 400, chime: 300, horn: 600, zoom: 300, stomp: 150 };
export function sfx(name, opts) {
  if (muted) return;
  const now = performance.now();
  if (GAP[name] && now - (last[name] ?? -1e9) < GAP[name]) return;
  last[name] = now;
  if (DUCK.has(name)) duck();
  try { SOUNDS[name]?.(opts); } catch { /* audio is optional */ }
}
let haptics = true;
export function setHaptics(v) { haptics = !!v; }
const BUZZ = { merge: 10, big: [10, 30, 16], tap: 6, build: [14, 40, 24, 40, 30], error: 30, milestone: [20, 60, 20, 60, 40] };
export function buzz(name) { if (!haptics || !navigator.vibrate) return; try { navigator.vibrate(BUZZ[name] ?? 0); } catch { /* optional */ } }

// ---------------------------------------------------------------- background music
// An original, procedural workshop tune: a music-box melody over a soft bass, a
// clockwork tick and a gentle kick. Quiet, 92 bpm, a 16-bar loop with small
// variations each pass so it does not wear thin. Nothing is downloaded.
const BPM = 92, STEP = 60 / BPM / 4, MVOL = 0.55;
const mid = n => 440 * 2 ** ((n - 69) / 12);
// chords as MIDI roots + quality, one per bar (C major, warm and simple)
const CHORDS = [[48, 'M'], [45, 'm'], [41, 'M'], [43, 'M'], [48, 'M'], [45, 'm'], [38, 'm'], [43, 'M'],
                [41, 'M'], [43, 'M'], [40, 'm'], [45, 'm'], [41, 'M'], [43, 'M'], [48, 'M'], [43, 'M']];
// melody: 16 steps per bar, numbers are MIDI notes (0 = rest)
const _ = 0;
const MEL = [
  [72, _, 76, _, 79, _, 76, _, 77, _, 76, _, 74, _, _, _], [72, _, 69, _, 72, _, 76, _, 74, _, _, _, 72, _, _, _],
  [69, _, 72, _, 77, _, 76, _, 74, _, 72, _, 69, _, _, _], [71, _, 74, _, 79, _, _, _, 77, _, 76, _, 74, _, _, _],
  [72, _, 76, _, 79, _, 81, _, 79, _, 76, _, 72, _, _, _], [76, _, 74, _, 72, _, 69, _, 72, _, _, _, 76, _, _, _],
  [74, _, 77, _, 81, _, 77, _, 76, _, 74, _, 72, _, _, _], [71, _, 72, _, 74, _, 79, _, 74, _, _, _, _, _, _, _],
  [77, _, _, 76, 77, _, 81, _, 79, _, 77, _, 76, _, _, _], [79, _, _, 77, 79, _, 83, _, 81, _, 79, _, 77, _, _, _],
  [76, _, 79, _, 84, _, 83, _, 79, _, 76, _, 72, _, _, _], [81, _, 79, _, 76, _, 72, _, 76, _, _, _, 74, _, _, _],
  [72, _, 77, _, 81, _, 84, _, 81, _, 77, _, 72, _, _, _], [74, _, 79, _, 83, _, 86, _, 83, _, 79, _, 77, _, _, _],
  [76, _, 79, _, 84, _, _, _, 83, _, 79, _, 76, _, _, _], [74, _, 77, _, 79, _, _, _, 71, _, 74, _, _, _, _, _]
];
let musicOn = false, mTimer = null, mNext = 0, mStep = 0, mPass = 0;
const mt = (f, dur, vol, type, at, slide = 1, attack = 0.005) => tone(f, dur, vol, type, Math.max(0, at - ctx.currentTime), slide, attack, mbus);
const mn = (dur, vol, f, at, q, type) => noise(dur, vol, f, Math.max(0, at - ctx.currentTime), q, type, 1, mbus);
function scheduleStep(k, t) {
  const bar = Math.floor(k / 16) % 16, s = k % 16, [root, q] = CHORDS[bar];
  const third = root + (q === 'm' ? 3 : 4), fifth = root + 7;
  // music box: a sine with a glassy partial, an octave up on every other pass
  const n = MEL[bar][s];
  if (n && !(mPass % 4 === 3 && bar < 8 && s > 8)) { const f = mid(n + (mPass % 2 && bar >= 8 ? 12 : 0)); mt(f, 0.5, 0.022, 'sine', t); mt(f * 3, 0.18, 0.006, 'sine', t); mt(f * 4.2, 0.08, 0.003, 'sine', t); }
  // soft pad on the bar: the chord, very low
  if (s === 0) for (const m of [root + 12, third + 12, fifth + 12]) mt(mid(m), STEP * 15, 0.0045, 'triangle', t, 1, 0.25);
  // bass: root on 1, fifth on 3, a walking note before the next bar
  if (s === 0) mt(mid(root), STEP * 3.6, 0.05, 'triangle', t);
  if (s === 8) mt(mid(fifth - 12), STEP * 3.2, 0.04, 'triangle', t);
  if (s === 14 && bar % 2) mt(mid(root + 2), STEP * 1.6, 0.03, 'triangle', t);
  // percussion: a felt kick, a clockwork tick, a little shaker
  if (s === 0 || s === 8) mt(95, 0.16, 0.05, 'sine', t, 0.45);
  if (s % 4 === 2) mn(0.025, 0.035, 6500, t, 4, 'highpass');
  if (s % 2 === 1 && mPass > 0) mn(0.02, 0.012, 9000, t, 1, 'highpass');
  if (s === 12 && bar % 4 === 3) mn(0.04, 0.03, 2300, t, 6, 'bandpass'); // a ratchet click: it is a workshop
}
function pump() {
  if (!ctx || ctx.state !== 'running' || !musicOn || muted) return;
  if (mNext < ctx.currentTime) mNext = ctx.currentTime + 0.05;
  while (mNext < ctx.currentTime + 0.25) { scheduleStep(mStep, mNext); mStep++; if (mStep % 256 === 0) mPass++; mNext += STEP; }
}
function startMusic() {
  const c = context(); if (!c || mTimer || muted || document.hidden) return;
  mNext = c.currentTime + 0.1; mbus.gain.cancelScheduledValues(c.currentTime); mbus.gain.setTargetAtTime(MVOL, c.currentTime, 0.6);
  mTimer = setInterval(pump, 60); pump();
}
function stopMusic() {
  clearInterval(mTimer); mTimer = null;
  if (ctx && mbus) { mbus.gain.cancelScheduledValues(ctx.currentTime); mbus.gain.setTargetAtTime(0, ctx.currentTime, 0.08); }
}
let duckT = null;
function duck() {
  if (!ctx || !mbus || !mTimer) return;
  const t = ctx.currentTime; mbus.gain.cancelScheduledValues(t); mbus.gain.setTargetAtTime(MVOL * 0.3, t, 0.05);
  clearTimeout(duckT); duckT = setTimeout(() => { if (mTimer && ctx) mbus.gain.setTargetAtTime(MVOL, ctx.currentTime, 0.5); }, 1600);
}
export function setMusic(on) { musicOn = !!on; if (musicOn && !muted) startMusic(); else stopMusic(); }
// the factory hum: a quiet low bed under everything while sound is on (it makes the world feel switched on)
export function ambience(on) {
  const c = context(); if (!c) return;
  if (!on || muted) { try { amb?.stop(); } catch { /* stopped */ } amb = null; return; }
  if (amb || c.state !== 'running') return;
  const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let l = 0;
  for (let i = 0; i < n; i++) { l = l * 0.98 + (Math.random() * 2 - 1) * 0.02; d[i] = l * 3; }
  const src = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); src.buffer = b; src.loop = true; f.type = 'lowpass'; f.frequency.value = 360; g.gain.value = 0.035;
  src.connect(f); f.connect(g); g.connect(bus); src.start(); amb = src;
}
export const musicPlaying = () => !!mTimer;
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); else if (musicOn && !muted) startMusic(); });

// Toy Factory sounds: synthesized (no audio files), started after a user
// gesture, all routed through one compressor so big moments never clip.
let ctx = null, bus = null, muted = false;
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
    } catch { return null; }
  }
  return ctx;
}
export function unlockAudio() { const c = context(); if (c?.state === 'suspended') c.resume().catch(() => {}); }
export function setMuted(v) { muted = !!v; }

function tone(freq, dur, vol, type = 'sine', delay = 0, slide = 1, attack = 0.005) {
  const c = context(); if (!c || c.state !== 'running') return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay = 0, q = 2.5, type = 'bandpass', sweep = 1) {
  const c = context(); if (!c || c.state !== 'running') return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + delay;
  src.buffer = buf; f.type = type; f.frequency.setValueAtTime(freq, t); if (sweep !== 1) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur); f.Q.value = q; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(bus); src.start(t);
}
const ping = (f, v, d = 0, dur = 0.22) => { tone(f, dur, v, 'sine', d); tone(f * 2.76, dur * 0.55, v * 0.4, 'sine', d); tone(f * 5.4, dur * 0.3, v * 0.18, 'sine', d); };
const bell = (f, v, d = 0, dur = 0.5) => { tone(f, dur, v, 'sine', d); tone(f * 2, dur * 0.7, v * 0.35, 'sine', d); tone(f * 3.01, dur * 0.4, v * 0.15, 'triangle', d); };
// pentatonic ladder: merges climb it by tier and combo
const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
const note = k => LADDER[Math.max(0, Math.min(LADDER.length - 1, k))];

const SOUNDS = {
  select: () => tone(1500, 0.03, 0.02, 'triangle'),
  click: () => { noise(0.035, 0.12, 3200); tone(900, 0.04, 0.018, 'square', 0, 0.7); },
  spawn: () => { tone(380, 0.09, 0.05, 'sine', 0, 2.1); noise(0.04, 0.06, 2400); },
  // bubbly pop + bell on the ladder + sparkle; bigger tiers ring longer
  merge: ({ tier = 2, combo = 0 } = {}) => {
    const n = note(tier - 2 + combo);
    tone(220 + tier * 30, 0.08, 0.07, 'sine', 0, 2.6);
    noise(0.05, 0.12, 2600 + tier * 250);
    bell(n, 0.05, 0.02, 0.28 + tier * 0.05);
    noise(0.18, 0.05, 7000, 0.05, 1.5, 'highpass');
    if (tier >= 4) bell(n * 1.5, 0.03, 0.09, 0.5);
    if (tier >= 6) { bell(n * 2, 0.025, 0.16, 0.7); tone(n / 2, 0.5, 0.03, 'triangle', 0.02); }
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
  error: () => tone(160, 0.08, 0.02, 'square', 0, 0.85)
};
const GAP = { coin: 45, select: 40, robot: 60, spawn: 30 };
export function sfx(name, opts) {
  if (muted) return;
  const now = performance.now();
  if (GAP[name] && now - (last[name] ?? -1e9) < GAP[name]) return;
  last[name] = now;
  try { SOUNDS[name]?.(opts); } catch { /* audio is optional */ }
}
let haptics = true;
export function setHaptics(v) { haptics = !!v; }
const BUZZ = { merge: 10, big: [10, 30, 16], tap: 6, build: [14, 40, 24, 40, 30], error: 30, milestone: [20, 60, 20, 60, 40] };
export function buzz(name) { if (!haptics || !navigator.vibrate) return; try { navigator.vibrate(BUZZ[name] ?? 0); } catch { /* optional */ } }

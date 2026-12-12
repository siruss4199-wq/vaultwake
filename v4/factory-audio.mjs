// Synthesized workshop sounds (no audio files). Starts only after a user
// gesture; respects mute. Everything goes through one compressor so loud
// moments (chains, installs) never clip and quiet ones stay audible.
let ctx = null, bus = null;
let muted = false;
const last = {};

function context() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
      bus = ctx.createGain(); bus.gain.value = 0.9;
      bus.connect(comp); comp.connect(ctx.destination);
    } catch { return null; }
  }
  return ctx;
}
export function unlockAudio() { const c = context(); if (c?.state === 'suspended') c.resume().catch(() => {}); }
export function setMuted(v) { muted = !!v; }

function tone(freq, dur, vol, type = 'sine', delay = 0, slide = 1) {
  const c = context(); if (!c || c.state !== 'running') return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay = 0, q = 2.5, type = 'bandpass') {
  const c = context(); if (!c || c.state !== 'running') return;
  const len = Math.max(1, Math.floor(c.sampleRate * dur)), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(bus); src.start(c.currentTime + delay);
}
// Metallic ping: inharmonic partials decay at different speeds (a struck part).
function ping(freq, vol, delay = 0, dur = 0.22) {
  tone(freq, dur, vol, 'sine', delay);
  tone(freq * 2.76, dur * 0.55, vol * 0.45, 'sine', delay);
  tone(freq * 5.4, dur * 0.3, vol * 0.2, 'sine', delay);
}
// Major pentatonic ladder: merges climb it by tier and by chain step.
const LADDER = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];

const SOUNDS = {
  select: () => tone(1500, 0.03, 0.02, 'triangle'),
  click: () => { noise(0.035, 0.12, 3200); tone(900, 0.04, 0.018, 'square', 0, 0.7); },
  stock: () => { noise(0.05, 0.1, 1400); noise(0.03, 0.08, 3600, 0.04); tone(700, 0.05, 0.015, 'triangle', 0.03, 0.8); },
  merge: ({ tier = 1, chain = 0, combo = 0 } = {}) => {
    const n = LADDER[Math.min(LADDER.length - 1, tier - 1 + chain * 2 + combo)];
    noise(0.04, 0.14, 2400 + tier * 300);
    ping(n, 0.045 + chain * 0.01, 0.015, 0.18 + tier * 0.03);
    if (chain) tone(n * 1.5, 0.12, 0.02, 'triangle', 0.05);
  },
  ratchet: () => { for (let i = 0; i < 4; i++) noise(0.022, 0.1, 2200 + i * 200, i * 0.04); },
  // Install: weighted drop (low thud), latch clatter, then a settled chord.
  build: () => {
    noise(0.16, 0.5, 140, 0, 0.8, 'lowpass'); tone(90, 0.18, 0.06, 'sine', 0, 0.6);
    for (let i = 0; i < 3; i++) noise(0.02, 0.1, 2600 + i * 400, 0.1 + i * 0.045);
    ping(392, 0.03, 0.26, 0.35); ping(587.33, 0.025, 0.32, 0.4);
  },
  tool: () => { noise(0.02, 0.15, 4200); ping(1760, 0.03, 0.01, 0.16); ping(2349, 0.02, 0.07, 0.14); },
  ship: () => { noise(0.06, 0.12, 380, 0, 1.2); ping(1318.51, 0.014, 0.06, 0.16); ping(1760, 0.011, 0.1, 0.2); },
  press: () => { noise(0.05, 0.05, 220, 0, 1, 'lowpass'); },
  fed: () => { noise(0.03, 0.05, 900); tone(660, 0.06, 0.012, 'triangle', 0.01, 1.4); },
  milestone: () => { ping(392, 0.04); ping(523.25, 0.04, 0.1); ping(783.99, 0.04, 0.2, 0.5); tone(1046.5, 0.5, 0.015, 'triangle', 0.3); },
  undo: () => { tone(700, 0.08, 0.02, 'triangle', 0, 0.6); },
  error: () => tone(160, 0.08, 0.02, 'square', 0, 0.85)
};
// Minimum spacing per sound, so busy factories never turn into noise.
const GAP = { ship: 220, press: 600, fed: 300, select: 40 };
export function sfx(name, opts) {
  if (muted) return;
  const now = performance.now();
  if (GAP[name] && now - (last[name] ?? -1e9) < GAP[name]) return;
  last[name] = now;
  try { SOUNDS[name]?.(opts); } catch { /* audio is optional */ }
}

// Haptics: short, distinct pulses on devices that support them.
let haptics = true;
export function setHaptics(v) { haptics = !!v; }
const BUZZ = { merge: 8, chain: [8, 30, 12], build: [12, 40, 24], tool: [6, 20, 6], error: 30, milestone: [20, 60, 20, 60, 40] };
export function buzz(name) {
  if (!haptics || !navigator.vibrate) return;
  try { navigator.vibrate(BUZZ[name] ?? 0); } catch { /* optional */ }
}

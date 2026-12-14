// Layered, synthesized sound kit (no files, no licences): every impact has a low body,
// a material transient (wood knock, metal clank) and a tonal top that climbs with tier.
let ctx, bus, rev, amb;
function C() {
  if (ctx) return ctx;
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext; if (!AC) return null;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.15;
  bus = ctx.createGain(); bus.gain.value = 0.9; bus.connect(comp); comp.connect(ctx.destination);
  // short room: a noise-burst impulse response gives every hit a little space
  const len = ctx.sampleRate * 0.9, ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4; }
  rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.22; rev.connect(rg); rg.connect(comp);
  return ctx;
}
export function unlock() { const c = C(); if (c?.state === 'suspended') c.resume(); }
const now = () => ctx.currentTime;
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function osc(type, f0, f1, dur, vol, delay = 0, wet = 0.3) {
  const c = C(); if (!c || c.state !== 'running') return; const t = now() + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.004, vol, dur); o.connect(g); g.connect(bus); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f, q = 1, type = 'bandpass', delay = 0, f1 = f, wet = 0.3) {
  const c = C(); if (!c || c.state !== 'running') return; const t = now() + delay;
  const n = Math.max(1, c.sampleRate * dur | 0), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain(); s.buffer = b; fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
  env(g, t, 0.003, vol, dur); s.connect(fl); fl.connect(g); g.connect(bus); if (wet) { const w = c.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); } s.start(t); s.stop(t + dur + 0.05);
}
// metal: inharmonic partials; wood: a damped low knock
const clank = (f, v, d = 0) => { [1, 2.42, 3.93, 5.4].forEach((m, k) => osc('sine', f * m, f * m * 0.995, 0.35 / (k + 1), v / (k + 1.4), d, 0.5)); noise(0.03, v * 0.8, 4200, 1.2, 'bandpass', d); };
const knock = (f, v, d = 0) => { osc('sine', f, f * 0.7, 0.12, v, d, 0.2); noise(0.05, v * 0.7, 900, 2, 'bandpass', d); };
const SCALE = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
export const sfx = {
  tap: () => { noise(0.02, 0.12, 2500, 2); osc('triangle', 900, 700, 0.03, 0.03, 0, 0); },
  pick: () => { osc('sine', 300, 520, 0.08, 0.08, 0, 0); noise(0.03, 0.05, 3000, 2); },
  drop: () => knock(180, 0.18),
  // a machine runs: servo whirr, a thunk, then the part pops out
  make: (mat = 'metal') => {
    noise(0.22, 0.06, 600, 3, 'bandpass', 0, 1800); osc('sawtooth', 90, 140, 0.2, 0.025, 0, 0);
    osc('sine', 120, 50, 0.12, 0.35, 0.16, 0.1);
    mat === 'metal' ? clank(820, 0.06, 0.2) : knock(240, 0.22, 0.2);
    osc('sine', 500, 900, 0.08, 0.06, 0.24, 0.2);
  },
  // merge: suction-in, an impact with a low body and a pitched bell that climbs with tier
  merge: (tier = 2, mat = 'metal') => {
    noise(0.12, 0.05, 800, 1, 'bandpass', 0, 3500, 0);
    osc('sine', 150, 45, 0.22, 0.5, 0.1, 0.1); noise(0.06, 0.25, 1600, 0.8, 'lowpass', 0.1);
    mat === 'metal' ? clank(500 + tier * 60, 0.1, 0.1) : knock(200 + tier * 25, 0.28, 0.1);
    const n = SCALE[Math.min(SCALE.length - 1, tier + 1)];
    [1, 2, 3].forEach((m, k) => osc('sine', n * m, n * m, 0.6 - k * 0.15, 0.09 / (k + 1), 0.12, 0.6));
    if (tier >= 3) [1.25, 1.5].forEach((m, k) => osc('sine', n * m, n * m, 0.5, 0.05, 0.2 + k * 0.07, 0.6));
  },
  whoosh: () => noise(0.35, 0.12, 400, 1.5, 'bandpass', 0, 2600, 0.2),
  deliver: () => { osc('sine', 660, 990, 0.12, 0.09, 0, 0.4); osc('sine', 990, 1320, 0.2, 0.07, 0.08, 0.6); noise(0.08, 0.1, 5000, 1, 'highpass', 0.05); },
  hammer: (k = 0) => { clank(600 + (k % 3) * 70, 0.09, 0); osc('sine', 110, 60, 0.1, 0.3, 0, 0.1); },
  reject: () => { osc('square', 220, 160, 0.12, 0.04, 0, 0); osc('square', 180, 130, 0.14, 0.04, 0.09, 0); },
  coin: (k = 0) => { const f = 1568 + k * 120; osc('sine', f, f, 0.18, 0.06, 0, 0.4); osc('sine', f * 1.5, f * 1.5, 0.12, 0.04, 0.05, 0.4); },
  fanfare: () => {
    osc('sine', 80, 40, 0.6, 0.5, 0, 0.3); noise(0.5, 0.15, 300, 0.7, 'lowpass', 0);
    [523.25, 659.25, 783.99, 1046.5].forEach((f, k) => { osc('triangle', f, f, 0.5, 0.08, 0.1 + k * 0.11, 0.6); osc('sine', f * 2, f * 2, 0.4, 0.03, 0.1 + k * 0.11, 0.6); });
    [1046.5, 1318.51, 1567.98].forEach(f => osc('sine', f, f, 1.4, 0.05, 0.6, 0.8));
    for (let i = 0; i < 10; i++) osc('sine', 2000 + Math.random() * 2500, 3000, 0.08, 0.025, 0.6 + i * 0.07, 0.6);
  },
  // the factory hum: a quiet bed that makes the world feel switched on
  ambience(on = true) {
    const c = C(); if (!c) return; if (!on) { amb?.stop(); amb = null; return; } if (amb) return;
    const n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let last = 0; for (let i = 0; i < n; i++) { last = last * 0.98 + (Math.random() * 2 - 1) * 0.02; d[i] = last * 3; }
    const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 380; g.gain.value = 0.05; s.connect(f); f.connect(g); g.connect(bus); s.start(); amb = s;
  }
};

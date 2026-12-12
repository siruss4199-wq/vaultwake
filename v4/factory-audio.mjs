// Short synthesized workshop sounds. Starts only after a user gesture; respects mute.
let ctx = null;
let muted = false;
let lastSale = 0;

function context() {
  if (!ctx) {
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch { return null; }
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
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq, delay = 0) {
  const c = context(); if (!c || c.state !== 'running') return;
  const len = Math.floor(c.sampleRate * dur), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
  src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 2.5; g.gain.value = vol;
  src.connect(bp); bp.connect(g); g.connect(c.destination); src.start(c.currentTime + delay);
}

const SOUNDS = {
  select: () => tone(1500, 0.03, 0.02, 'triangle'),
  click: () => { noise(0.04, 0.12, 3200); tone(900, 0.04, 0.02, 'square', 0, 0.7); },
  merge: () => { noise(0.05, 0.16, 2600); tone(620, 0.08, 0.03, 'triangle', 0.02, 1.3); },
  ratchet: () => { for (let i = 0; i < 4; i++) noise(0.025, 0.1, 2200 + i * 200, i * 0.045); },
  build: () => { for (let i = 0; i < 4; i++) noise(0.025, 0.12, 1800 + i * 300, i * 0.05); tone(330, 0.18, 0.035, 'triangle', 0.22, 1.5); tone(495, 0.2, 0.03, 'sine', 0.3, 1.2); },
  sale: () => { noise(0.07, 0.08, 400); tone(1320, 0.12, 0.016, 'sine', 0.05); tone(1760, 0.16, 0.012, 'sine', 0.09); },
  milestone: () => { tone(392, 0.14, 0.035, 'triangle'); tone(523, 0.16, 0.035, 'triangle', 0.1); tone(784, 0.25, 0.03, 'sine', 0.2); },
  error: () => tone(160, 0.08, 0.02, 'square', 0, 0.85)
};
export function sfx(name) {
  if (muted) return;
  if (name === 'sale') { const now = performance.now(); if (now - lastSale < 350) return; lastSale = now; }
  try { SOUNDS[name]?.(); } catch { /* audio is optional */ }
}

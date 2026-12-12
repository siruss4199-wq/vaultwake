// Static concept mockups. Board spec tokens: g/c/p + tier (gear/crate/power), Gt/Gl/Gc generators, ? mystery, J junk, . empty
const A = n => `../assets/${n}.webp`;
const SRC = { Gt: 'gen-toolbox', Gl: 'gen-lumber', Gc: 'gen-charger', '?': 'world-mystery', J: 'world-junk' };
function img(t) { if (SRC[t]) return A(SRC[t]); const f = { g: 'gear', c: 'crate', p: 'power' }[t[0]]; return A(f + t.slice(1)); }
function board(el, rows, opt = {}) {
  el.style.setProperty('--cols', rows[0].trim().split(/\s+/).length);
  for (const [r, line] of rows.entries()) line.trim().split(/\s+/).forEach((t, c) => {
    const d = document.createElement('div'); d.className = 'cell' + ((r + c) % 2 ? ' alt' : '');
    if (t !== '.') { const i = document.createElement('img'); i.src = img(t); i.className = 'it ' + (t[0] === 'G' ? 'gen' : t === '?' ? 'myst' : t === 'J' ? 'junk' : ''); d.appendChild(i); if (t[0] === 'G') d.classList.add('genCell'); }
    if (opt.glow?.includes(`${r},${c}`)) d.classList.add('glow');
    el.appendChild(d);
  });
}

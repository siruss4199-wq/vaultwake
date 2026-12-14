// Direction C art: hand-built flat vector pieces in one screen-print language —
// thick ink outline, two flat tones per material, one hard offset shadow. 100×100 viewBox.
const INK = '#1d2330';
const wrap = (body, shadow = true) => `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${shadow ? `<g transform="translate(4 6)" opacity=".22">${body.replace(/fill="[^"]+"/g, 'fill="#1d2330"').replace(/stroke="[^"]+"/g, 'stroke="none"')}</g>` : ''}<g stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const hexPts = (cx, cy, r, rot = 0) => Array.from({ length: 6 }, (_, k) => { const a = rot + k * Math.PI / 3; return `${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`; }).join(' ');
function cog(cx, cy, r, teeth, fill, hole = '#fff6e2') {
  let d = ''; for (let k = 0; k < teeth; k++) { const a = k / teeth * Math.PI * 2, s = Math.PI / teeth; const p = (rr, aa) => `${(cx + Math.cos(aa) * rr).toFixed(1)},${(cy + Math.sin(aa) * rr).toFixed(1)}`; d += (k ? 'L' : 'M') + p(r * 0.8, a - s * 0.9) + 'L' + p(r, a - s * 0.5) + 'L' + p(r, a + s * 0.5) + 'L' + p(r * 0.8, a + s * 0.9); }
  return `<path d="${d}Z" fill="${fill}"/><circle cx="${cx}" cy="${cy}" r="${r * 0.32}" fill="${hole}"/>`;
}
const STEEL = '#c7d0d8', STEEL_D = '#8e9aa6', BRASS = '#f2b630', BRASS_D = '#c8861a', WOOD = '#f0b56a', WOOD_D = '#c9803c', RED = '#ff5a3c', TEAL = '#24a59b';
export const ART = {
  gear1: wrap(`<polygon points="${hexPts(50, 54, 30, Math.PI / 6)}" fill="${STEEL}"/><polygon points="${hexPts(50, 54, 30, Math.PI / 6)}" fill="${STEEL_D}" stroke="none" clip-path="inset(55% 0 0 0)"/><circle cx="50" cy="54" r="12" fill="#fff6e2"/>`),
  gear2: wrap(`<rect x="44" y="34" width="13" height="46" rx="3" fill="${STEEL}"/>${[42, 50, 58, 66, 74].map(y => `<line x1="44" y1="${y}" x2="57" y2="${y - 4}"/>`).join('')}<polygon points="${hexPts(50, 28, 20, 0)}" fill="${STEEL_D}"/><polygon points="${hexPts(66, 70, 12, Math.PI / 6)}" fill="${BRASS}"/>`),
  gear3: wrap(cog(50, 54, 36, 10, BRASS) + `<circle cx="50" cy="54" r="22" fill="none" stroke="${BRASS_D}" stroke-width="4"/>`),
  gear4: wrap(cog(38, 60, 28, 9, BRASS) + cog(70, 36, 22, 8, RED, '#fff6e2')),
  crate1: wrap(`<rect x="14" y="46" width="72" height="14" rx="3" fill="${WOOD}" transform="rotate(-16 50 53)"/><rect x="16" y="58" width="70" height="14" rx="3" fill="${WOOD_D}" transform="rotate(-8 50 65)"/>`),
  crate2: wrap(`${[0, 1, 2].map(k => `<rect x="14" y="${38 + k * 14}" width="72" height="14" rx="3" fill="${k % 2 ? WOOD_D : WOOD}"/>`).join('')}<rect x="30" y="34" width="9" height="50" rx="2" fill="${TEAL}"/><rect x="62" y="34" width="9" height="50" rx="2" fill="${TEAL}"/>`),
  crate3: wrap(`<rect x="18" y="26" width="64" height="60" rx="5" fill="${WOOD}"/><rect x="18" y="26" width="64" height="11" fill="${WOOD_D}"/><rect x="18" y="75" width="64" height="11" fill="${WOOD_D}"/><line x1="24" y1="40" x2="76" y2="72"/><line x1="76" y1="40" x2="24" y2="72"/>`),
  crate4: wrap(`<rect x="16" y="24" width="68" height="64" rx="6" fill="#7d8b99"/><rect x="16" y="24" width="68" height="64" rx="6" fill="none"/><rect x="26" y="34" width="48" height="44" rx="3" fill="${TEAL}"/><path d="M42 50 L50 42 L58 50 M50 42 V68" stroke="#fff6e2" fill="none"/>`),
  toolbox: wrap(`<rect x="30" y="18" width="40" height="16" rx="6" fill="none" stroke-width="7"/><rect x="12" y="30" width="76" height="54" rx="7" fill="${RED}"/><rect x="12" y="30" width="76" height="14" rx="5" fill="#c8402a"/><rect x="42" y="47" width="16" height="9" rx="2" fill="${STEEL}"/>${cog(26, 70, 9, 7, BRASS)}`),
  lumber: wrap(`<line x1="22" y1="88" x2="34" y2="54" stroke-width="7"/><line x1="78" y1="88" x2="66" y2="54" stroke-width="7"/><line x1="38" y1="88" x2="30" y2="54" stroke-width="7"/><line x1="62" y1="88" x2="70" y2="54" stroke-width="7"/><rect x="8" y="34" width="84" height="24" rx="12" fill="#b97a3c"/><ellipse cx="88" cy="46" rx="7" ry="12" fill="${WOOD}"/><circle cx="88" cy="46" r="4" fill="none" stroke-width="2.5"/>`),
  coin: wrap(`<circle cx="50" cy="50" r="34" fill="${BRASS}"/><circle cx="50" cy="50" r="22" fill="none" stroke="${BRASS_D}"/><path d="M50 36 V64" stroke-width="5"/>`, false)
};
// the Toy Workshop, front elevation, in three build stages (0 frame, 1 half, 2 done)
export function workshop(stage) {
  const frame = `<g stroke="${INK}" stroke-width="4" fill="none"><rect x="20" y="70" width="160" height="90"/><path d="M20 70 L60 30 L100 70 L140 30 L180 70"/><line x1="60" y1="30" x2="60" y2="160"/><line x1="100" y1="70" x2="100" y2="160"/><line x1="140" y1="30" x2="140" y2="160"/><line x1="20" y1="115" x2="180" y2="115"/></g>`;
  const walls = `<rect x="20" y="${stage >= 2 ? 70 : 115}" width="160" height="${stage >= 2 ? 90 : 45}" fill="#ffd9a0" stroke="${INK}" stroke-width="4"/>`;
  const roof = stage >= 2 ? `<path d="M14 74 L60 26 L100 66 L140 26 L186 74 Z" fill="${TEAL}" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M60 26 L60 74 M140 26 L140 74" stroke="${INK}" stroke-width="4"/>` : '';
  const door = `<rect x="80" y="${stage >= 2 ? 112 : 125}" width="40" height="${stage >= 2 ? 48 : 35}" rx="4" fill="${RED}" stroke="${INK}" stroke-width="4"/>`;
  const wins = stage >= 2 ? [32, 138].map(x => `<rect x="${x}" y="88" width="30" height="26" rx="3" fill="#ffe680" stroke="${INK}" stroke-width="4"/>`).join('') : '';
  const sign = stage >= 2 ? `<rect x="64" y="76" width="72" height="20" rx="4" fill="${INK}"/><text x="100" y="91" font-size="13" font-weight="800" fill="#ffe680" text-anchor="middle" font-family="B,system-ui">TOYS</text>` : '';
  return `<svg viewBox="0 0 200 170" xmlns="http://www.w3.org/2000/svg"><g transform="translate(5 6)" opacity=".18"><rect x="20" y="70" width="160" height="90" fill="${INK}"/></g>${stage < 2 ? frame : ''}${walls}${roof}${door}${wins}${sign}</svg>`;
}
export const uri = svg => 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);

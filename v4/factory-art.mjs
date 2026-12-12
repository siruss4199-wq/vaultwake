// Pocket Foundry 2.0 — original procedural vector art (no external assets).
// One light direction (top-left), one depth direction (down-right, "extrusion"),
// one shared gradient set, so every part and machine reads as the same tabletop world.

const TAU = Math.PI * 2;
const f = n => +n.toFixed(2);

export const ART_DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<linearGradient id="pf-steel" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#f6f8f7"/><stop offset=".45" stop-color="#bfc9cc"/><stop offset="1" stop-color="#7f8e94"/></linearGradient>
<linearGradient id="pf-steelDark" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#97a4a9"/><stop offset="1" stop-color="#55646a"/></linearGradient>
<linearGradient id="pf-brass" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#fcebc0"/><stop offset=".5" stop-color="#ddb56a"/><stop offset="1" stop-color="#a47a37"/></linearGradient>
<linearGradient id="pf-sage" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#dbe8dc"/><stop offset=".5" stop-color="#a3c2b0"/><stop offset="1" stop-color="#6d9080"/></linearGradient>
<linearGradient id="pf-copper" x1="0" y1="0" x2=".55" y2="1"><stop offset="0" stop-color="#f8d2ae"/><stop offset=".5" stop-color="#d48d5c"/><stop offset="1" stop-color="#985532"/></linearGradient>
<linearGradient id="pf-board" x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#55625f"/><stop offset="1" stop-color="#2d3836"/></linearGradient>
<linearGradient id="pf-iron" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#5d6a6f"/><stop offset="1" stop-color="#333e43"/></linearGradient>
<linearGradient id="pf-wood" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#e2b77d"/><stop offset="1" stop-color="#a87443"/></linearGradient>
<linearGradient id="pf-cylH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eef2f1"/><stop offset=".35" stop-color="#c5cfd1"/><stop offset="1" stop-color="#6f7f85"/></linearGradient>
<linearGradient id="pf-cylV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#eef2f1"/><stop offset=".35" stop-color="#c5cfd1"/><stop offset="1" stop-color="#6f7f85"/></linearGradient>
<linearGradient id="pf-brassV" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fcebc0"/><stop offset=".4" stop-color="#dcb466"/><stop offset="1" stop-color="#94692c"/></linearGradient>
<linearGradient id="pf-brassH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fcebc0"/><stop offset=".4" stop-color="#dcb466"/><stop offset="1" stop-color="#94692c"/></linearGradient>
<linearGradient id="pf-sageH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2ede3"/><stop offset=".4" stop-color="#a6c4b2"/><stop offset="1" stop-color="#5f8272"/></linearGradient>
<radialGradient id="pf-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#e8ffd9"/><stop offset="1" stop-color="#8fc49d"/></radialGradient>
</defs></svg>`;

// ---------------------------------------------------------------- helpers
const INK = { steel: '#3d4a50', brass: '#5e431c', sage: '#3c564b', copper: '#5c3119', board: '#1d2524', iron: '#20292d', wood: '#5b3a1b' };
const EDGE = { steel: '#5d6c73', brass: '#7a5826', sage: '#4b6b5e', copper: '#73401f', board: '#1f2826', iron: '#262f33', wood: '#74491f' };
const FILL = { steel: 'url(#pf-steel)', brass: 'url(#pf-brass)', sage: 'url(#pf-sage)', copper: 'url(#pf-copper)', board: 'url(#pf-board)', iron: 'url(#pf-iron)', wood: 'url(#pf-wood)', steelDark: 'url(#pf-steelDark)' };

// Path with a thickness: dark copy offset down-right, then the lit face.
const solid = (d, mat, { dx = 1.6, dy = 2.6, sw = 1.5, rule = 'nonzero', fill } = {}) =>
  `<path d="${d}" transform="translate(${dx} ${dy})" fill="${EDGE[mat]}" stroke="${INK[mat]}" stroke-width="${sw}" stroke-linejoin="round" fill-rule="${rule}"/>` +
  `<path d="${d}" fill="${fill ?? FILL[mat]}" stroke="${INK[mat]}" stroke-width="${sw}" stroke-linejoin="round" fill-rule="${rule}"/>`;
const circlePath = (cx, cy, r, rev = false) => `M${f(cx - r)} ${f(cy)}a${r} ${r} 0 1 ${rev ? 0 : 1} ${2 * r} 0a${r} ${r} 0 1 ${rev ? 0 : 1} ${-2 * r} 0Z`;
function gearPath(cx, cy, ro, ri, n, hole = 0, rot = 0) {
  const s = TAU / n;
  let d = '';
  for (let i = 0; i < n; i++) {
    const a = rot + i * s;
    const pts = [[ri, a - s * 0.06], [ro, a + s * 0.1], [ro, a + s * 0.36], [ri, a + s * 0.52]];
    for (const [r, t] of pts) d += `${d ? 'L' : 'M'}${f(cx + r * Math.cos(t))} ${f(cy + r * Math.sin(t))}`;
  }
  d += 'Z';
  if (hole) d += circlePath(cx, cy, hole, true);
  return d;
}
const shine = (d, o = 0.55) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity="${o}"/>`;
const shadow = (cx = 33, cy = 55, rx = 21, ry = 4) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#1e2a2c" opacity=".22"/>`;
const bolt = (x, y, r = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width=".8"/>`;
const svg = (body, vb = '0 0 64 64', cls = '') => `<svg viewBox="${vb}" class="${cls}" aria-hidden="true" focusable="false">${body}</svg>`;

// Box seen 3/4: front rect + top + right faces.
function box(x, y, w, h, d, mat, { topFill, sideFill, sw = 1.5 } = {}) {
  const dx = d, dy = -d * 0.75;
  return `<path d="M${x} ${y}h${w}l${dx} ${dy}h${-w}Z" fill="${topFill ?? FILL[mat]}" stroke="${INK[mat]}" stroke-width="${sw}" stroke-linejoin="round"/>` +
    `<path d="M${x + w} ${y}l${dx} ${dy}v${h}l${-dx} ${-dy}Z" fill="${sideFill ?? EDGE[mat]}" stroke="${INK[mat]}" stroke-width="${sw}" stroke-linejoin="round"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${FILL[mat]}" stroke="${INK[mat]}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
// Horizontal cylinder from x0..x1 at centre y, radius r (ellipse end caps).
function cylH(x0, x1, y, r, mat = 'steel', grad = 'url(#pf-cylH)') {
  const rx = r * 0.42;
  return `<path d="M${x0} ${y - r}H${x1}a${rx} ${r} 0 0 1 0 ${2 * r}H${x0}Z" fill="${grad}" stroke="${INK[mat]}" stroke-width="1.5"/>` +
    `<ellipse cx="${x0}" cy="${y}" rx="${rx}" ry="${r}" fill="${FILL[mat]}" stroke="${INK[mat]}" stroke-width="1.5"/>`;
}
function cylV(x, y0, y1, r, mat = 'steel', grad = 'url(#pf-cylV)') {
  const ry = r * 0.42;
  return `<path d="M${x - r} ${y0}V${y1}a${r} ${ry} 0 0 0 ${2 * r} 0V${y0}Z" fill="${grad}" stroke="${INK[mat]}" stroke-width="1.5"/>` +
    `<ellipse cx="${x}" cy="${y0}" rx="${r}" ry="${ry}" fill="${FILL[mat]}" stroke="${INK[mat]}" stroke-width="1.5"/>`;
}

// ---------------------------------------------------------------- parts
const PARTS = {
  // Metal family — brushed steel
  'leaf-0': () => shadow(33, 50, 22, 4) +
    `<path d="M10 27L38 18L55 24L27 33Z" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M10 27L27 33V44L10 38Z" fill="#a3b0b5" stroke="${INK.steel}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M27 33L55 24V35L27 44Z" fill="${EDGE.steel}" stroke="${INK.steel}" stroke-width="1.6" stroke-linejoin="round"/>` +
    `<path d="M17 26.5L39 19.6M20 28.6L43 21.3M24 30.4L47 23" stroke="#fff" stroke-width=".9" opacity=".55"/>` +
    shine('M12 27.5L37 19.5', .8),
  'leaf-1': () => shadow(34, 55, 19, 4) + solid(gearPath(31, 30, 21, 15.5, 10, 5.5), 'steel', { rule: 'evenodd' }) +
    `<circle cx="31" cy="30" r="9.5" fill="none" stroke="${INK.steel}" stroke-width="1.2" opacity=".6"/>` +
    shine('M18 22a15 15 0 0 1 10-7', .8),
  'leaf-2': () => shadow(33, 56, 24, 4) +
    solid(gearPath(43, 20, 13, 9.5, 8, 3.5, 0.2), 'steel', { rule: 'evenodd' }) +
    solid(gearPath(24, 37, 18, 13.5, 10, 4.5), 'steel', { rule: 'evenodd' }) +
    `<circle cx="24" cy="37" r="8" fill="none" stroke="${INK.steel}" stroke-width="1.1" opacity=".55"/>` +
    shine('M13 31a12 12 0 0 1 8-6', .8) + shine('M36 15a8 8 0 0 1 5-3', .7),
  'leaf-3': () => shadow(34, 56, 24, 4) +
    box(9, 24, 36, 30, 12, 'steel', { sideFill: '#8695a0' }) +
    `<circle cx="27" cy="39" r="11" fill="url(#pf-iron)" stroke="${INK.steel}" stroke-width="1.5"/>` +
    `<path d="${gearPath(27, 39, 9, 6.5, 8, 2.5)}" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1" fill-rule="evenodd"/>` +
    bolt(13, 28) + bolt(41, 28) + bolt(13, 50) + bolt(41, 50) +
    cylH(48, 59, 34, 3.6) + shine('M11 26H43', .7),
  'leaf-4': () => shadow(33, 56, 25, 4) +
    `<g transform="rotate(-35 32 32)">${cylH(6, 58, 32, 4.2)}` +
    `<ellipse cx="11" cy="32" rx="4" ry="10" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5"/>` +
    `<ellipse cx="54" cy="32" rx="4" ry="10" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5"/>` +
    `<ellipse cx="32" cy="32" rx="5" ry="14" fill="${EDGE.steel}" stroke="${INK.steel}" stroke-width="1.5"/>` +
    `<path d="M30 18.5v27M34 18.5v27" stroke="${INK.steel}" stroke-width=".8" opacity=".6"/>` +
    `<ellipse cx="12" cy="32" rx="1.6" ry="4" fill="${INK.brass}" opacity=".5"/></g>`,

  // Fastener family — brass
  'wood-0': () => shadow(33, 52, 18, 4) +
    `<g transform="rotate(-42 32 32)">${cylH(14, 50, 32, 5.2, 'brass', 'url(#pf-brassH)')}` +
    `<path d="M16 28.5H48" stroke="#fff" stroke-width="1.2" opacity=".55"/></g>`,
  'wood-1': () => shadow(34, 54, 20, 4) +
    `<g transform="rotate(-40 32 34)">${cylH(30, 57, 34, 5.2, 'brass', 'url(#pf-brassH)')}` +
    [35, 39, 43, 47, 51].map(x => `<path d="M${x} 29l2 10" stroke="${INK.brass}" stroke-width="1" opacity=".7"/>`).join('') +
    `<path d="M14 24h14l3 4v12l-3 4H14l-3-4V28Z" fill="${EDGE.brass}" stroke="${INK.brass}" stroke-width="1.5" stroke-linejoin="round" transform="translate(1.6 2)"/>` +
    `<path d="M14 24h14l3 4v12l-3 4H14l-3-4V28Z" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M11 28h20M11 40h20" stroke="${INK.brass}" stroke-width="1" opacity=".55"/>${shine('M14 26h12', .8)}</g>`,
  'wood-2': () => shadow(34, 55, 20, 4) +
    solid(circlePath(31, 30, 21) + circlePath(31, 30, 10.5, true), 'brass', { rule: 'evenodd' }) +
    `<circle cx="31" cy="30" r="15.8" fill="url(#pf-iron)" stroke="${INK.brass}" stroke-width="1"/>` +
    Array.from({ length: 9 }, (_, i) => { const a = i * TAU / 9 - 1; const x = f(31 + 15.8 * Math.cos(a)), y = f(30 + 15.8 * Math.sin(a)); return `<circle cx="${x}" cy="${y}" r="3.6" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width=".8"/><circle cx="${f(x - 1.1)}" cy="${f(y - 1.1)}" r="1" fill="#fff" opacity=".8"/>`; }).join('') +
    `<circle cx="31" cy="30" r="10.5" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.4"/><circle cx="31" cy="30" r="6" fill="#2c3538" stroke="${INK.brass}" stroke-width="1.2"/>` +
    shine('M16 21a17 17 0 0 1 11-8', .8),
  'wood-3': () => shadow(33, 54, 24, 4) +
    cylH(16, 48, 32, 10, 'brass', 'url(#pf-brassH)') +
    `<ellipse cx="22" cy="32" rx="6.5" ry="17" fill="${EDGE.brass}" stroke="${INK.brass}" stroke-width="1.5" transform="translate(1.4 0)"/>` +
    `<ellipse cx="22" cy="32" rx="6.5" ry="17" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5"/>` +
    `<path d="M41 15.5a6.5 17 0 0 1 0 33" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5"/>` +
    [-11, -4, 4, 11].map(dy => bolt(22 + Math.abs(dy) * -0.1, 32 + dy, 1.5)).join('') +
    `<ellipse cx="22" cy="32" rx="2.2" ry="5" fill="#2c3538"/>${shine('M24 23H44', .7)}`,
  'wood-4': () => shadow(33, 57, 18, 4) +
    `<path d="M29 34L23 52M37 34L41 52" stroke="${INK.steel}" stroke-width="1.5"/>` +
    `<path d="M28 33h10l5 18H22Z" fill="url(#pf-steelDark)" stroke="${INK.steel}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<circle cx="32" cy="51" r="7" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1.5"/><circle cx="32" cy="51" r="3" fill="#2c3538"/>` +
    cylV(32, 12, 32, 14, 'brass', 'url(#pf-brassV)') +
    `<path d="M18 19.5a14 5.9 0 0 0 28 0M18 24.5a14 5.9 0 0 0 28 0" fill="none" stroke="${INK.brass}" stroke-width="1.4"/>` +
    `<ellipse cx="27" cy="11" rx="6" ry="1.8" fill="#fff" opacity=".5"/>`,

  // Fluid family — sage painted pipework, copper fittings
  'water-0': () => shadow(33, 52, 22, 4) + cylH(12, 50, 32, 11, 'sage', 'url(#pf-sageH)') +
    `<ellipse cx="12" cy="32" rx="4.6" ry="11" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1.5"/><ellipse cx="12" cy="32" rx="2.8" ry="7" fill="#23302c"/>` +
    `<path d="M30 21v22M34 21v22" stroke="url(#pf-copper)" stroke-width="3"/>${shine('M16 24.5H48', .65)}`,
  'water-1': () => shadow(34, 55, 21, 4) +
    `<path d="M14 18h12v14a6 6 0 0 0 6 6h14v12H32A18 18 0 0 1 14 32Z" transform="translate(1.6 2.4)" fill="${EDGE.sage}" stroke="${INK.sage}" stroke-width="1.5"/>` +
    `<path d="M14 18h12v14a6 6 0 0 0 6 6h14v12H32A18 18 0 0 1 14 32Z" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<rect x="11" y="13" width="18" height="6" rx="1.5" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1.3"/>` +
    `<rect x="45" y="35" width="6" height="18" rx="1.5" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1.3"/>` +
    shine('M17 21v11a14 14 0 0 0 4 9', .65),
  'water-2': () => shadow(33, 55, 24, 4) + cylH(8, 56, 40, 7, 'sage', 'url(#pf-sageH)') +
    `<path d="M22 46V33q10-7 20 0v13Z" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1.5"/>` +
    `<rect x="30" y="16" width="4" height="15" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1"/>` +
    `<ellipse cx="32" cy="16" rx="14" ry="5" fill="none" stroke="${INK.brass}" stroke-width="5.5"/><ellipse cx="32" cy="16" rx="14" ry="5" fill="none" stroke="url(#pf-brass)" stroke-width="3.5"/>` +
    `<path d="M18 16h28M32 11v10" stroke="${INK.brass}" stroke-width="1.5"/><circle cx="32" cy="16" r="2.5" fill="url(#pf-brass)" stroke="${INK.brass}"/>`,
  'water-3': () => shadow(33, 56, 25, 4) +
    [16, 32, 48].map(x => cylV(x, 14, 34, 4.6, 'sage', 'url(#pf-sage)') + `<ellipse cx="${x}" cy="14" rx="6" ry="2.6" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1.2"/><ellipse cx="${x}" cy="14" rx="2.6" ry="1.1" fill="#23302c"/>`).join('') +
    cylH(7, 55, 40, 8, 'sage', 'url(#pf-sageH)') + `<ellipse cx="7" cy="40" rx="3.4" ry="8" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1.3"/>` + shine('M12 34.5H52', .6),
  'water-4': () => shadow(33, 57, 25, 4) +
    box(8, 48, 48, 5, 4, 'iron') +
    cylH(34, 56, 34, 10, 'steel') + [40, 45, 50].map(x => `<path d="M${x} 25v18" stroke="${INK.steel}" stroke-width="1" opacity=".6"/>`).join('') +
    solid(circlePath(23, 32, 15), 'sage') +
    `<path d="M23 17h14v7H27" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1.5"/>` +
    `<circle cx="23" cy="32" r="6" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1.3"/><circle cx="23" cy="32" r="2" fill="#23302c"/>` + shine('M12 25a12 12 0 0 1 7-6', .7),

  // Electronics family — charcoal boards, copper contacts
  'crystal-0': () => shadow(33, 50, 20, 4) + box(14, 30, 30, 14, 10, 'board', { topFill: 'url(#pf-board)', sideFill: '#202927' }) +
    `<path d="M20 29.4L39 29.4L44 25.4L25 25.4Z" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1"/>` +
    `<rect x="18" y="34" width="22" height="6" rx="1" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1"/><circle cx="29" cy="37" r="1.5" fill="#1d2524"/>`,
  'crystal-1': () => shadow(33, 54, 23, 4) + box(9, 28, 40, 20, 8, 'board', { topFill: '#6d7a77', sideFill: '#232c2a' }) +
    [17, 29, 41].map(x => `<rect x="${x - 4.5}" y="32" width="9" height="12" rx="1.5" fill="#1d2524"/><circle cx="${x}" cy="38" r="3.4" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width="1"/><path d="M${x - 2} 38h4" stroke="${INK.copper}" stroke-width="1.2"/>`).join('') +
    [15, 27, 39].map(x => `<path d="M${x + 4} 24.5l3.5-2.6" stroke="url(#pf-copper)" stroke-width="2.4" stroke-linecap="round"/>`).join(''),
  'crystal-2': () => shadow(33, 53, 26, 4) +
    `<path d="M6 34L36 20L58 30L28 44Z" fill="#1f2826" transform="translate(0 3)"/><path d="M6 34L36 20L58 30L28 44Z" fill="url(#pf-board)" stroke="${INK.board}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<path d="M13 33.5L24 28.5L33 32.5M20 37L30 32.5L44 38.5M38 23.5L48 28" stroke="url(#pf-copper)" stroke-width="1.4" fill="none"/>` +
    `<path d="M27 26.5L37 22L46 26L36 30.5Z" fill="#20292b" stroke="#111" stroke-width="1"/><path d="M36 30.5V33L46 28.5V26" fill="#151b1c"/>` +
    `<circle cx="17" cy="36" r="2" fill="url(#pf-copper)"/><circle cx="48" cy="32" r="2" fill="url(#pf-copper)"/>` + cylV(24, 36, 40, 2.6, 'sage', 'url(#pf-sage)'),
  'crystal-3': () => shadow(33, 56, 20, 4) +
    [20, 28, 36].map(x => `<path d="M${x} 48v6" stroke="url(#pf-copper)" stroke-width="2.4"/>`).join('') +
    box(13, 22, 28, 27, 10, 'board', { topFill: '#7c8a86', sideFill: '#29332f' }) +
    `<rect x="17" y="27" width="20" height="8" rx="1" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1"/><path d="M19 31h10" stroke="${INK.sage}" stroke-width="1.4"/>` +
    `<circle cx="27" cy="42" r="2.4" fill="url(#pf-copper)"/>`,
  'crystal-4': () => shadow(33, 57, 24, 4) + box(8, 22, 40, 32, 10, 'board', { topFill: '#7c8a86', sideFill: '#29332f' }) +
    `<rect x="12" y="26" width="24" height="15" rx="2" fill="#16201d" stroke="#0d1312" stroke-width="1"/><rect x="14" y="28" width="20" height="11" rx="1" fill="url(#pf-glow)" opacity=".9"/>` +
    `<path d="M16 35l4-3 3 2 5-4 4 3" fill="none" stroke="#2f5a41" stroke-width="1.3"/>` +
    `<circle cx="41" cy="30" r="2.6" fill="url(#pf-copper)" stroke="${INK.copper}" stroke-width=".8"/><circle cx="41" cy="38" r="2.6" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width=".8"/>` +
    [14, 19, 24, 29].map(x => `<path d="M${x} 46v5" stroke="url(#pf-copper)" stroke-width="2"/>`).join('')
};
const partCache = new Map();
export function partSVG(fam, tier) {
  const k = `${fam}-${tier}`;
  if (!partCache.has(k)) partCache.set(k, svg((PARTS[k] ?? (() => `<circle cx="32" cy="32" r="18" fill="#bbb" stroke="#555"/>`))(), '3 4 59 57', 'pf-part'));
  return partCache.get(k);
}
export const PART_KEYS = Object.keys(PARTS);

// ---------------------------------------------------------------- machines
// viewBox 0 0 120 96. Moving groups are driven by CSS custom properties that
// the UI sets from real job progress: --ram (press), --arm (assembler),
// --slide (packer), --spin (flywheel/rollers). No animation without a job.
const plinth = (x = 8, w = 104) => `<path d="M${x} 80h${w}l6-5H${x + 6}Z" fill="#7b878b" stroke="${INK.iron}" stroke-width="1.5" stroke-linejoin="round"/><rect x="${x}" y="80" width="${w}" height="9" rx="1.5" fill="url(#pf-iron)" stroke="${INK.iron}" stroke-width="1.5"/>` +
  `<path d="M${x + 2} 81.5h${w - 4}" stroke="#fff" stroke-width=".8" opacity=".18"/>` + [x + 5, x + w - 5].map(cx => `<circle cx="${cx}" cy="84.5" r="1.5" fill="#8d999d" stroke="${INK.iron}" stroke-width=".7"/>`).join('') +
  `<path d="M${x + w / 2 - 9} 82.5h18v4h-18Z" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width=".7"/>`;
const lamp = (x, y) => `<rect x="${x - 1.2}" y="${y}" width="2.4" height="6" fill="${INK.iron}"/><circle class="pf-lamp" cx="${x}" cy="${y}" r="3.4" stroke="${INK.iron}" stroke-width="1"/>`;
const roller = (x, y, r = 4.5) => `<g class="pf-spin" style="transform-origin:${x}px ${y}px"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1.2"/><path d="M${x - r + 1} ${y}h${2 * r - 2}" stroke="${INK.steel}" stroke-width="1"/></g>`;

function pressSVG(level) {
  let b = plinth();
  if (level >= 2) b += `<g>${box(4, 58, 18, 14, 5, 'iron')}${roller(9, 56, 4)}${roller(18, 56, 4)}</g>`; // feed rollers
  b += cylV(30, 20, 76, 4.2) + cylV(86, 20, 76, 4.2); // columns
  b += box(40, 66, 36, 9, 7, 'iron', { topFill: '#8c989c' }); // bed
  b += `<g class="pf-stockOnBed"><path d="M48 62L66 62L70 59L52 59Z" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1"/><rect x="48" y="62" width="18" height="3.5" fill="#9aa7ac" stroke="${INK.steel}" stroke-width="1"/></g>`;
  b += `<g class="pf-ram">${cylV(58, 22, 40, 4.4)}${box(42, 40, 32, 9, 6, 'steel', { sideFill: '#8494a0' })}<path d="M44 49h28l-2 3H46Z" fill="url(#pf-iron)"/></g>`;
  b += box(18, 14, 76, 11, 8, 'iron', { topFill: '#7c898e' }) + `<rect x="47" y="16.5" width="22" height="6" rx="1" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1"/>` + bolt(23, 19.5) + bolt(89, 19.5);
  if (level >= 3) b += cylV(58, 0, 12, 6.5, 'brass', 'url(#pf-brassV)') + `<path d="M64 8q12 0 14 8" fill="none" stroke="${INK.iron}" stroke-width="2.4"/><path d="M52 8q-12 0-14 8" fill="none" stroke="${INK.iron}" stroke-width="2.4"/>`;
  if (level >= 4) b += `<g>${box(96, 52, 16, 22, 6, 'sage')}<g class="pf-spin" style="transform-origin:104px 40px"><circle cx="104" cy="40" r="10" fill="none" stroke="${INK.iron}" stroke-width="4"/><circle cx="104" cy="40" r="10" fill="none" stroke="url(#pf-steel)" stroke-width="2.4"/><path d="M94 40h20M104 30v20" stroke="${INK.steel}" stroke-width="1.6"/></g>${lamp(14, 40)}</g>`;
  return b;
}
function armSVG(x, mirror, level) {
  const s = mirror ? -1 : 1;
  const upper = level >= 2 ? 26 : 22;
  return `<g transform="translate(${x} 66) scale(${s} 1)"><path d="M-9 8h18l-3-8h-12Z" fill="url(#pf-iron)" stroke="${INK.iron}" stroke-width="1.4"/>` +
    `<g class="pf-armLow"><rect x="-3.5" y="-${upper}" width="7" height="${upper}" rx="3" fill="url(#pf-cylV)" stroke="${INK.steel}" stroke-width="1.3"/><circle cx="0" cy="0" r="4.4" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.2"/>` +
    `<g class="pf-armUp" style="--up:-${upper}px"><rect x="-3" y="-3" width="${level >= 2 ? 24 : 20}" height="6" rx="3" fill="url(#pf-cylH)" stroke="${INK.steel}" stroke-width="1.3"/><circle cx="0" cy="0" r="3.8" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.1"/>` +
    `<g transform="translate(${level >= 2 ? 22 : 18} 0)"><rect x="-2" y="-2" width="5" height="8" fill="url(#pf-iron)"/><path class="pf-grip" d="M-3 6v6M4 6v6" stroke="${level >= 2 ? INK.brass : INK.iron}" stroke-width="2.4" stroke-linecap="round"/></g></g></g></g>`;
}
function assemblerSVG(level) {
  let b = plinth();
  if (level >= 4) b += `<path d="M12 74V20h96v54" fill="none" stroke="#55646a" stroke-width="3"/><path d="M12 20l6-5h96l-6 5M108 20l6-5v54" fill="none" stroke="#55646a" stroke-width="2"/>` + lamp(60, 9);
  b += box(16, 66, 88, 8, 6, 'wood', { topFill: 'url(#pf-wood)', sideFill: '#8a5d33' }); // bench
  b += `<g class="pf-workpiece">${box(56, 56, 14, 10, 5, 'sage')}</g>`;
  b += armSVG(36, false, level);
  if (level >= 3) b += armSVG(88, true, level);
  if (level >= 2) b += `<rect x="78" y="58" width="16" height="8" rx="1.5" fill="url(#pf-board)" stroke="${INK.board}" stroke-width="1.2"/><circle cx="83" cy="62" r="1.6" fill="#9fd3a9"/><circle cx="89" cy="62" r="1.6" fill="url(#pf-brass)"/>`;
  return b;
}
function packerSVG(level) {
  let b = plinth();
  b += `<rect x="6" y="64" width="108" height="9" rx="4.5" fill="#2d3639" stroke="${INK.iron}" stroke-width="1.5"/>`;
  b += `<rect class="pf-belt" x="8" y="64.8" width="104" height="3" fill="url(#pf-beltTex)" opacity=".0"/>`;
  const rollers = level >= 2 ? [14, 30, 46, 62, 78, 94, 106] : [16, 60, 104];
  b += rollers.map(x => roller(x, 68.5, 3.6)).join('');
  // Hopper on a steel post drops goods onto the belt.
  b += `<rect x="18" y="20" width="4.5" height="44" fill="url(#pf-cylV)" stroke="${INK.steel}" stroke-width="1.2"/><rect x="18" y="24" width="16" height="3.5" fill="url(#pf-iron)"/>` + `<path d="M22 18h34l-9 22H31Z" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1.5" stroke-linejoin="round"/><path d="M22 18l5-4h34l-5 4" fill="#dfe6e7" stroke="${INK.steel}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<rect x="33" y="40" width="12" height="6" fill="url(#pf-iron)" stroke="${INK.iron}" stroke-width="1.2"/><rect x="36" y="12" width="6" height="4" fill="url(#pf-brass)"/>`;
  b += `<g class="pf-crateRide">${crateBody(26, 44, 1)}</g>`;
  if (level >= 3) b += `<g>${crateBody(88, 30, .8)}${crateBody(96, 44, .8)}${crateBody(82, 44, .8)}</g>`;
  if (level >= 4) b += `<path d="M64 18h24l-6 18H70Z" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width="1.5" stroke-linejoin="round"/>` + lamp(104, 12);
  return b;
}
function crateBody(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${box(0, 6, 20, 14, 7, 'wood', { topFill: '#ecc690', sideFill: '#94653a' })}` +
    `<path d="M0 13h20M7 6v14M13 6v14" stroke="${INK.wood}" stroke-width="1" opacity=".55"/><path d="M0 6h3v3H0ZM17 6h3v3h-3ZM0 17h3v3H0ZM17 17h3v3h-3Z" fill="url(#pf-brass)"/></g>`;
}
// ---- Line B: frames and kits. Different silhouettes from Line A so the two
// lines read apart at a glance: a long low press brake, a rotary kit table,
// and a strapping arch over the conveyor.
function brakeSVG(level) {
  let b = plinth();
  // side housings (C-frames)
  b += box(10, 26, 14, 50, 6, 'sage') + box(94, 26, 14, 50, 6, 'sage');
  b += `<path d="M14 34h6M14 40h6" stroke="${INK.sage}" stroke-width="1.2" opacity=".6"/>` + bolt(17, 70) + bolt(101, 70);
  // lower beam with V-die
  b += box(22, 64, 74, 10, 5, 'iron', { topFill: '#8c989c' }) + `<path d="M44 64l4-4h22l4 4" fill="url(#pf-steelDark)" stroke="${INK.iron}" stroke-width="1.2"/><path d="M55 60l4 3 4-3" fill="none" stroke="${INK.iron}" stroke-width="1.2"/>`;
  // sheet on the die (flat at the top of the stroke, bent at the bottom)
  b += `<g class="pf-sheetFlat"><path d="M38 59h42l3-2.4H41Z" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1"/></g>`;
  b += `<g class="pf-sheetBent"><path d="M40 52L59 60L78 52" fill="none" stroke="${INK.steel}" stroke-width="3.2" stroke-linejoin="round"/><path d="M40 52L59 60L78 52" fill="none" stroke="#dfe6e7" stroke-width="1.4" stroke-linejoin="round"/></g>`;
  // upper beam (ram) with punch
  b += `<g class="pf-ram">${box(20, 30, 78, 12, 6, 'steel', { sideFill: '#8494a0' })}<path d="M50 42h18l-9 9Z" fill="url(#pf-steelDark)" stroke="${INK.steel}" stroke-width="1.2" stroke-linejoin="round"/><rect x="48" y="33" width="22" height="5" rx="1" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1"/></g>`;
  // crown
  b += box(8, 18, 102, 8, 7, 'iron', { topFill: '#7c898e' }) + bolt(14, 22) + bolt(104, 22);
  if (level >= 2) b += `<g class="pf-spin" style="transform-origin:17px 12px"><circle cx="17" cy="12" r="8" fill="none" stroke="${INK.iron}" stroke-width="3.6"/><circle cx="17" cy="12" r="8" fill="none" stroke="url(#pf-steel)" stroke-width="2"/><path d="M9 12h16M17 4v16" stroke="${INK.steel}" stroke-width="1.4"/></g>`;
  if (level >= 3) b += cylV(36, 2, 18, 4, 'brass', 'url(#pf-brassV)') + cylV(82, 2, 18, 4, 'brass', 'url(#pf-brassV)') + `<path d="M36 4h46" stroke="${INK.iron}" stroke-width="2.2"/>`;
  if (level >= 4) b += `<path d="M24 46h70" stroke="#e7b04e" stroke-width="1.4" stroke-dasharray="3 3"/>${box(100, 52, 14, 12, 4, 'board')}<circle cx="105" cy="57" r="1.5" fill="#9fd3a9"/><circle cx="110" cy="57" r="1.5" fill="#df6b4a"/>` + lamp(59, 6);
  return b;
}
function kitBenchSVG(level) {
  let b = plinth();
  b += box(16, 68, 88, 6, 5, 'wood', { topFill: 'url(#pf-wood)', sideFill: '#8a5d33' });
  // rotary table: a flattened disc whose fixtures turn with the job (--spin)
  b += `<ellipse cx="62" cy="66" rx="30" ry="10" fill="#4d585c" stroke="${INK.iron}" stroke-width="1.5"/>`;
  b += `<g transform="translate(62 62) scale(1 .34)"><g class="pf-spin">` +
    `<circle r="30" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="3"/><circle r="8" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="3"/>` +
    [0, 90, 180, 270].map(a => `<g transform="rotate(${a})"><rect x="14" y="-6" width="12" height="12" rx="2" fill="${level >= 2 ? 'url(#pf-sage)' : 'url(#pf-steelDark)'}" stroke="${INK.iron}" stroke-width="2.4"/></g>`).join('') +
    `</g></g>`;
  // the kit being assembled: a bent frame plus a Line A good
  b += `<g class="pf-workpiece"><path d="M52 54l6 4 6-4" fill="none" stroke="${INK.steel}" stroke-width="3" stroke-linejoin="round"/><path d="M52 54l6 4 6-4" fill="none" stroke="#e6ecec" stroke-width="1.2" stroke-linejoin="round"/>${box(62, 50, 9, 7, 3.5, 'sage')}</g>`;
  b += armSVG(28, false, level);
  if (level >= 3) b += armSVG(96, true, level);
  // parts trays
  b += `<g>${box(4, 58, 14, 8, 4, 'iron')}<path d="M7 57l3-2 3 2M11 57l3-2 3 2" fill="none" stroke="#dfe6e7" stroke-width="1.4"/></g>`;
  if (level >= 2) b += `<g>${box(102, 58, 14, 8, 4, 'iron')}${box(104, 52, 5, 5, 2.5, 'sage')}${box(110, 52, 5, 5, 2.5, 'sage')}</g>`;
  if (level >= 4) b += `<path d="M14 72V16h96v56" fill="none" stroke="#55646a" stroke-width="3"/><path d="M14 16l6-5h96l-6 5" fill="none" stroke="#55646a" stroke-width="2"/>` + lamp(62, 4);
  return b;
}
function strapperSVG(level) {
  let b = plinth();
  b += `<rect x="6" y="64" width="108" height="9" rx="4.5" fill="#2d3639" stroke="${INK.iron}" stroke-width="1.5"/>`;
  const rollers = level >= 2 ? [14, 30, 46, 62, 78, 94, 106] : [16, 60, 104];
  b += rollers.map(x => roller(x, 68.5, 3.6)).join('');
  // the kit rides through the arch and comes out strapped
  b += `<g class="pf-crateRide">${kitBody(18, 42, 1)}<path class="pf-strapBand" d="M27 49v14M18 56h18" stroke="url(#pf-brassH)" stroke-width="2.2"/></g>`;
  // strapping arch
  b += `<path d="M42 64V22h30v42" fill="none" stroke="${INK.iron}" stroke-width="7" stroke-linejoin="round"/><path d="M42 64V22h30v42" fill="none" stroke="url(#pf-sage)" stroke-width="4.5" stroke-linejoin="round"/>`;
  b += `<g class="pf-strapHead">${box(50, 24, 14, 7, 4, 'iron')}<rect x="54" y="31" width="6" height="4" fill="url(#pf-brass)"/></g>`;
  // strap coil
  b += `<g class="pf-spin" style="transform-origin:90px 34px"><circle cx="90" cy="34" r="9" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.5"/><circle cx="90" cy="34" r="3" fill="url(#pf-iron)"/><path d="M90 25v4M90 39v4" stroke="${INK.brass}" stroke-width="1.2"/></g><path d="M81 34H72" stroke="url(#pf-brassH)" stroke-width="1.6"/>`;
  if (level >= 3) b += `<g>${kitBody(92, 46, .7)}${kitBody(102, 46, .7)}</g>`;
  if (level >= 2) b += `<path d="M42 22l-6-6M72 22l6-6" stroke="${INK.iron}" stroke-width="2"/>`;
  if (level >= 4) b += cylV(57, 6, 20, 4, 'steel') + lamp(104, 12);
  return b;
}
function kitBody(x, y, s) {
  return `<g transform="translate(${x} ${y}) scale(${s})">${box(0, 6, 18, 15, 6, 'steel', { topFill: '#e3e9ea', sideFill: '#8a9aa0' })}` +
    `<path d="M3 11l3 3 3-3" fill="none" stroke="${INK.steel}" stroke-width="1"/><rect x="10" y="10" width="6" height="5" fill="url(#pf-sage)" stroke="${INK.sage}" stroke-width=".8"/></g>`;
}
export function machineSVG(stage, level, kind = 'A') {
  if (level <= 0) return svg(`<path d="M10 84h100" stroke="#8b8273" stroke-width="2" stroke-dasharray="5 5"/><rect x="26" y="26" width="68" height="54" rx="6" fill="none" stroke="#8b8273" stroke-width="2" stroke-dasharray="6 5"/><path d="M60 42v22M49 53h22" stroke="#8b8273" stroke-width="3" stroke-linecap="round"/>`, '0 0 120 96', 'pf-machine empty');
  const body = kind === 'B'
    ? (stage === 'press' ? brakeSVG(level) : stage === 'assembler' ? kitBenchSVG(level) : strapperSVG(level))
    : (stage === 'press' ? pressSVG(level) : stage === 'assembler' ? assemblerSVG(level) : packerSVG(level));
  return svg(body, '0 0 120 96', `pf-machine ${stage} kind${kind} lv${level}`);
}

// ---------------------------------------------------------------- tokens & icons
export const tokenSVG = {
  stock: svg(`<path d="M3 9L13 5L21 8L11 12Z" fill="url(#pf-steel)" stroke="${INK.steel}" stroke-width="1"/><path d="M3 9L11 12V16L3 13Z" fill="#a3b0b5" stroke="${INK.steel}" stroke-width="1"/><path d="M11 12L21 8V12L11 16Z" fill="${EDGE.steel}" stroke="${INK.steel}" stroke-width="1"/>`, '0 0 24 20', 'pf-token'),
  standard: svg(box(4, 8, 13, 10, 5, 'sage') + `<path d="M4 13h13" stroke="${INK.sage}" stroke-width="1"/>`, '0 0 24 20', 'pf-token'),
  precision: svg(box(4, 8, 13, 10, 5, 'brass') + `<circle cx="10.5" cy="13" r="2.6" fill="none" stroke="${INK.brass}" stroke-width="1.2"/>`, '0 0 24 20', 'pf-token'),
  crate: svg(crateBody(2, -3, 1), '0 0 30 24', 'pf-token'),
  frame: svg(`<path d="M4 7l8 6 8-6" fill="none" stroke="${INK.steel}" stroke-width="4" stroke-linejoin="round"/><path d="M4 7l8 6 8-6" fill="none" stroke="#e6ecec" stroke-width="2" stroke-linejoin="round"/>`, '0 0 24 20', 'pf-token'),
  bracket: svg(`<path d="M5 5v11h13" fill="none" stroke="${INK.copper}" stroke-width="5" stroke-linejoin="round"/><path d="M5 5v11h13" fill="none" stroke="url(#pf-copper)" stroke-width="3" stroke-linejoin="round"/><circle cx="5" cy="8" r="1" fill="${INK.copper}"/><circle cx="15" cy="16" r="1" fill="${INK.copper}"/>`, '0 0 24 20', 'pf-token'),
  kit: svg(kitBody(3, -3, .9) + `<path d="M11 3v14" stroke="url(#pf-brassH)" stroke-width="1.6"/>`, '0 0 24 20', 'pf-token')
};
export const coinSVG = svg(`<circle cx="12" cy="13" r="9" fill="${EDGE.brass}"/><circle cx="11" cy="11.5" r="9" fill="url(#pf-brass)" stroke="${INK.brass}" stroke-width="1.2"/><path d="${gearPath(11, 11.5, 5.4, 4, 8, 1.8)}" fill="none" stroke="${INK.brass}" stroke-width="1" fill-rule="evenodd"/>`, '0 0 24 24', 'pf-coin');
const icon = d => svg(`<path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`, '0 0 24 24', 'pf-icon');
export const ICONS = {
  build: icon('M14.5 5.5a4 4 0 0 0-5 5L4 16l4 4 5.5-5.5a4 4 0 0 0 5-5l-2.5 2.5-2.5-.5-.5-2.5Z'),
  machines: icon(gearPath(12, 12, 8.5, 6.4, 8, 2.6)),
  settings: icon('M4 7h10M18 7h2M4 17h4M12 17h8M16 5v4M10 15v4'),
  sound: icon('M4 9v6h4l5 4V5L8 9Z M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11'),
  mute: icon('M4 9v6h4l5 4V5L8 9Z M16 9l5 6M21 9l-5 6'),
  pause: icon('M8 5v14M16 5v14'),
  play: icon('M7 5l12 7-12 7Z'),
  scrap: icon('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13'),
  close: icon('M6 6l12 12M18 6L6 18'),
  lock: icon('M6 11h12v9H6Z M8.5 11V8a3.5 3.5 0 0 1 7 0v3'),
  check: icon('M5 12.5l4.5 4.5L19 7'),
  arrow: icon('M5 12h14M13 6l6 6-6 6')
};

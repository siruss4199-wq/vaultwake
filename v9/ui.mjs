// The small shared frame of the three experiments: stage, two buttons, end card, saving.
import { THREE, stage, bake, grp, el, $, sfx, FILM, Q } from '../v7/engine.mjs'; import { store } from '../v5/store.mjs';
export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const solid = (...o) => bake(grp(...o), { shade: .04 }); // joins fixed parts and gives them the colours the materials expect
export const table = (o = {}) => { const E = stage({ sky: o.sky || '#33505c', sun: { c: '#fff0d6', i: 2.7, d: [-4, 11, 5] }, exposure: .98, hemi: ['#f3f8ff', '#a08c74', 1], env: { room: '#a3adb3', key: 9, fill: 4, i: .75 } }); E.cam.near = 2; return E; };
export function frame(redo) { const h = el('sq', '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>'), r = el('sq', '<svg viewBox="0 0 24 24"><path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5"/></svg>'); h.id = 'home'; r.id = 'redo'; for (const [b, l, f] of [[h, 'All experiments', () => location.href = 'index.html'], [r, 'Start again', () => { sfx('click'); redo(); }]]) { b.setAttribute('role', 'button'); b.setAttribute('aria-label', l); b.onclick = f; } }
export const end = (big, line, small, go, cta = 'Play again') => { $('.end')?.remove(); const e = el('end', `<p>${line}</p><b>${big}</b><small>${small}</small><button class="cta">${cta}</button>`); e.lastChild.onclick = () => { e.remove(); sfx('click'); go(); }; };
export const keep = k => ({ get: d => FILM || Q.has('reset') ? d : store.json(k, null) ?? d, set: v => { if (!FILM) store.set(k, JSON.stringify(v)); } });
export const NEW = () => +(Q.get('seed') || (FILM ? 7 : 1 + Math.random() * 1e6 | 0));

// What is behind a poster. Scroll, and the wall is cut again: each cut is a small grid of panels that pushes the last one out.
// A cut: { across: true, lines: [{ w, cells: [panel, ...] }, ...] }. Lines are columns, or rows with across: false. On a phone every panel gets its own row.
// A panel: { w, phone, ground, ink, html, max } for words, or { w, ground, create(), alt } for something that moves, made like a poster. With both, the words lie on top.
import { INK, snap, mix, mod, rand } from './kit.js';

const root = document.querySelector('#case'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cuts = [], at = -1, was = -1, began = -9, dir = 1, W = 0, H = 0, tall = false;
export const here = () => at, count = () => cuts.length;

function panel(p, k) {
  const el = document.createElement(p.href ? 'a' : p.press ? 'button' : 'div'), inner = document.createElement('div'); el.className = 'panel'; inner.className = 'in'; el.style.background = INK[p.ground ?? 'white']; el.style.color = INK[p.ink ?? 'black'];
  if (p.href) { el.href = p.href; if (/^http/.test(p.href)) { el.target = '_blank'; el.rel = 'noopener'; } } if (p.press) { el.type = 'button'; }
  const o = { p, k, el, inner, box: [0, 0, 0, 0], full: [0, 0], m: { x: -1, y: -1, over: false, down: false, hits: 0 }, dt: 0 }; if (p.tag) el.dataset.tag = p.tag;
  if (p.create) {
    o.me = p.create(); o.c = document.createElement('canvas'); o.c.setAttribute('aria-hidden', 'true'); o.g = o.c.getContext('2d', { alpha: false }); el.append(o.c);
    if (p.alt) { const t = document.createElement('span'); t.className = 'unseen'; t.textContent = p.alt; el.append(t); }
    const place = (e) => { const r = el.getBoundingClientRect(); o.m.x = (e.clientX - r.left) / r.width; o.m.y = (e.clientY - r.top) / r.height; o.m.over = true; };
    el.addEventListener('pointermove', place); el.addEventListener('pointerdown', (e) => { place(e); o.m.down = true; o.m.hits++; }); el.addEventListener('pointerup', (e) => { o.m.down = false; if (e.pointerType !== 'mouse') o.m.over = false; }); el.addEventListener('pointerleave', () => { o.m.over = o.m.down = false; o.m.x = o.m.y = -1; });
  }
  if (p.html) { inner.innerHTML = p.html; el.append(inner); }
  if (p.press) el.addEventListener('click', () => p.press(o));
  return o;
}
export function load(list, name) {
  clear(); root.setAttribute('aria-label', name); cuts = list.map((c) => { const el = document.createElement('section'), panels = c.lines.flatMap((l, i) => l.cells.map((p, j) => ({ ...panel(p, j), line: i, lw: l.w ?? 1 }))); el.append(...panels.map((o) => o.el)); el.hidden = true; root.append(el); return { ...c, el, panels, n: c.lines.length }; }); stale(); // new panels have no size yet, even if the wall has not changed
}
export function clear() { root.replaceChildren(); cuts = []; at = was = -1; }

// Rects of all panels of a cut inside a box. k: 0 = everything is squeezed against the first ones, 1 = the final cut
function grid(c, [X, Y, w, h], p) {
  const grow = (v, i) => v * mix(0.12 + rand(i * 7.3 + c.n) * 0.9, 1, calm ? 1 : snap((p - 0.12 - i * 0.07) / 0.8, 5)), out = [];
  if (tall) { const ws = c.panels.map((o, i) => grow(o.p.phone ?? o.lw * (o.p.w ?? 1), i)), sum = ws.reduce((a, b) => a + b, 0); let y = 0; c.panels.forEach((o, i) => { const e = y + h * ws[i] / sum; out.push([X, Y + y, w, e - y]); y = e; }); return out; }
  const across = c.across !== false, L = across ? w : h, D = across ? h : w, ls = c.lines.map((l, i) => grow(l.w ?? 1, i)), all = ls.reduce((a, b) => a + b, 0); let a = 0, n = 0;
  c.lines.forEach((l, i) => { const a2 = a + L * ls[i] / all, cs = l.cells.map((q, j) => grow(q.w ?? 1, i * 2 + j)), sum = cs.reduce((x, y) => x + y, 0); let b = 0; l.cells.forEach((_, j) => { const b2 = b + D * cs[j] / sum; out[n++] = across ? [X + a, Y + b, a2 - a, b2 - b] : [X + b, Y + a, b2 - b, a2 - a]; b = b2; }); a = a2; }); return out;
}
// Words get the biggest size that still fits their panel.
function set(o, w, h) {
  if (o.c) { const d = Math.min(2, devicePixelRatio || 1, Math.sqrt(2.6e6 / (w * h))); o.c.width = Math.round(w * d); o.c.height = Math.round(h * d); o.c.style.width = w + 'px'; o.c.style.height = h + 'px'; o.d = d; }
  if (!o.p.html) return; const k = Math.max(1, Math.min(W / 1440, H / 763)); const s = o.inner.style; s.width = w + 'px'; s.height = 'auto'; let lo = H < 300 || (H < 420 && W < 480) ? 10 : 12, hi = (o.p.max ?? 60) * k; for (let i = 0; i < 9; i++) { const v = (lo + hi) / 2; s.fontSize = v + 'px'; o.inner.offsetHeight > h || [...o.inner.children].some((e) => e.scrollWidth > e.clientWidth + 1) ? hi = v : lo = v; } s.fontSize = lo + 'px'; o.foot = o.inner.offsetHeight - parseFloat(getComputedStyle(o.inner).paddingTop); s.height = h + 'px'; // foot: how much room the words need when they lie on a picture
}
export function size(w, h) {
  if (w === W && h === H && !root.dataset.stale) return; W = w; H = h; tall = W / H < 0.85 || (W < 480 && H > W); delete root.dataset.stale;
  for (const c of cuts) { const hidden = c.el.hidden; c.el.hidden = false; grid(c, [0, 0, W, H], 2).forEach((r, i) => set(c.panels[i], Math.round(r[2]), Math.round(r[3]))); c.el.hidden = hidden; }
}
export const stale = () => { root.dataset.stale = '1'; };
export function go(to, beat) { // -1 is the poster itself
  if (to < -1 || to >= cuts.length || to === at) return false; dir = to > at ? 1 : -1; was = at; at = to; began = beat; return true;
}
export const busy = (beat) => beat - began < 0.45;
// Draws everything and returns the part of the wall that is left for the poster, or null.
export function frame(beat, s) {
  if (!cuts.length) return [0, 0, W, H]; const long = 1, t = (beat - began) / long, p = calm ? 1 : snap(t, 6), side = mod(Math.max(at, was), 2) === 1 !== tall, whole = [0, 0, W, H], cutAt = (dir > 0 ? 1 - p : p), a = Math.round((side ? W : H) * cutAt);
  const first = side ? [0, 0, a, H] : [0, 0, W, a], rest = side ? [a, 0, W - a, H] : [0, a, W, H - a], region = (i) => p >= 1 ? (i === at ? whole : null) : i === at ? (dir > 0 ? rest : first) : i === was ? (dir > 0 ? first : rest) : null;
  cuts.forEach((c, i) => {
    const r = region(i), off = !r || r[2] < 1 || r[3] < 1; if (c.el.hidden !== off) { c.el.hidden = off; if (off) c.panels.forEach((o) => { o.box = [0, 0, 0, 0]; }); } if (off) return;
    grid(c, r, i === at ? t : 2).forEach((b, k) => {
      const o = c.panels[k], x = Math.round(b[0]), y = Math.round(b[1]), w = Math.round(b[0] + b[2]) - x, h = Math.round(b[1] + b[3]) - y, z = o.box;
      if (x !== z[0] || y !== z[1] || w !== z[2] || h !== z[3]) { o.box = [x, y, w, h]; o.el.style.transform = `translate(${x}px,${y}px)`; o.el.style.width = w + 'px'; o.el.style.height = h + 'px'; }
      if (!o.c || w < 6 || h < 6) return; const nw = o.c.width / o.d, nh = o.c.height / o.d; o.c.style.width = Math.max(w, nw) + 'px'; o.c.style.height = Math.max(h, nh) + 'px'; o.g.setTransform(o.d * Math.min(1, nw / w), 0, 0, o.d * Math.min(1, nh / h), 0, 0); o.g.save(); // a panel can be bigger than its canvas for a moment
      try { o.me.draw(o.g, w, h, { ...s, ...o.m, big: true, foot: o.foot }); } catch (e) { console.error(e); } o.g.restore();
      if (o.p.press && 'on' in o.me) { const hot = o.me.on || o.me.card; o.el.style.cursor = hot ? 'pointer' : 'default'; hot ? o.el.dataset.tag = 'Open' : delete o.el.dataset.tag; }
    });
  });
  return region(-1);
}
export const key = (k) => cuts[at]?.panels.some((o) => { if (!o.me?.key) return false; o.me.key(k); return true; });
export const focus = () => root.focus({ preventScroll: true });

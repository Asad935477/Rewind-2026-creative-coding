// Tools shared by every poster. A poster is one word, one typeface, one rule of movement, two or three inks.

export const INK = { white: '#ffffff', black: '#0b0b0c', tomato: '#ff4a1c', blue: '#2a2bff', lime: '#d4ff1f', pink: '#ff8ad8', forest: '#0b4d2c' };

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const mod = (a, n) => ((a % n) + n) % n;
// The house movement: wait, then go almost at once, then settle. p runs 0..1.
export const snap = (p, sharp = 7) => { p = clamp(p); return p === 1 ? 1 : 1 - Math.pow(2, -sharp * 1.45 * p) * (1 - p); };
export const back = (p, over = 1.9) => { p = clamp(p) - 1; return p * p * ((over + 1) * p + over) + 1; };
// A value that jumps to the next whole number on every beat and then holds. use = how much of the beat the jump takes.
export const step = (beat, use = 0.45, sharp = 7) => { const i = Math.floor(beat); return i + snap((beat - i) / use, sharp); };
// The same number for the same seed, always. Use it instead of Math.random so a poster looks the same after a resize.
export const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const probe = document.createElement('canvas').getContext('2d'), sizes = new Map();
// The exact box of the black shape of a word at 100px, without the empty space fonts carry around it.
export function box(text, font, spacing = 0) {
  const key = font + '|' + spacing + '|' + text; let b = sizes.get(key);
  if (!b) { probe.font = font.replace('$', '100px'); probe.letterSpacing = spacing * 100 + 'px'; const m = probe.measureText(text); b = { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, t: m.actualBoundingBoxAscent, b: m.actualBoundingBoxDescent }; b.w = Math.max(1e-3, b.l + b.r); b.h = Math.max(1e-3, b.t + b.b); sizes.set(key, b); }
  return b;
}
export const forget = () => sizes.clear(); // the stage calls this once the fonts have arrived
// Draw a word so that its shape touches all four sides of a box. font is like '900 $ "Name"': $ stands for the size.
export function fill(g, text, font, x, y, w, h, { spacing = 0, stroke = 0 } = {}) {
  if (w < 0.5 || h < 0.5) return; const b = box(text, font, spacing);
  g.save(); g.translate(x, y); g.scale(w / b.w, h / b.h); g.font = font.replace('$', '100px'); g.letterSpacing = spacing * 100 + 'px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  if (stroke) { g.lineWidth = stroke; g.strokeText(text, b.l, b.t); } else g.fillText(text, b.l, b.t); g.restore();
}
// Draw a word in its natural proportions, as large as fits. Returns the box it used. ax, ay: 0 = left/top, .5 = middle, 1 = right/bottom
export function fit(g, text, font, x, y, w, h, { spacing = 0, ax = 0.5, ay = 0.5 } = {}) {
  const b = box(text, font, spacing), k = Math.min(w / b.w, h / b.h), W = b.w * k, H = b.h * k, X = x + (w - W) * ax, Y = y + (h - H) * ay;
  fill(g, text, font, X, Y, W, H, { spacing }); return { x: X, y: Y, w: W, h: H };
}

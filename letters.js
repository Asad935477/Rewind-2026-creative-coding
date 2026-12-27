// The letters of my name, drawn with straight lines only. They are not a font: every letter is built for the box it gets,
// so the strokes stay strong and the corners stay cut at 45 degrees, however far the wall stretches them.
const SHAPES = {
  A: (w, h, x, y, c) => { const m = h * 0.56; return [[[0, h], [0, c], [c, 0], [w - c, 0], [w, c], [w, h], [w - x, h], [w - x, m + y], [x, m + y], [x, h]], [[x, m], [w - x, m], [w - x, y], [x, y]]]; },
  S: (w, h, x, y, c) => { const a = (h - y) / 2, b = (h + y) / 2; return [[[c, 0], [w, 0], [w, y], [x, y], [x, a], [w - c, a], [w, a + c], [w, h - c], [w - c, h], [0, h], [0, h - y], [w - x, h - y], [w - x, b], [c, b], [0, b - c], [0, c]]]; },
  D: (w, h, x, y, c) => { const k = c * 1.5; return [[[0, 0], [w - k, 0], [w, k], [w, h - k], [w - k, h], [0, h]], [[x, y], [x, h - y], [w - x, h - y], [w - x, y]]]; },
  K: (w, h, x, y, c) => { const a = (h - y) / 2, b = (h + y) / 2; return [[[0, 0], [x, 0], [x, a], [w - x - c * 0.6, a], [w - x, a - c * 0.6], [w - x, 0], [w, 0], [w, h / 2 - c * 0.7], [w - c * 0.7, h / 2], [w, h / 2 + c * 0.7], [w, h], [w - x, h], [w - x, b + c * 0.6], [w - x - c * 0.6, b], [x, b], [x, h], [0, h]]]; },
  H: (w, h, x, y) => { const a = (h - y) / 2, b = (h + y) / 2; return [[[0, 0], [x, 0], [x, a], [w - x, a], [w - x, 0], [w, 0], [w, h], [w - x, h], [w - x, b], [x, b], [x, h], [0, h]]]; },
  N: (w, h, x, y, c) => { const k = Math.min(x * 1.15, w * 0.4); return [[[0, 0], [k, 0], [w - x, h * 0.52], [w - x, 0], [w, 0], [w, h], [w - k, h], [x, h * 0.48], [x, h], [0, h]]]; },
};
export function cut(g, ch, X, Y, w, h) {
  if (w < 0.5 || h < 0.5) return; let x = w * 0.31, y = h * 0.2; x = Math.min(x, y * 2.4); y = Math.min(y, x * 1.5); const c = Math.min(w * 0.24, h * 0.18, Math.max(x, y));
  g.beginPath(); for (const line of SHAPES[ch](w, h, x, y, c)) { line.forEach(([a, b], i) => i ? g.lineTo(X + a, Y + b) : g.moveTo(X + a, Y + b)); g.closePath(); } g.fill('evenodd');
}

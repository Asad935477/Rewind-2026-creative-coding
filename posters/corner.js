import { INK, box, fill, snap, back, mix, mod, clamp } from '../kit.js';
// The whole poster is one box, seen so close that it fills the frame. Three flat faces meet at one point.
// Only that point moves. It slides sideways first and then up or down, so it always goes round a corner to get anywhere.
const FONT = '400 $ "Climate Crisis"', WORD = [...'CORNER'];
// Each face is one ink with letters in another: forest, pink, white.
const FACE = [[INK.forest, INK.pink], [INK.pink, INK.forest], [INK.white, INK.forest]];
// Every bar ends flat: one face covers everything. On every second of those beats the face carries one single letter, and the box opens out of it.
// Four bars of four beats. from = the corner of the frame where the box points. keys = [beat, across, down, bulge].
// 0,0 = the front face covers everything. 1,0 = the side face does. 0,1 = the top face does. bulge below 0 turns the box inside out: a room.
const BARS = [
  { from: 0, keys: [[0, 0.6, 0.52, 0.9], [1, 0.22, 0.74, 0.9], [2, 0.86, 0.84, 0.9], [3, 1, 0, 0]] },
  { from: 1, keys: [[0, 0.34, 0.3, 0.9], [1, 0.72, 0.66, 0.9], [2, 0.72, 0.66, -1], [2.5, 0.3, 0.8, 0.9], [3, 0, 1, 0]] },
  { from: 3, keys: [[0, 0.5, 0.62, -1], [1, 0.84, 0.26, 0.9], [2, 0.4, 0.4, 0.9], [3, 1, 0, 0]] },
  { from: 2, keys: [[0, 0.8, 0.8, 0.9], [1, 0.46, 0.46, 0.9], [1.5, 0.46, 0.46, -1], [2, 0.46, 0.46, 0.9], [2.5, 0.16, 0.16, 0.9], [3, 0, 1, 0]] },
];

// Read the outline of a letter off a small hidden canvas as lists of points (0..1 in the letter's own box). Done once per letter.
// fine = a closer reading with more points, for the letter that fills the whole face.
const cache = new Map(); document.fonts.addEventListener('loadingdone', () => cache.clear()); // read again if the typeface arrives late
function outline(ch, fine) {
  const key = ch + (fine ? '+' : ''); if (cache.has(key)) return cache.get(key);
  const n = fine ? 520 : 260, c = document.createElement('canvas'); c.width = c.height = n + 4; const g = c.getContext('2d', { willReadFrequently: true });
  fill(g, ch, FONT, 2, 2, n, n); const d = g.getImageData(0, 0, n + 4, n + 4).data, N = n + 4, v = (x, y) => d[(y * N + x) * 4 + 3], next = new Map(), at = new Map();
  // Walk over every group of four pixels. Where ink meets no ink, note a short piece of edge.
  const PIECES = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [1, 0], 5: [3, 0, 1, 2], 6: [2, 0], 7: [3, 0], 8: [0, 3], 9: [0, 2], 10: [0, 1, 2, 3], 11: [0, 1], 12: [1, 3], 13: [1, 2], 14: [2, 3] };
  const look = (x, y) => {
    const a = v(x, y), b = v(x + 1, y), e = v(x + 1, y + 1), f = v(x, y + 1), s = PIECES[(a > 127) * 8 + (b > 127) * 4 + (e > 127) * 2 + (f > 127)]; if (!s) return;
    const cut = (p, q) => (127.5 - p) / (q - p || 1), id = (y * N + x) * 2, // every side of every group has its own number
      side = (k) => k === 0 ? [id, x + cut(a, b), y] : k === 1 ? [id + 3, x + 1, y + cut(b, e)] : k === 2 ? [id + N * 2, x + cut(f, e), y + 1] : [id + 1, x, y + cut(a, f)];
    for (let k = 0; k < s.length; k += 2) { const p = side(s[k]), q = side(s[k + 1]); next.set(p[0], q[0]); at.set(p[0], [(p[1] - 1.5) / n, (p[2] - 1.5) / n]); }
  };
  const same = new Uint32Array(d.buffer); // one number per pixel. Four equal pixels are all ink or all empty, so there is no edge to look at.
  for (let p = 0, end = N * (N - 1) - 1; p < end; p++) if (same[p] !== same[p + 1] || same[p] !== same[p + N] || same[p] !== same[p + N + 1]) { if (p % N < N - 1) look(p % N, (p / N) | 0); }
  // Join the pieces into loops, then throw away every point that a straight line can replace.
  const loops = [];
  while (next.size) { const first = next.keys().next().value, l = []; let k = first; while (next.has(k)) { l.push(at.get(k)); const m = next.get(k); next.delete(k); k = m; }
    const keep = [], thin = (i, j) => { const [ax, ay] = l[i], [bx, by] = l[j % l.length], len = Math.hypot(bx - ax, by - ay) || 1e-6; let far = 0, w = -1; for (let q = i + 1; q < j; q++) { const o = Math.abs((l[q][0] - ax) * (by - ay) - (l[q][1] - ay) * (bx - ax)) / len; if (o > far) { far = o; w = q; } } if (far > (fine ? 0.0009 : 0.0028)) { thin(i, w); thin(w, j); } else keep.push(l[i]); };
    const half = l.length >> 1; thin(0, half); thin(half, l.length); if (keep.length > 2) loops.push(keep); }
  cache.set(key, loops); return loops;
}
// Perspective: the one set of numbers that maps a flat unit square onto any four points (top left, top right, bottom right, bottom left).
function lens([a, b, c, d]) {
  const sx = a[0] - b[0] + c[0] - d[0], sy = a[1] - b[1] + c[1] - d[1], x1 = b[0] - c[0], x2 = d[0] - c[0], y1 = b[1] - c[1], y2 = d[1] - c[1], t = x1 * y2 - x2 * y1 || 1e-6;
  const p = (sx * y2 - x2 * sy) / t, q = (x1 * sy - sx * y1) / t;
  return [b[0] - a[0] + p * b[0], d[0] - a[0] + q * d[0], a[0], b[1] - a[1] + p * b[1], d[1] - a[1] + q * d[1], a[1], p, q];
}
const size = (q) => [(Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1]) + Math.hypot(q[2][0] - q[3][0], q[2][1] - q[3][1])) / 2, (Math.hypot(q[0][0] - q[3][0], q[0][1] - q[3][1]) + Math.hypot(q[1][0] - q[2][0], q[1][1] - q[2][1])) / 2];
// The three faces for a point at u,v. mx, my mirror the box so it can point to any corner of the frame.
function faces(u, v, bulge, w, h, mx, my, flatB, flatC) {
  const B = v + bulge * flatB * v * (1 - v) * (1 - u), C = u + bulge * flatC * u * (1 - u) * (1 - v), P = (x, y) => [(mx ? 1 - x : x) * w, (my ? 1 - y : y) * h];
  return [[P(u, v), P(1, B), P(1, 1), P(C, 1)], [P(0, 0), P(1, 0), P(1, B), P(u, v)], [P(0, 0), P(u, v), P(C, 1), P(0, 1)]]
    .map((q) => { if (mx) q = [q[1], q[0], q[3], q[2]]; return my ? [q[3], q[2], q[1], q[0]] : q; });
}
// How many lines the word breaks into: whatever keeps the letters closest to their own proportions.
const lines = (q) => { const [a, b] = size(q); let best = 1, d = 1e9; for (const r of [1, 2, 3, 6]) { const e = Math.abs(Math.log((a / (6 / r)) / (b / r) / 0.9)); if (e < d) { d = e; best = r; } } return best; };
// one = a letter that has the whole face for itself. Without it the face carries the whole word.
function word(g, q, rows, ink, one) {
  const [a, b] = size(q); if (a < 3 || b < 3) return; if (one) rows = 1; const m = lens(q), per = one ? 1 : 6 / rows, gap = Math.min(a, b) * (one ? 0.02 : 0.045), gu = Math.min(0.1, gap / a), gv = Math.min(0.1, gap / b), rh = (1 - gv * (rows + 1)) / rows;
  g.beginPath();
  for (let r = 0; r < rows; r++) { const row = one ? [one] : WORD.slice(r * per, r * per + per), all = row.reduce((s, c) => s + box(c, FONT).w, 0), W = 1 - gu * (per + 1); let x = gu; const y = gv + r * (rh + gv);
    for (const c of row) { const cw = W * box(c, FONT).w / all;
      for (const l of outline(c, one)) { for (let i = 0; i < l.length; i++) { const s = x + l[i][0] * cw, t = y + l[i][1] * rh, z = 1 / (m[6] * s + m[7] * t + 1), X = (m[0] * s + m[1] * t + m[2]) * z, Y = (m[3] * s + m[4] * t + m[5]) * z; i ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); }
      x += cw + gu; } }
  g.fillStyle = ink; g.fill('evenodd');
}
export default {
  id: 'corner', date: '2026-07-04', title: 'Corner', ground: 'forest', ink: 'pink',
  rule: 'One point moves, and the three faces of a box that fills the frame swell and shrink around it, until one face shows a single giant letter.',
  play: 'Move to drag the corner. Click to turn the box.', touch: 'Drag the corner. Tap to turn the box.',
  font: FONT, fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Climate+Crisis&display=block', load: '400 100px "Climate Crisis"', text: 'CORNER' }],
  create() {
    let px = 0, py = 0, hold = 0, held = null, seen = 0;
    // inks[0] is the front. When a side swallows the frame, that side is the new front.
    const inksAt = (bar) => { let k = [2, 1, 0]; for (let i = 0; i < mod(bar, 12); i++) { const last = BARS[i % 4].keys.at(-1); k = last[1] === 1 ? [k[2], k[0], k[1]] : [k[1], k[2], k[0]]; } return k; };
    return { draw(g, w, h, s) {
      const beat = s.still ? 0.9 : s.beat, n = Math.floor(beat / 4), t = beat - n * 4; let { from, keys } = BARS[mod(n, 4)], inks = inksAt(n);
      // In a very wide or very tall cell the point stays near the middle of the short side, so that no face becomes a sliver.
      const wide = clamp((w / h - 3.5) / 1.5), high = clamp((h / w - 2.8) / 1.2), inU = (x) => mix(x, clamp(x, 0.25, 0.75), high), inV = (y) => mix(y, clamp(y, 0.25, 0.75), wide);
      const key = (k) => k[1] % 1 ? [k[0], inU(k[1]), inV(k[2]), k[3]] : k; // a flat key keeps its place at the very edge
      // Find the key we are on and the one before. Every bar starts flat, with the front face over everything.
      let i = keys.length - 1; while (keys[i][0] > t) i--; const now = key(keys[i]), was = i ? key(keys[i - 1]) : [0, 0, 0, 0], p = t - now[0], flat = now[1] % 1 === 0, go = (q) => flat ? snap(q) : back(q, 1.4);
      let u = mix(was[1], now[1], go(p / 0.3)), v = mix(was[2], now[2], go((p - 0.13) / 0.3)), bulge = mix(was[3], now[3], snap((p - 0.05) / 0.3)), aim = [now[1], now[2]];
      // Bars 1, 3, 5 ... end on one letter: C, then O, R, N, E, R. The next bar starts with that letter on its front face.
      const odd = mod(n, 2), big = !held && (odd ? t >= 3 : t < 1) ? WORD[mod((odd ? n - 1 : n - 2) / 2, 6)] : null, face = odd ? (now[1] === 1 ? 2 : 1) : 0; // which face carries it
      // The visitor holds the point. The box stays the way it was turned, and pops inside out on every beat.
      if (s.over) { if (!held) held = { from, inks, hits: seen }; if (s.hits !== held.hits) { held.hits = s.hits; held.from = [1, 3, 0, 2][held.from]; held.inks = [held.inks[2], held.inks[0], held.inks[1]]; } } else if (held && hold < 0.02) held = null; seen = s.hits;
      if (held) { from = held.from; inks = held.inks; }
      const mx = from % 2, my = from >> 1; if (s.over) { px = inU(clamp(mx ? 1 - s.x : s.x, 0.04, 0.96)); py = inV(clamp(my ? 1 - s.y : s.y, 0.04, 0.96)); }
      hold += ((s.over ? 1 : 0) - hold) * (1 - Math.exp(-s.dt * 16)); u = clamp(mix(u, px, hold)); v = clamp(mix(v, py, hold)); if (s.over) { aim = [px, py]; const b = Math.floor(beat); bulge = mix(b % 2 ? 0.9 : -1, b % 2 ? -1 : 0.9, snap((beat - b) / 0.3)); }
      const q = faces(u, v, bulge, w, h, mx, my, 1 - wide * 0.6, 1 - high * 0.6), target = faces(aim[0], aim[1], bulge, w, h, mx, my, 1 - wide * 0.6, 1 - high * 0.6);
      g.fillStyle = FACE[inks[0]][0]; g.fillRect(0, 0, w, h);
      q.forEach((f, k) => { g.fillStyle = FACE[inks[k]][0]; g.beginPath(); f.forEach((c, j) => j ? g.lineTo(c[0], c[1]) : g.moveTo(c[0], c[1])); g.fill(); word(g, f, lines(target[k]), FACE[inks[k]][1], k === face ? big : null); });
    } };
  },
};

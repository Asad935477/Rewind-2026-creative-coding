import { INK, fill, snap, back, mix, mod, clamp } from '../kit.js';
// Four solid blocks. Each one is carved so that its front shows one letter and its side shows the next letter of the word.
// Give it a quarter turn and T has become U. Once in every phrase the T takes the whole frame and does exactly that, slowly.
const FONT = '700 $ "Nippo"', WORD = [...'TURN'], N = 200;
const FRONT = INK.white, SIDE = INK.black, GROUND = INK.tomato;
// One pose for each beat of an eight beat phrase.
// at: how far each block has turned, in quarter turns. saw: the top half swings one way and the bottom half the other way by this much.
// tilt: 0 = seen from the front, 1 = from above. share: how much of the width each block gets. slow: how much of the beat the turn takes.
const EVEN = [1, 1, 1, 1], ALONE = [4, 0, 0, 0], POSES = [
  { at: [0, 0, 0, 0], tilt: 0, share: EVEN },                                 // TURN, flat
  { at: [0.5, 0.5, 0.5, 0.5], tilt: 1, share: EVEN },                         // every letter with its neighbour
  { at: [3, 2, 1, 0], tilt: 0, share: [2, 1.05, 0.6, 0.35] },                 // all four show N
  { at: [4, 4, 4, 4], tilt: 1, share: EVEN, saw: 0.14 },                      // the only sawn pose
  { at: [4, 4, 6, 4], tilt: 0, share: ALONE },                                // only T
  { at: [4.5, 4.5, 6.5, 4.5], tilt: 0.3, share: ALONE, slow: 0.6 },           // T and U on one solid
  { at: [5, 5, 7, 5], tilt: 0, share: ALONE, slow: 0.9 },                     // only U
  { at: [7.7, 8.5, 7.7, 8.5], tilt: 0.8, share: [1.4, 0.85, 1.1, 0.8] },       // the word comes back, half turned
];
const WHOLE = [N, 0], HALVES = [N, 112, 0]; // where a block is cut, from the bottom to the top

// Read a letter as thin rows: for each row, the pieces [from, to] where there is ink (-0.5..0.5 across). Done once per letter.
const cache = new Map(); document.fonts.addEventListener('loadingdone', () => cache.clear()); // read again if the typeface arrives late
function rowsOf(ch) {
  if (cache.has(ch)) return cache.get(ch);
  const W = 400, c = document.createElement('canvas'); c.width = W; c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); fill(g, ch, FONT, 0, 0, W, N);
  const d = g.getImageData(0, 0, W, N).data, ink = (x, y) => x < W && d[(y * W + x) * 4 + 3] > 127, rows = [];
  for (let y = 0; y < N; y++) { const row = []; let from = -1, jump = 0;
    for (let x = 0; x <= W; x++) { const on = ink(x, y); if (on && from < 0) from = x; if (!on && from >= 0) { if (x - from > 5) row.push([from / W - 0.5, x / W - 0.5]); from = -1; } if (y && on !== ink(x, y - 1)) jump++; }
    row.ledge = !y || jump > W * 0.09; rows.push(row); } // a sudden change of width is a flat ledge, like the arm of the T
  // Neighbouring rows that follow one straight line are drawn as one piece. cut marks where a new piece has to start.
  let low = N - 1; for (let y = N - 1; y >= 0; y--) { let same = !rows[y].ledge && rows[y - 1].length === rows[low].length;
    if (same) for (let m = y; m < low && same; m++) { const t = (low - m) / (low - y + 1); same = rows[m].every((q, i) => [0, 1].every((e) => Math.abs(q[e] - mix(rows[low][i][e], rows[y - 1][i][e], t)) < 0.007)); }
    if (!same) { rows[y].cut = true; low = y - 1; } }
  cache.set(ch, rows); return rows;
}
// The foot of a piece is the head of the next one, unless there is a ledge between them.
const foot = (rows, l) => l < N && !rows[l].ledge && rows[l].length === rows[l - 1].length ? rows[l] : rows[l - 1];
// Neighbours with the same ink share one path. That is much cheaper than filling every shape on its own.
let pen = null;
const flush = (g) => { if (pen) { g.fillStyle = pen; g.fill(); pen = null; } };
const quad = (g, ink, ax, ay, bx, by, cx, cy, dx, dy) => { if (pen !== ink) { flush(g); g.beginPath(); pen = ink; } g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.lineTo(dx, dy); g.closePath(); };
// One piece of one block. A runs across the front letter, B across the side letter, each with its widths at the top (0) and at the foot (1).
// Far parts first and near parts over them, like a painter: that is all it takes to look solid.
function piece(g, A0, A1, B0, B1, cos, sin, x, y0, y1, size, tilt, front, side, roof, dark) {
  const X = (a, b) => x + (a * cos + b * sin) * size, Y = (a, b, y) => y + (b * cos - a * sin) * size * tilt;
  const wall = (ink, a, b, c, d, e, f, h, k) => quad(g, ink, X(a, b), Y(a, b, y0), X(c, d), Y(c, d, y0), X(e, f), Y(e, f, y1), X(h, k), Y(h, k, y1));
  for (let j = 0; j < B0.length; j++) for (let i = A0.length; i--;) { const [a0, a1] = A0[i], [b0, b1] = B0[j], [a2, a3] = A1[i], [b2, b3] = B1[j];
    if (tilt > 0.01) { if (b0 - b2 > 0.004) wall(front, a0, b0, a1, b0, a3, b2, a2, b2); if (a3 - a1 > 0.004) wall(side, a1, b0, a1, b1, a3, b3, a3, b2); // slopes at the back
      if (roof) quad(g, roof, X(a0, b0), Y(a0, b0, y0), X(a1, b0), Y(a1, b0, y0), X(a1, b1), Y(a1, b1, y0), X(a0, b1), Y(a0, b1, y0)); }
    if (sin > 0.002) wall(dark && i && sin > cos ? front : side, a0, b0, a0, b1, a2, b3, a2, b2); if (cos > 0.002) wall(dark && j < B0.length - 1 && cos > sin ? side : front, a0, b1, a1, b1, a3, b3, a2, b3); }
}
export default {
  id: 'turn', date: '2026-08-15', title: 'Turn', ground: 'tomato', ink: 'white',
  rule: 'Each letter is a solid block, and a quarter turn shows that its side is the next letter of the word: T becomes U.',
  play: 'Move sideways to turn the blocks, up and down to tilt them. Click to spin.', touch: 'Drag to turn and tilt the blocks. Tap to spin.',
  font: FONT, fonts: [{ css: 'https://api.fontshare.com/v2/css?f[]=nippo@700&display=block', load: '700 100px "Nippo"', text: 'TURN' }],
  create() {
    const drag = [0, 0]; let hold = 0, look = 0, hits = null, spin = -99;
    return { draw(g, w, h, s) {
      const beat = s.still ? 7.9 : s.beat, n = Math.floor(beat), p = beat - n, k = mod(n, 8), now = POSES[k], was = POSES[mod(k - 1, 8)];
      // Columns and lines: whatever keeps the letters closest to a good shape.
      let cols = 4, lines = 1, off = 1e9; for (const [c, r] of [[4, 1], [2, 2], [1, 4], [8, 1], [12, 1], [4, 2], [2, 4]]) { const e = Math.abs(Math.log((w / c) / (h / r) / 0.6)) + (c * r > 4 ? 0.65 : 0); if (e < off) { off = e; cols = c; lines = r; } }
      const gap = Math.max(2, Math.min(w, h) * 0.02), room = (v) => gap * clamp(v * 3); // a block without width needs no gap either
      if (hits === null) hits = s.hits; if (s.hits !== hits) { hits = s.hits; if (s.over) spin = beat; }
      const ease = (r) => 1 - Math.exp(-s.dt * r); hold += ((s.over ? 1 : 0) - hold) * ease(14); if (s.over) look += (s.y - look) * ease(14);
      for (let f = 0; f < 2; f++) drag[f] += ((s.over ? (s.x - 0.5) * 4 : 0) - drag[f]) * ease(18 - f * 6); // the top half follows a little later
      const slow = (q) => 1 - Math.pow(1 - clamp(q / now.slow), 2), bump = now.share === ALONE ? 0 : Math.sin(Math.PI * clamp(p / 0.5)) * 0.8,
        tilt = clamp(mix(Math.max(bump, mix(was.tilt, now.tilt, now.slow ? slow(p) : snap((p - 0.04) / 0.4))), look, hold)) * 0.42;
      const pair = cols === 1 || (w / h) * lines * (cols > 2 ? 4 : 1) / cols > 2.2, part = (pose, i) => pose.share === ALONE && pair ? (i % 2 ? 0 : 2) : pose.share[i % 4]; // in a long or narrow cell two of the four blocks stay
      const share = (i) => mix(mix(part(was, i), part(now, i), snap((p - 0.03) / 0.45)), 1, hold);
      const turned = (i, f) => { const j = i % 4, from = was.at[j] - (k === 0 ? 8 : 0), t = now.slow ? slow(p) : back((p - 0.03 - j * 0.03) / 0.42, 1.3);
        let q = mix(from, now.at[j], t) + mix(was.saw ?? 0, now.saw ?? 0, t) * (1 - hold) * (f ? 1 : -1); const c = (beat - spin) / 1.1 - f * 0.09; if (c < 1) q += 4 * back(c, 0.8) - 4; return i + q + drag[f]; };
      g.fillStyle = GROUND; g.fillRect(0, 0, w, h);
      const q = [], wide = []; for (let i = 0; i < cols * lines; i++) { q[i] = [turned(i, 0), turned(i, 1)]; let m = 1; for (const t of q[i]) { const a = (t - Math.floor(t)) * Math.PI / 2; m = Math.max(m, Math.cos(a) + Math.sin(a)); } wide[i] = m * share(i); }
      // Lines share the height in the same way when the word is stacked.
      const tall = []; let sum = 0, H0 = h - gap; for (let r = 0; r < lines; r++) { tall[r] = 0; for (let c = 0; c < cols; c++) tall[r] += share(r * cols + c); H0 -= room(tall[r]); tall[r] = Math.pow(tall[r] / cols, 0.6); sum += tall[r]; }
      let base = gap;
      for (let r = 0; r < lines; r++) { const H = H0 * tall[r] / sum; if (H < gap * 2) { base += H + room(tall[r]); continue; } let all = 0, W = w - gap, x = gap; for (let c = 0; c < cols; c++) { all += wide[r * cols + c]; W -= room(share(r * cols + c)); } const unit = W / all;
        for (let c = 0; c < cols; c++) { const i = r * cols + c, size = unit * share(i), full = unit * wide[i], cx = x + full / 2; x += full + room(share(i)); if (size < gap) continue;
          const view = Math.min(tilt, H * 0.42 / full), lean = full * view / 2, top = base + lean, high = H - lean * 2, home = Math.round(q[i][0]), ink = (z) => mod(z - i, 2) ? SIDE : FRONT;
          if (tilt < 0.004 && q[i].every((t) => Math.abs(t - home) < 0.004)) { g.fillStyle = ink(home); fill(g, WORD[mod(home, 4)], FONT, cx - size / 2, top, size, high); continue; }
          // From the lowest row to the highest, so that the upper half covers the lower one.
          const dark = (now.saw || was.saw) && hold < 0.5; // seen almost from the front, everything deep inside goes dark, so the letter in front stays clear
          const cuts = Math.abs(q[i][0] - q[i][1]) > 0.002 ? HALVES : WHOLE;
          for (let f = 0; f < cuts.length - 1; f++) { const t = q[i][f] + 1e-6, z = Math.floor(t), a = (t - z) * Math.PI / 2, A = rowsOf(WORD[mod(z, 4)]), B = rowsOf(WORD[mod(z + 1, 4)]), front = ink(z), side = ink(z + 1);
            for (let l = cuts[f], m; l > cuts[f + 1]; l = m) { m = l - 1; while (m > cuts[f + 1] && !A[m].cut && !B[m].cut) m--;
              // The top of a block has the ink of the ground. The floor inside a hole has the ink of the wall behind it, or it would look like a gap.
              const roof = m === cuts[f + 1] ? GROUND : !A[m].ledge && !B[m].ledge ? null : (dark ? Math.cos(a) > Math.sin(a) : A[m].ledge) ? side : front;
              piece(g, A[m], foot(A, l), B[m], foot(B, l), Math.cos(a), Math.sin(a), cx, top + high * m / N, top + high * l / N + 0.6, size, view, front, side, roof, dark); } }
          flush(g); }
        base += H + room(tall[r]); }
    } };
  },
};

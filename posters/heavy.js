import { INK, fill, snap, back, clamp, mix, mod } from '../kit.js';
// A pink slab lies on the word. The middle letter of HEAVY is an A, a point to balance on, so the slab is a seesaw:
// it tips, crushes one side, kicks the other side up, breaks its back on the A and falls flat. When it falls flat a second HEAVY
// stands on top of it. Then the slab is lifted again, and the upper word is crushed against the ceiling until nothing is left.

const FONT = '400 $ "Ultra"', WORD = [...'HEAVY'];
// How high the slab stands at the left wall, over the A and at the right wall. One row per beat, 1 = the ceiling.
const SCORE = [
  [0.14, 0.52, 0.93], [0.93, 0.52, 0.14], [0.34, 0.62, 0.93], [0.70, 0.40, 0.10], // tip, tip back, wobble, sink
  [0.12, 0.92, 0.12], [0.30, 0.92, 0.30], [0.88, 0.22, 0.88], [0.15, 0.15, 0.15], // break over the A, hold, snap the other way, flat
  [0.15, 0.15, 0.15], [0.62, 0.36, 0.12], [0.55, 0.62, 0.70], [0.93, 0.93, 0.93], // nobody can lift it, one corner up, the other, all the way
  [0.93, 0.93, 0.93], [0.93, 0.74, 0.55], [0.93, 0.93, 0.93], [0.50, 0.72, 0.93], // hold, a knee gives way, saved, the other knee goes
];
const falls = (n) => SCORE[mod(n, 16)].some((v, j) => SCORE[mod(n + 1, 16)][j] < v - 0.01); // does it come down after beat n?
// One of the three heights at any moment. The fall happens BEFORE the beat, so the hit is exactly ON the beat.
function height(beat, j) {
  const n = Math.floor(beat), u = beat - n, now = SCORE[mod(n, 16)][j], old = SCORE[mod(n - 1, 16)][j], next = SCORE[mod(n + 1, 16)][j];
  if (u > 0.74 && falls(n)) return mix(now, next, Math.pow((u - 0.74) / 0.26, 2.4));                                // falling, faster and faster
  if (mod(n, 16) === 8) return now + [0.34, 0.2, 0.06][j] * Math.max(0, Math.sin(Math.min(1, u / 0.62) * Math.PI)); // a heave that fails and lands off the beat
  if (falls(n - 1)) return now + (now - old) * 0.16 * Math.sin(u * 19) * Math.exp(-u * 7);                           // hit: sinks in, rebounds, settles
  return mix(old, now, back(u / 0.42, 1.3));                                                                        // lifting: one hard heave
}

// The outline of each letter as loops of points, 0..1 in both directions. The canvas cannot tell us the outline of a letter, so we
// draw the letter once, walk around the edge of its pixels, and keep only the points where the edge turns.
const SIZE = 256; let shapes; document.fonts?.addEventListener('loadingdone', () => { shapes = null; });
function outline(letter) {
  const c = document.createElement('canvas'), n = SIZE + 2, next = new Map(), loops = []; c.width = c.height = n;
  const q = c.getContext('2d', { willReadFrequently: true }); fill(q, letter, FONT, 1, 1, SIZE, SIZE); const px = q.getImageData(0, 0, n, n).data, a = (x, y) => px[(y * n + x) * 4 + 3];
  const cross = (x, y, X, Y) => { const f = (127.5 - a(x, y)) / (a(X, Y) - a(x, y)); return [mix(x, X, f), mix(y, Y, f)]; }; // where exactly the edge passes between two pixels
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const i = (y * n + x) * 4 + 3, same = px[i] > 127; if (px[i + 4] > 127 === same && px[i + n * 4] > 127 === same && px[i + n * 4 + 4] > 127 === same) continue; // no edge here
    const ring = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]], on = ring.map(([X, Y]) => a(X, Y) > 127), ins = [], outs = [];
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; if (on[k] !== on[m]) { const s = ring[k][0] + ring[k][1] < ring[m][0] + ring[m][1] ? [...ring[k], ...ring[m]] : [...ring[m], ...ring[k]]; (on[k] ? outs : ins).push(cross(...s)); } }
    outs.forEach((o, k) => next.set(o.join(), [o, ins[k]]));
  }
  // Drop every point that lies almost on the line between its neighbours, then split long lines, because a line must be able to bend.
  const thin = (p, e) => { const [A, B] = [p[0], p.at(-1)], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let far = 0, at = 0; p.forEach((o, i) => { const d = L < 1e-6 ? Math.hypot(o[0] - A[0], o[1] - A[1]) : Math.abs((B[0] - A[0]) * (o[1] - A[1]) - (B[1] - A[1]) * (o[0] - A[0])) / L; if (d > far) { far = d; at = i; } }); return far > e ? [...thin(p.slice(0, at + 1), e).slice(0, -1), ...thin(p.slice(at), e)] : [A, B]; };
  while (next.size) {
    let [key, seg] = next.entries().next().value; const loop = [seg[0]]; while (seg) { next.delete(key); loop.push(seg[1]); key = seg[1].join(); seg = next.get(key); }
    if (loop.length < 12) continue; const pts = [], corners = thin(loop, 0.14).map(([x, y]) => [clamp((x - 0.5) / SIZE), clamp((y - 0.5) / SIZE)]);
    corners.slice(1).forEach((b, i) => { const o = corners[i], cuts = [0]; if ((o[0] - 0.5) * (b[0] - 0.5) < 0) cuts.push((0.5 - o[0]) / (b[0] - o[0])); if (Math.abs(b[0] - o[0]) > 0.08 && Math.abs(b[1] - o[1]) > 0.08) cuts.push(0.25, 0.5, 0.75); cuts.sort((m, k) => m - k).forEach((f) => pts.push(mix(o[0], b[0], f), mix(o[1], b[1], f))); });
    loops.push(pts);
  }
  return loops;
}
// Add letter i to the path, squeezed between two edges. top(x) and foot(x) give the y of each edge.
function wedge(g, i, x, w, top, foot) {
  shapes ??= WORD.map(outline); if (w < 0.5) return;
  for (const p of shapes[i]) { for (let k = 0; k < p.length; k += 2) { const X = x + p[k] * w, a = top(X), Y = a + (foot(X) - a) * p[k + 1]; k ? g.lineTo(X, Y) : g.moveTo(X, Y); } g.closePath(); }
}

export default {
  id: 'heavy', date: '2026-11-21', title: 'Heavy', ground: 'lime', ink: 'forest',
  rule: 'A slab balances on the point of the A and crushes the letters on one side while it kicks the other side up. When it falls flat, a second HEAVY stands on it, and that one is crushed against the ceiling when the slab goes up again.',
  play: 'Tip the slab with your pointer. Click to drop it.', touch: 'Drag the edge of the slab to tip it. Tap to drop it.',
  font: FONT,
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Ultra&text=HEAVYSDKNPL&display=block', load: '400 100px "Ultra"', text: 'HEAVY' }],
  create() {
    const slab = [0.5, 0.5, 0.5], speed = [0, 0, 0]; let hand = 0, last = null, held = false, dropped = -99, hits = null;
    return { draw(g, w, h, s) {
      g.fillStyle = INK.lime; g.fillRect(0, 0, w, h);
      if (hits !== null && s.hits > hits && s.over) dropped = s.beat; hits = s.hits;
      const beat = s.still ? 0.99 : s.beat, dt = Math.min(s.dt, 0.05), n = Math.floor(beat), u = beat - n, gap = clamp(Math.min(w, h) * 0.013, 1.5, 8);
      const stack = w / h < 0.42, copies = stack ? 1 : clamp(Math.round(w / h / 4.6), 1, 3), W = w / copies; // tall: a pile of letters. very wide: two or three words

      // 1. The three heights: from the score, or from your hand.
      const rest = s.still ? SCORE[0] : [0, 1, 2].map((j) => height(beat, j)), hit = n !== last; last = n;
      hand = clamp(hand + (s.over ? dt * 7 : -dt * 3)); if (hit) held = s.over;
      if (s.over) { const x = mod(s.x * copies, 1), at = Math.floor(s.x * copies) % 2 ? 1 - x : x, up = 1 - s.y, tilt = clamp((up - 0.5) / Math.max(0.12, Math.abs(at - 0.5)) * Math.sign(at - 0.5 || 1), -0.95, 0.95);
        if (hit) { speed[at < 0.5 ? 2 : 0] -= 17; if (n % 4 === 3) speed[1] += 26; } // the beat keeps hitting the end you are not holding
        for (let j = 0; j < 3; j++) { const to = clamp(up + tilt * (j / 2 - at), 0.07, 0.95); for (let k = 0; k < 2; k++) { speed[j] += ((to - slab[j]) * 700 - speed[j] * 30) * dt / 2; slab[j] += speed[j] * dt / 2; } } }
      const t = s.beat - dropped, down = t < 0.2 ? Math.pow(Math.max(0, t) / 0.2, 2.4) : t < 1.2 ? 1 - 0.14 * Math.abs(Math.sin((t - 0.2) * 9)) * Math.exp(-(t - 0.2) * 5) : t < 1.8 ? 1 - snap((t - 1.2) / 0.6) : 0;
      let [L, M, R] = rest.map((v, j) => clamp(mix(mix(v, slab[j], hand), 0.1, down), 0.035, 0.96));
      const tall = Math.max(clamp(1 - w / h) * 0.36, clamp(30 / h - 0.08, 0, 0.3)); [L, M, R] = [L, M, R].map((v) => mix(tall, 0.96, v)); // in a tall or tiny cell the letters are never crushed to nothing
      // The upper word is cut in by the hit on beat 7 and is gone when the slab is up on beat 11. Under your hand it stays.
      const phase = mod(beat, 16), upper = s.still || held || (phase >= 7 && phase < 12) || (t > 0.2 && t < 1.8);

      // 2. Crushed letters get wide, freed letters get narrow. The room itself never grows.
      // a narrow cell holds a pile of five: it cannot take a steep slab, and it must stay readable when crushed
      if (stack) { const most = w * 0.2 / h, m = (L + M + R) / 3; [L, M, R] = [L, M, R].map((v) => m + clamp(v - m, -most, most)); }
      const edge = (p) => p < 0.5 ? mix(L, M, p * 2) : mix(M, R, p * 2 - 1), sum = (a) => a.reduce((m, v) => m + v, 0);
      const widths = (space) => { const f = WORD.map((_, i) => Math.pow(Math.max(0, stack ? 1 : space(0.1 + i * 0.2)) + 0.12, -0.5)), all = sum(f); return f.map((v) => v / all); };
      const low = widths(edge), high = upper && widths((p) => 1 - edge(p)), A = low[0] + low[1] + low[2] / 2;
      const bend = (L + R) / 2 - M; M = mix(L, R, A) - bend; // the slab is stiff: one straight line, unless it is broken over the A
      const air = !s.still && falls(n) ? (u < 0.74 ? snap((u - 0.5) / 0.2) : 1 - Math.pow((u - 0.74) / 0.26, 2)) * h * 0.03 * (1 - hand) : 0; // it lifts off a little before it falls

      // 3. Collect everything in two paths: first the slab, then all letters. Every second copy is mirrored, so the slab runs on without a step.
      const floor = h - gap, room = h - gap, slabs = new Path2D(), letters = new Path2D(), lean = clamp((rest[2] - rest[0]) * (1 - hand) + (slab[2] - slab[0]) * hand, -0.8, 0.8);
      for (let c = 0; c < copies; c++) {
        const flip = c % 2 === 1, x0 = c * W, pivot = flip ? 1 - A : A, near = (x) => { const p = clamp((x - x0) / W), q = p < pivot ? p / pivot / 2 : 0.5 + (p - pivot) / (1 - pivot) / 2; return edge(flip ? 1 - q : q); };
        const top = (x) => floor - near(x) * room, tuck = (x) => top(x) - (air > 0.5 ? 0 : 0.5), ground = () => floor, ceiling = () => gap;
        const under = (x) => { const y = Math.max(0, top(x) - air - gap * 2); return gap + Math.max(0, y - room * 0.07 * clamp(1 - y / room / 0.2)); }; // the feet of the upper word. A last thin rest is crushed away
        const row = (size, a, b) => { let x = x0 + gap / 2; WORD.forEach((_, i) => { const cw = (W - gap) * size[flip ? 4 - i : i]; wedge(letters, i, x + gap / 2, cw - gap, a, b); x += cw; }); };
        const pile = (tip, a, b, pad) => { const share = WORD.map((_, i) => Math.exp(tip * (i - 2) * 0.45)), all = sum(share); let done = 0; // in a pile the weight runs to the top or to the bottom letters
          WORD.forEach((_, i) => { const f = done / all, e = (done += share[i]) / all; wedge(letters, i, gap, w - gap * 2, (x) => mix(a(x), b(x), f), (x) => mix(a(x), b(x), e) - (i < 4 ? pad : 0)); }); };
        const mid = x0 + W / 2, pad = (a) => Math.min(gap, Math.max(0, a) * 0.03);
        stack ? pile(lean, tuck, ground, pad(floor - top(mid))) : row(low, tuck, ground);
        if (upper && under(x0) + under(mid) + under(x0 + W) > gap * 3 + 3) stack ? pile(-lean, ceiling, under, pad(under(mid) - gap)) : row(high, ceiling, under);
        // The slab: everything above the edge. When it is bent it is broken, and the break stands open, unless a word stands on it.
        const X = x0 + pivot * W, y0 = top(x0) - air, y1 = top(X) - air, y2 = top(x0 + W) - air, open = clamp(Math.abs(bend) - 0.08) * W * (stack ? 0.7 : 0.16);
        slabs.moveTo(x0 - 1, -1); slabs.lineTo(x0 - 1, y0);
        if (upper) slabs.lineTo(X, y1); else if (bend < 0) { slabs.lineTo(X, y1); slabs.lineTo(X - open, -1); slabs.moveTo(X + open, -1); slabs.lineTo(X, y1); } else { slabs.lineTo(X - open, top(X - open) - air); slabs.lineTo(X, -1); slabs.lineTo(X + open, top(X + open) - air); }
        slabs.lineTo(x0 + W + 1, y2); slabs.lineTo(x0 + W + 1, -1); slabs.closePath();
      }
      g.fillStyle = INK.pink; g.fill(slabs); g.fillStyle = INK.forest; g.fill(letters);
    } };
  },
};

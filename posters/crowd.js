import { INK, clamp, mod, snap, rand, fill } from '../kit.js';
// A crowd of the letter i. Black ones agree with each other. The white one never does.
// Every "scene" is just a list of places to stand. A person keeps the same number in every list, so changing scene moves people.
const FONT = '400 $ "Bagel Fat One"', WORD = 'CROWD', MAX = 700;
const linesFor = (a) => a > 1.6 ? ['CROWD'] : a > 0.95 ? ['CRO', 'WD'] : a > 0.3 ? ['CR', 'O', 'WD'] : [...WORD];
// The 16 beat phrase: [beat it starts on, scene]. 7.5 is the off-beat one.
const PHRASE = [[0, 'in'], [3, 'out'], [6, 'left'], [7.5, 'right'], [9, 'C'], [10, 'R'], [11, 'O'], [12, 'W'], [13, 'D'], [14, 'out']];
const SWEEP = 0.18, LOOSE = 0.04, HOP = 0.32, SLIM = 0.35; // in beats: how long a change takes to cross the poster, how untidy it is, how long one hop takes. SLIM: shoulders compared with height
const LATE = Float32Array.from({ length: MAX }, (_, i) => rand(i) * LOOSE), TALL = LATE.map((_, i) => 0.84 + rand(i + 7) * 0.1); // everybody is a little different
const plans = new Map(); // places to stand, worked out once for each cell shape and scene, then shared
let paper;

function plan(shape, N, scene) {
  const key = shape + '|' + N + scene; if (plans.has(key)) return plans.get(key);
  const a = Math.pow(2, shape / 2), W = Math.round(240 * Math.sqrt(a)), H = Math.round(240 / Math.sqrt(a)); paper ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const g = paper, m = Math.min(W, H) * 0.04, lines = linesFor(a), across = a >= 1; g.canvas.width = W; g.canvas.height = H;
  // Draw letters into a small hidden picture, then read it back: painted pixels are "inside", the rest is "outside".
  const write = (m, gap, spacing) => { const lh = (H - m * 2 - gap * (lines.length - 1)) / lines.length; lines.forEach((l, i) => fill(g, l, FONT, m, m + i * (lh + gap), W - m * 2, lh, { spacing })); };
  let inside, count = N;
  if (scene === 'left' || scene === 'right') { const from = scene === 'left' ? 0 : 0.62, to = from + 0.38; count = N >> 1; inside = across ? (x) => x >= W * from && x < W * to : (x, y) => y >= H * (0.62 - from) && y < H * (1.0 - from); } // half as many places: only every second row is drawn
  else {
    if (scene === 'in') write(m, m, 0);
    else if (scene === 'out') { const small = N < 400; write(m * (small ? 2 : 3.4), m * (small ? 1.6 : 2.4), lines[0].length > 1 ? 0.06 : 0); } // smaller letters, so the mass around them is thick
    else { const nx = clamp(Math.round(a), 1, 5), ny = clamp(Math.round(1 / a), 1, 5), cw = (W - m) / nx, ch = (H - m) / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) fill(g, scene, FONT, m + i * cw, m + j * ch, cw - m, ch - m); } // the chant: one letter, repeated until each copy is about square
    const d = g.getImageData(0, 0, W, H).data, want = scene !== 'out'; inside = (x, y) => (d[(y * W + x) * 4 + 3] > 127) === want;
  }
  // Every column of the picture becomes a few runs, [from, to]. Stack people in each run, a little taller or shorter so they fit exactly from edge to edge. That keeps the letters sharp.
  const runs = Array.from({ length: W }, (_, x) => { const r = []; let from = -1; for (let y = 0; y <= H; y++) { const on = y < H && inside(x, y); if (on && from < 0) from = y; if (!on && from >= 0) { r.push([from, y]); from = -1; } } return r; });
  let sy = Math.sqrt(W * H * 0.2 / count / SLIM), sx, places; // start too tight, loosen until everybody fits
  for (let n = 0; n < 24; n++) { places = []; sx = W / Math.round(W / (sy * SLIM)); for (let x = sx / 2; x < W; x += sx) for (const [from, to] of runs[x | 0]) { const L = to - from, k = L < sy * 0.3 ? 0 : Math.max(1, Math.round(L / sy)); for (let i = 1; i <= k; i++) places.push([x / W, (from + L * i / k) / H, L / k / H]); } if (places.length <= count) break; sy *= Math.max(1.015, Math.sqrt(places.length / count)); }
  // Number the places in slices along the sweep, and inside a slice across it. Every scene is numbered the same way, so person 200 is always about as far along and never has to run through everybody else.
  const u = across ? 0 : 1, v = 1 - u, slices = Math.round(Math.sqrt(N)), p = { x: new Float32Array(N), y: new Float32Array(N), t: new Float32Array(N), twin: new Uint8Array(N), wide: sx / W, spot: null };
  places.sort((p, q) => p[u] - q[u]); for (let i = 0; i < places.length; i++) places[i][3] = Math.floor(i * slices / places.length); places.sort((p, q) => p[3] - q[3] || p[v] - q[v]);
  for (let i = 0, was = -1; i < N; i++) { const j = Math.floor(i * places.length / N), q = places[j]; p.x[i] = q[0]; p.y[i] = q[1]; p.t[i] = q[2]; p.twin[i] = j === was ? 1 : 0; was = j; } // a twin stands exactly where somebody else stands: no need to draw both
  let best = -1; // the white one looks for the emptiest spot, as far as possible from everybody and from the edges
  for (let i = 1; i < 16; i++) for (let j = 1; j < 16; j++) { const x = i / 16, y = j / 16; let d = Math.min(x * W, (1 - x) * W, y * H, (1 - y) * H) * 1.3; for (let k = 0; k < places.length && d > best; k += 2) d = Math.min(d, Math.hypot((places[k][0] - x) * W, (places[k][1] - y) * H - sy * 0.5)); if (d > best) { best = d; p.spot = [x, y, d / 240]; } }
  plans.set(key, p); return p;
}

export default {
  id: 'crowd', date: '2026-06-21', title: 'Crowd', ground: 'pink', ink: 'black', font: FONT,
  rule: 'Hundreds of tiny letter i people stand inside the word, then all step outside it, and the word is still there.',
  play: 'You are the white one. Walk in and watch them back away. Click to shout.', touch: 'You are the white one. Drag through them and they back away. Tap to shout.',
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Bagel+Fat+One&display=swap', load: '400 100px "Bagel Fat One"', text: 'CROWDi' }],
  create() {
    const F = () => new Float32Array(MAX), X = F(), Y = F(), T = F(), FX = F(), FY = F(), FT = F(), me = { x: 0.8, y: 0.6, size: 0 }; // where they are now, where they came from, and how tall
    let key = '', born = 0, N = 0, wide = 0, hits = null, shout = 99, shape = null, n = 0, want = '', since = 0, heads, bodies, kept = '';
    return { draw(g, w, h, s) {
      // Wait until the cell has settled before moving to a new layout.
      const S = Math.round(Math.log2(w / h) * 2), size = w * h > 5e5 ? 700 : w * h > 2e5 ? 480 : w * h > 6e4 ? 300 : 190;
      if (S + '|' + size !== want) { want = S + '|' + size; since = s.beat; } if (shape === null || s.still || s.beat - since > 0.15) { shape = S; n = size; }
      const t = s.still ? 1 : mod(s.beat, 16), b = Math.floor(t), f = t - b; let at = 0; while (at < 9 && PHRASE[at + 1][0] <= t) at++;
      const scene = PHRASE[at][1], to = plan(shape, n, scene), now = shape + '|' + n + scene;
      if (now !== key) { // new places: remember where everybody is standing at this moment
        for (let i = 0; i < n; i++) { const j = N ? Math.floor(i * N / n) : i; FX[i] = N ? X[j] : to.x[i]; FY[i] = N ? Y[j] : to.y[i]; FT[i] = N ? T[j] : to.t[i]; }
        for (let i = 0; i < n; i++) { X[i] = FX[i]; Y[i] = FY[i]; T[i] = FT[i]; } key = now; N = n; born = s.beat; }
      const age = s.beat - born; if (!s.still && age > 0.7) plan(shape, n, PHRASE[(at + 1) % 10][1]); // work out the next scene early, while everybody stands still
      g.fillStyle = INK.pink; g.fillRect(0, 0, w, h);

      // the visitor pushes the others away, and a click is a shout
      if (hits === null) hits = s.hits; if (s.hits !== hits) { hits = s.hits; if (s.over) shout = 0; } shout += s.dt * 1.8;
      const r = s.over ? Math.min(w, h) * (0.2 + 0.09 * (1 - snap(f / 0.6))) + (shout < 1.5 ? Math.max(w, h) * 0.3 * snap(shout / 0.4) * (1 - snap((shout - 0.6) / 0.8)) : 0) : 0, mx = me.x * w, my = me.y * h;
      const walk = !s.still && age < SWEEP + LOOSE + HOP, wave = !walk && !s.still && (b === 1 || b === 4 || b === 15), halves = !walk && !s.still && (b === 2 || b === 5), busy = walk || wave || halves || r;
      wide = !wide || s.still || !walk ? to.wide : wide + (to.wide - wide) * (1 - Math.exp(-s.dt * 16)); const fw = wide * w, body = fw * 0.74, head = fw * 0.8, along = w >= h;

      // Two paths for everybody together: a line with round ends is a body, a dot is a head. When nobody moves we keep the last two.
      const same = now + w + ',' + h; if (busy || kept !== same) {
        kept = busy ? '' : same; heads = new Path2D(); bodies = new Path2D();
        const jump = halves ? Math.sin(Math.PI * clamp(mod(f, 0.5) / 0.42)) * 1.1 : 0, odd = Math.floor(f * 2);
        for (let i = 0; i < n; i++) {
          let x = to.x[i], y = to.y[i], q = to.t[i], up = 0;
          if (walk) { const p = clamp((age - (along ? x : y) * SWEEP - LATE[i]) / HOP), e = p * (2 - p); up = 4 * p * (1 - p) * 0.8; x = FX[i] + (x - FX[i]) * e; y = FY[i] + (y - FY[i]) * e; q = FT[i] + (q - FT[i]) * e; X[i] = x; Y[i] = y; T[i] = q; }
          else { X[i] = x; Y[i] = y; T[i] = q; if (to.twin[i]) continue; if (halves) up = (i + odd) % 2 ? jump : 0; else if (wave) { const c = (f - (b === 4 ? 1 - x : x) * 0.55) / 0.4; if (c > 0 && c < 1) up = 4 * c * (1 - c) * 1.5; } }
          x *= w; y *= h; const tall = q * h;
          if (r) { const dx = x - mx, dy = y - tall / 2 - my, d = Math.sqrt(dx * dx + dy * dy) || 1; if (d < r * 1.6) { const k = (r + d * 0.375) / d; x = clamp(mx + dx * k, fw / 2, w - fw / 2); y = clamp(my + dy * k + tall / 2, tall, h); } }
          const full = tall * TALL[i] * (1 + up * 0.1), foot = y - up * tall * 0.6, top = foot - full + head / 2, neck = Math.min(foot - body / 2, top + (head + body) / 2 + full * 0.06);
          heads.moveTo(x, top); heads.lineTo(x + 0.01, top); bodies.moveTo(x, neck); bodies.lineTo(x, foot - body / 2 + 0.01);
        } }
      g.strokeStyle = INK.black; g.lineCap = 'round'; g.lineWidth = body; g.stroke(bodies); g.lineWidth = head; g.stroke(heads);

      // the white one: the more room, the taller. On beat 7 he leans in, and at 7.5 they all run
      const near = scene === 'left' && t > 7, spot = to.spot, tx = s.over ? s.x : near && w >= h ? spot[0] - 0.2 : spot[0], ty = s.over ? s.y : near && w < h ? spot[1] - 0.2 : spot[1], e = s.still ? 1 : 1 - Math.exp(-s.dt * (s.over ? 24 : 13));
      me.size += ((s.over ? Math.min(w, h) * 0.26 : Math.min(spot[2] * Math.sqrt(w * h) * (scene === 'out' ? 1.35 : 1.75), h * 0.7)) - me.size) * e; const H = me.size, WW = H * 0.29;
      me.x += (tx - me.x) * e; me.y += ((s.over ? ty : clamp(ty, H * 0.54 / h, 1 - H * 0.54 / h)) - me.y) * e; // on his own he never gets cut off
      g.fillStyle = INK.white; fill(g, 'i', FONT, me.x * w - WW / 2, me.y * h - H / 2, WW, H);
    } };
  },
};

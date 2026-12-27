import { INK, clamp, mix, mod, snap, box } from '../kit.js';
// The quiet one. A small word in a lot of white, and a dot that taps. When the whole wall stops, you fall into the word:
// through the hole of the a, where the same small word is waiting. So one long fall ends exactly where it began.
const FONT = 'italic 300 $ "Noto Serif Display"', TEXT = 'waıt'; // the ı has no dot, because we draw the dot ourselves
const GO = 0.3, HANG = 0.5, CREEP = 0.15;                        // when it goes, how deep the first rush gets, how far it drifts there

// How deep we are after t beats: 0 = at the start, 1 = one whole word deeper, which looks the same as 0.
const depth = (t) => t < GO ? 0 : t < 1.75 ? HANG * snap((t - GO) / 0.75, 6) + CREEP * clamp((t - GO) / 1.45) : mix(HANG + CREEP, 1, snap((t - 1.75) / 1, 5));

let art; const fits = new Map();
// Look once at the drawn letters: where is the dot of the i, and which pixels are the hole of the a? Units: the word is 100px type.
function study() {
  const S = 3, b = box('wait', FONT), W = Math.ceil(b.w * S) + 8, H = Math.ceil(b.h * S) + 8, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), ox = b.l * S + 4, oy = b.t * S + 4; g.font = FONT.replace('$', '100px');
  const read = (text) => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); g.setTransform(S, 0, 0, S, ox, oy); g.fillText(text, 0, 0); const d = g.getImageData(0, 0, W, H).data; return (x, y) => d[(y * W + x) * 4 + 3] > 100; };
  const i = read('i'), dot = [W, H, 0, 0]; let from = -1; // the dot is everything above the first empty row
  for (let y = 0; y < H; y++) { let ink = false; for (let x = 0; x < W; x++) if (i(x, y)) { ink = true; dot[0] = Math.min(dot[0], x); dot[1] = Math.min(dot[1], y); dot[2] = Math.max(dot[2], x + 1); dot[3] = Math.max(dot[3], y + 1); } if (ink && from < 0) from = y; if (!ink && from >= 0) break; }
  const bare = read(TEXT), before = g.measureText('wa').width;
  // Pour paint in from the edge. White pixels it cannot reach are a hole, and this word has only one.
  const wet = new Uint8Array(W * H), todo = [0]; wet[0] = 1;
  while (todo.length) { const i = todo.pop(), x = i % W, y = (i / W) | 0; for (const [a, e] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && e >= 0 && a < W && e < H && !wet[e * W + a] && !bare(a, e)) { wet[e * W + a] = 1; todo.push(e * W + a); } }
  const spots = []; for (let y = 0; y < H; y += 5) for (let x = 0; x < W; x += 5) if (!wet[y * W + x] && !bare(x, y)) spots.push([x, y]);
  const hole = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && !wet[y * W + x] && !bare(x, y); };
  art = { b, S, ox, oy, spots, hole, dot: { x: ((dot[0] + dot[2]) / 2 - ox) / S + before, y: ((dot[1] + dot[3]) / 2 - oy) / S, r: (dot[2] - dot[0] + dot[3] - dot[1]) / 4 / S } };
}
// The biggest frame with the shape of this cell that fits inside the hole. The hole leans, so the frame may lie on its side in it.
function window_(shape) {
  if (fits.has(shape)) return fits.get(shape);
  const a = Math.pow(2, shape / 4), turn = a > 0.8 ? 1.2 : -0.33, { spots, hole, S, ox, oy } = art; let best = { half: 0 }; const hw = Math.min(1, a), hh = Math.min(1, 1 / a), c = Math.cos(turn), n = Math.sin(turn), edge = [];
  for (let i = -4; i <= 4; i++) edge.push([hw * i / 4, hh], [hw * i / 4, -hh], [hw, hh * i / 4], [-hw, hh * i / 4]);
  for (const [x, y] of spots) for (let k = best.half + 1; k < 200; k++) { if (!edge.every(([u, v]) => hole(x + (u * c + v * n) * k, y + (v * c - u * n) * k))) break; best = { half: k, x: (x - ox) / S, y: (y - oy) / S }; }
  const out = { x: best.x, y: best.y, turn, long: Math.max(1, best.half) * 2 / S }; fits.set(shape, out); return out;
}

export default {
  id: 'wait', date: '2026-08-02', title: 'Wait', ground: 'white', ink: 'black', font: FONT,
  rule: 'A small word keeps still while everything else moves, and when everything else stops, you fall through the hole in its a and find the same small word inside.',
  play: 'Leave your pointer here and do nothing. After two seconds you start to fall.', touch: 'Hold your finger here and do nothing. After two seconds you start to fall.',
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Noto+Serif+Display:ital,wght@1,300&display=block', load: 'italic 300 100px "Noto Serif Display"', text: 'waıti' }],
  create() {
    let px = 0, py = 0, pw = 0, ph = 0, calm = 0, fall = 0, deep = 0, was = -1, busy = false; // calm = seconds without a movement
    return { draw(g, w, h, s) {
      if (!art) study(); const { b, dot } = art;
      g.fillStyle = INK.white; g.fillRect(0, 0, w, h);
      // Is the visitor keeping still? A cell that changes its own size does not count as a movement.
      const hush = s.hush ?? -1, dt = hush >= 0 ? clamp(hush - Math.max(was, 0), 0, 0.2) / 1.8 : s.dt, x = s.x * w, y = s.y * h, same = pw === w && ph === h; was = hush;
      if (!s.over || (same && Math.hypot(x - px, y - py) > 1.5)) calm = 0; else calm += dt; px = x; py = y; pw = w; ph = h;
      if (hush < 0) busy = false; else if (deep > 0) busy = true; else if (!busy) calm = Math.min(calm, 0.3); // one fall at a time: yours or the wall's
      if (calm > 1.5) { fall += dt * 1.35; deep = depth(GO + mod(fall, 5)); } else { fall = 0; deep = deep > 0.999 ? 0 : deep * Math.exp(-dt * 11); if (deep < 0.002) deep = 0; }
      const L = s.still ? 0 : deep > 0 ? deep % 1 : hush >= 0 && !busy ? depth(hush) % 1 : 0;

      const k = clamp(Math.sqrt(w * h) * 0.2, Math.min(80, w * 0.62), w * 0.62) / b.w, size = Math.min(k, h * 0.5 / b.h), X = (w - b.w * size) / 2 + b.l * size, Y = (h - b.h * size) / 2 + b.t * size;
      const f = mod(s.beat, 1), tap = s.still ? 0 : Math.sin(Math.PI * clamp(f / 0.24)) * (Math.floor(s.beat) % 4 === 3 ? 0 : 1), grow = 1 + 0.7 * clamp((calm - 0.3) / 1.2) * (1 - clamp(L * 4)) * (calm < 1.5 || fall < 1 ? 1 : 0);
      const word = () => { g.font = FONT.replace('$', '100px'); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px'; g.fillStyle = INK.black; g.fillText(TEXT, 0, 0); g.fillStyle = INK.tomato; g.beginPath(); g.arc(dot.x, dot.y - tap * dot.r * 1.3, dot.r * grow, 0, 7); g.fill(); };
      if (!L) { g.translate(X, Y); g.scale(size, size); return word(); }

      // The small copy is the whole cell, shrunk and turned until it fits in the hole. Everything happens around the one point that never moves.
      const v = window_(clamp(Math.round(Math.log2(w / h) * 4), -14, 14)), q = v.long * size * 0.93 / Math.max(w, h), re = q * Math.cos(v.turn), im = -q * Math.sin(v.turn), cx = X + v.x * size, cy = Y + v.y * size;
      const tx = cx - (re * w / 2 - im * h / 2), ty = cy - (im * w / 2 + re * h / 2), D = (1 - re) ** 2 + im * im, Fx = (tx * (1 - re) - ty * im) / D, Fy = (ty * (1 - re) + tx * im) / D;
      for (const n of [L, L - 1]) { g.save(); g.translate(Fx, Fy); g.rotate(v.turn * n); const z = Math.pow(1 / q, n); g.scale(z, z); g.translate(X - Fx, Y - Fy); g.scale(size, size); if (n > 0 || L > 0.2) word(); g.restore(); }
    } };
  },
};

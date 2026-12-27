import { INK, box, clamp, mix, mod, rand } from '../kit.js';
// Every key throws a new letter into the row, and the walls between letters are rubber. In the end the newest letter eats the whole world:
// it grows until its own ink fills the cell, and that ink is the ground the next line is typed on. White eats black, then black eats white.

const FACE = '400 $ "Oi"';
const JOKES = ['FEED ME', 'OI YOU', 'I BITE', 'YOUR TURN', 'BORED?', 'DARE YOU', 'LOUDER', 'TRY ME']; // black ground: TYPE. White ground: one of these
const ONSET = [0, 0.5, 1.5, 2, 3, 3.5, 4, 4.5]; // when each letter of a line is typed, in beats
const OWNER = 16, MOST = 9; // beats without a key before the poster writes its own lines again (it waits for the next group of 8); letters it can hold

// 1. TRACE. Fonts cannot be bent, dots can. We draw a letter once, walk along its edge and keep the dots (0..1 in both directions).
const S = 240, N = S + 4, pad = 2, traced = new Map(); let pen;
const EXITS = { 1: [3, 0], 2: [0, 1], 3: [3, 1], 4: [1, 2], 5: [3, 0, 1, 2], 6: [0, 2], 7: [3, 2], 8: [2, 3], 9: [2, 0], 10: [0, 1, 2, 3], 11: [2, 1], 12: [1, 3], 13: [1, 0], 14: [0, 3] }; // which side the edge enters and leaves a pixel
function trace(c) {
  if (traced.has(c)) return traced.get(c);
  pen ??= new OffscreenCanvas(N, N).getContext('2d', { willReadFrequently: true });
  const b = box(c, FACE); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, N, N); pen.translate(pad, pad); pen.scale(S / b.w, S / b.h); pen.font = FACE.replace('$', '100px'); pen.fillText(c, b.l, b.t);
  const px = pen.getImageData(0, 0, N, N).data, a = (x, y) => px[(y * N + x) * 4 + 3], next = new Int32Array(N * N * 2).fill(-1), starts = [], cut = (p, q) => (128 - p) / (q - p);
  // The biggest solid square inside the letter. Zoom into it far enough and there is nothing but ink.
  const size = new Int16Array(N * N); let most = 0, end = 0;
  for (let i = N + 1; i < N * N; i++) if (px[i * 4 + 3] > 127) { size[i] = 1 + Math.min(size[i - 1], size[i - N], size[i - N - 1]); if (size[i] > most) { most = size[i]; end = i; } }
  for (let y = 0; y < N - 1; y++) for (let x = 0; x < N - 1; x++) {
    const e = EXITS[(a(x, y) > 127) + (a(x + 1, y) > 127) * 2 + (a(x + 1, y + 1) > 127) * 4 + (a(x, y + 1) > 127) * 8]; if (!e) continue;
    const id = (s) => s === 0 ? (y * N + x) * 2 : s === 2 ? ((y + 1) * N + x) * 2 : s === 3 ? (y * N + x) * 2 + 1 : (y * N + x + 1) * 2 + 1;
    for (let k = 0; k < e.length; k += 2) { const from = id(e[k]); next[from] = id(e[k + 1]); starts.push(from); }
  }
  const dot = (id) => { const i = id >> 1, x = i % N, y = (i - x) / N; return id & 1 ? [x, y + cut(a(x, y), a(x, y + 1))] : [x + cut(a(x, y), a(x + 1, y)), y]; };
  const loops = [], rough = []; for (const start of starts) { const p = []; let at = start; while (next[at] >= 0) { p.push(dot(at)); const to = next[at]; next[at] = -1; at = to; } if (p.length > 12) { loops.push(thin(p, 0.4, 40)); rough.push(thin(p, 0.8, 18)); } }
  const shape = { loops, rough, // rough has half the dots, for small cells
     u: (end % N - most / 2 - pad) / S, v: (Math.floor(end / N) - most / 2 - pad) / S, solid: most / S }; traced.set(c, shape); return shape;
}
// Straight parts need few dots, curves need many; but a straight side still needs some, or it could not bend.
function thin(p, miss, parts) {
  const keep = new Uint8Array(p.length), half = p.length >> 1, last = p.length - 1; keep[0] = keep[half] = keep[last] = 1;
  const split = (a, b) => { let far = miss, at = -1; const [x, y] = p[a], dx = p[b][0] - x, dy = p[b][1] - y, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < b; i++) { const along = clamp(((p[i][0] - x) * dx + (p[i][1] - y) * dy) / (l * l)), d = Math.hypot(p[i][0] - x - dx * along, p[i][1] - y - dy * along); if (d > far) { far = d; at = i; } } if (at > 0) { keep[at] = 1; split(a, at); split(at, b); } };
  split(0, half); split(half, last); const q = p.filter((_, i) => keep[i]), out = [];
  q.forEach(([x, y], i) => { const [u, v] = q[(i + 1) % q.length], n = Math.ceil(Math.hypot(u - x, v - y) / (S / parts)); for (let k = 0; k < n; k++) out.push(clamp((mix(x, u, k / n) - pad) / S), clamp((mix(y, v, k / n) - pad) / S)); });
  return out;
}

const spring = (v, d = 0) => ({ v, d });
const pull = (s, to, dt, speed, soft) => { for (let i = 0; i < 3; i++) { s.d += ((to - s.v) * speed * speed - 2 * soft * speed * s.d) * dt / 3; s.v += s.d * dt / 3; } };
const most = (list, f) => { let m = 0; for (const x of list) m = Math.max(m, f(x)); return m; };

export default {
  id: 'type', date: '2026-12-19', title: 'Type', ground: 'black', ink: 'pink',
  rule: 'Every key throws in a new letter that squeezes the others like rubber, until one letter eats the whole poster and the next line is typed on its ink.',
  play: 'Type anything. The tenth letter starts a new line.', touch: 'Tap, then type anything.',
  font: FACE,
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Oi&display=swap', load: '400 100px "Oi"', text: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?&' }],
  create() {
    // A page is one line of letters on one ground. eat = the beat on which its big letter starts to swallow it.
    const page = (light) => ({ light, letters: [], hot: null, rows: [], boxes: [], eat: Infinity, wait: 0.25, long: 0.6 });
    let now = page(false), old = null, serial = 0, last = -1, beat = 0, frozen = false, turned = -9, typedAt = -1e9, phrase = -1, done = 0, clicks = -1, lastBeat = -1, seenX = -1, seenY = -1, joke = 0, line = 'TYPE'; const finger = { x: spring(0.5), y: spring(0.5), r: spring(0) };
    const back = () => Math.ceil((typedAt + OWNER) / 8) * 8; // the beat on which the poster takes over again
    const shake = (from, power) => now.letters.forEach((l, i) => { const k = i - from, f = power * (k > 0 ? 1 : -1) / (1 + Math.abs(k) * 0.6); l.bend.d += f; l.tilt.d -= f * 0.8; });
    const push = (c) => { const l = { c, id: serial++, size: spring(c === ' ' ? 0.2 : frozen ? 7 : 0, c === ' ' || frozen ? 0 : 34), floor: c === ' ' ? 0.5 : 0, bend: spring(0), tilt: spring(0) }; now.letters.push(l); if (c !== ' ') { now.hot = l; shake(now.letters.length - 1, 9); } };
    const swell = (l, power) => { now.hot = l; l.size.d += power * 2; shake(now.letters.indexOf(l), power * 0.7); };
    // Play a letter again: never the same one twice in a row.
    const hit = (b) => { const { letters, hot } = now, i = letters.length > 1 ? mod(letters.indexOf(hot) + 1 + Math.floor(rand(b * 1.7) * (letters.length - 1)), letters.length) : 0, l = letters[i]; if (l && l.c !== ' ') swell(l, 10); };
    // A visitor does not wait for the big letter: the new page starts at once, on top of the letter that is still growing.
    const turn = () => { if (beat - turned < 1.2 || !now.hot) { now = page(now.light); return; } old = frozen ? null : now; if (old && old.eat === Infinity) { old.eat = beat; old.wait = 0; old.long = 0.36; } now = page(!now.light); turned = beat; };

    // 2. ONE PAGE: springs, rows, rubber walls, dots.
    function draw(g, w, h, dt, still, pg, { bare = false, even = false, down = false, fx = 0, fy = 0, fr = 0 }) {
      const { letters, hot } = pg, ink = pg.light ? INK.black : INK.white, eating = beat - pg.eat, q = clamp((eating - pg.wait) / pg.long);
      if (q >= 1) { g.fillStyle = ink; g.fillRect(0, 0, w, h); return; } // nothing but its ink: the next page starts here
      if (!bare) { g.fillStyle = pg.light ? INK.white : INK.black; g.fillRect(0, 0, w, h); } if (!letters.length) return;
      const small = Math.min(w, h) < 300 && fr < 1, hi = letters.indexOf(hot), flat = even || eating >= 0;
      letters.forEach((l, i) => {
        const to = l.c === ' ' ? 0.25 : eating >= 0 ? (l === hot ? 40 : 0.8) : even ? 1.3 : l === hot ? (down ? 24 : 8) : Math.abs(i - hi) === 1 ? 1.4 : 0.8;
        pull(l.size, to, dt, 12, 0.4); if (still) l.size.v = to; l.size.v = Math.max(0.03, l.size.v); if (l.c !== ' ') l.floor = Math.max(l.floor, clamp(l.size.v / 0.8)); });
      // How many rows give the letters a good shape in this cell? Words start a new row when there is room.
      const words = [[]]; for (const l of letters) l.c === ' ' ? words.push([]) : words.at(-1).push(l);
      const count = words.reduce((m, r) => m + r.length, 0), R = clamp(Math.round(Math.sqrt(count * 0.72 * h / w)), 1, Math.max(1, count)), live = [];
      if (R === 1) live.push(letters); else for (const r of words) { const per = Math.ceil(r.length / Math.max(1, Math.round(R * r.length / count))); for (let k = 0; k < r.length; k += per) live.push(r.slice(k, k + per)); }
      while (pg.rows.length < live.length) pg.rows.push({ s: spring(0, 5), arch: new Float32Array(34) });
      const gap = Math.max(1.2, Math.min(w, h) * 0.012), tall = live.map((r) => Math.sqrt(most(r, (l) => l.size.v))), all = tall.reduce((m, x) => m + x, 0); let y = 0;
      // Nobody gets less than a tenth of the row. Only what is left after that is shared out by size.
      const place = live.map((r, i) => { const sum = r.reduce((m, l) => m + l.size.v, 0), floors = r.reduce((m, l) => m + l.floor, 0), least = Math.min(Math.max(0.105, Math.min(0.16, 0.5 / r.length)), 0.84 / r.length), top = y; let x = 0, big = 0, centre = 0.5; y += tall[i] / all * h;
        for (const l of r) { l.x = x; l.w = w * (least * l.floor + (1 - least * floors) * l.size.v / sum); if (l.w > big) { big = l.w; centre = (x + l.w / 2) / w; } x += l.w; } return { top, end: y, centre }; });
      // Between two rows the wall is an arch whose top sits under the big letter. It is worked out once in 33 places.
      const walls = live.map((r, i) => { if (!i) return null; const A = tall[i - 1], B = tall[i], { s, arch } = pg.rows[i], bow = (A - B) / (A + B) * 0.55, e = Math.log(0.5) / Math.log(clamp(place[A > B ? i - 1 : i].centre, 0.12, 0.88)); pull(s, bow, dt, 11, 0.3); if (still) s.v = bow;
        const high = clamp(s.v, -0.6, 0.6) * Math.min(A, B) / all * h; for (let k = 0; k <= 33; k++) arch[k] = high * Math.sin(Math.PI * Math.pow(clamp(k / 32, 1e-4, 1), e)); return arch; });
      const at = (arch, X) => { const k = clamp(X / w * 32, 0, 32), i = k | 0; return arch[i] + (arch[i + 1] - arch[i]) * (k - i); };
      pg.boxes = []; let eater = null; const crowd = new Path2D();
      live.forEach((r, i) => {
        const { top, end } = place[i], up = walls[i], low = walls[i + 1], Y0 = top + (up ? gap / 2 : gap), Y1 = end - (low ? gap / 2 : gap);
        r.forEach((l, j) => { const p = r[j - 1]; if (!p) { l.b = l.t = 0; return; } // the wall between this letter and the one before it: b = how far it bulges, t = how far it leans
          const room = Math.min(p.w, l.w), b = flat ? 0 : (p.w - l.w) / (p.w + l.w) * 0.8, t = flat ? 0 : (rand(l.id * 3.1 + (still ? 0 : hot?.id ?? 0)) - 0.5) * 0.9; pull(l.bend, b, dt, 11, 0.26); pull(l.tilt, t, dt, 10, 0.3); if (still) { l.bend.v = b; l.tilt.v = t; }
          l.b = clamp(l.bend.v, -0.52, 0.52) * room; l.t = clamp(l.tilt.v, -0.6, 0.6) * room; });
        r.forEach((l, j) => {
          if (l.c === ' ') return; const next = r[j + 1], x0 = l.x + (j ? gap / 2 : gap), x1 = l.x + l.w - (next ? gap / 2 : gap), b1 = next ? next.b : 0, t1 = next ? next.t : 0; pg.boxes.push([l, l.x, l.x + l.w, top, end]); if (x1 - x0 < 1) return;
          const path = l === hot ? (eater = new Path2D()) : crowd, shape = trace(l.c); if (l === hot) eater.at = [x0, x1 - x0, Y0, Y1 - Y0, shape];
          for (const dots of small ? shape.rough : shape.loops) { for (let k = 0; k < dots.length; k += 2) { const u = dots[k], v = dots[k + 1], bow = 4 * v * (1 - v), xl = x0 + l.b * bow + l.t * (v - 0.5), xr = x1 + b1 * bow + t1 * (v - 0.5); let X = xl + (xr - xl) * u, Y = Y0 + (Y1 - Y0) * v; if (up) Y += at(up, X) * (1 - v); if (low) Y += at(low, X) * v;
            if (fr > 1) { const dx = X - fx, dy = Y - fy, d = Math.sqrt(dx * dx + dy * dy); if (d < fr && d > 0) { const o = 0.42 * fr * (1 - d / fr) ** 2 / d; X += dx * o; Y += dy * o; } } // the finger pushes every dot away
            k ? path.lineTo(X, Y) : path.moveTo(X, Y); } path.closePath(); } });
      });
      g.fillStyle = INK.pink; g.fill(crowd, 'evenodd'); if (!eater) return; g.fillStyle = ink; if (!q) { g.fill(eater, 'evenodd'); return; }
      // Swallow: zoom into the biggest solid square of the letter, faster and faster, until the square is bigger than the cell.
      const [x, W, y0, H, { u, v, solid }] = eater.at, cx = x + W * u, cy = y0 + H * v, ends = [Math.max(1.01, 1.5 * w / (W * solid)), Math.max(1.01, 1.5 * h / (H * solid))], [kx, ky] = ends.map((k) => Math.pow(k, q * q));
      g.save(); g.translate(mix(cx, w / 2, (kx - 1) / (ends[0] - 1)), mix(cy, h / 2, (ky - 1) / (ends[1] - 1))); g.scale(kx, ky); g.translate(-cx, -cy); g.fill(eater, 'evenodd'); g.restore();
    }

    return {
      key(k) {
        const mine = beat >= back(); if (mine && k === 'Backspace') return; k = k.toUpperCase(); if (k !== 'BACKSPACE' && !/^[A-Z0-9!?& ]$/.test(k)) return; typedAt = beat; if (mine || now.eat < Infinity) turn();
        if (k === 'BACKSPACE') { now.letters.pop(); while (now.letters.at(-1)?.c === ' ') now.letters.pop(); now.hot = now.letters.at(-1) ?? null; shake(now.letters.length, -12); return; }
        if (k === ' ') { if (now.letters.length && now.letters.at(-1).c !== ' ') push(k); return; }
        if (now.letters.filter((l) => l.c !== ' ').length >= MOST) turn(); push(k);
      },
      draw(g, w, h, s) {
        const dt = last < 0 ? 0 : clamp(s.beat - last, 0, 0.12), t = mod(s.beat, 8), b = Math.floor(s.beat), first = b !== lastBeat, n = Math.floor(s.beat / 8), mine = s.beat >= back(); last = beat = s.beat; lastBeat = b; frozen = s.hush >= 0; let even = false;
        for (const c of 'TYPEFDMOIUBRNAL?') if (!traced.has(c)) { trace(c); if (!s.still) break; } // trace one letter per frame before it is needed, so nothing stutters

        // 3. NOBODY TYPES? Then the poster types a line, shows it straight, plays a few letters again, and lets one letter swallow the rest.
        if (mine) {
          if (phrase !== n) { phrase = n; done = 0; const full = now.eat < Infinity; now = page(now.light !== full); if (full) turned = beat; line = now.light ? JOKES[joke++ % JOKES.length] : 'TYPE'; }
          const plain = line.replace(' ', ''), space = line.indexOf(' '), end = Math.ceil(ONSET[plain.length - 1] + 0.6);
          while (done < plain.length && (s.still || t >= ONSET[done])) { if (done === space) push(' '); push(plain[done++]); } if (s.still) now.hot = now.letters[1];
          if (t >= 7.05 && now.eat === Infinity && !s.still) { now.eat = s.beat; if (!s.over) { const food = now.letters.filter((l) => /[A-Z]/.test(l.c)); now.hot = food[Math.floor(rand(n + 0.3) * food.length)]; } }
          else if (t >= end && !s.over && t < 7) { even = b % 8 === end || (t >= 6 && end < 5); if (first && b % 8 > end && !even) hit(b); }
        } else if (s.beat > back() - 0.95) { if (now.eat === Infinity) now.eat = s.beat; }
        else if (first && !s.over && s.beat - typedAt > 2) hit(b);

        // 4. THE HAND. Whatever the pointer moves over becomes the big one and keeps the beat, and it is the one that will eat the rest.
        const f = finger, m = Math.min(w, h, Math.max(w, h) * 0.5), hungry = now.eat < Infinity;
        if (s.over && !hungry) { if (s.x !== seenX || s.y !== seenY) { const on = now.boxes.find((q) => s.x * w >= q[1] && s.x * w < q[2] && s.y * h >= q[3] && s.y * h < q[4]); if (on && on[0] !== now.hot && now.letters.includes(on[0])) swell(on[0], 13); } else if (first && now.hot) swell(now.hot, 11); } seenX = s.x; seenY = s.y;
        if (s.over && f.r.v < 0.02) { f.x.v = s.x; f.y.v = s.y; } if (s.over) { pull(f.x, s.x, dt, 26, 0.55); pull(f.y, s.y, dt, 26, 0.55); } pull(f.r, s.over && !hungry ? (s.down ? 1.4 : 0.9) : 0, dt, 13, 0.32);
        if (clicks < 0) clicks = s.hits; if (s.hits !== clicks) { clicks = s.hits; if (s.over) { f.r.d += 9; shake(now.letters.indexOf(now.hot), 14); } }

        // 5. DRAW. While a visitor's old page is still being eaten, the new letters already stand on top of it.
        if (old && beat - old.eat >= old.wait + old.long) old = null;
        if (old) draw(g, w, h, dt, false, old, {});
        draw(g, w, h, dt, s.still, now, { bare: !!old, even, down: s.down, fx: f.x.v * w, fy: f.y.v * h, fr: Math.max(0, f.r.v) * m * 0.62 });
      },
    };
  },
};

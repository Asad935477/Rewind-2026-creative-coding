import { INK, fill, clamp, mod } from '../kit.js';
// The two O's are guards. L and K are not allowed to move. So they only move when nobody is looking.
const FONT = '400 $ "Boldonse"';
const HOLE = { x: 0.5, y: 0.494, rx: 0.312, ry: 0.322 }; // where the hole in this font's O sits, as parts of the letter's box
// The script: [beat, what changes]. L and K are sizes, a and b the size of each eye. la, lb: where each eye looks (-1 = at L, 1 = at K, 0 = at you).
// up is a glance across, lid closes both eyes (0 open, 1 shut), na and nb let one eye nod off on its own, dot is the size of the pupil.
// Everything not named keeps its last value.
const SCRIPT = [
  [0, { L: 1, a: 1.35, b: 1.35, K: 1, la: 0, lb: 0, up: 0, lid: 0, na: 0, nb: 0, dot: 1 }], // act 1: K creeps up from behind
  [1, { la: -1, lb: -1 }], [1.75, { K: 0.75 }], [2, { K: 2.4 }], [2.75, { K: 2 }], [3, { K: 4.4 }],
  [3.5, { la: 1, lb: 1 }], [4, { lid: 0.42 }], [5, { la: -1, lb: -1, lid: 0 }], [5.25, { K: 3.8 }], [5.5, { K: 12, L: 0.55 }],
  [6.5, { la: 1, lb: 1 }], [6.75, { dot: 0.45 }], [7.25, { lid: 1 }], [7.5, { K: 1, L: 1, dot: 1 }], [7.75, { lid: 0, la: 0, lb: 0 }], [8.25, { up: -1 }], [8.75, { up: 0.9 }],
  [9, { la: 1, lb: 1, up: 0 }], [9.5, { L: 6 }], [10, { la: -1, lb: -1 }], [10.5, { L: 0.6, K: 6 }], [11, { la: 1, lb: 1 }], [11.5, { L: 6, K: 0.6 }], // act 2: they cannot watch both
  [12, { la: -1, lb: -1 }], [12.25, { L: 0.6, K: 7 }], [12.5, { la: 1, lb: 1 }], [12.75, { L: 7, K: 0.6 }], [13.5, { la: -1 }], [14, { L: 1.6, K: 1.6, a: 1.5, b: 1.5 }], // so they split up
  [14.5, { na: 0.62, L: 3.4 }], [14.8, { na: 0 }], [15, { nb: 0.62, K: 3.4 }], [15.3, { nb: 0 }], // one eye nods off, then the other. Each nap costs them some room
  [15.5, { lid: 0.55, L: 4.6, K: 4.6 }], [16, { lid: 1, L: 3.4, K: 3.4 }], [16.25, { L: 14, K: 14, a: 0.3, b: 0.3 }], // both asleep: L and K take one step back, then slam together
  [16.9, { la: 0, lb: 0, dot: 0.42 }], [17, { lid: 0, L: 9, K: 9, a: 1.9, b: 1.9 }], [17.5, { la: -1, lb: 1 }], // the eyes pop open, tiny. A stare at you, a look at the walls
  [18, { L: 0.8, K: 0.8, a: 1.5, b: 1.5 }], [18.25, { dot: 1, lid: 0.4 }], [18.75, { la: 1, lb: -1, lid: 0, dot: 1.25 }], // caught! act 3: they check on each other, and that is a mistake too
  [19.25, { L: 2.6, K: 2.6 }], [19.75, { L: 4.5, K: 4.5 }], [20.25, { L: 8, K: 8, a: 1, b: 1 }], [21, { la: 0, lb: 0, dot: 0.5 }],
  [21.5, { a: 1.2, b: 1.2, L: 9, K: 9 }], [21.75, { a: 9, b: 9, L: 0.7, K: 0.7 }], [22.5, { dot: 1.35 }], [23, { lid: 1 }], [23.25, { dot: 1, a: 1.35, b: 1.35, L: 1, K: 1 }], [23.5, { lid: 0 }],
];
const LONG = 24, NAMES = ['L', 'a', 'b', 'K', 'la', 'lb', 'up', 'lid', 'na', 'nb', 'dot'];

export default {
  id: 'look', date: '2026-09-06', title: 'Look', ground: 'lime', ink: 'black', font: FONT,
  rule: 'L and K only grow when the two O\'s are looking the other way or nodding off, and freeze the moment they are caught.',
  play: 'The eyes follow your pointer. Hold to shut them.', touch: 'Drag, and the eyes follow. Hold to shut them.',
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Boldonse&display=swap', load: '400 100px "Boldonse"', text: 'LOK' }],
  create() {
    const now = {}, speed = {}, want = { ...SCRIPT[0][1] }, eyes = [{}, {}];
    let sneak = { L: 1, K: 1 }, lastHalf = -1;
    // Read the script up to this beat. Every second time round, L and K swap parts.
    const read = (beat) => {
      const t = mod(beat, LONG); for (const [at, change] of SCRIPT) if (at <= t) Object.assign(want, change);
      if (mod(Math.floor(beat / LONG), 2)) { [want.L, want.K, want.a, want.b] = [want.K, want.L, want.b, want.a]; [want.la, want.lb] = [-want.lb, -want.la]; [want.na, want.nb] = [want.nb, want.na]; }
    };
    // The visitor is steering: whatever the eyes are not watching gets bigger on every half beat.
    const steer = (s, tall, pair) => {
      const along = tall ? s.y : s.x, mid = (eyes[0].at + eyes[1].at) / 2, half = Math.floor(s.beat * 2), blind = s.down || (!pair && Math.abs(along - mid) < (eyes[1].at - eyes[0].at) * 0.25); // shut, or looking at each other
      const seesL = !blind && along < mid, seesK = !blind && !seesL;
      const blink = mod(half, 8) === 7; // every four beats the eyes have to blink, and by the time they open everybody is back in place
      if (half !== lastHalf) { lastHalf = half; if (blink || sneak.L + sneak.K > 17) sneak = { L: 0.8, K: 0.8 }; else { sneak.L = Math.min(9, sneak.L * 1.7); sneak.K = Math.min(9, sneak.K * 1.7); } }
      if (seesL) sneak.L = Math.min(sneak.L, 0.8); if (seesK) sneak.K = Math.min(sneak.K, 0.8); // caught: back to small
      want.L = sneak.L; want.K = sneak.K; want.a = want.b = 1.35; want.lid = s.down || blink ? 1 : 0; want.na = want.nb = 0; want.dot = 1;
      const reach = (e) => clamp((along - e.at) * 5, -1, 1); want.la = reach(eyes[0]); want.lb = reach(eyes[1]); want.up = clamp(((tall ? s.x : s.y) - 0.5) * 2.4, -1, 1);
    };
    return { draw(g, w, h, s) {
      const shape = w / h > 1.1 ? 'row' : w / h > 0.3 ? 'pair' : 'column', tall = shape !== 'row';
      if (s.over && eyes[0].at !== undefined) steer(s, tall, shape === 'pair'); else { sneak = { L: 1, K: 1 }; read(s.still ? 3.4 : s.beat); }
      for (const n of NAMES) { // a spring for each number: eyes are quick and stiff, letters are heavier and overshoot a little
        if (now[n] === undefined || s.still) { now[n] = want[n]; speed[n] = 0; continue; }
        const eye = n.length > 1, pull = eye ? 1500 : 620, drag = eye ? 66 : 33, steps = Math.max(1, Math.ceil(s.dt / 0.008)), dt = s.dt / steps; // a stiff spring explodes if one step is too long, so a slow frame is cut into short steps
        for (let i = 0; i < steps; i++) { speed[n] += ((want[n] - now[n]) * pull - speed[n] * drag) * dt; now[n] += speed[n] * dt; }
      }
      g.fillStyle = INK.lime; g.fillRect(0, 0, w, h);
      const gap = Math.max(1.5, Math.min(w, h) * 0.014), size = (n) => Math.max(0.12, now[n]), eye = (i, x, y, ew, eh) => {
        if (Math.min(ew / eh, eh / ew) < 0.12) { g.beginPath(); g.ellipse(x + ew / 2, y + eh / 2, ew / 2, eh / 2, 0, 0, 7); g.fill(); } // squashed this flat, a real letter would turn blurry
        else fill(g, 'O', FONT, x, y, ew, eh);
        eyes[i].at = tall ? (y + eh / 2) / h : (x + ew / 2) / w;
        const cx = x + ew * HOLE.x, cy = y + eh * HOLE.y, rx = ew * HOLE.rx, ry = eh * HOLE.ry, lid = clamp(now.lid + now[i ? 'nb' : 'na']);
        const px = Math.min(rx * 0.62, ry * 1.1) * now.dot, py = Math.min(ry * 0.62, rx * 1.1) * now.dot, look = clamp(now[i ? 'lb' : 'la'], -1.1, 1.1), up = clamp(now.up, -1, 1) * 0.8, long = Math.max(1, Math.hypot(look, up));
        const dx = (tall ? up : look) / long * (rx - px * 0.8), dy = (tall ? look : up) / long * (ry - py * 0.8);
        g.fillStyle = INK.white; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.fill(); g.fillStyle = INK.black;
        g.beginPath(); g.ellipse(cx + dx, cy + dy, Math.max(0, px), Math.max(0, py), 0, 0, 7); // a pupil that sticks out lands on the black ring, so nothing has to be cut off
        if (lid > 0.02) { // the lid is the top of the same oval, cut flat
          const low = Math.asin(clamp(lid * 2.04 - 1, -1, 1)), lx = rx * 1.03 + 0.5, ly = ry * 1.01 + 0.5;
          g.moveTo(cx - lx * Math.cos(low), cy + ly * Math.sin(low)); g.ellipse(cx, cy, lx, ly, 0, Math.PI - low, Math.PI * 2 + low);
        }
        g.fill();
      };
      g.fillStyle = INK.black;
      const L = size('L'), a = size('a'), b = size('b'), K = size('K');
      if (shape === 'pair') { // L on top, both eyes side by side, K below
        const eyesW = (a + b) * 0.8, k = (h - gap * 4) / (L + eyesW + K), W = w - gap * 2, l = L * k, e = eyesW * k, aw = (W - gap) * a / (a + b);
        fill(g, 'L', FONT, gap, gap, W, l); eye(0, gap, gap * 2 + l, aw, e); eye(1, gap * 2 + aw, gap * 2 + l, W - gap - aw, e); fill(g, 'K', FONT, gap, gap * 3 + l + e, W, K * k);
      } else { // four letters in a line, across or down
        const all = (tall ? h : w) - gap * 5, k = all / (L + a + b + K); let p = gap;
        [L, a, b, K].forEach((v, i) => { const q = v * k, box = tall ? [gap, p, w - gap * 2, q] : [p, gap, q, h - gap * 2]; if (i === 1 || i === 2) eye(i - 1, ...box); else fill(g, i ? 'K' : 'L', FONT, ...box); p += q + gap; });
      }
    } };
  },
};

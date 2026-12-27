import { INK, fill, clamp, mix, mod } from '../kit.js';
// L, A and T are on time. E is not, so the clock takes its seat: the seconds count in the place where the E should be,
// and they get fatter on every beat of waiting. Then the E crashes in and everybody pays for it.

const FONT = '400 $ "Goblin One"'; // wedge serifs like broken glass: squeezed to a sliver or pulled across the whole wall, every letter is still itself
const ARRIVES = [3.5, 4.5, 7.25, 5.5]; // when the E comes, phrase after phrase (8 beats each). Never on a beat, and once it almost misses the phrase
const SECONDS = [0.27, 0.34, 0.41, 0.48, 0.55, 0.62], HOURS = [0.2, 0.22, 0.25, 0.28, 0.31, 0.34]; // how much room the clock has taken after 0, 1, 2 ... beats of waiting

// A spring counted in beats: v = where it is, d = speed. It overshoots a little and then stands still.
const spring = (v) => ({ v, d: 0 });
const pull = (s, to, dt, speed, soft) => { for (let i = 0; i < 4; i++) { s.d += ((to - s.v) * speed * speed - 2 * soft * speed * s.d) * dt / 4; s.v += s.d * dt / 4; } };
const jump = (s, v) => { s.v = v; s.d = 0; };

export default {
  id: 'late', date: '2026-10-04', title: 'Late', ground: 'blue', ink: 'lime',
  rule: 'Three letters are on time and the E never is: the clock takes its seat and grows, then the E crashes in off the beat and crushes everybody.',
  play: 'Hold the E back with your pointer. Press to send it away.', touch: 'Drag to hold the E back. Tap to send it away.',
  font: FONT,
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Goblin+One&display=block', load: '400 100px "Goblin One"', text: 'LATE0123456789' }],
  create() {
    // All of these are parts of the row, 0 = its start and 1 = its end. bolt is only used when the E comes in through the wrong side.
    const seat = spring(0.73), late = spring(1.02), hours = spring(0.2), bolt = spring(0), three = [spring(1), spring(1), spring(1)];
    let last = -1, clicks = -1, sent = -9, beatNo = -1, front = 0;
    return { draw(g, w, h, s) {
      const dt = last < 0 ? 0 : clamp(s.beat - last, 0, 0.12); last = s.beat;
      const tall = w / h < 0.42, wide = w / h > 2.8, t = mod(s.beat, 8), b = Math.floor(t), n = mod(Math.floor(s.beat / 8), 4), newBeat = Math.floor(s.beat) !== beatNo; beatNo = Math.floor(s.beat);

      // 1. THE STORY. Where should everybody be right now?
      const due = ARRIVES[n], near = n === 2, since = n === 3 ? 2 : 0; // after the near miss the E stays for two beats, then it is gone again
      const lateTo = (v, sp = 13, so = 0.55) => { to = v; speed = sp; soft = so; }; let to = 1.02, speed = 16, soft = 0.9, sit = 1, high = 0.15, fat = -1, wrongDoor = false;
      if (t < since) { lateTo(t < 0.5 ? 0.5 : 0.75); if (b === 1) fat = 1; }
      else if (t < due) { const i = Math.min(5, b - since); sit = 1 - SECONDS[i]; high = HOURS[i]; fat = mod(b + 1, 3); if (near && t >= 6) { sit = 0; high = 1; } } // on beat 6 of the third phrase there is only clock
      else if (near) { wrongDoor = true; sit = 0; high = 1; }
      else if (t < due + 1) { lateTo(0.13, 17, 0.4); high = 0.1; }              // crash
      else if (t < Math.ceil(due) + 1) lateTo(0.5);                             // everybody pushes back
      else if (t < 7.5) { lateTo(0.75); fat = mod(b + n, 3); }                  // together at last: a roll call, one letter per beat
      else { sit = 0.73; high = HOURS[0]; }                                     // first to leave

      // 2. THE HAND. You hold the edge of the E. If you pull it away, the seconds sit down in the gap at once.
      if (clicks < 0) clicks = s.hits; if (s.hits !== clicks) { clicks = s.hits; if (s.over) sent = s.beat; }
      if (s.over) {
        const away = s.down || s.beat - sent < 1; wrongDoor = false; fat = away ? mod(b, 3) : -1; sit = away ? 0.4 : 0.55; high = wide || tall ? 0.25 : clamp(1 - s.y, 0.1, 0.8);
        lateTo(away ? 1.02 : clamp(tall ? (s.y - front) / (1 - front) : wide ? (s.x - front) / (1 - front) : s.x, 0.08, 0.98), 20, 0.6);
        if (newBeat && !away) late.d -= 1.6; // it keeps pushing against your hand on every beat
      }

      // 3. MOVE.
      if (wrongDoor) pull(bolt, t < 7.62 ? 0.7 : 1.04, dt, 19, 0.6);
      else if (bolt.v > 0) { jump(bolt, 0); jump(late, 0); jump(seat, 1); jump(hours, 0); } // now it stands in the row like everybody else
      pull(late, to, dt, speed, soft); pull(seat, sit, dt, sit === 0 ? 17 : 14, sit === 0 ? 0.8 : 0.6); pull(hours, high, dt, 14, 0.62);
      three.forEach((q, i) => pull(q, fat === i ? 2.3 : 1, dt, 14, 0.5));       // while they wait, one of the three taps its foot
      if (s.still) { late.v = 0.52; seat.v = 1; hours.v = 0.36; }

      // 4. THE TIME. The digits that changed with this second are wider for a moment. This is real time, so it ticks on when the wall holds its breath.
      const now = Date.now(), clock = (ms) => { const d = new Date(ms); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((x) => String(x).padStart(2, '0')).join(''); };
      const time = clock(now), before = clock(now - 1000), tick = s.still ? 0 : Math.exp(-(now % 1000) / 170) * 1.1, size = (i) => 1 + (time[i] !== before[i] ? tick : 0);

      const strip = mix(0.15, 0.42, clamp((hours.v - 0.35) / 0.65)) + clamp(hours.v - 0.15, -0.15, 0.2) * 0.95;
      front = tall || wide ? mix(0.15, wide ? 0.62 : 0.5, clamp((hours.v - 0.15) / 0.85)) : 0; // in a long cell hours and minutes stand in front of the word, otherwise they lie under it

      // 5. DRAW. The clock is a lime block with blue digits, the word is lime on blue.
      g.fillStyle = INK.blue; g.fillRect(0, 0, w, h);
      const gap = Math.max(1.5, Math.min(w, h) * 0.016), H = wide || tall ? (tall ? w : h) : h * (1 - strip), full = tall ? h : w, from = wide || tall ? full * front : 0, L = full - from; // the row is L long and H thick
      const E = Math.min(1.3, late.v), taken = clamp(Math.min(seat.v, E)), push = clamp(bolt.v, 0, 1.1) * full, lean = tall ? 0 : clamp(late.d * 0.03, -0.24, 0.24);
      const glyph = (c, a, z, p, q) => tall ? fill(g, c, FONT, p, a, q - p, z - a) : fill(g, c, FONT, a, p, z - a, q - p); // from a to z along the row, from p to q across it
      const digits = (i, count, x, y, W, Ht) => { let sum = 0, at = x; for (let k = i; k < i + count; k++) sum += size(k); for (let k = i; k < i + count; k++) { const c = (W - gap * (count - 1)) * size(k) / sum; fill(g, time[k], FONT, at, y, c, Ht); at += c + gap; } };

      g.save(); if (lean) g.transform(1, 0, -lean, 1, lean * H, 0);
      const room = taken * L, sum = three[0].v + three[1].v + three[2].v; let at = from; g.fillStyle = INK.lime;
      if (room > 6) for (let i = 0; i < 3; i++) { const q = room * three[i].v / sum, pad = Math.min(gap, q * 0.25); glyph('LAT'[i], at + pad, at + q, gap, H - gap); at += q; }
      if (E < 1 && !push) glyph('E', from + E * L + gap, from + E * L + Math.max(L * (1 - E), L * 0.25) - gap, gap, H - gap); // never thinner than a quarter: it slides in from outside
      const a = from + taken * L + (taken > 0.02 ? gap : 0), z = a + (from + Math.min(1, E) * L - a) * (1 - 0.65 * clamp(push / full)); // the seat, with the seconds in it; when the E hits them they crumple
      if (z - a > gap * 2) {
        g.save(); if (push) { tall ? g.translate(0, push) : g.translate(push + a, H); g.rotate(tall ? 0 : Math.min(0.5, push / full * 0.42)); if (!tall) g.translate(-a, -H); }
        g.fillStyle = INK.lime; tall ? g.fillRect(0, a, H, z - a) : g.fillRect(a, 0, z - a, H + (wide ? 0 : 1)); g.fillStyle = INK.blue; const m = gap * 1.6;
        if (z - a > gap * 7) tall ? digits(4, 2, m, a + m, w - 2 * m, z - a - 2 * m) : digits(4, 2, a + m, m, z - a - 2 * m, H - 2 * m);
        g.restore();
      }
      g.restore();

      // Hours and minutes: under the word, or in front of it when the cell is very wide or very tall.
      const W = wide ? from : w, Ht = tall ? from : wide ? h : h - H, m = gap * 1.6, HH = Ht - 2 * m, stack = tall && HH > w * 0.95;
      g.save(); g.translate(tall ? 0 : push, tall ? push : wide ? 0 : H); g.fillStyle = INK.lime; g.fillRect(0, 0, W, Ht); g.fillStyle = INK.blue;
      if (stack) { digits(0, 2, m, m, w - 2 * m, (HH - gap) / 2); digits(2, 2, m, m + (HH + gap) / 2, w - 2 * m, (HH - gap) / 2); }
      else if (HH > 3) { const dot = Math.min(W * 0.05, HH * 0.24), half = (W - 2 * m - dot - 2 * m) / 2; digits(0, 2, m, m, half, HH); g.fillRect(m + half + m, m + HH * 0.2, dot, dot); g.fillRect(m + half + m, m + HH * 0.8 - dot, dot, dot); digits(2, 2, W - m - half, m, half, HH); }
      g.restore();

      // The near miss: it is so late that it runs in through the wrong side, as tall as the cell, and knocks the clock off the other edge.
      if (push > 1) { g.fillStyle = INK.lime; tall ? fill(g, 'E', FONT, gap, gap, w - 2 * gap, push - 2 * gap) : fill(g, 'E', FONT, gap, gap, push - 2 * gap, h - 2 * gap); }
    } };
  },
};

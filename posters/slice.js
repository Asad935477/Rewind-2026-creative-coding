import { INK, fill, snap, back, mix, mod, clamp } from '../kit.js';
// One word is cut into strips and the strips are dealt like cards: every second strip to one side, the rest to the other.
// Skipping every second strip halves the word but keeps it readable, so ONE cut word becomes TWO, then four. No copy is ever made.
const FONT = '900 $ "Technor"', WORD = 'SLICE';
const PAIRS = [[INK.blue, INK.white], [INK.pink, INK.blue], [INK.white, INK.blue]]; // [paper, letters]

// The secret of the readable strips: the letters are fitted to the knife. The word is 18 strips wide, and each letter gets a whole number of them.
const EDGES = [0, 4, 8, 10, 14, 18], letterAt = (u) => { let l = 4; while (EDGES[l] > u) l--; return l; };

// The word is painted once per ink pair into a few fixed bitmaps. Each frame only cuts pieces out of them.
const plates = new Map();
function plate(W, H) { // all sizes divide evenly by 36 strips across and by 10 and 6 strips down
  const [w, h] = W / H > 3.4 ? [1440, 210] : W * H > 260000 ? [1800, 1020] : [720, 420], key = w + '|' + document.fonts.check(FONT.replace('$', '100px'), WORD);
  if (!plates.has(key)) plates.set(key, PAIRS.map(([paper, ink]) => {
    const c = document.createElement('canvas'), g = c.getContext('2d', { alpha: false }), m = h * .018; c.width = w; c.height = h;
    g.fillStyle = paper; g.fillRect(0, 0, w, h); g.fillStyle = ink; [...WORD].forEach((l, i) => fill(g, l, FONT, EDGES[i] * w / 18 + m, m, (EDGES[i + 1] - EDGES[i]) * w / 18 - 2 * m, h - 2 * m)); return c;
  }));
  return plates.get(key);
}

// The score, 16 beats. r, c: is the word cut across (r) or down (c)? 1 = the strips have their inks, 2 = they are dealt out.
// tr, tc: how many places the dealt words have moved round. up: how many half heights the letters L and C have climbed. ink: first pair.
// kick: strips knocked out of line. pull: the strips open up for a quarter beat before this move.
const S = (at, o) => ({ at, r: 0, c: 0, tr: 0, tc: 0, up: 0, ink: 0, kick: 0, pull: 0, ...o });
const ROOMY = [
  S(0), S(1, { r: 1, kick: 1 }), S(2, { r: 2, pull: 1 }), S(3, { r: 2, up: 1 }), S(3.5, { r: 2, up: 2 }), S(4, { r: 2, c: 2, up: 2, pull: 1 }),
  S(5, { r: 2, c: 2, tr: 1, up: 2 }), S(5.5, { r: 2, c: 2, tr: 1, tc: 1, up: 2 }), S(6, { r: 2, tr: 1, up: 2 }), S(7, { ink: 1 }),
  S(9, { ink: 1, c: 1, kick: 1 }), S(10, { ink: 1, c: 2, pull: 1 }), S(11, { ink: 1, c: 2, tc: 1 }), S(12, { ink: 1, r: 2, c: 2, tc: 1, pull: 1 }), S(13, { ink: 1, r: 2, c: 2, tr: 1, tc: 1 }), S(13.5, { ink: 1, r: 2, c: 2, tr: 1, tc: 2 }), S(14, { ink: 1, r: 2, tr: 1 }), S(15), S(16),
];
const SMALL = [ // a small cell only cuts across: thin strips the other way would be noise. Whole letters climb instead
  S(0), S(1, { r: 1, kick: 1 }), S(2, { r: 2, pull: 1 }), S(3, { r: 2, up: 1 }), S(4, { r: 2, up: 2 }), S(5, { r: 2, up: 2, tr: 1 }), S(6, { r: 2, up: 3, tr: 1 }), S(7, { ink: 1, up: 4 }),
  S(9, { ink: 1, r: 1, kick: -1, up: 4 }), S(10, { ink: 1, r: 2, pull: 1, up: 4 }), S(11, { ink: 1, r: 2, tr: 1, up: 4 }), S(12, { ink: 1, r: 2, tr: 1, up: 3 }), S(13, { ink: 1, r: 2, tr: 1, up: 2 }), S(14, { ink: 1, r: 2, tr: 2, up: 2 }), S(15, { up: 2 }), S(16),
];
const deal = (i, n, turn) => mod(i % 2 + turn, 2) * n / 2 + (i >> 1); // strip i of n: even strips to the first half, odd strips to the second

export default {
  id: 'slice', date: '2026-07-19', title: 'Slice', ground: 'blue', ink: 'white', rule: 'One word is cut into strips, and dealing out every second strip turns it into two whole words, then four.',
  play: 'Move sideways to cut the word into more pieces, up and down to pull them apart. Click to chop.', touch: 'Drag one way to cut the word, the other way to pull it apart. Tap to chop.',
  font: FONT, fonts: [{ css: 'https://api.fontshare.com/v2/css?f[]=technor@900&display=block', load: '900 100px "Technor"', text: WORD }],
  create() {
    let hand = 0, hx = 0, hy = 0, hits = null, chop = 0, inks = 0;
    return { draw(g, w, h, s) {
      g.fillStyle = INK.blue; g.fillRect(0, 0, w, h);
      // From here on one unit is one real screen pixel, so strips can sit exactly on the pixel grid.
      const m = g.getTransform(), tall = h > w * 1.25, w1 = Math.round(w * m.a), h1 = Math.round(h * m.a), W = tall ? h1 : w1, H = tall ? w1 : h1, ox = Math.round(m.e), oy = Math.round(m.f);
      g.save(); tall ? g.setTransform(0, -1, 1, 0, ox, oy + h1) : g.setTransform(1, 0, 0, 1, ox, oy); // tall cells: the word stands on its side
      const long = Math.max(w, h), wide = W / H > 3.4, roomy = wide ? long > 900 : long > 620, ROWS = Math.min(w, h) > 330 ? 10 : 6, art = plate(W, H), bw = art[0].width, bh = art[0].height;

      const SCORE = roomy ? ROOMY : SMALL, t = s.still ? (roomy ? 4.99 : 3.99) : mod(s.beat, 16); let n = SCORE.length - 1; while (SCORE[n].at > t) n--;
      const to = SCORE[n], from = SCORE[Math.max(0, n - 1)], after = SCORE[n + 1], room = Math.min(.8, (after?.at ?? 17) - to.at - .04), p = (t - to.at) / room; // p: how far this move is, 0..1
      const opening = after?.pull ? snap((t - after.at + .25) / .2) : 0;

      // The pointer takes over the dealing: the first half of the way deals the first cut, the second half deals the second.
      const ease = 1 - Math.exp(-s.dt * 16); hand += ((s.over ? 1 : 0) - hand) * ease; if (hand < .004) hand = 0; chop *= Math.exp(-s.dt * 9);
      if (hits !== null && s.hits > hits && s.over) { if (!s.still) chop = 1; inks++; } hits = s.hits;
      if (s.over) { hx += (clamp((tall ? 1 - s.y : s.x) * 1.16 - .08) - hx) * ease; hy += ((tall ? s.x : s.y) * 2 - 1 - hy) * ease; }
      const mine = { r: 2, c: roomy ? 2 : 0, tr: 0, tc: 0, up: 0, ink: inks % 2 }, own = hand > .5, near = hand > 0;
      const dealt = (k, count, second) => clamp((second ? hx * 2 - 1 : hx * 2) * 1.6 - k / count * .6); // how far the hand has dealt strip k

      // How finely is it cut right now? A wide cell makes both cuts the same way, down.
      const cutR = to.r || from.r || near || opening && after.r, cutC = to.c || from.c || near && roomy || opening && after.c, climbs = to.up !== from.up || to.up % 2 || near && !roomy;
      const ny = !wide && cutR ? ROWS : 1, nx = wide ? (cutR || cutC ? (roomy ? 36 : 18) : climbs ? 5 : 1) : cutC ? 18 : climbs ? 5 : 1;
      const go = (i, N) => { const d = N > 1 ? (n % 2 ? i / N : 1 - i / N) * .45 : 0; return clamp((p - d) / .55); }, move = (v) => back(snap(v, 4), 1.1); // each strip starts a little after its neighbour
      const placeX = (i, st) => { // where column i sits, counted in strips
        if (!wide) return st.c > 1 ? deal(i, 18, st.tc) : i;
        const cuts = (st.r > 1) + (st.c > 1); if (!cuts) return i; if (nx === 18) return deal(i, 18, st.tr + st.tc);
        const q = 2 * deal(i >> 1, 18, st.tr + st.tc * (cuts < 2)) + i % 2; return cuts < 2 ? q : (q >= 18 ? 18 : 0) + deal(q % 18, 18, st.tc);
      };
      const X = [], Y = [], strips = nx >= 18;
      for (let i = 0; i < nx; i++) {
        const v = go(i, nx), e = move(v), u = strips ? 0 : nx === 5 ? EDGES[i] : 0, size = nx === 5 ? EDGES[i + 1] - u : nx === 1 ? 18 : 18 / nx, l = strips ? letterAt(i * size) : i; let at = strips ? mix(placeX(i, from), placeX(i, to), e) * size : u, z = 0;
        if (near && strips) { z = dealt(i, nx, !wide); const a = placeX(i, { ...mine, c: 0 }), b = placeX(i, mine); at = mix(at, (wide ? mix(mix(i, a, back(z, .6)), b, back(dealt(i, nx, true), .6)) : mix(i, b, back(z, .6))) * size, hand); }
        const climb = nx > 1 && l % 2 ? mix(mix(from.up, to.up, e), !roomy ? back(dealt(l, 5, true), .6) : 0, hand) : 0;
        X.push({ v, z, e, at, size, src: strips ? i * size : u, up: climb * (wide ? 1 : .5) });
      }
      for (let j = 0; j < ny; j++) {
        const v = go(j, ny), e = move(v), sit = (st) => ny > 1 && st.r > 1 ? deal(j, ROWS, st.tr) : j; let at = mix(sit(from), sit(to), e), z = 0;
        if (near && ny > 1) { z = dealt(j, ny, false); at = mix(at, mix(j, sit(mine), back(z, .6)), hand); }
        Y.push({ v, z, e, at });
      }

      // Gaps open before a deal and close again as each strip lands. Out of line: odd strips one way, even strips the other.
      const wasPull = to.pull ? 1 : 0, tap = near ? hand * (1 - snap(mod(s.beat, 1) / .6, 4)) * (s.beat % 2 < 1 ? 1 : -1) : 0, // tap: under a resting hand the strips still jump on every beat
        sheer = (e) => (mix(from.kick, to.kick, e) * .5 + opening + wasPull * (1 - e)) * (1 - hand) + hand * hy * .7 + tap * .8 + chop * 1.6;
      const gapOf = (e) => clamp((opening + wasPull * (1 - clamp(e))) * (1 - hand) + Math.abs(tap) * .6 + chop) * .15, axisC = after?.pull && opening ? after.c > to.c : to.pull ? to.c > from.c : to.c > 0 && !to.r; // which cut is being opened
      if (own ? mine.ink : to.ink) { g.fillStyle = INK.pink; g.fillRect(0, 0, W, H); } // the table under the strips: blue, and pink while the letters are blue
      const hers = hand > .3, R = Math.round, cw = W / 18, ch = H / ny;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const a = X[i], b = Y[j], v = Math.min(nx > 1 ? a.v : 1, ny > 1 ? b.v : 1), st = own ? mine : v > .25 ? to : from; // the ink changes hard, as the blade passes
        const odd = wide ? (nx === 36 ? i >> 1 : i) % 2 : j % 2, odd2 = wide ? i % 2 : i % 2, one = own ? (wide ? a.z : b.z) > 0 : wide ? st.r || st.c : st.r, two = own ? (wide ? nx === 36 && dealt(i, nx, true) > 0 : a.z > 0) : wide ? nx === 36 && st.r && st.c : st.c;
        const ink = (st.ink + (((one && (wide ? strips : ny > 1) ? odd : 0) + (two && strips ? odd2 : 0)) % 2)) % 3;
        const down = strips && (wide || (hers ? hx > .56 : axisC)), k = sheer(down ? a.e : b.e), gap = gapOf(down ? a.e : b.e); // down: the strips that open and slide are the upright ones
        const dx = !down && ny > 1 ? (odd ? -1 : 1) * k * .035 * W : 0, dy = down ? (i % 2 ? -1 : 1) * k * .07 * H : 0;
        let x0 = a.at * cw + dx, x1 = x0 + a.size * cw, y0 = b.at * ch + dy, y1 = y0 + ch;
        if (down) { const c = (x1 - x0) * gap / 2; x0 += c; x1 -= c; } else if (ny > 1) { const c = ch * gap / 2; y0 += c; y1 -= c; }
        const rest = v === 1 && !gap && !near, lap = rest || gap > .02 ? 0 : Math.abs(1 - (down ? a.e : b.e)) < .05 ? 3 : 1; x0 = R(x0); x1 = R(x1) + (nx > 1 ? lap : 0); // while strips move they overlap by one pixel, and by three as they land, so no joint can show
        const cut = (off) => { const top = R(y0 + off), low = R(y1 + off) + (ny > 1 ? lap : 0); if (low > 0 && top < H && x1 > 0 && x0 < W) g.drawImage(art[ink], a.src * bw / 18, j * bh / ny, a.size * bw / 18, bh / ny, x0, top, x1 - x0, low - top); };
        const lift = -mod(a.up, 1) * H; cut(lift); if (lift) cut(lift + H); // a letter that climbs out at the top comes back in at the bottom
      }
      g.restore();
    } };
  },
};

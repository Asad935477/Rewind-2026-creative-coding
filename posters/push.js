import { INK, box, fill, snap, clamp, mix, mod } from '../kit.js';
// Black PUSH and white PUSH fight for the same rows, which are called lanes here. In every lane one word owns the room, the other
// breaks in, shoves, gets shoved back, and has squeezed the first one out by beat 6. Next to each other, two lanes never have the
// same winner. Once per phrase of eight beats one letter shoves so hard that it breaks through all the lanes.

const WORD = [...'PUSH'], COLOR = [INK.black, INK.white];
// Science Gothic has a real width axis, so a wide letter is drawn wide, not only stretched. These are its nine cuts.
const CUTS = ['ultra-condensed', 'extra-condensed', 'condensed', 'semi-condensed', 'normal', 'semi-expanded', 'expanded', 'extra-expanded', 'ultra-expanded'].map((c) => `900 ${c} $ "Science Gothic"`);
// Per lane, beat by beat: how much of the lane the coming winner holds (1 = it has won), and how thick the lane is.
const SHARE = [[0.8, 0.26, 0.64, 0.25, 0.32, 0.7, 1, 1], [0.42, 0.66, 0.32, 0.64, 0.68, 0.37, 1, 1], [0.7, 0.35, 0.75, 0.25, 0.4, 0.66, 1, 1]];
const THICK = [[1.1, 1.3, 0.9, 1.2, 0.8, 1.1, 1.7, 0.8], [1, 0.8, 1.2, 0.9, 1.2, 0.9, 1, 1.7], [0.9, 1, 1, 0.8, 1.1, 1, 0.8, 0.9]];
const DOOR = [2, 3, 1, 2, 4, 1, 3, 0]; // where the other word breaks in: before letter 0, 1, 2, 3 or after the last (4)
// Closest to the contact is index 0. The one who shoves bulges there; the one who is shoved is crushed there first.
const BULGE = [1.5, 1.15, 0.85, 0.7], CRUSH = [0.4, 0.8, 1.2, 1.6];

let shapes; // width / height of every letter in every cut, measured once
const cutFor = (i, ratio) => {
  shapes ??= WORD.map((l) => CUTS.map((f) => { const b = box(l, f); return b.w / b.h; }));
  let best = 0; shapes[i].forEach((r, c) => { if (Math.abs(Math.log(r / ratio)) < Math.abs(Math.log(shapes[i][best] / ratio))) best = c; }); return CUTS[best];
};
const four = (ink, w) => WORD.map((_, i) => ({ i, ink, w, v: 0, dead: false }));
const spring = (o, to, dt) => { for (let k = 0; k < 3; k++) { o.v += ((to - o.w) * 1150 - o.v * 40) * dt / 3; o.w += o.v * dt / 3; } o.w = Math.max(0, o.w); };
// The other word breaks in at this door. Whatever was left of it elsewhere in the lane is squeezed to nothing.
function breakIn(l, ink, door) {
  l.letters.forEach((o) => { if (o.ink === ink) o.dead = true; });
  if (!l.letters.some((o) => !o.dead)) l.letters = four(1 - ink, 1);
  const own = l.letters.filter((o) => !o.dead), at = door < own.length ? l.letters.indexOf(own[door]) : l.letters.indexOf(own.at(-1)) + 1;
  l.letters.splice(at, 0, ...four(ink, 0));
}
// d = steps from the nearest contact between black and white.
function contacts(l) {
  l.live = l.letters.filter((o) => !o.dead); const n = l.live.length;
  l.live.forEach((o, i) => { o.d = 3; for (let k = 1; k < 4; k++) if ((l.live[i - k] && l.live[i - k].ink !== o.ink) || (i + k < n && l.live[i + k].ink !== o.ink)) { o.d = k - 1; break; } });
}

export default {
  id: 'push', date: '2026-06-06', title: 'Push', ground: 'tomato', ink: 'black',
  rule: 'A black PUSH and a white PUSH shove each other across the same rows. Once in every eight beats one letter shoves so hard that it breaks through all the rows.',
  play: 'Point at a letter and it shoves the others. Click next to it and the other word breaks in.', touch: 'Hold a letter to make it shove. Tap next to it and the other word breaks in.',
  font: '900 expanded $ "Science Gothic"',
  fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Science+Gothic:wdth,wght@50..200,900&text=PUSHADKNLY&display=block', load: '900 100px "Science Gothic"', text: 'PUSH' }],
  create() {
    let lanes, hits = null, aim = null, px = -1, py = -1, phrase = null, punched = null, giant = null, posed = '';
    const reset = () => { lanes = [0, 1, 2].map((n) => ({ n, letters: [], live: [], w: 0, v: 0, hit: -9 })); phrase = punched = giant = null; }; reset();
    // One letter shoves with everything it has. The other lanes will part in front of it.
    const shove = (l, o, beat) => { giant = { l, o, beat }; lanes.forEach((x) => { x.split = null; }); };

    function move(beat, dt, count, down) {
      const p = mod(beat, 8), now = Math.floor(beat / 8);
      if (now !== phrase) { phrase = now; for (const l of lanes) { l.hero = mod(now + l.n + 1, 2); breakIn(l, l.hero, DOOR[mod(now + l.n * 3, 8)]); } } // hero = the ink that will win this lane
      if (p >= 3.5 && p < 4 && punched !== now) { // the punch off the beat: white and black take turns, and so do the lanes
        punched = now; const l = lanes[count > 1 ? mod(now, 2) : 0], ink = lanes[0].hero; contacts(l);
        const near = l.live.filter((o) => o.ink === ink && o.d === 0); if (near.length) shove(l, near[mod(now >> 1, near.length)], beat);
      }
      const t = giant ? beat - giant.beat : 9; if (t > 1 || t < 0 || giant.o.dead) giant = null;
      for (const l of lanes) {
        spring(l, l.n < count ? THICK[l.n][Math.floor(p)] * (aim?.l === l ? 1.5 : 1) : 0, dt); contacts(l);
        const total = [0, 0], big = giant?.l === l && t < 0.5 ? giant.o : null;
        for (const o of l.live) {
          const q = clamp(p - o.d * 0.07, 0, 7.99); // a shove needs time to pass through the word
          let sh = SHARE[l.n][Math.floor(q)]; if (o.ink !== l.hero) sh = 1 - sh;
          if (beat - l.hit < 1) { const much = p < 6 ? 0.8 : 0.5; sh = o.ink === l.guest ? much : 1 - much; } // you clicked: one strong beat for the other word
          if (count === 1) sh = clamp(sh, 0.23, 0.77);                                            // only one lane: the loser is crushed, but it stays in the room
          const turn = Math.floor((p - 6) * 2), flex = p >= 6 && o.ink === l.hero;                // it won: P, U, S, H each flex once, on half beats
          o.sh = big ? (o.ink === big.ink ? 0.68 : 0.32) : sh; o.to = big && o.ink === big.ink ? (o === big ? 0.76 : 0.08) : flex ? ((l.n % 2 ? 3 - turn : turn) === o.i ? 0.52 : 0.16) : (sh > 0.5 ? BULGE : CRUSH)[o.d];
          total[o.ink] += o.to;
        }
        for (const o of l.live) { o.want = o.to / total[o.ink] * o.sh + (aim?.o === o ? (down ? 1.1 : 0.4) : 0); spring(o, o.want, dt); } // your letter shoves too
        for (const o of l.letters) if (o.dead) spring(o, 0, dt);
        l.letters = l.letters.filter((o) => !o.dead || o.w > 0.004);
      }
    }

    return { draw(g, w, h, s) {
      g.fillStyle = INK.tomato; g.fillRect(0, 0, w, h);
      const down = w / h < 0.8, long = down ? h : w, thick = down ? w : h;          // tall cells push up and down, others left and right
      const count = clamp(Math.round(thick / long / 0.28), 1, 3), gap = clamp(Math.min(w, h) * 0.014, 1.5, 9);
      const along = (down ? s.y : s.x) * long, across = (down ? s.x : s.y) * thick, clicked = hits !== null && s.hits > hits && s.over; hits = s.hits;
      const moved = s.over && Math.abs(s.x - px) + Math.abs(s.y - py) > 0.002; px = s.x; py = s.y; if (!s.over || aim?.o.dead) aim = null;

      // 1. Move everything. The still frame is the real fight, played up to the punch.
      let beat = s.beat;
      if (s.still) { beat = 3.9; if (posed !== count + '|' + down) { posed = count + '|' + down; reset(); for (let b = 0; b < beat; b += 0.03) move(b, 1 / 60, count, false); } }
      else move(beat, Math.min(s.dt, 0.05), count, s.down);

      // 2. Lay out every lane. Between black and white a slot opens just before a shove, then the hit closes it.
      const p = mod(beat, 8), u = p >= 3 && p < 4 ? (p * 2) % 1 : p % 1, slot = p >= 6 || s.still ? 0 : u > 0.68 ? snap((u - 0.68) / 0.24) : 1 - snap(u / 0.1), wide = slot * long * 0.05;
      const shown = lanes.filter((l) => l.w > 0.01), all = shown.reduce((a, l) => a + l.w, 0) || 1; let y = gap / 2;
      for (const l of shown) {
        l.y = y; l.h = (thick - gap) * l.w / all; y += l.h; let gaps = 0, sum = 0, last = null;
        for (const o of l.letters) { sum += o.w; o.gap = !o.dead && last && last.ink !== o.ink ? 1 : 0; gaps += o.gap; if (!o.dead) last = o; }
        let x = gap / 2; const free = long - gap - wide * gaps;
        for (const o of l.letters) { x += o.gap * wide; o.x = x; x += o.size = free * o.w / (sum || 1); }
      }
      // 3. The big shove: the letter grows through all lanes, and there the other letters are squeezed aside.
      const t = giant ? beat - giant.beat : 9, e = t < 0.5 ? snap((t - 0.03) / 0.24) : 1 - snap((t - 0.5) / 0.18), room = t < 0.6 ? snap(t / 0.1) : 1 - snap((t - 0.6) / 0.22); // the room opens first and closes last, so letters never lie on each other
      const hero = giant && t < 0.9 && giant.l.w > 0.01 ? giant.o : null;
      // Where will it stand when it has arrived? 0 = everybody else is on its right, 1 = everybody else is on its left.
      if (hero && giant.side === undefined) { let left = 0, right = 0, seen = false; for (const o of giant.l.live) if (o === hero) seen = true; else if (seen) right += o.want; else left += o.want; giant.side = left / (left + right || 1); }
      if (hero) for (const l of shown) if (l !== giant.l) {
        const end = long - gap / 2, first = giant.side < 0.08, final = giant.side > 0.92, a = first ? gap / 2 : hero.x, b = final ? end : hero.x + hero.size, best = mix(gap / 2, end, giant.side);
        if (!l.split || !l.letters.includes(l.split)) l.split = l.letters.reduce((m, o) => Math.abs(o.x - best) < Math.abs(m.x - best) ? o : m); // the first letter that goes to the right
        const k = first ? 0 : final ? l.letters.length : clamp(l.letters.indexOf(l.split), 1, l.letters.length - 1), cut = l.letters[k]?.x ?? end, from = mix(cut, a, room), to = mix(cut, b, room);
        l.letters.forEach((o, i) => { const right = i >= k, f = right ? (end - to) / Math.max(1, end - cut) : (from - gap / 2) / Math.max(1, cut - gap / 2); o.x = right ? to + (o.x - cut) * f : gap / 2 + (o.x - gap / 2) * f; o.size *= f; });
      }

      // 4. Draw. The one that shoves comes last.
      const letter = (o, top, tall) => {
        const pad = Math.min(gap, o.size * 0.3), a = o.size - pad, m = Math.min(gap, tall * 0.3), b = tall - m; if (a < 0.6 || b < 1) return;
        g.fillStyle = COLOR[o.ink];
        if (down) fill(g, WORD[o.i], cutFor(o.i, b / a), top + m / 2, o.x + pad / 2, b, a); else fill(g, WORD[o.i], cutFor(o.i, a / b), o.x + pad / 2, top + m / 2, a, b);
      };
      for (const l of shown) for (const o of l.letters) if (o !== hero) letter(o, l.y, l.h);
      if (hero) { const top = mix(giant.l.y, gap / 2, e); letter(hero, top, mix(giant.l.y + giant.l.h, thick - gap / 2, e) - top); }

      // 5. Your hand. It aims only when it moves, or letters would steal the aim as they pass under it.
      if (s.over && (moved || clicked)) {
        const inside = (o) => along >= o.x && along < o.x + o.size, l = hero && inside(hero) ? giant.l : shown.find((q) => across >= q.y && across < q.y + q.h), o = hero && inside(hero) ? hero : l?.letters.find((q) => !q.dead && inside(q));
        if (o && moved) aim = { l, o };
        if (o && clicked) { // the other word breaks in beside this letter, on the side you clicked, and its first letter breaks through
          const after = along > o.x + o.size / 2, own = l.letters.filter((q) => !q.dead && q.ink === o.ink); l.guest = 1 - o.ink; l.hit = beat; aim = null;
          breakIn(l, l.guest, own.indexOf(o) + (after ? 1 : 0)); contacts(l); const born = l.live.filter((q) => q.ink === l.guest); shove(l, born[after ? 0 : 3], beat);
        }
      }
    } };
  },
};

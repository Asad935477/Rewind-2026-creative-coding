import { INK, fill, clamp, mix, mod } from '../kit.js';
// A dance rehearsal. Four white letters know the steps. The red one does not, so they all go again.
const FONT = '400 $ "Boxing"', WORD = [...'AGAIN'];
// One pose: h = how tall (1 fills the row), lift = how far off the floor, lean = -1 left to 1 right, flip = 1 on its feet, -1 on its head,
// w = share of the width, span = 1 stretches a letter under (or over) all the others.
const STAND = { h: 1, lift: 0, lean: 0, flip: 1, w: 1, span: 0 }, but = (change) => ({ ...STAND, ...change });
const LEFT = but({ lean: -1 }), RIGHT = but({ lean: 1 }), HEAD = but({ flip: -1 }), UP = but({ h: 0.49, lift: 0.51 }), LOW = but({ h: 0.49 });
// The steps: [beat, pose]. TEAM is the four who get it right, ODD is the one who does not.
const TEAM = [[0, STAND], [1, but({ h: 0.3 })], [2, STAND], [3, LEFT], [4, RIGHT], [4.75, but({ h: 0.7 })], [5, UP], [6, LOW], [7, HEAD], [8, STAND],
  [9, LEFT], [9.5, RIGHT], [10, HEAD], [11, STAND], [11.75, but({ h: 0.6 })], [12, but({ h: 0.76, lift: 0.24 })], [12.5, but({ h: 0.6 })], [13, STAND], [14, but({ h: 0.17 })], [15.25, but({ h: 0.93 })]];
const ODD = [[0, STAND], [0.75, but({ h: 0.9 })], [1, but({ w: 6 })], [2, but({ h: 0.3, w: 1.8 })], [3, but({ lean: 1, w: 1.5 })], [4.25, but({ lean: -1, w: 1.5 })], [5, but({ h: 0.49, span: 1 })], [6, but({ h: 0.49, lift: 0.51, span: 1 })], [7, but({ w: 1.8 })], [8, but({ flip: -1, w: 1.8 })],
  [8.75, STAND], [9, LEFT], [9.5, RIGHT], [10, HEAD], [11, STAND], // second time it gets everything right
  [11.75, but({ w: 3 })], [12.12, but({ h: 0.23, span: 1 })], [12.5, but({ h: 0.39, lift: 0.61, span: 1 })], [13, STAND], // until the hop, which it does half a beat late: under them when they are up, over them when they are down
  [13.75, but({ h: 0.8 })], [14, but({ h: 0.81, lift: 0.19, span: 1 })], [15.25, but({ h: 0.06, lift: 0.94, span: 1 })]]; // so it climbs on top of the others, and they throw it at the ceiling
const TURN = [4, 1, 3, 0, 2], LONG = 16; // whose turn it is to be the odd one out

const at = (steps, t) => { let pose = steps[0][1]; for (const [b, p] of steps) if (b <= t) pose = p; return pose; };

export default {
  id: 'again', date: '2026-09-13', title: 'Again', ground: 'forest', ink: 'white', font: FONT,
  rule: 'Five letters rehearse one dance: four are always together, and the red one does the wrong step at the wrong time.',
  play: 'Move up and down to set how tall they stand. Click a letter to make it the clumsy one.', touch: 'Drag up and down to stretch them. Tap a letter to make it the clumsy one.',
  fonts: [{ css: 'https://api.fontshare.com/v2/css?f[]=boxing@400&display=swap', load: '400 100px "Boxing"', text: 'AGIN' }],
  create() {
    const now = WORD.map(() => ({ ...STAND })), speed = WORD.map(() => ({ h: 0, lift: 0, lean: 0, flip: 0, w: 0, span: 0 })), spot = WORD.map(() => ({ x: 0, y: 0 }));
    let hits = -1, picked = -1;
    return { draw(g, w, h, s) {
      const beat = s.still ? 5.9 : s.beat; let odd = TURN[mod(Math.floor(beat / LONG), 5)], team = at(TEAM, mod(beat, LONG)), solo = at(ODD, mod(beat, LONG));
      if (s.over) { // the team stands exactly as tall as the pointer says, and the odd one is squeezed into whatever is left above
        if (hits >= 0 && s.hits !== hits) { let best = 9; const old = odd; spot.forEach((p, i) => { const d = Math.hypot(p.x - s.x, p.y - s.y); if (i !== (picked < 0 ? old : picked) && d < best) { best = d; odd = i; } }); picked = odd; }
        if (picked >= 0) odd = picked; const n = Math.floor(beat), dip = mod(beat, 1) < 0.25 ? 0.12 : 0, tall = clamp(1 - s.y - dip, 0.1, 0.9), lean = clamp((s.x - 0.5) * 1.6, -0.8, 0.8);
        team = but({ h: tall, lean, flip: s.down ? -1 : 1 }); solo = but({ h: 0.985 - tall, lift: 0.015 + tall, lean: -lean, span: 1, flip: n % 2 ? -1 : 1 }); // it also flips over on every second beat, for no reason
      } else picked = -1;
      hits = s.hits;
      now.forEach((me, i) => { const pose = i === odd ? solo : team; for (const k in me) { if (s.still) { me[k] = pose[k]; continue; } const dt = s.dt / 2; for (let n = 0; n < 2; n++) { speed[i][k] += ((pose[k] - me[k]) * 900 - speed[i][k] * 38) * dt; me[k] += speed[i][k] * dt; } } });

      g.fillStyle = INK.forest; g.fillRect(0, 0, w, h);
      const rows = w / h > 0.9 ? [[0, 5]] : w / h > 0.3 ? [[0, 3], [3, 5]] : [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]], gap = Math.max(1.5, Math.min(w, h) * 0.014);
      // In a narrow cell the word breaks into rows. A row where everybody does the same step gives its spare height to the row with the odd one in it.
      const mixed = rows.map(([a, b]) => b - a > 1 && odd >= a && odd < b), need = rows.map(([a], r) => (rows.length < 2 ? 1 : mixed[r] ? 1.25 : 0.25 + clamp(now[a].h))), all = need.reduce((a, b) => a + b), H = h - gap * (rows.length + 1);
      const wide = (i) => Math.max(0.02, now[i].w * (1 - now[i].span)); let top = gap;
      rows.forEach(([a, b], r) => {
        const high = H * need[r] / all, count = b - a, reach = Math.min((w / count) * 0.9, high * 0.5); let share = 0, tilt = 0;
        for (let i = a; i < b; i++) { share += wide(i); tilt = Math.max(tilt, Math.abs(now[i].lean)); }
        const edge = gap + tilt * reach / 2, W = w - edge * 2 - gap * (count - 1);
        for (let pass = 0; pass < 2; pass++) { let x = edge; for (let i = a; i < b; i++) { // the odd one is drawn last, on top
          const me = now[i], cw = W * wide(i) / share;
          if ((i === odd) === (pass === 1)) {
            const own = mixed[r] || rows.length < 2, size = own ? clamp(me.h, 0.04, 1) : clamp(0.4 + me.h * 1.2), lift = own ? clamp(me.lift, 0, 1 - size) : 0, span = clamp(me.span), left = mix(x, edge, span), bw = mix(cw, w - edge * 2, span);
            const tall = high * size, mid = top + high - tall / 2 - lift * high; spot[i].x = (left + bw / 2) / w; spot[i].y = mid / h;
            g.save(); g.translate(left + bw / 2, mid); g.transform(1, 0, -me.lean * reach / high, 1, 0, 0); g.scale(1, (me.flip < 0 ? -1 : 1) * clamp(Math.abs(me.flip), 0.35, 1));
            g.fillStyle = i === odd ? INK.tomato : INK.white; fill(g, WORD[i], FONT, -bw / 2, -tall / 2, bw, tall); g.restore();
          }
          x += cw + gap; } }
        top += high + gap;
      });
    } };
  },
};

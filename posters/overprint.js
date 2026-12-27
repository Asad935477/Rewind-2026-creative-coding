import { INK, box, fill, snap, back, mix, mod, clamp } from '../kit.js';
// Three printing plates, one ink each. The word is hidden: the blue and the tomato plate hold the letters glued to blocks of background,
// and the pink plate holds only blocks with the letters bitten out. Where blue lands on tomato the paper turns black, and that is the word.
const FONT = '400 $ "Gravitas One"', WORD = 'OVERPRINT';
// Ink takes light away from white paper. So the sheet is drawn as a negative: black paper, and every ink ADDS the light it will take away. At the end one
// 'difference' fill turns the whole cell round. Adding is the cheapest mixing a graphics card knows; 'multiply' for every letter was much slower.
const negative = (hex) => '#' + (0xffffff - parseInt(hex.slice(1), 16)).toString(16).padStart(6, '0'), INKS = [INK.pink, INK.blue, INK.tomato].map(negative);

// Who prints the background of each letter: two blocks per tile, split across (1) or down (0) at a given point, as plate numbers 0 1 2.
const TILES = [[0, .5, 0, 2], [1, .5, 1, 0], [0, .36, 0, 1], [1, .3, 0, 2], [0, .62, 1, 0], [1, .5, 2, 0], [0, .5, 0, 2], [1, .5, 0, 1], [0, .5, 2, 0]]; // pink gets the most, so the sheet stays bright
// Every phrase of 16 beats the blocks are dealt out again: they move two letters on, turn upside down, and blue and tomato trade places. The same lock comes back after 36 phrases.
const other = [0, 2, 1], sheets = new Map();
function sheet(turn) {
  turn = mod(turn, 36); if (!sheets.has(turn)) sheets.set(turn, TILES.map((_, k) => { const [across, at, one, two] = TILES[(k + turn * 2) % 9], a = turn % 2 ? other[one] : one, b = turn % 2 ? other[two] : two; return turn % 4 > 1 ? [across, 1 - at, b, a] : [across, at, a, b]; }));
  return sheets.get(turn);
}

// Drawing a letter from its outline is slow, stamping a picture of it is fast. All nine letters are painted once per ink into one picture, and small letters are
// stamped from it. A letter bigger than its stamp is still drawn from the typeface, so it is always sharp.
const SW = 300, SH = 440, stampKey = () => document.fonts.check(FONT.replace('$', '100px'), WORD); let stamps = null, stampsReal = false;
function stampSheet() {
  if (stamps && (stampsReal || !stampKey())) return stamps; stampsReal = stampKey();
  const c = new OffscreenCanvas(9 * (SW + 8), 3 * (SH + 8)), g = c.getContext('2d');
  ['#000', INKS[1], INKS[2]].forEach((ink, p) => { g.fillStyle = ink; [...WORD].forEach((l, k) => fill(g, l, FONT, k * (SW + 8), p * (SH + 8), SW, SH)); });
  return (stamps = c.transferToImageBitmap());
}

// The score, 16 beats: [beat, pink, blue, tomato]. A plate is [columns slipped, rows slipped, zoom, letter it zooms in on]. OFF = not printed.
const O = [0, 0, 1, 0], OFF = [0, 0, 0, 0], big = (letter, zoom = 3) => [0, 0, zoom, letter];
const SCORE = [
  [0, [1, 0, 1, 0], O, O], [1, [2, 0, 1, 0], O, O], [2, O, O, OFF], [3, O, OFF, O], [3.5, O, big(0), O], [4, O, O, O], [5, [-1, 0, 1, 0], O, O], // pink cannot sit still, then single plates, then the lock
  [6, O, big(1), O], [7, big(8), big(1), big(2)], [8, big(2), big(6), big(1)], [9, big(1), big(6), big(5)], [10, big(5), big(5), big(5)], [11, O, O, big(5)], [11.5, O, O, O], // giants: at 10 all three find the same letter
  [13, O, OFF, OFF], [14, O, O, OFF], [15, O, O, O], // a clean sheet: pink drops and stays alone for a whole beat, then blue drops on it, then tomato
];
const DROP = .3; // how much of a beat a plate falls before it hits the paper

const touch = matchMedia('(hover: none)').matches; // a tap ends by itself, so on a phone every one of them blows something up
export default {
  id: 'overprint', date: '2026-10-25', title: 'Overprint', ground: 'white', ink: 'blue',
  rule: 'Three plates slip and blow up out of register, and the word turns black only where blue and tomato land on each other.',
  play: 'Move to pull the colors apart, and line them up again in the middle. Click to blow one up.', touch: 'Drag the colors apart, and line them up again. Tap to blow one up.',
  font: FONT, fonts: [{ css: 'https://fonts.googleapis.com/css2?family=Gravitas+One&display=block', load: '400 100px "Gravitas One"', text: WORD }],
  create() {
    let hand = 0, px = 0, py = 0; const zooms = [1, 1, 1];
    return { draw(g, w, h, s) {
      const a = w / h, rows = a > 3.6 ? [9] : a > .95 ? [4, 5] : a > .42 ? [3, 3, 3] : [1, 1, 1, 1, 1, 1, 1, 1, 1];
      const beat = s.still ? 4.99 : mod(s.beat, 16); let n = SCORE.length - 1; while (SCORE[n][0] > beat) n--;
      const to = SCORE[n], from = SCORE[mod(n - 1, SCORE.length)], room = Math.min(.6, (SCORE[n + 1]?.[0] ?? 16) - to[0]), t = clamp((beat - to[0]) / room), v = back(snap(t, 3), 1.2);
      const blocks = sheet(s.still ? 0 : Math.floor((s.beat + 3) / 16)); // new blocks arrive with the clean sheet, on beat 13

      // The pointer holds the tomato plate and pushes blue the other way, up to a third of the cell apart. Near the middle they click into register.
      const ease = 1 - Math.exp(-s.dt * 16), pull = (d) => Math.sign(d) * Math.max(0, Math.abs(d) - .06); hand += ((s.over ? 1 : 0) - hand) * ease; if (hand < .004) hand = 0;
      if (s.over) { px += (pull(s.x - .5) - px) * ease; py += (pull(s.y - .5) - py) * ease; }

      // From here on one unit is one real screen pixel, so every block sits exactly on the pixel grid and stays sharp.
      const m = g.getTransform(), W = Math.round(w * m.a), H = Math.round(h * m.d), ox = Math.round(m.e), oy = Math.round(m.f), th = H / rows.length;
      const middle = (k) => { let r = 0; while (k >= rows[r]) k -= rows[r++]; return [(k + .5) / rows[r], (r + .5) / rows.length]; }; // the centre of letter k on the paper
      const falling = (p) => to[0] === 13 ? p === 0 : !from[p + 1][2] && to[p + 1][2], hit = (beat - to[0]) - DROP, thud = to[0] >= 13 && hit > 0 ? .035 * (1 - snap(hit / .4, 3)) : 0; // thud: the whole sheet jumps when a plate lands on it
      const tap = hand * (1 - snap(mod(s.beat, 1) / .7, 3)), beatNo = Math.floor(s.beat); // under a resting hand one plate still knocks on every beat

      g.save(); g.setTransform(1, 0, 0, 1, ox, oy); g.imageSmoothingQuality = 'medium'; const art = stampSheet();
      g.fillStyle = '#000'; g.fillRect(-1, -1, W + 2, H + 2); // white paper, as a negative
      INKS.forEach((ink, p) => {
        const A = from[p + 1], B = to[p + 1]; if (!B[2] && hand < .5) return; // this plate is lifted off
        // Where is this plate? Slipped by X columns and Y rows, and zoomed z times on the point cx, cy.
        const own = s.over && (touch && s.hits ? (s.hits - 1) % 3 + 1 : s.hits % 4) > 2 - p ? 3 : 1; zooms[p] += (own - zooms[p]) * ease;
        const fall = falling(p) ? 1 + .6 * (1 - Math.pow(clamp((beat - to[0]) / DROP), 2.5)) : 1, z = mix(Math.max(1, A[2] && B[2] ? mix(A[2], B[2], v) : 1) * fall * (1 + thud), zooms[p] * (1 + (mod(beatNo, 3) === p ? tap * .12 : 0)), hand);
        const l1 = middle(B[2] > 1 ? B[3] : A[3]), l0 = middle(A[2] > 1 ? A[3] : B[3]), way = [0, -1, 1][p], near = (c) => clamp(c, .5 / Math.max(1, z), 1 - .5 / Math.max(1, z)); // near: never zoom past the edge of the plate
        const cx = near(mix(falling(p) ? .5 : mix(l0[0], l1[0], v), px + .5, hand)), cy = near(mix(falling(p) ? .5 : mix(l0[1], l1[1], v), py + .5, hand));
        const X = mix(A[2] ? A[0] : B[0], B[0], v) * (1 - hand), hx = px * way * .4 * hand, hy = (p ? py * way : px) * .4 * hand;

        // Print the blocks of this plate first. Its letters wait in a list.
        const L = Math.round((.5 - cx * z) * W), T = Math.round((.5 - cy * z) * H), spots = (at, size, all) => (at + size > all + 1 ? [at, at - all] : [at]), letters = []; // spots: a tile cut by the edge comes back in on the other side
        g.fillStyle = ink; g.globalCompositeOperation = p ? 'lighter' : 'source-over'; let k = 0; // pink is always the first ink on the paper, so it needs no mixing
        rows.forEach((per, r) => { const tw = W / per;
          for (let i = 0; i < per; i++, k++) for (const x of spots(mod((i + X * (r % 2 ? -1 : 1)) * tw + hx * W + .01, W), tw, W)) for (const y of spots(mod(r * th + hy * H + .01, H), th, H)) {
            const x0 = Math.round(x * z) + L, y0 = Math.round(y * z) + T, x1 = Math.round((x + tw) * z) + L, y1 = Math.round((y + th) * z) + T; if (x1 <= 0 || y1 <= 0 || x0 >= W || y0 >= H) continue;
            const [across, at, one, two] = blocks[k], c = across ? x0 + Math.round((x1 - x0) * at) : y0 + Math.round((y1 - y0) * at);
            const first = across ? [x0, y0, c - x0, y1 - y0] : [x0, y0, x1 - x0, c - y0], second = across ? [c, y0, x1 - c, y1 - y0] : [x0, c, x1 - x0, y1 - c];
            if (one === p) g.fillRect(...first); if (two === p) g.fillRect(...second);
            if (p === 0 ? one === 0 || two === 0 : one !== p || two !== p) letters.push([k, x0, y0, x1 - x0, y1 - y0, p && one === p ? second : p && two === p ? first : [x0, y0, x1 - x0, y1 - y0]]);
          } });
        if (!p) { g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; } // the letters of the pink plate are simply paper again
        for (const [k, x, y, lw, lh, [fx, fy, fw, fh]] of letters) { // f: the free part of the tile. The same ink must not land twice, so a letter is only printed beside its own block
          if (fw < 1 || fh < 1) continue;
          if (lw <= SW * 1.15 && lh <= SH * 1.15) { g.drawImage(art, k * (SW + 8) + (fx - x) / lw * SW, p * (SH + 8) + (fy - y) / lh * SH, fw / lw * SW, fh / lh * SH, fx, fy, fw, fh); continue; }
          g.save(); g.beginPath(); g.rect(fx, fy, fw, fh); g.clip(); fill(g, WORD[k], FONT, x, y, lw, lh); g.restore();
        }
      });
      g.globalCompositeOperation = 'difference'; g.fillStyle = INK.white; g.fillRect(-1, -1, W + 2, H + 2); // the negative becomes the print
      g.restore();
    } };
  },
};

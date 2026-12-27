import story from '../about.js';
import { INK, fill, snap, rand, mod } from '../kit.js';
import { cut as own } from '../letters.js';
// My name in its own letters. On every beat one of them is pushed out by the same letter in another poster's typeface, and three beats later it is back.
// On every eighth beat the name is clean again. That one moment is what makes the mix look meant.
const LETTERS = [...'ASADKHAN'], ORDER = [4, 1, 6, 3, 0, 7, 2, 5];
let faces = ['900 $ sans-serif'];
export const useFaces = (list) => { faces = list; };
const face = (i, b) => { const at = mod(b, 8), turn = ORDER.indexOf(i) * 0.6; return at === 0 || at - 1 < turn || at - 1 >= turn + 3 ? -1 : mod(Math.floor(b / 8) + 1 + i * 3 + Math.floor(rand(Math.floor(b / 8) + i) * 4), faces.length); }; // -1: my own
const put = (g, ch, f, x, y, w, h) => f < 0 ? own(g, ch, x, y, w, h) : fill(g, ch, faces[f], x, y, w, h);
export default {
  id: 'name', story, title: 'Asad Khan', ground: 'white', ink: 'black', fonts: [], font: '', face: '',
  create() {
    return { draw(g, w, h, s) {
      g.fillStyle = INK.white; g.fillRect(0, 0, w, h); g.fillStyle = INK.black;
      const rows = w / h > 3.4 ? 1 : w / h < 0.36 ? 8 : w / h < 0.95 ? 4 : 2, per = 8 / rows, b = Math.floor(s.beat), p = s.still ? 1 : snap((s.beat - b) / 0.4, 8);
      const gap = Math.max(2, Math.min(w, h) * 0.022), cw = (w - gap * (per + 1)) / per, ch = (h - gap * (rows + 1)) / rows;
      for (let i = 0; i < 8; i++) {
        const c = i % per, r = Math.floor(i / per), x = gap + c * (cw + gap), y = gap + r * (ch + gap), a = face(i, b - 1), z = face(i, b), over = s.over && Math.floor(s.x * per) === c && Math.floor(s.y * rows) === r;
        if (over) { const f = mod(z + 1 + Math.floor(s.beat * 4), faces.length); put(g, LETTERS[i], f, x, y, cw, ch); continue; } // under the pointer: every typeface, four a beat
        if (a === z || p > 0.995) { put(g, LETTERS[i], z, x, y, cw, ch); continue; }
        const cut = ch * (1 - p); put(g, LETTERS[i], a, x, y, cw, Math.max(0, cut - gap)); put(g, LETTERS[i], z, x, y + cut, cw, ch - cut);
      }
    } };
  },
};

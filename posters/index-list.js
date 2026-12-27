import { INK, box, fill, mix, clamp } from '../kit.js';
// The only small type here: every word, set in which typeface, made on which day. The button in the corner lifts this list over the wall.
export const day = (d) => d ? new Date(d + 'T12:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
let list = [], rows = [], marked = -1; const TEXT = '500 $ "Special Gothic"';
export const useWall = (posters) => { list = posters.map((p, i) => ({ p, i, face: p.font.match(/"(.+?)"/)?.[1] ?? '' })).filter(({ p }) => p.font); };
const text = (g, t, font, size, x, y, max) => { g.font = font.replace('$', size + 'px'); g.letterSpacing = '0px'; if (max) while (t.length > 2 && g.measureText(t).width > max) t = t.slice(0, -2).trimEnd() + '…'; g.fillText(t, x, y); };
export const pick = (y) => rows.find((r) => y >= r.y && y < r.y + r.h)?.i ?? -1; // which poster is on this line
export const line = (i) => rows.find((r) => r.i === i); // and where is the line of a poster
export const mark = (i) => { marked = i; }; // the line the keyboard is on
export const beside = (i, by) => { const at = list.findIndex((e) => e.i === i); return list[at < 0 ? (by > 0 ? 0 : list.length - 1) : (at + by + list.length) % list.length].i; };
export default {
  id: 'index', title: 'All posters', ground: 'white', ink: 'black', font: '', face: 'Special Gothic', fonts: [],
  rule: 'A list of every poster. The arrow keys choose a line, Enter opens it.', play: 'Twelve words, twelve typefaces. Click one to open it.', touch: 'Twelve words, twelve typefaces. Tap one to open it.',
  create() {
    const grow = []; return { draw(g, w, h, s) {
      g.fillStyle = INK.white; g.fillRect(0, 0, w, h); if (!list.length) return; g.textBaseline = 'middle'; g.textAlign = 'left';
      const under = s.big && s.over ? pick(s.y * h) : -1, on = s.big ? (under >= 0 ? under : marked) : -1;
      list.forEach(({ i }, k) => { grow[k] = (grow[k] ?? 0) + ((i === on ? 1 : 0) - (grow[k] ?? 0)) * (s.still ? 1 : Math.min(1, s.dt * 14)); });
      const all = grow.reduce((a, v) => a + 1 + v * 3, 0), out = [], m = clamp(w * 0.014, 8, 20), wide = w > 600; let y = 0;
      list.forEach(({ p, i, face }, k) => {
        const rh = h * (1 + grow[k] * 3) / all, black = i === on, size = clamp(Math.min(rh * 0.42, w * 0.016 + 8, wide ? w * 0.0195 : 99), 11, 26), mid = y + rh / 2, b = m + size * 2, word = p.title.toUpperCase(), q = Math.min(rh * 0.42, 26), end = w - m - q * 2;
        g.fillStyle = black ? INK.black : INK.white; g.fillRect(0, y, w, Math.ceil(rh)); g.fillStyle = INK.black; if (!black) g.fillRect(0, Math.round(y), w, 1);
        g.fillStyle = black ? INK.white : INK.black; text(g, String(k + 1).padStart(2, '0'), TEXT, size, m, mid);
        const bx = box(word, p.font), T = rh * mix(0.56, 0.8, grow[k]), W = Math.min((wide ? w * 0.5 : end) - b - size, bx.w / bx.h * T * mix(1, 1.6, grow[k])); fill(g, word, p.font, b, mid - T / 2, W, T); // every word in its own typeface
        if (wide) { text(g, face, TEXT, size, w * 0.52, mid, w * 0.24); text(g, day(p.date), TEXT, size, w * 0.77, mid, end - w * 0.77 - 8); }
        g.fillStyle = INK[p.ground]; g.fillRect(end, mid - q / 2, q, q); g.fillStyle = INK[p.ink]; g.fillRect(end + q, mid - q / 2, q, q); g.strokeStyle = black ? INK.white : INK.black; g.lineWidth = 1; g.strokeRect(end + 0.5, mid - q / 2 + 0.5, q * 2 - 1, q - 1); // the two colors of the poster
        out[k] = { i, y, h: rh }; y += rh;
      }); g.fillStyle = INK.black; g.fillRect(0, h - 1, w, 1); if (s.big) rows = out;
    } };
  },
};

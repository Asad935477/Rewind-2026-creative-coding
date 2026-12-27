// The periodic table of what I work with. 35 of my tools land on a real element, with its real number and its real place.
// The rule is the one chemists use: a symbol starts with the first letter, and its letters come in the order of the name.
// The rest sit in the eighth row, which nobody has discovered yet. No element has a J, so JavaScript had to go there.
import { INK, clamp, fill, fit, snap, mod } from './kit.js';

export const KINDS = { code: ['Languages', 'tomato', 'black'], face: ['Interface', 'blue', 'white'], move: ['Motion and 3D', 'pink', 'black'], back: ['Server', 'forest', 'white'], data: ['Data', 'lime', 'black'], ship: ['Testing and shipping', 'black', 'white'] };
// number, symbol, tool, kind, the element, a note
export const TOOLS = [
  [1, 'H', 'HTML', 'code', 'Hydrogen', 'Comes first in both tables.'],
  [7, 'N', 'NestJS', 'back', 'Nitrogen', 'The backend at Modderstack.'],
  [8, 'O', 'OAuth 2.0', 'back', 'Oxygen', 'You only notice it when it is missing.'],
  [10, 'Ne', 'Next.js', 'face', 'Neon', 'At Modderstack, and all of InboxoPay.'],
  [14, 'Si', 'SQLite', 'data', 'Silicon', 'There is some of both in your phone.'],
  [15, 'P', 'Python', 'code', 'Phosphorus', 'The other one glows in the dark.'],
  [16, 'S', 'AWS S3', 'ship', 'Sulfur', 'The element burns blue. This one just keeps files.'],
  [18, 'Ar', 'ArangoDB', 'data', 'Argon', 'The database at Modderstack.'],
  [21, 'Sc', 'SCSS', 'code', 'Scandium', 'Variables, long before CSS had them.'],
  [23, 'V', 'Vercel', 'ship', 'Vanadium', 'The nail this wall hangs on.'],
  [30, 'Zn', 'Zustand', 'face', 'Zinc', 'Keeps steel from rusting. This one does it for state.'],
  [31, 'Ga', 'GSAP', 'move', 'Gallium', 'A metal that melts in your hand. Good easing feels like that.'],
  [33, 'As', 'AWS', 'ship', 'Arsenic', 'Small doses.'],
  [34, 'Se', 'Spline', 'move', 'Selenium', '3D for the impatient.'],
  [38, 'Sr', 'Stripe', 'back', 'Strontium', 'Makes fireworks red. This one takes the payment.'],
  [42, 'Mo', 'MongoDB', 'data', 'Molybdenum', 'Much easier to spell than the element.'],
  [44, 'Ru', 'React Query', 'face', 'Ruthenium', 'Ask once, remember the answer.'],
  [50, 'Sn', 'shadcn/ui', 'face', 'Tin', 'Comes in parts. You own what you build.'],
  [51, 'Sb', 'Supabase', 'data', 'Antimony', 'Postgres with the furniture already in.'],
  [55, 'Cs', 'CSS', 'code', 'Caesium', 'The metal explodes in water. The other one, in Safari.'],
  [57, 'La', 'LangChain', 'back', 'Lanthanum', 'One prompt after another.'],
  [59, 'Pr', 'Prisma', 'data', 'Praseodymium', 'Talks to the database so I can stay in TypeScript.'],
  [73, 'Ta', 'Tailwind CSS', 'face', 'Tantalum', 'All of the style, none of the file names.'],
  [74, 'W', 'WebGL', 'move', 'Tungsten', 'No metal melts later. My laptop fan disagrees.'],
  [75, 'Re', 'React', 'face', 'Rhenium', 'One of the rarest elements on earth. This one is everywhere.'],
  [84, 'Po', 'PostgreSQL', 'data', 'Polonium', 'The safe one of the two.'],
  [86, 'Rn', 'Render', 'ship', 'Radon', 'You cannot see it, but it is running.'],
  [88, 'Ra', 'REST APIs', 'back', 'Radium', 'It glows. This one just answers.'],
  [90, 'Th', 'Three.js', 'move', 'Thorium', 'Named after Thor. This one is named after a number.'],
  [91, 'Pa', 'Playwright', 'ship', 'Protactinium', 'Clicks through the web app so I know it works.'],
  [99, 'Es', 'Express.js', 'back', 'Einsteinium', 'Named after Einstein. Relatively simple.'],
  [102, 'No', 'Node.js', 'back', 'Nobelium', 'JavaScript, let out of the browser.'],
  [104, 'Rf', 'React Three Fiber', 'move', 'Rutherfordium', 'Three.js, written like React.'],
  [109, 'Mt', 'Maestro', 'ship', 'Meitnerium', 'Taps through the phone app so I know it works.'],
  [117, 'Ts', 'TypeScript', 'code', 'Tennessine', 'Gone within a second. So are the types, once it is built.'],
  [119, 'Js', 'JavaScript', 'code', 'Ununennium', 'No element has a J in it. So this one is still waiting.'],
  [120, 'Jw', 'JWT', 'back', 'Unbinilium', 'The other J.'],
  [121, 'Gl', 'GLSL', 'move', 'Unbiunium', 'A tiny program for every pixel.'],
  [122, 'My', 'MySQL', 'data', 'Unbibium', 'Tables. The other kind.'],
  [123, 'Oa', 'OpenAI API', 'back', 'Unbitrium', 'Answers everything, and some of it is right.'],
  [124, 'Gi', 'Git', 'ship', 'Unbiquadium', 'Remembers what I did, and when.'],
  [125, 'Dk', 'Docker', 'ship', 'Unbipentium', 'Works on my machine, and I can send you the machine.'],
  [126, 'Ec', 'AWS EC2', 'ship', 'Unbihexium', 'A computer, somewhere else.'],
].map(([no, sign, name, kind, element, note]) => ({ no, sign, name, kind, element, note, real: no < 119 }));

// Where a number sits: 18 columns, 7 rows, the two long rows below, and the row that does not exist yet
export function place(n) {
  if (n > 118) return [n - 119, 9]; if (n >= 57 && n <= 71) return [n - 55, 7]; if (n >= 89 && n <= 103) return [n - 87, 8];
  if (n === 1) return [0, 0]; if (n === 2) return [17, 0]; if (n <= 4) return [n - 3, 1]; if (n <= 10) return [n + 7, 1]; if (n <= 12) return [n - 11, 2]; if (n <= 18) return [n - 1, 2];
  if (n <= 36) return [n - 19, 3]; if (n <= 54) return [n - 37, 4]; if (n <= 56) return [n - 55, 5]; if (n <= 86) return [n - 69, 5]; if (n <= 88) return [n - 87, 6]; return [n - 101, 6];
}
const FONT = '700 $ "Special Gothic"', THIN = '500 $ "Special Gothic"', kinds = Object.keys(KINDS), used = new Map(TOOLS.map((t, i) => [t.no, i])), EMPTY = Array.from({ length: 118 }, (_, i) => i + 1).filter((n) => !used.has(n)), TOUR = TOOLS.map((_, i) => mod(i * 17 + 34, TOOLS.length)); // starts with TypeScript
const set = (g, font, size) => { g.font = font.replace('$', size + 'px'); g.letterSpacing = '0px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; };
const wide = (g, t, font) => { set(g, font, 100); return g.measureText(t).width / 100; };
function lines(g, t, font, size, max) { set(g, font, size); const out = ['']; for (const w of t.split(' ')) { const next = (out.at(-1) + ' ' + w).trim(); if (g.measureText(next).width > max && out.at(-1)) out.push(w); else out[out.length - 1] = next; } return out; }

export function table() {
  const cols = [], rows = [], names = TOOLS.map(() => 0); let on = false, card0 = false, big = [0, 0, 0, 0], hot = TOUR[0], old = hot, at = -9, kind = null, tour = 0, hits = 0, hold = -99, beat = 0, boxes = [], tags = [];
  const choose = (i, time) => { if (i === hot || i < 0) return; old = hot; hot = i; at = time; };
  const ease = (list, i, to, s) => { list[i] = s.still ? to : (list[i] ?? to) + (to - (list[i] ?? to)) * Math.min(1, s.dt * 14); };
  // the big one: symbol, name, element, note
  function card(g, i, x, y, w, h) {
    if (h < 3) return; const t = TOOLS[i], [label, paper, ink] = KINDS[t.kind], m = clamp(Math.min(w, h) * 0.07, 6, 22), side = Math.min(w * 0.36, h * 1.5), X = x + side + m * 1.6, W = w - side - m * 2.6;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = INK[paper]; g.fillRect(x, y, w, h); g.fillStyle = INK[ink]; fill(g, t.sign, FONT, x + m, y + m, side - m, h - 2 * m);
    const small = clamp(Math.min(h * 0.095, W * 0.05), 13, 24), size = clamp(Math.min(W / wide(g, t.name, FONT), h * 0.3), 14, 96); let Y = y + m + size * 0.74; set(g, FONT, size); g.fillText(t.name, X, Y); Y += small * 1.75;
    set(g, FONT, small); g.fillText(`${t.element}, ${t.no}`, X, Y); if (!t.real) { Y += small * 1.25; g.fillText('Not discovered yet', X, Y); } Y += small * 1.65; for (const l of lines(g, t.note, THIN, small, W)) { if (Y > y + h - m * 0.5) break; g.fillText(l, X, Y); Y += small * 1.25; }
    if (Y < y + h - m) { set(g, FONT, small); g.fillText(label, X, y + h - m); } g.restore();
  }
  const cell = (g, i, x, y, w, h, s) => {
    const t = TOOLS[i], flip = i === hot && Math.floor(s.beat) % 2 === 0 && !s.still, [, a, b] = KINDS[t.kind], off = kind && t.kind !== kind, [paper, ink] = off ? ['white', 'black'] : flip ? [b, a] : [a, b], m = clamp(Math.min(w, h) * 0.08, 3, 12), size = clamp(Math.min(w * 0.17, h * 0.17), 8, 20);
    g.fillStyle = INK[paper]; g.fillRect(x, y, w, h); if (paper === 'white') { g.strokeStyle = INK.black; g.lineWidth = 1; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); } g.fillStyle = INK[ink];
    if (w < 16 || h < 16) return; set(g, FONT, size); g.fillText(t.no, x + m, y + m + size * 0.72); names[i] ||= wide(g, t.name, FONT); const fits = Math.min(size, (w - 2 * m) / names[i]), named = fits >= 7.5; if (named) { set(g, FONT, fits); g.fillText(t.name, x + m, y + h - m); }
    const top = m + size, foot = named ? m + fits : m; if (h - top - foot > 5) fill(g, t.sign, FONT, x + m, y + top + 1, w - 2 * m, h - top - foot - 2);
  };
  return {
    get hot() { return TOOLS[hot]; }, get on() { return on; }, get card() { return card0; }, // on: the pointer is on a tool, card: on the big one
    find(name, time) { const i = TOOLS.findIndex((t) => t.name === name); if (i >= 0) { hold = beat; choose(i, time); } }, // for the list below the table
    draw(g, w, h, s) {
      beat = s.beat; const X = s.x * w, Y = s.y * h, inside = ([x, y, W, H]) => X >= x && X < x + W && Y >= y && Y < y + H, tapped = s.hits !== hits; hits = s.hits;
      if ((s.over || tapped) && s.x >= 0) { const i = boxes.findIndex((b) => b && inside(b)); on = i >= 0; card0 = inside(big); kind = tags.find((t) => inside(t.box))?.kind ?? null; if (i >= 0) { choose(i, s.time); hold = beat; } } else if (!s.over) { on = false; }
      const turn = Math.floor(beat / 8); if (turn !== tour) { tour = turn; if (!s.over && beat - hold > 12) choose(TOUR[mod(turn, TOUR.length)], s.time); }
      g.fillStyle = INK.white; g.fillRect(0, 0, w, h); const p = s.still ? 1 : snap((s.time - at) / 0.5, 6); boxes = []; tags = [];
      const show = (x, y, W, H) => { big = [x, y, W, H]; const cut = Math.round(H * (1 - p)); if (p < 1) card(g, old, x, y, W, cut); card(g, hot, x, y + cut, W, H - cut); };
      if (innerWidth / innerHeight < 0.85) { // a phone: the card on top, everything else packed below it by number
        const per = w < 560 ? 5 : 6, down = Math.ceil(TOOLS.length / per), top = Math.round(h * 0.25), hc = hot % per, hr = Math.floor(hot / per); show(0, 0, w, top);
        for (let i = 0; i < per; i++) ease(cols, i, i === hc ? 1.5 : 1, s); for (let i = 0; i < down; i++) ease(rows, i, i === hr ? 1.6 : 1, s); const ca = cols.slice(0, per).reduce((a, b) => a + b, 0), ra = rows.slice(0, down).reduce((a, b) => a + b, 0); let y = top;
        for (let r = 0; r < down; r++) { const y2 = y + (h - top) * rows[r] / ra; let x = 0; for (let c = 0; c < per; c++) { const x2 = x + w * cols[c] / ca, i = r * per + c; if (TOOLS[i]) { const b = [Math.round(x), Math.round(y), 0, 0]; b[2] = Math.round(x2) - b[0]; b[3] = Math.round(y2) - b[1]; boxes[i] = b; cell(g, i, ...b, s); } x = x2; } y = y2; } return;
      }
      const m = clamp(w * 0.008, 6, 16), gap = clamp(w * 0.0022, 1, 4), [hc, hr] = place(TOOLS[hot].no), xs = [m], ys = [m];
      for (let i = 0; i < 18; i++) ease(cols, i, i === hc ? 2.3 : 1, s); for (let i = 0; i < 10; i++) ease(rows, i, i === hr ? 2 : 1, s);
      const ca = cols.slice(0, 18).reduce((a, b) => a + b, 0), ra = rows.slice(0, 10).reduce((a, b) => a + b, 0) + 0.5; // half a row of air above the long rows
      for (let i = 0; i < 18; i++) xs.push(xs[i] + (w - 2 * m + gap) * cols[i] / ca); for (let i = 0; i < 10; i++) ys.push(ys[i] + (h - 2 * m + gap) * (rows[i] + (i === 6 ? 0.5 : 0)) / ra);
      const at2 = (c, r, c2 = c, r2 = r) => { const x = Math.round(xs[c]), y = Math.round(ys[r]), low = r2 === 6 ? (h - 2 * m + gap) * 0.5 / ra : 0; return [x, y, Math.round(xs[c2 + 1] - gap) - x, Math.round(ys[r2 + 1] - low - gap) - y]; };
      g.strokeStyle = INK.black; g.lineWidth = 1; g.fillStyle = INK.black; for (const n of EMPTY) { const [x, y, W, H] = at2(...place(n)); g.strokeRect(x + 0.5, y + 0.5, W - 1, H - 1); if (W > 18 && H > 16) { set(g, THIN, 9); g.fillText(n, x + 4, y + 11); } }
      TOOLS.forEach((t, i) => { boxes[i] = at2(...place(t.no)); cell(g, i, ...boxes[i], s); }); const [x, y, W] = at2(2, 0, 11, 2), H = at2(2, 0, 11, 2)[3]; show(x, y, W, H);
      const L = at2(9, 9, 17, 9), each = L[2] / 3, high = L[3] / 2; kinds.forEach((k, i) => { const [label, paper, ink] = KINDS[k], b = [Math.round(L[0] + each * (i % 3)), Math.round(L[1] + high * Math.floor(i / 3)), 0, 0]; b[2] = Math.round(L[0] + each * (i % 3 + 1) - gap) - b[0]; b[3] = Math.round(L[1] + high * (Math.floor(i / 3) + 1) - gap) - b[1]; tags.push({ kind: k, box: b });
        const on = !kind || kind === k; g.fillStyle = INK[on ? paper : 'white']; g.fillRect(...b); if (!on) g.strokeRect(b[0] + 0.5, b[1] + 0.5, b[2] - 1, b[3] - 1); g.fillStyle = INK[on ? ink : 'black']; const pad = Math.min(8, b[3] * 0.2); fit(g, label, FONT, b[0] + pad, b[1] + pad, b[2] - 2 * pad, Math.min(b[3] - 2 * pad, 17), { ax: 0 }); });
    },
  };
}

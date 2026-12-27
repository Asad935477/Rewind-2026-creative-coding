// What is behind my name. Six cuts: about, work, tools, 2026, the clean slate, and how was it.
import { INK, clamp, fill, snap, mod } from './kit.js';
import { table, TOOLS } from './table.js';

const touch = matchMedia('(hover: none)').matches, TELL = touch ? 'Tell me. Tap to write to me' : 'Tell me. Click to copy my address';
const MAIL = 'yousafzaiasad@gmail.com';
const SANS = '700 $ "Special Gothic"';
const FACE = ['400 $ "Boldonse"', '400 $ "Bagel Fat One"', '400 $ "Goblin One"', '400 $ "Gravitas One"', '700 $ "Nippo"', '900 $ "Technor"', '400 $ "Oi"', 'italic 300 $ "Noto Serif Display"', SANS];
const ease = (list, to, dt, still) => to.forEach((v, i) => { list[i] = still ? v : (list[i] ?? v) + (v - (list[i] ?? v)) * Math.min(1, dt * 13); });

// One sentence, line by line. Every beat the next line takes the room, so the wall reads it to you.
const sentence = (lines, ground, inks) => () => { const rows = []; return { draw(g, w, h, s) {
  g.fillStyle = INK[ground]; g.fillRect(0, 0, w, h); const n = lines.length, b = Math.floor(s.beat), at = s.over ? Math.min(n - 1, Math.floor(s.y * n)) : mod(b, n + 1), m = clamp(innerWidth * 0.015, 14, 26), gap = m * 0.55; // the last beat belongs to nobody
  ease(rows, lines.map((_, i) => i === at ? 2.3 : 1), s.dt, s.still); const all = rows.reduce((x, y) => x + y, 0), room = h - 2 * m - gap * (n - 1); let y = m;
  lines.forEach((t, i) => { const T = room * rows[i] / all; g.fillStyle = INK[inks[i]]; fill(g, t, SANS, m, y, w - 2 * m, T); y += T + gap; });
} }; };

// Six real elements, with their real numbers. They are also what I work with.
const ELEMENTS = [[10, 'Ne', 'Next.js'], [117, 'Ts', 'TypeScript'], [75, 'Re', 'React'], [18, 'Ar', 'ArangoDB'], [59, 'Pr', 'Prisma'], [42, 'Mo', 'MongoDB']];
const elements = () => { const cols = [], rows = [], grounds = ['blue', 'white', 'lime', 'pink', 'black', 'forest'], inks = ['white', 'black', 'black', 'black', 'lime', 'pink']; return { draw(g, w, h, s) {
  const per = w > h * 1.5 ? 3 : 2, down = 6 / per, b = Math.floor(s.beat), at = s.over ? Math.floor(s.y * down) * per + Math.floor(s.x * per) : [0, 3, 4, 1, 2, 5][mod(b, 6)], hot = s.over && s.down;
  ease(cols, [...Array(per)].map((_, i) => i === at % per ? 1.7 : 1), s.dt, s.still); ease(rows, [...Array(down)].map((_, i) => i === Math.floor(at / per) ? 1.8 : 1), s.dt, s.still); const cs = cols.slice(0, per), rs = rows.slice(0, down), ca = cs.reduce((x, y) => x + y, 0), ra = rs.reduce((x, y) => x + y, 0); let y = 0;
  rs.forEach((rv, r) => { const T = h * rv / ra; let x = 0; cs.forEach((cv, c) => {
    const i = r * per + c, W = w * cv / ca, [no, sign, name] = ELEMENTS[i], [paper, print] = i === at && hot ? [inks[i], grounds[i]] : [grounds[i], inks[i]], m = clamp(Math.min(W, T) * 0.08, 5, 16), size = clamp(Math.min(W * 0.13, T * 0.13), 10, 22);
    g.fillStyle = INK[paper]; g.fillRect(Math.floor(x), Math.floor(y), Math.ceil(W) + 1, Math.ceil(T) + 1); g.fillStyle = INK[print]; g.font = SANS.replace('$', size + 'px'); g.letterSpacing = '0px'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.fillText(no, x + m, y + m + size * 0.75); g.fillText(name, x + m, y + T - m);
    const top = m + size * 1.05; if (T - 2 * top > 8) fill(g, sign, SANS, x + m, y + top, W - 2 * m, T - 2 * top); x += W;
  }); y += T; });
} }; };

// The time where I am.
const clock = () => { let was = '', at = -9; const now = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit' }), big = [1, 1, 1]; return { draw(g, w, h, s) {
  const t = now.format(new Date()).split(':'), side = w > h * 1.9; if (t[2] !== was) { was = t[2]; at = s.time; } const p = s.still ? 1 : snap((s.time - at) / 0.5, 6), m = Math.max(4, Math.min(w, h) * 0.05);
  g.fillStyle = INK.forest; g.fillRect(0, 0, w, h); g.fillStyle = INK.pink; ease(big, [1, 1, 1].map((v, i) => i === mod(Math.floor(s.beat), 3) ? 1.7 : 1), s.dt, s.still);
  const label = Math.min(h * 0.12, w * 0.07, 22), H = h - label - 3 * m, dot = side ? Math.max(5, H * 0.07) : 0, all = big.reduce((a, c) => a + c, 0); let a = 0; g.font = SANS.replace('$', label + 'px'); g.letterSpacing = '0px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('My time, in India', m, h - m);
  t.forEach((d, i) => { const k = big[i] / all, W = side ? (w - 4 * m - 2 * (dot + m)) * k : w - 2 * m, T = side ? H : (H - 2 * m) * k, x = side ? m + a : m, y = side ? m : m + a; if (i === 2 && p < 1) { const old = String(mod(+d - 1, 60)).padStart(2, '0'); fill(g, old, FACE[0], x, y, W, T * (1 - p) - 2); fill(g, d, FACE[0], x, y + T * (1 - p) + 2, W, T * p - 2); } else fill(g, d, FACE[0], x, y, W, T); a += (side ? W : T) + m; if (side && i < 2) { for (const v of [0.32, 0.68]) g.fillRect(m + a, m + H * v - dot / 2, dot, dot); a += dot + m; } });
} }; };

// One word that never sits still: on every beat one letter changes its typeface and takes some room from the others.
const word = (lines, ground, ink, pick, foot = 0) => () => { const wide = lines.map(() => []); return { draw(g, w, h, s) {
  const [paper, print] = foot && s.down ? [ink, ground] : [ground, ink]; g.fillStyle = INK[paper]; g.fillRect(0, 0, w, h); g.fillStyle = INK[print];
  const b = Math.floor(s.beat), all = lines.join('').length, m = foot ? clamp(innerWidth * 0.015, 14, 26) : Math.max(4, Math.min(w, h) * 0.05), gap = foot ? m * 0.6 : m * 0.3, low = foot && (s.foot ?? foot) + gap, t = (h - low - m - (low ? 0 : m) - gap * (lines.length - 1)) / lines.length; let n = 0;
  lines.forEach((line, r) => {
    const y = m + r * (t + gap), on = [...line].map((_, i) => s.over ? Math.floor((s.x * w - m) / (w - 2 * m) * line.length) === i && Math.floor(s.y * h / (t + gap)) === r : mod(b * 5, all) === n + i);
    ease(wide[r], [...line].map((ch, i) => ch === 'I' ? (on[i] ? 0.8 : foot ? 0.62 : 0.42) : (/[MW]/.test(ch) ? 1.4 : 1) * (on[i] ? 1.9 : 1)), s.dt, s.still); const sum = wide[r].reduce((x, y) => x + y, 0); let x = m;
    [...line].forEach((ch, i) => { const cw = (w - 2 * m - gap * (line.length - 1)) * wide[r][i] / sum; fill(g, ch, FACE[ch === 'I' && foot ? 3 : on[i] ? (ch === 'I' ? 3 : pick[mod(b, pick.length - 1) + 1]) : pick[0]], x, y, cw, t); x += cw + gap; }); n += line.length;
  });
} }; };

// The clean slate. Goodbye 2026, white on black. White wipes it off the wall in one movement, and the wall is empty for a moment.
// Then, on the first beat of a bar and without any warning, Hello 2027. The song is washed away until exactly then.
export const year = { drop: null }; // the beat of the wall on which the new year lands
const NEW = Date.UTC(2026, 11, 31, 18, 30), two = (n) => String(n).padStart(2, '0'); // midnight in India
const until = () => { const s = Math.floor((NEW - Date.now()) / 1000), d = Math.floor(Math.abs(s) / 86400), days = d === 1 ? '1 day' : `${d} days`; return s > 0 ? `It starts in ${d ? days + ' and ' : ''}${two(Math.floor(s / 3600) % 24)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}, India time` : d ? `It is ${days} old` : 'It starts today'; };
const glide = (p) => { p = clamp(p); return p * p * p * (p * (p * 6 - 15) + 10); }; // starts and stops without a jolt
const slate = () => { let seen = -9; return { again() { seen = -9; }, draw(g, w, h, s) {
  if (year.drop === null || s.time - seen > 0.5) year.drop = s.still ? 0 : Math.ceil((s.wall + 8) / 4) * 4; seen = s.time; const u = s.wall - year.drop;
  const tall = w < h, size = Math.min(w * (tall ? 0.235 : 0.17), h * 0.3), X = tall ? clamp(w * 0.05, 14, 40) : w * 0.09, Y = h * 0.5 - size * 0.06, small = clamp(w * 0.0155, 15, 26), x = X + size * 0.03, y = Y + size * 1.02 + small * 1.7;
  const words = (one, two, ink, room = Infinity) => { const set = (v) => { g.font = SANS.replace('$', v + 'px'); g.letterSpacing = -0.045 * v + 'px'; }; g.fillStyle = INK[ink]; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; set(size); const v = size * Math.min(1, room / g.measureText(one).width); set(v); g.fillText(one, X, Y); g.fillText(two, X, Y + v * 0.92); };
  g.fillStyle = INK.white; g.fillRect(0, 0, w, h);
  if (u < 0) { // both years stand on the same spot, so the new one lands where the old one was
    const edge = w * glide((u + 5.4) / 3.8); if (edge >= w) return; g.save(); g.beginPath(); g.rect(edge, 0, w - edge, h); g.clip(); g.fillStyle = INK.black; g.fillRect(edge, 0, w - edge, h); words('Goodbye', '2026', 'white', w - 2 * X); g.restore(); return;
  }
  words('Hello', '2027', 'black');
  if (u < 2 && !s.still) return; g.font = SANS.replace('$', small + 'px'); g.letterSpacing = '0px'; g.fillText(until(), x, y); if (s.still) g.fillText('Goodbye 2026.', x, y + small * 1.4);
} }; };

// A tag for the end of the year. Every beat another word gets louder.
const label = () => { const rows = []; return { draw(g, w, h, s) {
  g.fillStyle = INK.pink; g.fillRect(0, 0, w, h); const words = ['HAPPY', 'NEW', 'YEAR'], m = clamp(innerWidth * 0.009, 8, 16), T = h - 2 * m, nose = Math.min(T * 0.42, w * 0.08), hole = Math.max(4, T * 0.09), b = Math.floor(s.beat), first = m + nose * 1.75, room = w - first - m * 2.2, gap = Math.max(6, T * 0.13), on = s.over ? words.findIndex((_, i) => s.x * w < first + rows.slice(0, i + 1).reduce((x, y) => x + y, 0) / rows.reduce((x, y) => x + y, 0) * room) : mod(b, 4); // the fourth beat is a rest
  g.fillStyle = INK.black; g.beginPath(); g.moveTo(m + nose, m); g.lineTo(w - m, m); g.lineTo(w - m, h - m); g.lineTo(m + nose, h - m); g.lineTo(m, h - m - nose); g.lineTo(m, m + nose); g.fill(); g.fillStyle = INK.pink; g.beginPath(); g.arc(m + nose * 0.95, h / 2, hole, 0, 7); g.fill();
  g.strokeStyle = INK.white; g.lineWidth = Math.max(2, T * 0.03); g.beginPath(); g.moveTo(m + nose * 0.95, h / 2); g.quadraticCurveTo(m + nose * 0.2, h * 0.42, 0, h * 0.68); g.stroke(); // the string
  ease(rows, words.map((t, i) => (t.length + 0.4) * (i === on ? 1.5 : 1)), s.dt, s.still); const all = rows.reduce((x, y) => x + y, 0); let x = first;
  words.forEach((t, i) => { const cw = (room - gap * 2) * rows[i] / all; g.fillStyle = INK[i === on ? 'lime' : 'white']; fill(g, t, i === on ? FACE[[1, 2, 6, 3, 0][mod(b, 5)]] : FACE[0], x, m + T * 0.17, cw, T * 0.66); x += cw + gap; });
} }; };

const copy = async (o) => { if (touch) { location.href = `mailto:${MAIL}?subject=How%20was%20it%3F`; return; } const t = o.el.querySelector('.done'); try { await navigator.clipboard.writeText(MAIL); t.textContent = 'Copied. Talk soon'; o.el.dataset.tag = 'Copied'; } catch { location.href = 'mailto:' + MAIL; t.textContent = 'Opening your mail'; } clearTimeout(o.wait); o.wait = setTimeout(() => { t.textContent = TELL; o.el.dataset.tag = 'Copy'; }, 2600); };
const job = (w, ground, ink, when, who, role, what) => ({ w, cells: [{ w: 0.7, phone: 0.38 * w, ground, ink, html: `<p class="mid">${when}</p>`, max: 40 }, { w: 2, phone: 0.62 * w, ground, ink, create: word([who.toUpperCase()], ground, ink, [5, 0, 1, 3, 6]), alt: who }, { w: 1.7, phone: 1.35 * w, ground: 'white', html: `<p class="head small">${role}</p><p>${what}</p>`, max: 33 }] });

export default [
  { id: 'about', title: 'About me', lines: [
    { w: 2, cells: [{ phone: 1.7, ground: 'tomato', create: sentence(['I HAVE A', 'DIPLOMA IN', 'CHEMICAL', 'ENGINEERING.', 'I BUILD', 'SOFTWARE', 'INSTEAD.'], 'tomato', ['black', 'black', 'black', 'black', 'white', 'white', 'white']), alt: 'I have a diploma in chemical engineering. I build software instead.' }] },
    { w: 1, cells: [{ w: 1.6, phone: 1.15, ground: 'blue', create: elements, alt: 'Six elements that are also my tools: ' + ELEMENTS.map((e) => `${e[1]}, ${e[2]}`).join('; ') }, { w: 1, phone: 0.75, html: '<p>I’m Asad, a full stack developer from India with nearly two years of experience. The six elements above are my stack. I write the tests too, so nothing blows up. <b>Next, I want to be a creative developer.</b></p>', max: 30 }] },
  ] },
  { id: 'experience', title: 'Work and school', across: false, lines: [
    job(1.7, 'lime', 'black', 'Jan 2025<br class="wide"> to now', 'Modderstack', 'Intern, full stack', 'I work on the HR module of a bigger system called IBMS, next to senior developers. I also write its tests: Playwright for the web, Maestro for the phone.'),
    job(1.4, 'pink', 'black', 'Sep 2025<br class="wide"> to&nbsp;Jan&nbsp;2026', 'InboxoPay', 'Freelance', 'I designed and built the whole frontend of an online cryptocurrency platform. Just me and the client.'),
    { w: 1, cells: [{ w: 1.3, phone: 1.05, ground: 'black', ink: 'white', html: '<p><b>Studying now</b><br>Bachelor of Computer Applications, IGNOU</p>', max: 35 }, { w: 1.3, phone: 1.05, ground: 'tomato', html: '<p><b>Jan 2025 to&nbsp;Sep&nbsp;2026</b><br>Cohort 1, Sheryians Coding&nbsp;School</p>', max: 35 }, { w: 1.3, phone: 1.05, ground: 'forest', ink: 'pink', html: '<p><b>2019 to 2022</b><br>Diploma in Chemical Engineering, GNDIT</p>', max: 35 }, { w: 1.3, phone: 1.05, ground: 'blue', ink: 'white', html: '<p><b>2023 to 2024</b><br>AI course, Samsung Innovation Campus</p>', max: 35 }] },
  ] },
  { id: 'tools', title: 'Tools', list: true, lines: [{ cells: [{ ground: 'white', press: (o) => { if (o.me.card || (o.me.on && o.m.over)) dispatchEvent(new CustomEvent('list', { detail: o.me.hot.name })); }, create: table, alt: 'My tools as a periodic table: ' + TOOLS.map((t) => `${t.sign}, ${t.name}`).join('; ') }] }] },
  { id: '2026', title: '2026', lines: [
    { w: 1.7, cells: [{ phone: 1.5, ground: 'blue', create: word(['20', '26'], 'blue', 'lime', [5, 2, 0, 3, 6, 1]), alt: '2026' }] },
    { w: 1, cells: [{ w: 1, ground: 'pink', html: '<p class="head">January</p><p>Handed over InboxoPay. When you build the whole frontend alone, every compliment is yours. So is every bug.</p>', max: 34 }, { w: 1, ground: 'white', html: '<p class="head">All year</p><p>One HR module, twelve months. Big software turns out to be a lot of small, careful days.</p>', max: 34 }] },
    { w: 1, cells: [{ w: 1, ground: 'black', ink: 'white', html: '<p class="head">Lately</p><p>I taught some words to dance. It was on nobody’s roadmap, and it is the thing I show people first.</p>', max: 34 }, { w: 1, ground: 'lime', html: '<p class="head">Next</p><p>More motion, more shaders. Things that work, and that you also want to touch.</p>', max: 34 }] },
  ] },
  { id: '2027', title: 'Goodbye 2026', wash: true, lines: [{ cells: [{ ground: 'white', press: (o) => o.me.again(), tag: 'Again', create: slate, alt: 'Goodbye 2026. Hello 2027. The new year starts at midnight, India time. Play it again.' }] }] },
  { id: 'contact', title: 'How was it?', lines: [
    { w: 2.3, cells: [{ w: 2.2, phone: 1.6, ground: 'lime', press: copy, tag: 'Copy', create: word(['HOW', 'WAS', 'IT?'], 'lime', 'black', [0, 1, 3, 4, 6, 2], 150), alt: 'How was it?', html: `<span class="mail">${MAIL}</span><span class="done" aria-live="polite">${TELL}</span>`, max: 80 }, { w: 0.46, phone: 0.42, ground: 'pink', create: label, alt: 'Happy New Year' }] },
    { w: 1, cells: [{ w: 1.2, phone: 0.9, ground: 'forest', create: clock, alt: 'A clock with the time in India' }, { w: 0.62, phone: 0.42, ground: 'tomato', href: 'https://www.linkedin.com/in/asad-khan-387536234', tag: 'Open', html: '<h3>LinkedIn</h3>', max: 200 }, { w: 0.62, phone: 0.42, ground: 'black', ink: 'white', href: 'https://github.com/Asad935477', tag: 'Open', html: '<h3>GitHub</h3>', max: 200 }] },
  ] },
];

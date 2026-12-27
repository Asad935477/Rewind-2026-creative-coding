// 2026 Rewind. One wall, one beat. The grid never fades or slides away: it is cut again, and the posters fill whatever shape they get.
import { INK, forget, fill, snap, mix, mod, rand, clamp } from './kit.js';
import posters from './posters/index.js';
import { useFaces } from './posters/name.js';
import { useWall, pick, day, line, mark, beside } from './posters/index-list.js';
import * as story from './case.js';
import * as full from './full.js';
import * as sound from './sound.js';
import { year } from './about.js';
import { TOOLS } from './table.js';

const $ = (q) => document.querySelector(q), wall = $('#wall'), canvas = $('canvas'), g = canvas.getContext('2d', { alpha: false });
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const N = posters.length, LIST = posters.findIndex((p) => p.id === 'index'), M = LIST, live = posters.map((p) => p.create());
// The index is the last one and not on the wall. M: how many are.
const buttons = [], broken = [];
let W = 0, H = 0, dpr = 1, bpm = 120, beat = 0, last = 0, stage = 'loading', open = -1, lead = 0, sideways = false, lines = [];
const mouse = { x: -1, y: -1, down: false, moved: -1e9, on: -1, kind: '' }, hits = Array(N).fill(0), swell = Array(N).fill(0);

// ---------- The grid ----------
// Every poster has a weight. A line is as wide as its weight among the lines, a cell as tall as its weight inside its line.
// So the wall is always completely full, whatever the numbers are, and a cut is only a new set of numbers.
const now = { line: [], cell: Array(N).fill(1) }, from = { line: [], cell: [] }, to = { line: [], cell: [] }; let cutAt = -9, cutLong = 0.8;
function deal() { // which posters share a line
  const tall = W / H < 0.85, count = tall ? Math.ceil(M / 2) : M > 9 ? 4 : 3; lines = Array.from({ length: count }, () => []);
  for (let i = 0; i < M; i++) lines[Math.floor(i * count / M)].push(i);
}
const lineOf = (i) => lines.findIndex((l) => l.includes(i));
function weights(big, seed) {
  if (big === LIST) big = lead; const L = lineOf(big), near = mod(big + 5, M), second = near === WAIT ? mod(near + 1, M) : near; // Wait is mostly empty, so it is never the second biggest
  return { line: lines.map((_, i) => i === L ? 3.1 : i === lineOf(second) ? 1.25 : 0.42 + rand(seed + i * 3.1) * 0.5), cell: posters.map((_, i) => i === big ? 3.6 : i === second ? 2 : 0.45 + rand(seed * 1.7 + i) * 0.9) };
}
function recut(target, { long = 0.8, hard = false } = {}) {
  from.line = [...now.line]; from.cell = [...now.cell]; to.line = target.line; to.cell = target.cell; cutAt = beat; cutLong = long;
  if (hard || calm || !from.line.length || from.line.length !== to.line.length) { now.line = [...to.line]; now.cell = [...to.cell]; from.line = [...to.line]; from.cell = [...to.cell]; }
}
const only = (i) => ({ line: lines.map((_, k) => k === lineOf(i) ? 1 : 0), cell: posters.map((_, k) => k === i ? 1 : 0) });
let seed = 1;
function next(by = 1, flip = true) { lead = mod(lead + by, M); if (flip && W / H > 0.85) sideways = !sideways; recut(weights(lead, ++seed), { hard: flip }); if (flip && !calm) { const w = weights(lead, seed + 0.5); from.line = now.line.map((v) => (v + 1) / 2); from.cell = now.cell.map((v) => (v + 1) / 2); cutAt = beat; to.line = w.line; to.cell = w.cell; } }
// Every 32 beats the whole wall holds its breath for three beats. Only one poster moves then: Wait.
let play = 0, hush = -1; const HUSH = 3, WAIT = posters.findIndex((p) => p.id === 'wait');
const TURN = ['name', 'heavy', 'slice', 'look', 'push', 'overprint', 'again', 'type', 'corner', 'turn', 'crowd', 'late'].map((id) => posters.findIndex((p) => p.id === id)); let turnAt = 0, since = 0; // who is the big one, one after the other
// If the computer cannot keep up, small cells are redrawn every second or third frame. lazy: 0 = always, 2 = every third
let lazy = 0, slow = 0, frames = 0, period = 16.7; const owed = Array(N).fill(0), gaps = [];
let rects = posters.map(() => [0, 0, 0, 0]);
// The index comes up from the bottom edge and pushes the whole wall together. lift: 0 = only the wall, 1 = only the index
const rise = { from: 0, to: 0, at: -9 }; let lift = 0;
const raise = (to, hard) => { rise.from = hard ? to : lift; rise.to = to; rise.at = beat; };
function layout() {
  lift = mix(rise.from, rise.to, calm ? 1 : snap(beat - rise.at, 6)); const room = Math.round(H * (1 - lift));
  const p = (beat - cutAt) / cutLong;
  now.line = to.line.map((v, i) => mix(from.line[i], v, calm ? 1 : snap(p - i * 0.05, 6))); now.cell = to.cell.map((v, i) => mix(from.cell[i], v, calm ? 1 : snap(p - (i % 3) * 0.08 - 0.06, 6)));
  const lw = lines.map((l, i) => now.line[i] * (1 + Math.max(...l.map((k) => swell[k])) * 0.9)), all = lw.reduce((a, b) => a + b, 0), along = sideways ? room : W, across = sideways ? W : room;
  let a = 0; lines.forEach((l, i) => {
    const a2 = a + along * lw[i] / all, own = [now.cell, to.cell, from.cell].find((c) => l.some((k) => c[k] > 0)) ?? now.cell, cw = l.map((k) => own[k] * (1 + swell[k] * 1.6)), sum = cw.reduce((x, y) => x + y, 0) || 1; let c = 0;
    l.forEach((k, j) => { const c2 = c + across * cw[j] / sum, x = Math.round(a), X = Math.round(a2), y = Math.round(c), Y = Math.round(c2); rects[k] = sideways ? [y, x, Y - y, X - x] : [x, y, X - x, Y - y]; c = c2; }); a = a2;
  });
  rects[LIST] = [0, room, W, H - room];
}
const under = (x, y) => rects.findIndex(([a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h);

// ---------- Drawing ----------
function size() {
  const r = wall.getBoundingClientRect(); full.height(Math.round(r.height)); if (!r.width || !r.height) return; const was = W / H < 0.85, w2 = Math.round(r.width), h2 = Math.round(r.height), d2 = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2.6e6 / (w2 * h2))); if (w2 === W && h2 === H && d2 === dpr) return; W = w2; H = h2; dpr = d2;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); buttons.forEach((b) => { b.drawn = ''; });
  if (!lines.length || was !== W / H < 0.85) { deal(); if (W / H < 0.85) sideways = true; const w = open >= 0 && open !== LIST ? only(open) : weights(lead, seed); recut(w, { hard: true }); }
}
function paint(dt) {
  layout(); frames++; const wallArea = W * H;
  if (open >= 0 && story.count()) { story.size(W, H); const left = story.frame(beat, { time: performance.now() / 1000, beat: calm ? 0 : play, wall: beat, hush, dt: calm ? 0 : dt, still: calm }); if (story.here() >= 0 || beat - cutAt > 1.3) rects[open] = left ?? [0, 0, 0, 0]; } // while the poster opens, the grid still owns it
  for (let i = 0; i < N; i++) {
    const [x, y, w, h] = rects[i], b = buttons[i], key = `${x},${y},${w},${h}`, row = open === LIST ? line(i) : null; // in the index the button of a poster lies on its line
    const [bx, by, bw, bh] = i === LIST ? [0, 0, 0, 0] : row ? [0, Math.round(rects[LIST][1] + row.y), W, Math.round(row.h)] : rects[i], spot = `${bx},${by},${bw},${bh}`;
    if (b.key !== spot) { b.key = spot; b.el.style.transform = `translate(${bx}px,${by}px)`; b.el.style.width = bw + 'px'; b.el.style.height = bh + 'px'; b.el.style.visibility = bw < 3 || bh < 3 ? 'hidden' : 'visible'; }
    if (w < 1 || h < 1) continue;
    const over = mouse.on === i, moved = b.drawn !== key; if (hush < 0) owed[i] = Math.min(0.05, owed[i] + dt); // frozen time is never handed over later
    if (!moved && !over && open !== i && ((hush >= 0 && i !== WAIT) || (lazy && w * h < wallArea * 0.12 && (frames + i) % (lazy + 1)))) continue;
    b.drawn = key; const mine = hush >= 0 ? 0 : owed[i]; owed[i] = 0;
    const s = { time: beat * 60 / bpm, beat: calm ? 0 : play + (i * 5) % 16, hush, dt: calm ? 0 : mine, x: over ? (mouse.x - x) / w : -1, y: over ? (mouse.y - y) / (i === LIST ? H : h) : -1, over, down: over && mouse.down, hits: hits[i], big: open === i, still: calm };
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y);
    if (w < 6 || h < 6) { g.fillStyle = INK[posters[i].ground]; g.fillRect(0, 0, w, h); g.restore(); continue; } // a sliver is only a color
    try { live[i].draw(g, w, i === LIST ? H : h, s); } catch (e) { // one broken poster must not take the wall down
      console.error(posters[i].id + ': ' + (e.stack ?? e)); g.reset(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.save(); g.fillStyle = INK[posters[i].ground]; g.fillRect(x, y, w, h);
      if ((broken[i] = (broken[i] ?? 0) + 1) > 20) live[i].draw = (c, w2, h2) => { c.fillStyle = INK[posters[i].ground]; c.fillRect(0, 0, w2, h2); };
    }
    g.restore();
  }
}

// ---------- The opening: color bars while the typefaces arrive, then my name, one hard cut per letter ----------
const BARS = ['tomato', 'white', 'blue', 'lime', 'pink', 'black', 'forest', 'white'], NAME = [...'ASADKHAN']; let loaded = 0, song = 0, introAt = 0, faces = [];
const PAIR = [['tomato', 'black'], ['white', 'blue'], ['blue', 'lime'], ['pink', 'black'], ['lime', 'black'], ['forest', 'pink'], ['black', 'white'], ['white', 'tomato']];
// While the site loads, the year runs backwards, from December to January. How far it is, is how much has arrived.
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'], YEAR = [...'2026'], REWIND = [...'REWIND'], PLAIN = '700 $ "Special Gothic", Helvetica, Arial, sans-serif', COLORS = [['white', 'tomato'], ['forest', 'pink'], ['lime', 'black'], ['tomato', 'black'], ['white', 'blue'], ['pink', 'black'], ['blue', 'lime'], ['white', 'black'], ['tomato', 'white'], ['lime', 'forest'], ['blue', 'white'], ['pink', 'tomato']];
let barsAt = 0, done = 0, readable = false, arrived = [], rewound = null; const reached = []; // done: how much of the year is rewound. arrived: the typefaces that are here and know every letter
document.fonts.load(PLAIN.replace('$', '100px'), '2026REWINDJFBMAPYULGSOCTV').catch(() => {}).then(() => { forget(); readable = true; }); setTimeout(() => { readable = true; }, 1200); // a typeface that takes too long does not hold back the title
function row(word, [x, y, w, h], [ground, ink], seed) { // one word across a strip. On every beat another letter takes room from the rest, in one of the new typefaces
  g.fillStyle = INK[ground]; g.fillRect(x, y, w, h); if (!readable) return; g.fillStyle = INK[ink]; const b = Math.floor(beat), n = word.length, k = snap((beat - b) / 0.7, 5), on = (c, i) => mod(c * 5 + seed, n) === i ? 1 : 0, m = Math.min(W, H) * 0.02, gap = m * 0.35;
  const v = word.map((ch, i) => (/W/.test(ch) ? 1.4 : ch === 'I' ? 0.5 : 1) * (1 + 0.9 * (calm ? 0 : mix(on(b - 1, i), on(b, i), k)))), all = v.reduce((a, c) => a + c, 0); let a = x + m;
  word.forEach((ch, i) => { const cw = (w - 2 * m - gap * (n - 1)) * v[i] / all; fill(g, ch, !calm && on(b, i) && arrived.length ? arrived[mod(b * 3 + seed, arrived.length)] : PLAIN, a, y + m, cw, h - 2 * m); a += cw + gap; });
}
function bars(dt) {
  const t = performance.now() / 1000; if (barsAt) dt = Math.min(0.25, t - barsAt); barsAt = t; // real time: a frame that takes long must not make the loading longer
  const goal = Math.min(1, (loaded + song * 8) / (N + 8)); done = calm ? goal : Math.min(goal, done + Math.min(dt / 2.1, (goal - done) * dt * 5 + dt * 0.12)); if (done >= 0.999 && rewound) rewound();
  const tall = W < H, at = 11 * (1 - done), [cut, end] = tall ? [H * 0.19, H * 0.38] : [W * 0.42, H * 0.56]; tall ? row(YEAR, [0, 0, W, cut], ['blue', 'lime'], 1) : row(YEAR, [0, 0, cut, end], ['blue', 'lime'], 1); tall ? row(REWIND, [0, cut, W, end - cut], ['black', 'white'], 2) : row(REWIND, [cut, 0, W - cut, end], ['black', 'white'], 2);
  const near = Math.round(at); reached[near] ??= arrived.length ? arrived[(11 - near) % arrived.length] : PLAIN;
  const v = MONTHS.map((_, i) => 0.42 + 6 * Math.exp(-((i - at) ** 2) / 0.7)), all = v.reduce((a, c) => a + c, 0), L = tall ? H - end : W; let a = 0;
  MONTHS.forEach((t, i) => { const s = Math.round(a / all * L), e = Math.round((a + v[i]) / all * L), z = e - s; a += v[i]; const [x, y, w, h] = tall ? [0, end + s, W, z] : [s, end, z, H - end], passed = i > at - 0.5, [ground, ink] = passed ? COLORS[i] : ['black', 'white'];
    g.fillStyle = INK[ground]; g.fillRect(x, y, w, h); if (!readable) return; g.fillStyle = INK[ink]; const p = Math.min(W, H) * 0.02, q = Math.min(p, z * 0.12); tall ? fill(g, t, reached[i] ?? PLAIN, p, y + q, w - 2 * p, h - 2 * q) : fill(g, t, reached[i] ?? PLAIN, x + q, y + p, w - 2 * q, h - 2 * p); });
}
// A word arrives letter by letter: every cut brings one more, and the newest takes most of the room. After the last one they all get the same.
function spell(word, b, ink = 0, type = 0, from = faces) {
  const i = Math.floor(b), n = word.length, tall = W < H, w = word.map((_, k) => { const at = (c) => k > c ? 0 : c >= n ? 1 : k === c ? 5 : 0.55 + 0.45 * rand(k + c * 5); return mix(at(i - 1), at(i), snap((b - i) / 0.75, 6)); }), all = w.reduce((a, c) => a + c, 0); let a = 0;
  word.forEach((ch, k) => { if (w[k] <= 0) return; const L = tall ? H : W, s = Math.round(a / all * L), e = Math.round((a + w[k]) / all * L), t = e - s, m = Math.min(W, H) * 0.02, [ground, print] = PAIR[(k + ink) % PAIR.length], face = from[(k + type) % from.length]; a += w[k];
    g.fillStyle = INK[ground]; tall ? g.fillRect(0, s, W, t) : g.fillRect(s, 0, t, H); g.fillStyle = INK[print]; const q = Math.min(m, t * 0.08);
    tall ? fill(g, ch, face, m, s + q, W - 2 * m, t - 2 * q) : fill(g, ch, face, s + q, m, t - 2 * q, H - 2 * m); });
}
const clean = () => live[0].draw(g, W, H, { still: true, beat: 0, time: 0, dt: 0, x: -1, y: -1, hits: 0 });
function intro() {
  const b = (beat - introAt) * 2; // two cuts on every beat
  if (b >= 13) { stage = 'wall'; lead = 0; mouse.x = -1; recut(only(0), { hard: true }); recut(weights(0, seed), { long: 1.2 }); return paint(0); }
  b >= 11 ? clean() : spell(NAME, b);
}
// Browsers keep a page silent until the first click. Until then the opening runs in a loop: my name, 2026, REWIND, PLAY.
const PLAY = [...'PLAY'], LOOP = 38;
function gate() {
  if (calm) return clean(); const all = (beat - introAt) * 2, b = mod(all, LOOP), round = Math.floor(all / LOOP), full = arrived.length ? arrived : [PLAIN];
  b < 11 ? spell(NAME, b, 0, round * 3) : b < 14 ? clean() : b < 20 ? spell(YEAR, b - 14, round * 3 + 2, round * 4, full) : b < 29 ? spell(REWIND, b - 20, round * 3 + 6, round * 4 + 3, full) : spell(PLAY, b - 29, round * 3 + 1, round * 4 + 2);
}

// ---------- The beat ----------
let heard = -1, dealt = 0;
function frame(ms) {
  requestAnimationFrame(frame); const t = ms / 1000, dt = Math.min(0.05, t - last); last = t; if (document.hidden || !W) return;
  if (sound.returned()) { sound.toggle(true, beat, bpm); away = ''; } let go = dt * bpm / 60; const ears = sound.now(); if (ears !== null) { const off = ears - beat; go = Math.abs(off) > 1 ? Math.max(0, off) : Math.max(0, go + (off - go) * 0.2); } // while the music plays, it is the clock
  beat += go; if (hush < 0) play += Math.min(go, 0.25); pace(ms); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = Math.floor(beat); if (stage !== 'loading' && stage !== 'gate') { breathe(); if (b !== heard) { heard = b; tick(b); full.beat(b); } }
  distance(); mouse.on = mouse.x < 0 ? -1 : open >= 0 ? open : under(mouse.x, mouse.y);
  if (hush >= 0) mouse.on = mouse.on === WAIT || open >= 0 ? mouse.on : -1; const e = 1 - Math.exp(-dt * 9); for (let i = 0; i < N; i++) swell[i] += ((stage !== 'wall' || open >= 0 || drag ? 0 : press?.i >= 0 ? (press.i === i ? 0.72 : 0) : mouse.on === i ? 1 : 0) - swell[i]) * (calm ? 1 : e);
  picture(dt); label(dt); if (stage === 'wall' && document.body.dataset.stage !== 'wall') { document.body.dataset.stage = 'wall'; since = performance.now(); } // the opening is over: only now the sound has a switch
}
function picture(dt) { if (stage === 'loading') bars(dt); else if (stage === 'gate') gate(); else if (stage === 'intro') intro(); else if (!full.covers()) paint(dt); }
let away = '0 null';
// When the wall holds its breath the music walks off behind it. It also stays there while you look at Wait. On the clean slate it washes away.
function distance() {
  const cut = open >= 0 ? posters[open].story?.[story.here()] : null, slate = cut?.wash && !full.open(), landed = slate && year.drop !== null && beat >= year.drop;
  const want = hush >= 0 || open === WAIT ? 1 : full.open() ? (full.leaving() ? 0 : 2) : slate && !landed ? 2 : 0, end = hush >= 0 && open < 0 ? Math.ceil((beat + 0.01) / 32) * 32 : want === 2 && slate ? year.drop : null, key = want + ' ' + end;
  if (key !== away) { away = key; sound.far(want, hush >= 0 ? 0.7 : 1.2, end); if (landed) { $('.poster h2').textContent = 'Hello 2027'; said('Hello 2027'); } else if (slate) $('.poster h2').textContent = cut.title; }
}
function breathe() {
  const long = open >= 0 ? 16 : 32, bar = Math.floor(beat / long), at = beat - bar * long, may = !calm && stage === 'wall' && WAIT >= 0 && (open < 0 || open === WAIT), held = at >= long - HUSH; // it ends exactly on the first beat of the next phrase
  if (may && held) { hush = at - (long - HUSH); } else if (hush >= 0) { hush = -1; if (open < 0 && !drag) { dealt = Math.floor(beat); if (!document.activeElement?.closest('#cells')) { lead = TURN[++turnAt % TURN.length]; next(0, true); } } }
}
let before = 0; function pace(ms) { // how long do frames really take, and how short can they be on this screen?
  const d = ms - before; before = ms; if (d <= 0 || d > 200) return; gaps.push(d); if (gaps.length < 90) return;
  const sorted = [...gaps].sort((a, b) => a - b), mean = gaps.reduce((a, b) => a + b, 0) / gaps.length; period = Math.min(period, sorted[4]); gaps.length = 0; const smooth = Math.max(period, 8.4);
  if (stage === 'wall' && mean > smooth * 1.22 && lazy < 2) { if (++slow > 1) { lazy++; slow = 0; } } else slow = 0;
}
function tick(b) { // the wall cuts itself every four beats, and turns on its side every sixteen, unless you are busy with it
  if (stage !== 'wall' || open >= 0 || calm || hush >= 0 || drag || performance.now() - mouse.moved < (mouse.on === WAIT ? 9000 : 2600) || document.activeElement?.closest('#cells')) return;
  if (b - dealt >= 4) { dealt = b; mouse.x = -1; const flip = b % 16 < 4; lead = WAIT >= 0 && b % 32 >= 27 && performance.now() - since > 9000 ? WAIT : TURN[++turnAt % TURN.length]; flip ? next(0, true) : recut(weights(lead, ++seed)); }
}

// ---------- One poster takes the wall ----------
const coarse = matchMedia('(hover: none)').matches, said = (t) => { $('#said').textContent = t; }, dated = posters.map((p, i) => i).filter((i) => posters[i].date).sort((a, b) => posters[a].date < posters[b].date ? -1 : 1);
function show(i, { focus = false, cut = -1, push = true } = {}) {
  if (stage === 'intro') { stage = 'wall'; sound.skip(); recut(weights(0, seed), { hard: true }); } if (stage !== 'wall') return; full.hide(true); hint = null; const first = open < 0, fromList = open === LIST, reading = story.here() >= 0; learned ||= i !== LIST; document.body.classList.add('opened'); if (first && push) history.pushState({ wall: true }, ''); open = i; const p = posters[i]; mark(-1); mouse.down = false; if (p.story) story.load(p.story, p.title); else story.clear();
  words(); size(); if (i === LIST) raise(1, reading); else { raise(0, !fromList || cut >= 0); recut(only(i), { long: 1, hard: fromList || reading || cut >= 0 }); lead = i; } /* the next poster pushes this one out */ if (cut >= 0) { step(cut + 1); size(); } said(cut >= 0 ? p.story[cut].title : `${p.title}. ${p.rule ?? ''}`); address();
  if (focus) $(i === LIST ? '.index-open' : ahead()).focus();
}
function words() { // what the bar says about the open poster
  corner(); const p = posters[open], n = story.count(), at = story.here(), no = dated.indexOf(open); $('.home').hidden = true; $('.poster').hidden = false; $('.poster').classList.toggle('reading', at >= 0);
  $('.poster h2').textContent = at >= 0 ? p.story[at].title : p.title; $('.when').textContent = n ? (at >= 0 ? `${at + 1} of ${n}` : 'Full stack developer') : no >= 0 ? `No. ${no + 1}, ${day(p.date)}` : '';
  $('.poster').classList.toggle('tale', n > 0 && at < 0); $('.play').textContent = n ? (at < 0 ? `${coarse ? 'Swipe up' : 'Scroll down'}. About me, my work, my tools, my year, and how to reach me.` : '') : calm && ['slice', 'turn', 'overprint', 'late', 'heavy', 'wait'].includes(p.id) ? '' : (coarse && p.touch) || p.play; // what stands still makes no promises
  const list = full.open(); $('.more').hidden = !p.story?.[at]?.list; $('.more').textContent = list ? 'Back to the table' : 'Full list'; $('.close').hidden = list; if (list) { $('.poster h2').textContent = 'Full list'; $('.when').textContent = `${TOOLS.length} tools`; }
  $('.prev').hidden = open === LIST || list || (n > 0 && at < 0); $('.next').hidden = open === LIST || list || (n > 0 && at === n - 1); // no second way out beside Back to the wall
}
const corner = () => $('.index-open').setAttribute('aria-expanded', open === LIST);
const address = () => history.replaceState(history.state, '', '#' + (full.open() ? 'elements' : posters[open].story?.[story.here()]?.id ?? posters[open].id));
// The full list lies over the table. The song keeps playing, washed away, and comes back with the table.
function list(name) {
  if (open < 0 || !posters[open].story?.[story.here()]?.list || full.open()) return; const keys = byKey(); mouse.x = -1; full.show(name, () => { wall.inert = false; settle = true; rolled = performance.now(); if (open < 0) return; words(); address(); said('Tools'); if (keys) $('.more').focus(); }); wall.inert = true; words(); address(); said('All my tools, as a list');
}
addEventListener('list', (e) => list(e.detail));
function step(by) { // one cut further into the story of this poster. Past either end is the wall
  full.hide(true);
  const to = story.here() + by; if (to < -1 || to >= story.count()) return back(byKey()); if (posters[open].story[to]?.wash) year.drop = null; if (!story.go(to, beat)) return; hint = null; const el = document.activeElement, held = el?.closest('#case, .chapters, .moves'); words(); if (held && (el.hidden || !el.closest('.moves'))) $(ahead()).focus(); address(); said($('.poster h2').textContent);
}
const ahead = () => $('.next').hidden ? '.close' : '.next';
// Buttons come and go under a resting pointer: the second of two quick clicks must not press another one.
let hit = null; addEventListener('click', (e) => { const b = e.target.closest?.('#bar button, #bar a'), n = performance.now(); if (!e.detail || !b) return; if (hit && hit.b !== b && n - hit.at < 500 && Math.hypot(e.clientX - hit.x, e.clientY - hit.y) < 6) { hit.at = n; e.preventDefault(); e.stopPropagation(); return; } hit = { b, at: n, x: e.clientX, y: e.clientY }; }, true);
const byKey = () => !!document.activeElement?.matches(':focus-visible'); let leaving = false;
function back(focus, popped) {
  if (open < 0) return; full.hide(true); const i = open; open = -1; story.clear(); mark(-1); raise(0); corner(); $('.home').hidden = false; $('.poster').hidden = true; size(); recut(weights(i, ++seed), { long: 1 }); dealt = Math.floor(beat) + 2; mouse.moved = performance.now(); mouse.x = -1;
  if (!popped) { if (history.state?.wall) { leaving = true; history.back(); } else history.replaceState(null, '', location.pathname + location.search); }
  said('The wall'); if (focus && i === LIST) $('.index-open').focus(); else if (focus) { buttons[i].el.style.visibility = 'visible'; buttons[i].key = ''; buttons[i].el.focus(); }
}
// #push, #about, #contact: every poster and every cut has an address
const find = (id) => { if (id === 'elements') return { ...find('tools'), list: true }; const i = id ? posters.findIndex((p) => p.id === id || p.story?.some((c) => c.id === id)) : -1; return { i, cut: posters[i]?.story?.findIndex((c) => c.id === id) ?? -1 }; };
addEventListener('popstate', () => { if (leaving) { leaving = false; if (open >= 0) address(); return; } const { i, cut, list: all } = find(location.hash.slice(1)); if (i < 0) return back(byKey(), true); show(i, { cut, push: false }); if (all) list(); });
const along = (by) => { if (story.count()) return step(by); if (open === LIST) return buttons[beside(buttons.findIndex((b) => b.el === document.activeElement), by)].el.focus(); let i = mod(open + by, M); if (posters[i].story) i = mod(i + by, M); show(i); };

// ---------- The label that follows the pointer ----------
const tag = $('#tag'), spot = { x: 0, y: 0, text: '' }; let hint = null, learned = false; // learned: somebody has opened or pulled a poster
function label(dt) {
  const i = press?.i >= 0 && open < 0 ? press.i : mouse.on, text = mouse.kind !== 'mouse' || mouse.x < 0 ? '' : stage === 'gate' ? 'Play' : stage !== 'wall' ? '' : drag ? 'Let go' : open >= 0 ? (open === ME && story.here() < 0 ? 'Scroll' : hint?.dataset.tag ?? '') : hush >= 0 && i !== WAIT ? 'Wait' : i === ME ? 'Read my story' : i >= 0 ? (learned ? posters[i].title : 'Open or pull') : '';
  if (text !== spot.text) { if (!spot.text) { spot.x = mouse.x; spot.y = mouse.y; } spot.text = text; if (text) tag.textContent = text; tag.hidden = !text; } if (!text) return;
  const k = calm ? 1 : 1 - Math.exp(-dt * 26); spot.x += (mouse.x - spot.x) * k; spot.y += (mouse.y - spot.y) * k; const w = tag.offsetWidth, x = spot.x + 18 + w > W ? spot.x - w - 12 : spot.x + 18; tag.style.transform = `translate(${x}px,${spot.y > 60 ? spot.y - 46 : spot.y + 18}px)`;
}

// ---------- Input ----------
posters.forEach((p, i) => { const li = document.createElement('li'), el = document.createElement('button'); el.type = 'button'; el.textContent = p.story ? 'About Asad Khan' : `Open the poster ${p.title}`; el.onclick = (e) => { if (e.detail === 0) show(i, { focus: true }); }; el.onfocus = () => { if (open === LIST) { mark(i); mouse.x = -1; } else if (el.matches(':focus-visible') && open < 0) { lead = i; recut(weights(i, ++seed)); } }; el.onblur = () => mark(-1); li.append(el); $('#cells').append(li); buttons.push({ el, key: '' }); });
const place = (e) => { const r = wall.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.moved = performance.now(); mouse.kind = e.pointerType; };
let press = null, wasOpen = -1, drag = false, linger = 0; // linger: what a tap did stays for a moment
wall.addEventListener('mousedown', (e) => { if (e.target.closest('.panel')) return; e.preventDefault(); if (document.activeElement !== $('#keys')) document.activeElement?.blur(); }); // a click should not leave the focus on an invisible button
$('#keys').addEventListener('input', (e) => { const k = e.data?.slice(-1) || (e.inputType === 'deleteContentBackward' ? 'Backspace' : ''); e.target.value = ' '; if (k && open >= 0) live[open].key?.(k); });
// Hold a poster and pull: right and down make it bigger, left and up smaller. Everybody else has to share what is left.
function pull(e) {
  const dx = e.clientX - press.x, dy = e.clientY - press.y; if (!drag && Math.hypot(dx, dy) < 12) return; if (!drag) { drag = true; wall.classList.add('pulling'); wall.setPointerCapture?.(e.pointerId); now.line.forEach((v, i) => { to.line[i] = v; }); now.cell.forEach((v, i) => { to.cell[i] = v; }); press.line = now.line[press.L]; press.cell = now.cell[press.i]; cutAt = -9; }
  const [a, c] = sideways ? [dy / H, dx / W] : [dx / W, dy / H]; to.line[press.L] = Math.max(0.05, press.line * Math.exp(a * 5)); to.cell[press.i] = Math.max(0.05, press.cell * Math.exp(c * 5));
}
wall.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || press) place(e); hint = e.target.closest('[data-tag]'); if (press && e.pointerType !== 'mouse' && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 12) mouse.down = false; /* a finger that moves points, one that rests presses */ if (press && press.i >= 0 && e.pointerType === 'mouse' && stage === 'wall') pull(e); });
wall.addEventListener('pointerdown', (e) => { if (e.button > 0) return; place(e); wasOpen = open; const i = open < 0 ? under(mouse.x, mouse.y) : -1; press = { x: e.clientX, y: e.clientY, i, L: i < 0 ? -1 : lineOf(i), story: story.here() >= 0 }; if (open >= 0 && !press.story) { mouse.down = true; hits[open]++; } });
addEventListener('pointerup', (e) => {
  mouse.down = false; if (!press) return; const p = press, dx = e.clientX - p.x, dy = e.clientY - p.y, far = Math.hypot(dx, dy), pulled = drag, touch = e.pointerType !== 'mouse'; press = null; drag = false; wall.classList.remove('pulling'); if (stage !== 'wall') return;
  if (pulled) { learned = true; dealt = Math.floor(beat) + 4; mouse.moved = performance.now(); return; } const by = Math.abs(dy) > Math.abs(dx) ? (dy < 0 ? 1 : -1) : (dx < 0 ? 1 : -1);
  if (wasOpen === LIST && far < 12) { const i = pick(mouse.y - rects[LIST][1]); if (i >= 0) show(i); } else if (wasOpen < 0 && far < 12) { if (p.i >= 0) show(p.i); } else if (touch && far > 40 && (wasOpen < 0 || story.count())) wasOpen < 0 ? next(by) : step(by); else if (wasOpen >= 0 && far < 12 && !p.story && story.count()) step(1);
  if (touch && wasOpen >= 0 && wasOpen === open && live[open].key && far < 12) $('#keys').focus({ preventScroll: true });
  if (touch) { clearTimeout(linger); if (far < 12 && wasOpen >= 0 && wasOpen === open) linger = setTimeout(() => { if (!press) mouse.x = -1; }, 900); else mouse.x = -1; }
});
addEventListener('pointercancel', () => { press = null; drag = mouse.down = false; mouse.x = -1; wall.classList.remove('pulling'); });
wall.addEventListener('pointerleave', (e) => { if (!press && e.pointerType === 'mouse') mouse.x = -1; });
let lock = 0, push = 0, force = 0, surge = 0, rolled = 0, stepped = 0, spent = false, settle = false; // settle: the full list just ended under a turning wheel, so the table waits until it stops
// a trackpad keeps rolling after the fingers are gone, so in a story one push counts once
wall.addEventListener('wheel', (e) => {
  if (e.ctrlKey) return; e.preventDefault(); const n = e.timeStamp; if (settle) { const turning = n - rolled < 600; rolled = n; if (turning) return; settle = false; } const tale = open >= 0, d = Math.abs(e.deltaY) + Math.abs(e.deltaX); surge = d > force * 1.5 + 8 ? surge + 1 : 0; if (surge > 2) { surge = 0; if (n - stepped > 400) spent = false; } if (!surge) force = d; /* a new flick grows over three events, a late frame only makes one or two of them big */ if (n - rolled > (tale ? 380 : 150) || (n - stepped > 1500 && Math.abs(e.deltaY) >= 50)) { push = 0; spent = false; } rolled = n; /* a wheel that keeps turning goes on after a moment */ if (stage !== 'wall' || open === LIST || drag || n < lock || (tale && spent)) return;
  push += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX; if (Math.abs(push) < 20) return; const by = Math.sign(push); push = 0; spent = true; stepped = n; lock = n + (tale ? 800 : 380); open >= 0 ? along(by) : next(by); mouse.moved = performance.now() - 1200;
}, { passive: false });
// Type the word of a poster on the wall, and it opens.
let spelled = '';
function typed(k) { spelled = (spelled + k).slice(-12); const i = posters.findIndex((p) => spelled.endsWith(p.id) || (p.id === 'name' && spelled.endsWith('asad'))); if (spelled.endsWith('hello')) { spelled = ''; return contact(); } if (i >= 0) { spelled = ''; show(i); } }
addEventListener('keydown', (e) => {
  if (e.repeat && e.key === 'Enter') return e.preventDefault(); if (e.key === 'Escape') return full.open() ? full.hide() : back(byKey()); if (full.open()) return full.keys(e); if (stage !== 'wall' || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input')) return;
  const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (by) { e.preventDefault(); if (drag || (e.repeat && story.count())) return; const at = buttons.findIndex((b) => b.el === document.activeElement); return open >= 0 ? along(by) : at >= 0 ? buttons[mod(at + by, M)].el.focus() : next(by); }
  if (open < 0 && /^[a-z]$/i.test(e.key)) return typed(e.key.toLowerCase());
  if (open >= 0 && live[open].key && (e.key.length === 1 || e.key === 'Backspace') && !(e.key === ' ' && e.target.matches('button'))) { e.preventDefault(); live[open].key(e.key); }
});
document.querySelectorAll('.close').forEach((b) => { b.onclick = (e) => back(e.detail === 0); }); $('.more').onclick = () => full.open() ? full.hide() : list(); $('.next').onclick = () => along(1); $('.prev').onclick = () => along(-1);
const ME = posters.findIndex((p) => p.id === 'name'), chapter = (id) => posters[ME].story.findIndex((c) => c.id === id), contact = (e) => show(ME, { cut: chapter('contact'), focus: e?.detail === 0 });
$('.index-open').onclick = (e) => { if (early('index')) return; if (performance.now() > skip) open === LIST ? back(e.detail === 0) : show(LIST, { focus: e.detail === 0 }); }; $('.tools-open').onclick = (e) => { e.preventDefault(); if (performance.now() > skip) show(ME, { cut: chapter('tools'), focus: e.detail === 0 }); }; $('.contact-open').onclick = (e) => { e.preventDefault(); if (early('contact')) return; if (performance.now() > skip) contact(e); };
{ const title = document.title; document.addEventListener('visibilitychange', () => { document.title = document.hidden ? 'Wait' : title; }); }
$('.tempo input').oninput = (e) => { bpm = +e.target.value; $('output').textContent = bpm; sound.tempo(bpm); };
{ const nav = $('.chapters'); posters[ME].story.forEach((c, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = c.title; b.onclick = () => step(i - story.here()); nav.append(b); }); }
let skip = 0, wish = ''; // the click that opens the site must not also press a button. wish: a button pressed while the site still loads
const early = (id) => stage === 'loading' && (wish = id, rewound?.(), true);
const LOAD = $('.home p').innerHTML, LINE = `Full stack developer<span>${coarse ? 'Tap a poster to open it' : 'Open a poster, or pull it. My story is behind my name.'}</span>`, START = `${coarse ? 'Tap' : 'Click'} anywhere to start<span>My 2026 rewind, with sound</span>`;
const speak = () => { const b = $('.sound'); b.textContent = b.getAttribute('aria-pressed') === 'true' ? 'Sound is on' : 'Sound is off'; $('.home p').innerHTML = stage === 'gate' ? START : stage === 'loading' ? LOAD : LINE; };
async function noise(want) { $('.sound').setAttribute('aria-pressed', want); speak(); await sound.toggle(want, beat, bpm); }
$('.sound').onclick = (e) => { if (stage === 'wall' && performance.now() > skip) noise(e.currentTarget.getAttribute('aria-pressed') !== 'true'); };
const setTempo = (v) => { bpm = v; $('.tempo input').value = v; $('output').textContent = Math.round(v); };
new ResizeObserver(() => { const old = [W, H, dpr].join(); size(); if (old !== [W, H, dpr].join()) { g.setTransform(dpr, 0, 0, dpr, 0, 0); picture(0); } }).observe(wall); // a resized canvas is empty, so it is drawn again before anybody sees it

// ---------- Start ----------
if (new URLSearchParams(location.search).has('debug')) window.site = { posters, live, rects: () => rects, state: () => ({ lazy, hush, beat, stage, open, lead, sideways, W, H }), show, back, next, step, story };
size(); requestAnimationFrame(frame);
let goal = find(location.hash.slice(1)); const patience = new Promise((ok) => setTimeout(ok, 6000));
const fetched = (tries = 3) => sound.tape((k) => { song = k; }).catch((e) => { console.warn(String(e)); return tries ? new Promise((ok) => setTimeout(ok, 1200)).then(() => fetched(tries - 1)) : null; }), taped = fetched(); // a connection that drops gets another chance
await Promise.race([patience, Promise.all(posters.map(async (p) => {
  await Promise.all(p.fonts.map((f) => new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = f.css; l.onload = l.onerror = ok; document.head.append(l); }).then(() => document.fonts.load(f.load, (f.text ?? '') + 'ASDKHNPLY')).catch(() => {}))); loaded++; if (p.font && !p.fonts.some((f) => f.css.includes('text='))) arrived.push(p.font);
}))]);
useWall(posters); forget(); document.fonts.addEventListener('loadingdone', () => { forget(); story.stale(); }); // a typeface that comes late is measured again
{ // Every poster draws once where nobody can see it, so tracing letters does not make the opening stutter.
  const c = Object.assign(document.createElement('canvas'), { width: 360, height: 270 }).getContext('2d'); for (const p of posters) { try { c.reset(); p.create().draw(c, 360, 270, { time: 0, beat: 0, hush: -1, dt: 0, x: -1, y: -1, over: false, down: false, hits: 0, big: false, still: true }); } catch (e) { console.error(p.id + ' (first draw): ' + e); } await new Promise((ok) => setTimeout(ok)); }
}
faces = posters.filter((p) => p.font).map((p) => p.font); if (!faces.length) faces = ['900 $ sans-serif']; useFaces(faces); loaded = N;
const firstTouch = () => new Promise((ok) => { const go = (e) => { if (e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey || /^(Tab|Escape|Shift|Control|Alt|AltGraph|Meta|CapsLock|F\d+)$/.test(e.key))) return; removeEventListener('click', go, true); removeEventListener('keydown', go, true); ok(e); }; addEventListener('click', go, true); addEventListener('keydown', go, true); });
const begin = () => { document.body.dataset.stage = 'opening'; if (calm || goal.i >= 0) { stage = 'wall'; recut(weights(Math.max(0, goal.i), seed), { hard: true }); if (goal.i >= 0) { show(goal.i, { cut: goal.cut, push: !location.hash }); if (goal.list) list(); sound.zip(); } } else { stage = 'intro'; beat = Math.ceil(beat); introAt = beat; sound.opening(beat, NAME.length); } };
// The music and the opening always start together. If the browser keeps the page silent, one word waits for the first click, wherever it lands.
const LATER = {}, within = (ms) => Promise.race([taped, new Promise((ok) => setTimeout(ok, ms, LATER))]); // taped: the song, or null if there is none
let tape = await within(9000); const asked = tape && tape !== LATER ? sound.wake().catch(() => false) : false; if (tape !== LATER) { song = 1; if (goal.i < 0 && !wish) await new Promise((ok) => { rewound = ok; }); } // everybody sees the year run back to January
let loud = await asked || (tape && tape !== LATER && navigator.userActivation?.hasBeenActive !== false ? await sound.wake().catch(() => false) : false); // asked again for somebody who clicked in the meantime
if (tape && !loud) {
  stage = 'gate'; introAt = beat; document.body.dataset.stage = 'gate'; speak(); said('Press any key or click to start with sound'); const { target } = await firstTouch(), on = (q) => target.closest?.(q); skip = performance.now() + 500;
  goal = find(location.hash.slice(1)); if (on('.contact-open')) goal = find('contact'); if (on('.index-open')) goal = find('index'); if (on('.tools-open')) goal = find('tools'); loud = await sound.wake(1500).catch(() => false);
  if (tape === LATER) { document.body.dataset.stage = 'waiting'; stage = 'loading'; speak(); tape = await within(30000); stage = 'gate'; } // clicked before the song is here: the bars show how much is missing
}
// Sound that is still not there joins as soon as it can, unless somebody has used the switch by then.
let chosen = false; $('.sound').addEventListener('click', () => { chosen = true; });
const join = async () => { let ok = await sound.wake().catch(() => false); while (!ok && !chosen) { await firstTouch(); ok = await sound.wake(6000).catch(() => false); } if (!chosen) noise(true); };
if (tape === LATER) { tape = null; taped.then((late) => { if (late) { $('.sound').hidden = false; join(); } }); } if (!tape) { loud = false; $('.sound').hidden = true; }
if (tape) beat = 32 + tape.lead; const start = beat; if (loud) { await noise(true); beat = start; } if (wish) goal = find(wish); begin(); speak(); if (tape && !loud) join();

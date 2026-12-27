// A song of your own, played through the same room as the wall's track and locked to its beat.
//   analyse()  listens to the whole file once and finds the tempo and a strong first downbeat
//   song()     plays it so that beat 1 of the song always lands on beat 1 of the wall
// The file stays in the browser. Nothing is sent anywhere.

const LOWEST = 80, PHRASE = 32; // we look for 80 to 160 bpm. The wall counts in phrases of 32 beats

// ---------- 1. Hearing the beat ----------

// Work for 8 ms, then let the page draw. A message is used because a timer would add 4 ms of waiting each time.
let since = 0;
const breathe = () => new Promise((ok) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); since = performance.now(); ok(); }; c.port2.postMessage(0); });
const late = () => performance.now() - since > 8;
async function sliced(from, to, size, work) { for (let i = from; i < to; i += size) { if (late()) await breathe(); work(i, Math.min(to, i + size)); } }

const EDGES = [120, 400, 1500, 5000]; // Hz. Four edges make five bands: kick, bass, body, snare, hats
const BANDS = EDGES.length + 1;

// Four low-pass filters, each one done twice, run through every sample. A band is the difference between two of them.
// This is the slow part of the whole file, so it is one plain loop with nothing clever in it: that is what the browser can speed up.
function split5(L, R, out, k, s, from, to, hop, thin) {
  let a1 = s[0], a2 = s[1], b1 = s[2], b2 = s[3], c1 = s[4], c2 = s[5], d1 = s[6], d2 = s[7]; const ka = k[0], kb = k[1], kc = k[2], kd = k[3], more = thin - 1, long = hop * thin;
  for (let h = from; h < to; h++) {
    let e0 = 0, e1 = 0, e2 = 0, e3 = 0, e4 = 0;
    for (let i = h * long, end = i + long; i < end; i += thin) {
      const x = L[i] + R[i] + L[i + more] + R[i + more] + 1e-9; // the tiny number keeps the filters away from very slow, almost-zero maths
      a1 += (x - a1) * ka; a2 += (a1 - a2) * ka; b1 += (x - b1) * kb; b2 += (b1 - b2) * kb; c1 += (x - c1) * kc; c2 += (c1 - c2) * kc; d1 += (x - d1) * kd; d2 += (d1 - d2) * kd;
      const p = b2 - a2, q = c2 - b2, r = d2 - c2, u = x - d2; e0 += a2 * a2; e1 += p * p; e2 += q * q; e3 += r * r; e4 += u * u;
    }
    out[0][h] = e0; out[1][h] = e1; out[2][h] = e2; out[3][h] = e3; out[4][h] = e4;
  }
  s[0] = a1; s[1] = a2; s[2] = b1; s[3] = b2; s[4] = c1; s[5] = c2; s[6] = d1; s[7] = d2;
}
// How much energy is in each band, about every 5 ms.
async function energies(buffer) {
  const thin = Math.max(1, Math.round(buffer.sampleRate / 22050)), rate = buffer.sampleRate / thin; // half the samples are plenty for finding a beat
  const L = buffer.getChannelData(0), R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L;
  const hop = Math.round(rate / 200), n = Math.floor(Math.min(L.length, buffer.sampleRate * 480) / thin / hop); // 8 minutes is enough, even for a long mix
  const out = Array.from({ length: BANDS }, () => new Float32Array(n)), k = Float64Array.from(EDGES, (f) => 1 - Math.exp(-2 * Math.PI * f / rate)), s = new Float64Array(8);
  await sliced(0, n, 20, (a, z) => split5(L, R, out, k, s, a, z, hop, thin));
  return { e: out, n, sec: hop / rate };
}

const mean = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / (a.length || 1); };
const read = (a, x) => { const i = Math.floor(x), f = x - i; return i < 0 || i + 1 >= a.length ? 0 : a[i] * (1 - f) + a[i + 1] * f; }; // read between two points

// A hit is a moment where the next 20 ms are louder than the last 20 ms.
// soft: compared as a ratio, so quiet and loud passages count the same. hard: compared as a size, so a big kick beats a small bass note.
function hits(e) {
  const n = e.length, soft = new Float32Array(n), hard = new Float32Array(n), floor = mean(e) * 0.01 + 1e-9, W = 4;
  for (let i = W; i < n - W; i++) {
    let was = 0, is = 0; for (let j = 0; j < W; j++) { was += e[i - 1 - j]; is += e[i + j]; }
    if (is > was) { soft[i] = Math.log((is / W + floor) / (was / W + floor)); hard[i] = Math.sqrt(is) - Math.sqrt(was); }
  }
  for (const a of [soft, hard]) { const m = mean(a) + 1e-9; for (let i = 0; i < n; i++) a[i] /= m; }
  return { soft, hard };
}

// Take away the average of the second around each point, so a dense passage does not look like one long hit.
function sharpen(a, half) {
  const out = new Float32Array(a.length); let sum = 0, count = 0;
  for (let i = -half; i < a.length; i++) { if (i + half < a.length) { sum += a[i + half]; count++; } if (i - half - 1 >= 0) { sum -= a[i - half - 1]; count--; } if (i >= 0) out[i] = Math.max(0, a[i] - sum / count); }
  return out;
}

export async function analyse(buffer) {
  since = performance.now();
  const { e, n, sec } = await energies(buffer), none = { bpm: 120, first: 0, sure: 0 };
  if (n * sec < 4 || e.every((a) => mean(a) < 1e-6)) return none; // too short to have a tempo, or silent
  const h = []; for (const band of e) { h.push(hits(band)); await breathe(); }
  let all = new Float32Array(n); for (const { soft } of h) for (let i = 0; i < n; i++) all[i] += Math.min(soft[i], 12);
  await breathe();
  all = sharpen(all, Math.round(0.5 / sec)); const m = mean(all); if (!(m > 1e-6)) return none; // silence
  const flat = all.map((v) => v - m);

  // Tempo, first guess: slide the hits over themselves. When they line up again, that distance is a beat, or a few beats.
  const far = Math.min(n - 2, Math.ceil(8 * 60 / LOWEST / sec) + 2), same = new Float32Array(far + 1);
  await sliced(0, far + 1, 4, (a, z) => { for (let d = a; d < z; d++) { let s = 0; for (let i = 0, to = n - d; i < to; i++) s += flat[i] * flat[i + d]; same[d] = s / (n - d); } });
  const zero = same[0] || 1; let bpm = 120, best = -1; const steps = [[0.5, 0.5], [1, 1], [2, 1], [3, 0.7], [4, 1.4], [6, 0.7], [8, 1]], full = 6.3; // [beats, how much it counts]
  for (let b = LOWEST; b < LOWEST * 2; b += 0.2) {
    let s = 0; for (const [beats, w] of steps) s += w * read(same, beats * 60 / b / sec) / zero;
    s *= 1 - 0.12 * Math.log2(b / 116) ** 2; if (s > best) { best = s; bpm = b; } // when two answers are equally good, take the more usual one
  }

  // Tempo, exact: a wheel turns once per beat over the whole song. Only at the right speed do all the hits stay on the same side of it.
  const wheel = (b, turns) => { const a = 2 * Math.PI * b * turns / 60 * sec, c = Math.cos(a), s = Math.sin(a); let x = 1, y = 0, X = 0, Y = 0; for (let i = 0; i < n; i++) { X += flat[i] * x; Y += flat[i] * y; const u = x * c - y * s; y = x * s + y * c; x = u; } return X * X + Y * Y; };
  const seek = async (mid, wide, step, most) => {
    const got = []; const count = Math.round(wide / step);
    await sliced(-count, count + 1, 1, (i) => { let s = 0; for (let w = 1; w <= most; w *= 2) s += wheel(mid + i * step, w); got.push(s); });
    let i = got.indexOf(Math.max(...got)), bend = 0; if (i > 0 && i < got.length - 1) bend = 0.5 * (got[i - 1] - got[i + 1]) / (got[i - 1] - 2 * got[i] + got[i + 1] || 1); // the true top lies between the points
    return mid + (i - count + bend) * step;
  };
  const fine = 60 / (n * sec); // one extra turn over the whole song, in bpm: the finest step that matters
  bpm = await seek(bpm, 0.6, Math.max(0.01, fine / 5), 2); bpm = await seek(bpm, fine / 3, fine / 40, 4); await breathe();

  // Where the beat is. Add up what happens at one spot of every beat, for every spot. A kick is low and bright at the same moment. A snare is bright without being low.
  const beat = 60 / bpm / sec, comb = (a, at, step = beat) => { let s = 0, c = 0; for (let x = at; x < n - 1; x += step) { s += read(a, x); c++; } return s / (c || 1); };
  const punch = new Float32Array(n); for (let i = 0; i < n; i++) punch[i] = Math.sqrt(h[0].hard[i] * h[3].hard[i]);
  const clap = new Float32Array(n); for (let i = 2; i < n - 2; i++) clap[i] = Math.max(0, h[3].hard[i] - Math.max(h[0].hard[i - 2], h[0].hard[i], h[0].hard[i + 2]));
  const spots = Math.round(beat), tops = []; for (const a of [all, punch, h[0].hard, h[3].hard, clap]) { if (late()) await breathe(); const c = Float32Array.from({ length: spots }, (_, i) => comb(a, i * beat / spots)), top = Math.max(...c) || 1; tops.push(c.map((v) => v / top)); }
  const score = new Float32Array(spots), weight = [0.6, 1, 0.6, 1, 1.5]; tops.forEach((c, w) => c.forEach((v, i) => { score[i] += v * weight[w]; }));
  let at = score.indexOf(Math.max(...score)) * beat / spots, peak = -1; const lean = [0, 1, 2, 3].map((q) => score[Math.round(at / beat * spots + q * spots / 4) % spots]); // how good this spot is, and the three other quarters of the beat
  for (let x = at - 4, mid = at; x <= mid + 4; x += 0.1) { const v = comb(all, x < 0 ? x + beat : x); if (v > peak) { peak = v; at = x; } }
  if (at < 0) at += beat;
  await breathe();

  // Which beat is the "one". Clues: low hits, a snare on two and four, and the places where the music changes.
  // Off-beat bass and very fast drums can fool the step above, so the quarters of the beat get a chance here too: 16 places in a bar.
  const step = beat / 4, count = Math.floor((n - 6 - at) / step), near = (a, x) => { let v = 0; for (let i = Math.max(0, Math.round(x) - 3), z = Math.min(n - 1, Math.round(x) + 3); i <= z; i++) v = Math.max(v, a[i]); return v; };
  const sums = []; for (const a of e) { const s = new Float64Array(n + 1); for (let i = 0; i < n; i++) s[i + 1] = s[i] + a[i]; sums.push(s); await breathe(); }
  const loud = (b, from, to) => { const p = Math.max(0, Math.round(from)), q = Math.min(n, Math.round(to)); return q > p ? (sums[b][q] - sums[b][p]) / (q - p) : 0; };
  const low = [], snare = [], change = [], quiet = e.map((a) => mean(a) * 0.003 + 1e-9);
  await sliced(0, count, 20, (a, z) => {
    for (let i = a; i < z; i++) {
      const x = at + i * step; low.push(near(punch, x) + near(h[0].hard, x)); snare.push(near(clap, x));
      let c = 0; for (let b = 0; b < BANDS; b++) c += Math.log((loud(b, x, x + 4 * beat) + quiet[b]) / (loud(b, x - 4 * beat, x) + quiet[b])) ** 2; change.push(i < 16 || i > count - 16 ? 0 : c);
    }
  });
  const by = (a) => { const s = new Array(16).fill(0); a.forEach((v, i) => { s[i % 16] += v; }); const m = mean(s) || 1; return s.map((v) => v / m); }, A = by(low), B = by(snare), C = by(change)
  let one = 0, bar = -Infinity; for (let p = 0; p < 16; p++) {
    const s2 = (d) => B[(p + d) % 16], two4 = Math.max((s2(4) + s2(12)) / 2, (s2(2) + s2(6) + s2(10) + s2(14)) / 4); // the second one is a fast song heard at half its speed
    const s = Math.sqrt(A[p]) + 0.5 * two4 + 1.5 * C[p] + 4 * lean[p % 4] / lean[0]; if (s > bar) { bar = s; one = p; }
  }

  // Which bar to start with: the first one where the drums are really there.
  const bars = []; for (let i = one; i + 16 <= count; i += 16) bars.push((low[i] + low[i + 4] + low[i + 8] + low[i + 12]) / 4);
  const usual = [...bars].sort((a, b) => a - b)[Math.floor(bars.length * 0.7)] ?? 0; let start = bars.findIndex((v, i) => v > usual * 0.5 && (bars[i + 1] ?? v) > usual * 0.5); if (start < 0) start = 0;
  let first = (at + (one + start * 16) * step) * sec; const phrase = PHRASE * 60 / bpm; while (first > 45 && first > phrase) first -= phrase; // a very long intro: start earlier, but keep the phrases in place

  const clear = best / full, sure = Math.max(0, Math.min(1, (clear - 0.05) / 0.5)); // how well the song repeats after whole beats
  return { bpm, first, sure };
}

// ---------- 2. Playing it ----------

// Loudness of a part of the file, from 300 short looks at it. Silent looks are left out, as they would make the file seem too quiet.
function meter(buffer, from, to) {
  const L = buffer.getChannelData(0), R = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : L, size = 2048, a = Math.max(0, Math.floor(from * buffer.sampleRate)), z = Math.min(L.length, Math.floor(to * buffer.sampleRate)), step = Math.max(size, Math.floor((z - a) / 300)), looks = [];
  for (let s = a; s + size <= z; s += step) { let m = 0, d = 0; for (let i = s; i < s + size; i++) { const p = (L[i] + R[i]) / 2, q = (L[i] - R[i]) / 2; m += p * p; d += q * q; } looks.push([m / size, d / size]); }
  const avg = (list) => list.reduce((s, [m, d]) => [s[0] + m / list.length, s[1] + d / list.length], [0, 0]), [m, d] = avg(looks), [mid, side] = avg(looks.filter(([p, q]) => p + q >= (m + d) * 0.01));
  return { power: mid + side, all: m + d, mid, side }; // (L² + R²) / 2 is the same as mid² + side²
}

// Make the loop seamless: the last 8 ms before the end melt into the 8 ms that come before the start.
function seam(buffer, from, to) {
  const n = Math.round(buffer.sampleRate * 0.008), a = Math.round(from * buffer.sampleRate), z = Math.round(to * buffer.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); for (let i = 1; i <= n; i++) { const k = (n - i) / n; if (z - i >= 0 && z - i < d.length) d[z - i] = d[z - i] * (1 - k) + (a - i >= 0 ? d[a - i] : 0) * k; } }
}

export function song(ctx, buffer, info, { band }) {
  const beat = 60 / info.bpm, first = Math.min(info.first, Math.max(0, buffer.duration - beat * 4)), room = (buffer.duration - first) / beat + 0.01;
  let long = Math.floor(room / PHRASE) * PHRASE; // the loop, in beats
  if (!long) long = [16, 8, 4, 2, 1].find((b) => b <= room) ?? room; // a short file: fewer beats, but they still fit into 32
  const whole = meter(buffer, first, first + long * beat); while (long > PHRASE && meter(buffer, first + (long - PHRASE) * beat, first + long * beat).all < whole.power * 0.01) long -= PHRASE; // do not loop over a silent ending
  const end = Math.min(buffer.duration, first + long * beat), level = meter(buffer, first, end); seam(buffer, first, end);

  // Words. This is a trick and not a real separation: it cannot know what is a voice.
  // It splits the sound into middle (what both speakers share) and sides (what differs), and turns the middle down between about 240 Hz and 7 kHz.
  // A lead voice usually sits there, but so do a snare and a solo. Its echoes, and doubled voices on the sides, stay.
  // Two shelves do it: one takes everything above 240 Hz down, the next brings everything above 7 kHz back up. At 0 dB both do nothing at all, so the full song is untouched.
  const G = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; }, shelf = (f) => { const b = ctx.createBiquadFilter(); b.type = 'highshelf'; b.frequency.value = f; return b; };
  const wide = 10 * Math.log10((level.side + 1e-12) / (level.mid + 1e-12)), depth = 5 + 9 * Math.max(0, Math.min(1, (wide + 32) / 14)); // dB. A mono file has no sides to keep, so there it is only 5
  const into = G(Math.min(16, Math.sqrt(10 ** -1.6 / (level.power + 1e-9)))), split = ctx.createChannelSplitter(2), join = ctx.createChannelMerger(2), mid = G(1), side = G(1), flip = G(-1), down = shelf(240), up = shelf(7000); // into brings every file to -16 dB
  into.channelCount = 2; into.channelCountMode = 'explicit'; into.connect(split);
  const half = [G(0.5), G(0.5), G(0.5), G(-0.5)]; [0, 1, 0, 1].forEach((c, i) => split.connect(half[i], c).connect(i < 2 ? mid : side));
  mid.connect(down).connect(up); up.connect(join, 0, 0); up.connect(join, 0, 1); side.connect(join, 0, 0); side.connect(flip).connect(join, 0, 1);
  down.gain.value = -depth; up.gain.value = depth;

  let now = null, origin = null;
  const quit = (one, t) => { if (!one) return; one.fade.gain.cancelScheduledValues(t); one.fade.gain.setTargetAtTime(0, t, 0.004); one.src.stop(t + 0.03); };
  return {
    bpm: info.bpm, depth, beats: long,
    // At time t the wall is at this beat. The song began at the 32 before its first start, and stays tied to that beat.
    start(t, wall, bpm) {
      t = Math.max(t, ctx.currentTime); quit(now, t); origin ??= Math.floor(wall / PHRASE + 1e-6) * PHRASE;
      const src = ctx.createBufferSource(), fade = G(0), place = (((wall - origin) % long) + long) % long;
      src.buffer = buffer; src.loop = true; src.loopStart = first; src.loopEnd = end; src.playbackRate.value = bpm / info.bpm;
      fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + 0.002); // no click
      src.connect(fade).connect(into); join.connect(band); src.start(t, first + place * beat); const mine = now = { src, fade };
      src.onended = () => { src.disconnect(); fade.disconnect(); if (now === mine) now = null; if (!now) join.disconnect(); };
    },
    // Like a tape: faster is also higher.
    tempo(bpm, t) { now?.src.playbackRate.setValueAtTime(bpm / info.bpm, Math.max(t, ctx.currentTime)); },
    // 0 = lean towards the instrumental, 1 = the whole song. long is how many seconds the change takes.
    words(k, t, time = 0.05) { t = Math.max(t, ctx.currentTime); for (const [p, v] of [[down.gain, -depth], [up.gain, depth]]) { p.cancelScheduledValues(t); p.setTargetAtTime(v * (1 - k), t, Math.max(0.001, time / 4)); } },
    stop(t) { quit(now, Math.max(t, ctx.currentTime)); now = null; },
  };
}

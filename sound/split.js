// A worker that takes a song apart: what repeats, and what does not.
// Electronic music is made of loops, so a bar has near twins elsewhere in the song. A singer never repeats exactly.
// For every bar we look up its most similar bars, and for every tone in it we take the middle value of them all. That is the music. The rest is mostly voice.
// rank: 3 takes the third quietest of the nine twins. lean: when in doubt, call it voice. In a test with a known answer about 15 dB of the voice was gone from the music.
// It is not perfect: a chorus that is sung the same way twice also counts as something that repeats.
const N = 4096, HALF = N / 2 + 1, PER = 84; // PER = looks per bar
const win = Float32Array.from({ length: N }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)), cos = Float32Array.from({ length: N / 2 }, (_, i) => Math.cos(2 * Math.PI * i / N)), sin = Float32Array.from({ length: N / 2 }, (_, i) => Math.sin(2 * Math.PI * i / N));
const order = Uint16Array.from({ length: N }, (_, i) => { let r = 0; for (let b = 0; b < 12; b++) r |= (i >> b & 1) << (11 - b); return r; });
function fft(re, im, way) { // way: -1 = sound to tones, 1 = tones to sound
  for (let i = 0; i < N; i++) { const j = order[i]; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= N; len <<= 1) { const h = len >> 1, s = N / len; for (let i = 0; i < N; i += len) for (let k = 0, w = 0; k < h; k++, w += s) { const a = i + k, b = a + h, c = cos[w], d = way * sin[w], x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
onmessage = ({ data: { left, right, rate, bpm, first, bars, rank = 3, sharp = 2, lean = 3 } }) => { // bars = the bar numbers to deliver, in playing order. Bar 0 starts at first
  const bar = 240 / bpm * rate, lead = Math.floor(first * rate / bar), count = Math.floor((left.length - first * rate) / bar) + lead, zero = first * rate - lead * bar, hop = bar / PER, n = left.length;
  const at = (b, f) => Math.round(zero + b * bar + f * hop) - N / 2, re = new Float32Array(N), im = new Float32Array(N);
  // The middle goes into the real part and the sides into the imaginary part, so one transform does both.
  const look = (s) => { for (let i = 0; i < N; i++) { const p = s + i, l = p >= 0 && p < n ? left[p] : 0, r = p >= 0 && p < n ? right[p] : 0; re[i] = (l + r) * 0.5 * win[i]; im[i] = (l - r) * 0.5 * win[i]; } fft(re, im, -1); };
  const mags = [new Float32Array(count * PER * HALF), new Float32Array(count * PER * HALF)];
  for (let b = 0; b < count; b++) for (let f = 0; f < PER; f++) { look(at(b, f)); const o = (b * PER + f) * HALF; for (let k = 0; k < HALF; k++) { const j = (N - k) & (N - 1), ar = (re[k] + re[j]) / 2, ai = (im[k] - im[j]) / 2, br = (im[k] + im[j]) / 2, bi = (re[j] - re[k]) / 2; mags[0][o + k] = Math.hypot(ar, ai); mags[1][o + k] = Math.hypot(br, bi); } }
  // A small fingerprint of each bar, to find its twins: 24 bands, 21 moments, on a loudness scale.
  const B = 24, T = 21, prints = Array.from({ length: count }, (_, b) => { const v = new Float32Array(B * T); for (let t = 0; t < T; t++) for (let q = 0; q < B; q++) { const lo = Math.floor(3 * Math.pow(500, q / B)), hi = Math.max(lo + 1, Math.floor(3 * Math.pow(500, (q + 1) / B))); let e = 0; for (let f = t * 4; f < t * 4 + 4; f++) for (let k = lo; k < hi; k++) e += mags[0][(b * PER + f) * HALF + k]; v[t * B + q] = Math.log(e / (hi - lo) / 4 + 0.02); } return v; });
  const far = (a, b) => { const d = new Float32Array(B * T); for (let i = 0; i < d.length; i++) d[i] = Math.min(1.2, Math.abs(prints[a][i] - prints[b][i])); let s = 0; for (const x of d) s += x; return s / d.length; };
  const long = Math.ceil(bars.length * bar), out = [new Float32Array(long), new Float32Array(long)], sum = new Float32Array(long), TW = 9, near = [], cache = new Map();
  const vals = new Float32Array(TW), gm = new Float32Array(HALF), gs = new Float32Array(HALF), low = Math.round(110 / rate * N);
  bars.forEach((name, place) => {
    const b = name + lead; if (b < 0 || b >= count) return;
    if (!cache.has(b)) cache.set(b, Array.from({ length: count }, (_, i) => [i === b ? -1 : far(b, i), i]).sort((x, y) => x[0] - y[0]).slice(0, TW)); const twins = cache.get(b); near.push(+twins[4][0].toFixed(2));
    // Two extra looks on each side, so that the pieces overlap where the song is cut.
    for (let f = -2; f <= PER + 2; f++) {
      const s = at(b, f); look(s); const g2 = Math.min(PER - 1, Math.max(0, f));
      for (let c = 0; c < 2; c++) { const g = c ? gs : gm, m = mags[c], own = (b * PER + g2) * HALF; for (let k = 0; k < HALF; k++) {
        if (k < low) { g[k] = 1; continue; } for (let t = 0; t < TW; t++) { let x = m[(twins[t][1] * PER + g2) * HALF + k], u = t - 1; while (u >= 0 && vals[u] > x) { vals[u + 1] = vals[u]; u--; } vals[u + 1] = x; }
        const mine = m[own + k] + 1e-9, music = Math.min(mine, vals[rank]), voice = (mine - music) * lean, p = (music / mine) ** sharp, q = (voice / mine) ** sharp; g[k] = p / (p + q + 1e-9); } // a little below the middle value, because the voice is there in many of the twins
      }
      for (let k = 0; k <= N / 2; k++) { const j = (N - k) & (N - 1), ar = (re[k] + re[j]) / 2 * gm[k], ai = (im[k] - im[j]) / 2 * gm[k], br = (im[k] + im[j]) / 2 * gs[k], bi = (re[j] - re[k]) / 2 * gs[k]; re[k] = ar - bi; im[k] = ai + br; if (j !== k) { re[j] = ar + bi; im[j] = br - ai; } }
      fft(re, im, 1); const o = Math.round(place * bar + f * hop) - N / 2, edge = Math.round(rate * 0.004), from = Math.max(0, Math.round(place * bar) - edge), to = Math.min(long, Math.round((place + 1) * bar) + edge);
      for (let i = 0; i < N; i++) { const p = o + i; if (p < from || p >= to) continue; const w = win[i] / N, m = re[i] * w, d = im[i] * w; out[0][p] += m + d; out[1][p] += m - d; sum[p] += win[i] * win[i]; }
    }
    postMessage({ done: (place + 1) / bars.length });
  });
  // The same bars, cut from the untouched song. Voice = song - music, so both together are exactly the song again.
  const edge = Math.round(rate * 0.004), song = [new Float32Array(long), new Float32Array(long)], w8 = new Float32Array(long);
  bars.forEach((name, place) => { const a = Math.round(zero + (name + lead) * bar), o = Math.round(place * bar), z = Math.round((place + 1) * bar); for (let i = -edge; i < z - o + edge; i++) { const p = o + i, q = a + i; if (p < 0 || p >= long) continue; const w = i < edge ? (i + edge) / (2 * edge) : i > z - o - edge ? (z - o + edge - i) / (2 * edge) : 1; if (q >= 0 && q < n) { song[0][p] += left[q] * w; song[1][p] += right[q] * w; } w8[p] += w; } });
  const pack = (get) => { const a = new Int16Array(long); for (let i = 0; i < long; i++) a[i] = Math.max(-1, Math.min(1, get(i) / 1.5)) * 32767; return a; }; // 16 bits are enough, and small enough to keep. 1.5 leaves some headroom
  const music = [0, 1].map((c) => pack((i) => out[c][i] / Math.max(0.3, sum[i]))), voice = [0, 1].map((c) => pack((i) => song[c][i] / Math.max(0.5, w8[i]) - out[c][i] / Math.max(0.3, sum[i])));
  postMessage({ music, voice, near }, [...music, ...voice].map((a) => a.buffer));
};

// The finished edit as one small file: assets/edit.dat. It is AAC sound, but with a plain name, because download managers steal files with a music name.
//   a click, then the mix, then the breaths (one backwards echo for every round)
// Encoders add a little silence in front and every browser removes a different amount of it. The click shows where the music really starts.
const RATE = 48000, CLICK = 0.25, START = 0.5, BREATH = 1.6, GAP = 0.1; // seconds
const spread = (list) => { const n = list[0].length, out = new Float32Array(n * 2); list.forEach((d, c) => { for (let i = 0; i < n; i++) out[c * n + i] = d[i]; }); return out; };

export async function write({ mix, breaths, rate }, tell) {
  if (rate !== RATE) throw new Error('The song has to be read at 48 kHz');
  const long = Math.round(START * RATE) + mix[0].length + breaths.length * Math.round((BREATH + GAP) * RATE) + RATE, sides = [0, 1].map((c) => {
    const d = new Float32Array(long), put = (from, at) => { for (let i = 0; i < from.length && at + i < long; i++) d[at + i] = from[i] / 32767 * 1.5; };
    for (let i = 0; i < 6; i++) d[Math.round(CLICK * RATE) + i] = i % 2 ? -0.95 : 0.95;
    put(mix[c], Math.round(START * RATE)); breaths.forEach((b, k) => put(b[c], Math.round(START * RATE) + mix[0].length + k * Math.round((BREATH + GAP) * RATE))); return d;
  });
  const parts = [], config = { codec: 'mp4a.40.2', sampleRate: RATE, numberOfChannels: 2, bitrate: 192000 };
  if (!globalThis.AudioEncoder || !(await AudioEncoder.isConfigSupported(config).catch(() => ({}))).supported) throw new Error('This browser cannot write the file. Open this page in Chrome or Edge');
  let bad = null; const enc = new AudioEncoder({ error: (e) => { bad = e; }, output: (chunk) => {
    const n = chunk.byteLength + 7, f = new Uint8Array(n); f.set([0xff, 0xf1, (1 << 6) | (3 << 2), (2 << 6) | (n >> 11), (n >> 3) & 255, ((n & 7) << 5) | 31, 0xfc]); chunk.copyTo(f.subarray(7)); parts.push(f); // every piece gets a 7 byte label, and that is the whole file format
  } }); enc.configure(config);
  const step = RATE; for (let i = 0; i < long; i += step) { if (bad) throw bad; const cut = sides.map((d) => d.subarray(i, i + step)); enc.encode(new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: cut[0].length, numberOfChannels: 2, timestamp: Math.round(i / RATE * 1e6), data: spread(cut) })); if (i % (step * 20) === 0) { tell?.(i / long); await new Promise((ok) => setTimeout(ok)); } }
  await enc.flush(); if (bad) throw bad; return new Blob(parts, { type: 'audio/aac' });
}
// Back into a mix and its breaths. beats: how long the mix is.
export async function read(ctx, data, beats, rounds) {
  const b = await ctx.decodeAudioData(data), rate = b.sampleRate, d = b.getChannelData(0); let top = 0, at = 0;
  for (let i = 0; i < rate * 0.45; i++) { const v = Math.abs(d[i]); if (v > top) { top = v; at = i; } }
  if (top < 0.05) throw new Error('assets/edit.dat is not an edit made by this site');
  const zero = at + Math.round((START - CLICK) * rate), size = Math.round(beats * 0.5 * rate), cut = (from, n) => { const o = ctx.createBuffer(2, n, rate); for (let c = 0; c < 2; c++) o.copyToChannel(b.getChannelData(c).subarray(from, from + n), c); return o; };
  return { mix: cut(zero, size), breaths: Array.from({ length: rounds }, (_, k) => cut(zero + size + k * Math.round((BREATH + GAP) * rate), Math.round(BREATH * rate))) };
}

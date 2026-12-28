// The edit of the song in assets/. This file holds no music, only the plan: which bars, in which order, and what the lyrics do.
//   off    only the instrumental
//   cloud  the music stays clear, the lyrics are muffled, doubled and lost in a long echo
//   clear  the song as it is
//   blur   from beat to beat: explicit words. The voice goes dull there, the music plays on
// Every row is 8 bars = 32 beats = one round of the wall. The last 3 beats of a round are the freeze, when everything goes far away.
export const PLAN = [
  { from: -8, boost: 11, lyrics: [[0, 'clear']] },                                           // the quiet intro, untouched (we enter halfway)
  { from: 0, boost: 3, lyrics: [[0, 'off']] },                                               // the riff alone
  { from: 16, boost: 1, lyrics: [[0, 'off'], [20, 'cloud']] },                               // the drums arrive, somebody is far away
  { from: 32, lyrics: [[0, 'off'], [12, 'cloud'], [24, 'clear']], blur: [[28.63, 31.46]] },                          // suddenly the words are here, and the freeze takes them
  { from: 40, lyrics: [[0, 'cloud'], [8, 'clear']], blur: [[16.11, 17.78]] },                                        // the climb
  { from: 48, lyrics: [[0, 'off'], [16, 'cloud']] },                                         // the big part, without a word at first
  { from: 56, lyrics: [[0, 'clear'], [24, 'cloud']] },
  { from: 88, boost: 2, lyrics: [[0, 'cloud'], [16, 'clear'], [24, 'cloud']] },              // the floor drops away
  { from: 96, lyrics: [[0, 'clear'], [16, 'off'], [24, 'cloud']] },                          // the biggest part
  { from: 104, lyrics: [[0, 'cloud'], [8, 'off'], [20, 'cloud']] },                          // drums and fog, then back to the riff
];
export const ENTER = 16, AGAIN = 32; // start at this beat of the plan, and when it is over go back to this one
export const fits = (info, seconds) => Math.abs(info.bpm - 120) < 0.3 && Math.abs(seconds - 272) < 6 && Math.abs(info.first - 16.1) < 1; // is it that song?
const PHRASE = 32, TOTAL = PLAN.length * PHRASE, bars = PLAN.flatMap((p) => Array.from({ length: 8 }, (_, i) => p.from + i));

// Take the song apart in the background. Slow, but only once per song.
export const separate = (buffer, info, tell) => new Promise((ok, no) => {
  tell?.(0); const w = new Worker(new URL('./split.js', import.meta.url)), left = buffer.getChannelData(0).slice(), right = buffer.getChannelData(buffer.numberOfChannels - 1).slice();
  w.onerror = (e) => { w.terminate(); no(new Error(e.message)); }; w.onmessage = ({ data }) => { if (data.done) return tell?.(data.done); w.terminate(); ok({ music: data.music, voice: data.voice, rate: buffer.sampleRate }); };
  w.postMessage({ left, right, rate: buffer.sampleRate, bpm: info.bpm, first: info.first, bars }, [left.buffer, right.buffer]);
});

const G = (c, v = 1) => { const g = c.createGain(); g.gain.value = v; return g; }, F = (c, type, f, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }, P = (c, v) => { const p = c.createStereoPanner(); p.pan.value = v; return p; };
const unpack = (c, sides, rate) => { const b = c.createBuffer(2, sides[0].length, rate); sides.forEach((d, i) => { const o = b.getChannelData(i); for (let k = 0; k < d.length; k++) o[k] = d[k] / 32767 * 1.5; }); return b; };
const pack = (b) => [0, 1].map((c) => Int16Array.from(b.getChannelData(c), (v) => Math.max(-1, Math.min(1, v / 1.5)) * 32767));
// A very long, soft echo. It is slow to arrive, so the words have no edges left.
function fog(c, long) { const n = Math.floor(c.sampleRate * long), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let s = 0, seed = 1234 + k * 777; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; const p = i / n; s += (seed / 1073741823.5 - 1 - s) * (0.4 * Math.exp(-p * 4) + 0.04); d[i] = s * Math.min(1, i / (c.sampleRate * 0.09)) * Math.exp(-p * 5) * (1 - p) * 2; } } return b; }

// Mix the whole edit once and keep the result as a file. Playing it back costs almost nothing.
// It is one round longer than the plan: the round after the jump back, now with the echoes of the last one in it. The loop uses that round.
const LOOP_FROM = AGAIN + PHRASE, LOOP_TO = TOTAL + PHRASE, spb = 0.5, VOL = 0.62;
const ROUNDS = [...PLAN, PLAN[1]], TAIL = 6; // seconds of echo that run on after a round
// Every round is mixed on its own, four at a time, and its echoes are added on top of the next one. That gives the same sound as one long mix, much sooner.
async function mixRound(i, parts, fogged) {
  const rate = parts.rate, c = new OfflineAudioContext(2, Math.round((PHRASE * spb + TAIL) * rate), rate), from = Math.round((i < PLAN.length ? i : 1) * PHRASE * spb * rate), size = Math.round(PHRASE * spb * rate), part = (sides) => unpack(c, sides.map((d) => d.subarray(from, from + size)), rate);
  const out = G(c, VOL * 10 ** ((ROUNDS[i].boost ?? 0) / 20)), song = G(c), lips = G(c), clear = G(c, 0), cloud = G(c, 0), air = G(c, 0.04); out.connect(c.destination); song.connect(out); const open = G(c), dull = G(c, 0); lips.connect(open).connect(clear).connect(out); lips.connect(F(c, 'lowpass', 420)).connect(dull).connect(out);
  for (const [a, b] of ROUNDS[i].blur ?? []) for (const [p, inside, after] of [[open.gain, 0, 1], [dull.gain, 0.9, 0]]) { p.setValueAtTime(after, a * spb - 0.012); p.linearRampToValueAtTime(inside, a * spb); p.setValueAtTime(inside, b * spb); p.linearRampToValueAtTime(after, b * spb + 0.015); }
  for (const [sides, to] of [[parts.music, song], [parts.voice, lips]]) { const s = c.createBufferSource(); s.buffer = part(sides); s.connect(to); s.start(); }
  // The cloud: muffle the words, make two copies that drift apart, let them bounce from side to side, and send everything into the fog.
  const deep = c.createConvolver(), mist = G(c, 0.5), soft = F(c, 'lowpass', 900, 0.9), dark = F(c, 'lowpass', 1500), body = G(c, 0.13); deep.buffer = fogged; deep.connect(mist).connect(out); body.connect(out); lips.connect(cloud).connect(F(c, 'highpass', 190)).connect(soft).connect(dark);
  const drift = c.createOscillator(), by = G(c, 260), wide = c.createOscillator(); drift.frequency.value = 0.09; drift.connect(by).connect(soft.frequency); drift.start(); wide.frequency.value = 0.31; wide.start(); // the filter opens and closes very slowly, like weather
  for (const [late, pan, k] of [[0.021, -0.75, 0.0032], [0.034, 0.75, -0.0032]]) { const d = c.createDelay(0.1), m = G(c, k); d.delayTime.value = late; wide.connect(m).connect(d.delayTime); dark.connect(d).connect(P(c, pan)).connect(body); d.connect(deep); }
  const left = c.createDelay(1), right = c.createDelay(1), again = G(c, 0.5), echo = G(c, 0.35); left.delayTime.value = right.delayTime.value = spb * 0.75; dark.connect(echo).connect(left).connect(right).connect(again).connect(left); left.connect(P(c, -0.8)).connect(body); right.connect(P(c, 0.8)).connect(body);
  song.connect(air).connect(F(c, 'highpass', 700)).connect(deep); // the song's own shimmer, which swells just before something changes
  // The plan of this round, written onto the time line. Clear words arrive at once, the cloud rolls in and out.
  const go = (p, v, t, long) => p.setTargetAtTime(v, t, long / 4), level = { clear: [1, 0], cloud: [0, 1.9], off: [0, 0] }; let was = i ? ROUNDS[i - 1].lyrics.at(-1)[1] : ROUNDS[0].lyrics[0][1]; [clear.gain.value, cloud.gain.value] = level[was];
  for (const [b, name] of ROUNDS[i].lyrics) { const t = b * spb; if (b >= 2) { go(air.gain, 0.4, t - 2 * spb, 2 * spb); go(air.gain, 0.04, t, 3 * spb); } if (name === was) continue; go(clear.gain, level[name][0], t, name === 'clear' ? 0.012 : 0.25 * spb); go(cloud.gain, level[name][1], t, name === 'cloud' ? (was === 'clear' ? 0.3 : 1.5) * spb : 0.5 * spb); was = name; }
  return c.startRendering();
}
export async function bake(parts, tell) {
  const rate = parts.rate, mix = new AudioBuffer({ numberOfChannels: 2, length: Math.round(LOOP_TO * spb * rate), sampleRate: rate }), fogged = fog(new OfflineAudioContext(2, 1, rate), 5.5); let next = 0, done = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (next < ROUNDS.length) { const i = next++, r = await mixRound(i, parts, fogged), at = Math.round(i * PHRASE * spb * rate); for (let k = 0; k < 2; k++) { const d = r.getChannelData(k), o = mix.getChannelData(k); for (let n = 0; n < d.length && at + n < o.length; n++) o[at + n] += d[n]; } tell?.(++done / ROUNDS.length); } }));
  // One breath in before every return: the first beat of the next round, echoing backwards.
  const breaths = []; for (let i = 0; i <= PLAN.length; i++) { const o = new OfflineAudioContext(2, Math.round(rate * 1.6), rate), s = o.createBufferSource(), b = o.createBuffer(2, Math.round(rate * 0.5), rate), v = o.createConvolver(), at = Math.round(i * PHRASE * spb * rate);
    for (let k = 0; k < 2; k++) b.copyToChannel(mix.getChannelData(k).slice(at, at + b.length).reverse(), k); v.buffer = fog(o, 1.6); s.buffer = b; s.connect(F(o, 'highpass', 220)).connect(v).connect(o.destination); s.start(); const r = await o.startRendering(); let top = 1e-6;
    for (let k = 0; k < 2; k++) { const d = r.getChannelData(k).reverse(); for (let n = 0; n < d.length; n++) { d[n] *= (n / d.length) ** 3 * Math.min(1, (d.length - n) / (rate * 0.012)); top = Math.max(top, Math.abs(d[n])); } } for (let k = 0; k < 2; k++) { const d = r.getChannelData(k); for (let n = 0; n < d.length; n++) d[n] *= 0.42 / top; } breaths.push(pack(r)); }
  return { mix: pack(mix), breaths, rate };
}


export const BEATS = LOOP_TO, BREATHS = PLAN.length + 1;
export function edit(ctx, tape, { band, close }) {
  const { mix, breaths } = tape; let now = null, origin = null, breath = null;
  const place = (wall) => { const e = wall - origin; return e < LOOP_TO ? e : LOOP_FROM + (e - LOOP_TO) % (LOOP_TO - LOOP_FROM); }; // which beat of the edit the wall is on
  const quit = (one, t) => { if (!one) return; one.fade.gain.setTargetAtTime(0, t, 0.006); one.s.stop(t + 0.04); };
  return {
    bpm: 120, edited: true,
    lyrics(wall) { if (origin === null) return ''; const p = place(wall), i = Math.floor(p / PHRASE); return (PLAN[i] ?? PLAN[1]).lyrics.reduce((s, [b, name]) => b <= p % PHRASE ? name : s, 'off'); },
    start(t, wall, bpm) { t = Math.max(t, ctx.currentTime); quit(now, t); origin ??= Math.floor(wall / PHRASE + 1e-6) * PHRASE; const s = ctx.createBufferSource(), fade = G(ctx, 0); s.buffer = mix; s.loop = true; s.loopStart = LOOP_FROM * spb; s.loopEnd = LOOP_TO * spb; s.playbackRate.value = bpm / 120; fade.gain.setValueAtTime(0, t); fade.gain.linearRampToValueAtTime(1, t + 0.004); s.connect(fade).connect(band); s.start(t, place(wall) * spb); now = { s, fade }; },
    hold() { breath?.stop(); breath = null; },
    inhale(t, end, wall) { this.hold(); const b = breaths[Math.floor(place(wall) / PHRASE) % breaths.length], s = ctx.createBufferSource(), from = end - b.duration; s.buffer = b; s.connect(close); from >= t ? s.start(from) : s.start(t, Math.min(t - from, b.duration)); breath = s; },
    tempo(bpm, t) { now?.s.playbackRate.setValueAtTime(bpm / 120, Math.max(t, ctx.currentTime)); }, // like a tape: faster is also higher
    stop(t) { this.hold(); quit(now, Math.max(t, ctx.currentTime)); now = null; },
  };
}

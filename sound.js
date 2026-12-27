// The sound of the wall: one song, the edit in assets/edit.dat. Only the opening adds something of its own. While the song plays, the music is the clock and the pictures follow it.
//   room.js   near and far: the filter, the hall, the echoes
//   edit.js   which part of the song plays when, and what the lyrics do
//   tape.js   the finished edit as a file
//   zip.js    the blades and the zipper of the opening
import { room } from './sound/room.js';
import { edit, ENTER, BEATS, BREATHS } from './sound/edit.js';
import { read } from './sound/tape.js';
import { zipper } from './sound/zip.js';

let ctx, out, hall, blade, song = null, wanted = false, behind = 0;
const at = { time: 0, beat: 0, bpm: 120 }; // one known moment: at this second of audio, the wall was at this beat
const beatAt = (t) => at.beat + (t - at.time) * at.bpm / 60, timeOf = (b) => at.time + (b - at.beat) * 60 / at.bpm;
const anchor = (beat, bpm) => { at.time = ctx.currentTime; at.beat = beat; at.bpm = bpm; };
export const on = () => wanted && ctx?.state === 'running';
// The beat that is reaching your ears right now. If the clock of the audio stands still (headphones pulled out, Bluetooth gone) this is null and the pictures go on by themselves.
let last = -1, moved = 0, lost = false, asked = false, gone = 0;
export function now() {
  const ms = performance.now(); if (!on()) { last = -1; if (!wanted) gone = 0; else if (!gone) gone = ms; else if (ms - gone > 300) lost = true; return null; } // wanted, but silenced from outside: a phone call, for example
  gone = 0; const t = ctx.currentTime; if (last < 0) moved = ms;
  if (t !== last) { last = t; moved = ms; } else if (ms - moved > 300) lost = true;
  return lost ? null : beatAt(t - Math.min(0.12, ctx.outputLatency || ctx.baseLatency || 0));
}
export const returned = () => lost && !asked && on() && ctx.currentTime !== last && (asked = true); // the clock runs again: the song has to be put back on the beat

function build() { if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); out = ctx.createGain(); out.gain.value = 0; out.connect(ctx.destination); hall = room(ctx, out); blade = zipper(ctx, hall.close); } }
// Browsers can keep a page silent until the first click or key. This asks, and says whether sound is allowed right now.
export async function wake(patience = 350) { build(); await Promise.race([ctx.resume(), new Promise((ok) => setTimeout(ok, patience))]); return ctx.state === 'running'; }
// Fetches the song. Returns { bpm, lead }, or null if there is none.
export async function tape(tell) {
  const base = new URL('./assets/', import.meta.url), { edit: file } = await (await fetch(new URL('list.json', base), { cache: 'no-cache' })).json(); if (!file) return null;
  const res = await fetch(new URL(file, base)); if (!res.ok) throw Error(`The song: ${res.status}`); const all = +res.headers.get('content-length') || 4.8e6, parts = []; let got = 0;
  for (const reader = res.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; tell?.(Math.min(1, got / all)); }
  if (!got) return null; build(); song = edit(ctx, await read(ctx, await new Blob(parts).arrayBuffer(), BEATS, BREATHS), hall); return { bpm: 120, lead: ENTER };
}
let turn = 0; // two quick clicks: only the last one counts
export async function toggle(want, beat = 0, bpm = 120) {
  if (!song) return; build(); const mine = ++turn;
  if (want) { await ctx.resume(); if (mine !== turn) return; anchor(beat, bpm); hall.tempo(bpm, ctx.currentTime); wanted = true; lost = asked = false; last = -1; song.start(ctx.currentTime, beat, bpm); hall.far(behind, ctx.currentTime, 0.05); book(); if (document.hidden) ctx.suspend(); }
  out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(want ? 0.85 : 0, ctx.currentTime, 0.04);
  if (!want) { wanted = false; await new Promise((ok) => setTimeout(ok, 220)); if (mine === turn) { blade.quiet(); song.stop(ctx.currentTime); await ctx.suspend(); } }
}
export function tempo(bpm) { if (!on()) return; const t = ctx.currentTime; anchor(beatAt(t), bpm); hall.tempo(bpm, t); song.tempo(bpm, t); book(); if (until !== null && timeOf(until) > t) { hall.far(behind, t, 0.05); hall.far(0, timeOf(until), 0.02); song.inhale(t, timeOf(until) - 0.03, until); } }
// The song walks away and comes back. Coming back is instant, and that is what makes it hit.
let until = null; // the beat on which a freeze ends
export function far(k, beats = 0.6, end = null) { // 1 = behind the wall, 2 = washed away
  behind = k; until = k ? end : null; if (!on()) return; const t = ctx.currentTime; song.hold(); hall.far(k, t, k ? beats * 60 / at.bpm : 0.03);
  if (until !== null) { const home = timeOf(until); if (home > t) { hall.far(0, home - 0.004, 0.02); song.inhale(t, home - 0.03, until); } } // the return is booked on the audio clock, so its first drum is never muffled
}
// The opening, written onto the audio clock: a cut every half beat, left to right. The name lands on cut 11, and the wall opens on cut 13.
let first = null; // { beat, letters } of the opening that is running
export const opening = (beat, letters) => { first = { beat, letters }; book(); }, skip = () => { first = null; blade?.quiet(); };
function book() { // writes every cut that is still ahead. Again when the tempo changes or the sound comes back
  if (!first || !on()) return; const { beat, letters } = first, now = ctx.currentTime, when = (n) => timeOf(beat + n / 2), zip = (n, how, late = 0) => { const t = when(n) + late; if (t > now - 0.03) blade.zip(t, how); }; blade.quiet();
  for (let i = 0; i < letters; i++) zip(i, { up: i % 2 === 1, pan: (i / (letters - 1) * 2 - 1) * 0.7 });
  zip(11, { loud: 1.2 }); const from = Math.max(now, when(11) + 0.09), long = when(13) - from; if (long > 0.1) blade.pull(from, long); zip(13, { up: true, pan: -0.5 }); zip(13, { pan: 0.5, loud: 1.2 }, 0.045);
}
export const zip = () => { if (on()) blade.zip(ctx.currentTime); };
export const lyrics = () => song?.lyrics(now() ?? 0);
for (const touch of ['pointerup', 'keydown']) addEventListener(touch, () => { if (wanted && !document.hidden && ctx.state !== 'running') ctx.resume(); }); // and any touch brings it back
document.addEventListener('visibilitychange', () => { if (!ctx || !wanted) return; document.hidden ? ctx.suspend() : ctx.resume(); }); // no music from a tab nobody looks at

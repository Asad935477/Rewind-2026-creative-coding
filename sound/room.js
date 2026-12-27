// The room the music plays in. near = you are standing in front of the speakers. far = you hear it through a wall, a long way down a hall.
// Everything passes through here, so one number, far, can push the whole song away and pull it back.
const curve = (n, f) => Float32Array.from({ length: n }, (_, i) => f(i / (n - 1) * 2 - 1));

// A hall made from noise: thousands of tiny echoes that get quieter and duller. No recording is needed.
function hall(ctx, long = 4.2) {
  const n = Math.floor(ctx.sampleRate * long), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let soft = 0, seed = 7 + c * 91; for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; const p = i / n, white = seed / 1073741823.5 - 1, dull = 0.75 * Math.exp(-p * 5) + 0.035; soft += (white - soft) * dull; d[i] = i < ctx.sampleRate * 0.012 ? 0 : soft * Math.pow(1 - p, 2.2) * Math.exp(-p * 3.4) / Math.sqrt(dull); } }
  return b;
}
export function room(ctx, dest) {
  const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; }, F = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const master = G(0.8), glue = ctx.createDynamicsCompressor(), safe = ctx.createWaveShaper(); glue.threshold.value = -14; glue.ratio.value = 3; glue.attack.value = 0.006; glue.release.value = 0.16;
  safe.curve = curve(2048, (x) => Math.tanh(x * 1.15) / Math.tanh(1.15) * 0.94); master.connect(glue).connect(safe).connect(dest); // the last step rounds off peaks, so nothing can ever clip
  const verb = ctx.createConvolver(); verb.buffer = hall(ctx); const wet = F('lowpass', 5200), thin = F('highpass', 160), hallOut = G(0.9); verb.connect(thin).connect(wet).connect(hallOut).connect(master);
  // band: everything that has to disappear behind the wall. voice: goes less far. close: never goes away (the heartbeat, the blade).
  const band = G(), wall = F('lowpass', 19000, 0.8), dry = G(1), send = G(0.07); band.connect(wall); wall.connect(dry).connect(master); wall.connect(send).connect(verb);
  const voice = G(), mouth = F('lowpass', 9000), said = G(0.8), lost = G(0.25); voice.connect(mouth); mouth.connect(said).connect(master); mouth.connect(lost).connect(verb);
  const left = ctx.createDelay(2), right = ctx.createDelay(2), again = G(0.46), sideL = ctx.createStereoPanner(), sideR = ctx.createStereoPanner(), echo = G(0.12), dull = F('lowpass', 2600); sideL.pan.value = -0.8; sideR.pan.value = 0.8;
  mouth.connect(echo).connect(left); left.connect(dull).connect(right); right.connect(again).connect(left); left.connect(sideL).connect(verb); right.connect(sideR).connect(verb); left.connect(sideL); const tail = G(); sideL.connect(tail).connect(master); right.connect(sideR).connect(tail);
  const close = G(); close.connect(master);
  const drift = G(0); wall.connect(drift).connect(left); // washed away: the whole song runs into the echoes, not only the voice
  const go = (p, v, t, long) => { p.cancelScheduledValues(t); p.setTargetAtTime(v, t, long / 4); };
  let away = 0, soaked = false, dried = -1;
  // Coming back from the wash is completely dry: what still rings in the hall and in the echoes is cut off, and both open again once they are empty.
  const dryOff = (t) => { dried = t; go(tail.gain, 0, t, 0.03); tail.gain.setTargetAtTime(1, t + 4, 0.3); go(hallOut.gain, 0, t, 0.03); hallOut.gain.setTargetAtTime(0.9, t + 4.4, 0.5); };
  return {
    band, voice, close, get away() { return away; },
    tempo(bpm, t) { const e = 60 / bpm * 0.75; go(left.delayTime, e, t, 0.05); go(right.delayTime, e, t, 0.05); },
    far(k, t = ctx.currentTime, long = 0.35) { // k: 0 = here, 1 = behind the wall, 2 = washed away: hardly anything left but hall and echo
      const wash = k === 2; if (k) { soaked = wash; dried = -1; go(tail.gain, 1, t, 0.03); go(hallOut.gain, 0.9, t, 0.03); } else if (soaked || dried > t) { soaked = false; dryOff(t); } if (wash) k = 0; go(drift.gain, wash ? 0.26 : 0, t, long);
      away = k; go(wall.frequency, wash ? 2400 : 19000 * Math.pow(340 / 19000, k), t, long); go(wall.Q, 0.8 + k * 1.6, t, long); go(dry.gain, wash ? 0.06 : 1 - 0.62 * k, t, long); go(send.gain, wash ? 0.62 : 0.07 + 0.95 * k, t, long);
      go(said.gain, 0.8 - 0.55 * k, t, long); go(lost.gain, 0.25 + 0.85 * k, t, long); go(echo.gain, 0.12 + 0.4 * k, t, long); go(mouth.frequency, 9000 - 6400 * k, t, long); go(wet.frequency, 5200 - 2400 * k, t, long);
    },
  };
}

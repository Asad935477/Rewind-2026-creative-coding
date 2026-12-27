// The sounds of the opening. A blade on every letter, then a zipper that pulls the wall open. Made here, nothing is recorded.
export function zipper(ctx, to) {
  const n = ctx.sampleRate, noise = ctx.createBuffer(1, n, n), d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const G = (v, next) => { const g = ctx.createGain(); g.gain.value = v; g.connect(next); return g; };
  const hiss = (t, end, next) => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.connect(next); run(s, t, end, Math.random()); };
  const band = (f, q, next) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; b.connect(next); return b; };
  const live = new Set(), run = (s, t, end, ...from) => { s.start(t, ...from); s.stop(end); live.add(s); s.onended = () => live.delete(s); };
  const side = (v) => { const p = ctx.createStereoPanner(); p.pan.value = v; p.connect(to); return p; };
  return {
    quiet() { for (const s of live) s.stop(); live.clear(); }, // also those that have not started yet
    // The blade: a very short hiss and two tiny metal tones, gone after 70 ms. A zip falls, a zap climbs.
    zip(t, { up = false, pan = 0, loud = 1 } = {}) {
      t = Math.max(t, ctx.currentTime); const out = side(pan), g = G(0, out), b = band(9000, 1.1, g), ring = G(0, out), [a, z] = up ? [2600, 9500] : [9500, 2600];
      b.frequency.setValueAtTime(a, t); b.frequency.exponentialRampToValueAtTime(z, t + 0.06); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4 * loud, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07); hiss(t, t + 0.08, b);
      ring.gain.setValueAtTime(0.05 * loud, t); ring.gain.exponentialRampToValueAtTime(0.0005, t + 0.07);
      for (const f of [3170, 4790]) { const o = ctx.createOscillator(); o.frequency.value = f * (up ? 1.12 : 1); o.connect(ring); run(o, t, t + 0.08); }
    },
    // The zipper: one tooth after the other, faster and higher, and it stops dead at the end.
    pull(t, long) {
      const end = t + long, g = G(0, to), b = band(900, 1.6, g); b.frequency.setValueAtTime(900, t); b.frequency.exponentialRampToValueAtTime(7500, end); hiss(t, end, b);
      for (let x = 0, gap = 0.05; x < long - 0.02; x += gap, gap = Math.max(0.013, gap * 0.95)) { const at = t + x, v = 0.1 + 0.32 * (x / long) ** 1.5; g.gain.setValueAtTime(v, at); g.gain.exponentialRampToValueAtTime(v * 0.12, at + gap * 0.8); }
      g.gain.setValueAtTime(0, end - 0.004);
    },
  };
}

'use strict';
// Morning air, a gas burner for each rising balloon, and a small metal sound when the lantern moves. All made in code.
const Sound = (() => {
  let ctx, out, burners = [], on = true;
  function noise() { const b = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = 0.97 * l + 0.03 * (Math.random() * 2 - 1); d[i] = l * 6; } const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random() * 4); return s; }
  function start() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = on ? 0.7 : 0; out.connect(ctx.destination);
    const wind = noise(), wf = ctx.createBiquadFilter(), wg = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain(); wf.type = 'lowpass'; wf.frequency.value = 380; wg.gain.value = 0.045; lfo.frequency.value = 0.07; lg.gain.value = 0.018; lfo.connect(lg).connect(wg.gain); lfo.start(); wind.connect(wf).connect(wg).connect(out);
    burners = [310, 380, 460].map((f, i) => { const s = noise(), bp = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 0.5; g.gain.value = 0; p.pan.value = (i - 1) * 0.5; s.connect(bp).connect(g).connect(p).connect(out); return g; });
  }
  const burn = (ls) => { if (ctx) burners.forEach((g, i) => g.gain.setTargetAtTime((ls[i] || 0) * 0.34, ctx.currentTime, 0.12)); };
  function ping(f, len, vol) { if (!ctx) return; const t = ctx.currentTime; [[1, 1], [2.76, 0.35], [5.4, 0.12]].forEach(([m, v]) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len / m ** 0.5); o.connect(g).connect(out); o.start(t); o.stop(t + len); }); }
  return { get on() { return on; }, start, burn, toggle() { on = !on; if (ctx) out.gain.setTargetAtTime(on ? 0.7 : 0, ctx.currentTime, 0.05); return on; }, slide: () => ping(1250, 0.5, 0.06), saved: () => ping(620, 0.9, 0.08), arrive: () => { ping(520, 2.4, 0.13); setTimeout(() => ping(780, 2.6, 0.1), 170); }, miss: () => ping(240, 0.5, 0.06) };
})();

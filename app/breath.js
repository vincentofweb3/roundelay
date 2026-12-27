'use strict';
// Turns the SDK's chest trace (no fixed scale, no fixed direction) into a breath level from 0 (empty) to 1 (full).
(function (root) {
  const WINDOW = 14000, SMOOTH = 110;
  const at = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.round(q * (sorted.length - 1))))];

  class BreathReader {
    constructor() { this.sign = 1; this.reset(); }
    reset() { this.pts = []; this.smooth = null; this.level = 0; this.usual = 0; this.lastT = 0; }
    // t in milliseconds, v is the raw trace value
    push(t, v) {
      if (!Number.isFinite(v) || !Number.isFinite(t) || t <= this.lastT) return this.level;
      const gap = t - this.lastT; this.lastT = t;
      if (gap > 2000 && this.pts.length) { this.pts = []; this.smooth = null; } // a new session has a new baseline
      this.smooth = this.smooth === null ? v : this.smooth + (v - this.smooth) * (1 - Math.exp(-gap / SMOOTH));
      this.pts.push({ t, v: this.smooth });
      while (this.pts[0].t < t - WINDOW) this.pts.shift();
      if (this.pts.length < 20) return this.level;
      const k = this.drift(t);
      const s = this.pts.map((p) => p.v + k * (t - p.t)).sort((a, b) => a - b), lo = at(s, 0.06), hi = at(s, 0.94);
      let span = hi - lo; const mid = (hi + lo) / 2;
      if (t - this.pts[0].t > 6000) this.usual = this.usual ? this.usual + (span - this.usual) * Math.min(1, gap / 20000) : span;
      span = Math.max(span, this.usual * 0.45, 1e-9); // resting between breaths must not turn noise into breaths
      this.level = Math.min(1, Math.max(0, 0.5 + (this.sign * (this.smooth - mid)) / span));
      return this.level;
    }
    // Slow slumping moves the whole trace. Compare its middle a few breaths apart, and level it out.
    drift(t) {
      const age = t - this.pts[0].t; if (age < 10000) return 0;
      const mid = (a, b) => { const w = this.pts.filter((p) => p.t >= a && p.t <= b).map((p) => p.v); return w.length ? (Math.max(...w) + Math.min(...w)) / 2 : null; };
      const cut = this.pts[0].t + age / 2, x = mid(0, cut), y = mid(cut, t);
      return x === null || y === null ? 0 : ((y - x) / (age / 2)) * 0.8;
    }
    // The person follows a guide; learn which way their trace moves when they breathe in.
    learn(guide, from) {
      const m = direction(this.pts.filter((p) => p.t >= from), guide);
      if (!m || Math.abs(m.r) < 0.55) return null;
      this.sign = m.r < 0 ? -1 : 1;
      return m;
    }
  }

  // Strongest match, either way up, between the trace and a guide that people follow 0 to 1.3 s late.
  function direction(pts, guide) {
    if (pts.length < 60) return null;
    const mean = pts.reduce((a, p) => a + p.v, 0) / pts.length; let best = null;
    for (let lag = 0; lag <= 1300; lag += 100) {
      const g = pts.map((p) => guide(p.t - lag)), mg = g.reduce((a, b) => a + b, 0) / g.length;
      let gy = 0, gg = 0, yy = 0;
      pts.forEach((p, i) => { gy += (g[i] - mg) * (p.v - mean); gg += (g[i] - mg) ** 2; yy += (p.v - mean) ** 2; });
      const r = gg && yy ? gy / Math.sqrt(gg * yy) : 0;
      if (!best || Math.abs(r) > Math.abs(best.r)) best = { r, lag };
    }
    return best;
  }
  // A loop is four of your own breaths, kept to a playable length.
  const loopSeconds = (rate) => (rate >= 4 && rate <= 40 ? Math.min(28, Math.max(15, 240 / rate)) : 20);
  const api = { BreathReader, direction, loopSeconds };
  if (typeof module !== 'undefined') module.exports = api; else root.Breath = api;
})(typeof self !== 'undefined' ? self : this);

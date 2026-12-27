'use strict';
// Draws the flight: a real sunrise photograph with balloons rendered under the same light. World size is 1400 x 788.
const Scene = (() => {
  const VW = 1400, VH = 788, GROUND = 668, ASPECT = 720 / 940, BASE = 915 / 940;
  const COLORS = { red: '#ff7a5c', teal: '#5fd0c4', gold: '#ffc14d', navy: '#dfe9f3' };
  const design = (kinds, i) => (kinds[i] === 'down' ? 'navy' : ['red', 'teal', 'gold'][i]);
  const img = {}; let ready = false, c, W, H, S = 1, ox = 0, oy = 0, view = null, time = 0;
  const load = (n, src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { img[n] = i; ok(); }; i.onerror = no; i.src = src; });
  const loaded = Promise.all([load('field', 'img/field.jpg'), load('lantern', 'img/lantern.png'), load('post', 'img/post.png'), ...Object.keys(COLORS).flatMap((d) => [load(`${d}-off`, `img/${d}-off.png`), load(`${d}-lit`, `img/${d}-lit.png`)])]).then(() => { ready = true; });

  // Pictures are resized once and reused, which keeps slow computers free for the camera.
  const cache = new Map();
  function sized(name, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h)); const old = cache.get(name);
    if (old && old.width === w && old.height === h) return old;
    const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img[name], 0, 0, w, h); cache.set(name, k); return k;
  }
  let mist;
  function mistPicture() {
    mist = document.createElement('canvas'); mist.width = 700; mist.height = 90; const x = mist.getContext('2d');
    for (let i = 0; i < 26; i++) { const px = 60 + (i * 137) % 580, py = 38 + (i * 53) % 22, r = 34 + (i * 29) % 40; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(236,232,222,.085)'); g.addColorStop(1, 'rgba(236,232,222,0)'); x.save(); x.translate(0, py); x.scale(1, 0.42); x.translate(0, -py); x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); x.restore(); }
  }
  const spots = (n) => (n === 3 ? [250, 590, 930] : [400, 800]);
  const beside = (n) => (n === 3 ? [705, 930, 1155] : [800, 1100]); // when a panel of text covers the left
  let xs = null, tall = 320;
  const postX = (n) => (n === 3 ? 1205 : 1130);

  function rope(a, b, slack) {
    const sag = 10 + slack * 46, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + sag * 2;
    c.strokeStyle = 'rgba(28,24,20,.82)'; c.lineWidth = 2; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(mx, my, ...b); c.stroke();
    return (t) => { const u = 1 - t; return [u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]]; };
  }
  function glow(x, y, r, a) { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,196,110,${a})`); g.addColorStop(0.4, `rgba(255,170,80,${a * 0.3})`); g.addColorStop(1, 'rgba(255,160,70,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }

  function frame(canvas, s, dt) {
    const dpr = Math.min(s.lite ? 1 : 2, devicePixelRatio || 1); c = canvas.getContext('2d', { alpha: false });
    W = canvas.clientWidth; H = canvas.clientHeight; const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
    if (!ready || !W || !H) return;
    if (!mist) mistPicture();
    if (!s.still) time += dt;
    // Fill the space above the panel.
    const visible = Math.max(200, H - s.panel), want = { s: Math.max(W / VW, visible / VH), f: 700 };
    if (!view || s.still) view = want; else { const k = 1 - Math.exp(-dt * 3.5); view = { s: view.s + (want.s - view.s) * k, f: view.f + (want.f - view.f) * k }; if (Math.abs(view.s - want.s) < 0.002) view.s = want.s; }
    S = Math.max(view.s, W / VW); ox = Math.min(0, Math.max(W - VW * S, W / 2 - view.f * S)); oy = Math.min(0, visible - VH * S);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'medium';
    const px = S * dpr, field = sized('field', VW * want.s * dpr, VH * want.s * dpr);
    c.drawImage(field, ox, oy, VW * S, VH * S);
    if (oy + VH * S < H) { c.fillStyle = '#12191d'; c.fillRect(0, oy + VH * S, W, H); }
    c.save(); c.translate(ox, oy); c.scale(S, S);
    for (const [x, y, w, v] of [[-120, 452, 900, 7], [520, 470, 1000, -5]]) c.drawImage(mist, x + Math.sin(time / 19 + x) * v * 9, y, w, 92);

    const n = s.heights.length, goal = s.single ? [1010, 1010, 1010] : s.beside ? beside(n) : spots(n), hook = [postX(n) - 34, GROUND - 146];
    if (!xs || xs.length < 3 || s.still) xs = [...goal, 1200].slice(0, 3); for (let i = 0; i < n; i++) xs[i] += (goal[i] - xs[i]) * (1 - Math.exp(-dt * 3.5));
    const room = VH - 24 - Math.max(0, VH - visible / S) - (VH - GROUND), big = s.single ? 400 : s.beside ? 335 : Math.min(330, room * 0.63); // tall enough to see, short enough to rise
    tall += (big - tall) * (s.still ? 1 : 1 - Math.exp(-dt * 3.5)); const LIFT = s.beside ? 170 : Math.min(190, room - big * 0.975);
    const sway = (i) => (s.still ? 0 : Math.sin(time * 0.62 + i * 2.1) * 5);
    const at = xs.slice(0, n).map((x, i) => [x + sway(i), GROUND - 6 - (s.show[i] ? s.heights[i] : 0) * LIFT]);
    for (let i = 0; i < n; i++) { const h = s.show[i] ? s.heights[i] : 0; c.fillStyle = `rgba(14,18,8,${0.34 - h * 0.2})`; c.beginPath(); c.ellipse(xs[i] - 6 - h * 26, GROUND + 8 + h * 12, 30 + h * 70, 6 + h * 9, 0, 0, 7); c.fill(); }
    if (!s.beside) c.drawImage(sized('post', 84 * px, 173.6 * px), postX(n) - 42, GROUND - 160, 84, 173.6);

    // Lines run basket to basket, then to the post. The lantern slides whichever way is down.
    const tie = at.map((p) => [p[0] + 11, p[1] - 7]), lines = [];
    for (let i = 0; i < n && !s.single; i++) if (s.show[i] && (i === n - 1 ? !s.beside : s.show[i + 1])) { const b = i === n - 1 ? hook : [at[i + 1][0] - 11, at[i + 1][1] - 7]; lines[i] = rope(tie[i], b, Math.max(0, 1 - Math.abs(tie[i][1] - b[1]) / 190)); }
    const h = tall, w = tall * ASPECT;
    for (let i = 0; i < n; i++) {
      if (!s.show[i]) continue;
      const d = design(s.kinds, i), full = 0.955 + 0.045 * s.heights[i], [x, y] = at[i];
      c.save(); c.translate(x, y); c.rotate(s.still ? 0 : Math.sin(time * 0.55 + i * 1.7) * 0.012); c.globalAlpha = s.show[i];
      const paint = (nm) => c.drawImage(sized(nm, 400 * ASPECT * px, 400 * px), -w * full / 2, -h * BASE, w * full, h);
      paint(`${d}-off`); if (s.burn[i] > 0.02) { c.globalAlpha = s.show[i] * s.burn[i] * 0.72; paint(`${d}-lit`); }
      c.restore();
    }
    if (s.dim > 0.01) { c.fillStyle = `rgba(16,26,44,${s.dim})`; c.fillRect(-ox / S, -oy / S, W / S, H / S); }
    for (let i = 0; i < n; i++) if (s.show[i] && s.burn[i] > 0.05) glow(at[i][0], at[i][1] - 60, 64, 0.5 * s.burn[i]);

    if (s.light && !s.beside) {
      const { at: k, move } = s.light; let p;
      if (k >= n) p = hook; else if (move > 0 && lines[k]) { const e = move * move * (2.2 - 1.2 * move); p = lines[k](e); } else p = tie[k];
      const lh = 48, lw = lh * 240 / 288, tilt = move > 0 ? 0.25 * Math.sin(move * 9) : Math.sin(time * 1.3) * 0.04;
      glow(p[0], p[1] + 30, 84, 0.7); c.save(); c.translate(p[0], p[1]); c.rotate(s.still ? 0 : tilt); c.drawImage(sized('lantern', lw * px * 1.5, lh * px * 1.5), -lw / 2, -2, lw, lh); c.restore();
    }
    // Name tags only while playing, so nobody has to guess which balloon is theirs.
    if (s.tags) { c.font = '600 15px "Instrument Sans", sans-serif'; c.textAlign = 'center'; for (let i = 0; i < n; i++) if (s.show[i] && s.tags[i]) { const t = s.tags[i], tw = c.measureText(t).width + 18, [x, y] = at[i], ty = y + (s.light && s.light.at === i && !s.light.move ? 50 : 16); c.fillStyle = 'rgba(15,22,27,.86)'; c.beginPath(); c.roundRect(x - tw / 2 - 0, ty, tw, 25, 5); c.fill(); c.fillStyle = '#fff'; c.fillText(t, x, ty + 17.5); } }
    c.restore();
  }

  // The flight as a chart: one row per balloon. Pale bands show where the lantern can be caught.
  function chart(canvas, r, labels) {
    const x = canvas.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
    const rows = r.lifts, left = 92, gap = 6, rh = (h - gap * (rows - 1)) / rows, N = Math.round(r.seconds * 30), px = (i) => left + (i / N) * (w - left);
    x.font = '500 14px "Instrument Sans", sans-serif'; x.textBaseline = 'middle';
    for (let k = 0; k < rows; k++) {
      const y0 = h - (k + 1) * rh - k * gap, take = r.takes[k], mine = k === r.turn && !r.won, data = take || (mine ? r.live : null), col = COLORS[design(r.kinds, k)];
      x.fillStyle = 'rgba(255,255,255,.055)'; x.fillRect(left, y0, w - left, rh);
      x.fillStyle = mine ? '#fff' : '#a9b6bd'; x.fillText(labels[k] || '', 0, y0 + rh / 2);
      if (mine && k > 0) {
        const t = r.takes[k - 1], high = (v) => (r.kinds[k - 1] === 'down' ? v < 0.28 : v > 0.72), up = r.kinds[k] === 'down'; x.fillStyle = 'rgba(255,255,255,.26)'; let a = -1;
        for (let i = 0; i <= t.length; i++) { const on = i < t.length && high(t[i]); if (on && a < 0) a = i; if (!on && a >= 0) { x.fillRect(px(a), up ? y0 : y0 + rh * 0.68, px(i) - px(a), rh * 0.32); a = -1; } }
      }
      if (data && data.length > 1) { x.strokeStyle = col; x.globalAlpha = take ? 0.75 : 1; x.lineWidth = 2.5; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i < data.length; i += 3) x.lineTo(px(i), y0 + rh - 3 - data[i] * (rh - 6)); x.stroke(); x.globalAlpha = 1; }
    }
    x.fillStyle = '#fff'; x.fillRect(Math.min(w - 2, px((r.t / r.seconds) * N)), 0, 2, h);
  }
  // A souvenir: the scene exactly as it was when the lantern arrived.
  function photo(from, to, panel) { const k = from.width / from.clientWidth, sh = Math.min(from.height - panel * k, from.width * 9 / 16), sw = sh * 16 / 9; to.width = 1280; to.height = 720; to.getContext('2d').drawImage(from, (from.width - sw) / 2, from.height - panel * k - sh, sw, sh, 0, 0, 1280, 720); }
  return { frame, chart, photo, loaded, COLORS, design };
})();

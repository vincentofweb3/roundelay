'use strict';
const test = require('node:test'), assert = require('node:assert');
const fs = require('node:fs'), path = require('node:path');
const { BreathReader, loopSeconds } = require('../app/breath');
const { Policy, CODE, SIZES } = require('../src/policy');
const { createRecorder, parse, replay } = require('../packages/breath-ghost');
let seed = 7; const noise = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
const wave = (t, period) => Math.sin((2 * Math.PI * t) / period);
function feed(r, secs, f, from = 1e6) { const out = []; for (let i = 0; i < secs * 25; i++) { const t = from + i * 40; out.push({ t, level: r.push(t, f(i / 25)) }); } return out; }

test('any scale, offset and slow drift gives a full breath from empty to full', () => {
  for (const [gain, offset, drift] of [[1, 0, 0], [0.004, 12, 0.0002], [300, -9000, 10]]) {
    const late = feed(new BreathReader(), 40, (t) => offset + drift * t + gain * (wave(t, 5) + 0.12 * noise())).filter((_, i) => i > 400);
    assert.ok(Math.max(...late.map((x) => x.level)) > 0.9, `full at gain ${gain}`);
    assert.ok(Math.min(...late.map((x) => x.level)) < 0.1, `empty at gain ${gain}`);
  }
});
test('counts each breath once', () => {
  let high = false, n = 0;
  feed(new BreathReader(), 60, (t) => wave(t, 5) + 0.15 * noise()).forEach((x, i) => { if (i < 375) return; if (!high && x.level > 0.72) { high = true; n++; } if (high && x.level < 0.3) high = false; });
  assert.ok(n >= 8 && n <= 10, `${n} breaths in 45 s`);
});
test('resting after breathing does not turn noise into breaths', () => {
  let high = false, n = 0;
  feed(new BreathReader(), 60, (t) => (t < 30 ? wave(t, 5) : -1) + 0.05 * noise()).forEach((x, i) => { if (i < 34 * 25) return; if (!high && x.level > 0.72) { high = true; n++; } if (high && x.level < 0.3) high = false; });
  assert.ok(n <= 1, `${n} false breaths`);
});
test('learns either direction from a guide the person follows late, and refuses random movement', () => {
  const guide = (ms) => -Math.cos((2 * Math.PI * (ms - 1e6)) / 6000);
  for (const sign of [1, -1]) {
    const r = new BreathReader(); feed(r, 14, (t) => sign * -Math.cos((2 * Math.PI * (t - 0.6)) / 6) + 0.2 * noise());
    assert.ok(r.learn(guide, 1e6)); assert.strictEqual(r.sign, sign);
  }
  const still = new BreathReader(); feed(still, 14, () => noise());
  assert.strictEqual(still.learn(guide, 1e6), null);
});
test('bad numbers and repeated timestamps are ignored', () => {
  const r = new BreathReader(); feed(r, 10, (t) => wave(t, 5)); const l = r.level;
  assert.strictEqual(r.push(NaN, 1), l); assert.strictEqual(r.push(1, 99), l); assert.strictEqual(r.push(2e6, NaN), l);
});
test('loop length follows the breathing rate within playable limits', () => {
  assert.strictEqual(loopSeconds(12), 20); assert.strictEqual(loopSeconds(30), 15); assert.strictEqual(loopSeconds(5), 28); assert.strictEqual(loopSeconds(0), 20);
});
test('policy: wrong key or a bad setup stops at once, a lost network retries then explains', () => {
  assert.strictEqual(new Policy().next(CODE.auth, '').retry, false);
  assert.strictEqual(new Policy().next(CODE.config, '').retry, false);
  const p = new Policy(); const seen = []; for (let i = 0; i < 6; i++) seen.push(p.next(CODE.network, ''));
  assert.deepStrictEqual(seen.map((s) => s.retry), [true, true, true, true, true, false]);
  assert.ok(seen[4].wait <= 8000); assert.match(seen[5].text, /internet/);
  p.reading(); assert.ok(p.next(CODE.network, '').retry);
});
test('policy: a slow camera gets a smaller picture, and returns to normal if that size is refused', () => {
  const p = new Policy(); p.next(CODE.slow, ''); assert.strictEqual(p.camera, SIZES[0]);
  p.next(CODE.slow, ''); assert.strictEqual(p.camera, SIZES[1]);
  p.next(CODE.input, ''); assert.strictEqual(p.camera, SIZES[0]);
});
test('breath-ghost: what goes in comes out in order, at the right time, moved to the present', async () => {
  let t = 5000; const rec = createRecorder({ note: 'synthetic' }, () => t);
  for (const v of [1, 2, 3]) { t += 40; rec.push({ type: 'breath', p: [[t, v]] }); }
  const r = parse(rec.toString()); assert.strictEqual(r.meta.note, 'synthetic'); assert.strictEqual(r.length, 120);
  const got = [], t0 = Date.now();
  await new Promise((done) => replay(r, (e) => got.push([e, Date.now()]), { onEnd: done, shift: (e, by) => ({ ...e, p: e.p.map(([a, b]) => [a + by, b]) }) }));
  assert.deepStrictEqual(got.map(([e]) => e.p[0][1]), [1, 2, 3]); assert.ok(Date.now() - t0 >= 110);
  for (const [e, when] of got) assert.ok(Math.abs(e.p[0][0] - when) < 60);
  assert.throws(() => parse('hello')); assert.throws(() => parse(`${rec}{oops`));
});
test('the shipped demo take is a valid synthetic breath-ghost recording', () => {
  const rec = parse(fs.readFileSync(path.join(__dirname, '..', 'samples', 'demo-take.jsonl'), 'utf8'));
  assert.strictEqual(rec.meta.breathGhost, 1); assert.match(rec.meta.source, /synthetic/i); assert.match(rec.meta.signals, /breathing/);
  const kinds = new Set(rec.events.map((e) => e.event.type));
  for (const kind of ['opening', 'running', 'breath', 'rate', 'stats', 'picture']) assert.ok(kinds.has(kind), `has ${kind}`);
  const points = rec.events.flatMap((e) => (e.event.p || []).map(([t]) => t));
  assert.ok(points.length > 1000); assert.ok(points.every((t, i) => i === 0 || t > points[i - 1]), 'trace timestamps rise');
});

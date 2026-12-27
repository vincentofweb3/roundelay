'use strict';
const test = require('node:test'), assert = require('node:assert');
const { Round, FLOORS, opposite } = require('../app/core');
const breath = (t, period, phase) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / period + phase));
// Plays whole loops; phaseFor(turn) decides how the player breathes on each take.
function play(lifts, seconds, period, phaseFor, loops) {
  const r = new Round({ lifts, seconds }), log = [];
  let n = 0;
  while (n < loops && !r.won) for (const e of r.step(1 / 60, breath(r.t, period, phaseFor(r.turn)))) {
    log.push(e); if (['won', 'sealed', 'missed', 'more-breaths'].includes(e)) n++;
  }
  return { r, log };
}
for (const lifts of [2, 3]) for (const [secs, period] of [[12, 4], [16.7, 4.2], [24, 6]]) {
  test(`${lifts} lifts, ${secs}s loop: breathing against yourself wins first try`, () => {
    const { r } = play(lifts, secs, period, (k) => (k % 2) / 2, lifts);
    assert.ok(r.won); assert.strictEqual(r.takes.length, lifts);
  });
}
test('one breath cannot do two jobs: everyone in step never wins', () => {
  const { r, log } = play(2, 16.7, 4.2, () => 0, 6);
  assert.ok(!r.won); assert.ok(log.includes('missed'));
});
test('uneven human breathing still wins', () => {
  const r = new Round({ lifts: 2, seconds: 16.7 });
  let guard = 0;
  while (!r.won && guard++ < 6000) {
    const wob = r.t + 0.35 * Math.sin(r.t * 0.9);
    r.step(1 / 60, 0.06 + 0.86 * breath(wob, 4.4, r.turn ? 0.42 : 0.05));
  }
  assert.ok(r.won);
});
test('a take with no breathing is never sealed, and a slow frame rate changes nothing', () => {
  const a = new Round({ lifts: 2, seconds: 12 }); for (let i = 0; i < 800; i++) a.step(1 / 60, 0.1);
  assert.strictEqual(a.takes.length, 0);
  const b = new Round({ lifts: 2, seconds: 12 });
  for (let i = 0; i < 400 && !b.won; i++) b.step(1 / 12, breath(b.t, 4, b.turn / 2));
  assert.ok(b.won); assert.ok(Math.abs(b.takes[0].length - 360) < 4);
});

for (const { name, kinds } of FLOORS) {
  const phases = opposite(kinds);
  const run = (phaseFor, loops) => {
    const r = new Round({ lifts: kinds.length, seconds: 20, kinds }); let n = 0;
    while (n < loops && !r.won) for (const e of r.step(1 / 60, breath(r.t, 5, phaseFor(r.turn)))) if (['won', 'sealed', 'missed', 'more-breaths'].includes(e)) n++;
    return r;
  };
  test(`floor ${name}: the right phases win first try, and the wrong last phase never does`, () => {
    assert.ok(run((k) => (phases[k] ? 0.5 : 0), kinds.length).won);
    assert.ok(!run((k) => ((k === kinds.length - 1 ? !phases[k] : phases[k]) ? 0.5 : 0), 8).won);
  });
}
test('the last floor is every self in step', () => assert.deepStrictEqual(opposite(['up', 'down', 'up']), [false, false, false]));

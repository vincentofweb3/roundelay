'use strict';
// Builds samples/demo-take.jsonl: a SYNTHETIC breath-ghost recording (no person, no camera, no key).
// It drives the first flight through the same event path a live SmartSpectra session uses,
// so `npm run demo` can show the whole camera-mode flow to anyone.
const fs = require('fs'), path = require('path');

const T0 = 1500, GUIDE0 = 2000, TPLAY = 17000, LOOP = 20000, PERIOD = 5000, END = 120000;
// Tuning: follow the 6 s guide circle. Play: four 5 s breaths per 20 s loop; second take is the mirror of the first.
function raw(t) {
  if (t < T0) return 0;
  if (t < TPLAY) return -Math.cos((2 * Math.PI * (t - GUIDE0)) / 6000) + 0.03 * Math.sin(t / 700);
  const u = (t - TPLAY) % LOOP, half = u < LOOP / 2 ? 1 : -1;
  return half * Math.cos((2 * Math.PI * (u % (LOOP / 2))) / PERIOD) + 0.04 * Math.sin(t / 900);
}

const startedAt = Date.now(), lines = [], push = (at, event) => lines.push(JSON.stringify([Math.round(at), event]));
lines.push(JSON.stringify({ breathGhost: 1, startedAt, source: 'synthetic demo signal (no person, no camera, no API key)', signals: 'breathing.upperTrace, breathing.rate' }));
push(50, { type: 'opening', ...{ width: 640, height: 480 } });
push(700, { type: 'running' });
let readings = 0;
for (let t = 1000; t < END; t += 40) {
  if (t >= T0) { push(t, { type: 'breath', p: [[startedAt + t, raw(t)]] }); readings++; }
  if (t % 2000 === 0 || t === 1000) push(t + 10, { type: 'stats', fps: 27.5, refused: 0, delay: 38, readings, stable: true });
  if (t >= 4000 && t % 1000 === 0) push(t + 20, { type: 'rate', value: 12, confidence: 72 });
  if (t % 5000 === 0) push(t + 30, { type: 'picture', code: 0, hint: '' });
}
const out = path.join(__dirname, '..', 'samples', 'demo-take.jsonl');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${lines.join('\n')}\n`);
console.log(`Wrote ${out} (${lines.length} lines, ${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);

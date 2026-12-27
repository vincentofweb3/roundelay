# breath-ghost

Record a live SmartSpectra signal once, then replay it with its real timing. Build and test without a camera, an API key or credits. Recordings hold numbers only, never pictures.

```js
const { createRecorder, parse, replay } = require('./packages/breath-ghost');

const rec = createRecorder({ signals: 'breathing.upperTrace' });
rec.push({ type: 'breath', p: [[Date.now(), 0.42]] });   // in your metrics handler
fs.writeFileSync('take.jsonl', rec.toString());

const tape = replay(parse(fs.readFileSync('take.jsonl', 'utf8')), (event) => game.feed(event), {
  speed: 1, loop: true,
  shift: (e, ms) => ({ ...e, p: e.p.map(([t, v]) => [t + ms, v]) }),   // move old timestamps to now
});
tape.stop();
```

A recording is a breathing trace of a real person. Ask before you record someone, and before you share a file.

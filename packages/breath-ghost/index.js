'use strict';
// breath-ghost: record a live SmartSpectra signal once, then replay it with its real timing,
// so you can build and test without a camera, a key, or credits. Numbers only. Never pictures.
const VERSION = 1;

function createRecorder(meta = {}, now = Date.now) {
  const start = now(), lines = [JSON.stringify({ breathGhost: VERSION, startedAt: start, ...meta })];
  return {
    push(event) { lines.push(JSON.stringify([now() - start, event])); },
    get length() { return lines.length - 1; },
    toString() { return `${lines.join('\n')}\n`; },
  };
}

function parse(text) {
  const [head, ...rest] = text.split(/\r?\n/).filter(Boolean);
  let meta; try { meta = JSON.parse(head); } catch { /* reported below */ }
  if (!meta || meta.breathGhost !== VERSION) throw new Error('Not a breath-ghost recording (version 1).');
  const events = rest.map((l, i) => {
    let e; try { e = JSON.parse(l); } catch { throw new Error(`Line ${i + 2} is damaged.`); }
    return { at: e[0], event: e[1] };
  });
  return { meta, events, length: events.length ? events.at(-1).at : 0 };
}

// Calls onEvent(event) at the recorded moments. `shift` rewrites old timestamps to the present.
function replay(recording, onEvent, { speed = 1, loop = false, shift = (e) => e, onEnd = () => {} } = {}) {
  let i = 0, base = Date.now(), timer, stopped = false;
  const next = () => {
    if (stopped) return;
    if (i >= recording.events.length) {
      if (!loop || !recording.events.length) return onEnd();
      i = 0; base = Math.max(Date.now(), base + 1000 / speed); // even a tiny recording repeats at most once a second
    }
    const { at, event } = recording.events[i];
    timer = setTimeout(() => {
      if (stopped) return;
      i++; onEvent(shift(event, base + at / speed - (recording.meta.startedAt + at))); next();
    }, Math.max(0, base + at / speed - Date.now()));
  };
  next();
  return { stop() { stopped = true; clearTimeout(timer); } };
}
module.exports = { createRecorder, parse, replay, VERSION };

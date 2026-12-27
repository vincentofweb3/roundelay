'use strict';
// The sensing process. Runs apart from the window so a slow or stuck native call can never freeze the game.
// It opens the camera natively, asks SmartSpectra for breathing only, and passes on numbers. No picture leaves it.
const { SmartSpectraSDK, CameraSelection, MetricType, ProcessingStatus, decodeMetrics } = require('@smartspectra/node-sdk');
const { Policy, CODE } = require('./policy');

const port = process.parentPort;
const say = (type, data = {}) => port.postMessage({ type, ...data });
const num = (t) => (t && typeof t === 'object' && t.toNumber ? t.toNumber() : Number(t || 0));
const policy = new Policy();
let sdk = null, key = '', stopped = true, session = 0, timer, watchdog, sent = 0, refused = 0, delays = [], lastStable = false;

async function close() {
  clearTimeout(watchdog);
  const s = sdk; sdk = null;
  if (!s) return;
  try { await s.stopAsync(); } catch { /* already stopped */ }
  try { await s.destroy(); } catch { /* already gone */ }
}

async function open() {
  await close();
  if (stopped) return;
  const mine = ++session, size = policy.camera; let ended = false, last = null;
  const over = () => stopped || ended || mine !== session;
  const end = async (code, message) => {
    if (over()) return;
    ended = true;
    const plan = policy.next(code, message);
    say('lost', { ...plan, message });
    if (!plan.retry) { stopped = true; await close(); return; }
    await close();
    timer = setTimeout(open, plan.wait);
  };
  say('opening', size);
  try {
    // A new instance every time: reset() can block for good after a timestamp gap.
    const s = sdk = new SmartSpectraSDK({ apiKey: key, enableTelemetry: false, requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE] });
    s.useCamera(CameraSelection.default, { ...size, fps: 30 });
    s.on('processingStatus', (st) => {
      if (over()) return;
      if (st === ProcessingStatus.kRunning) say('running');
      // The message can arrive just after the error state.
      if (st === ProcessingStatus.kError) setTimeout(() => end(last ? last.code : CODE.processing, last ? last.message : 'no reason given'), 300);
    });
    s.on('error', (code, message, retryable) => { last = { code, message }; if (!retryable) end(code, message); });
    s.on('validationStatus', (code, _t, hint) => { if (!over()) say('picture', { code, hint }); });
    s.on('frameSentThrough', (ok) => { if (ok) sent++; else refused++; });
    // No videoOutput listener: it makes slow computers drop most of their frames.
    s.on('metrics', (buf) => {
      if (over()) return;
      const b = decodeMetrics(buf).breathing; if (!b) return;
      const trace = b.upperTrace || [], rate = (b.rate || []).at(-1);
      if (trace.length) {
        clearTimeout(watchdog); policy.reading();
        delays.push(Date.now() - num(trace.at(-1).timestamp) / 1000); lastStable = !!trace.at(-1).stable;
        say('breath', { p: trace.map((x) => [num(x.timestamp) / 1000, x.value || 0]) });
      }
      if (rate) say('rate', { value: rate.value || 0, confidence: rate.confidence || 0 });
    });
    s.start();
    watchdog = setTimeout(() => end(CODE.processing, 'no reading for 90 seconds'), 90000);
  } catch (e) { end(e.code || CODE.processing, e.message); }
}

setInterval(() => {
  const d = delays.sort((a, b) => a - b);
  if (!stopped) say('stats', { fps: sent / 2, refused, delay: d.length ? Math.round(d[d.length >> 1]) : null, readings: d.length, stable: lastStable });
  sent = 0; refused = 0; delays = [];
}, 2000);

port.on('message', async ({ data }) => {
  if (data.type === 'start') { key = data.key; stopped = false; open(); }
  if (data.type === 'stop') { stopped = true; clearTimeout(timer); key = ''; await close(); say('closed'); }
});

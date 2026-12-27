'use strict';
const fs = require('fs'), os = require('os'), path = require('path');
const { app, BrowserWindow, ipcMain, safeStorage, session, shell, clipboard, utilityProcess } = require('electron');
const ghost = require('../packages/breath-ghost');

const flag = (name) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : null; };
const replayFile = flag('--replay'), recordFile = flag('--record');
let memKey = ''; // kept only while the game is open
let win, worker, playback, recorder, log = [];

const keyFile = () => path.join(app.getPath('userData'), 'key.bin');
function savedKey() {
  if (memKey) return memKey;
  if (process.env.SMARTSPECTRA_API_KEY) return process.env.SMARTSPECTRA_API_KEY;
  try { return safeStorage.decryptString(fs.readFileSync(keyFile())); } catch { return ''; }
}
// Reports must never carry a key or a person's folder names.
const clean = (text) => String(text).split(os.homedir()).join('[home]').split(os.homedir().replace(/\\/g, '/')).join('[home]').replace(/[A-Za-z0-9_\-.]{36,}/g, '[long-id]');
// "Save key" is offered only where the system really encrypts it. On Linux, Electron can fall back to a built-in key.
function canRemember() {
  try {
    if (!safeStorage.isEncryptionAvailable()) return false;
    if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') return false;
    return true;
  } catch { return false; }
}

function toGame(m) {
  if (recorder && ['breath', 'rate', 'picture'].includes(m.type)) recorder.push(m);
  if (win && !win.isDestroyed()) win.webContents.send('sense', m);
}

function stopSensing() {
  if (playback) { playback.stop(); playback = null; }
  const w = worker; worker = null;
  if (!w) return;
  try { w.postMessage({ type: 'stop' }); } catch { /* already gone */ }
  setTimeout(() => { try { w.kill(); } catch { /* already gone */ } }, 2500); // a stuck native call is simply ended
}

function startSensing(key) {
  stopSensing(); log = [];
  if (recordFile && !recorder) recorder = ghost.createRecorder({ source: '@smartspectra/node-sdk 3.5.0', signals: 'breathing.upperTrace, breathing.rate' });
  if (replayFile) {
    playback = ghost.replay(ghost.parse(fs.readFileSync(replayFile, 'utf8')), toGame, { loop: true, shift: (e, by) => (e.p ? { ...e, p: e.p.map(([t, v]) => [t + by, v]) } : e) });
    return;
  }
  const w = utilityProcess.fork(path.join(__dirname, 'sense.js'), [], { stdio: ['ignore', 'pipe', 'pipe'], serviceName: 'Roundelay sensing' });
  worker = w;
  w.on('spawn', () => {
    try { os.setPriority(w.pid, os.constants.priority.PRIORITY_HIGH); } catch { /* normal priority still works */ }
    w.postMessage({ type: 'start', key });
  });
  const keep = (b) => { for (const l of clean(b).split(/\r?\n/)) if (l.trim() && !/feedback_manager|InitializeLog|Suppressing non-terminal/.test(l)) { const bare = l.replace(/^[WEIF]\d{4,8} [\d:.]+\s+\d+ /, '').slice(0, 240); if (!log.includes(bare)) log.push(bare); } log = log.slice(-24); };
  w.stdout.on('data', keep); w.stderr.on('data', keep);
  w.on('message', (m) => { if (worker === w) toGame(m); });
  w.on('exit', (code) => { if (worker === w) { worker = null; toGame({ type: 'lost', retry: false, code: 0, text: 'The sensing process stopped. Press Try again.', message: `exit ${code}` }); } });
}

app.whenReady().then(() => {
  // Our own page may show the camera preview. Nothing else is allowed.
  session.defaultSession.setPermissionRequestHandler((wc, permission, done, d) => {
    const kinds = d.mediaTypes || [];
    done(permission === 'media' && kinds.length === 1 && kinds[0] === 'video' && (d.requestingUrl || '').startsWith('file://'));
  });
  win = new BrowserWindow({
    width: 1180, height: 800, minWidth: 720, minHeight: 600, backgroundColor: '#4d6476', autoHideMenuBar: true, title: 'Roundelay',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:\/\/physiology\.presagetech\.com\//.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.loadFile(path.join(__dirname, '..', 'app', 'index.html'));

  ipcMain.handle('info', () => ({ hasKey: !!savedKey(), canRemember: canRemember(), fromEnv: !!process.env.SMARTSPECTRA_API_KEY, replay: !!replayFile, cpu: `${os.cpus()[0].model.trim()}, ${os.cpus().length} threads`, system: `${process.platform} ${os.release()}` }));
  ipcMain.handle('start', (_e, key, remember) => {
    const k = String(key || '').trim() || savedKey(); memKey = k;
    if (remember && key && canRemember()) fs.writeFileSync(keyFile(), safeStorage.encryptString(k));
    startSensing(k);
  });
  ipcMain.handle('stop', stopSensing);
  ipcMain.handle('camera-settings', () => { if (process.platform === 'win32') shell.openExternal('ms-settings:privacy-webcam'); });
  ipcMain.handle('forget', () => { memKey = ''; fs.rmSync(keyFile(), { force: true }); });
  // Numbers about speed and signal quality, for bug reports. Copied for the player and saved beside the game.
  ipcMain.handle('report', (_e, text) => {
    const full = clean(`${text}\n${log.map((l) => `  | ${l}`).join('\n')}`);
    clipboard.writeText(full);
    try { fs.writeFileSync(path.join(__dirname, '..', 'roundelay-report.txt'), full); } catch { /* the clipboard still has it */ }
  });
});
app.on('before-quit', () => { if (recorder) fs.writeFileSync(recordFile, recorder.toString()); stopSensing(); });
app.on('window-all-closed', () => app.quit());

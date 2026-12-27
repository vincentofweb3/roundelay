'use strict';
{
  const $ = (id) => document.getElementById(id), stage = $('stage'), tower = window.tower;
  const { FLOORS, opposite, FULL, EMPTY } = Core, PAGES = ['how', 'flights', 'settings'], SCREENS = ['title', ...PAGES, 'consent', 'framing', 'tuning', 'lost', 'finale'];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const easy = (t, period, phase) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (t / period + phase));

  // ---- the breath: camera, held key, or watching ----
  let mode = 'keys', held = false, breath = 0;
  const reader = new Breath.BreathReader();
  const sense = { on: false, state: 'off', lastAt: 0, rate: 0, conf: 0, learned: false, stats: {}, picture: '', trace: [], shown: {}, openings: 0, lostN: 0, first: null, asked: 0, text: '', pics: {}, info: {} };
  const PICTURE = { 0: '', 1: 'I can\'t see your face.', 2: 'Only one person in the picture, please.', 3: 'Move to the middle of the picture.', 5: 'It\'s too dark. Add light in front of you.', 6: 'It\'s too bright. Turn away from the light a little.', 7: 'Show your upper chest. Tilt the screen or sit back.', 10: 'The camera is still adjusting. Wait a moment.', 11: 'The camera is running slowly. Add light, or close other apps.', 12: 'Hold still. Moving makes the reading unreliable.', 13: 'You\'re a little close. Sit back.', 14: 'You\'re a little far. Come closer.', 15: 'Move down a little in the picture.', 16: 'Move up a little in the picture.', 17: 'Face the screen.' };

  // ---- the game ----
  let screen = 'title', floor = 0, round, tuned = 0, tuneHigh = false, dim = 0, dimTo = 0, sayHold = 0, backAt = 0;
  let guideFrom = 0, learnAt = 0, show = [1, 1, 1], prev = [0, 0, 0], burn = [0, 0, 0], loop = 17;
  let done = []; try { done = JSON.parse(localStorage.getItem('floors') || '[]'); } catch { /* start fresh */ }

  let best = {}; try { best = JSON.parse(localStorage.getItem('best') || '{}'); } catch { /* start fresh */ }
  let retries = 0, practised = false, cue = '', guideOn = localStorage.getItem('guide') !== 'off', startedAt = 0;
  const HOWTO = ['Breathe opposite to your first loop', 'The striped balloon works in reverse', 'Three balloons, each opposite to the last', 'Three balloons, and the last works in reverse', 'Three balloons, and the middle one works in reverse'];
  const newRound = () => new Core.Round({ lifts: FLOORS[floor].kinds.length, kinds: FLOORS[floor].kinds, seconds: loop });
  const autoBreath = (r) => 0.05 + 0.9 * easy(r.t, r.seconds / 4, opposite(r.kinds)[Math.min(r.turn, r.lifts - 1)] ? 0.5 : 0);

  function say(b, text, hold = 0) { $('say').children[0].textContent = b; $('say').children[1].textContent = text; sayHold = hold; }
  const LINES = {
    handover: ['Caught it', 'Now lift it.'], missed: ['The lantern did not get across', 'Try again. The pale bands on your row show where to be.'],
    'more-breaths': ['Take at least two breaths in this loop', 'The next balloon needs more than one chance to catch the lantern.'], bell: ['Lantern delivered', 'Finishing the loop.'],
  };
  function prompt() {
    const k = round.turn, kinds = round.kinds, before = k === 1 ? 'The first balloon' : 'The second balloon';
    if (k === 0) return say('Balloon 1: breathe normally', 'It rises as you breathe in. The game is recording this loop.');
    const together = kinds[k] !== kinds[k - 1], n = k + 1;
    if (kinds[k] === 'down') say(`Balloon ${n} works in reverse`, `It rises as you breathe out. ${before} is replaying your last loop. ${together ? 'Breathe in when it rises, so you are low enough to catch the lantern.' : 'Breathe in when it is high.'}`);
    else if (together) say(`Balloon ${n}: breathe in step`, `${before} is replaying your last loop. Breathe out as it rises, catch the lantern, then breathe in.`);
    else say(`Balloon ${n}: breathe the opposite way`, `${before} is replaying your last loop. Be low while it is high, and the lantern slides down to you.`);
  }

  function finishFor(f) { // a finished round, for the title and the closing picture
    const was = floor; floor = f; const r = newRound(); floor = was; let n = 0;
    while (!r.won && n++ < 9000) r.step(1 / 60, autoBreath(r));
    return r;
  }
  function floorsList() {
    $('levels').replaceChildren(...FLOORS.map((f, i) => {
      const ok = done.includes(i), row = document.createElement('div'); row.className = 'flight';
      const pics = document.createElement('div'); pics.className = 'pics'; f.kinds.forEach((_k, n) => { const m = new Image(); m.src = `img/${Scene.design(f.kinds, n)}-off.png`; m.alt = ''; pics.append(m); });
      const text = document.createElement('div'), a = document.createElement('b'), p = document.createElement('p'); a.textContent = `Flight ${i + 1}`; p.textContent = HOWTO[i]; text.append(a, p);
      if (ok) { const g = document.createElement('p'); g.className = 'got'; g.textContent = best[i] === undefined ? 'Completed' : `Completed, ${best[i] === 1 ? '1 retry' : `${best[i]} retries`}`; text.append(g); }
      const b = document.createElement('button'); b.textContent = 'Fly'; b.setAttribute('aria-label', `Fly flight ${i + 1}`);
      b.onclick = () => { floor = i; if (document.querySelector('[name=with]:checked').value === 'camera') go('consent'); else { byKey(); loop = 17; go(practised ? 'play' : 'tuning', true); } };
      row.append(pics, text, b); return row;
    }));
  }
  const badge = (t, live) => { $('badge').textContent = t; $('badge').hidden = !t; $('badge').className = live ? 'live' : ''; };
  const camBadge = () => badge(sense.info.replay ? 'Replaying a recording' : ['running', 'reading'].includes(sense.state) ? 'Camera on' : sense.on ? 'Opening camera' : 'Camera off', sense.state === 'running' || sense.state === 'reading');

  function go(to, fresh) {
    if (to === 'title') { stopCamera(); round = finishFor(2); dimTo = 0; mode = mode === 'watch' ? 'keys' : mode; badge(''); signals(false); $('hint').textContent = ''; }
    if (to === 'flights') floorsList();
    if (to === 'settings') { $('set-guide').checked = guideOn; $('set-sound').checked = Sound.on; $('wiped').textContent = ''; $('wipe').textContent = 'Delete my key and progress'; }
    if (to === 'consent') { $('oops').textContent = ''; }
    if (to === 'tuning') { round = new Core.Round({ lifts: 2, seconds: 20 }); tuned = 0; tuneHigh = false; setTuning(); }
    if (to === 'play' && (fresh || !round)) { round = newRound(); retries = 0; startedAt = Date.now(); cue = ''; }
    if (to === 'play') { dimTo = [0.14, 0.1, 0.05, 0, 0][floor]; prompt(); controls(); }
    if (to === 'finale') {
      const last = floor === FLOORS.length - 1, n = round.lifts === 3 ? 'Three' : 'Two';
      if (mode !== 'watch' && !done.includes(floor)) { done.push(floor); localStorage.setItem('floors', JSON.stringify(done)); }
      if (mode !== 'watch') { best[floor] = Math.min(best[floor] ?? 999, retries); localStorage.setItem('best', JSON.stringify(best)); }
      showResults();
      $('fin').textContent = last ? 'All five flights complete' : `Flight ${floor + 1} complete`;
      $('fintext').textContent = mode === 'watch' ? `${n} balloons, one pilot.` : `${n} balloons, all flown by you.`;
      $('next').textContent = mode === 'watch' ? 'Play with camera' : last ? 'Play again' : `Flight ${floor + 2}`;
    }
    screen = to;
    for (const id of SCREENS) $(id).hidden = id !== to;
    $('hud').hidden = to !== 'play' && to !== 'lost'; $('panel').inert = to === 'lost'; $('say').hidden = $('cue').hidden = to === 'lost';
    $('corner').hidden = to === 'title' || PAGES.includes(to); $('sigbtn').hidden = mode !== 'camera' || to === 'consent' || to === 'framing';
    if (mode === 'camera' && ['tuning', 'play', 'lost'].includes(to)) camBadge();
    const sheet = $(to)?.querySelector('.sheet'); if (sheet) sheet.scrollTop = 0;
  }
  function showResults() {
    const breaths = round.takes.reduce((n, t) => { let low = true, c = 0; for (const v of t) { if (low && v > 0.65) { c++; low = false; } if (v < 0.35) low = true; } return n + c; }, 0);
    const rows = [['Breaths', breaths], ['Retries', retries]];
    if (mode === 'camera' && sense.conf >= 45) rows.push(['Breaths a minute', sense.rate.toFixed(0)]); else { const s = Math.round((Date.now() - startedAt) / 1000); rows.push(['Flight time', `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`]); }
    $('results').replaceChildren(...rows.map(([k, v]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  }
  // What to do next, read from the loop that is replaying: be low while it is high, then rise.
  function wanted(t) { const k = round.turn, take = round.takes[k - 1], v = take[Math.floor((((t % round.seconds) + round.seconds) % round.seconds) / round.seconds * take.length)] ?? 0, h = round.kinds[k - 1] === 'down' ? 1 - v : v; return round.kinds[k] === 'down' ? h : 1 - h; }
  function drawCue() {
    let text = guideOn ? 'Breathe normally' : 'Your breath';
    if (guideOn && round.turn > 0 && !round.won) { const d = wanted(round.t + 0.7) - wanted(round.t + 0.3); if (Math.abs(d) > 0.02 || !cue) cue = d > 0 ? 'Breathe in' : 'Breathe out'; text = cue; }
    const b = $('cue').children[0]; if (b.textContent !== text) b.textContent = text;
    $('cue').querySelector('i').style.transform = `scaleX(${breath.toFixed(3)})`;
  }

  function controls() {
    $('auto').textContent = mode === 'watch' ? 'Take over' : 'Show me'; $('auto').hidden = mode === 'camera';
    $('hold').textContent = mode === 'camera' ? '' : mode === 'watch' ? 'Demo playing.' : 'Hold the space bar to breathe in. Let go to breathe out.';
    if (mode === 'camera') camBadge(); else badge(mode === 'watch' ? 'Demo (no camera)' : 'Space bar mode (no camera)');
  }

  // ---- camera ----
  let preview;
  let lightTimer;
  function closePreview() { clearInterval(lightTimer); if (preview) for (const t of preview.getTracks()) t.stop(); preview = null; $('video').srcObject = null; }
  function stopCamera() { closePreview(); if (sense.on) { sense.on = false; sense.state = 'off'; tower.stop(); } }
  async function openPreview() { // before sensing starts, so the two never compete for the camera or the processor
    if (sense.info.replay) return startSensing();
    mode = 'keys'; go('framing'); $('placed').disabled = true; $('camok').hidden = $('placed').hidden = false; $('camhelp').hidden = true; $('camhead').textContent = 'Get in position'; $('camname').textContent = 'Opening…'; $('camlight').textContent = '–';
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } } });
      if (screen !== 'framing') { for (const t of s.getTracks()) t.stop(); return; }
      preview = s; $('video').srcObject = s; $('placed').disabled = false; $('camname').textContent = s.getVideoTracks()[0].label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, '') || 'On';
      s.getVideoTracks()[0].onended = () => { if (screen === 'framing') camProblem('NotReadableError'); };
      const c = document.createElement('canvas'); c.width = 32; c.height = 24; const x = c.getContext('2d', { willReadFrequently: true });
      lightTimer = setInterval(() => { // average brightness of the preview, checked twice a second on this computer
        if (!$('video').videoWidth) return; x.drawImage($('video'), 0, 0, 32, 24); const d = x.getImageData(0, 0, 32, 24).data; let sum = 0; for (let i = 0; i < d.length; i += 4) sum += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        const v = sum / 768; $('camlight').textContent = v < 55 ? 'Too dark. Add a light in front of you.' : v > 215 ? 'Too bright. Turn away from the light.' : 'Good';
      }, 500);
    } catch (e) { if (screen === 'framing') camProblem(e.name); }
  }
  function camProblem(name) {
    closePreview(); $('camok').hidden = $('placed').hidden = true; $('camhelp').hidden = false; $('camhead').textContent = 'The camera did not open'; $('placed').disabled = true; $('camset').hidden = !/^win32/.test(sense.info.system || '');
    $('camwhy').textContent = name === 'NotFoundError' ? 'No camera was found. Plug one in, or check that it is switched on.' : name === 'NotAllowedError' ? 'Windows is blocking the camera. In camera settings, turn on camera access for desktop apps.' : 'Another app is using the camera. Close Zoom, Teams or any browser tab that uses it.';
  }
  async function startSensing(again) { // again: same person after a stop, so keep their earlier selves
    const keep = again === true && sense.learned; closePreview(); mode = 'camera'; reader.reset();
    Object.assign(sense, { on: true, state: 'opening', lastAt: 0, rate: 0, conf: 0, learned: keep, trace: [], openings: 0, lostN: 0, first: null, asked: Date.now(), pics: {}, text: '', shown: { fps: [], delay: [] } });
    if (keep) { round.rewind(); controls(); lose('Opening the camera and checking your key…'); } else go('tuning');
    await new Promise((r) => setTimeout(r, 600)); // let Windows release the preview first
    if (sense.on) await tower.start($('key').value, $('remember').checked);
    $('key').value = '';
    sense.info = await tower.info();
  }
  const resuming = () => sense.on && Date.now() - sense.lastAt < 1200;

  function onSense(m) {
    if (!sense.on) return;
    const before = sense.state; take(m); if (sense.state !== before && mode === 'camera') camBadge();
  }
  function take(m) {
    const now = Date.now();
    if (m.type === 'opening') { sense.state = 'opening'; sense.openings++; }
    if (m.type === 'running' && sense.state !== 'reading') sense.state = 'running';
    if (m.type === 'picture') { sense.picture = PICTURE[m.code] ?? (m.hint || ''); sense.pics[m.code] = (sense.pics[m.code] || 0) + 1; $('s-pic').textContent = m.code === 0 ? 'Good' : 'Needs a fix'; $('hint').textContent = mode === 'camera' ? sense.picture : ''; }
    if (m.type === 'rate') { sense.rate = m.value; sense.conf = m.confidence; $('s-rate').textContent = m.confidence >= 45 ? `${m.value.toFixed(1)} a minute` : 'Settling'; }
    if (m.type === 'stats') { sense.stats = m; if (sense.shown.fps.length < 900) { sense.shown.fps.push(m.fps); if (m.delay !== null) sense.shown.delay.push(m.delay); } $('s-fps').textContent = `${m.fps.toFixed(0)} pictures/s`; $('s-delay').textContent = m.delay === null ? '–' : `${m.delay} ms`; }
    if (m.type === 'breath') {
      sense.state = 'reading'; sense.lastAt = now; sense.first ??= now;
      for (const [t, v] of m.p) { reader.push(t, v); sense.trace.push([t, v]); }
      if (sense.trace.length > 450) sense.trace.splice(0, sense.trace.length - 450);
    }
    if (m.type === 'lost') {
      sense.state = 'lost'; sense.lostN++; sense.text = m.text; sense.last = `${m.code}: ${m.message}`;
      if (!m.retry) { sense.on = false; lose(m.text, true); if (m.code === 2) { go('consent'); $('oops').textContent = m.text; tower.forget().then(refreshKey); } }
    }
  }
  function lose(text, final) {
    if (screen !== 'lost') go('lost');
    $('losttext').textContent = text; $('retry').hidden = !final; $('losthead').textContent = final ? 'The camera has stopped' : 'Paused: no breathing signal'; backAt = 0;
  }

  // Tuning with a camera: wait for the first reading, then follow the lamp so the game learns your breath.
  const GUIDE = 6000, guide = (ms) => -Math.cos((2 * Math.PI * (ms - guideFrom)) / GUIDE);
  function setTuning() {
    const cam = mode === 'camera'; guideFrom = 0;
    $('cambox').hidden = $('tunestep').hidden = !cam; $('drops').hidden = cam; $('tunereport').hidden = true;
    $('tunehead').textContent = cam ? 'Finding your breathing' : 'Try the controls';
    $('tunetext').textContent = cam ? '' : 'Hold the space bar to breathe in and let go to breathe out. Do this three times.';
  }
  function tuneCamera(now) {
    const live = sense.state === 'reading' && now - sense.lastAt < 2500, part = guideFrom ? Math.min(99, Math.max(0, Math.round(((now - guideFrom) / (GUIDE * 2.5)) * 100))) : 0, li = $('checks').children;
    li[0].className = live || sense.state === 'running' ? 'ok' : ''; li[1].className = live ? 'ok' : ''; li[2].textContent = part ? `Learning your breathing, ${part}%` : 'Your breathing learned';
    drawTrace($('tunetrace')); $('tunereport').hidden = now - sense.asked < 45000;
    if (sense.state !== 'reading' || now - sense.lastAt > 2500) {
      guideFrom = 0; $('lampword').textContent = ''; $('lamp').style.transform = 'scale(.4)';
      $('tunetext').textContent = sense.state === 'lost' ? sense.text : sense.picture || (sense.state === 'opening' ? 'Opening the camera and checking your key…' : 'Looking for your breath. Sit still and breathe normally.');
      return 0;
    }
    if (!guideFrom) { guideFrom = now + 500; $('tunehead').textContent = 'Breathe with the circle'; }
    const g = guide(Math.max(now, guideFrom)), up = ((now - guideFrom + GUIDE * 10) % GUIDE) < GUIDE / 2;
    $('tunetext').textContent = sense.picture || 'This shows the game how you breathe.';
    $('lampword').textContent = up ? 'Breathe in' : 'Breathe out'; $('lamp').style.transform = `scale(${0.7 + 0.3 * g})`;
    const gone = now - guideFrom;
    if (gone > GUIDE * 2.5 && now - learnAt > 400) {
      learnAt = now;
      const m = reader.learn(guide, Math.max(guideFrom + 1500, now - GUIDE * 3));
      if (m) { sense.learned = true; sense.match = m; loop = Breath.loopSeconds(sense.conf >= 45 ? sense.rate : 0); Sound.saved(); go('play', true); return 0; }
      if (gone > GUIDE * 5) $('tunetext').textContent = sense.picture || 'Not clear yet. Face the light, keep your chest in view, and breathe a little deeper.';
    }
    return (g + 1) / 2;
  }

  let snap = false;
  function onEvent(e) {
    if (e === 'handover') Sound.slide();
    if (e === 'landed' && round.light.at === round.turn) say(...LINES.handover, 3);
    if (e === 'bell') { Sound.arrive(); say(...LINES.bell, 9); snap = true; }
    if (e === 'sealed') { Sound.saved(); prompt(); }
    if (e === 'missed' || e === 'more-breaths') { retries++; Sound.miss(); say(...LINES[e], 6); }
    if (e === 'won') go('finale');
  }
  const scene = {};

  let last = performance.now(), slow = 0;
  function tick(now) {
    requestAnimationFrame(tick);
    // While sensing, draw at 30 a second at most and leave the processor to the camera.
    if (sense.on && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000), wall = Date.now(); last = now;
    if (mode === 'camera') breath += (reader.level - breath) * (1 - Math.exp(-dt * 16));
    else if (mode === 'watch' && screen === 'play') breath += (autoBreath(round) - breath) * (1 - Math.exp(-dt * 9));
    else breath += ((held ? 1 : 0) - breath) * (1 - Math.exp(-dt * (held ? 1.25 : 1.35)));

    let heights = [0, 0, 0], levels = [0, 0, 0], light = round.light;
    if (screen === 'play' && mode === 'camera' && wall - sense.lastAt > 1500) lose(sense.state === 'lost' ? sense.text : sense.picture || 'Bring your face and shoulders back into view.');
    if (screen === 'lost') {
      if (sense.on && sense.state !== 'lost' && sense.state !== 'opening') $('losttext').textContent = sense.picture || 'Bring your face and shoulders back into view.';
      if (sense.on && sense.state === 'lost') $('losttext').textContent = sense.text;
      if (resuming()) { backAt = backAt || wall; if (wall - backAt > 1500) { round.rewind(); go('play'); } } else backAt = 0;
    }
    if (screen === 'play') {
      for (const e of round.step(dt, breath)) onEvent(e);
      if (sayHold > 0 && (sayHold -= dt) <= 0 && screen === 'play') prompt();
    } else if (screen === 'title' || screen === 'finale' || PAGES.includes(screen)) {
      for (const e of round.step(dt, 0)) if (e === 'bell' && screen === 'finale') Sound.arrive();
    } else if (screen === 'tuning') {
      light = { at: 0, move: 0 };
      if (mode === 'camera') breath = tuneCamera(wall);
      else {
        if (breath > FULL) tuneHigh = true;
        if (tuneHigh && breath < EMPTY) { tuneHigh = false; tuned++; Sound.slide(); if (tuned >= 3) { practised = true; Sound.saved(); go('play', true); } }
        [...$('drops').children].forEach((d, i) => d.style.setProperty('--f', i < tuned ? 1 : i === tuned ? breath.toFixed(2) : 0));
      }
    }
    const setup = ['tuning', 'consent', 'framing'].includes(screen);
    if (setup) { levels = heights = [screen === 'tuning' ? breath : 0.1 + 0.08 * Math.sin(now / 1400), 0, 0]; light = { at: 0, move: 0 }; }
    else { levels = [0, 1, 2].map((i) => round.levels[i] || 0); heights = [0, 1, 2].map((i) => (i < round.lifts ? round.height(i) : 0)); }

    // The burner fires while a balloon climbs.
    burn = burn.map((b, i) => { const up = (heights[i] - prev[i]) / Math.max(dt, 0.001) > 0.06 ? 1 : 0; return b + (up - b) * (1 - Math.exp(-dt * (up ? 5 : 3))); }); prev = heights;
    const quiet = document.hidden || setup && screen !== 'tuning' || screen === 'lost';
    Sound.burn(quiet ? [] : burn.map((b) => b * (screen === 'title' ? 0.4 : 1)));
    const want = screen === 'title' || screen === 'finale' ? [1, 1, 1] : setup ? [1, 0, 0] : [1, 1, 1];
    show = show.map((v, i) => v + (want[i] - v) * (1 - Math.exp(-dt * 4))).map((v) => (v < 0.02 ? 0 : v > 0.985 ? 1 : v));
    dim += (dimTo - dim) * (1 - Math.exp(-dt * 0.8));
    const W = stage.clientWidth, H = stage.clientHeight, hud = !$('hud').hidden, n = round.lifts;
    const me = round.turn, tags = screen === 'play' && !round.won ? Array.from({ length: n }, (_x, i) => (i === me ? 'You, now' : i < me ? `Your loop ${i + 1}` : 'Next')) : null;
    Object.assign(scene, { panel: hud ? $('panel').offsetHeight : 0, dim, beside: screen !== 'play' && !(screen === 'lost'), single: setup, kinds: round.kinds, heights: heights.slice(0, n), show, burn, light, still: still.matches, lite: sense.on, tags });
    const t0 = performance.now(); Scene.frame(stage, scene, dt);
    if (snap && round.light.at >= n) { snap = false; const keep = scene.tags; scene.tags = null; Scene.frame(stage, scene, 0); Scene.photo(stage, $('keep'), scene.panel); scene.tags = keep; Scene.frame(stage, scene, 0); }
    if (hud) drawCue();
    if (hud) Scene.chart($('score'), round, Array.from({ length: n }, (_x, i) => (i === me && !round.won ? 'You, now' : `Balloon ${i + 1}`)));
    if (!$('signals').hidden) drawTrace($('trace'));
    slow += (performance.now() - t0 - slow) * 0.02;
  }

  function drawTrace(c) {
    const x = c.getContext('2d'); if (c.width !== 520) { c.width = 520; c.height = 160; }
    x.clearRect(0, 0, 520, 160); const p = sense.trace; if (p.length < 2) return;
    const vs = p.map((q) => q[1]), lo = Math.min(...vs), hi = Math.max(...vs), end = p.at(-1)[0];
    x.strokeStyle = '#ff7a5c'; x.lineWidth = 4; x.beginPath();
    for (const [t, v] of p) x.lineTo(520 * (1 - (end - t) / 15000), 145 - (130 * reader.sign * (v - (lo + hi) / 2)) / (hi - lo || 1) - 65);
    x.stroke();
  }
  function reportText() {
    const mid = (a) => (a && a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : 'none'), i = sense.info, f = sense.shown.fps || [];
    return ['ROUNDELAY SIGNAL REPORT', `${i.cpu} | ${i.system}${i.replay ? ' | REPLAYED RECORDING' : ''}`,
      `Camera pictures accepted: ${mid(f)}/s typical, ${f.length ? Math.min(...f.slice(2)) : 'none'}/s lowest | delay ${mid(sense.shown.delay)} ms typical`,
      `First reading: ${sense.first ? `${Math.round((sense.first - sense.asked) / 1000)} s` : 'never'} | camera opened ${sense.openings} times, lost ${sense.lostN}${sense.last ? `, last: ${sense.last}` : ''}`,
      `Lamp match: ${sense.match ? `${sense.match.r.toFixed(2)}, ${sense.match.lag} ms late` : 'not learned'} | rate ${sense.rate.toFixed(1)} (confidence ${Math.round(sense.conf)}) | loop ${loop.toFixed(0)} s`,
      `Picture codes: ${Object.entries(sense.pics).map(([k, n]) => `${k}x${n}`).join(', ') || 'none'} | drawing ${slow.toFixed(1)} ms | screen ${screen}, flights done ${done.length}`].join('\n');
  }

  // ---- buttons ----
  async function refreshKey() { sense.info = await tower.info(); $('keybox').hidden = sense.info.hasKey || sense.info.replay; $('keysaved').hidden = !sense.info.hasKey || sense.info.fromEnv; $('remrow').hidden = !sense.info.canRemember; }
  function hold(v) { held = v; if (v) { Sound.start(); if (mode === 'watch') { mode = 'keys'; controls(); } } }
  const holding = () => mode !== 'camera' && (screen === 'play' || screen === 'tuning');
  addEventListener('keydown', (e) => { if (e.code === 'Space' && holding() && e.target.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) hold(true); } });
  addEventListener('keyup', (e) => { if (e.code === 'Space') hold(false); });
  stage.addEventListener('pointerdown', (e) => { if (holding()) { stage.setPointerCapture(e.pointerId); hold(true); } });
  for (const n of ['pointerup', 'pointercancel']) stage.addEventListener(n, () => hold(false));
  addEventListener('blur', () => hold(false));
  document.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; Sound.start(); if (e.detail) b.blur(); if (b.dataset.go) go(b.dataset.go); });
  $('begin').onclick = () => { floor = done.length >= FLOORS.length ? 0 : Math.max(0, FLOORS.findIndex((_f, i) => !done.includes(i))); go('consent'); };
  document.querySelector('[data-act=camera]').onclick = () => $('begin').onclick();
  $('quit').onclick = () => go('title'); // stops the camera at once
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && screen !== 'title') { held = false; if (!$('signals').hidden) signals(false); else go('title'); } });
  $('camagain').onclick = openPreview; $('camset').onclick = () => tower.cameraSettings();
  $('set-guide').onchange = (e) => { guideOn = e.target.checked; localStorage.setItem('guide', guideOn ? 'on' : 'off'); };
  $('set-sound').onchange = (e) => { if (Sound.on !== e.target.checked) $('mute').onclick(); };
  $('wipe').onclick = async () => {
    if ($('wipe').textContent !== 'Press again to delete') { $('wipe').textContent = 'Press again to delete'; return; }
    await tower.forget(); localStorage.clear(); done = []; best = {}; guideOn = $('set-guide').checked = true; await refreshKey(); $('wipe').textContent = 'Delete my key and progress'; $('wiped').textContent = 'Deleted.';
  };
  $('watch').onclick = () => { stopCamera(); mode = 'watch'; floor = 0; go('play', true); };
  const byKey = () => { stopCamera(); mode = 'keys'; };
  $('keyplay').onclick = () => { byKey(); loop = 17; go('tuning'); };
  $('tokeys').onclick = () => { const kept = sense.learned; byKey(); if (kept) { round.rewind(); go('play'); } else { loop = 17; go('tuning'); } };
  $('retry').onclick = () => { if (sense.info.hasKey) startSensing(true); else go('consent'); };
  $('agree').onclick = () => {
    const k = $('key').value.trim(), half = k.length / 2;
    if (!sense.info.hasKey && !sense.info.replay) {
      if (!k) { $('oops').textContent = 'Paste your SmartSpectra API key first.'; return $('key').focus(); }
      if (/\s|[*•]{4}/.test(k) || k.length < 20 || k.slice(0, half) === k.slice(half)) { $('oops').textContent = 'That does not look like one API key. Clear the box, copy the key again and paste it once.'; return $('key').focus(); }
    }
    openPreview();
  };
  $('forget').onclick = () => tower.forget().then(refreshKey);
  $('placed').onclick = () => startSensing();
  $('auto').onclick = () => { mode = mode === 'watch' ? 'keys' : 'watch'; if (mode === 'watch') round.rewind(); controls(); };
  $('again').onclick = () => { retries++; round.undoTake(); prompt(); };
  $('next').onclick = () => { if (mode === 'watch') { mode = 'keys'; return $('begin').onclick(); } floor = (floor + 1) % FLOORS.length; go('play', true); };
  $('mute').onclick = () => { $('mute').textContent = Sound.toggle() ? 'Mute' : 'Unmute'; };
  $('savephoto').onclick = () => $('keep').toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'roundelay-flight.png'; a.click(); });
  const signals = (v) => { $('signals').hidden = !v; $('sigbtn').setAttribute('aria-expanded', v); };
  $('sigbtn').onclick = () => signals($('signals').hidden); $('sigclose').onclick = () => signals(false);
  for (const id of ['copyreport', 'tunereport']) $(id).onclick = async () => { await tower.report(reportText()); $(id).textContent = 'Copied'; setTimeout(() => { $(id).textContent = 'Copy signal report'; }, 2000); };

  tower.onSense(onSense); refreshKey(); go('title'); requestAnimationFrame(tick);
  window.__game = { get round() { return round; }, get screen() { return screen; }, get mode() { return mode; }, get slow() { return slow; }, get breath() { return breath; }, get floor() { return floor; }, get guideFrom() { return guideFrom; }, sense, reader, report: reportText, feed: onSense };
}

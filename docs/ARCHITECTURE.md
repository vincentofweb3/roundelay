# Roundelay — architecture and implementation

This is the technical map for reviewers: how the app is put together, where the Presage SmartSpectra SDK is used, how a chest-movement trace becomes a breath and then a balloon, and where the privacy boundaries sit. It describes what is in the code today; file links are relative to the repository root.

For setup and the judge walkthrough see the [README](../README.md#judges-guide). For the submission copy see [`docs/dev-post.md`](dev-post.md).

## At a glance

- **Desktop game:** Electron 43.8.1 (Node.js 22+), runs locally on Windows, macOS and Linux. No account, no backend, no analytics, no server of mine.
- **Live signal:** `@smartspectra/node-sdk` 3.5.0 opens the webcam natively and asks only for `MetricType.CHEST_BREATHING` (`breathing.upperTrace`) and `MetricType.BREATHING_RATE` (`breathing.rate`).
- **Three ways to fly the same game:** SmartSpectra camera mode, Space bar / mouse hold, or a self-playing demo. A built-in replay mode drives camera mode's exact event path from a recording.
- **Three runtime contexts:** Electron main process, a separate sensing utility process that holds the SDK, and a sandboxed renderer that draws the game. Only numbers cross between them.

## Process and trust boundaries

```
┌──────────────────────── Electron main process — src/main.js ─────────────────────────┐
│ BrowserWindow + IPC handlers · permission allowlist · safeStorage key · report scrub │
│ breath-ghost recorder/player for --record / --replay                                 │
└───────────────┬─────────────────────────────────────────────────────┬────────────────┘
                │ utilityProcess.fork (live camera only)              │ IPC via preload
                ▼                                                     ▼ (window.tower / 'sense')
┌────── src/sense.js — sensing utility process ───────┐   ┌──── Renderer (sandboxed) — app/* ────┐
│ SmartSpectraSDK → numbers only                      │   │ index.html, app.js (state machine)   │
│ breath · rate · picture · stats · lost              │   │ breath.js (trace → level)            │
│ src/policy.js retry / backoff / camera size         │   │ core.js (puzzle rules) · scene.js    │
│ never registers videoOutput                         │   │ sound.js (Web Audio)                 │
└─────────────────────────────────────────────────────┘   └──────────────────────────────────────┘
```

- **Main process** ([`src/main.js`](../src/main.js)) creates the window, relays sensing events to the page (`win.webContents.send('sense', m)`), stores the optional encrypted key, applies the permission policy, and writes the signal report. In `--replay` mode it plays a breath-ghost file directly into the same relay, so the renderer cannot tell replay and live apart except by the badge it sets from `info.replay`.
- **Sensing process** ([`src/sense.js`](../src/sense.js)) is forked with Electron's `utilityProcess.fork` so a slow or stuck native call cannot freeze the window. It runs at high priority where the OS allows it. It holds the only reference to the SDK and camera in live mode.
- **Renderer** ([`app/index.html`](../app/index.html), [`app/app.js`](../app/app.js)) runs with `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false` and a strict CSP (`default-src 'self'`). The preload script ([`src/preload.js`](../src/preload.js)) exposes only `tower.info`, `start`, `stop`, `forget`, `report`, `cameraSettings` and `onSense`.

## Live SmartSpectra path, step by step

1. **Consent first.** The camera is not requested until the player presses **Agree and turn on camera** on the consent screen. Camera mode can also be left at any point (Quit / Esc), which stops the preview and stops sensing.
2. **Local framing preview.** [`app/app.js`](../app/app.js) calls `navigator.mediaDevices.getUserMedia({ video: 640×480 })` and shows it inside the framing screen. A 32×24 canvas samples average brightness twice a second to warn about dark or bright light. This preview is local and is closed (`track.stop()`) **before** sensing starts so the two never compete for the camera or processor.
3. **Sensing starts.** The renderer calls `tower.start(key, remember)`. Main forks [`src/sense.js`](../src/sense.js) and posts `{ type: 'start', key }`. The API key can come from the consent box, `SMARTSPECTRA_API_KEY`, or an opt-in `safeStorage`-encrypted file.
4. **SDK configuration.** The worker creates a fresh SDK instance per session:

   ```js
   const s = new SmartSpectraSDK({
     apiKey: key,
     enableTelemetry: false,
     requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE],
   });
   s.useCamera(CameraSelection.default, { ...size, fps: 30 });
   ```

   It registers **no** `videoOutput` listener: frames stay in the native SDK and are never copied into JavaScript. The game window receives only numeric events.
5. **SDK events consumed** ([`src/sense.js`](../src/sense.js)):

   | SDK event | What the worker does | What the game shows |
   |---|---|---|
   | `processingStatus` | `kRunning` → `running`; `kError` → ends the session after a 300 ms grace so a late error code wins | `Camera on` badge, `Connected to Presage` check |
   | `validationStatus` | forwards `{ code, hint }` as `picture` | plain-language picture hints; `Picture: Good / Needs a fix` |
   | `frameSentThrough` | counts accepted / refused frames, reported every 2 s as `stats` (`fps = sent / 2`, median delay, readings) | `Camera speed`, `Delay` in **Live signals** |
   | `metrics` | `decodeMetrics(buf).breathing`: forwards `upperTrace` points as `breath` and the last rate as `rate`; measures trace delay and refreshes a 90 s watchdog; calls `policy.reading()` | the orange trace, breath level, `Breathing rate` |
   | `error` | non-retryable errors end the session with their code | error copy on the lost / consent screen |

   Every metrics packet with trace points resets the 90-second "no reading" watchdog. When the SDK ends or fails, the worker asks [`src/policy.js`](../src/policy.js) what to do and emits `lost`.

6. **Retry and degrade policy** ([`src/policy.js`](../src/policy.js), pure and unit-tested):
   - Stop at once on bad key / config / no credits / metric unavailable (codes 2, 3, 4, 13) with plain-language copy.
   - Otherwise retry with exponential backoff (0.7 s → 8 s), giving up after 6 consecutive session failures without a reading. Any real reading resets the count.
   - On repeated low-frame-rate stops (code 14), every second slow failure steps the camera picture down 640×480 → 640×360 → 320×240. If the smaller size is refused (code 7), it returns to 640×480.
   - The game shows the SDK's own hints during tuning and play (dark, too bright, move to the middle, show upper chest, hold still, camera running slowly…).
7. **Stopping.** `tower.stop()` posts `stop` to the worker (`stopAsync()` + `destroy()`), with a 2.5 s kill fallback if the native call is stuck. `before-quit` also stops sensing. If the worker exits unexpectedly, the page gets a non-retryable `lost` event.

## From chest trace to balloon

### Breath level — [`app/breath.js`](../app/breath.js)

SmartSpectra's `breathing.upperTrace` has no fixed scale or direction, so the renderer learns both:

- **Smoothing and normalisation:** trace points are smoothed (τ = 110 ms), kept in a 14 s window, de-drifted after 10 s, and mapped to 0–1 by the 6th/94th percentiles. A floor on the span (45% of the recent typical span) stops resting noise from counting as breaths. A gap longer than 2 s starts a new baseline.
- **Learning direction during tuning:** the tuning screen shows a 6 s cosine guide circle for the player to follow. After 2.5 guide cycles (about 15 s), and every 400 ms after that, the reader correlates the recent trace against the guide at lags 0–1300 ms in 100 ms steps. The best match is accepted only when `|r| ≥ 0.55`; its sign becomes the trace's direction. Without a match the screen asks for a clearer view / deeper breathing and shows "Not clear yet" after 5 cycles.
- **Loop length:** `loopSeconds(rate)` uses the latest `breathing.rate` when its confidence is at least 45: four breaths (`240 / rate`), clamped to 15–28 s; otherwise 20 s. `breathing.rate` is also displayed in **Live signals**.

### Puzzle rules — [`app/core.js`](../app/core.js)

`Round` is pure game logic with no drawing, sound or camera: `step(dt, breath)` receives a breath level from 0 to 1 and returns events.

- Constants: `FULL = 0.72`, `EMPTY = 0.30`, sample rate `RATE = 30` Hz, lantern hand-over time `HANDOVER = 0.8` s, `MIN_BREATHS = 2`.
- A balloon of kind `up` rises as the breath level rises; a `down` balloon is counter-weighted and rises as you breathe out (`height = 1 - level`).
- The current take is recorded at 30 samples/s into `live` for the length of the loop (`seconds`). When the loop ends, the take is **sealed** only if the lantern has moved past this balloon (`light.at > turn`) and — except on the last balloon — at least two breaths were counted (`breath > 0.72` then back below `0.30`). Otherwise the loop rewinds with `missed` or `more-breaths` and the player retries; already sealed takes are kept.
- Sealed takes replay in sync via `levelOf(i, t)`. That is the "ghost": balloon 2 is flown while the player's recorded balloon-1 breath loop is played back beside it, and balloon 3 adds the second recorded loop.
- The lantern slides from balloon `i` to `i+1` when balloon `i` is fuller than `FULL` and (except on the last balloon) balloon `i+1` is lower than `EMPTY`; it only ever moves downhill.
- Five flights (`FLOORS`): Answer (2, up/up), Counterweight (2, up/down), Round (3, up/up/up), Turnabout (3, up/up/down), Unison (3, up/down/up). `opposite(kinds)` gives the breathing phase each take needs, used by the title animation and tests.

### Game loop and modes — [`app/app.js`](../app/app.js)

- **Modes:** `camera` (breath comes from `BreathReader` on SDK trace), `keys` (hold Space / mouse to breathe in), `watch` (self-playing, using the same `Round` rules). Fallback modes are labelled on screen (`Space bar mode (no camera)`, `Demo (no camera)`).
- **Render loop:** `requestAnimationFrame`; while sensing it is capped at roughly 30 fps to leave cycles for the camera. In camera mode the displayed breath eases toward the reader's level (rate constant 16 s⁻¹). Canvas drawing lives in [`app/scene.js`](../app/scene.js); sound is synthesised with Web Audio in [`app/sound.js`](../app/sound.js).
- **Screens:** `title` → `consent` → `framing` → `tuning` → `play` ↔ `lost` → `finale`, plus the `how`, `flights` and `settings` pages. The **Live signals** panel is an aside available from tuning/play/lost in camera mode.
- **Pauses and resumes:** in camera play, if no breath reading has arrived for 1.5 s the game pauses on the `lost` screen and keeps sealed takes; the current loop restarts with `round.rewind()` once a reading has arrived and stayed current for 1.5 s. A non-retryable stop shows **Try again** (reuses the learned direction) or **Use space bar**. An auth failure clears the saved key and returns to consent.
- **Badges:** `Camera on` / `Opening camera` / `Camera off` in live camera mode; `Replaying a recording` in replay mode; explicit no-camera labels for Space bar and demo.

## Replay and recording — [`packages/breath-ghost`](../packages/breath-ghost/index.js)

`breath-ghost` is a small JSONL recorder/replayer for numeric sensing events with real timing:

- Line 1 is a header (`{ breathGhost: 1, startedAt, source, signals }`); each further line is `[msSinceStart, { type, ... }]`.
- Only `breath`, `rate` and `picture` events are recorded. **Recordings never contain pictures.**
- `--record take.jsonl` records a live session and writes the file on quit. `--replay take.jsonl` loops a recording with timestamps shifted to the present and feeds it through `toGame()` — the same path live worker messages take.
- `samples/demo-take.jsonl` is a **synthetic** take generated by [`scripts/make-demo-take.js`](../scripts/make-demo-take.js) (no person, no camera, no key). `npm run demo` runs it; the UI reads `Replaying a recording` throughout. It is valid input checked by the test suite.
- `docs/live-run-report.txt` is not a recording; it is the numbers-only signal report produced by the in-app **Copy signal report** action from a real Windows webcam session.

## Data, privacy and security controls

| Concern | Implementation |
|---|---|
| Camera permission | `session.defaultSession.setPermissionRequestHandler` allows only `media` / single `video` request from the app's own `file://` page. |
| Preview frames | Shown only inside the local framing screen, used for a local brightness check on a 32×24 canvas, then the tracks are stopped before sensing begins. Never saved or sent. |
| SDK media | `src/sense.js` registers no `videoOutput` listener; only decoded numeric breathing metrics leave the SDK. |
| Network | The renderer CSP allows no external connections. Roundelay's only network path is the SmartSpectra SDK in the sensing process. Window-open requests are denied; only the Presage API-key dashboard URL is opened in the system browser. |
| SDK telemetry | `enableTelemetry: false` on the SDK instance. |
| AI Insights path | The SDK's AI Insights path may send derived numeric breathing metrics (not video/images) to Presage's AI service. Roundelay does not use or display Insights output and has no documented switch to disable that SDK path; this is disclosed on the consent screen, Privacy and settings, README and DEV post. |
| API key | Kept in memory while the app is open, can come from `SMARTSPECTRA_API_KEY`, and is written to `key.bin` in Electron's `userData` folder only if the player opts in and `safeStorage` encryption is genuinely available (hidden on Linux when only `basic_text` fallback exists). **Forget** / auth failure removes it. |
| Local storage | `localStorage` holds completed flights (`floors`), retry bests (`best`) and the breathing-cue preference (`guide`). Raw breath traces and recordings stay in memory unless the player explicitly passes `--record` or presses **Copy signal report** / **Save photo**. |
| Signal report | `Copy signal report` collects numbers about speed and signal quality plus the last scrubbed SDK log lines. `clean()` replaces the home-directory path and any 36+ character token with `[home]` / `[long-id]`; it writes `roundelay-report.txt` beside the app and copies it to the clipboard. |
| Delete everything | Privacy and settings → **Delete my key and progress** (two-step) calls `forget` (removes `key.bin`, clears the in-memory key) and `localStorage.clear()`. Uninstalling / deleting the app's data folder removes the rest. |
| Not medical | No diagnosis, treatment or medical decision-making; the consent and settings screens advise breathing normally and stopping if dizzy. |

## Failure handling on slow computers

The build machine was a 2015 Intel i7-5500U laptop whose camera repeatedly paused during play. The design choices that follow from that are visible in the code and in [`docs/live-run-report.txt`](live-run-report.txt):

- native camera + SDK in a separate high-priority utility process, no `videoOutput` listener;
- local preview closed before sensing, 30 fps render cap while sensing, 2.5 s grace after an error status;
- SDK validation hints surfaced verbatim, sustained low frame rate handled by policy (smaller camera picture, bounded retries, then a clear explanation);
- pauses keep sealed loops and offer Space-bar continuation; a 90 s watchdog catches a hung session.

## Tests and verification

- `npm test` runs **25 tests** (`node --test test/core.test.js test/breath.test.js`) using synthetic signals only: breath scaling/drift/noise, breath counting, direction learning (including refusal of random movement), loop length limits, policy stops/retries/camera step-down, breath-ghost round-trip and timing, validity of the synthetic demo take, and the puzzle rules across all flights (including that breathing in step never wins Flight 1).
- Replay mode is verified end to end on Windows and Linux. Live mode is exercised by the real Windows session captured in `docs/live-run-report.txt`.
- The 2½-minute demo video (<https://youtu.be/PAXJHszNlm0>) leads with that real live camera footage (face not shown, audio muted, one labelled jump cut at ~0:23 over camera pauses) and then shows the camera-free replay, labelled **Replaying a recording**. The **Live signals** side panel was not opened during the live session, so it appears in the replay part; the video and post say so.

## File map

| Path | Role |
|---|---|
| [`src/main.js`](../src/main.js) | Electron main process: window, permissions, IPC, key storage, sensing worker / replay, report scrubbing and saving |
| [`src/sense.js`](../src/sense.js) | Utility process holding `@smartspectra/node-sdk`; turns SDK callbacks into numeric messages |
| [`src/policy.js`](../src/policy.js) | Pure retry / backoff / camera-size policy and user-facing error copy |
| [`src/preload.js`](../src/preload.js) | `contextBridge` API (`window.tower`) for the sandboxed renderer |
| [`src/start.js`](../src/start.js), [`start.bat`](../start.bat) | Launchers that clear `ELECTRON_RUN_AS_NODE` before starting Electron |
| [`app/index.html`](../app/index.html) | All screens, CSP, styles reference |
| [`app/app.js`](../app/app.js) | State machine, camera flow, tuning, play loop, Live signals, signal report, photo |
| [`app/breath.js`](../app/breath.js) | Trace → breath level; direction/lag learning; loop length |
| [`app/core.js`](../app/core.js) | Pure puzzle rules (`Round`, `FLOORS`, `opposite`) |
| [`app/scene.js`](../app/scene.js) | Canvas balloons, ropes, lantern, breath chart, photo |
| [`app/sound.js`](../app/sound.js) | Web Audio wind, burner and chime synthesis |
| [`packages/breath-ghost/index.js`](../packages/breath-ghost/index.js) | Record and replay numeric sensing events with real timing |
| [`samples/demo-take.jsonl`](../samples/demo-take.jsonl) | Synthetic 120 s take used by `npm run demo` |
| [`scripts/make-demo-take.js`](../scripts/make-demo-take.js) | Generator for the synthetic take |
| [`test/`](../test) | 25 `node:test` tests |
| [`docs/dev-post.md`](dev-post.md) | Submission post copy (published on DEV) |
| [`docs/SUBMIT.md`](SUBMIT.md) | Submission checklist and status |
| [`docs/live-run-report.txt`](live-run-report.txt) | Signal report from the real Windows webcam session |
| [`docs/screenshots/`](screenshots) | Screenshots used in README and DEV post |

## Known limits

- Live camera motion depends on the machine and light; on slow hardware the SDK may pause, which Roundelay reports, retries or pauses around. The demo's live part is a real session with those pauses cut around and labelled.
- The camera mode's **Live signals** side panel is an inspection tool, not a monitor; it was left closed in the recorded live session.
- The AI Insights path inside the SmartSpectra SDK is disclosed but not controlled by Roundelay.
- Roundelay is a puzzle game, not a medical or diagnostic device, and has no server-side component or account system.

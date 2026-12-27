# Roundelay

**Fly three hot-air balloons at once, using only your breath.**

Roundelay is a puzzle game played with your breathing. You fly one balloon for a short loop and the game records it. Then you fly the next balloon while your first loop replays beside you, and then a third. A lantern has to travel from balloon to balloon along ropes, and it only slides downhill. It reads real chest movement from an ordinary webcam with the [Presage SmartSpectra SDK](https://github.com/Presage-Security/SmartSpectra).

Built for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09).

**DEV submission post:** [Roundelay: a balloon puzzle flown by your breath and your own recorded ghost](https://dev.to/vincentt/roundelay-a-balloon-puzzle-flown-by-your-breath-and-your-own-recorded-ghost-571n).

**Demo video (2½ min):** [watch on YouTube](https://youtu.be/PAXJHszNlm0). **Part 1** is a real webcam session with the Presage SmartSpectra SDK (face not shown, audio muted, one labelled jump cut where the camera paused on a slow laptop); **Part 2** is the camera-free replay, clearly labelled **"Replaying a recording"** throughout. The [97-second replay-only MP4](https://github.com/vincentofweb3/roundelay/releases/download/v1.0.0/roundelay-demo-replay.mp4) is still on the [v1.0.0 release](https://github.com/vincentofweb3/roundelay/releases/tag/v1.0.0), and live-run numbers are in [`docs/live-run-report.txt`](docs/live-run-report.txt).

![Roundelay: a balloon replaying your last loop while you fly the next one, with the Live signals panel open](docs/screenshots/playing-signals.jpg)

## Why it needs a real signal

The lantern crosses only when one balloon is high and the next is low. One body cannot be full and empty at the same time, so you have to cooperate with your own earlier breathing. The tests check that breathing in the wrong phase never completes a flight.

| Flight | Balloons | What you do |
|---|---|---|
| 1 | 2 | Breathe opposite to your first loop |
| 2 | 2 | The striped balloon works in reverse, so breathe in step |
| 3 | 3 | Each loop answers the last |
| 4 | 3 | Opposite, then in step |
| 5 | 3 | All three loops in step |

## Judge's guide

Everything needed to review Roundelay is in this repo. No account or login is needed for the game itself; replay needs no key and no webcam, and live camera mode uses your own free SmartSpectra API key.

| To check | Where |
|---|---|
| What it is and why it needs a live signal | [Why it needs a real signal](#why-it-needs-a-real-signal) and the [submission post](https://dev.to/vincentt/roundelay-a-balloon-puzzle-flown-by-your-breath-and-your-own-recorded-ghost-571n) |
| Demo video (2½ min) | [YouTube](https://youtu.be/PAXJHszNlm0): live camera mode first, labelled camera-free replay second |
| Run the game without a key or camera (about 3 minutes) | [1. Watch the camera-free replay](#1-watch-the-camera-free-replay-about-3-minutes-no-key-no-webcam) |
| Play live with SmartSpectra | [2. Play live with the real SmartSpectra signal](#2-play-live-with-the-real-smartspectra-signal) |
| Verify the SDK integration | [How SmartSpectra is used](#how-smartspectra-is-used) and [`src/sense.js`](src/sense.js) |
| Architecture and implementation | [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) |
| Real webcam session numbers | [`docs/live-run-report.txt`](docs/live-run-report.txt) |
| Consent and data handling | [Consent and data handling](#consent-and-data-handling) and the DEV post |
| Tests | [3. Run the tests](#3-run-the-tests): 25 passing (`npm test`) |
| Submission checklist and post copy | [`docs/SUBMIT.md`](docs/SUBMIT.md), [`docs/dev-post.md`](docs/dev-post.md) |

### 1. Watch the camera-free replay (about 3 minutes, no key, no webcam)

```bash
npm install
npm run demo
```

`npm run demo` starts the desktop game in its camera flow and feeds it [`samples/demo-take.jsonl`](samples/demo-take.jsonl), a **synthetic** breath-ghost recording. The corner badge reads **"Replaying a recording"** the whole time. No camera is opened and no network request is made. This is the same event path a live SmartSpectra session uses, so you can see tuning, the breath-driven balloons, the replayed ghost loop, the Live signals panel and the finale without a key.

### 2. Play live with the real SmartSpectra signal

You need Node.js 22 or newer, a webcam, and a (free) [SmartSpectra API key](https://physiology.presagetech.com/auth/register).

- **Windows:** double-click `start.bat` (it installs dependencies on first run) or run `npm install` then `npm start`.
- **macOS / Linux:** `npm install`, then `npm start`.

Then:

1. On the title screen press **Play with camera**.
2. Read the consent screen, paste your key (or set `SMARTSPECTRA_API_KEY` before starting), and press **Agree and turn on camera**.
3. Fit your face and upper chest in the outline; the game shows which camera it opened and checks the light locally. Press **I'm ready**.
4. Follow the growing circle for about 15–20 seconds so the game can learn which way your chest trace moves. The **Live signals** panel and the trace under the checklist show the real SDK reading as it arrives.
5. Fly the balloons with **Breathe in** / **Breathe out** cues. Press **Live signals** at any time to see the chest-movement trace, breathing rate, delay, camera speed and picture status coming from SmartSpectra.

What to look for when checking the SDK integration:

- The corner badge reads **Camera on** while SmartSpectra is reading, and **Live signals** shows the live trace, a breathing rate and per-2-second camera speed and delay.
- The white bar and the balloon move with your real chest movement. The first loop is replayed against you in the next balloon.
- SmartSpectra's own validation hints (too dark, move to the middle, show your upper chest, camera running slowly, hold still, etc.) appear on screen as the SDK reports them.
- If the camera or network drops, the game pauses, keeps recorded loops, restarts the session with backoff and, on slow computers, steps the camera picture down (640×480 → 640×360 → 320×240).

**No camera or key?** On the title screen choose **Play with space bar** (hold Space or the mouse button to breathe in) or **Watch a demo** (the game flies itself). Both are labelled on screen and never pretend to be camera input.

**Live run evidence:** [`docs/live-run-report.txt`](docs/live-run-report.txt) is the in-app signal report from a real Windows webcam session while building the game. It shows accepted frames (`26.5/s` typical), `breathing.rate` (`12.5`, confidence 58), a learned lamp match, validation codes including low frame rate (`11`), the slow-PC retry path and the finale. `Copy signal report` in the Live signals panel produces this report (numbers only, no key, no video).

### 3. Run the tests

```bash
npm test
```

25 tests cover the breath reader, learning direction, the puzzle rules, reconnect policy, `breath-ghost`, and the validity of the shipped synthetic demo take. They use synthetic signals and need no camera or key. `samples/demo-take.jsonl` has no real person's data.

## How SmartSpectra is used

| Signal / callback | What it does in the game |
|---|---|
| `breathing.upperTrace` (`MetricType.CHEST_BREATHING`) | Moves your balloon, fires its burner, and is recorded as the loop that replays beside you in the next balloon. |
| `breathing.rate` with confidence (`MetricType.BREATHING_RATE`) | Sets the loop length to four of your own breaths (`240 / rate`, clamped to 15–28 s), only when confidence is 45 or more. Shown in the Signals panel. |
| `validationStatus` | Shown as plain-language picture hints in tuning and play, and in the Signals panel ("Picture: Good / Needs a fix"). |
| `processingStatus` | Drives "Connected to Presage" and the Camera on / Opening badge. |
| `frameSentThrough` | Counts accepted/refused frames for the Live signals "Camera speed" and the signal report. |
| Trace timestamps | Measure the delay shown in the Signals panel and pause play if readings stop. |

### Where the integration lives

- **[`src/sense.js`](src/sense.js)** is the sensing process. It runs in an Electron `utilityProcess` so a slow native call can never freeze the window. It creates the SDK and asks only for breathing:
  ```js
  const s = new SmartSpectraSDK({
    apiKey: key,
    enableTelemetry: false,
    requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE],
  });
  s.useCamera(CameraSelection.default, { width: 640, height: 480, fps: 30 });
  s.on('metrics', (buf) => {
    const b = decodeMetrics(buf).breathing;
    if (b.upperTrace?.length) say('breath', { p: b.upperTrace.map((x) => [num(x.timestamp) / 1000, x.value || 0]) });
    const rate = (b.rate || []).at(-1);
    if (rate) say('rate', { value: rate.value || 0, confidence: rate.confidence || 0 });
  });
  ```
  It also listens to `processingStatus`, `validationStatus`, `frameSentThrough` and `error`. It deliberately registers **no** `videoOutput` listener, so no frames are copied to JavaScript and slow computers keep more of their frame rate. Only numbers are passed to the game window.
- **[`src/policy.js`](src/policy.js)** is the pure reconnect policy: stop at once on a bad key/config/credits/unavailable metric, otherwise back off (0.7 s → 8 s, giving up after six failures without a reading), shrink the camera picture after repeated low-frame-rate stops (code 14 → 640×360 → 320×240) and return to 640×480 if that smaller size is refused (code 7). Reports are written in plain language.
- **[`src/main.js`](src/main.js)** owns the window, permissions, sensing process, optional key storage, `--record`/`--replay`, and report saving. The window is locked down: context isolation, sandbox, no node integration, a strict CSP, camera permission only for the app's own `file://` page, navigation and new windows denied. The external "get one" link opens only the Presage dashboard in the system browser.
- **[`app/breath.js`](app/breath.js)** turns the unitless, unsigned SmartSpectra trace into a breath level from 0 to 1. The trace has no fixed scale or direction, so tuning with the circle learns the sign and checks the match (`|r| ≥ 0.55`, allowing a 0–1.3 s lag); a slow drift correction stops slumping from looking like breathing, and quiet resting periods do not turn noise into breaths.
- **[`app/core.js`](app/core.js)** is the pure puzzle: balloon lift, lantern hand-offs, sealing a loop into a take, and win conditions. It runs identically on real breaths, held Space or the built-in demo.
- **[`app/app.js`](app/app.js)** is the UI and state machine: consent → framing → tuning → play → lost/resume → finale, the Live signals panel, and the signal report. **`app/scene.js`** draws the balloons, ropes, lantern and breath chart on canvas; **`app/sound.js`** synthesises music and burner sounds in code.
- **[`packages/breath-ghost`](packages/breath-ghost)** is the small recorder/replayer used by `--record` and `--replay`. It records the numeric events (`breath`, `rate`, `picture`) with their real timing; recordings never contain pictures.

For process boundaries, the full event flow, the retry policy and privacy controls, see [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Consent and data handling

The full submission disclosure is in the DEV post. In short:

- **Consent:** the camera stays off until you press **Agree and turn on camera** on the consent screen. Nothing starts in the background. **Quit** or **Esc** leaves at any time and turns the camera and sensing off.
- **Video:** the framing preview is displayed locally and closed before SmartSpectra starts. Frames are processed on your computer; Roundelay never saves, uploads or sends video or pictures. The game window receives only numeric breath, rate, picture-status and timing events.
- **What leaves your computer:** the SmartSpectra SDK contacts Presage to validate your API key and report usage. SmartSpectra's AI Insights path can also send derived numeric breathing metrics (not video, not images) to Presage's AI service; the SDK shows `InsightSession::UpdateMetrics` attempts in its own log (see `docs/live-run-report.txt`). Roundelay does not use or display Insights output, and we found no documented setting that disables that SDK path, so the consent screen and settings disclose it.
- **Telemetry:** the SDK's optional telemetry is disabled (`enableTelemetry: false`). Roundelay has no analytics or telemetry of its own.
- **Stored on this computer:** finished flights, retry bests and display/sound settings in the app's local storage; your API key only if you tick "Save it, encrypted, on this computer" (Electron `safeStorage`; the option is hidden on Linux when only an insecure fallback is available). In memory only: raw breath points and traces, which are gone when you close the game.
- **Only when you press the button:** **Copy signal report** copies a numbers-only report and writes `roundelay-report.txt` beside the app; **Save photo** saves a PNG of the balloons; starting with `--record <file>` writes a numbers-only breath-ghost file on quit. Reports are scrubbed of the home folder path and long tokens.
- **Retention and deletion:** local progress stays until you delete it. **Privacy and settings → Delete my key and progress** removes the saved key and clears local storage; delete the `roundelay` folder in your system's app data to remove everything. SmartSpectra's own server-side handling of usage and any Insights metrics is governed by Presage's policies.
- **Not a medical device:** Roundelay is a game. It makes no diagnosis, treatment or medical decision, and it is not a monitor. Breathe comfortably; never strain or hold your breath; stop if you feel dizzy.

## Demo and replay tools

```bash
npm run demo                          # camera-free replay of the synthetic take, labelled in the UI
npm start -- --record take.jsonl      # save the numeric events of a live session (numbers only)
npm start -- --replay take.jsonl      # replay a recorded or synthetic take through the camera flow
npm run make:demo                     # regenerate samples/demo-take.jsonl
```

`npm run demo` is the same as `npm start -- --replay samples/demo-take.jsonl`. The synthetic take follows the 6-second tuning circle, then makes a 20-second play loop of four 5-second breaths with the second take mirrored, so a complete Flight 1 completes in the replay. A recording is a breathing trace (of a synthetic signal, or of a real person if recorded live): ask before recording someone and before sharing a file.

## Requirements and platform notes

- **Node.js 22+** and npm. Electron 43 and `@smartspectra/node-sdk` 3.5.0 are pinned in `package.json` / `package-lock.json`.
- **SmartSpectra runtime platforms:** Windows x64, macOS Apple Silicon (`darwin-arm64`), Linux x64 and Linux arm64 (glibc 2.35+). The game is developed and tested primarily on Windows 10 x64; it also runs on Linux with the same SDK package.
- **Linux:** if Chromium reports a sandbox error (common in containers or restricted user namespaces), run `npm start -- --no-sandbox` for local testing.
- **Live mode needs a webcam and a SmartSpectra API key.** The key can be pasted on the consent screen or supplied as the `SMARTSPECTRA_API_KEY` environment variable; a key saved through the app is encrypted with the OS keystore and is never written to the repo or to reports.

## Troubleshooting

| What you see | What to do |
|---|---|
| "The camera did not open" | Close other apps or browser tabs using the camera. On Windows, enable camera access for desktop apps in Settings (the error panel has a shortcut). |
| Tuning stays on "Looking for your breath" | Sit facing the screen about an arm's length away, put a light in front of you (not behind), keep your face and upper chest in view, and stay still. |
| "This computer could not keep up with the camera" | SmartSpectra code 14 (sustained low frame rate). Add light, close other apps, plug in the charger, lower the camera resolution or use **Use space bar** to continue without the camera. The policy retries with smaller pictures first. |
| Tuning says "Not clear yet" | Breathe a little deeper and follow the growing circle; the game needs at least about 15 seconds of trace that matches the circle. |
| Play says "Paused: no breathing signal" | Move back into the picture. Recorded loops are kept and the current loop restarts once readings return. |
| Wrong API key | The SDK error is shown on the consent screen and any saved key is forgotten. Paste a fresh key from the Presage dashboard. |
| No key or camera available | Use `npm run demo`, **Play with space bar**, or **Watch a demo**. |

## Project layout

```
app/                 renderer: UI, canvas scene, sound, breath reader, puzzle rules
  index.html         all screens (consent, framing, tuning, play, signals, settings, finale)
  app.js             state machine, camera flow, tuning, signals panel, report
  breath.js          trace → breath level; direction/scale learning; loop length
  core.js            pure Round / FLOORS puzzle logic
  scene.js           canvas balloons, ropes, lantern, chart, photo
  sound.js           Web Audio music and burner sounds
  img/               rendered balloon, lantern, post and background assets
src/                 Electron main process
  main.js            window, permissions, IPC, --record/--replay, key storage, report
  start.js           launcher that clears ELECTRON_RUN_AS_NODE
  preload.js         contextBridge API (tower.*)
  sense.js           SmartSpectra utility process (the SDK lives here)
  policy.js          reconnect/backoff/camera-size policy and error copy
packages/breath-ghost/   record/replay numeric signal events with real timing
samples/demo-take.jsonl  synthetic 120 s breath-ghost take used by `npm run demo`
scripts/make-demo-take.js generator for the synthetic take
test/                node:test suites (25 tests)
docs/                architecture, screenshots, real-run signal report, submission notes and post copy
```

## Credits and AI use

Built with AI help from Claude Code. The final audit, packaging, README, test additions, synthetic demo take, and capture harness were completed with an OpenCode agent session. The native camera, separate sensing process with high priority, and the warning about preview video slowing small computers were learned from other SmartSpectra builders' public notes, especially [Senti](https://github.com/Techkeyy/senti); no code was copied from it. Background photograph: *Spruit Sunrise* from [Poly Haven](https://polyhaven.com) (CC0). Balloons, lantern and post were modelled for this game and rendered in Blender under the same sunrise light. Sound is synthesised in code. Font: Instrument Sans, SIL Open Font License (`fonts/OFL-InstrumentSans.txt`). MIT licence.

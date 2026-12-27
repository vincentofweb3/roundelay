---
title: "Roundelay: a balloon puzzle flown by your breath and your own recorded ghost"
published: false
tags: devchallenge, presagechallenge
---

*This is a submission for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09)*

![Roundelay: a balloon replaying your last loop while you fly the next one, with the Live signals panel open](https://raw.githubusercontent.com/vincentofweb3/roundelay/main/docs/screenshots/playing-signals.jpg)

## What I Built

**Roundelay** is a desktop puzzle game where you fly hot-air balloons with your breathing.

You fly one balloon for a short loop and the game records that loop. Then you fly the next balloon while a ghost replays your first loop beside you, and then a third. A little lantern has to travel from balloon to balloon along ropes, and it only slides downhill. A hand-off works when one balloon is high and the next is low. One pair of lungs cannot be full and empty at the same time, so the only way to win is to cooperate with your own earlier breathing.

It reads chest movement and breathing rate from an ordinary webcam using the Presage SmartSpectra SDK. Five flights add a wrinkle each time: breathe opposite to your first loop, breathe in step with a balloon that runs in reverse, or keep three loops in step at once.

| Flight | Balloons | What you do |
|---|---|---|
| 1 | 2 | Breathe opposite to your first loop |
| 2 | 2 | The striped balloon works in reverse, so breathe in step |
| 3 | 3 | Each loop answers the last |
| 4 | 3 | Opposite, then in step |
| 5 | 3 | All three loops in step |

The whole thing runs locally as an Electron app (Windows, macOS and Linux). There is no account, no server of mine, and no login for judges.

## Demo

{% embed https://www.youtube.com/watch?v=PAXJHszNlm0 %}

**▶ [Watch the 2½-minute demo on YouTube](https://youtu.be/PAXJHszNlm0)** — live camera mode first, then the camera-free replay.

[![Watch the Roundelay demo on YouTube](https://raw.githubusercontent.com/vincentofweb3/roundelay/main/docs/screenshots/playing-signals.jpg)](https://youtu.be/PAXJHszNlm0)

**What the video shows, plainly**

- **0:00–0:52 — intro and live camera mode (Part 1).** Footage from one real webcam session on the Windows build machine, running Presage SmartSpectra SDK 3.5.0. SmartSpectra learns my breathing (6% → 98%) while the setup card shows **Connected to Presage** and **Breathing found**, then Flight 3 starts. The `Camera on` badge stays visible, the orange line is the SDK's live chest-movement trace, and the balloons answer it. There is one labelled jump cut at about 0:23 where the camera paused on that slow laptop. No face is shown and audio is muted; the brief "camera is running slowly" hint is the SDK's own validation message. The live trace lifts Balloon 1, then Balloon 2 replays the recorded loop as a ghost and is caught.
- **0:52–2:23 — camera-free replay (Part 2).** Roundelay's built-in replay mode drives the same game with a synthetic breath recording — no webcam, no API key. The corner badge reads **"Replaying a recording"** throughout. It shows the consent screen, tuning, the balloons moving with the incoming trace, the **Live signals** panel, the recorded loop coming back as a ghost in balloon 2, and the Flight 1 finale.
- **2:23–2:30 — how it works and how to run it.**

**About the live part's limits, plainly:** the live footage comes from a single real session on a 2015 i7-5500U laptop, where the camera paused repeatedly during play. The live segment uses clean stretches joined by one labelled jump cut and ends as Balloon 3 begins; it does not show the whole flight. The **Live signals** side panel was not opened in that session, so the panel appears in the replay part — the live part itself shows the SDK setup checks, the live chest trace in the tuning card and in-play panel, and the balloon responses. The 97-second replay-only MP4 is also on the [v1.0.0 release](https://github.com/vincentofweb3/roundelay/releases/tag/v1.0.0).

**Live-mode evidence:** the same event path is fed in camera mode by the real SDK. [`docs/live-run-report.txt`](https://github.com/vincentofweb3/roundelay/blob/main/docs/live-run-report.txt) is the signal report copied from a real Windows webcam session on the build machine (Intel i7-5500U):

- camera pictures accepted at **26.5/s** typical, **15 ms** typical trace delay, **first reading after 16 s**;
- **`breathing.rate` 12.5** (confidence 58) → loop length **20 s**;
- a learned lamp match of **−0.61 at 1300 ms late**, so the game could map the unsigned trace to breaths;
- validation codes seen live, including **code 11** (frame rate low, 743 frames) and **code 14** (frame rate too low to measure reliably: the camera was opened 3 times and lost twice, and the session recorded `flights done 2`).

That old i7-5500U machine is exactly why the app shows the SDK's validation hints, steps the camera picture down on repeated low-frame-rate stops, pauses and resumes when readings stop, and offers a camera-free Space-bar mode. `npm run demo` reproduces the replay part on any computer with no key and no camera; `npm test` runs 25 tests.

## Code

**Public repository:** <https://github.com/vincentofweb3/roundelay> (MIT)

Setup is in the [README](https://github.com/vincentofweb3/roundelay#readme). In short, with **Node.js 22+**:

```bash
npm install
npm run demo     # camera-free replay, no key or webcam needed
npm test         # 25 tests, synthetic signals only
npm start        # live play: webcam + free SmartSpectra API key
```

On Windows, `start.bat` installs dependencies and starts the app. For live play, paste a SmartSpectra API key on the consent screen (or set `SMARTSPECTRA_API_KEY`). The README covers troubleshooting, platform notes and the project layout.

## How It Responds to Human Signals

Roundelay asks SmartSpectra for two live signals: **chest breathing** (`MetricType.CHEST_BREATHING`, via `breathing.upperTrace`) and **breathing rate** (`MetricType.BREATHING_RATE`, via `breathing.rate`).

The SDK runs in a separate Electron `utilityProcess` ([`src/sense.js`](https://github.com/vincentofweb3/roundelay/blob/main/src/sense.js)) at high priority, so a slow native call can never freeze the window. This is the whole sensor setup:

```js
const sdk = new SmartSpectraSDK({
  apiKey: key,
  enableTelemetry: false,
  requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE],
});
sdk.useCamera(CameraSelection.default, { width: 640, height: 480, fps: 30 });
sdk.on('metrics', (buf) => {
  const b = decodeMetrics(buf).breathing;
  if (b.upperTrace?.length) say('breath', { p: b.upperTrace.map((x) => [num(x.timestamp) / 1000, x.value || 0]) });
  const rate = (b.rate || []).at(-1);
  if (rate) say('rate', { value: rate.value || 0, confidence: rate.confidence || 0 });
});
```

There is deliberately **no `videoOutput` listener** — it costs frame rate on slow computers, and the game does not need pixels. Only numbers cross from the sensing process to the game.

What the game does with each callback:

| Signal / callback | What changes on screen |
|---|---|
| `breathing.upperTrace` | The chest-movement trace moves your balloon up and down and fires its gas burner. Between flights it is recorded as a "breath ghost" — a timed numeric loop — and replayed beside you in the next balloon. |
| `breathing.rate` + confidence | When confidence is at least 45, the loop length becomes four of your own breaths: `240 / rate`, clamped to 15–28 s. That loop length sets how long each balloon stays aloft. |
| `validationStatus` | Plain-language picture hints ("It's too dark. Add light in front of you.", "Move to the middle of the picture.", "The camera is running slowly…") during setup and play, and a "Picture: Good / Needs a fix" line in the Live signals panel. |
| `processingStatus` | Drives the "Connected to Presage" state and the Camera on / Opening badge. |
| `frameSentThrough` | Accepted and refused frame counts, shown as per-2-second "Camera speed" in the Live signals panel and summarised in the signal report. |
| Trace timestamps | Measure reading delay for the Live signals panel, and pause play ("Paused: no breathing signal") if readings stop. |

**Turning an unsigned trace into breath.** `upperTrace` has no fixed units, scale or sign — depending on the person and camera, breathing in can push the values up or down. During step 3 of camera setup, the game shows a six-second breathing circle for 15–20 seconds and fits your trace against it, requiring `|r| ≥ 0.55` with a 0–1.3 s lag allowance to learn the direction and scale. If the match is weak after 30 s it says so plainly instead of guessing. A slow drift correction keeps slumping from looking like breathing, and the puzzle logic in [`app/core.js`](https://github.com/vincentofweb3/roundelay/blob/main/app/core.js) is pure and identical whether the breath came from SmartSpectra, held Space, or the built-in demo. The tests check that breathing in the wrong phase never completes a flight.

**When the camera struggles.** [`src/policy.js`](https://github.com/vincentofweb3/roundelay/blob/main/src/policy.js) turns SDK error codes into decisions. Bad key, bad config, missing credits or unavailable metrics stop immediately with a plain explanation. Recoverable stops back off (0.7 s → 8 s, giving up after six failures without a reading). Repeated low-frame-rate stops (code 14) step the requested camera size down 640×480 → 640×360 → 320×240, and code 7 returns it to 640×480. Recorded loops are kept while the current one restarts after a dropout.

**Replay mode** (`npm run demo`, `--replay <file>`, `--record <file>`) uses [`packages/breath-ghost`](https://github.com/vincentofweb3/roundelay/tree/main/packages/breath-ghost) to record and replay the numeric `breath`, `rate` and `picture` events with their real timing. It enters the same state machine as camera mode, which is why the replay part of the demo video could exercise tuning, the Live signals panel and the ghost hand-off without pretending a synthetic signal was live.

## Prize Categories

I'm entering **both** prize categories, as well as the overall Best Overall Human-Sensing App pool.

### Best Game or Interactive Experience

The novel bit is the puzzle constraint: **you have to play against a recording of yourself.** A lantern only moves downhill, so you must hold one balloon high while the ghost of your previous loop takes the next one low. You cannot fake that with one breathing pattern — breathing in the wrong phase leaves the lantern stuck, and the tests assert it.

That makes the loops feel like turns in a conversation. Flight 1 teaches you to breathe opposite your ghost; Flight 2 adds a striped balloon that reads your breath in reverse, so suddenly you must breathe in step; later flights chain two recorded loops of different lengths with three balloons on screen. Each flight is short (a loop is four breaths, 15–28 s), readable at a glance, and ends with a little lantern arriving at the post at sunrise. The world is hand-built: Blender-rendered balloons, ropes, post and lantern over a CC0 Poly Haven sunrise, with a generative Web Audio soundtrack and burner sounds.

### Best Accessibility or Wellbeing Use

Roundelay is a game, **not a therapy tool or a medical device**, and I am not claiming health outcomes. I'm entering this category because it is designed as a small, playful breathing break that respects the player, and because it deliberately does not require a camera to be playable.

- **Three honest ways to play:** camera, **Space bar / mouse** (hold to breathe in), or **Watch a demo**. The fallback modes are labelled on screen and never pretend to be camera input. Someone without a webcam, with poor lighting, on a slow computer, or who simply does not want a camera on can still play every flight.
- **No pressure:** the consent screen says to breathe normally, not to strain or hold your breath, and to stop if dizzy. The in/out cue can be switched off once you have learned the rhythm.
- **Comfort and access:** `prefers-reduced-motion` is honoured (sway, drift and transitions are stilled), controls are real buttons with visible focus outlines, Escape backs out, the incoming breath trace and rate are always inspectable in **Live signals**, and every failure message says what happened and what to do next.
- **Consent and data handling by default:** the camera stays off until you explicitly agree, video is never saved or sent by Roundelay, the API key is only stored if you opt in to OS-encrypted storage, and one button deletes key and progress. Details are in the next section.

## Consent and Data Handling

**Consent before the camera opens.** Camera mode starts with a consent screen that explains what the camera is for, what leaves the computer, and what is stored. The camera and SmartSpectra start only when you press **Agree and turn on camera**. Nothing watches in the background. **Cancel**, **Quit** or **Esc** leaves at any time and stops the camera and sensing process. A local framing preview lets you check light and position before any SmartSpectra session starts. Replay, Space-bar and Demo modes never access the camera and are labelled as such on screen.

**Video and pictures.** The framing preview is displayed locally and closed before the SDK starts. SmartSpectra processes camera frames on your computer; Roundelay gives the SDK no `videoOutput` callback and receives only numeric breath, rate, picture-status and timing events. Roundelay does not save, upload or transmit video or pictures. The **Save photo** button on the finale downloads a PNG of the drawn balloon scene (not a webcam frame). Roundelay does no face recognition and requests no expression or emotion metrics.

**What is stored on your computer.**

- *In memory only:* raw breath trace points, breath levels, current loops and the API key you pasted for this session. They are gone when you close the game.
- *Local storage* (inside the app's Electron profile folder): finished flights (`floors`), your fewest retries per flight (`best`), and whether the breathe-in/out cue is on (`guide`).
- *API key, only if you tick "Save it, encrypted, on this computer":* encrypted with Electron `safeStorage` through the OS keystore and written to `key.bin` in the app's user-data folder. Where the system cannot encrypt it properly (for example Linux with only the insecure `basic_text` backend), the checkbox is hidden and the key is kept in memory only. A key supplied through the `SMARTSPECTRA_API_KEY` environment variable is not copied anywhere by the app.
- *Files created only when you ask:* **Copy signal report** copies a numbers-only report to the clipboard and writes `roundelay-report.txt` beside the app; **Save photo** writes `roundelay-flight.png`; starting with `npm start -- --record take.jsonl` writes a numeric breath-ghost file on quit. Reports are scrubbed of your home-folder path and long token-like strings. A breath-ghost recording contains no video or audio, but it is still a trace of someone's breathing — ask before recording another person and take care when sharing one. The shipped `samples/demo-take.jsonl` is synthetic.

**What leaves your computer.**

- **Roundelay itself** has no accounts, servers, analytics, ads or telemetry. Its only network path is the SmartSpectra SDK. The renderer is locked down (sandbox, context isolation, no Node integration, strict CSP), navigation and new windows are denied, and the only external link it can open is the Presage API-key dashboard in your system browser.
- **SmartSpectra SDK:** when you start camera mode, the SDK contacts Presage to validate your key and report usage. Presage's own policies govern that server-side handling; see [SmartSpectra Telemetry and Privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy).
- **SDK telemetry is switched off:** the app creates the SDK with `enableTelemetry: false`.
- **AI Insights path (optional AI service in the SDK, disclosed up front):** SmartSpectra's AI Insights path can send derived numeric breathing metrics — **not video and not images** — to Presage's AI service. Roundelay requests only chest breathing and breathing rate, never uses or displays Insights output, and has no switch for that SDK path because I found no documented setting that turns it off. The SDK's own log shows `InsightSession::UpdateMetrics` attempts (it appears in `docs/live-run-report.txt`, where that call failed locally for lack of device key material). Because it may succeed elsewhere, the consent screen and Privacy and settings say plainly: *"It may also send breathing numbers to Presage's AI service, and we can't turn that off."* If that is not acceptable to you, do not use camera mode: Space bar, Demo and replay never load the SDK. (I did not enable any other AI service, and Roundelay sends no data to any AI provider of mine.)

**Retention and deletion.** Local progress stays on your computer until you delete it. **Privacy and settings → Delete my key and progress** removes the saved `key.bin`, clears the app's local storage (flights, bests, cue preference) and resets the screen. To remove everything, also delete the app's `roundelay` folder in your system's app-data location (`%APPDATA%\roundelay` on Windows, `~/Library/Application Support/roundelay` on macOS, `~/.config/roundelay` on Linux). A saved key you supplied via an environment variable is yours to remove. Reports, photos and ghost recordings are ordinary files you created and can delete like any file. Data Presage receives in camera mode is retained under Presage's policies, not mine; Roundelay has no ability to delete it.

**Health and safety.** Roundelay is a game, not a medical device. It makes no diagnosis, treatment or medical decision, and it is not a monitor. It does not diagnose, treat or evaluate any condition. Breathe comfortably, never strain or hold your breath, and stop if you feel dizzy. No covert or non-consensual monitoring: the camera is visible in the framing step, the badge stays on screen while it is active, and the app never starts sensing on launch.

## Credits and AI Use

- Built with AI assistance: **Claude Code** wrote most of the game with me, and an **OpenCode** agent session (DeepSeek V4.1 Flash) did the final audit, extra tests, README, synthetic demo take and capture harness. All code, media and this post were reviewed before submission.
- The native-camera approach, separate high-priority sensing process, and the finding that a preview/video callback hurts frame rate on slow machines came from other SmartSpectra builders' public notes, especially [Senti](https://github.com/Techkeyy/senti) by Techkeyy. No code was copied from it.
- Background photograph: *Spruit Sunrise* from [Poly Haven](https://polyhaven.com) (CC0). Balloons, lantern and post were modelled for this game and rendered in Blender under the same sunrise light. Sound is synthesised in code. Font: Instrument Sans, SIL Open Font License.
- Roundelay source is [MIT licensed](https://github.com/vincentofweb3/roundelay/blob/main/LICENSE).

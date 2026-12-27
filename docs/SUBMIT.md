# Submitting Roundelay to DEV

Deadline: **December 27, 2026, 11:59 PM PST** (December 28, 2026, 07:59 UTC).
Challenge: <https://dev.to/challenges/presage-2026-12-09>

## What is already in place

- Public repo: <https://github.com/vincentofweb3/roundelay> (MIT, `main` branch, topics set).
- Replay-mode demo video: <https://github.com/vincentofweb3/roundelay/releases/download/v1.0.0/roundelay-demo-replay.mp4> (97 s, 1440×900, H.264, silent). Also saved at `roundelay-demo-replay.mp4` in the workspace root and `C:\Users\hp\Downloads\roundelay-demo-replay.mp4`.
- Live-run evidence: [`docs/live-run-report.txt`](live-run-report.txt) (real Windows webcam session).
- Submission post, ready to paste: [`docs/dev-post.md`](dev-post.md).
- Tests: 25 passing (`npm test`). Replay flow verified end to end on Windows and Linux.

The demo video is **replay mode** (synthetic breath take through the real game), clearly labelled on screen and in the post. It does not show a live webcam SDK session. If you can add a short live clip, do that before publishing (see below).

## 1. Publish the DEV post

1. Open <https://dev.to/new>.
2. Title: `Roundelay: a balloon puzzle flown by your breath and your own recorded ghost`
3. Tags: `devchallenge`, `presagechallenge` (DEV allows up to four).
4. Paste the body of [`docs/dev-post.md`](dev-post.md). The file begins with YAML frontmatter (`title`, `published`, `tags`); either paste the whole file if the editor shows the frontmatter block, or set title/tags/published in the UI and paste from `*This is a submission...*` down.
5. Cover image: upload `docs/screenshots/playing-signals.jpg` (or `docs/screenshots/title.jpg`).
6. Preview the post. Check that the two images load, the release video link downloads, and the section headings are intact.
7. Publish, then confirm the post carries the `#presagechallenge` tag and appears on <https://dev.to/t/presagechallenge>.

Optional formatting improvements:

- If you upload the video to YouTube, replace the two links in **Demo** with the YouTube URL (or embed it) and add a line saying it is the same clip.
- **Agent Session** (optional): upload a curated transcript at <https://dev.to/agent_sessions/new>, mark it public, and embed it in a new `## Agent Session` section. Check the transcript for keys and personal paths first.

## 2. Strongly recommended: add a live camera-mode clip

Judges verify live Presage signals from the repo and the demo video. A 20–40 second live segment at the top of the video closes that gap honestly.

1. Make sure the Windows copy has the latest code (it is synced from this repo; keep its `node_modules`) and that no other app is using the webcam.
2. Start it: double-click `start.bat`, or run `npm start` in `C:\Users\hp\Downloads\roundelay-v3\roundelay`.
3. Start recording with OBS or Xbox Game Bar (`Win+G`). The consent screen is safe to show; if you do not want your face in the clip, stop the recording before the framing preview, or cover/crop that part in an edit.
4. Press **Play with camera**, then **Agree and turn on camera** (your saved key should be picked up), press **I'm ready**, and follow the breathing circle for 15–20 seconds. Keep the recording running when the trace appears under the checklist.
5. When play starts, open **Live signals** so the chest-movement trace, breathing rate, delay and camera speed are visible next to the **Camera on** badge. Fly balloon 1 and then let balloon 2 start so the recorded ghost loop is visible. Stop recording.
6. Put the live clip first in the **Demo** section (or upload it to YouTube and embed it above the replay clip). Rename the replay sentence to say which clip is which, and make sure nothing claims the replay is live.

If you cannot record a live clip, publish as is: the post is honest about the replay clip and points to the real live-run report and the code.

## 3. Final checks

- [ ] Post published with tags `devchallenge` and `presagechallenge`.
- [ ] Repo link, video link and images load while logged out.
- [ ] Consent and Data Handling section is present and unedited in substance.
- [ ] Both prize categories are noted (already in the post).
- [ ] After publishing, add the post URL to the repo README or release notes if you like.

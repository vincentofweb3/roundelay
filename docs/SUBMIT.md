# Submitting Roundelay to DEV

Deadline: **December 27, 2026, 11:59 PM PST** (December 28, 2026, 07:59 UTC).
Challenge: <https://dev.to/challenges/presage-2026-12-09>

## What is already in place

- **Published DEV post:** <https://dev.to/vincentt/roundelay-a-balloon-puzzle-flown-by-your-breath-and-your-own-recorded-ghost-571n> — tags `presagechallenge`, `devchallenge`; YouTube embed and cover image render; AI Tooling Usage Disclosure set to **AI-assisted**; sections include What I Built, Demo, Code, How It Responds to Human Signals, Prize Categories (both), Consent and Data Handling, Credits and AI Use.
- Public repo: <https://github.com/vincentofweb3/roundelay> (MIT, `main` branch, topics set). Judges start at the **Judge's guide** in [`README.md`](../README.md); technical details are in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md).
- **Full demo video (2:30, YouTube):** <https://youtu.be/PAXJHszNlm0> — Part 1 is a real webcam session with the Presage SmartSpectra SDK 3.5.0; Part 2 is the camera-free replay, labelled **"Replaying a recording"** throughout. 1440×900, 30 fps, H.264, silent, 27 MB. Upload copy: `C:\Users\hp\Downloads\roundelay-demo-full.mp4`.
- Standalone live clip (0:59, optional): `C:\Users\hp\Downloads\roundelay-live-clip.mp4`.
- Replay-only MP4 on the GitHub release: <https://github.com/vincentofweb3/roundelay/releases/download/v1.0.0/roundelay-demo-replay.mp4> (97 s; also in the workspace root and `C:\Users\hp\Downloads\`).
- Live-run evidence: [`docs/live-run-report.txt`](live-run-report.txt) (real Windows webcam session).
- Submission post, ready to paste: [`docs/dev-post.md`](dev-post.md).
- Tests: 25 passing (`npm test`). Replay flow verified end to end on Windows and Linux.

The demo video now leads with real live camera footage (face never shown, audio muted, one labelled jump cut at ~0:23 over camera pauses on the 2015 laptop). The **Live signals** side panel was not opened during the live session, so the panel appears in the replay part; the post says so plainly.

## 1. Publish or update the DEV post

1. Open <https://dev.to/new> (or edit the published post).
2. Title: `Roundelay: a balloon puzzle flown by your breath and your own recorded ghost`
3. Tags: `devchallenge`, `presagechallenge` (DEV allows up to four).
4. Paste the body of [`docs/dev-post.md`](dev-post.md). The file begins with YAML frontmatter (`title`, `published`, `tags`); either paste the whole file if the editor shows the frontmatter block, or set title/tags/published in the UI and paste from `*This is a submission...*` down.
5. **Demo section:** make sure it uses the YouTube link <https://youtu.be/PAXJHszNlm0>. If the `{% embed %}` line does not render as a player on DEV, paste `https://www.youtube.com/watch?v=PAXJHszNlm0` on its own line or use the editor's YouTube embed button, and keep the clickable link and thumbnail as fallbacks.
6. Cover image: upload `docs/screenshots/playing-signals.jpg` (or `docs/screenshots/title.jpg`).
7. Preview the post. Check that the images load, the YouTube player/link opens, the release replay link downloads, and the section headings are intact.
8. Publish or update, then confirm the post carries the `#presagechallenge` tag and appears on <https://dev.to/t/presagechallenge>.

Optional formatting improvements:

- **Agent Session** (optional): upload a curated transcript at <https://dev.to/agent_sessions/new>, mark it public, and embed it in a new `## Agent Session` section. Check the transcript for keys and personal paths first.

## 2. Live camera-mode clip (done)

The full demo is on YouTube: <https://youtu.be/PAXJHszNlm0>.

- Part 1 (0:04–0:52) shows the real SmartSpectra setup checks (`Connected to Presage`, `Breathing found`, learning 6% → 98%), the `Camera on` badge, the live chest trace in the tuning card and in-play panel, Balloon 1 recording a loop, and Balloon 2 replaying that loop as a ghost and being caught.
- One labelled jump cut at ~0:23 skips a stretch where the camera paused; the clip ends as Balloon 3 begins rather than showing the whole flight.
- If you ever re-record: open **Live signals** before flying so chest-movement trace, breathing rate, delay and camera speed appear next to the **Camera on** badge, and stop the recording before the local framing preview if you do not want your face shown.

## 3. Final checks

- [x] Post published/updated with tags `devchallenge` and `presagechallenge` (verified via DEV API: `tag_list = presagechallenge, devchallenge`).
- [x] Demo section embeds <https://youtu.be/PAXJHszNlm0> (verified: YouTube iframe in rendered post and screenshot).
- [x] Repo link, video links and images load while logged out.
- [x] Consent and Data Handling section is present and complete.
- [x] Both prize categories are noted (Best Game or Interactive Experience; Best Accessibility or Wellbeing Use).
- [x] AI Tooling Usage Disclosure set to AI-assisted (`some_ai`).
- [x] Post URL added to the repo README and release notes.

**Nothing else is required for submission.** The post is live with the required challenge tag; the deadline is December 28, 2026, 07:59 UTC. Avoid editing the post further unless fixing a real error.

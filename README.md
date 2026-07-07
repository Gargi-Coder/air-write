# AIR/WRITE

Write in the air with your fingertip and watch the stroke appear on screen in
real time — a hand-tracked "sky canvas," styled like a phosphor-green CRT
monitor.

Everything runs **locally in your browser**. Your webcam feed is never
uploaded anywhere; hand tracking is done on-device via
[MediaPipe Hands](https://developers.google.com/mediapipe).

## How it works

1. Your browser asks for camera access.
2. MediaPipe Hands finds 21 landmark points on your hand, every frame.
3. A small gesture classifier looks at which fingers are extended and decides
   whether you're "writing," "pausing," or "clearing."
4. The index fingertip's position gets connected frame-to-frame into a glowing
   line on a `<canvas>` overlaid on top of the video.

## Gestures

| Gesture | Meaning |
|---|---|
| ☝️ Index finger up, other fingers curled | **Pen down** — draws |
| ✊ Fist, or hand lowered | **Pen up** — moves without drawing |
| ✋ Open palm, all fingers extended, held briefly | **Clear** the canvas |

## Project structure

```
air-write-project/
├── index.html   # markup / page structure
├── style.css    # CRT-monitor visual theme
├── script.js    # hand tracking, gesture logic, drawing
└── README.md    # this file
```

## Running it

You need to serve the files over `http://` or `https://` — most browsers
block camera access on plain `file://` pages. Any of these work:

**Option A — Python (already installed on most machines)**
```bash
cd air-write-project
python3 -m http.server 8000
```
Then open **http://localhost:8000** in your browser.

**Option B — Node.js**
```bash
cd air-write-project
npx serve .
```
Then open the URL it prints (usually **http://localhost:3000**).

**Option C — VS Code**
Install the "Live Server" extension, right-click `index.html`, and choose
**Open with Live Server**.

Once the page loads, click **Enable Camera** and grant permission when your
browser asks.

## Tips for good tracking

- Use even, front-facing lighting — avoid strong backlight from a window.
- Keep your hand roughly 1–3 feet from the camera.
- Plain, uncluttered backgrounds track more reliably than busy ones.
- The gesture detection is a lightweight heuristic (not a trained model), so
  it works best with your palm facing the camera.

## Customizing

- **Colors / theme** — all colors are CSS custom properties at the top of
  `style.css` (`:root { --phosphor: ...; --cyan: ...; }`).
- **Brush behavior** — stroke width, glow, and line style are set in the
  `onResults()` drawing block in `script.js`.
- **Gesture sensitivity** — the `isExtended()` threshold (`1.15`) in
  `script.js` controls how far a fingertip must be from the wrist, relative
  to its middle joint, to count as "extended." Lower it to make gestures
  easier to trigger; raise it to require a more deliberate motion.
- **Hold-to-clear duration** — the `openPalmFrames > 18` check in
  `script.js` controls how long you must hold an open palm before the canvas
  wipes (roughly half a second at 30fps).

## Dependencies

Loaded via CDN in `index.html` — no build step, no `npm install` required:

- [`@mediapipe/hands`](https://www.npmjs.com/package/@mediapipe/hands)
- [`@mediapipe/camera_utils`](https://www.npmjs.com/package/@mediapipe/camera_utils)
- Google Fonts: JetBrains Mono, Space Grotesk

## Known limitations

- Single-hand tracking only (by design, for a cleaner canvas).
- Gesture classification is a simple geometric heuristic, not a trained
  classifier — very unusual hand angles may misfire occasionally.
- Requires a browser with `getUserMedia` support (all modern desktop and
  mobile browsers).

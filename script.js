// AIR/WRITE — hand-tracked air canvas
// Uses MediaPipe Hands for real-time fingertip tracking in the browser.
// No video frame is ever sent to a server — everything runs client-side.

(function () {
  const video = document.getElementById('video');
  const trailCanvas = document.getElementById('trailCanvas');
  const hudCanvas = document.getElementById('hudCanvas');
  const trailCtx = trailCanvas.getContext('2d');
  const hudCtx = hudCanvas.getContext('2d');
  const startBtn = document.getElementById('startBtn');
  const placeholder = document.getElementById('placeholder');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const gestureBadge = document.getElementById('gestureBadge');
  const handLabel = document.getElementById('handLabel');
  const fpsLabel = document.getElementById('fpsLabel');
  const clearBtn = document.getElementById('clearBtn');
  const saveBtn = document.getElementById('saveBtn');
  const brushSize = document.getElementById('brushSize');
  const swatches = document.querySelectorAll('.swatch');

  let currentColor = '#39ff88';
  let lastPoint = null;
  let openPalmFrames = 0;
  let lastFrameTime = performance.now();
  let camera = null;

  // --- UI wiring ---------------------------------------------------------

  swatches.forEach((sw) => {
    sw.addEventListener('click', () => {
      swatches.forEach((s) => s.classList.remove('active'));
      sw.classList.add('active');
      currentColor = sw.dataset.color;
    });
  });

  clearBtn.addEventListener('click', () => {
    trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
  });

  saveBtn.addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'air-write-' + Date.now() + '.png';
    link.href = trailCanvas.toDataURL('image/png');
    link.click();
  });

  function resizeCanvases() {
    const rect = trailCanvas.parentElement.getBoundingClientRect();
    [trailCanvas, hudCanvas].forEach((c) => {
      if (c.width !== rect.width || c.height !== rect.height) {
        c.width = rect.width;
        c.height = rect.height;
      }
    });
  }
  window.addEventListener('resize', resizeCanvases);
  resizeCanvases();

  // --- Gesture classification ---------------------------------------------

  function dist(a, b) {
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  // A finger counts as "extended" when its tip sits meaningfully farther
  // from the wrist than its own middle joint (pip) does. This is a simple
  // heuristic (not a trained classifier) but works well when the hand
  // faces the camera in a roughly upright orientation.
  function isExtended(landmarks, tipIdx, pipIdx, wristIdx = 0) {
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    const wrist = landmarks[wristIdx];
    return dist(tip, wrist) > dist(pip, wrist) * 1.15;
  }

  function classifyGesture(landmarks) {
    const indexUp = isExtended(landmarks, 8, 6);
    const middleUp = isExtended(landmarks, 12, 10);
    const ringUp = isExtended(landmarks, 16, 14);
    const pinkyUp = isExtended(landmarks, 20, 18);

    const upCount = [indexUp, middleUp, ringUp, pinkyUp].filter(Boolean).length;

    if (indexUp && !middleUp && !ringUp && !pinkyUp) return 'draw';
    if (upCount >= 4) return 'clear';
    return 'idle';
  }

  // --- Per-frame results handler ------------------------------------------

  function onResults(results) {
    const now = performance.now();
    const dt = now - lastFrameTime;
    lastFrameTime = now;
    fpsLabel.textContent = Math.round(1000 / dt) + ' FPS';

    hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);

    if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
      handLabel.textContent = 'NO HAND DETECTED';
      gestureBadge.textContent = 'standby';
      gestureBadge.className = 'gesture-badge';
      lastPoint = null;
      openPalmFrames = 0;
      return;
    }

    const landmarks = results.multiHandLandmarks[0];
    handLabel.textContent = 'HAND LOCKED · 21 PTS';

    const gesture = classifyGesture(landmarks);
    const tip = landmarks[8]; // index fingertip
    const px = tip.x * hudCanvas.width;
    const py = tip.y * hudCanvas.height;

    // Fingertip marker (HUD layer, redrawn every frame)
    hudCtx.beginPath();
    hudCtx.arc(px, py, 9, 0, Math.PI * 2);
    hudCtx.strokeStyle = gesture === 'draw' ? currentColor : 'rgba(143,161,154,0.6)';
    hudCtx.lineWidth = 2;
    hudCtx.stroke();

    if (gesture === 'draw') {
      gestureBadge.textContent = 'writing';
      gestureBadge.className = 'gesture-badge draw';
      openPalmFrames = 0;

      if (lastPoint) {
        trailCtx.beginPath();
        trailCtx.moveTo(lastPoint.x, lastPoint.y);
        trailCtx.lineTo(px, py);
        trailCtx.strokeStyle = currentColor;
        trailCtx.lineWidth = parseInt(brushSize.value, 10);
        trailCtx.lineCap = 'round';
        trailCtx.lineJoin = 'round';
        trailCtx.shadowColor = currentColor;
        trailCtx.shadowBlur = 12;
        trailCtx.stroke();
      }
      lastPoint = { x: px, y: py };
    } else if (gesture === 'clear') {
      gestureBadge.textContent = 'clearing…';
      gestureBadge.className = 'gesture-badge clear';
      lastPoint = null;
      openPalmFrames++;
      // Require the open-palm gesture to be held for ~18 frames (roughly
      // half a second at 30fps) before wiping, so it doesn't trigger on a
      // quick pass-through gesture.
      if (openPalmFrames > 18) {
        trailCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
        openPalmFrames = 0;
      }
    } else {
      gestureBadge.textContent = 'pen up';
      gestureBadge.className = 'gesture-badge';
      lastPoint = null;
      openPalmFrames = 0;
    }
  }

  // --- MediaPipe setup -----------------------------------------------------

  const hands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
  });
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.6,
    minTrackingConfidence: 0.6,
  });
  hands.onResults(onResults);

  async function start() {
    try {
      statusText.textContent = 'requesting camera…';
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } });
      video.srcObject = stream;
      await video.play();

      resizeCanvases();
      placeholder.style.display = 'none';
      statusDot.classList.add('live');
      statusText.textContent = 'camera live';

      camera = new Camera(video, {
        onFrame: async () => {
          await hands.send({ image: video });
        },
        width: 1280,
        height: 800,
      });
      camera.start();
    } catch (err) {
      statusText.textContent = 'camera blocked';
      placeholder.querySelector('p').textContent =
        'Camera access was blocked or unavailable (' +
        err.message +
        '). Make sure you opened this page over http:// or https:// (not by double-clicking the file directly in some browsers), and that camera permissions are allowed for this page.';
    }
  }

  startBtn.addEventListener('click', start);
})();

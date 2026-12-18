import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17],
];

export class HandTracker {
  constructor({ videoEl, canvasEl, onHands, onStatus, onFps }) {
    this.videoEl = videoEl;
    this.canvasEl = canvasEl;
    this.ctx = canvasEl.getContext('2d');
    this.onHands = onHands;
    this.onStatus = onStatus;
    this.onFps = onFps;

    this.landmarker = null;
    this.stream = null;
    this.running = false;
    this.rafId = null;
    this.lastVideoTime = -1;

    this._frameCount = 0;
    this._fpsWindowStart = performance.now();
  }

  async _ensureLandmarker() {
    if (this.landmarker) return this.landmarker;

    this.onStatus?.('loading', 'Loading MediaPipe HandLandmarker...');

    const vision = await FilesetResolver.forVisionTasks('/mediapipe/wasm');

    // Prefer local cached model file; fall back to official Google storage URL if needed
    const create = async (modelAssetPath, delegate) =>
      HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath, delegate },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.6,
        minHandPresenceConfidence: 0.55,
        minTrackingConfidence: 0.55,
      });

    try {
      this.landmarker = await create('/mediapipe/hand_landmarker.task', 'GPU');
    } catch {
      try {
        this.landmarker = await create('/mediapipe/hand_landmarker.task', 'CPU');
      } catch {
        this.landmarker = await create(
          'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          'GPU'
        );
      }
    }

    return this.landmarker;
  }

  async start() {
    if (this.running) return;

    try {
      await this._ensureLandmarker();

      this.onStatus?.('loading', 'Requesting webcam access...');
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          facingMode: 'user',
        },
        audio: false,
      });

      this.videoEl.srcObject = this.stream;
      await this.videoEl.play();

      this.canvasEl.width = this.videoEl.videoWidth || 640;
      this.canvasEl.height = this.videoEl.videoHeight || 480;

      this.running = true;
      this.lastVideoTime = -1;
      this._frameCount = 0;
      this._fpsWindowStart = performance.now();
      this.onStatus?.('live', 'Tracking live');
      this._loop();
    } catch (err) {
      this.stop();
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Camera permission denied. Allow camera access in your browser to use hand gestures.'
          : err?.name === 'NotFoundError'
          ? 'No webcam detected. You can still inspect the car with mouse & HUD controls.'
          : `Camera error: ${err?.message || 'Unable to start webcam'}`;
      this.onStatus?.('error', msg);
      throw err;
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stream) {
      for (const t of this.stream.getTracks()) t.stop();
      this.stream = null;
    }
    this.videoEl.srcObject = null;
    this.ctx.clearRect(0, 0, this.canvasEl.width, this.canvasEl.height);
    this.onHands?.([]);
    this.onFps?.(0);
    this.onStatus?.('offline', 'Camera paused');
  }

  _loop() {
    if (!this.running) return;
    this.rafId = requestAnimationFrame(() => this._loop());

    if (this.videoEl.readyState < 2) return;
    const now = performance.now();

    if (this.videoEl.currentTime !== this.lastVideoTime) {
      this.lastVideoTime = this.videoEl.currentTime;
      const result = this.landmarker.detectForVideo(this.videoEl, now);
      const landmarks = result?.landmarks || [];

      const classified = this.onHands?.(landmarks, now) || [];
      this._drawOverlay(landmarks, classified);

      this._frameCount++;
      if (now - this._fpsWindowStart >= 600) {
        const fps = Math.round((this._frameCount * 1000) / (now - this._fpsWindowStart));
        this.onFps?.(fps);
        this._frameCount = 0;
        this._fpsWindowStart = now;
      }
    }
  }

  _drawOverlay(landmarksList, classifiedHands) {
    const ctx = this.ctx;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    ctx.clearRect(0, 0, w, h);

    if (!landmarksList.length) return;

    landmarksList.forEach((lm, idx) => {
      const info = classifiedHands[idx];
      const pinching = info?.isPinching;
      const vertExploding = info?.verticalExplodeActive;
      const rotatingZoom = info?.rotateZoomActive;
      const strokeColor = vertExploding
        ? '#fbbf24'
        : rotatingZoom
        ? '#a855f7'
        : pinching
        ? '#34d399'
        : '#38bdf8';

      // Skeleton lines
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = strokeColor;
      ctx.beginPath();
      for (const [a, b] of HAND_CONNECTIONS) {
        ctx.moveTo(lm[a].x * w, lm[a].y * h);
        ctx.lineTo(lm[b].x * w, lm[b].y * h);
      }
      ctx.stroke();

      // Joints
      for (let i = 0; i < lm.length; i++) {
        const isTip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
        ctx.beginPath();
        ctx.arc(lm[i].x * w, lm[i].y * h, isTip ? 5 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#ffffff' : strokeColor;
        ctx.fill();
      }

      // Glowing pinch halo between thumb & index
      if (pinching) {
        const px = ((lm[4].x + lm[8].x) * 0.5) * w;
        const py = ((lm[4].y + lm[8].y) * 0.5) * h;
        ctx.beginPath();
        ctx.arc(px, py, 14, 0, Math.PI * 2);
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 3;
        ctx.stroke();
      }

      // Glowing dial ring around palm during hand-rotation zoom
      if (rotatingZoom) {
        const cx = ((lm[0].x + lm[9].x) * 0.5) * w;
        const cy = ((lm[0].y + lm[9].y) * 0.5) * h;
        const angle = Math.atan2((lm[9].y - lm[0].y) * h, (lm[9].x - lm[0].x) * w);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 28, angle - 0.85, angle + 0.85);
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        ctx.restore();
      }
    });

    // Vertical guide beam connecting both palm centers during 2-hand vertical explode
    if (
      landmarksList.length >= 2 &&
      classifiedHands[0]?.verticalExplodeActive &&
      classifiedHands[1]?.verticalExplodeActive
    ) {
      const p0x = ((landmarksList[0][0].x + landmarksList[0][9].x) * 0.5) * w;
      const p0y = ((landmarksList[0][0].y + landmarksList[0][9].y) * 0.5) * h;
      const p1x = ((landmarksList[1][0].x + landmarksList[1][9].x) * 0.5) * w;
      const p1y = ((landmarksList[1][0].y + landmarksList[1][9].y) * 0.5) * h;

      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.lineTo(p1x, p1y);
      ctx.stroke();
      ctx.restore();
    }
  }
}

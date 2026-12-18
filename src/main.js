import './style.css';
import { Showroom, LIGHTING_META } from './scene/showroom.js';
import { CameraRig, PRESET_ORDER } from './scene/cameraRig.js';
import { CarManager, PAINT_PRESETS, WHEEL_PRESETS } from './scene/carManager.js';
import { GestureEngine } from './gestures/gestureEngine.js';
import { HandTracker } from './gestures/handTracker.js';

// --- DOM Elements ---
const appEl = document.getElementById('app');
const viewport = document.getElementById('viewport');

const brandHeadingEl = document.getElementById('brand-heading');
const modelSubheadingEl = document.getElementById('model-subheading');
const priceTagEl = document.getElementById('price-tag');
const switchModelLabelEl = document.getElementById('switch-model-label');
const btnSwitchModelText = document.getElementById('btn-switch-model-text');
const btnSwitchModelIcon = document.getElementById('btn-switch-model-icon');
const btnHome = document.getElementById('btn-home');
const btnHandPill = document.getElementById('btn-hand-pill');
const btnThemeCycle = document.getElementById('btn-theme-cycle');
const btnXray = document.getElementById('btn-xray');
const btnExportGlb = document.getElementById('btn-export-glb');
const glbInput = document.getElementById('glb-input');

const btnDoors = document.getElementById('btn-doors');
const btnTurntable = document.getElementById('btn-turntable');
const btnToggleCamDrawer = document.getElementById('btn-toggle-cam-drawer');

const handPopover = document.getElementById('hand-popover');
const btnClosePopover = document.getElementById('btn-close-popover');
const btnToggleCam = document.getElementById('btn-toggle-cam');
const camStatusBadge = document.getElementById('cam-status-badge');
const camFpsEl = document.getElementById('cam-fps');
const webcamEl = document.getElementById('webcam');
const handCanvas = document.getElementById('hand-canvas');
const camPlaceholder = document.getElementById('camera-placeholder');
const camErrorEl = document.getElementById('camera-error');
const gestureList = document.getElementById('gesture-list');

const trackingDot = document.getElementById('tracking-dot');
const gestureBanner = document.getElementById('gesture-banner');
const gestureEmoji = document.getElementById('gesture-emoji');
const gestureLabel = document.getElementById('gesture-label');
const holdBarWrap = document.getElementById('hold-bar-wrap');
const holdBar = document.getElementById('hold-bar');

const btnAnglePrev = document.getElementById('btn-angle-prev');
const btnAngleNext = document.getElementById('btn-angle-next');
const btnShelfPrev = document.getElementById('btn-shelf-prev');
const btnShelfNext = document.getElementById('btn-shelf-next');

const swatchRow = document.getElementById('swatch-row');
const wheelRow = document.getElementById('wheel-row');
const lightButtons = document.querySelectorAll('.light-disc');
const btnLights = document.getElementById('btn-lights');
const dropOverlay = document.getElementById('drop-overlay');

// --- Core 3D Scene & Rig ---
const showroom = new Showroom(viewport);
const cameraRig = new CameraRig(showroom.camera, showroom.renderer.domElement);
const carManager = new CarManager(showroom.carRoot);

let currentPresetIdx = 0;

// --- Crisp SVG Wheel Generator for the WHEELS Card ---
function createWheelSVG(rimColor, accentColor, spokeCount = 5) {
  let spokes = '';
  for (let i = 0; i < spokeCount; i++) {
    const a1 = (i / spokeCount) * 360 - 9;
    const a2 = (i / spokeCount) * 360 + 9;
    spokes += `
      <line x1="50" y1="50" x2="${50 + Math.cos((a1 * Math.PI) / 180) * 38}" y2="${50 + Math.sin((a1 * Math.PI) / 180) * 38}" stroke="${rimColor}" stroke-width="4.2" stroke-linecap="round"/>
      <line x1="50" y1="50" x2="${50 + Math.cos((a2 * Math.PI) / 180) * 38}" y2="${50 + Math.sin((a2 * Math.PI) / 180) * 38}" stroke="${rimColor}" stroke-width="4.2" stroke-linecap="round"/>
    `;
  }
  return `
    <svg viewBox="0 0 100 100" fill="none" aria-hidden="true">
      <circle cx="50" cy="50" r="44" stroke="${rimColor}" stroke-width="7" fill="rgba(15,23,42,0.06)"/>
      <circle cx="50" cy="50" r="38" stroke="rgba(15,23,42,0.18)" stroke-width="1.5"/>
      ${spokes}
      <circle cx="50" cy="50" r="11" fill="${rimColor}" stroke="rgba(15,23,42,0.25)" stroke-width="2"/>
      <circle cx="50" cy="50" r="4.5" fill="${accentColor}"/>
    </svg>
  `;
}

// --- HUD Helpers ---
function showStatusPill(emoji, label) {
  gestureEmoji.textContent = emoji;
  gestureLabel.textContent = label;
  gestureBanner.classList.add('active');
  clearTimeout(showStatusPill._t);
  showStatusPill._t = setTimeout(() => {
    if (!handTracker.running) {
      gestureBanner.classList.remove('active');
      gestureEmoji.textContent = '✋';
      gestureLabel.textContent = 'Enable Hand Control';
    }
  }, 1900);
}

function updatePaintUI() {
  swatchRow.querySelectorAll('.swatch').forEach((btn, i) => {
    btn.classList.toggle('active', i === carManager.paintIndex);
  });
}

function updateWheelUI() {
  wheelRow.querySelectorAll('.wheel-option').forEach((btn, i) => {
    btn.classList.toggle('active', i === carManager.wheelIndex);
  });
}

function updateLightingUI(mode) {
  const meta = LIGHTING_META[mode] || LIGHTING_META.gallery;
  appEl.dataset.theme = meta.theme;
  lightButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.light === mode);
  });
  carManager.setLights(carManager.lightsOn, mode === 'neon');
}

function updateModelUI(model) {
  if (!model) return;
  brandHeadingEl.textContent = model.brand || model.name;
  modelSubheadingEl.textContent = model.modelLine || model.subtitle;
  priceTagEl.textContent = model.price || 'CUSTOM BUILD';
  switchModelLabelEl.textContent =
    carManager.activeKey === 'ferrari' ? 'Switch to AirSpec V12' : 'Switch to Ferrari 458';
}

function syncActionButtons() {
  btnDoors.classList.toggle('active', carManager.exploded);
  btnXray.classList.toggle('active', carManager.xray);
  btnTurntable.classList.toggle('active', cameraRig.turntableEnabled);
  btnLights.classList.toggle('active', carManager.lightsOn);
  btnLights.textContent = carManager.lightsOn ? 'Beam On' : 'Beam Off';
}

function setPopoverOpen(open) {
  handPopover.classList.toggle('hidden', !open);
  btnToggleCamDrawer.classList.toggle('active', open);
}

// --- Build COLORS Card Swatches ---
PAINT_PRESETS.forEach((paint, idx) => {
  const btn = document.createElement('button');
  btn.className = 'swatch' + (idx === 0 ? ' active' : '');
  btn.style.background = paint.css;
  btn.title = paint.name;
  btn.addEventListener('click', () => {
    const p = carManager.setPaintIndex(idx);
    updatePaintUI();
    showStatusPill('🎨', p.name);
  });
  swatchRow.appendChild(btn);
});

// --- Build WHEELS Card Options ---
const wheelVisuals = [
  { rim: '#9ca3af', accent: '#f59e0b', spokes: 5 },
  { rim: '#b91c1c', accent: '#facc15', spokes: 5 },
  { rim: '#374151', accent: '#ef4444', spokes: 6 },
];

WHEEL_PRESETS.forEach((wheel, idx) => {
  const btn = document.createElement('button');
  btn.className = 'wheel-option' + (idx === 0 ? ' active' : '');
  btn.title = wheel.name;
  const vis = wheelVisuals[idx] || wheelVisuals[0];
  btn.innerHTML = createWheelSVG(vis.rim, vis.accent, vis.spokes);
  btn.addEventListener('click', () => {
    const w = carManager.setWheelIndex(idx);
    updateWheelUI();
    showStatusPill('🛞', w.name);
  });
  wheelRow.appendChild(btn);
});

// --- Modular Gesture Engine ---
function handleGestureAction(actionId) {
  switch (actionId) {
    case 'EXPLODE': {
      const open = carManager.toggleExploded();
      syncActionButtons();
      showStatusPill(
        '⚡',
        open
          ? carManager.activeKey === 'concept'
            ? 'Doors & Aero Open'
            : 'Exploded View Open'
          : 'Inspection Closed'
      );
      break;
    }
    case 'PAINT': {
      const paint = carManager.cyclePaint();
      updatePaintUI();
      showStatusPill('✌️', `Paint: ${paint.name}`);
      break;
    }
    case 'XRAY': {
      const on = carManager.toggleXRay();
      syncActionButtons();
      showStatusPill('🩻', on ? 'X-Ray Wireframe On' : 'X-Ray Wireframe Off');
      break;
    }
    case 'LIGHTING': {
      const next = showroom.cycleLighting();
      updateLightingUI(next);
      showStatusPill('💡', `Scene: ${LIGHTING_META[next].label}`);
      break;
    }
    default:
      break;
  }
}

const gestureEngine = new GestureEngine({
  onOrbit: (dAz, dPol) => cameraRig.applyOrbitDelta(dAz, dPol),
  onZoom: (dZoom) => cameraRig.applyZoomDelta(dZoom),
  onPan: (dx, dy) => cameraRig.applyPanDelta(dx, dy),
  onExplodeDelta: (delta) => {
    const val = delta !== 0 ? carManager.adjustExplode(delta) : carManager.explodeTarget;
    syncActionButtons();
    return val;
  },
  onAction: handleGestureAction,
  onStateChange: (state) => {
    if (!handTracker.running) return;
    gestureEmoji.textContent = state.emoji;
    gestureLabel.textContent = state.label;
    gestureBanner.classList.toggle('active', Boolean(state.active));

    const showBar =
      state.id === 'EXPLODE' ? state.active : state.holdProgress > 0 && state.holdProgress < 1;
    if (showBar) {
      holdBarWrap.classList.add('visible');
      holdBar.style.width = `${Math.round(state.holdProgress * 100)}%`;
    } else {
      holdBarWrap.classList.remove('visible');
      holdBar.style.width = '0%';
    }

    gestureList.querySelectorAll('li').forEach((li) => {
      li.classList.toggle('highlight', li.dataset.gesture === state.id);
    });
  },
});

window.airspec = { gestureEngine, showroom, cameraRig, carManager };

// --- MediaPipe Hand Tracker ---
const handTracker = new HandTracker({
  videoEl: webcamEl,
  canvasEl: handCanvas,
  onHands: (landmarks, now) => gestureEngine.process(landmarks, now),
  onFps: (fps) => {
    camFpsEl.textContent = fps > 0 ? `${fps} FPS` : '';
  },
  onStatus: (status, message) => {
    camErrorEl.classList.add('hidden');
    if (status === 'loading') {
      camStatusBadge.textContent = 'LOADING';
      camStatusBadge.className = 'cam-badge loading';
      camPlaceholder.classList.remove('hidden');
      camPlaceholder.querySelector('p').textContent = message;
      btnToggleCam.disabled = true;
      gestureLabel.textContent = 'Loading MediaPipe...';
    } else if (status === 'live') {
      camStatusBadge.textContent = 'LIVE';
      camStatusBadge.className = 'cam-badge live';
      trackingDot.classList.add('live');
      btnHandPill.classList.add('live');
      camPlaceholder.classList.add('hidden');
      btnToggleCam.disabled = false;
      btnToggleCam.textContent = 'Stop Camera';
      btnToggleCam.classList.add('stop');
    } else if (status === 'error') {
      camStatusBadge.textContent = 'ERROR';
      camStatusBadge.className = 'cam-badge';
      trackingDot.classList.remove('live');
      btnHandPill.classList.remove('live');
      camPlaceholder.classList.add('hidden');
      camErrorEl.textContent = message;
      camErrorEl.classList.remove('hidden');
      btnToggleCam.disabled = false;
      btnToggleCam.textContent = 'Retry';
      btnToggleCam.classList.remove('stop');
      gestureEmoji.textContent = '⚠️';
      gestureLabel.textContent = 'Camera Unavailable';
    } else {
      camStatusBadge.textContent = 'OFFLINE';
      camStatusBadge.className = 'cam-badge';
      trackingDot.classList.remove('live');
      btnHandPill.classList.remove('live');
      camPlaceholder.classList.remove('hidden');
      camPlaceholder.querySelector('p').innerHTML =
        'Click <strong>Start Camera</strong> for MediaPipe hand control';
      btnToggleCam.disabled = false;
      btnToggleCam.textContent = 'Start Camera';
      btnToggleCam.classList.remove('stop');
      holdBarWrap.classList.remove('visible');
      gestureBanner.classList.remove('active');
      gestureEmoji.textContent = '✋';
      gestureLabel.textContent = 'Enable Hand Control';
    }
  },
});

async function toggleHandTracking() {
  if (handTracker.running) {
    handTracker.stop();
    gestureEngine.reset();
  } else {
    setPopoverOpen(true);
    try {
      await handTracker.start();
    } catch {
      // Handled by onStatus
    }
  }
}

btnToggleCam.addEventListener('click', toggleHandTracking);
btnHandPill.addEventListener('click', toggleHandTracking);
gestureBanner.addEventListener('click', () => {
  if (handTracker.running) {
    setPopoverOpen(handPopover.classList.contains('hidden'));
  } else {
    toggleHandTracking();
  }
});
btnToggleCamDrawer.addEventListener('click', () => {
  setPopoverOpen(handPopover.classList.contains('hidden'));
});
btnClosePopover.addEventListener('click', () => setPopoverOpen(false));

// --- Model Switching ---
async function switchModel(key) {
  modelSubheadingEl.textContent = 'LOADING MODEL...';
  const model = await carManager.loadPreset(key);
  updateModelUI(model);
  showStatusPill('🚗', model.name);
}

function togglePresetModel() {
  const next = carManager.activeKey === 'ferrari' ? 'concept' : 'ferrari';
  switchModel(next);
}

btnSwitchModelText.addEventListener('click', togglePresetModel);
btnSwitchModelIcon.addEventListener('click', togglePresetModel);

// --- Top Bar & Rail Actions ---
btnHome.addEventListener('click', () => {
  currentPresetIdx = 0;
  cameraRig.goToPreset('hero');
  showStatusPill('🏠', 'Hero Gallery View');
});

btnThemeCycle.addEventListener('click', () => handleGestureAction('LIGHTING'));
btnXray.addEventListener('click', () => handleGestureAction('XRAY'));
btnDoors.addEventListener('click', () => handleGestureAction('EXPLODE'));

btnTurntable.addEventListener('click', () => {
  cameraRig.setTurntable(!cameraRig.turntableEnabled);
  syncActionButtons();
});

btnLights.addEventListener('click', () => {
  carManager.setLights(!carManager.lightsOn, showroom.currentMode === 'neon');
  syncActionButtons();
});

// --- Turntable < > Camera Angle Stepper ---
function stepAngle(dir) {
  currentPresetIdx = (currentPresetIdx + dir + PRESET_ORDER.length) % PRESET_ORDER.length;
  const preset = PRESET_ORDER[currentPresetIdx];
  cameraRig.goToPreset(preset);
  showStatusPill('📷', `Angle: ${preset.toUpperCase()}`);
}

btnAnglePrev.addEventListener('click', () => stepAngle(-1));
btnAngleNext.addEventListener('click', () => stepAngle(1));

// --- Shelf < > Paint Quick Cycle ---
btnShelfPrev.addEventListener('click', () => {
  const p = carManager.setPaintIndex(carManager.paintIndex - 1);
  updatePaintUI();
  showStatusPill('🎨', p.name);
});
btnShelfNext.addEventListener('click', () => {
  const p = carManager.setPaintIndex(carManager.paintIndex + 1);
  updatePaintUI();
  showStatusPill('🎨', p.name);
});

// --- Lighting Card Buttons ---
lightButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.light;
    showroom.applyLighting(mode);
    updateLightingUI(mode);
    showStatusPill('💡', LIGHTING_META[mode].label);
  });
});

// --- Custom .GLB File Upload & Drag-and-Drop ---
async function handleGlbFile(file) {
  if (!file) return;
  if (!/\.(glb|gltf)$/i.test(file.name)) {
    showStatusPill('⚠️', 'Drop a .glb or .gltf file');
    return;
  }
  try {
    modelSubheadingEl.textContent = `LOADING ${file.name.toUpperCase()}...`;
    const model = await carManager.loadCustomFile(file);
    updateModelUI(model);
    cameraRig.goToPreset('hero');
    showStatusPill('📦', model.name);
  } catch (err) {
    console.error(err);
    showStatusPill('❌', 'Model load failed');
  }
}

glbInput.addEventListener('change', (e) => {
  handleGlbFile(e.target.files?.[0]);
  e.target.value = '';
});

let dragCounter = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragCounter++;
  dropOverlay.classList.remove('hidden');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('dragleave', (e) => {
  e.preventDefault();
  dragCounter = Math.max(0, dragCounter - 1);
  if (dragCounter === 0) dropOverlay.classList.add('hidden');
});
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragCounter = 0;
  dropOverlay.classList.add('hidden');
  handleGlbFile(e.dataTransfer?.files?.[0]);
});

// --- Export Current 3D Car Model as .GLB ---
btnExportGlb.addEventListener('click', async () => {
  try {
    showStatusPill('⬇️', 'Exporting .GLB...');
    await carManager.exportCurrentGLB();
    showStatusPill('✅', 'Exported .GLB');
  } catch (err) {
    console.error(err);
    showStatusPill('❌', 'Export failed');
  }
});

// --- Keyboard Shortcuts ---
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === '1') switchModel('ferrari');
  else if (k === '2') switchModel('concept');
  else if (k === 'e') handleGestureAction('EXPLODE');
  else if (k === 'x') handleGestureAction('XRAY');
  else if (k === 'l') handleGestureAction('LIGHTING');
  else if (k === 'c') handleGestureAction('PAINT');
  else if (k === 'r') cameraRig.goToPreset('hero');
  else if (k === 'arrowleft') stepAngle(-1);
  else if (k === 'arrowright') stepAngle(1);
});

// --- Bootstrap & Render Loop ---
let prevTime = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - prevTime) / 1000, 0.05);
  prevTime = now;

  cameraRig.update(dt);
  carManager.update(dt, { spinning: cameraRig.turntableEnabled });
  showroom.render();
}

updateLightingUI('gallery');
switchModel('ferrari');
syncActionButtons();
requestAnimationFrame(animate);

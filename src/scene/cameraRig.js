import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export const CAMERA_PRESETS = {
  side: { pos: [6.4, 1.32, 0.25], target: [0, 0.36, 0] },
  hero: { pos: [5.4, 1.55, 4.1], target: [0, 0.36, 0] },
  front: { pos: [0.0, 1.15, 6.4], target: [0, 0.36, 0] },
  rear: { pos: [-0.2, 1.35, -6.4], target: [0, 0.38, 0] },
  top: { pos: [0.01, 7.6, 1.3], target: [0, 0.15, 0] },
};

export const PRESET_ORDER = ['hero', 'side', 'front', 'rear', 'top'];

export class CameraRig {
  constructor(camera, domElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = true;
    this.controls.minDistance = 2.0;
    this.controls.maxDistance = 12.0;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.minPolarAngle = 0.14;
    this.controls.target.set(0, 0.36, 0);
    this.controls.update();

    // Gesture inertia velocities
    this.velAzimuth = 0;
    this.velPolar = 0;
    this.velZoom = 0;
    this.velPanX = 0;
    this.velPanY = 0;

    this.turntableEnabled = true;
    this.lastGestureTime = 0;
    this.userDraggingMouse = false;

    this.transition = null;

    this.controls.addEventListener('start', () => {
      this.userDraggingMouse = true;
      this.transition = null;
    });
    this.controls.addEventListener('end', () => {
      this.userDraggingMouse = false;
    });

    this._spherical = new THREE.Spherical();
    this._offset = new THREE.Vector3();
    this._right = new THREE.Vector3();
    this._up = new THREE.Vector3();
  }

  applyOrbitDelta(dAzimuth, dPolar) {
    this.transition = null;
    this.lastGestureTime = performance.now();
    this.velAzimuth += dAzimuth;
    this.velPolar += dPolar;
  }

  applyZoomDelta(dZoom) {
    this.transition = null;
    this.lastGestureTime = performance.now();
    this.velZoom += dZoom;
  }

  applyPanDelta(dx, dy) {
    this.transition = null;
    this.lastGestureTime = performance.now();
    this.velPanX += dx;
    this.velPanY += dy;
  }

  goToPreset(name) {
    const preset = CAMERA_PRESETS[name] || CAMERA_PRESETS.hero;
    this.velAzimuth = 0;
    this.velPolar = 0;
    this.velZoom = 0;
    this.velPanX = 0;
    this.velPanY = 0;

    this.transition = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(...preset.pos),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(...preset.target),
      progress: 0,
      duration: 0.7,
    };
  }

  setTurntable(enabled) {
    this.turntableEnabled = enabled;
  }

  update(dt) {
    const clampedDt = Math.min(dt, 0.05);

    // Smooth camera preset easing
    if (this.transition) {
      this.transition.progress += clampedDt / this.transition.duration;
      const t = Math.min(this.transition.progress, 1);
      const ease = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.transition.startPos, this.transition.endPos, ease);
      this.controls.target.lerpVectors(this.transition.startTarget, this.transition.endTarget, ease);
      if (t >= 1) this.transition = null;
      this.controls.update();
      return;
    }

    // Apply gesture inertia in spherical coordinates
    const hasVelocity =
      Math.abs(this.velAzimuth) > 1e-4 ||
      Math.abs(this.velPolar) > 1e-4 ||
      Math.abs(this.velZoom) > 1e-4 ||
      Math.abs(this.velPanX) > 1e-4 ||
      Math.abs(this.velPanY) > 1e-4;

    if (hasVelocity) {
      this._offset.copy(this.camera.position).sub(this.controls.target);
      this._spherical.setFromVector3(this._offset);

      this._spherical.theta += this.velAzimuth;
      this._spherical.phi = THREE.MathUtils.clamp(
        this._spherical.phi + this.velPolar,
        this.controls.minPolarAngle,
        this.controls.maxPolarAngle
      );
      this._spherical.radius = THREE.MathUtils.clamp(
        this._spherical.radius + this.velZoom,
        this.controls.minDistance,
        this.controls.maxDistance
      );

      this._offset.setFromSpherical(this._spherical);
      this.camera.position.copy(this.controls.target).add(this._offset);

      // Screen-space pan along camera right & up
      if (Math.abs(this.velPanX) > 1e-4 || Math.abs(this.velPanY) > 1e-4) {
        this._right.setFromMatrixColumn(this.camera.matrix, 0).multiplyScalar(this.velPanX);
        this._up.setFromMatrixColumn(this.camera.matrix, 1).multiplyScalar(this.velPanY);
        const shift = this._right.add(this._up);
        this.controls.target.add(shift);
        this.camera.position.add(shift);

        // Keep car framed within comfortable showroom bounds
        this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x, -2.4, 2.4);
        this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, 0.2, 2.2);
        this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z, -2.4, 2.4);
      }

      // Exponential damping for smooth coasting feel
      const decay = Math.exp(-8.5 * clampedDt);
      this.velAzimuth *= decay;
      this.velPolar *= decay;
      this.velZoom *= decay;
      this.velPanX *= decay;
      this.velPanY *= decay;
    }

    // Auto-turntable when idle
    const gestureIdle = performance.now() - this.lastGestureTime > 1200;
    if (this.turntableEnabled && !this.userDraggingMouse && gestureIdle && !hasVelocity) {
      this._offset.copy(this.camera.position).sub(this.controls.target);
      this._spherical.setFromVector3(this._offset);
      this._spherical.theta += 0.22 * clampedDt;
      this._offset.setFromSpherical(this._spherical);
      this.camera.position.copy(this.controls.target).add(this._offset);
    }

    this.controls.update();
  }
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import { createProceduralCar } from './proceduralCar.js';
import { createMetallicFlakeNormalMap, createTireTreadBumpMap } from './textures.js';

export const PAINT_PRESETS = [
  { name: 'Ice Silver', hex: 0xc8d2dc, css: '#cdd6df', metalness: 0.52, roughness: 0.16, clearcoat: 1.0 },
  { name: 'Rosso Corsa', hex: 0xc82333, css: '#c83b3b', metalness: 0.48, roughness: 0.16, clearcoat: 1.0 },
  { name: 'Sage Metallic', hex: 0x9cb39e, css: '#9eb39f', metalness: 0.45, roughness: 0.2, clearcoat: 0.95 },
  { name: 'Obsidian Matte', hex: 0x262a30, css: '#32363d', metalness: 0.35, roughness: 0.46, clearcoat: 0.18 },
  { name: 'Cyber Sapphire', hex: 0x0284c7, css: '#0284c7', metalness: 0.72, roughness: 0.14, clearcoat: 1.0 },
  { name: 'Solar Papaya', hex: 0xf97316, css: '#f97316', metalness: 0.58, roughness: 0.15, clearcoat: 1.0 },
];

export const WHEEL_PRESETS = [
  { name: 'Forged Silver', hex: 0xd8dee9, metalness: 0.9, roughness: 0.16, caliperHex: 0xf59e0b },
  { name: 'Racing Crimson', hex: 0xb91c1c, metalness: 0.62, roughness: 0.22, caliperHex: 0xfacc15 },
  { name: 'Satin Graphite', hex: 0x2f3540, metalness: 0.82, roughness: 0.28, caliperHex: 0xef4444 },
];

export class CarManager {
  constructor(carRoot) {
    this.carRoot = carRoot;
    this.activeKey = 'ferrari';
    this.activeModel = null;

    this.paintIndex = 0;
    this.wheelIndex = 0;
    this.explodeTarget = 0;
    this.lightsOn = true;
    this.xray = false;
    this.isNeon = false;

    this.xrayMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
      wireframe: true,
      transparent: true,
      opacity: 0.62,
    });

    this.loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('/draco/');
    this.loader.setDRACOLoader(draco);

    this.cache = new Map();
  }

  async loadPreset(key) {
    this.activeKey = key;
    if (key === 'concept') {
      if (!this.cache.has('concept')) {
        this.cache.set('concept', createProceduralCar());
      }
      this._mountModel(this.cache.get('concept'));
      return this.activeModel;
    }

    if (key === 'ferrari') {
      if (!this.cache.has('ferrari')) {
        try {
          const gltf = await this.loader.loadAsync('/models/ferrari.glb');
          const wrapped = this._wrapGLTF(gltf.scene, {
            brand: 'FERRARI',
            modelLine: '458 ITALIA.',
            price: '$ 245 000,00',
            name: 'FERRARI 458 ITALIA',
            subtitle: 'High-Poly GLB Model • Exploded Teardown & Custom Paint',
          });
          this.cache.set('ferrari', wrapped);
        } catch (err) {
          console.warn('Could not load ferrari.glb, falling back to bespoke concept car:', err);
          return this.loadPreset('concept');
        }
      }
      this._mountModel(this.cache.get('ferrari'));
      return this.activeModel;
    }

    return this.activeModel;
  }

  async loadCustomFile(file) {
    const url = URL.createObjectURL(file);
    try {
      const gltf = await this.loader.loadAsync(url);
      const cleanName = file.name.replace(/\.(glb|gltf)$/i, '').toUpperCase();
      const wrapped = this._wrapGLTF(gltf.scene, {
        brand: cleanName,
        modelLine: 'CUSTOM 3D MODEL.',
        price: 'CUSTOM BUILD',
        name: cleanName,
        subtitle: 'Custom Dropped 3D Model • Gesture Inspectable',
      });
      this.activeKey = 'custom';
      this._mountModel(wrapped);
      return wrapped;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  _wrapGLTF(sceneRoot, meta) {
    const { brand, modelLine, price, name, subtitle } = meta;
    const container = new THREE.Group();
    container.name = name;

    // Normalize size to ~4.5m longest horizontal dimension and place wheels cleanly at y = 0
    sceneRoot.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(sceneRoot);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHoriz = Math.max(size.x, size.z, 0.001);
    const scale = 4.55 / maxHoriz;
    sceneRoot.scale.multiplyScalar(scale);

    sceneRoot.updateMatrixWorld(true);
    const scaledBox = new THREE.Box3().setFromObject(sceneRoot);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);

    sceneRoot.position.x -= scaledCenter.x;
    sceneRoot.position.z -= scaledCenter.z;
    sceneRoot.position.y -= scaledBox.min.y;

    container.add(sceneRoot);

    const paintMaterials = [];
    const rimMaterials = [];
    const emissiveLights = [];
    const wheels = [];
    const explodeParts = [];

    // Ensure shadows, identify paintable body meshes, wheels, and compute radial explode vectors
    sceneRoot.updateMatrixWorld(true);
    const modelCenter = new THREE.Vector3(0, 0.65, 0);

    const loader = this.loader;
    void loader;
    const flakeNormal = createMetallicFlakeNormalMap();
    const treadBump = createTireTreadBumpMap();

    sceneRoot.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;

        const matName = (obj.material?.name || '').toLowerCase();
        const meshName = (obj.name || '').toLowerCase();

        // Ferrari GLB uses "body" for car paint; upgrade with micro-flake automotive clearcoat!
        if (matName.includes('body') || matName.includes('paint') || meshName === 'body') {
          if (obj.material) {
            obj.material.normalMap = flakeNormal;
            obj.material.normalScale = new THREE.Vector2(0.03, 0.03);
            obj.material.clearcoat = 1.0;
            obj.material.clearcoatRoughness = 0.04;
            obj.material.envMapIntensity = 1.55;
            obj.material.needsUpdate = true;
            if (!paintMaterials.includes(obj.material)) {
              paintMaterials.push(obj.material);
            }
          }
        }

        // Identify metallic wheel rim meshes for live wheel finish customization
        if (
          matName.includes('rim') ||
          meshName.includes('rim') ||
          (meshName.includes('wheel') && !matName.includes('tire') && !matName.includes('rubber') && !matName.includes('brake'))
        ) {
          if (obj.material && obj.material.color && !rimMaterials.includes(obj.material)) {
            obj.material.envMapIntensity = 1.4;
            rimMaterials.push(obj.material);
          }
        }

        // Enhance tire / rubber materials with deep satin rubber shading & tread micro-bump
        if (matName.includes('tire') || matName.includes('rubber') || meshName.includes('tire')) {
          if (obj.material) {
            if (obj.material.color) obj.material.color.setHex(0x16181d);
            obj.material.roughness = 0.85;
            obj.material.metalness = 0.03;
            obj.material.bumpMap = treadBump;
            obj.material.bumpScale = 0.006;
            obj.material.needsUpdate = true;
          }
        }

        // Enhance chrome / metallic trim reflections
        if (matName.includes('chrome') || matName.includes('metal') || matName.includes('alum')) {
          if (obj.material) {
            obj.material.metalness = 0.96;
            obj.material.roughness = 0.12;
            obj.material.envMapIntensity = 1.6;
            obj.material.needsUpdate = true;
          }
        }

        if (matName.includes('light') || matName.includes('led') || matName.includes('lamp')) {
          emissiveLights.push(obj.material);
        }

        // Crisp dark-tinted automotive glass (applies to any glass material class so windshields & headlamp lenses stay clear!)
        if (matName.includes('glass') && obj.material) {
          if (obj.material.color) obj.material.color.setHex(0x05080f);
          obj.material.roughness = 0.08;
          obj.material.metalness = 0.05;
          if ('clearcoat' in obj.material) {
            obj.material.clearcoat = 0.25;
            obj.material.clearcoatRoughness = 0.08;
          }
          if ('specularIntensity' in obj.material) {
            obj.material.specularIntensity = 0.28;
          }
          obj.material.envMapIntensity = 0.42;
          if ('transmission' in obj.material) obj.material.transmission = 0;
          obj.material.transparent = true;
          obj.material.opacity = 0.44;
          obj.material.needsUpdate = true;
        }

        // Compute calibrated radial explosion vector per mesh
        const meshBox = new THREE.Box3().setFromObject(obj);
        const meshCenter = new THREE.Vector3();
        meshBox.getCenter(meshCenter);
        const dir = meshCenter.clone().sub(modelCenter);
        if (dir.lengthSq() < 0.01) dir.set(0, 1, 0);
        dir.normalize();

        // Lift roof/glass/body upward, push wheels outward laterally
        const offset = new THREE.Vector3(
          dir.x * 0.45,
          Math.max(0.02, dir.y * 0.48 + 0.12),
          dir.z * 0.35
        );
        explodeParts.push({
          obj,
          restPos: obj.position.clone(),
          // Convert world offset into parent's local space
          localOffset: offset.divideScalar(scale),
        });
      }

      const lower = (obj.name || '').toLowerCase();
      if (lower === 'wheel_fl' || lower === 'wheel_fr' || lower === 'wheel_rl' || lower === 'wheel_rr') {
        wheels.push(obj);
      }
    });

    // Fallback: if custom GLB has no named paint material, grab the largest non-glass/non-tire mesh material
    if (paintMaterials.length === 0) {
      sceneRoot.traverse((obj) => {
        if (obj.isMesh && obj.material && obj.material.color && paintMaterials.length < 1) {
          const n = (obj.material.name || '').toLowerCase();
          if (!n.includes('glass') && !n.includes('tire') && !n.includes('rubber') && !n.includes('wheel')) {
            paintMaterials.push(obj.material);
          }
        }
      });
    }

    let explodeProgress = 0;

    return {
      root: container,
      brand,
      modelLine,
      price,
      name,
      subtitle,
      setPaint(paint) {
        for (const m of paintMaterials) {
          if (m.color) m.color.setHex(paint.hex);
          if ('metalness' in m) m.metalness = paint.metalness;
          if ('roughness' in m) m.roughness = paint.roughness;
          if ('clearcoat' in m) m.clearcoat = paint.clearcoat;
          m.needsUpdate = true;
        }
      },
      setWheelFinish(wheel) {
        for (const m of rimMaterials) {
          if (m.color) m.color.setHex(wheel.hex);
          if ('metalness' in m) m.metalness = wheel.metalness;
          if ('roughness' in m) m.roughness = wheel.roughness;
          m.needsUpdate = true;
        }
      },
      setLights(on, isNeon = false) {
        for (const m of emissiveLights) {
          if (m.emissive) {
            m.emissiveIntensity = on ? (isNeon ? 2.4 : 1.4) : 0.1;
          }
        }
      },
      update(dt, { explodeTarget = 0, spinning }) {
        const target = THREE.MathUtils.clamp(explodeTarget, 0, 1);
        explodeProgress += (target - explodeProgress) * Math.min(1, dt * 7.5);

        for (const part of explodeParts) {
          part.obj.position
            .copy(part.restPos)
            .addScaledVector(part.localOffset, explodeProgress);
        }

        if (spinning) {
          for (const w of wheels) {
            w.rotation.x -= dt * 1.1;
          }
        }
      },
    };
  }

  _mountModel(model) {
    if (this.activeModel) {
      // Restore original materials if X-ray was active before unmounting
      if (this.xray) this._applyXRayToRoot(this.activeModel.root, false);
      this.carRoot.remove(this.activeModel.root);
    }

    this.activeModel = model;
    this.carRoot.add(model.root);

    // Sync current visual state onto newly mounted car
    this.setPaintIndex(this.paintIndex);
    this.setWheelIndex(this.wheelIndex);
    this.setLights(this.lightsOn, this.isNeon);
    if (this.xray) {
      this._applyXRayToRoot(this.activeModel.root, true);
    }
  }

  setPaintIndex(idx) {
    this.paintIndex = ((idx % PAINT_PRESETS.length) + PAINT_PRESETS.length) % PAINT_PRESETS.length;
    const paint = PAINT_PRESETS[this.paintIndex];
    if (this.activeModel) {
      this.activeModel.setPaint(paint);
    }
    return paint;
  }

  cyclePaint() {
    return this.setPaintIndex(this.paintIndex + 1);
  }

  setWheelIndex(idx) {
    this.wheelIndex = ((idx % WHEEL_PRESETS.length) + WHEEL_PRESETS.length) % WHEEL_PRESETS.length;
    const wheel = WHEEL_PRESETS[this.wheelIndex];
    if (this.activeModel && this.activeModel.setWheelFinish) {
      this.activeModel.setWheelFinish(wheel);
    }
    return wheel;
  }

  get exploded() {
    return this.explodeTarget > 0.5;
  }

  setExplodeTarget(val) {
    this.explodeTarget = THREE.MathUtils.clamp(val, 0, 1);
    return this.explodeTarget;
  }

  adjustExplode(delta) {
    return this.setExplodeTarget(this.explodeTarget + delta);
  }

  setExploded(val) {
    this.explodeTarget = val ? 1 : 0;
    return this.exploded;
  }

  toggleExploded() {
    this.explodeTarget = this.explodeTarget > 0.5 ? 0 : 1;
    return this.exploded;
  }

  setLights(on, isNeon = this.isNeon) {
    this.lightsOn = on;
    this.isNeon = isNeon;
    if (this.activeModel) {
      this.activeModel.setLights(on, isNeon);
    }
  }

  _applyXRayToRoot(root, enabled) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;
      if (enabled) {
        if (!obj.userData.originalMaterial) {
          obj.userData.originalMaterial = obj.material;
        }
        obj.material = this.xrayMaterial;
      } else if (obj.userData.originalMaterial) {
        obj.material = obj.userData.originalMaterial;
      }
    });
  }

  setXRay(enabled) {
    this.xray = enabled;
    if (this.activeModel) {
      this._applyXRayToRoot(this.activeModel.root, enabled);
    }
    return this.xray;
  }

  toggleXRay() {
    return this.setXRay(!this.xray);
  }

  exportCurrentGLB() {
    if (!this.activeModel) return Promise.reject(new Error('No active car model'));
    const wasXRay = this.xray;
    if (wasXRay) this._applyXRayToRoot(this.activeModel.root, false);

    const exporter = new GLTFExporter();
    return new Promise((resolve, reject) => {
      exporter.parse(
        this.activeModel.root,
        (result) => {
          if (wasXRay) this._applyXRayToRoot(this.activeModel.root, true);
          const blob = new Blob([result], { type: 'model/gltf-binary' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${this.activeModel.name.toLowerCase().replace(/\s+/g, '-')}.glb`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
          resolve();
        },
        (err) => {
          if (wasXRay) this._applyXRayToRoot(this.activeModel.root, true);
          reject(err);
        },
        { binary: true }
      );
    });
  }

  update(dt, { spinning }) {
    if (this.activeModel) {
      this.activeModel.update(dt, { explodeTarget: this.explodeTarget, spinning });
    }
  }
}

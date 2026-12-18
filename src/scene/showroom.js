import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const LIGHTING_MODES = ['gallery', 'studio', 'neon'];

export const LIGHTING_META = {
  gallery: {
    label: 'Gallery',
    theme: 'light',
    bg: 0xe8ebf0,
    fogNear: 18,
    fogFar: 48,
    exposure: 1.06,
    envIntensity: 1.05,
    keyColor: 0xffffff,
    keyIntensity: 2.8,
    rimAColor: 0xdbeafe,
    rimAIntensity: 1.25,
    rimBColor: 0xfef3c7,
    rimBIntensity: 0.95,
    hemiSky: 0xffffff,
    hemiGround: 0x94a3b8,
    hemiIntensity: 1.45,
    floorColor: 0xe8ebf0,
    floorRoughness: 0.92,
    floorMetalness: 0.0,
    ringColor: 0x9aa3b2,
    ringEmissive: 0.0,
    ringOpacity: 0.55,
    underglowColor: 0xffffff,
    underglowIntensity: 0.0,
    ceilingVisible: false,
    shadowOpacity: 0.24,
  },
  studio: {
    label: 'Dark Studio',
    theme: 'dark',
    bg: 0x0b0e14,
    fogNear: 13,
    fogFar: 34,
    exposure: 1.15,
    envIntensity: 1.0,
    keyColor: 0xffffff,
    keyIntensity: 2.7,
    rimAColor: 0x38bdf8,
    rimAIntensity: 1.6,
    rimBColor: 0xf8fafc,
    rimBIntensity: 1.1,
    hemiSky: 0x9fb8d6,
    hemiGround: 0x11151d,
    hemiIntensity: 0.65,
    floorColor: 0x0e121a,
    floorRoughness: 0.36,
    floorMetalness: 0.25,
    ringColor: 0x38bdf8,
    ringEmissive: 1.2,
    ringOpacity: 0.85,
    underglowColor: 0x38bdf8,
    underglowIntensity: 0.35,
    ceilingVisible: true,
    shadowOpacity: 0.45,
  },
  neon: {
    label: 'Neon Night',
    theme: 'dark',
    bg: 0x050611,
    fogNear: 10,
    fogFar: 28,
    exposure: 1.24,
    envIntensity: 0.65,
    keyColor: 0xa5b4fc,
    keyIntensity: 1.15,
    rimAColor: 0x06b6d4,
    rimAIntensity: 4.2,
    rimBColor: 0xec4899,
    rimBIntensity: 4.0,
    hemiSky: 0x312e81,
    hemiGround: 0x090514,
    hemiIntensity: 0.55,
    floorColor: 0x070814,
    floorRoughness: 0.14,
    floorMetalness: 0.65,
    ringColor: 0xec4899,
    ringEmissive: 2.5,
    ringOpacity: 0.95,
    underglowColor: 0x06b6d4,
    underglowIntensity: 2.4,
    ceilingVisible: true,
    shadowOpacity: 0.55,
  },
};

function createSoftContactShadowTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // Soft elliptical studio ambient-occlusion shadow directly beneath the chassis
  ctx.clearRect(0, 0, size, size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 36, size / 2, size / 2, size * 0.46);
  grad.addColorStop(0, 'rgba(15, 20, 30, 0.72)');
  grad.addColorStop(0.55, 'rgba(15, 20, 30, 0.32)');
  grad.addColorStop(1, 'rgba(15, 20, 30, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class Showroom {
  constructor(container) {
    this.container = container;
    this.currentMode = 'gallery';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(LIGHTING_META.gallery.bg);
    this.scene.fog = new THREE.Fog(
      LIGHTING_META.gallery.bg,
      LIGHTING_META.gallery.fogNear,
      LIGHTING_META.gallery.fogFar
    );

    this.camera = new THREE.PerspectiveCamera(
      36,
      container.clientWidth / container.clientHeight,
      0.08,
      120
    );
    // Clean gallery side-3/4 angle showing the car silhouette proudly centered above the bottom cards
    this.camera.position.set(5.4, 1.45, 3.9);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING_META.gallery.exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this._buildLights();
    this._buildStage();

    this.carRoot = new THREE.Group();
    this.scene.add(this.carRoot);

    this.applyLighting('gallery');
    window.addEventListener('resize', () => this.resize());
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x94a3b8, 1.45);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    this.keyLight.position.set(5.5, 9.5, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 28;
    const d = 5.5;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.rimLightA = new THREE.SpotLight(0xdbeafe, 1.25, 28, Math.PI / 3, 0.65, 1.2);
    this.rimLightA.position.set(-7.5, 4.5, -5.5);
    this.rimLightA.target.position.set(0, 0.6, 0);
    this.scene.add(this.rimLightA, this.rimLightA.target);

    this.rimLightB = new THREE.SpotLight(0xfef3c7, 0.95, 28, Math.PI / 3, 0.65, 1.2);
    this.rimLightB.position.set(7.5, 3.8, -5.0);
    this.rimLightB.target.position.set(0, 0.6, 0);
    this.scene.add(this.rimLightB, this.rimLightB.target);

    this.underglow = new THREE.PointLight(0x06b6d4, 0.0, 6.5, 1.8);
    this.underglow.position.set(0, 0.25, 0);
    this.scene.add(this.underglow);
  }

  _buildStage() {
    // Seamless gallery floor
    const floorGeo = new THREE.CircleGeometry(36, 72);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xe8ebf0,
      roughness: 0.92,
      metalness: 0.0,
    });
    this.floor = new THREE.Mesh(floorGeo, this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    // Subtle shadow catcher plane for crisp gallery light shadow
    const shadowPlaneGeo = new THREE.PlaneGeometry(14, 14);
    this.shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.24 });
    this.shadowCatcher = new THREE.Mesh(shadowPlaneGeo, this.shadowCatcherMat);
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.position.y = 0.001;
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);

    // Soft ambient-occlusion contact shadow directly under the car
    const aoGeo = new THREE.PlaneGeometry(2.85, 5.25);
    this.aoMat = new THREE.MeshBasicMaterial({
      map: createSoftContactShadowTexture(),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.aoShadow = new THREE.Mesh(aoGeo, this.aoMat);
    this.aoShadow.rotation.x = -Math.PI / 2;
    this.aoShadow.position.y = 0.003;
    this.scene.add(this.aoShadow);

    // Minimalist hairline circular turntable ring (mirrors the subtle Porsche configurator arc!)
    const ringGeo = new THREE.TorusGeometry(2.95, 0.009, 10, 128);
    this.ringMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3b2,
      emissive: 0x9aa3b2,
      emissiveIntensity: 0,
      roughness: 0.4,
      transparent: true,
      opacity: 0.55,
    });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = 0.006;
    this.scene.add(this.ring);

    // Overhead dark-studio light strips (shown in Studio & Neon modes)
    this.ceilingGroup = new THREE.Group();
    this.ceilingMat = new THREE.MeshStandardMaterial({
      color: 0xe8f4ff,
      emissive: 0xe8f4ff,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const stripGeo = new THREE.BoxGeometry(5.6, 0.04, 0.22);
    for (const z of [-1.5, 0, 1.5]) {
      const strip = new THREE.Mesh(stripGeo, this.ceilingMat);
      strip.position.set(0, 5.2, z);
      this.ceilingGroup.add(strip);
    }
    this.scene.add(this.ceilingGroup);
  }

  applyLighting(mode) {
    const cfg = LIGHTING_META[mode] || LIGHTING_META.gallery;
    this.currentMode = mode;

    this.scene.background.setHex(cfg.bg);
    this.scene.fog.color.setHex(cfg.bg);
    this.scene.fog.near = cfg.fogNear;
    this.scene.fog.far = cfg.fogFar;
    this.renderer.toneMappingExposure = cfg.exposure;
    this.scene.environmentIntensity = cfg.envIntensity;

    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;

    this.rimLightA.color.setHex(cfg.rimAColor);
    this.rimLightA.intensity = cfg.rimAIntensity;

    this.rimLightB.color.setHex(cfg.rimBColor);
    this.rimLightB.intensity = cfg.rimBIntensity;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    this.floorMat.color.setHex(cfg.floorColor);
    this.floorMat.roughness = cfg.floorRoughness;
    this.floorMat.metalness = cfg.floorMetalness;
    this.shadowCatcherMat.opacity = cfg.shadowOpacity;

    this.ringMat.color.setHex(cfg.ringColor);
    this.ringMat.emissive.setHex(cfg.ringColor);
    this.ringMat.emissiveIntensity = cfg.ringEmissive;
    this.ringMat.opacity = cfg.ringOpacity;

    this.underglow.color.setHex(cfg.underglowColor);
    this.underglow.intensity = cfg.underglowIntensity;

    this.ceilingGroup.visible = cfg.ceilingVisible;
    if (mode === 'neon') {
      this.ceilingMat.color.setHex(0x38bdf8);
      this.ceilingMat.emissive.setHex(0x38bdf8);
      this.ceilingMat.emissiveIntensity = 2.0;
    } else {
      this.ceilingMat.color.setHex(0xe8f4ff);
      this.ceilingMat.emissive.setHex(0xe8f4ff);
      this.ceilingMat.emissiveIntensity = 1.4;
    }

    return cfg;
  }

  cycleLighting() {
    const nextIdx = (LIGHTING_MODES.indexOf(this.currentMode) + 1) % LIGHTING_MODES.length;
    const nextMode = LIGHTING_MODES[nextIdx];
    this.applyLighting(nextMode);
    return nextMode;
  }

  resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

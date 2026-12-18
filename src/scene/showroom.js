import * as THREE from 'three';

export const LIGHTING_MODES = ['gallery', 'studio', 'neon'];

export const LIGHTING_META = {
  gallery: {
    label: 'Gallery',
    theme: 'light',
    bg: 0xe6eaf0,
    fogNear: 18,
    fogFar: 48,
    exposure: 1.08,
    envIntensity: 1.15,
    keyColor: 0xfffdf8,
    keyIntensity: 2.85,
    fillColor: 0xdbeafe,
    fillIntensity: 1.05,
    rimAColor: 0xe0f2fe,
    rimAIntensity: 1.5,
    rimBColor: 0xfff7ed,
    rimBIntensity: 1.25,
    hemiSky: 0xffffff,
    hemiGround: 0x8b95a5,
    hemiIntensity: 1.15,
    floorColor: 0xe6eaf0,
    floorRoughness: 0.78,
    floorMetalness: 0.04,
    ringColor: 0x9aa3b2,
    ringEmissive: 0.0,
    ringOpacity: 0.55,
    underglowColor: 0xffffff,
    underglowIntensity: 0.0,
    ceilingVisible: false,
    shadowOpacity: 0.26,
    aoOpacity: 0.68,
  },
  studio: {
    label: 'Dark Studio',
    theme: 'dark',
    bg: 0x090c12,
    fogNear: 13,
    fogFar: 34,
    exposure: 1.16,
    envIntensity: 1.15,
    keyColor: 0xffffff,
    keyIntensity: 2.9,
    fillColor: 0x93c5fd,
    fillIntensity: 0.75,
    rimAColor: 0x38bdf8,
    rimAIntensity: 2.2,
    rimBColor: 0xfef3c7,
    rimBIntensity: 1.55,
    hemiSky: 0x94a3b8,
    hemiGround: 0x0b0f17,
    hemiIntensity: 0.55,
    floorColor: 0x0c1018,
    floorRoughness: 0.24,
    floorMetalness: 0.38,
    ringColor: 0x38bdf8,
    ringEmissive: 1.35,
    ringOpacity: 0.85,
    underglowColor: 0x38bdf8,
    underglowIntensity: 0.4,
    ceilingVisible: true,
    shadowOpacity: 0.48,
    aoOpacity: 0.82,
  },
  neon: {
    label: 'Neon Night',
    theme: 'dark',
    bg: 0x050611,
    fogNear: 10,
    fogFar: 28,
    exposure: 1.26,
    envIntensity: 1.05,
    keyColor: 0xc7d2fe,
    keyIntensity: 1.35,
    fillColor: 0x22d3ee,
    fillIntensity: 0.85,
    rimAColor: 0x06b6d4,
    rimAIntensity: 4.8,
    rimBColor: 0xec4899,
    rimBIntensity: 4.5,
    hemiSky: 0x312e81,
    hemiGround: 0x090514,
    hemiIntensity: 0.45,
    floorColor: 0x070814,
    floorRoughness: 0.12,
    floorMetalness: 0.72,
    ringColor: 0xec4899,
    ringEmissive: 2.6,
    ringOpacity: 0.95,
    underglowColor: 0x06b6d4,
    underglowIntensity: 2.6,
    ceilingVisible: true,
    shadowOpacity: 0.55,
    aoOpacity: 0.85,
  },
};

/**
 * Generates a dedicated automotive studio softbox environment cubemap via PMREMGenerator.
 * Crisp overhead & side softbox light panels + dark horizon contrast band are the secret
 * to authentic liquid clearcoat reflections across curved fenders and glass.
 */
function buildStudioEnvironment(pmrem, mode) {
  const envScene = new THREE.Scene();

  const isLight = mode === 'gallery';
  const isNeon = mode === 'neon';

  // Cyclorama dome with subtle horizon contrast band
  const domeGeo = new THREE.SphereGeometry(28, 32, 24);
  const domeCanvas = document.createElement('canvas');
  domeCanvas.width = 512;
  domeCanvas.height = 256;
  const ctx = domeCanvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  if (isLight) {
    grad.addColorStop(0.0, '#ffffff');
    grad.addColorStop(0.36, '#e7ecf3');
    grad.addColorStop(0.49, '#39414e'); // Dark horizon cut-line for dramatic metallic fender reflection!
    grad.addColorStop(0.55, '#646e7d');
    grad.addColorStop(0.68, '#d2d8e2');
    grad.addColorStop(1.0, '#b8c1ce');
  } else if (isNeon) {
    grad.addColorStop(0.0, '#0f172a');
    grad.addColorStop(0.45, '#070814');
    grad.addColorStop(0.52, '#1e1b4b');
    grad.addColorStop(1.0, '#05060f');
  } else {
    grad.addColorStop(0.0, '#2a3342');
    grad.addColorStop(0.42, '#0d111a');
    grad.addColorStop(0.52, '#05070b');
    grad.addColorStop(0.7, '#141923');
    grad.addColorStop(1.0, '#0a0d14');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  const domeTex = new THREE.CanvasTexture(domeCanvas);
  domeTex.colorSpace = THREE.SRGBColorSpace;
  const domeMat = new THREE.MeshBasicMaterial({ map: domeTex, side: THREE.BackSide });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const addSoftbox = (color, intensity, w, h, pos, lookAt = [0, 0, 0]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  if (isLight) {
    // Crisp high-contrast overhead softbox strip + side highlight ribbons (balanced so glass never washes white!)
    addSoftbox(0xffffff, 2.4, 3.4, 14.0, [0, 9.5, 0], [0, 0, 0]);
    addSoftbox(0xf8fbff, 2.1, 12.0, 2.0, [9.5, 4.4, 0.5], [0, 0.8, 0]);
    addSoftbox(0xfff9f0, 1.9, 12.0, 2.0, [-9.5, 4.4, -0.5], [0, 0.8, 0]);
    addSoftbox(0xffffff, 1.5, 5.5, 1.8, [0, 4.2, 11.0], [0, 0.6, 0]);
    addSoftbox(0xe2ecff, 1.4, 5.5, 1.8, [0, 4.2, -11.0], [0, 0.6, 0]);
  } else if (isNeon) {
    // Cyberpunk dual-tone neon light tubes baked directly into reflections
    addSoftbox(0x22d3ee, 5.5, 1.4, 14.0, [5.5, 7.5, 0], [0, 0.5, 0]);
    addSoftbox(0xf43f5e, 5.2, 1.4, 14.0, [-5.5, 7.5, 0], [0, 0.5, 0]);
    addSoftbox(0x06b6d4, 4.8, 12.0, 1.2, [9.5, 2.4, 0], [0, 0.7, 0]);
    addSoftbox(0xec4899, 4.6, 12.0, 1.2, [-9.5, 2.4, 0], [0, 0.7, 0]);
    addSoftbox(0xe0f2fe, 2.8, 5.5, 1.0, [0, 4.5, 10.5], [0, 0.6, 0]);
  } else {
    // Dramatic Dark Studio twin overhead blades + warm/cool rim boxes
    addSoftbox(0xffffff, 4.8, 2.2, 14.5, [2.2, 8.8, 0], [0, 0, 0]);
    addSoftbox(0xe8f4ff, 4.4, 2.2, 14.5, [-2.2, 8.8, 0], [0, 0, 0]);
    addSoftbox(0x7dd3fc, 2.8, 11.5, 1.8, [9.5, 3.2, 0], [0, 0.8, 0]);
    addSoftbox(0xfef3c7, 2.4, 11.5, 1.8, [-9.5, 3.2, 0], [0, 0.8, 0]);
    addSoftbox(0xffffff, 2.2, 6.0, 1.5, [0, 3.4, 10.8], [0, 0.6, 0]);
  }

  const rt = pmrem.fromScene(envScene, 0.025);
  domeGeo.dispose();
  domeTex.dispose();
  domeMat.dispose();
  return rt;
}

/**
 * Multi-layered chassis + 4-wheel contact shadow texture so the car looks truly planted on the floor.
 */
function createRealisticContactShadowTexture() {
  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);

  // 1. Wide soft chassis ambient-occlusion shadow
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1.0, 1.85);
  const bodyGrad = ctx.createRadialGradient(0, 0, 50, 0, 0, 210);
  bodyGrad.addColorStop(0, 'rgba(10, 14, 22, 0.72)');
  bodyGrad.addColorStop(0.58, 'rgba(10, 14, 22, 0.34)');
  bodyGrad.addColorStop(1, 'rgba(10, 14, 22, 0.0)');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Crisp dark tire contact patches under all 4 wheels
  const wheelSpots = [
    [w * 0.22, h * 0.25],
    [w * 0.78, h * 0.25],
    [w * 0.21, h * 0.75],
    [w * 0.79, h * 0.75],
  ];
  for (const [wx, wy] of wheelSpots) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.scale(0.85, 1.45);
    const wg = ctx.createRadialGradient(0, 0, 8, 0, 0, 58);
    wg.addColorStop(0, 'rgba(4, 6, 10, 0.92)');
    wg.addColorStop(0.55, 'rgba(6, 9, 14, 0.42)');
    wg.addColorStop(1, 'rgba(6, 9, 14, 0.0)');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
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

    // Pre-bake tailored automotive studio softbox environments for each lighting mode
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    pmrem.compileEquirectangularShader();
    this.envMaps = {
      gallery: buildStudioEnvironment(pmrem, 'gallery'),
      studio: buildStudioEnvironment(pmrem, 'studio'),
      neon: buildStudioEnvironment(pmrem, 'neon'),
    };
    pmrem.dispose();

    this._buildLights();
    this._buildStage();

    this.carRoot = new THREE.Group();
    this.scene.add(this.carRoot);

    this.applyLighting('gallery');
    window.addEventListener('resize', () => this.resize());
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xffffff, 0x8b95a5, 1.15);
    this.scene.add(this.hemiLight);

    // Primary overhead-front studio softbox key light
    this.keyLight = new THREE.DirectionalLight(0xfffdf8, 2.85);
    this.keyLight.position.set(5.5, 9.5, 6.0);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 28;
    this.keyLight.shadow.radius = 4;
    const d = 5.2;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0004;
    this.scene.add(this.keyLight);

    // Subtle cool opposite fill light so shadowed wheel wells & flanks retain crisp sculpted detail
    this.fillLight = new THREE.DirectionalLight(0xdbeafe, 1.05);
    this.fillLight.position.set(-6.5, 4.0, 4.5);
    this.scene.add(this.fillLight);

    this.rimLightA = new THREE.SpotLight(0xe0f2fe, 1.5, 28, Math.PI / 3, 0.65, 1.2);
    this.rimLightA.position.set(-7.5, 4.5, -5.5);
    this.rimLightA.target.position.set(0, 0.6, 0);
    this.scene.add(this.rimLightA, this.rimLightA.target);

    this.rimLightB = new THREE.SpotLight(0xfff7ed, 1.25, 28, Math.PI / 3, 0.65, 1.2);
    this.rimLightB.position.set(7.5, 3.8, -5.0);
    this.rimLightB.target.position.set(0, 0.6, 0);
    this.scene.add(this.rimLightB, this.rimLightB.target);

    this.underglow = new THREE.PointLight(0x06b6d4, 0.0, 6.5, 1.8);
    this.underglow.position.set(0, 0.25, 0);
    this.scene.add(this.underglow);
  }

  _buildStage() {
    const floorGeo = new THREE.CircleGeometry(36, 72);
    this.floorMat = new THREE.MeshStandardMaterial({
      color: 0xe6eaf0,
      roughness: 0.78,
      metalness: 0.04,
    });
    this.floor = new THREE.Mesh(floorGeo, this.floorMat);
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.receiveShadow = true;
    this.scene.add(this.floor);

    const shadowPlaneGeo = new THREE.PlaneGeometry(14, 14);
    this.shadowCatcherMat = new THREE.ShadowMaterial({ opacity: 0.26 });
    this.shadowCatcher = new THREE.Mesh(shadowPlaneGeo, this.shadowCatcherMat);
    this.shadowCatcher.rotation.x = -Math.PI / 2;
    this.shadowCatcher.position.y = 0.0015;
    this.shadowCatcher.receiveShadow = true;
    this.scene.add(this.shadowCatcher);

    // Multi-layered chassis + 4-tire ground contact shadow
    const aoGeo = new THREE.PlaneGeometry(2.65, 5.05);
    this.aoMat = new THREE.MeshBasicMaterial({
      map: createRealisticContactShadowTexture(),
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    });
    this.aoShadow = new THREE.Mesh(aoGeo, this.aoMat);
    this.aoShadow.rotation.x = -Math.PI / 2;
    this.aoShadow.position.y = 0.003;
    this.scene.add(this.aoShadow);

    // Hairline circular turntable ring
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

    // Overhead dark-studio light strips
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

    this.scene.environment = this.envMaps[mode].texture;
    this.scene.background.setHex(cfg.bg);
    this.scene.fog.color.setHex(cfg.bg);
    this.scene.fog.near = cfg.fogNear;
    this.scene.fog.far = cfg.fogFar;
    this.renderer.toneMappingExposure = cfg.exposure;
    this.scene.environmentIntensity = cfg.envIntensity;

    this.keyLight.color.setHex(cfg.keyColor);
    this.keyLight.intensity = cfg.keyIntensity;

    this.fillLight.color.setHex(cfg.fillColor);
    this.fillLight.intensity = cfg.fillIntensity;

    this.rimLightA.color.setHex(cfg.rimAColor);
    this.rimLightA.intensity = cfg.rimAIntensity;

    this.rimLightB.color.setHex(cfg.rimBColor);
    this.rimLightB.intensity = cfg.rimBIntensity;

    this.hemiLight.color.setHex(cfg.hemiSky);
    this.hemiLight.groundColor.setHex(cfg.hemiGround);
    this.hemiLight.intensity = cfg.hemiIntensity;

    // In Gallery mode, hide the opaque lit floor mesh so the shadow catcher & contact AO sit seamlessly on the infinity cyclorama background!
    this.floor.visible = mode !== 'gallery';
    this.floorMat.color.setHex(cfg.floorColor);
    this.floorMat.roughness = cfg.floorRoughness;
    this.floorMat.metalness = cfg.floorMetalness;
    this.shadowCatcherMat.opacity = cfg.shadowOpacity;
    this.aoMat.opacity = cfg.aoOpacity;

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

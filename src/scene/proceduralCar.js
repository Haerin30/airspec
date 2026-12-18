import * as THREE from 'three';
import {
  createCarbonFiberTextures,
  createBrakeRotorTexture,
  createMetallicFlakeNormalMap,
  createTireTreadBumpMap,
} from './textures.js';

/**
 * AirSpec V12 Apex — Photorealistic Procedural Mid-Engine Hypercar
 * Built with unified parametric lofted surfacing (coke-bottle planform, sculpted hood valley,
 * flared wheel arches, tapered teardrop glasshouse with A-pillars, cambered airfoil active wing,
 * recessed multi-element LED optics, twill carbon-fiber aero kit, drilled ceramic brakes,
 * twin-turbo V12 bay, and upward-swinging dihedral doors).
 */

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function gaussian(x, center, sigma) {
  const d = (x - center) / sigma;
  return Math.exp(-0.5 * d * d);
}

/**
 * Unified lofted exotic hypercar body shell with coke-bottle waist,
 * raised front & rear fenders, sculpted hood valley, and recessed wheel arches.
 */
function createLoftedBodyGeometry() {
  const nz = 112;
  const nu = 52; // cross-section from right bottom -> right flank -> top -> left flank -> left bottom
  const zMin = -2.20;
  const zMax = 2.24;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= nz; iz++) {
    const v = iz / nz;
    const z = zMin + v * (zMax - zMin);

    // Nose & tail tapering factors
    const noseTaper = 1 - smoothstep(1.38, 2.24, z) * 0.46;
    const tailTaper = 1 - smoothstep(-1.55, -2.20, z) * 0.12;

    // Coke-bottle planform half-width: wide haunches, sculpted pinched waist around doors
    let halfW =
      0.935 +
      0.065 * gaussian(z, 1.36, 0.46) -
      0.055 * gaussian(z, 0.12, 0.56) +
      0.105 * gaussian(z, -1.32, 0.52);
    halfW *= noseTaper * tailTaper;

    // Shoulder / fender crown height
    const noseDrop = smoothstep(1.15, 2.24, z);
    let shoulderH =
      0.72 +
      0.055 * gaussian(z, 1.32, 0.44) -
      0.04 * gaussian(z, 0.22, 0.46) +
      0.125 * gaussian(z, -1.22, 0.58) -
      0.04 * smoothstep(-1.75, -2.20, z);
    shoulderH = THREE.MathUtils.lerp(shoulderH, 0.30, Math.pow(noseDrop, 1.45));

    // Centerline deck height (sculpted valley between raised front fenders, rising smoothly to rear deck)
    let centerH =
      shoulderH -
      0.085 * gaussian(z, 1.42, 0.42) +
      0.045 * gaussian(z, -0.75, 0.65) +
      0.02 * gaussian(z, 0.55, 0.35);
    centerH = Math.max(0.26, centerH);

    // Flat undertray sill curving slightly up at nose and diffuser
    const bottomH =
      0.175 +
      0.055 * Math.pow(smoothstep(1.85, 2.24, z), 1.6) +
      0.085 * Math.pow(smoothstep(-1.82, -2.20, z), 1.5);

    // Close front & rear tips softly into rounded nose/tail caps
    const endCapScale =
      iz === 0 || iz === nz
        ? 0.08
        : iz === 1 || iz === nz - 1
        ? 0.68
        : iz === 2 || iz === nz - 2
        ? 0.90
        : 1.0;

    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      // Map u in [0, 1] -> angle theta in [-PI/2, +PI/2] across upper & side shell
      // u=0 is right bottom sill, u=0.25 right shoulder, u=0.5 top center, u=0.75 left shoulder, u=1 left bottom sill
      const side = u < 0.5 ? -1 : 1;
      const t = u < 0.5 ? u * 2 : (1 - u) * 2; // 0 at bottom sill, 1 at top centerline

      let xAbs;
      let y;

      if (t < 0.52) {
        // Flank: bottom sill (t=0) up to muscular shoulder crease (t=0.52)
        const s = t / 0.52;
        // Subtle inward rocker undercut + outward beltline flare
        const flankCurve = 0.88 + 0.12 * Math.sin(s * Math.PI * 0.78);
        // Sculpted side air-intake scallop behind door
        const intakeRecess =
          0.095 * gaussian(z, -0.58, 0.24) * Math.sin(s * Math.PI) * smoothstep(0.15, 0.85, s);
        xAbs = halfW * flankCurve - intakeRecess;
        y = THREE.MathUtils.lerp(bottomH, shoulderH, Math.pow(s, 0.88));
      } else {
        // Upper deck: shoulder crease (t=0.52) smoothly over fender crown into centerline (t=1)
        const s = (t - 0.52) / 0.48;
        xAbs = halfW * (0.985 * Math.cos(s * Math.PI * 0.5));
        const crownLift = 0.048 * Math.sin(s * Math.PI) * (1 - noseDrop * 0.6);
        y = THREE.MathUtils.lerp(shoulderH, centerH, smoothstep(0, 1, s)) + crownLift;
      }

      // Smooth sculpted wheel arch recess + subtle flared arch brow
      for (const arch of [
        { az: 1.36, ay: 0.355, r: 0.41 },
        { az: -1.35, ay: 0.375, r: 0.43 },
      ]) {
        const dz = z - arch.az;
        const dy = y - arch.ay;
        const dist = Math.hypot(dz, dy);
        if (xAbs > 0.66) {
          if (dist < arch.r) {
            const depthFactor = smoothstep(arch.r, arch.r - 0.12, dist);
            xAbs = THREE.MathUtils.lerp(xAbs, 0.65, depthFactor);
          } else if (dist < arch.r + 0.10 && y > arch.ay - 0.04) {
            const brow = Math.sin(((dist - arch.r) / 0.10) * Math.PI);
            xAbs += brow * 0.022;
          }
        }
      }

      // Apply end-cap rounding cleanly at the very front & rear stations
      const midY = (bottomH + centerH) * 0.5;
      const finalX = side * xAbs * endCapScale;
      const finalY = THREE.MathUtils.lerp(midY, y, Math.max(endCapScale, 0.35));

      positions.push(finalX, finalY, z);
      uvs.push(u * 2, v * 4);
    }
  }

  const stride = nu + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iz * stride + iu;
      const b = (iz + 1) * stride + iu;
      const c = (iz + 1) * stride + (iu + 1);
      const d = iz * stride + (iu + 1);
      // Outward-facing CCW triangle winding
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth tapered fighter-jet teardrop glass canopy (wider at beltline, sleek narrow crown).
 */
function createLoftedCanopyGeometry() {
  const nz = 48;
  const nu = 28;
  const zMin = -1.18;
  const zMax = 1.18;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let iz = 0; iz <= nz; iz++) {
    const v = iz / nz;
    const z = zMin + v * (zMax - zMin);

    // Teardrop planform: widest near cockpit, tapering smoothly into windshield & rear engine spine
    const widthProfile = Math.pow(Math.sin(v * Math.PI), 0.58);
    const baseHalfW = (0.76 * widthProfile + 0.02) * (1 - 0.14 * smoothstep(-0.1, -1.18, z));
    const roofHalfW = baseHalfW * 0.66;

    // Sweeping windshield -> low domed roof -> fastback rear slope
    const baseH = 0.69 - 0.04 * smoothstep(0.5, 1.18, z) + 0.09 * smoothstep(-0.3, -1.18, z);
    const roofArch =
      z > 0
        ? Math.pow(Math.max(0, 1 - Math.pow(z / 1.18, 1.65)), 0.72)
        : Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z) / 1.18, 1.9)), 0.62);
    const topH = baseH + 0.44 * roofArch;

    for (let iu = 0; iu <= nu; iu++) {
      const u = iu / nu;
      const angle = (u - 0.5) * Math.PI; // -PI/2 (right) -> 0 (center crown) -> +PI/2 (left)
      const sinA = Math.sin(angle);
      const cosA = Math.cos(angle);

      // Tumblehome: side windows lean inward gracefully toward the roof
      const hBlend = Math.pow(Math.max(0, cosA), 0.78);
      const halfW = THREE.MathUtils.lerp(baseHalfW, roofHalfW, hBlend);
      const x = sinA * halfW;
      const y = THREE.MathUtils.lerp(baseH, topH, hBlend);

      positions.push(x, y, z);
      uvs.push(u, v);
    }
  }

  const stride = nu + 1;
  for (let iz = 0; iz < nz; iz++) {
    for (let iu = 0; iu < nu; iu++) {
      const a = iz * stride + iu;
      const b = (iz + 1) * stride + iu;
      const c = (iz + 1) * stride + (iu + 1);
      const d = iz * stride + (iu + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * True cambered motorsport airfoil wing profile.
 */
function createAirfoilWingGeometry(span) {
  const s = new THREE.Shape();
  s.moveTo(0.18, 0.01); // Leading edge (+Z)
  s.bezierCurveTo(0.12, 0.042, -0.02, 0.036, -0.18, -0.018); // Upper cambered surface
  s.bezierCurveTo(-0.04, -0.008, 0.10, -0.012, 0.18, 0.01); // Lower high-downforce surface

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: span,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, -span / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createWingEndplateGeometry() {
  const s = new THREE.Shape();
  s.moveTo(-0.22, -0.10);
  s.lineTo(0.22, -0.04);
  s.bezierCurveTo(0.25, 0.02, 0.21, 0.09, 0.14, 0.10);
  s.lineTo(-0.20, 0.08);
  s.bezierCurveTo(-0.25, 0.04, -0.25, -0.06, -0.22, -0.10);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.translate(0, 0, -0.008);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createTireGeometry(radius, width) {
  const halfW = width / 2;
  const innerR = radius * 0.66;
  const shoulder = radius * 0.965;
  const profile = [
    new THREE.Vector2(innerR, -halfW * 0.88),
    new THREE.Vector2(radius * 0.78, -halfW),
    new THREE.Vector2(shoulder, -halfW * 0.96),
    new THREE.Vector2(radius, -halfW * 0.76),
    new THREE.Vector2(radius, halfW * 0.76),
    new THREE.Vector2(shoulder, halfW * 0.96),
    new THREE.Vector2(radius * 0.78, halfW),
    new THREE.Vector2(innerR, halfW * 0.88),
  ];
  const geo = new THREE.LatheGeometry(profile, 48);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function buildWheel(radius, width, isLeft, mats) {
  const assembly = new THREE.Group();
  const spinGroup = new THREE.Group();
  assembly.add(spinGroup);

  const tire = new THREE.Mesh(createTireGeometry(radius, width), mats.tire);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  const sideSign = isLeft ? 1 : -1;
  const rimR = radius * 0.685;

  // Inner dark barrel
  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.86, 40, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  spinGroup.add(new THREE.Mesh(barrelGeo, mats.rimDark));

  // Precision machined outer rim bead
  const lipGeo = new THREE.TorusGeometry(rimR * 0.99, 0.014, 14, 48);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, mats.rimAlloy);
  lip.position.x = sideSign * (width * 0.43);
  spinGroup.add(lip);

  // Center hub & anodized center-lock hex nut
  const hubGeo = new THREE.CylinderGeometry(0.068, 0.078, width * 0.34, 24);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.rimAlloy);
  hub.position.x = sideSign * (width * 0.16);
  spinGroup.add(hub);

  const lockNutGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.044, 6);
  lockNutGeo.rotateZ(Math.PI / 2);
  const lockNut = new THREE.Mesh(lockNutGeo, mats.caliper);
  lockNut.position.x = sideSign * (width * 0.34);
  spinGroup.add(lockNut);

  // 5 forged concave Y-spokes (10 tapered arms)
  const spokeLen = rimR * 0.88;
  const spokeGeo = new THREE.BoxGeometry(0.022, spokeLen, 0.018);
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const spread of [-0.145, 0.145]) {
      const spoke = new THREE.Mesh(spokeGeo, mats.rimAlloy);
      const a = baseAngle + spread;
      const midR = spokeLen * 0.5;
      spoke.position.set(sideSign * (width * 0.27), Math.cos(a) * midR, Math.sin(a) * midR);
      spoke.rotation.x = a;
      spoke.rotation.z = sideSign * 0.17;
      spoke.castShadow = true;
      spinGroup.add(spoke);
    }
  }

  // Cross-drilled carbon-ceramic brake rotor
  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.80, rimR * 0.80, 0.024, 40);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, mats.rotor);
  rotor.position.x = sideSign * (width * 0.04);
  spinGroup.add(rotor);

  // Sculpted stationary 6-piston Brembo-style brake caliper
  const caliperGeo = new THREE.BoxGeometry(0.072, rimR * 0.52, 0.125);
  const caliper = new THREE.Mesh(caliperGeo, mats.caliper);
  caliper.position.set(sideSign * (width * 0.085), rimR * 0.22, -rimR * 0.46);
  caliper.rotation.x = 0.42;
  assembly.add(caliper);

  assembly.userData.spinGroup = spinGroup;
  return assembly;
}

export function createProceduralCar() {
  const root = new THREE.Group();
  root.name = 'AIRSPEC_V12_APEX';

  const carbonTex = createCarbonFiberTextures();
  const rotorTex = createBrakeRotorTexture();
  const flakeNormal = createMetallicFlakeNormalMap();
  const treadBump = createTireTreadBumpMap();

  const mats = {
    paint: new THREE.MeshPhysicalMaterial({
      color: 0xc8d2dc,
      metalness: 0.52,
      roughness: 0.15,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      normalMap: flakeNormal,
      normalScale: new THREE.Vector2(0.035, 0.035),
      envMapIntensity: 1.45,
    }),
    carbon: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carbonTex.map,
      bumpMap: carbonTex.bumpMap,
      bumpScale: 0.008,
      metalness: 0.3,
      roughness: 0.34,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.2,
    }),
    wheelWell: new THREE.MeshStandardMaterial({
      color: 0x07090d,
      roughness: 0.94,
      metalness: 0.04,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x05080f,
      metalness: 0.08,
      roughness: 0.04,
      transparent: true,
      opacity: 0.78,
      ior: 1.5,
      clearcoat: 0.65,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.85,
    }),
    clearLens: new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      metalness: 0.05,
      roughness: 0.04,
      transparent: true,
      opacity: 0.34,
      clearcoat: 1.0,
      envMapIntensity: 2.0,
    }),
    interior: new THREE.MeshStandardMaterial({
      color: 0x16181f,
      roughness: 0.82,
      metalness: 0.08,
    }),
    accentTrim: new THREE.MeshStandardMaterial({
      color: 0xc82333,
      roughness: 0.42,
      metalness: 0.28,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0xc8d1de,
      metalness: 0.95,
      roughness: 0.16,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0x7e95be,
      metalness: 0.96,
      roughness: 0.2,
    }),
    tire: new THREE.MeshStandardMaterial({
      color: 0x15171c,
      roughness: 0.86,
      metalness: 0.03,
      bumpMap: treadBump,
      bumpScale: 0.009,
    }),
    rimAlloy: new THREE.MeshPhysicalMaterial({
      color: 0xd8dee9,
      metalness: 0.92,
      roughness: 0.15,
      clearcoat: 0.65,
      clearcoatRoughness: 0.08,
    }),
    rimDark: new THREE.MeshStandardMaterial({
      color: 0x1e222b,
      metalness: 0.78,
      roughness: 0.3,
    }),
    rotor: new THREE.MeshStandardMaterial({
      map: rotorTex,
      metalness: 0.88,
      roughness: 0.32,
    }),
    caliper: new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.85,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xeef8ff,
      emissiveIntensity: 3.4,
      roughness: 0.08,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xff1a35,
      emissive: 0xff0d28,
      emissiveIntensity: 3.6,
      roughness: 0.12,
    }),
    telemetryGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  };

  // --- 1. Unified Smooth Lofted Hypercar Body ---
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'Chassis_Body';
  root.add(bodyGroup);

  const mainShell = new THREE.Mesh(createLoftedBodyGeometry(), mats.paint);
  mainShell.castShadow = true;
  mainShell.receiveShadow = true;
  bodyGroup.add(mainShell);

  // Deep matte cylindrical wheel-well liners + sleek carbon fender arch brow trims
  const archSpecs = [
    { x: 0.94, z: 1.36, y: 0.355, r: 0.405 },
    { x: -0.94, z: 1.36, y: 0.355, r: 0.405 },
    { x: 0.99, z: -1.35, y: 0.375, r: 0.425 },
    { x: -0.99, z: -1.35, y: 0.375, r: 0.425 },
  ];
  for (const a of archSpecs) {
    const lipGeo = new THREE.TorusGeometry(a.r, 0.022, 12, 36, Math.PI * 1.06);
    lipGeo.rotateY(Math.PI / 2);
    const lip = new THREE.Mesh(lipGeo, mats.carbon);
    lip.position.set(a.x, a.y, a.z);
    lip.rotation.x = -0.03;
    bodyGroup.add(lip);

    const drumGeo = new THREE.CylinderGeometry(a.r - 0.01, a.r - 0.01, 0.36, 28, 1, true, 0, Math.PI);
    drumGeo.rotateZ(Math.PI / 2);
    const drum = new THREE.Mesh(drumGeo, mats.wheelWell);
    drum.position.set(a.x * 0.82, a.y, a.z);
    bodyGroup.add(drum);
  }

  // Compact inner dark tub tucked cleanly inside the sculpted waist & fenders (zero poke-through!)
  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.30, 2.92), mats.wheelWell);
  innerTub.position.set(0, 0.33, -0.06);
  bodyGroup.add(innerTub);

  // Recessed front radiator grille tucked cleanly under the tapered nose cone
  const frontIntake = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.10, 0.10), mats.wheelWell);
  frontIntake.position.set(0, 0.23, 2.06);
  bodyGroup.add(frontIntake);

  const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.22, 0.08), mats.wheelWell);
  rearGrille.position.set(0, 0.50, -2.14);
  bodyGroup.add(rearGrille);

  // Side carbon aero intake strakes nested cleanly inside the coke-bottle door scallop
  for (const side of [-1, 1]) {
    const scoopBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.48), mats.carbon);
    scoopBlade.position.set(side * 0.85, 0.46, -0.58);
    scoopBlade.rotation.y = side * -0.16;
    scoopBlade.castShadow = true;
    bodyGroup.add(scoopBlade);
  }

  // --- 2. Twill Carbon-Fiber Lower Aero Kit ---
  const aeroGroup = new THREE.Group();
  aeroGroup.name = 'Carbon_Aero_Package';
  root.add(aeroGroup);

  const floorTray = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.042, 4.04), mats.carbon);
  floorTray.position.set(0, 0.158, -0.02);
  floorTray.castShadow = true;
  aeroGroup.add(floorTray);

  // Tapered front carbon splitter hugging the shark nose
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.032, 0.44), mats.carbon);
  splitter.position.set(0, 0.155, 1.94);
  splitter.castShadow = true;
  aeroGroup.add(splitter);

  for (const side of [-1, 1]) {
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.095, 0.26), mats.carbon);
    winglet.position.set(side * 0.77, 0.195, 1.92);
    winglet.rotation.z = side * -0.22;
    aeroGroup.add(winglet);

    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.042, 1.82), mats.carbon);
    sideSkirt.position.set(side * 0.89, 0.156, 0.0);
    sideSkirt.castShadow = true;
    aeroGroup.add(sideSkirt);
  }

  // Rear Venturi diffuser with 6 vertical strakes
  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.16, 0.42), mats.carbon);
  diffuserBase.position.set(0, 0.23, -2.06);
  diffuserBase.rotation.x = 0.24;
  aeroGroup.add(diffuserBase);

  for (const x of [-0.68, -0.41, -0.14, 0.14, 0.41, 0.68]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.21, 0.46), mats.carbon);
    fin.position.set(x, 0.22, -2.08);
    aeroGroup.add(fin);
  }

  // Quad heat-blued titanium exhaust tips with dark inner bores
  const exhaustOuterGeo = new THREE.CylinderGeometry(0.050, 0.054, 0.24, 28, 1, true);
  exhaustOuterGeo.rotateX(Math.PI / 2);
  const exhaustInnerGeo = new THREE.CylinderGeometry(0.043, 0.043, 0.22, 20);
  exhaustInnerGeo.rotateX(Math.PI / 2);
  for (const x of [-0.26, -0.13, 0.13, 0.26]) {
    const tip = new THREE.Mesh(exhaustOuterGeo, mats.titanium);
    tip.position.set(x, 0.35, -2.17);
    aeroGroup.add(tip);
    const bore = new THREE.Mesh(exhaustInnerGeo, mats.wheelWell);
    bore.position.set(x, 0.35, -2.15);
    aeroGroup.add(bore);
  }

  // --- 3. Tapered Fighter-Jet Glass Canopy + Sculpted Carbon Roof Spine ---
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'Glass_Canopy';
  root.add(canopyGroup);

  const canopyMesh = new THREE.Mesh(createLoftedCanopyGeometry(), mats.glass);
  canopyMesh.castShadow = true;
  canopyGroup.add(canopyMesh);

  // Center carbon dorsal fin / roof scoop
  const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.54), mats.carbon);
  roofScoop.position.set(0, 1.125, -0.22);
  roofScoop.rotation.x = -0.06;
  canopyGroup.add(roofScoop);

  // --- 4. Detailed Cockpit Interior ---
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'Cockpit_Interior';
  root.add(interiorGroup);

  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.24, 1.44), mats.interior);
  tub.position.set(0, 0.34, 0.18);
  interiorGroup.add(tub);

  for (const side of [-0.31, 0.31]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.09, 0.44), mats.interior);
    seatBase.position.set(side, 0.45, 0.14);
    interiorGroup.add(seatBase);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.085), mats.interior);
    seatBack.position.set(side, 0.70, -0.08);
    seatBack.rotation.x = -0.26;
    interiorGroup.add(seatBack);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.075), mats.accentTrim);
    headrest.position.set(side, 0.92, -0.15);
    headrest.rotation.x = -0.2;
    interiorGroup.add(headrest);
  }

  const consoleBridge = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.22, 1.12), mats.carbon);
  consoleBridge.position.set(0, 0.53, 0.25);
  interiorGroup.add(consoleBridge);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.32), mats.carbon);
  dash.position.set(0, 0.72, 0.72);
  interiorGroup.add(dash);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.30, 0.10), mats.telemetryGlow);
  screen.position.set(0.31, 0.76, 0.555);
  screen.rotation.y = Math.PI;
  interiorGroup.add(screen);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.017, 12, 28), mats.carbon);
  steeringWheel.position.set(0.31, 0.72, 0.49);
  steeringWheel.rotation.x = -0.28;
  interiorGroup.add(steeringWheel);

  // --- 5. Contoured Upward-Swinging Dihedral Butterfly Doors ---
  const doorBladeGeo = new THREE.BoxGeometry(0.04, 0.32, 1.24);

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.name = 'Door_Left';
  leftDoorPivot.position.set(0.84, 0.65, 0.68);
  root.add(leftDoorPivot);

  const leftDoorPanel = new THREE.Mesh(doorBladeGeo, mats.paint);
  leftDoorPanel.position.set(0.03, -0.18, -0.62);
  leftDoorPanel.rotation.z = -0.14;
  leftDoorPanel.castShadow = true;
  leftDoorPivot.add(leftDoorPanel);

  // Carbon lower aero door blade + aerodynamic mirror
  const leftDoorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 1.08), mats.carbon);
  leftDoorAccent.position.set(0.055, -0.32, -0.60);
  leftDoorPivot.add(leftDoorAccent);

  const mirrorStemL = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.045), mats.carbon);
  mirrorStemL.position.set(0.12, 0.08, -0.12);
  leftDoorPivot.add(mirrorStemL);
  const mirrorCapL = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mats.carbon);
  mirrorCapL.scale.set(1.2, 0.65, 1.5);
  mirrorCapL.position.set(0.20, 0.10, -0.14);
  leftDoorPivot.add(mirrorCapL);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.name = 'Door_Right';
  rightDoorPivot.position.set(-0.84, 0.65, 0.68);
  root.add(rightDoorPivot);

  const rightDoorPanel = new THREE.Mesh(doorBladeGeo, mats.paint);
  rightDoorPanel.position.set(-0.03, -0.18, -0.62);
  rightDoorPanel.rotation.z = 0.14;
  rightDoorPanel.castShadow = true;
  rightDoorPivot.add(rightDoorPanel);

  const rightDoorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.06, 1.08), mats.carbon);
  rightDoorAccent.position.set(-0.055, -0.32, -0.60);
  rightDoorPivot.add(rightDoorAccent);

  const mirrorStemR = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.022, 0.045), mats.carbon);
  mirrorStemR.position.set(-0.12, 0.08, -0.12);
  rightDoorPivot.add(mirrorStemR);
  const mirrorCapR = new THREE.Mesh(new THREE.SphereGeometry(0.062, 16, 12), mats.carbon);
  mirrorCapR.scale.set(1.2, 0.65, 1.5);
  mirrorCapR.position.set(-0.20, 0.10, -0.14);
  rightDoorPivot.add(mirrorCapR);

  // --- 6. Mid-Engine Twin-Turbo V12 & Animated Louvered Engine Decklid ---
  const engineGroup = new THREE.Group();
  engineGroup.name = 'V12_Engine_Bay';
  engineGroup.position.set(0, 0.56, -1.20);
  root.add(engineGroup);

  engineGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.34, 0.90), mats.rimDark));

  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.15, 0.82), mats.accentTrim);
    bank.position.set(side * 0.23, 0.18, 0);
    bank.rotation.z = side * -0.42;
    engineGroup.add(bank);

    for (let i = 0; i < 6; i++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.025, 0.15, 12), mats.metal);
      runner.position.set(side * 0.14, 0.24, -0.32 + i * 0.126);
      runner.rotation.z = side * 0.35;
      engineGroup.add(runner);
    }

    const turbo = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.034, 12, 24), mats.titanium);
    turbo.position.set(side * 0.25, 0.16, -0.42);
    turbo.rotation.y = Math.PI / 2;
    engineGroup.add(turbo);
  }

  for (const rot of [0.55, -0.55]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.88), mats.carbon);
    brace.position.set(0, 0.32, 0);
    brace.rotation.y = rot;
    engineGroup.add(brace);
  }

  const engineCoverPivot = new THREE.Group();
  engineCoverPivot.name = 'Engine_Decklid';
  engineCoverPivot.position.set(0, 0.92, -0.74);
  root.add(engineCoverPivot);

  const coverFrame = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.035, 1.12), mats.carbon);
  coverFrame.position.set(0, -0.05, -0.54);
  coverFrame.rotation.x = 0.08;
  coverFrame.castShadow = true;
  engineCoverPivot.add(coverFrame);

  for (let i = 0; i < 5; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.018, 0.11), mats.glass);
    louver.position.set(0, -0.01 - i * 0.016, -0.20 - i * 0.18);
    louver.rotation.x = 0.28;
    engineCoverPivot.add(louver);
  }

  // --- 7. Swan-Neck Cambered Airfoil Active Rear Wing ---
  const wingGroup = new THREE.Group();
  wingGroup.name = 'Active_Aero_Wing';
  wingGroup.position.set(0, 0.86, -1.96);
  root.add(wingGroup);

  const wingBlade = new THREE.Mesh(createAirfoilWingGeometry(1.86), mats.carbon);
  wingBlade.position.set(0, 0.18, -0.04);
  wingBlade.castShadow = true;
  wingGroup.add(wingBlade);

  const endplateGeo = createWingEndplateGeometry();
  for (const side of [-1, 1]) {
    // Sleek angled carbon swan-neck pylon
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.16), mats.carbon);
    pylon.position.set(side * 0.42, 0.05, -0.02);
    pylon.rotation.x = -0.32;
    pylon.castShadow = true;
    wingGroup.add(pylon);

    const endplate = new THREE.Mesh(endplateGeo, mats.carbon);
    endplate.position.set(side * 0.94, 0.17, -0.04);
    endplate.castShadow = true;
    wingGroup.add(endplate);
  }

  // --- 8. Sleek Flush-Contoured LED Headlights & Full-Width Smoked Taillight Blade ---
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'LED_Lighting';
  root.add(lightsGroup);

  for (const side of [-1, 1]) {
    // Low-profile aerodynamic carbon headlamp pod nestled flush into the front fender slope
    const pod = new THREE.Group();
    pod.position.set(side * 0.54, 0.44, 1.84);
    pod.rotation.set(0.30, side * -0.34, side * 0.10);
    lightsGroup.add(pod);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.14), mats.wheelWell);
    pod.add(housing);

    // Twin optical projector LEDs
    for (const ox of [-0.055, 0.045]) {
      const proj = new THREE.Mesh(new THREE.SphereGeometry(0.022, 16, 12), mats.headlight);
      proj.position.set(ox, 0.005, 0.062);
      pod.add(proj);
    }

    // Razor-thin glowing white DRL blade along upper eyebrow
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.016, 0.028), mats.headlight);
    drl.position.set(0, 0.026, 0.068);
    pod.add(drl);
  }

  // Full-width horizon LED taillight bar + central F1 rain light
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.032, 0.05), mats.taillight);
  tailBar.position.set(0, 0.68, -2.17);
  lightsGroup.add(tailBar);

  const f1RainLight = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, 0.04), mats.taillight);
  f1RainLight.position.set(0, 0.28, -2.19);
  lightsGroup.add(f1RainLight);

  // --- 9. Flush-Fit Staggered Forged Multi-Spoke Wheels with Drilled Ceramic Brakes ---
  const wheels = [];
  const wheelSpecs = [
    { name: 'Wheel_FL', x: 0.85, z: 1.36, r: 0.355, w: 0.27, left: true },
    { name: 'Wheel_FR', x: -0.85, z: 1.36, r: 0.355, w: 0.27, left: false },
    { name: 'Wheel_RL', x: 0.89, z: -1.35, r: 0.375, w: 0.32, left: true },
    { name: 'Wheel_RR', x: -0.89, z: -1.35, r: 0.375, w: 0.32, left: false },
  ];

  for (const spec of wheelSpecs) {
    const w = buildWheel(spec.r, spec.w, spec.left, mats);
    w.name = spec.name;
    w.position.set(spec.x, spec.r, spec.z);
    root.add(w);
    wheels.push(w);
  }

  let inspectProgress = 0;

  return {
    root,
    brand: 'AIRSPEC',
    modelLine: 'V12 APEX.',
    price: '$ 1 480 000,00',
    name: 'AIRSPEC V12 APEX',
    subtitle: 'Bespoke Lofted Hypercar • Animated Doors, V12 & Active Aero',
    setPaint(paint) {
      mats.paint.color.setHex(paint.hex);
      mats.paint.metalness = paint.metalness;
      mats.paint.roughness = paint.roughness;
      mats.paint.clearcoat = paint.clearcoat;
    },
    setWheelFinish(wheel) {
      mats.rimAlloy.color.setHex(wheel.hex);
      mats.rimAlloy.metalness = wheel.metalness;
      mats.rimAlloy.roughness = wheel.roughness;
      if (wheel.caliperHex) {
        mats.caliper.color.setHex(wheel.caliperHex);
      }
    },
    setLights(on, isNeon = false) {
      const boost = isNeon ? 1.55 : 1.0;
      mats.headlight.emissiveIntensity = on ? 3.4 * boost : 0.08;
      mats.taillight.emissiveIntensity = on ? 3.6 * boost : 0.12;
      mats.telemetryGlow.emissiveIntensity = on ? 1.8 * boost : 0.15;
    },
    update(dt, { explodeTarget = 0, spinning }) {
      const target = THREE.MathUtils.clamp(explodeTarget, 0, 1);
      inspectProgress += (target - inspectProgress) * Math.min(1, dt * 7.5);

      // Dihedral doors swing gracefully UP & outward around front A-pillar hinge
      leftDoorPivot.rotation.x = inspectProgress * 0.72;
      leftDoorPivot.rotation.z = inspectProgress * 0.44;
      leftDoorPivot.rotation.y = inspectProgress * 0.24;

      rightDoorPivot.rotation.x = inspectProgress * 0.72;
      rightDoorPivot.rotation.z = -inspectProgress * 0.44;
      rightDoorPivot.rotation.y = -inspectProgress * 0.24;

      // Rear louvered V12 engine bay cover lifts smoothly
      engineCoverPivot.rotation.x = -inspectProgress * 0.92;

      // Active swan-neck rear airfoil elevates and tilts into air-brake angle
      wingGroup.position.y = 0.86 + inspectProgress * 0.26;
      wingGroup.position.z = -1.96 - inspectProgress * 0.10;
      wingBlade.rotation.x = inspectProgress * 0.28;

      if (spinning) {
        for (const w of wheels) {
          w.userData.spinGroup.rotation.x += dt * 1.1;
        }
      }
    },
  };
}

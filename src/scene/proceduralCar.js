import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Bespoke sculpted mid-engine hypercar: "AERO V12 APEX"
 * Smooth Class-A beveled profiles with welded vertex normals, flush wheel fitment,
 * dark wheel-well liners, authentic upward-swinging dihedral doors, opening louvered
 * V12 engine bay, active rear wing, detailed cockpit interior, and signature LED lighting.
 */

function createTireGeometry(radius, width) {
  const halfW = width / 2;
  const innerR = radius * 0.66;
  const shoulder = radius * 0.96;
  const profile = [
    new THREE.Vector2(innerR, -halfW * 0.88),
    new THREE.Vector2(radius * 0.78, -halfW),
    new THREE.Vector2(shoulder, -halfW * 0.96),
    new THREE.Vector2(radius, -halfW * 0.78),
    new THREE.Vector2(radius, halfW * 0.78),
    new THREE.Vector2(shoulder, halfW * 0.96),
    new THREE.Vector2(radius * 0.78, halfW),
    new THREE.Vector2(innerR, halfW * 0.88),
  ];
  const geo = new THREE.LatheGeometry(profile, 44);
  geo.rotateZ(Math.PI / 2);
  return geo;
}

function createBodyProfileShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.12, 0.24);
  s.lineTo(-2.18, 0.56);
  s.bezierCurveTo(-2.20, 0.78, -2.02, 0.86, -1.72, 0.89);
  s.bezierCurveTo(-1.32, 0.95, -0.92, 1.04, -0.52, 1.09);
  s.bezierCurveTo(-0.16, 1.12, 0.16, 1.10, 0.44, 1.00);
  s.bezierCurveTo(0.84, 0.86, 1.16, 0.70, 1.48, 0.61);
  s.bezierCurveTo(1.82, 0.52, 2.08, 0.42, 2.22, 0.28);
  s.bezierCurveTo(2.24, 0.22, 2.18, 0.18, 2.02, 0.18);
  s.lineTo(1.78, 0.18);
  s.absarc(1.36, 0.35, 0.40, Math.PI * 0.10, Math.PI * 0.90, false);
  s.lineTo(0.95, 0.18);
  s.lineTo(-0.92, 0.18);
  s.absarc(-1.35, 0.37, 0.42, Math.PI * 0.10, Math.PI * 0.90, false);
  s.lineTo(-1.80, 0.20);
  s.closePath();
  return s;
}

function createFenderHaunchShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.08, 0.24);
  s.bezierCurveTo(-2.16, 0.66, -1.86, 0.86, -1.32, 0.86);
  s.bezierCurveTo(-0.88, 0.85, -0.60, 0.71, -0.14, 0.69);
  s.bezierCurveTo(0.42, 0.68, 0.84, 0.76, 1.36, 0.75);
  s.bezierCurveTo(1.78, 0.73, 2.04, 0.50, 2.12, 0.26);
  s.lineTo(1.78, 0.19);
  s.absarc(1.36, 0.35, 0.41, Math.PI * 0.08, Math.PI * 0.92, false);
  s.lineTo(0.93, 0.19);
  s.lineTo(-0.91, 0.19);
  s.absarc(-1.35, 0.37, 0.43, Math.PI * 0.08, Math.PI * 0.92, false);
  s.lineTo(-1.80, 0.21);
  s.closePath();
  return s;
}

function createCanopyShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.86, 0.76);
  s.bezierCurveTo(-0.52, 1.06, -0.16, 1.13, 0.20, 1.11);
  s.bezierCurveTo(0.58, 1.08, 0.94, 0.85, 1.28, 0.64);
  s.lineTo(-0.86, 0.76);
  return s;
}

function createDoorShape() {
  const s = new THREE.Shape();
  s.moveTo(-0.74, 0.26);
  s.lineTo(0.76, 0.26);
  s.bezierCurveTo(0.80, 0.44, 0.74, 0.63, 0.62, 0.68);
  s.bezierCurveTo(0.20, 0.67, -0.24, 0.68, -0.70, 0.74);
  s.bezierCurveTo(-0.80, 0.58, -0.79, 0.40, -0.74, 0.26);
  return s;
}

function makeSmoothExtrudedMesh(shape, depth, bevel, material) {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel.thickness,
    bevelSize: bevel.size,
    bevelSegments: bevel.segments || 14,
    curveSegments: 48,
  });
  raw.translate(0, 0, -depth / 2);
  raw.rotateY(-Math.PI / 2);

  // Weld duplicate vertices so computeVertexNormals produces smooth Class-A automotive reflections
  const smoothGeo = mergeVertices(raw, 1e-3);
  raw.dispose();
  smoothGeo.computeVertexNormals();

  const mesh = new THREE.Mesh(smoothGeo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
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
  const rimR = radius * 0.68;

  const barrelGeo = new THREE.CylinderGeometry(rimR, rimR, width * 0.86, 36, 1, true);
  barrelGeo.rotateZ(Math.PI / 2);
  const barrel = new THREE.Mesh(barrelGeo, mats.rimDark);
  spinGroup.add(barrel);

  const lipGeo = new THREE.TorusGeometry(rimR * 0.99, 0.015, 12, 40);
  lipGeo.rotateY(Math.PI / 2);
  const lip = new THREE.Mesh(lipGeo, mats.rimAlloy);
  lip.position.x = sideSign * (width * 0.43);
  spinGroup.add(lip);

  const hubGeo = new THREE.CylinderGeometry(0.072, 0.082, width * 0.35, 24);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, mats.rimAlloy);
  hub.position.x = sideSign * (width * 0.16);
  spinGroup.add(hub);

  const lockNutGeo = new THREE.CylinderGeometry(0.034, 0.04, 0.045, 6);
  lockNutGeo.rotateZ(Math.PI / 2);
  const lockNut = new THREE.Mesh(lockNutGeo, mats.caliper);
  lockNut.position.x = sideSign * (width * 0.34);
  spinGroup.add(lockNut);

  const spokeLen = rimR * 0.88;
  const spokeGeo = new THREE.BoxGeometry(0.024, spokeLen, 0.02);
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const spread of [-0.14, 0.14]) {
      const spoke = new THREE.Mesh(spokeGeo, mats.rimAlloy);
      const a = baseAngle + spread;
      const midR = spokeLen * 0.5;
      spoke.position.set(
        sideSign * (width * 0.27),
        Math.cos(a) * midR,
        Math.sin(a) * midR
      );
      spoke.rotation.x = a;
      spoke.rotation.z = sideSign * 0.16;
      spoke.castShadow = true;
      spinGroup.add(spoke);
    }
  }

  const rotorGeo = new THREE.CylinderGeometry(rimR * 0.78, rimR * 0.78, 0.025, 32);
  rotorGeo.rotateZ(Math.PI / 2);
  const rotor = new THREE.Mesh(rotorGeo, mats.rotor);
  rotor.position.x = sideSign * (width * 0.04);
  spinGroup.add(rotor);

  const caliperGeo = new THREE.BoxGeometry(0.072, rimR * 0.48, 0.115);
  const caliper = new THREE.Mesh(caliperGeo, mats.caliper);
  caliper.position.set(sideSign * (width * 0.08), rimR * 0.25, -rimR * 0.45);
  caliper.rotation.x = 0.45;
  assembly.add(caliper);

  assembly.userData.spinGroup = spinGroup;
  return assembly;
}

export function createProceduralCar() {
  const root = new THREE.Group();
  root.name = 'AIRSPEC_V12_APEX';

  const mats = {
    paint: new THREE.MeshPhysicalMaterial({
      color: 0xd4001a,
      metalness: 0.55,
      roughness: 0.16,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.3,
    }),
    carbon: new THREE.MeshPhysicalMaterial({
      color: 0x151820,
      metalness: 0.35,
      roughness: 0.32,
      clearcoat: 0.65,
      clearcoatRoughness: 0.16,
    }),
    wheelWell: new THREE.MeshStandardMaterial({
      color: 0x090b0f,
      roughness: 0.92,
      metalness: 0.05,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x05080f,
      metalness: 0.22,
      roughness: 0.04,
      transparent: true,
      opacity: 0.9,
      ior: 1.5,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
    interior: new THREE.MeshStandardMaterial({
      color: 0x181b22,
      roughness: 0.8,
      metalness: 0.1,
    }),
    accentTrim: new THREE.MeshStandardMaterial({
      color: 0xd4001a,
      roughness: 0.42,
      metalness: 0.25,
    }),
    metal: new THREE.MeshStandardMaterial({
      color: 0xc2cbd8,
      metalness: 0.92,
      roughness: 0.18,
    }),
    titanium: new THREE.MeshStandardMaterial({
      color: 0x8ea2c8,
      metalness: 0.94,
      roughness: 0.22,
    }),
    tire: new THREE.MeshStandardMaterial({
      color: 0x14161b,
      roughness: 0.84,
      metalness: 0.05,
    }),
    rimAlloy: new THREE.MeshStandardMaterial({
      color: 0xdbe2ed,
      metalness: 0.92,
      roughness: 0.15,
    }),
    rimDark: new THREE.MeshStandardMaterial({
      color: 0x20242e,
      metalness: 0.76,
      roughness: 0.32,
    }),
    rotor: new THREE.MeshStandardMaterial({
      color: 0x7c8491,
      metalness: 0.85,
      roughness: 0.35,
    }),
    caliper: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.45,
      roughness: 0.24,
    }),
    headlight: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xe0f2fe,
      emissiveIntensity: 3.2,
      roughness: 0.1,
    }),
    taillight: new THREE.MeshStandardMaterial({
      color: 0xff1e38,
      emissive: 0xff102a,
      emissiveIntensity: 3.4,
      roughness: 0.15,
    }),
    telemetryGlow: new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  };

  // --- 1. Main Sculpted Monocoque Body ---
  const bodyGroup = new THREE.Group();
  bodyGroup.name = 'Chassis_Body';
  root.add(bodyGroup);

  const centerBody = makeSmoothExtrudedMesh(
    createBodyProfileShape(),
    1.18,
    { thickness: 0.14, size: 0.09, segments: 14 },
    mats.paint
  );
  bodyGroup.add(centerBody);

  // Dark inner wheel-well tub / bulkhead so there's zero see-through gap behind wheels
  const innerTub = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 3.82), mats.wheelWell);
  innerTub.position.set(0, 0.42, 0.0);
  bodyGroup.add(innerTub);

  // Wide muscular left & right fender haunches
  const fenderShape = createFenderHaunchShape();
  for (const side of [-1, 1]) {
    const haunch = makeSmoothExtrudedMesh(
      fenderShape,
      0.38,
      { thickness: 0.12, size: 0.08, segments: 14 },
      mats.paint
    );
    haunch.position.x = side * 0.76;
    bodyGroup.add(haunch);

    // Recessed carbon side air-intake scoop
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.68), mats.carbon);
    intake.position.set(side * 0.90, 0.48, -0.58);
    intake.rotation.y = side * -0.12;
    intake.castShadow = true;
    bodyGroup.add(intake);
  }

  // Front recessed carbon intake grille
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.18, 0.12), mats.carbon);
  frontGrille.position.set(0, 0.26, 2.18);
  bodyGroup.add(frontGrille);

  // --- 2. Carbon Fiber Lower Aero Kit ---
  const aeroGroup = new THREE.Group();
  aeroGroup.name = 'Aero_Package';
  root.add(aeroGroup);

  const floorTray = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.05, 4.24), mats.carbon);
  floorTray.position.set(0, 0.16, 0.02);
  floorTray.castShadow = true;
  aeroGroup.add(floorTray);

  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.042, 0.54), mats.carbon);
  splitter.position.set(0, 0.15, 2.04);
  splitter.castShadow = true;
  aeroGroup.add(splitter);

  for (const side of [-1, 1]) {
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.13, 0.36), mats.carbon);
    canard.position.set(side * 0.99, 0.20, 2.00);
    canard.rotation.z = side * -0.18;
    aeroGroup.add(canard);

    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.052, 1.92), mats.carbon);
    skirt.position.set(side * 0.98, 0.158, 0.0);
    skirt.castShadow = true;
    aeroGroup.add(skirt);
  }

  const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.18, 0.42), mats.carbon);
  diffuserBase.position.set(0, 0.23, -2.06);
  diffuserBase.rotation.x = 0.22;
  aeroGroup.add(diffuserBase);

  for (const x of [-0.66, -0.33, 0, 0.33, 0.66]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.22, 0.46), mats.carbon);
    fin.position.set(x, 0.22, -2.08);
    aeroGroup.add(fin);
  }

  // Quad titanium exhaust tips
  const exhaustGeo = new THREE.CylinderGeometry(0.052, 0.056, 0.24, 24, 1, true);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const x of [-0.26, -0.13, 0.13, 0.26]) {
    const tip = new THREE.Mesh(exhaustGeo, mats.titanium);
    tip.position.set(x, 0.35, -2.18);
    aeroGroup.add(tip);
  }

  // --- 3. Teardrop Smoked Glass Canopy (seated flush with monocoque) ---
  const canopyGroup = new THREE.Group();
  canopyGroup.name = 'Glass_Canopy';
  root.add(canopyGroup);

  const canopy = makeSmoothExtrudedMesh(
    createCanopyShape(),
    1.24,
    { thickness: 0.12, size: 0.055, segments: 12 },
    mats.glass
  );
  canopy.position.y = 0.015;
  canopyGroup.add(canopy);

  const roofFin = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.075, 0.84), mats.carbon);
  roofFin.position.set(0, 1.12, -0.58);
  canopyGroup.add(roofFin);

  // --- 4. Detailed Cockpit Interior ---
  const interiorGroup = new THREE.Group();
  interiorGroup.name = 'Cockpit_Interior';
  root.add(interiorGroup);

  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.26, 1.48), mats.interior);
  tub.position.set(0, 0.34, 0.18);
  interiorGroup.add(tub);

  for (const side of [-0.32, 0.32]) {
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.46), mats.interior);
    seatBase.position.set(side, 0.46, 0.14);
    interiorGroup.add(seatBase);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.54, 0.09), mats.interior);
    seatBack.position.set(side, 0.71, -0.08);
    seatBack.rotation.x = -0.26;
    interiorGroup.add(seatBack);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.08), mats.accentTrim);
    headrest.position.set(side, 0.94, -0.15);
    headrest.rotation.x = -0.2;
    interiorGroup.add(headrest);
  }

  const consoleBridge = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 1.15), mats.carbon);
  consoleBridge.position.set(0, 0.54, 0.25);
  interiorGroup.add(consoleBridge);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.18, 0.34), mats.carbon);
  dash.position.set(0, 0.73, 0.74);
  interiorGroup.add(dash);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.11), mats.telemetryGlow);
  screen.position.set(0.32, 0.77, 0.565);
  screen.rotation.y = Math.PI;
  interiorGroup.add(screen);

  const steeringWheel = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 12, 28), mats.carbon);
  steeringWheel.position.set(0.32, 0.73, 0.50);
  steeringWheel.rotation.x = -0.28;
  interiorGroup.add(steeringWheel);

  // --- 5. Authentic Upward-Swinging Dihedral / Butterfly Doors ---
  const doorShape = createDoorShape();

  const leftDoorPivot = new THREE.Group();
  leftDoorPivot.name = 'Door_Left';
  leftDoorPivot.position.set(0.92, 0.64, 0.74);
  root.add(leftDoorPivot);

  const leftDoorMesh = makeSmoothExtrudedMesh(
    doorShape,
    0.08,
    { thickness: 0.035, size: 0.025, segments: 10 },
    mats.paint
  );
  leftDoorMesh.position.set(0.06, -0.64, -0.74);
  leftDoorPivot.add(leftDoorMesh);

  // Left door upper carbon blade & aero mirror
  const mirrorStemL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.055), mats.carbon);
  mirrorStemL.position.set(0.14, 0.12, -0.16);
  leftDoorPivot.add(mirrorStemL);
  const mirrorCapL = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.11), mats.paint);
  mirrorCapL.position.set(0.21, 0.15, -0.18);
  leftDoorPivot.add(mirrorCapL);

  const rightDoorPivot = new THREE.Group();
  rightDoorPivot.name = 'Door_Right';
  rightDoorPivot.position.set(-0.92, 0.64, 0.74);
  root.add(rightDoorPivot);

  const rightDoorMesh = makeSmoothExtrudedMesh(
    doorShape,
    0.08,
    { thickness: 0.035, size: 0.025, segments: 10 },
    mats.paint
  );
  rightDoorMesh.position.set(-0.06, -0.64, -0.74);
  rightDoorPivot.add(rightDoorMesh);

  const mirrorStemR = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.055), mats.carbon);
  mirrorStemR.position.set(-0.14, 0.12, -0.16);
  rightDoorPivot.add(mirrorStemR);
  const mirrorCapR = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.11), mats.paint);
  mirrorCapR.position.set(-0.21, 0.15, -0.18);
  rightDoorPivot.add(mirrorCapR);

  // --- 6. Mid-Engine Twin-Turbo V12 & Animated Rear Decklid ---
  const engineGroup = new THREE.Group();
  engineGroup.name = 'V12_Engine_Bay';
  engineGroup.position.set(0, 0.56, -1.16);
  root.add(engineGroup);

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.92), mats.rimDark);
  engineGroup.add(engineBlock);

  for (const side of [-1, 1]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.84), mats.accentTrim);
    bank.position.set(side * 0.24, 0.18, 0);
    bank.rotation.z = side * -0.42;
    engineGroup.add(bank);

    for (let i = 0; i < 6; i++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.15, 12), mats.metal);
      runner.position.set(side * 0.14, 0.24, -0.32 + i * 0.128);
      runner.rotation.z = side * 0.35;
      engineGroup.add(runner);
    }

    const turbo = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.036, 12, 24), mats.titanium);
    turbo.position.set(side * 0.26, 0.16, -0.44);
    turbo.rotation.y = Math.PI / 2;
    engineGroup.add(turbo);
  }

  for (const rot of [0.55, -0.55]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.92), mats.carbon);
    brace.position.set(0, 0.32, 0);
    brace.rotation.y = rot;
    engineGroup.add(brace);
  }

  const engineCoverPivot = new THREE.Group();
  engineCoverPivot.name = 'Engine_Decklid';
  engineCoverPivot.position.set(0, 1.02, -0.68);
  root.add(engineCoverPivot);

  const coverFrame = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.04, 1.18), mats.carbon);
  coverFrame.position.set(0, -0.09, -0.56);
  coverFrame.rotation.x = 0.14;
  coverFrame.castShadow = true;
  engineCoverPivot.add(coverFrame);

  for (let i = 0; i < 5; i++) {
    const louver = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.022, 0.12), mats.glass);
    louver.position.set(0, -0.04 - i * 0.025, -0.22 - i * 0.19);
    louver.rotation.x = 0.32;
    engineCoverPivot.add(louver);
  }

  // --- 7. Active Hydraulic Rear Aero Wing ---
  const wingGroup = new THREE.Group();
  wingGroup.name = 'Active_Aero_Wing';
  wingGroup.position.set(0, 0.90, -1.96);
  root.add(wingGroup);

  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(1.90, 0.042, 0.34), mats.carbon);
  wingBlade.position.set(0, 0.14, -0.06);
  wingBlade.rotation.x = 0.08;
  wingBlade.castShadow = true;
  wingGroup.add(wingBlade);

  for (const side of [-1, 1]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.18), mats.carbon);
    pylon.position.set(side * 0.44, 0.02, -0.02);
    pylon.rotation.x = -0.25;
    wingGroup.add(pylon);

    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.2, 0.42), mats.paint);
    endplate.position.set(side * 0.96, 0.13, -0.06);
    wingGroup.add(endplate);
  }

  // --- 8. Signature LED Headlights & Full-Width Taillight Bar ---
  const lightsGroup = new THREE.Group();
  lightsGroup.name = 'LED_Lighting';
  root.add(lightsGroup);

  for (const side of [-1, 1]) {
    const drlUpper = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.032, 0.075), mats.headlight);
    drlUpper.position.set(side * 0.70, 0.54, 2.02);
    drlUpper.rotation.y = side * -0.36;
    drlUpper.rotation.z = side * 0.14;
    lightsGroup.add(drlUpper);

    const drlLower = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.028, 0.075), mats.headlight);
    drlLower.position.set(side * 0.80, 0.47, 2.06);
    drlLower.rotation.y = side * -0.44;
    drlLower.rotation.z = side * -0.2;
    lightsGroup.add(drlLower);
  }

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.04, 0.06), mats.taillight);
  tailBar.position.set(0, 0.72, -2.18);
  lightsGroup.add(tailBar);

  for (const side of [-1, 1]) {
    const tailHook = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.08), mats.taillight);
    tailHook.position.set(side * 0.87, 0.66, -2.16);
    tailHook.rotation.z = side * 0.2;
    lightsGroup.add(tailHook);
  }

  // --- 9. Flush-Fit Staggered Forged Multi-Spoke Wheels ---
  const wheels = [];
  const wheelSpecs = [
    { name: 'Wheel_FL', x: 0.85, z: 1.36, r: 0.355, w: 0.27, left: true },
    { name: 'Wheel_FR', x: -0.85, z: 1.36, r: 0.355, w: 0.27, left: false },
    { name: 'Wheel_RL', x: 0.88, z: -1.35, r: 0.375, w: 0.32, left: true },
    { name: 'Wheel_RR', x: -0.88, z: -1.35, r: 0.375, w: 0.32, left: false },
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
    subtitle: 'Bespoke Procedural Hypercar • Animated Doors, V12 & Active Aero',
    setPaint(paint) {
      mats.paint.color.setHex(paint.hex);
      mats.paint.metalness = paint.metalness;
      mats.paint.roughness = paint.roughness;
      mats.paint.clearcoat = paint.clearcoat;
      mats.accentTrim.color.setHex(paint.hex);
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
      mats.headlight.emissiveIntensity = on ? 3.2 * boost : 0.08;
      mats.taillight.emissiveIntensity = on ? 3.4 * boost : 0.12;
      mats.telemetryGlow.emissiveIntensity = on ? 1.8 * boost : 0.15;
    },
    update(dt, { explodeTarget = 0, spinning }) {
      const target = THREE.MathUtils.clamp(explodeTarget, 0, 1);
      inspectProgress += (target - inspectProgress) * Math.min(1, dt * 7.5);

      // Dihedral doors swing UP (+X pitches rear -Z upward!) and OUTWARD around front hinge
      leftDoorPivot.rotation.x = inspectProgress * 0.72;
      leftDoorPivot.rotation.z = inspectProgress * 0.42;
      leftDoorPivot.rotation.y = inspectProgress * 0.22;

      rightDoorPivot.rotation.x = inspectProgress * 0.72;
      rightDoorPivot.rotation.z = -inspectProgress * 0.42;
      rightDoorPivot.rotation.y = -inspectProgress * 0.22;

      // Rear louvered engine decklid opens upward to showcase the twin-turbo V12
      engineCoverPivot.rotation.x = -inspectProgress * 0.92;

      // Active rear hydraulic wing rises and tilts into high-downforce inspection angle
      wingGroup.position.y = 0.90 + inspectProgress * 0.28;
      wingGroup.position.z = -1.96 - inspectProgress * 0.12;
      wingBlade.rotation.x = 0.08 + inspectProgress * 0.28;

      if (spinning) {
        for (const w of wheels) {
          w.userData.spinGroup.rotation.x += dt * 1.1;
        }
      }
    },
  };
}

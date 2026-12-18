import * as THREE from 'three';

/**
 * Procedural high-frequency automotive PBR textures (zero external image downloads):
 * - Diagonal twill carbon fiber weave (albedo + bump)
 * - Cross-drilled brushed carbon-ceramic brake rotor
 * - Subtle metallic clearcoat paint micro-flake normal/bump map
 * - Performance tire tread bump map
 */

export function createCarbonFiberTextures() {
  const size = 128;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d');

  ctx.fillStyle = '#14171d';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#606060';
  bCtx.fillRect(0, 0, size, size);

  const cell = 8;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const diag = ((x / cell + y / cell) % 4 + 4) % 4;
      const bright = diag < 2;

      const grad = ctx.createLinearGradient(x, y, x + cell, y + cell);
      if (bright) {
        grad.addColorStop(0, '#2a303c');
        grad.addColorStop(0.5, '#1d212b');
        grad.addColorStop(1, '#12151b');
      } else {
        grad.addColorStop(0, '#101318');
        grad.addColorStop(0.5, '#1b2029');
        grad.addColorStop(1, '#262c37');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell - 0.5, cell - 0.5);

      bCtx.fillStyle = bright ? '#c8c8c8' : '#404040';
      bCtx.fillRect(x, y, cell - 1, cell - 1);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 14);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(14, 14);
  bumpMap.anisotropy = 8;

  return { map, bumpMap };
}

export function createBrakeRotorTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#4e5561';
  ctx.fillRect(0, 0, size, size);

  // Concentric brushed metallic wear rings
  for (let r = 36; r < 122; r += 2) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 4 === 0 ? 'rgba(215, 224, 236, 0.32)' : 'rgba(40, 46, 56, 0.25)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // Dark inner bell hat
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.fillStyle = '#242933';
  ctx.fill();

  // Cross-drilled ventilation holes in curved motorsport pattern
  ctx.fillStyle = '#11141a';
  const spokes = 16;
  for (let i = 0; i < spokes; i++) {
    const baseAngle = (i / spokes) * Math.PI * 2;
    for (let h = 0; h < 3; h++) {
      const r = 58 + h * 20;
      const a = baseAngle + h * 0.085;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function createMetallicFlakeNormalMap() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  // Deterministic pseudo-random metallic paint micro-flakes
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < data.length; i += 4) {
    const nx = (rand() - 0.5) * 28;
    const ny = (rand() - 0.5) * 28;
    data[i] = 128 + nx;
    data[i + 1] = 128 + ny;
    data[i + 2] = 255;
    data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

export function createTireTreadBumpMap() {
  const w = 128;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#909090';
  ctx.fillRect(0, 0, w, h);

  // 3 longitudinal water channels
  ctx.fillStyle = '#252525';
  ctx.fillRect(34, 0, 7, h);
  ctx.fillRect(60, 0, 8, h);
  ctx.fillRect(87, 0, 7, h);

  // Diagonal performance shoulder sipes
  ctx.strokeStyle = '#303030';
  ctx.lineWidth = 3;
  for (let y = -16; y < h + 16; y += 16) {
    ctx.beginPath();
    ctx.moveTo(4, y);
    ctx.lineTo(32, y + 10);
    ctx.moveTo(124, y);
    ctx.lineTo(96, y + 10);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 10);
  return tex;
}

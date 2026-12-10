import * as THREE from 'three';

export interface KomElShoqafaTextureSet {
  readonly limestoneWall: THREE.CanvasTexture;
  readonly limestoneNormal: THREE.CanvasTexture;
  readonly limestoneRoughness: THREE.CanvasTexture;
  readonly limestoneFloor: THREE.CanvasTexture;
  readonly floorNormal: THREE.CanvasTexture;
  readonly roughCeiling: THREE.CanvasTexture;
  readonly ceilingNormal: THREE.CanvasTexture;
  readonly pillarFluted: THREE.CanvasTexture;
  readonly lintelRelief: THREE.CanvasTexture;
  readonly lintelNormal: THREE.CanvasTexture;
  readonly serpentRelief: THREE.CanvasTexture;
  readonly sarcophagusFront: THREE.CanvasTexture;
  readonly sarcophagusNormal: THREE.CanvasTexture;
  readonly dustSprite: THREE.CanvasTexture;
  dispose(): void;
}

function noise2d(x: number, y: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function smoothNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = noise2d(ix, iy);
  const b = noise2d(ix + 1, iy);
  const c = noise2d(ix, iy + 1);
  const d = noise2d(ix + 1, iy + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

function fbm(x: number, y: number): number {
  return (
    smoothNoise(x * 0.03, y * 0.03) * 0.5 +
    smoothNoise(x * 0.09, y * 0.09) * 0.28 +
    smoothNoise(x * 0.24, y * 0.24) * 0.14 +
    noise2d(x, y) * 0.08
  );
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas context unavailable for procedural textures');
  }
  return [canvas, ctx];
}

function applyBedrockGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  baseR: number,
  baseG: number,
  baseB: number,
  variance: number,
  grayscale = false,
  stratify = false,
): void {
  const img = ctx.createImageData(width, height);
  const data = img.data;
  for (let y = 0; y < height; y++) {
    const strata = stratify ? Math.sin(y * 0.07) * 9 + Math.sin(y * 0.19) * 4 : 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const delta = (fbm(x, y) - 0.5) * variance + strata;
      if (grayscale) {
        const v = Math.max(0, Math.min(255, baseR + delta));
        data[idx] = v;
        data[idx + 1] = v;
        data[idx + 2] = v;
      } else {
        data[idx] = Math.max(0, Math.min(255, baseR + delta));
        data[idx + 1] = Math.max(0, Math.min(255, baseG + delta * 0.87));
        data[idx + 2] = Math.max(0, Math.min(255, baseB + delta * 0.66));
      }
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

function heightCanvasToNormalTex(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [normCanvas, normCtx] = makeCanvas(w, h);
  const dstImg = normCtx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x: number, y: number): number => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x + 1, y) - sample(x - 1, y)) * strength;
      const dy = (sample(x, y + 1) - sample(x, y - 1)) * strength;
      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.hypot(nx, ny, nz);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((nx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((ny / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((nz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  normCtx.putImageData(dstImg, 0, 0);
  return asDataTex(normCanvas, repeatX, repeatY);
}

function asColorTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function asDataTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 8;
  if (repeatX > 1 || repeatY > 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  return tex;
}

function createLimestoneTrio(): [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 186, 159, 118, 56, false, true);
  applyBedrockGrain(ctxHgt, size, size, 145, 145, 145, 96, true, true);
  applyBedrockGrain(ctxRgh, size, size, 212, 212, 212, 48, true, false);

  for (let i = 0; i < 240; i++) {
    const cx = noise2d(i, 5) * size;
    const cy = noise2d(9, i) * size;
    const len = 10 + noise2d(i, i) * 16;
    ctxCol.strokeStyle = 'rgba(78, 60, 38, 0.16)';
    ctxCol.lineWidth = 1.5;
    ctxCol.beginPath();
    ctxCol.moveTo(cx, cy);
    ctxCol.lineTo(cx + len, cy + len * 0.45);
    ctxCol.stroke();

    ctxHgt.strokeStyle = 'rgb(82, 82, 82)';
    ctxHgt.lineWidth = 1.5;
    ctxHgt.beginPath();
    ctxHgt.moveTo(cx, cy);
    ctxHgt.lineTo(cx + len, cy + len * 0.45);
    ctxHgt.stroke();
  }

  for (let y = 0; y < size; y += 128) {
    ctxCol.strokeStyle = 'rgba(60, 46, 28, 0.45)';
    ctxCol.lineWidth = 3;
    ctxCol.beginPath();
    ctxCol.moveTo(0, y);
    ctxCol.lineTo(size, y);
    ctxCol.stroke();

    ctxHgt.strokeStyle = 'rgb(30, 30, 30)';
    ctxHgt.lineWidth = 4;
    ctxHgt.beginPath();
    ctxHgt.moveTo(0, y);
    ctxHgt.lineTo(size, y);
    ctxHgt.stroke();

    const offset = ((y / 128) % 2) * 128;
    for (let x = offset; x < size; x += 256) {
      ctxCol.beginPath();
      ctxCol.moveTo(x, y);
      ctxCol.lineTo(x, y + 128);
      ctxCol.stroke();

      ctxHgt.beginPath();
      ctxHgt.moveTo(x, y);
      ctxHgt.lineTo(x, y + 128);
      ctxHgt.stroke();
    }
  }

  for (let i = 0; i < 90; i++) {
    const px = noise2d(i, 17) * size;
    const py = noise2d(23, i) * size;
    const rx = 3 + noise2d(i, 31) * 10;
    const ry = 2 + noise2d(37, i) * 5;
    ctxCol.fillStyle = i % 4 === 0 ? 'rgba(218, 202, 174, 0.14)' : 'rgba(66, 50, 32, 0.22)';
    ctxCol.beginPath();
    ctxCol.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxCol.fill();

    ctxHgt.fillStyle = 'rgb(48, 48, 48)';
    ctxHgt.beginPath();
    ctxHgt.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxHgt.fill();
  }

  return [
    asColorTex(cCol),
    heightCanvasToNormalTex(cHgt, 2.8),
    asDataTex(cRgh),
  ];
}

function createCeilingPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(512, 512);
  const [cHgt, ctxHgt] = makeCanvas(512, 512);
  applyBedrockGrain(ctxCol, 512, 512, 122, 100, 72, 68, false, true);
  applyBedrockGrain(ctxHgt, 512, 512, 128, 128, 128, 140, true, true);
  return [
    asColorTex(cCol, 6, 6),
    heightCanvasToNormalTex(cHgt, 3.4, 6, 6),
  ];
}

function createFloorPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(512, 512);
  const [cHgt, ctxHgt] = makeCanvas(512, 512);
  applyBedrockGrain(ctxCol, 512, 512, 152, 127, 92, 48, false, false);
  applyBedrockGrain(ctxHgt, 512, 512, 150, 150, 150, 75, true, false);

  ctxCol.strokeStyle = 'rgba(58, 44, 28, 0.36)';
  ctxCol.lineWidth = 3;
  ctxHgt.strokeStyle = 'rgb(35, 35, 35)';
  ctxHgt.lineWidth = 4;

  for (let i = 0; i < 512; i += 128) {
    for (const ctx of [ctxCol, ctxHgt]) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
    }
  }
  return [
    asColorTex(cCol, 6, 6),
    heightCanvasToNormalTex(cHgt, 2.4, 6, 6),
  ];
}

function createDustSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, 'rgba(235, 220, 196, 0.75)');
  grad.addColorStop(0.45, 'rgba(215, 195, 165, 0.25)');
  grad.addColorStop(1, 'rgba(215, 195, 165, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return asColorTex(canvas);
}

function createPillarFlutedTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  applyBedrockGrain(ctx, 256, 256, 180, 153, 114, 40);
  for (let x = 8; x < 256; x += 16) {
    ctx.fillStyle = 'rgba(66, 51, 32, 0.28)';
    ctx.fillRect(x, 0, 6, 256);
  }
  return asColorTex(canvas);
}

function createLintelPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(512, 128);
  const [cHgt, ctxHgt] = makeCanvas(512, 128);
  applyBedrockGrain(ctxCol, 512, 128, 188, 162, 122, 36);
  applyBedrockGrain(ctxHgt, 512, 128, 120, 120, 120, 42, true);

  for (const [ctx, color] of [
    [ctxCol, 'rgba(90, 68, 42, 0.65)'] as const,
    [ctxHgt, 'rgb(235, 235, 235)'] as const,
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(256, 46, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    for (const dir of [-1, 1]) {
      for (let f = 0; f < 3; f++) {
        ctx.beginPath();
        ctx.moveTo(256 + dir * 20, 40 + f * 7);
        ctx.quadraticCurveTo(
          256 + dir * 95,
          26 + f * 10,
          256 + dir * (175 - f * 20),
          46 + f * 8,
        );
        ctx.stroke();
      }
    }

    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 88);
    ctx.lineTo(512, 88);
    ctx.stroke();
    for (let x = 14; x < 512; x += 24) {
      ctx.beginPath();
      ctx.ellipse(x, 108, 7, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.2)];
}

function createSerpentReliefTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  applyBedrockGrain(ctx, 128, 256, 178, 152, 114, 38);
  ctx.strokeStyle = 'rgba(72, 54, 34, 0.65)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 236);

  ctx.strokeStyle = 'rgba(88, 66, 38, 0.78)';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 224);
  ctx.bezierCurveTo(28, 190, 100, 150, 64, 116);
  ctx.bezierCurveTo(36, 86, 88, 60, 64, 42);
  ctx.stroke();

  ctx.fillStyle = 'rgba(110, 84, 50, 0.85)';
  ctx.beginPath();
  ctx.arc(64, 28, 8, 0, Math.PI * 2);
  ctx.fill();
  return asColorTex(canvas);
}

function createSarcophagusPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(256, 128);
  const [cHgt, ctxHgt] = makeCanvas(256, 128);
  applyBedrockGrain(ctxCol, 256, 128, 184, 158, 118, 36);
  applyBedrockGrain(ctxHgt, 256, 128, 120, 120, 120, 45, true);

  for (const [ctx, strokeCol, fillCol] of [
    [ctxCol, 'rgba(76, 58, 36, 0.7)', 'rgba(96, 74, 46, 0.78)'] as const,
    [ctxHgt, 'rgb(225, 225, 225)', 'rgb(245, 245, 245)'] as const,
  ]) {
    ctx.strokeStyle = strokeCol;
    ctx.lineWidth = 5;
    ctx.strokeRect(6, 6, 244, 116);

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(28, 34);
    ctx.quadraticCurveTo(84, 98, 128, 44);
    ctx.quadraticCurveTo(172, 98, 228, 34);
    ctx.stroke();

    ctx.fillStyle = fillCol;
    for (const cx of [80, 176]) {
      ctx.beginPath();
      ctx.arc(cx, 54, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

export function createKomElShoqafaTextures(): KomElShoqafaTextureSet {
  const [limestoneWall, limestoneNormal, limestoneRoughness] = createLimestoneTrio();
  const [limestoneFloor, floorNormal] = createFloorPair();
  const [roughCeiling, ceilingNormal] = createCeilingPair();
  const pillarFluted = createPillarFlutedTexture();
  const [lintelRelief, lintelNormal] = createLintelPair();
  const serpentRelief = createSerpentReliefTexture();
  const [sarcophagusFront, sarcophagusNormal] = createSarcophagusPair();
  const dustSprite = createDustSpriteTexture();

  return {
    limestoneWall,
    limestoneNormal,
    limestoneRoughness,
    limestoneFloor,
    floorNormal,
    roughCeiling,
    ceilingNormal,
    pillarFluted,
    lintelRelief,
    lintelNormal,
    serpentRelief,
    sarcophagusFront,
    sarcophagusNormal,
    dustSprite,
    dispose(): void {
      limestoneWall.dispose();
      limestoneNormal.dispose();
      limestoneRoughness.dispose();
      limestoneFloor.dispose();
      floorNormal.dispose();
      roughCeiling.dispose();
      ceilingNormal.dispose();
      pillarFluted.dispose();
      lintelRelief.dispose();
      lintelNormal.dispose();
      serpentRelief.dispose();
      sarcophagusFront.dispose();
      sarcophagusNormal.dispose();
      dustSprite.dispose();
    },
  };
}

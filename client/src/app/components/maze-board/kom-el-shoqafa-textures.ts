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
  readonly pillarCapital: THREE.CanvasTexture;
  readonly lintelRelief: THREE.CanvasTexture;
  readonly lintelNormal: THREE.CanvasTexture;
  readonly serpentRelief: THREE.CanvasTexture;
  readonly sarcophagusFront: THREE.CanvasTexture;
  readonly sarcophagusNormal: THREE.CanvasTexture;
  readonly muralProcession: THREE.CanvasTexture;
  readonly muralProcessionNormal: THREE.CanvasTexture;
  readonly muralHieroglyphs: THREE.CanvasTexture;
  readonly muralHieroglyphsNormal: THREE.CanvasTexture;
  readonly wallTopRelief: THREE.CanvasTexture;
  readonly wallTopReliefNormal: THREE.CanvasTexture;
  readonly sand: THREE.CanvasTexture;
  readonly pitRunes: THREE.CanvasTexture;
  readonly dustSprite: THREE.CanvasTexture;
  dispose(): void;
}

// Ancient Egyptian mineral pigment palette (referencing tomb frescoes & sandstone reliefs)
const EGYPT_PALETTE = {
  sandstoneR: 198,
  sandstoneG: 162,
  sandstoneB: 112,
  ochre: '#c98e38',
  gold: '#ddb14c',
  terracotta: '#9e3f27',
  carnelian: '#b94426',
  lapis: '#235270',
  turquoise: '#2d767c',
  ivory: '#eadbc0',
  linen: '#e4d6bc',
  oliveReed: '#6e7346',
  charcoal: '#211913',
  umber: '#4e3722',
  carvedShadow: 'rgba(64, 44, 24, 0.58)',
  carvedLight: 'rgba(232, 206, 162, 0.35)',
} as const;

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

function drawAshlarJoints(
  ctxCol: CanvasRenderingContext2D,
  ctxHgt: CanvasRenderingContext2D | null,
  size: number,
  rowHeight = 128,
  colStep = 256,
): void {
  ctxCol.strokeStyle = 'rgba(58, 40, 22, 0.48)';
  ctxCol.lineWidth = 3;
  if (ctxHgt) {
    ctxHgt.strokeStyle = 'rgb(34, 34, 34)';
    ctxHgt.lineWidth = 4;
  }

  for (let y = 0; y < size; y += rowHeight) {
    ctxCol.beginPath();
    ctxCol.moveTo(0, y);
    ctxCol.lineTo(size, y);
    ctxCol.stroke();

    if (ctxHgt) {
      ctxHgt.beginPath();
      ctxHgt.moveTo(0, y);
      ctxHgt.lineTo(size, y);
      ctxHgt.stroke();
    }

    const offset = ((y / rowHeight) % 2) * (colStep / 2);
    for (let x = offset; x < size; x += colStep) {
      ctxCol.beginPath();
      ctxCol.moveTo(x, y);
      ctxCol.lineTo(x, y + rowHeight);
      ctxCol.stroke();

      if (ctxHgt) {
        ctxHgt.beginPath();
        ctxHgt.moveTo(x, y);
        ctxHgt.lineTo(x, y + rowHeight);
        ctxHgt.stroke();
      }
    }
  }
}

/** Draws a single stylized Egyptian hieroglyph symbol centered at (cx, cy). */
function drawHieroglyph(
  ctx: CanvasRenderingContext2D,
  glyphIndex: number,
  cx: number,
  cy: number,
  s: number,
  color: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(1.5, s * 0.14);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const g = ((glyphIndex % 8) + 8) % 8;
  switch (g) {
    case 0: // Ankh
      ctx.beginPath();
      ctx.ellipse(0, -s * 0.38, s * 0.26, s * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.04);
      ctx.lineTo(0, s * 0.72);
      ctx.moveTo(-s * 0.42, s * 0.14);
      ctx.lineTo(s * 0.42, s * 0.14);
      ctx.stroke();
      break;
    case 1: // Eye of Horus (Wedjat)
      ctx.beginPath();
      ctx.moveTo(-s * 0.58, -s * 0.15);
      ctx.quadraticCurveTo(0, -s * 0.58, s * 0.6, -s * 0.1);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.5, s * 0.04);
      ctx.quadraticCurveTo(0, -s * 0.28, s * 0.5, s * 0.04);
      ctx.quadraticCurveTo(0, s * 0.32, -s * 0.5, s * 0.04);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, s * 0.04, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.06, s * 0.24);
      ctx.lineTo(-s * 0.12, s * 0.64);
      ctx.moveTo(s * 0.14, s * 0.22);
      ctx.quadraticCurveTo(s * 0.4, s * 0.46, s * 0.52, s * 0.62);
      ctx.stroke();
      break;
    case 2: // Scarab
      ctx.beginPath();
      ctx.ellipse(0, s * 0.05, s * 0.32, s * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -s * 0.4, s * 0.15, 0, Math.PI * 2);
      ctx.fill();
      for (const side of [-1, 1]) {
        for (const ly of [-0.22, 0.04, 0.3]) {
          ctx.beginPath();
          ctx.moveTo(side * s * 0.28, s * ly);
          ctx.lineTo(side * s * 0.58, s * (ly - 0.12));
          ctx.stroke();
        }
      }
      break;
    case 3: // Reed feather
      ctx.beginPath();
      ctx.moveTo(-s * 0.14, s * 0.66);
      ctx.lineTo(-s * 0.14, -s * 0.58);
      ctx.quadraticCurveTo(s * 0.36, -s * 0.42, s * 0.22, s * 0.18);
      ctx.lineTo(-s * 0.14, s * 0.22);
      ctx.stroke();
      break;
    case 4: // Water ripples (N)
      for (const ry of [-s * 0.24, s * 0.16]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.56, ry);
        for (let i = 0; i < 4; i++) {
          const wx = -s * 0.56 + (i + 0.5) * (s * 0.28);
          ctx.lineTo(wx, ry - s * 0.14);
          ctx.lineTo(wx + s * 0.14, ry);
        }
        ctx.stroke();
      }
      break;
    case 5: // Djed pillar
      ctx.beginPath();
      ctx.moveTo(-s * 0.16, s * 0.66);
      ctx.lineTo(-s * 0.1, -s * 0.56);
      ctx.lineTo(s * 0.1, -s * 0.56);
      ctx.lineTo(s * 0.16, s * 0.66);
      ctx.closePath();
      ctx.fill();
      for (const by of [-s * 0.48, -s * 0.28, -s * 0.08, s * 0.12]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.34, by);
        ctx.lineTo(s * 0.34, by);
        ctx.stroke();
      }
      break;
    case 6: // Sun disk with Uraeus / Hill
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -s * 0.1, s * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.48, s * 0.54);
      ctx.lineTo(s * 0.48, s * 0.54);
      ctx.stroke();
      break;
    default: // Falcon / Horus profile silhouette
      ctx.beginPath();
      ctx.arc(-s * 0.06, -s * 0.38, s * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.18, -s * 0.25);
      ctx.lineTo(s * 0.32, s * 0.26);
      ctx.lineTo(-s * 0.12, s * 0.36);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-s * 0.05, s * 0.34);
      ctx.lineTo(-s * 0.05, s * 0.64);
      ctx.moveTo(s * 0.12, s * 0.3);
      ctx.lineTo(s * 0.12, s * 0.64);
      ctx.stroke();
      break;
  }
  ctx.restore();
}

/** Draws a polychrome Egyptian kheker/block border band. */
function drawEgyptianBlockBand(
  ctx: CanvasRenderingContext2D,
  y: number,
  height: number,
  width: number,
  tileWidth = 24,
): void {
  const colors = [EGYPT_PALETTE.lapis, EGYPT_PALETTE.ivory, EGYPT_PALETTE.terracotta, EGYPT_PALETTE.gold];
  ctx.fillStyle = EGYPT_PALETTE.charcoal;
  ctx.fillRect(0, y, width, height);
  const innerY = y + 3;
  const innerH = Math.max(2, height - 6);
  for (let x = 0, idx = 0; x < width; x += tileWidth, idx++) {
    ctx.fillStyle = colors[idx % colors.length];
    ctx.fillRect(x + 1, innerY, tileWidth - 2, innerH);
  }
}

/** Draws a stylized Winged Sun Disk (Behdety) with layered feathers. */
function drawWingedSunDisk(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  wingSpan: number,
  sunRadius: number,
  monochromeColor?: string,
): void {
  ctx.save();
  for (const dir of [-1, 1]) {
    const featherLayers = [
      { color: monochromeColor ?? EGYPT_PALETTE.turquoise, dy: -sunRadius * 0.35, len: wingSpan * 0.96, lw: sunRadius * 0.45 },
      { color: monochromeColor ?? EGYPT_PALETTE.gold, dy: 0, len: wingSpan * 0.86, lw: sunRadius * 0.38 },
      { color: monochromeColor ?? EGYPT_PALETTE.terracotta, dy: sunRadius * 0.35, len: wingSpan * 0.72, lw: sunRadius * 0.32 },
    ];
    for (const layer of featherLayers) {
      ctx.strokeStyle = layer.color;
      ctx.lineWidth = layer.lw;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + dir * sunRadius * 0.85, cy + layer.dy * 0.6);
      ctx.quadraticCurveTo(
        cx + dir * layer.len * 0.55,
        cy - sunRadius * 0.55 + layer.dy,
        cx + dir * layer.len,
        cy + layer.dy * 1.15,
      );
      ctx.stroke();
    }

    if (!monochromeColor) {
      ctx.strokeStyle = EGYPT_PALETTE.charcoal;
      ctx.lineWidth = 2;
      for (let i = 1; i <= 7; i++) {
        const fx = cx + dir * (sunRadius + (i / 8) * wingSpan * 0.85);
        ctx.beginPath();
        ctx.moveTo(fx, cy - sunRadius * 0.35);
        ctx.lineTo(fx + dir * 6, cy + sunRadius * 0.55);
        ctx.stroke();
      }
    }
  }

  // Central sun disk + uraeus cobras
  ctx.fillStyle = monochromeColor ?? EGYPT_PALETTE.carnelian;
  ctx.beginPath();
  ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
  ctx.fill();

  if (!monochromeColor) {
    ctx.strokeStyle = EGYPT_PALETTE.gold;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws a standing Pharaonic deity/figure in classic Egyptian profile. */
function drawEgyptianFigure(
  ctx: CanvasRenderingContext2D,
  cx: number,
  footY: number,
  height: number,
  variant: 'horus' | 'anubis' | 'pharaoh',
  facing: 1 | -1,
  monochrome?: string,
): void {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(facing, 1);

  const skin =
    monochrome ??
    (variant === 'anubis' ? EGYPT_PALETTE.charcoal : variant === 'horus' ? '#9e532b' : '#b85c30');
  const kilt = monochrome ?? (variant === 'anubis' ? '#dce3e6' : EGYPT_PALETTE.linen);
  const collar = monochrome ?? EGYPT_PALETTE.gold;
  const accent = monochrome ?? (variant === 'horus' ? EGYPT_PALETTE.carnelian : EGYPT_PALETTE.lapis);
  const outline = monochrome ?? EGYPT_PALETTE.charcoal;

  const h = height;
  ctx.lineWidth = Math.max(1.5, h * 0.015);
  ctx.strokeStyle = outline;

  // Striding legs
  ctx.strokeStyle = skin;
  ctx.lineWidth = h * 0.065;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-h * 0.06, -h * 0.34);
  ctx.lineTo(-h * 0.14, -h * 0.03);
  ctx.moveTo(h * 0.06, -h * 0.34);
  ctx.lineTo(h * 0.15, -h * 0.03);
  ctx.stroke();

  // Shendyt kilt
  ctx.fillStyle = kilt;
  ctx.beginPath();
  ctx.moveTo(-h * 0.11, -h * 0.5);
  ctx.lineTo(h * 0.11, -h * 0.5);
  ctx.lineTo(h * 0.17, -h * 0.3);
  ctx.lineTo(-h * 0.14, -h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Torso
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.moveTo(-h * 0.13, -h * 0.72);
  ctx.lineTo(h * 0.13, -h * 0.72);
  ctx.lineTo(h * 0.09, -h * 0.5);
  ctx.lineTo(-h * 0.09, -h * 0.5);
  ctx.closePath();
  ctx.fill();

  // Broad Usekh gold/lapis collar
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.arc(0, -h * 0.72, h * 0.11, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Arms + Was scepter
  ctx.strokeStyle = skin;
  ctx.lineWidth = h * 0.045;
  ctx.beginPath();
  ctx.moveTo(h * 0.1, -h * 0.69);
  ctx.lineTo(h * 0.24, -h * 0.55);
  ctx.moveTo(-h * 0.1, -h * 0.69);
  ctx.lineTo(-h * 0.2, -h * 0.48);
  ctx.stroke();

  // Scepter staff
  ctx.strokeStyle = monochrome ?? EGYPT_PALETTE.umber;
  ctx.lineWidth = Math.max(2, h * 0.022);
  ctx.beginPath();
  ctx.moveTo(h * 0.24, -h * 0.03);
  ctx.lineTo(h * 0.24, -h * 0.85);
  ctx.lineTo(h * 0.29, -h * 0.89);
  ctx.stroke();

  // Head + Crown
  if (variant === 'anubis') {
    ctx.fillStyle = monochrome ?? EGYPT_PALETTE.charcoal;
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    // Jackal snout & tall ears
    ctx.beginPath();
    ctx.moveTo(h * 0.04, -h * 0.85);
    ctx.lineTo(h * 0.22, -h * 0.82);
    ctx.lineTo(h * 0.05, -h * 0.78);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-h * 0.04, -h * 0.88);
    ctx.lineTo(-h * 0.08, -h * 1.04);
    ctx.lineTo(h * 0.02, -h * 0.89);
    ctx.closePath();
    ctx.fill();
    // Nemes lappets
    ctx.fillStyle = accent;
    ctx.fillRect(-h * 0.09, -h * 0.81, h * 0.06, h * 0.14);
  } else if (variant === 'horus') {
    ctx.fillStyle = monochrome ?? '#755436';
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    // Falcon beak
    ctx.fillStyle = monochrome ?? EGYPT_PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(h * 0.07, -h * 0.84);
    ctx.lineTo(h * 0.18, -h * 0.81);
    ctx.lineTo(h * 0.07, -h * 0.77);
    ctx.closePath();
    ctx.fill();
    // Solar disk crown
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -h * 0.96, h * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = collar;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
    // Royal nemes headdress
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(-h * 0.11, -h * 0.7);
    ctx.lineTo(-h * 0.08, -h * 0.91);
    ctx.lineTo(h * 0.08, -h * 0.89);
    ctx.lineTo(h * 0.03, -h * 0.82);
    ctx.lineTo(-h * 0.04, -h * 0.7);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function createLimestoneTrio(): [THREE.CanvasTexture, THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);
  const [cRgh, ctxRgh] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, EGYPT_PALETTE.sandstoneR, EGYPT_PALETTE.sandstoneG, EGYPT_PALETTE.sandstoneB, 52, false, true);
  applyBedrockGrain(ctxHgt, size, size, 148, 148, 148, 86, true, true);
  applyBedrockGrain(ctxRgh, size, size, 208, 208, 208, 44, true, false);

  for (let i = 0; i < 200; i++) {
    const cx = noise2d(i, 5) * size;
    const cy = noise2d(9, i) * size;
    const len = 10 + noise2d(i, i) * 16;
    ctxCol.strokeStyle = 'rgba(78, 56, 32, 0.15)';
    ctxCol.lineWidth = 1.4;
    ctxCol.beginPath();
    ctxCol.moveTo(cx, cy);
    ctxCol.lineTo(cx + len, cy + len * 0.42);
    ctxCol.stroke();

    ctxHgt.strokeStyle = 'rgb(88, 88, 88)';
    ctxHgt.lineWidth = 1.4;
    ctxHgt.beginPath();
    ctxHgt.moveTo(cx, cy);
    ctxHgt.lineTo(cx + len, cy + len * 0.42);
    ctxHgt.stroke();
  }

  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  for (let i = 0; i < 80; i++) {
    const px = noise2d(i, 17) * size;
    const py = noise2d(23, i) * size;
    const rx = 3 + noise2d(i, 31) * 9;
    const ry = 2 + noise2d(37, i) * 5;
    ctxCol.fillStyle = i % 4 === 0 ? 'rgba(232, 212, 176, 0.16)' : 'rgba(66, 48, 28, 0.2)';
    ctxCol.beginPath();
    ctxCol.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    ctxCol.fill();

    ctxHgt.fillStyle = 'rgb(52, 52, 52)';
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

/**
 * Rich painted Egyptian tomb mural directly inspired by the user's reference wall fresco:
 * lotus-reed top/bottom friezes, seated Anubis jackal on shrine, winged scarab, solar barque
 * carrying Horus, Anubis & Pharaoh, offering bearers, Eye of Horus, Ankh, and hieroglyphs.
 */
function createMuralProcessionPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 212, 174, 122, 34, false, true);
  applyBedrockGrain(ctxHgt, size, size, 152, 152, 152, 32, true, true);

  // Subtle underlying masonry seams
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  // Top & Bottom ornamental register bands (reeds + kheker block border)
  ctxCol.fillStyle = '#c9b48a';
  ctxCol.fillRect(0, 0, size, 72);
  ctxCol.fillRect(0, 444, size, 68);

  // Stylized reeds / birds / offerings along top & bottom registers
  for (let x = 18; x < size; x += 56) {
    ctxCol.fillStyle = EGYPT_PALETTE.oliveReed;
    ctxCol.beginPath();
    ctxCol.ellipse(x, 34, 14, 22, 0, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.fillStyle = EGYPT_PALETTE.terracotta;
    ctxCol.fillRect(x + 22, 18, 12, 34);

    // Bottom frieze birds/lotus
    ctxCol.fillStyle = EGYPT_PALETTE.umber;
    ctxCol.beginPath();
    ctxCol.ellipse(x + 12, 488, 12, 7, -0.2, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.fillStyle = EGYPT_PALETTE.oliveReed;
    ctxCol.beginPath();
    ctxCol.arc(x + 36, 492, 10, Math.PI, 0);
    ctxCol.fill();
  }

  drawEgyptianBlockBand(ctxCol, 68, 16, size, 22);
  drawEgyptianBlockBand(ctxCol, 430, 16, size, 22);

  // Warm solar arc behind the central solar barque
  ctxCol.fillStyle = 'rgba(235, 198, 130, 0.42)';
  ctxCol.beginPath();
  ctxCol.arc(276, 405, 86, Math.PI, 0);
  ctxCol.fill();

  // Solar reed barque (boat)
  ctxCol.fillStyle = EGYPT_PALETTE.oliveReed;
  ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
  ctxCol.lineWidth = 2;
  ctxCol.beginPath();
  ctxCol.moveTo(148, 368);
  ctxCol.lineTo(132, 348);
  ctxCol.lineTo(142, 346);
  ctxCol.lineTo(166, 378);
  ctxCol.lineTo(356, 378);
  ctxCol.lineTo(378, 346);
  ctxCol.lineTo(388, 350);
  ctxCol.lineTo(366, 396);
  ctxCol.lineTo(162, 396);
  ctxCol.closePath();
  ctxCol.fill();
  ctxCol.stroke();

  // Three central figures standing in the barque: Horus, Anubis, Pharaoh
  drawEgyptianFigure(ctxCol, 202, 384, 210, 'horus', 1);
  drawEgyptianFigure(ctxCol, 276, 384, 210, 'anubis', -1);
  drawEgyptianFigure(ctxCol, 348, 384, 206, 'pharaoh', -1);

  // Relief carvings in height map for normal lighting
  drawEgyptianFigure(ctxHgt, 202, 384, 210, 'horus', 1, 'rgb(210,210,210)');
  drawEgyptianFigure(ctxHgt, 276, 384, 210, 'anubis', -1, 'rgb(210,210,210)');
  drawEgyptianFigure(ctxHgt, 348, 384, 206, 'pharaoh', -1, 'rgb(210,210,210)');

  // Left: Seated black Anubis jackal atop a painted shrine chest
  ctxCol.fillStyle = EGYPT_PALETTE.lapis;
  ctxCol.fillRect(54, 208, 92, 42);
  ctxCol.strokeStyle = EGYPT_PALETTE.gold;
  ctxCol.lineWidth = 3;
  ctxCol.strokeRect(54, 208, 92, 42);
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.beginPath();
  ctxCol.ellipse(98, 196, 34, 14, 0, 0, Math.PI * 2);
  ctxCol.fill();
  ctxCol.beginPath();
  ctxCol.arc(124, 174, 12, 0, Math.PI * 2);
  ctxCol.fill();
  ctxCol.fillRect(124, 170, 20, 8); // snout
  ctxCol.fillRect(114, 148, 6, 18); // ear

  // Winged scarab top-left
  drawWingedSunDisk(ctxCol, 36, 152, 28, 11);
  // Kneeling offering figures on bottom-left & right
  for (const kx of [46, 102]) {
    ctxCol.fillStyle = '#9c522c';
    ctxCol.beginPath();
    ctxCol.arc(kx, 304, 11, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.fillStyle = EGYPT_PALETTE.linen;
    ctxCol.beginPath();
    ctxCol.moveTo(kx - 10, 318);
    ctxCol.lineTo(kx + 18, 388);
    ctxCol.lineTo(kx - 20, 388);
    ctxCol.closePath();
    ctxCol.fill();
  }

  // Right: Seated royal couple in white linen + Wedjat Eyes + Ankhs + Falcon
  ctxCol.fillStyle = EGYPT_PALETTE.linen;
  ctxCol.beginPath();
  ctxCol.moveTo(415, 315);
  ctxCol.lineTo(486, 315);
  ctxCol.lineTo(494, 392);
  ctxCol.lineTo(398, 392);
  ctxCol.closePath();
  ctxCol.fill();
  ctxCol.fillStyle = '#9e532b';
  ctxCol.beginPath();
  ctxCol.arc(442, 294, 12, 0, Math.PI * 2);
  ctxCol.arc(474, 294, 12, 0, Math.PI * 2);
  ctxCol.fill();

  // Flanking Hieroglyphs, Eye of Horus, Ankh & Falcon
  drawHieroglyph(ctxCol, 0, 158, 170, 18, EGYPT_PALETTE.umber);
  drawHieroglyph(ctxCol, 1, 154, 272, 20, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 1, 424, 166, 22, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 0, 412, 232, 20, EGYPT_PALETTE.umber);
  drawHieroglyph(ctxCol, 7, 466, 154, 22, EGYPT_PALETTE.charcoal);

  for (let row = 0; row < 5; row++) {
    drawHieroglyph(ctxCol, row * 3 + 1, 382, 122 + row * 36, 11, EGYPT_PALETTE.umber);
    drawHieroglyph(ctxHgt, row * 3 + 1, 382, 122 + row * 36, 11, 'rgb(90,90,90)');
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/**
 * Carved & painted hieroglyphic tomb wall with Winged Sun Disk frieze, vertical cartouches,
 * and flanking Egyptian deities.
 */
function createMuralHieroglyphsPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 198, 162, 112, 42, false, true);
  applyBedrockGrain(ctxHgt, size, size, 148, 148, 148, 46, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  // Top Winged Sun Disk & Polychrome Frieze
  drawEgyptianBlockBand(ctxCol, 14, 14, size, 24);
  drawWingedSunDisk(ctxCol, 256, 76, 188, 22);
  drawWingedSunDisk(ctxHgt, 256, 76, 188, 22, 'rgb(225,225,225)');

  // Vertical incised column dividers + hieroglyph columns
  const cols = [42, 92, 142, 370, 420, 470];
  for (let c = 0; c < cols.length; c++) {
    const cx = cols[c];
    ctxCol.strokeStyle = 'rgba(72, 50, 28, 0.55)';
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(cx - 22, 124);
    ctxCol.lineTo(cx - 22, 424);
    ctxCol.moveTo(cx + 22, 124);
    ctxCol.lineTo(cx + 22, 424);
    ctxCol.stroke();

    ctxHgt.strokeStyle = 'rgb(75,75,75)';
    ctxHgt.lineWidth = 3;
    ctxHgt.beginPath();
    ctxHgt.moveTo(cx - 22, 124);
    ctxHgt.lineTo(cx - 22, 424);
    ctxHgt.stroke();

    for (let r = 0; r < 6; r++) {
      const gy = 152 + r * 46;
      const glyphColor =
        (c + r) % 4 === 0
          ? EGYPT_PALETTE.lapis
          : (c + r) % 4 === 1
            ? EGYPT_PALETTE.terracotta
            : EGYPT_PALETTE.umber;
      drawHieroglyph(ctxCol, c * 5 + r, cx, gy, 15, glyphColor);
      drawHieroglyph(ctxHgt, c * 5 + r, cx, gy, 15, 'rgb(78,78,78)');
    }
  }

  // Central flanking deity reliefs facing a central royal cartouche
  drawEgyptianFigure(ctxCol, 200, 405, 220, 'anubis', 1);
  drawEgyptianFigure(ctxCol, 312, 405, 220, 'horus', -1);
  drawEgyptianFigure(ctxHgt, 200, 405, 220, 'anubis', 1, 'rgb(215,215,215)');
  drawEgyptianFigure(ctxHgt, 312, 405, 220, 'horus', -1, 'rgb(215,215,215)');

  // Central Royal Cartouche
  ctxCol.strokeStyle = EGYPT_PALETTE.gold;
  ctxCol.lineWidth = 4;
  ctxCol.beginPath();
  ctxCol.roundRect(236, 150, 40, 128, 20);
  ctxCol.stroke();
  drawHieroglyph(ctxCol, 6, 256, 180, 12, EGYPT_PALETTE.carnelian);
  drawHieroglyph(ctxCol, 0, 256, 216, 12, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 2, 256, 252, 12, EGYPT_PALETTE.charcoal);

  drawEgyptianBlockBand(ctxCol, 434, 18, size, 24);
  ctxCol.fillStyle = 'rgba(58, 42, 24, 0.25)';
  ctxCol.fillRect(0, 452, size, 60);

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

/**
 * Carved sandstone coping + winged sun disk / scarab relief for wall tops in 3D Top-Down view.
 */
function createWallTopReliefPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, EGYPT_PALETTE.sandstoneR + 6, EGYPT_PALETTE.sandstoneG + 6, EGYPT_PALETTE.sandstoneB + 4, 42, false, true);
  applyBedrockGrain(ctxHgt, size, size, 150, 150, 150, 62, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  // Carved perimeter border
  ctxCol.strokeStyle = 'rgba(78, 54, 28, 0.45)';
  ctxCol.lineWidth = 6;
  ctxCol.strokeRect(20, 20, size - 40, size - 40);
  ctxHgt.strokeStyle = 'rgb(70,70,70)';
  ctxHgt.lineWidth = 7;
  ctxHgt.strokeRect(20, 20, size - 40, size - 40);

  // Carved winged sun disk at top and scarab medallion at bottom
  drawWingedSunDisk(ctxCol, 256, 154, 185, 22, EGYPT_PALETTE.carvedShadow);
  drawWingedSunDisk(ctxHgt, 256, 154, 185, 22, 'rgb(80,80,80)');

  drawHieroglyph(ctxCol, 2, 256, 338, 48, EGYPT_PALETTE.carvedShadow);
  drawHieroglyph(ctxHgt, 2, 256, 338, 48, 'rgb(72,72,72)');

  drawHieroglyph(ctxCol, 0, 134, 338, 28, EGYPT_PALETTE.carvedShadow);
  drawHieroglyph(ctxCol, 1, 378, 338, 28, EGYPT_PALETTE.carvedShadow);

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

function createCeilingPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  // Deep tomb stone ceiling with subtle midnight-indigo stone wash
  applyBedrockGrain(ctxCol, size, size, 66, 62, 58, 44, false, true);
  applyBedrockGrain(ctxHgt, size, size, 128, 128, 128, 110, true, true);

  // Recessed golden-ochre coffer border and faint tomb stars
  ctxCol.strokeStyle = 'rgba(176, 136, 68, 0.35)';
  ctxCol.lineWidth = 4;
  ctxCol.strokeRect(18, 18, size - 36, size - 36);
  ctxCol.fillStyle = 'rgba(222, 182, 92, 0.34)';
  for (let y = 64; y < size; y += 96) {
    for (let x = 64; x < size; x += 96) {
      ctxCol.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        const b = a + Math.PI / 5;
        ctxCol.lineTo(x + Math.cos(a) * 10, y + Math.sin(a) * 10);
        ctxCol.lineTo(x + Math.cos(b) * 4, y + Math.sin(b) * 4);
      }
      ctxCol.closePath();
      ctxCol.fill();
    }
  }

  return [
    asColorTex(cCol, 6, 6),
    heightCanvasToNormalTex(cHgt, 3.2, 6, 6),
  ];
}

function createFloorPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);
  applyBedrockGrain(ctxCol, size, size, 174, 144, 102, 44, false, false);
  applyBedrockGrain(ctxHgt, size, size, 152, 152, 152, 68, true, false);

  ctxCol.strokeStyle = 'rgba(58, 40, 22, 0.42)';
  ctxCol.lineWidth = 4;
  ctxHgt.strokeStyle = 'rgb(34, 34, 34)';
  ctxHgt.lineWidth = 5;

  // 2x2 large flagstone tiles per repeat with carved Egyptian inner border reliefs
  for (let i = 0; i <= size; i += 256) {
    for (const ctx of [ctxCol, ctxHgt]) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
    }
  }

  // Inner carved geometric border & small corner hieroglyphs on each tile
  for (let ty = 0; ty < size; ty += 256) {
    for (let tx = 0; tx < size; tx += 256) {
      ctxCol.strokeStyle = 'rgba(84, 58, 30, 0.36)';
      ctxCol.lineWidth = 3;
      ctxCol.strokeRect(tx + 24, ty + 24, 208, 208);
      ctxCol.strokeRect(tx + 40, ty + 40, 176, 176);

      ctxHgt.strokeStyle = 'rgb(76, 76, 76)';
      ctxHgt.lineWidth = 4;
      ctxHgt.strokeRect(tx + 24, ty + 24, 208, 208);

      for (let k = 0; k < 4; k++) {
        drawHieroglyph(ctxCol, k + (tx + ty) / 256, tx + 62 + k * 44, ty + 32, 6, 'rgba(80, 56, 28, 0.48)');
        drawHieroglyph(ctxCol, k + 2, tx + 62 + k * 44, ty + 224, 6, 'rgba(80, 56, 28, 0.48)');
      }
    }
  }

  return [
    asColorTex(cCol, 7, 7),
    heightCanvasToNormalTex(cHgt, 2.5, 7, 7),
  ];
}

function createDustSpriteTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  grad.addColorStop(0, 'rgba(245, 224, 186, 0.8)');
  grad.addColorStop(0.45, 'rgba(222, 194, 148, 0.28)');
  grad.addColorStop(1, 'rgba(215, 195, 165, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  return asColorTex(canvas);
}

/**
 * Pharaonic temple column shaft texture: painted polychrome necking bands, vertical
 * hieroglyph registers, Anubis/Horus lower frieze, and pointed lotus petals at the base.
 */
function createPillarPharaonicTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  applyBedrockGrain(ctx, size, size, 196, 162, 114, 36, false, true);

  // Horizontal drum seams
  ctx.strokeStyle = 'rgba(64, 44, 24, 0.35)';
  ctx.lineWidth = 3;
  for (const sy of [96, 270, 412]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(size, sy);
    ctx.stroke();
  }

  // Upper polychrome collar bands
  drawEgyptianBlockBand(ctx, 14, 22, size, 24);
  ctx.fillStyle = EGYPT_PALETTE.terracotta;
  ctx.fillRect(0, 42, size, 12);
  ctx.fillStyle = EGYPT_PALETTE.lapis;
  ctx.fillRect(0, 58, size, 12);
  ctx.fillStyle = EGYPT_PALETTE.gold;
  ctx.fillRect(0, 74, size, 8);

  // Vertical hieroglyph columns around the shaft
  for (let x = 32, col = 0; x < size; x += 64, col++) {
    ctx.strokeStyle = 'rgba(72, 52, 28, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 28, 96);
    ctx.lineTo(x - 28, 270);
    ctx.stroke();

    for (let r = 0; r < 4; r++) {
      const colColor = r % 2 === 0 ? EGYPT_PALETTE.umber : EGYPT_PALETTE.lapis;
      drawHieroglyph(ctx, col * 3 + r, x, 124 + r * 38, 12, colColor);
    }
  }

  // Lower shaft deity frieze (alternating Anubis & Horus figures)
  for (let x = 48, i = 0; x < size; x += 96, i++) {
    drawEgyptianFigure(ctx, x, 404, 122, i % 2 === 0 ? 'anubis' : 'horus', i % 2 === 0 ? 1 : -1);
  }

  // Lotus petal collar at the base
  drawEgyptianBlockBand(ctx, 412, 14, size, 20);
  const petalW = 32;
  for (let x = 0, i = 0; x < size; x += petalW, i++) {
    ctx.fillStyle = i % 3 === 0 ? EGYPT_PALETTE.lapis : i % 3 === 1 ? EGYPT_PALETTE.terracotta : EGYPT_PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(x, size);
    ctx.lineTo(x + petalW / 2, 434);
    ctx.lineTo(x + petalW, size);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = EGYPT_PALETTE.charcoal;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  return asColorTex(canvas);
}

/** Colorful Egyptian papyrus/lotus capital texture (lapis, turquoise, terracotta, gold petals). */
function createPillarCapitalTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  applyBedrockGrain(ctx, 512, 256, 198, 162, 114, 30);

  // Top gold & lapis rim band
  drawEgyptianBlockBand(ctx, 0, 26, 512, 24);

  // Radiating lotus petals
  const petalW = 32;
  for (let x = 0, i = 0; x < 512; x += petalW, i++) {
    const outerCol = i % 2 === 0 ? EGYPT_PALETTE.turquoise : EGYPT_PALETTE.terracotta;
    ctx.fillStyle = outerCol;
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.quadraticCurveTo(x + petalW * 0.15, 70, x + petalW * 0.5, 42);
    ctx.quadraticCurveTo(x + petalW * 0.85, 70, x + petalW, 256);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = EGYPT_PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(x + 7, 256);
    ctx.quadraticCurveTo(x + petalW * 0.5, 96, x + petalW - 7, 256);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = EGYPT_PALETTE.charcoal;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.quadraticCurveTo(x + petalW * 0.15, 70, x + petalW * 0.5, 42);
    ctx.quadraticCurveTo(x + petalW * 0.85, 70, x + petalW, 256);
    ctx.stroke();
  }

  return asColorTex(canvas);
}

function createLintelPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(512, 128);
  const [cHgt, ctxHgt] = makeCanvas(512, 128);
  applyBedrockGrain(ctxCol, 512, 128, 198, 164, 116, 36);
  applyBedrockGrain(ctxHgt, 512, 128, 122, 122, 122, 40, true);

  drawWingedSunDisk(ctxCol, 256, 48, 210, 20);
  drawWingedSunDisk(ctxHgt, 256, 48, 210, 20, 'rgb(235,235,235)');

  drawEgyptianBlockBand(ctxCol, 94, 24, 512, 22);
  ctxHgt.fillStyle = 'rgb(210, 210, 210)';
  ctxHgt.fillRect(0, 94, 512, 8);

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.2)];
}

function createSerpentReliefTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 256);
  applyBedrockGrain(ctx, 128, 256, 196, 160, 114, 34);

  ctx.strokeStyle = EGYPT_PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 112, 240);
  ctx.strokeStyle = EGYPT_PALETTE.lapis;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 100, 228);

  // Coiled Uraeus cobra + hieroglyphs
  ctx.strokeStyle = EGYPT_PALETTE.gold;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(64, 222);
  ctx.bezierCurveTo(32, 192, 96, 156, 64, 126);
  ctx.bezierCurveTo(38, 102, 86, 76, 64, 54);
  ctx.stroke();

  ctx.fillStyle = EGYPT_PALETTE.carnelian;
  ctx.beginPath();
  ctx.arc(64, 34, 11, 0, Math.PI * 2);
  ctx.fill();

  drawHieroglyph(ctx, 0, 34, 48, 10, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctx, 1, 94, 48, 10, EGYPT_PALETTE.terracotta);

  return asColorTex(canvas);
}

function createSarcophagusPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol] = makeCanvas(256, 128);
  const [cHgt, ctxHgt] = makeCanvas(256, 128);
  applyBedrockGrain(ctxCol, 256, 128, 186, 152, 106, 36);
  applyBedrockGrain(ctxHgt, 256, 128, 122, 122, 122, 42, true);

  ctxCol.strokeStyle = EGYPT_PALETTE.gold;
  ctxCol.lineWidth = 5;
  ctxCol.strokeRect(6, 6, 244, 116);

  ctxHgt.strokeStyle = 'rgb(228, 228, 228)';
  ctxHgt.lineWidth = 6;
  ctxHgt.strokeRect(6, 6, 244, 116);

  // Twin Eyes of Horus + central Ankh + golden garland
  drawHieroglyph(ctxCol, 1, 68, 56, 24, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 0, 128, 56, 26, EGYPT_PALETTE.gold);
  drawHieroglyph(ctxCol, 1, 188, 56, 24, EGYPT_PALETTE.lapis);

  drawHieroglyph(ctxHgt, 1, 68, 56, 24, 'rgb(235,235,235)');
  drawHieroglyph(ctxHgt, 0, 128, 56, 26, 'rgb(245,245,245)');
  drawHieroglyph(ctxHgt, 1, 188, 56, 24, 'rgb(235,235,235)');

  drawEgyptianBlockBand(ctxCol, 102, 16, 256, 18);

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

function createSandTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  applyBedrockGrain(ctx, 256, 256, 206, 170, 112, 34, false, true);
  // Soft wind-blown sand ripples
  ctx.strokeStyle = 'rgba(154, 118, 68, 0.22)';
  ctx.lineWidth = 2;
  for (let y = 12; y < 256; y += 16) {
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 16) {
      const wy = y + Math.sin((x / 256) * Math.PI * 4) * 3;
      if (x === 0) ctx.moveTo(x, wy);
      else ctx.lineTo(x, wy);
    }
    ctx.stroke();
  }
  return asColorTex(canvas, 2, 2);
}

function createPitRunesTexture(): THREE.CanvasTexture {
  const size = 256;
  const [canvas, ctx] = makeCanvas(size, size);
  const c = size / 2;

  ctx.clearRect(0, 0, size, size);
  // Subtle fiery halo around the ring
  const grad = ctx.createRadialGradient(c, c, c * 0.68, c, c, c);
  grad.addColorStop(0, 'rgba(220, 60, 20, 0)');
  grad.addColorStop(0.55, 'rgba(255, 92, 28, 0.55)');
  grad.addColorStop(0.85, 'rgba(180, 30, 12, 0.25)');
  grad.addColorStop(1, 'rgba(120, 16, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Glowing Egyptian rune glyphs arranged radially around the rim
  const runeCount = 16;
  for (let i = 0; i < runeCount; i++) {
    const angle = (i / runeCount) * Math.PI * 2;
    const rx = c + Math.cos(angle) * (c * 0.8);
    const ry = c + Math.sin(angle) * (c * 0.8);
    ctx.save();
    ctx.translate(rx, ry);
    ctx.rotate(angle + Math.PI / 2);
    drawHieroglyph(ctx, i, 0, 0, 11, '#ff944d');
    ctx.restore();
  }

  return asColorTex(canvas);
}

export function createKomElShoqafaTextures(): KomElShoqafaTextureSet {
  const [limestoneWall, limestoneNormal, limestoneRoughness] = createLimestoneTrio();
  const [limestoneFloor, floorNormal] = createFloorPair();
  const [roughCeiling, ceilingNormal] = createCeilingPair();
  const pillarFluted = createPillarPharaonicTexture();
  const pillarCapital = createPillarCapitalTexture();
  const [lintelRelief, lintelNormal] = createLintelPair();
  const serpentRelief = createSerpentReliefTexture();
  const [sarcophagusFront, sarcophagusNormal] = createSarcophagusPair();
  const [muralProcession, muralProcessionNormal] = createMuralProcessionPair();
  const [muralHieroglyphs, muralHieroglyphsNormal] = createMuralHieroglyphsPair();
  const [wallTopRelief, wallTopReliefNormal] = createWallTopReliefPair();
  const sand = createSandTexture();
  const pitRunes = createPitRunesTexture();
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
    pillarCapital,
    lintelRelief,
    lintelNormal,
    serpentRelief,
    sarcophagusFront,
    sarcophagusNormal,
    muralProcession,
    muralProcessionNormal,
    muralHieroglyphs,
    muralHieroglyphsNormal,
    wallTopRelief,
    wallTopReliefNormal,
    sand,
    pitRunes,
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
      pillarCapital.dispose();
      lintelRelief.dispose();
      lintelNormal.dispose();
      serpentRelief.dispose();
      sarcophagusFront.dispose();
      sarcophagusNormal.dispose();
      muralProcession.dispose();
      muralProcessionNormal.dispose();
      muralHieroglyphs.dispose();
      muralHieroglyphsNormal.dispose();
      wallTopRelief.dispose();
      wallTopReliefNormal.dispose();
      sand.dispose();
      pitRunes.dispose();
      dustSprite.dispose();
    },
  };
}

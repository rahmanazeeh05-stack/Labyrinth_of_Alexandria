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
  readonly muralIsisWings: THREE.CanvasTexture;
  readonly muralIsisWingsNormal: THREE.CanvasTexture;
  readonly muralWeighingHeart: THREE.CanvasTexture;
  readonly muralWeighingHeartNormal: THREE.CanvasTexture;
  readonly muralGodsLineup: THREE.CanvasTexture;
  readonly muralGodsLineupNormal: THREE.CanvasTexture;
  readonly muralPapyrusNile: THREE.CanvasTexture;
  readonly muralPapyrusNileNormal: THREE.CanvasTexture;
  readonly muralAnubisBier: THREE.CanvasTexture;
  readonly muralAnubisBierNormal: THREE.CanvasTexture;
  readonly muralSolarBarque: THREE.CanvasTexture;
  readonly muralSolarBarqueNormal: THREE.CanvasTexture;
  readonly muralOsirisCourt: THREE.CanvasTexture;
  readonly muralOsirisCourtNormal: THREE.CanvasTexture;
  readonly muralLapisQueen: THREE.CanvasTexture;
  readonly muralLapisQueenNormal: THREE.CanvasTexture;
  readonly wallWritings: THREE.CanvasTexture;
  readonly wallWritingsNormal: THREE.CanvasTexture;
  readonly wallTopPlain: THREE.CanvasTexture;
  readonly wallTopPlainNormal: THREE.CanvasTexture;
  readonly wallTopRelief: THREE.CanvasTexture;
  readonly wallTopReliefNormal: THREE.CanvasTexture;
  readonly wallTopScarab: THREE.CanvasTexture;
  readonly wallTopScarabNormal: THREE.CanvasTexture;
  readonly wallTopDeities: THREE.CanvasTexture;
  readonly wallTopDeitiesNormal: THREE.CanvasTexture;
  readonly wallTopSymbols: THREE.CanvasTexture;
  readonly wallTopSymbolsNormal: THREE.CanvasTexture;
  readonly sand: THREE.CanvasTexture;
  readonly pitRunes: THREE.CanvasTexture;
  readonly dustSprite: THREE.CanvasTexture;
  dispose(): void;
}

// Ancient Egyptian mineral pigment palette (referencing tomb frescoes & sandstone reliefs)
const EGYPT_PALETTE = {
  sandstoneR: 182,
  sandstoneG: 170,
  sandstoneB: 150,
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
  carvedShadow: 'rgba(68, 48, 26, 0.52)',
  carvedSoft: 'rgba(84, 62, 36, 0.36)',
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

function writeNormalFromHeight(
  heightCanvas: HTMLCanvasElement,
  normCanvas: HTMLCanvasElement,
  strength: number,
): void {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const normCtx = normCanvas.getContext('2d')!;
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
}

function heightCanvasToNormalTex(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const [normCanvas] = makeCanvas(heightCanvas.width, heightCanvas.height);
  writeNormalFromHeight(heightCanvas, normCanvas, strength);
  return asDataTex(normCanvas, repeatX, repeatY);
}

/**
 * Loads an external tomb mural/relief image and composites it into weathered limestone
 * plaster with ashlar joints, chipped plaster patches, hairline cracks, and a matching
 * 3D normal map so it reads as carved/painted stone rather than a flat sticker.
 */
function blendMuralFromUrl(
  url: string,
  colorTex: THREE.CanvasTexture,
  normalTex: THREE.CanvasTexture,
  seed: number,
  writingsOnly = false,
): void {
  if (typeof Image === 'undefined') {
    return;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 512;
    const cCol = colorTex.image as HTMLCanvasElement;
    const cNorm = normalTex.image as HTMLCanvasElement;
    const ctxCol = cCol.getContext('2d');
    if (!ctxCol) {
      return;
    }

    // Center-crop source image to square, or tile vertical hieroglyph columns for writings-only surfaces.
    const [cArt, ctxArt] = makeCanvas(size, size);
    const iw = img.naturalWidth || size;
    const ih = img.naturalHeight || size;
    if (writingsOnly) {
      const stripW = Math.floor(iw * 0.28);
      ctxArt.drawImage(img, 0, 0, stripW, ih, 0, 0, 171, size);
      ctxArt.drawImage(img, iw - stripW, 0, stripW, ih, 171, 0, 171, size);
      ctxArt.drawImage(img, 0, 0, stripW, ih, 342, 0, 170, size);
    } else {
      const srcMin = Math.min(iw, ih);
      const sx = (iw - srcMin) / 2;
      const sy = (ih - srcMin) / 2;
      ctxArt.drawImage(img, sx, sy, srcMin, srcMin, 0, 0, size, size);
    }

    // Build the exact same limestone stone base & ashlar joints as plain walls.
    const [cHgt, ctxHgt] = makeCanvas(size, size);
    applyBedrockGrain(ctxCol, size, size, 182, 170, 150, 34, false, true);
    applyBedrockGrain(ctxHgt, size, size, 148, 148, 148, 34, true, true);
    drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.42);

    const colImg = ctxCol.getImageData(0, 0, size, size);
    const colData = colImg.data;
    const artData = ctxArt.getImageData(0, 0, size, size).data;
    const hgtImg = ctxHgt.getImageData(0, 0, size, size);
    const hgtData = hgtImg.data;

    // Pixel-level stone integration: artwork melts into the stone grain and wears away
    // naturally at edges and eroded patches so there is no separate layer or hard border.
    for (let y = 0; y < size; y++) {
      // Soft edge fade into raw limestone at block boundaries
      const edgeX = Math.min(1, Math.min(y, size - 1 - y) / 36);
      for (let x = 0; x < size; x++) {
        const edgeY = Math.min(1, Math.min(x, size - 1 - x) / 36);
        const edgeMask = Math.min(edgeX, edgeY);

        // Natural plaster erosion patches using multi-octave noise
        const wearNoise = fbm(x * 0.45 + seed * 19.3, y * 0.45 + seed * 7.7);
        const wearMask = Math.max(0, Math.min(1, (wearNoise - 0.34) * 3.1));
        const paintAlpha = Math.max(0, Math.min(0.84, edgeMask * wearMask * 0.88));

        const idx = (y * size + x) * 4;
        const sr = colData[idx];
        const sg = colData[idx + 1];
        const sb = colData[idx + 2];

        // Desaturate & tone-match the pigment toward pale desert limestone so it isn't overly yellow
        const lumArt = artData[idx] * 0.299 + artData[idx + 1] * 0.587 + artData[idx + 2] * 0.114;
        const ar = (artData[idx] * 0.78 + lumArt * 0.22) * 0.82 + 182 * 0.18;
        const ag = (artData[idx + 1] * 0.78 + lumArt * 0.22) * 0.82 + 170 * 0.18;
        const ab = (artData[idx + 2] * 0.78 + lumArt * 0.22) * 0.82 + 150 * 0.18;

        // Modulate pigment by underlying stone brightness so pores & mortar joints stay visible
        const stoneMod = (sr * 0.3 + sg * 0.59 + sb * 0.11) / 168;
        const pr = Math.min(255, ar * (0.45 + 0.55 * stoneMod));
        const pg = Math.min(255, ag * (0.45 + 0.55 * stoneMod));
        const pb = Math.min(255, ab * (0.45 + 0.55 * stoneMod));

        colData[idx] = Math.round(sr * (1 - paintAlpha) + pr * paintAlpha);
        colData[idx + 1] = Math.round(sg * (1 - paintAlpha) + pg * paintAlpha);
        colData[idx + 2] = Math.round(sb * (1 - paintAlpha) + pb * paintAlpha);

        // Inject subtle carved relief depth only where plaster/carving remains
        const lum = artData[idx] * 0.299 + artData[idx + 1] * 0.587 + artData[idx + 2] * 0.114;
        const relief = (lum - 128) * 0.28 * paintAlpha;
        const hv = Math.max(0, Math.min(255, hgtData[idx] + relief));
        hgtData[idx] = hv;
        hgtData[idx + 1] = hv;
        hgtData[idx + 2] = hv;
      }
    }

    ctxCol.putImageData(colImg, 0, 0);
    ctxHgt.putImageData(hgtImg, 0, 0);

    writeNormalFromHeight(cHgt, cNorm, 2.4);
    colorTex.needsUpdate = true;
    normalTex.needsUpdate = true;
  };
  img.src = url;
}

/**
 * Blends vertical carved Egyptian hieroglyphic writings onto the limestone pillar shaft,
 * keeping horizontal stone drum joints and subtle mineral bands.
 */
function blendPillarWritingsFromUrl(url: string, pillarTex: THREE.CanvasTexture): void {
  if (typeof Image === 'undefined') {
    return;
  }
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const size = 512;
    const cCol = pillarTex.image as HTMLCanvasElement;
    const ctxCol = cCol.getContext('2d');
    if (!ctxCol) {
      return;
    }
    const iw = img.naturalWidth || size;
    const ih = img.naturalHeight || size;
    const stripW = Math.floor(iw * 0.28);
    const [cArt, ctxArt] = makeCanvas(size, size);
    ctxArt.drawImage(img, 0, 0, stripW, ih, 0, 0, 171, size);
    ctxArt.drawImage(img, iw - stripW, 0, stripW, ih, 171, 0, 171, size);
    ctxArt.drawImage(img, 0, 0, stripW, ih, 342, 0, 170, size);

    const colImg = ctxCol.getImageData(0, 0, size, size);
    const colData = colImg.data;
    const artData = ctxArt.getImageData(0, 0, size, size).data;

    for (let y = 0; y < size; y++) {
      // Leave top & bottom band borders as carved stone/mineral bands
      const bandFade = y < 86 || y > 442 ? 0.15 : 1.0;
      for (let x = 0; x < size; x++) {
        const wearNoise = fbm(x * 0.5 + 141.7, y * 0.5 + 73.1);
        const wearMask = Math.max(0, Math.min(1, (wearNoise - 0.30) * 3.0));
        const alpha = Math.max(0, Math.min(0.76, bandFade * wearMask * 0.8));

        const idx = (y * size + x) * 4;
        const sr = colData[idx];
        const sg = colData[idx + 1];
        const sb = colData[idx + 2];

        const lumArt = artData[idx] * 0.299 + artData[idx + 1] * 0.587 + artData[idx + 2] * 0.114;
        const ar = (artData[idx] * 0.72 + lumArt * 0.28) * 0.82 + 180 * 0.18;
        const ag = (artData[idx + 1] * 0.72 + lumArt * 0.28) * 0.82 + 168 * 0.18;
        const ab = (artData[idx + 2] * 0.72 + lumArt * 0.28) * 0.82 + 148 * 0.18;

        const stoneMod = (sr * 0.3 + sg * 0.59 + sb * 0.11) / 168;
        const pr = Math.min(255, ar * (0.45 + 0.55 * stoneMod));
        const pg = Math.min(255, ag * (0.45 + 0.55 * stoneMod));
        const pb = Math.min(255, ab * (0.45 + 0.55 * stoneMod));

        colData[idx] = Math.round(sr * (1 - alpha) + pr * alpha);
        colData[idx + 1] = Math.round(sg * (1 - alpha) + pg * alpha);
        colData[idx + 2] = Math.round(sb * (1 - alpha) + pb * alpha);
      }
    }
    ctxCol.putImageData(colImg, 0, 0);
    pillarTex.needsUpdate = true;
  };
  img.src = url;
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
  alpha = 0.44,
): void {
  ctxCol.strokeStyle = `rgba(58, 40, 22, ${alpha})`;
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
    case 6: // Sun disk with Hill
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

    ctx.strokeStyle = monochromeColor ?? EGYPT_PALETTE.charcoal;
    ctx.lineWidth = monochromeColor ? 1.5 : 2;
    for (let i = 1; i <= 7; i++) {
      const fx = cx + dir * (sunRadius + (i / 8) * wingSpan * 0.85);
      ctx.beginPath();
      ctx.moveTo(fx, cy - sunRadius * 0.35);
      ctx.lineTo(fx + dir * 6, cy + sunRadius * 0.55);
      ctx.stroke();
    }
  }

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
  variant: 'horus' | 'anubis' | 'pharaoh' | 'hathor' | 'osiris' | 'goddess',
  facing: 1 | -1,
  monochrome?: string,
): void {
  ctx.save();
  ctx.translate(cx, footY);
  ctx.scale(facing, 1);

  const skin =
    monochrome ??
    (variant === 'anubis'
      ? EGYPT_PALETTE.charcoal
      : variant === 'osiris'
        ? EGYPT_PALETTE.linen
        : variant === 'hathor' || variant === 'goddess'
          ? '#d69f5c'
          : variant === 'horus'
            ? '#9e532b'
            : '#b85c30');
  const kilt =
    monochrome ??
    (variant === 'anubis'
      ? '#dce3e6'
      : variant === 'osiris'
        ? '#ece5d6'
        : variant === 'hathor'
          ? '#c75924'
          : variant === 'goddess'
            ? EGYPT_PALETTE.terracotta
            : EGYPT_PALETTE.linen);
  const collar = monochrome ?? EGYPT_PALETTE.gold;
  const accent =
    monochrome ??
    (variant === 'horus' || variant === 'hathor' ? EGYPT_PALETTE.carnelian : EGYPT_PALETTE.lapis);
  const outline = monochrome ?? EGYPT_PALETTE.charcoal;

  const h = height;
  ctx.lineWidth = Math.max(1.5, h * 0.015);

  if (variant === 'osiris') {
    // Mummiform white-shrouded Osiris with Atef crown
    ctx.fillStyle = kilt;
    ctx.beginPath();
    ctx.moveTo(-h * 0.12, -h * 0.72);
    ctx.lineTo(h * 0.12, -h * 0.72);
    ctx.lineTo(h * 0.09, -h * 0.03);
    ctx.lineTo(-h * 0.1, -h * 0.03);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.stroke();
  } else if (variant === 'hathor' || variant === 'goddess') {
    // Tall slender sheath dress
    ctx.fillStyle = kilt;
    ctx.beginPath();
    ctx.moveTo(-h * 0.09, -h * 0.66);
    ctx.lineTo(h * 0.09, -h * 0.66);
    ctx.lineTo(h * 0.08, -h * 0.05);
    ctx.lineTo(-h * 0.08, -h * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.stroke();
  } else {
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
  }

  // Broad Usekh gold/lapis collar
  ctx.fillStyle = collar;
  ctx.beginPath();
  ctx.arc(0, -h * 0.72, h * 0.11, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Arms + Staff
  ctx.strokeStyle = skin;
  ctx.lineWidth = h * 0.045;
  ctx.beginPath();
  ctx.moveTo(h * 0.1, -h * 0.69);
  ctx.lineTo(h * 0.24, -h * 0.55);
  ctx.moveTo(-h * 0.1, -h * 0.69);
  ctx.lineTo(-h * 0.2, -h * 0.48);
  ctx.stroke();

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
    ctx.fillStyle = accent;
    ctx.fillRect(-h * 0.09, -h * 0.81, h * 0.06, h * 0.14);
  } else if (variant === 'horus') {
    ctx.fillStyle = monochrome ?? '#755436';
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = monochrome ?? EGYPT_PALETTE.gold;
    ctx.beginPath();
    ctx.moveTo(h * 0.07, -h * 0.84);
    ctx.lineTo(h * 0.18, -h * 0.81);
    ctx.lineTo(h * 0.07, -h * 0.77);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -h * 0.96, h * 0.075, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = collar;
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (variant === 'hathor') {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = monochrome ?? EGYPT_PALETTE.lapis;
    ctx.fillRect(-h * 0.1, -h * 0.84, h * 0.08, h * 0.18);
    // Cow horns + red solar orb
    ctx.strokeStyle = monochrome ?? EGYPT_PALETTE.charcoal;
    ctx.lineWidth = Math.max(2, h * 0.02);
    ctx.beginPath();
    ctx.arc(0, -h * 0.98, h * 0.1, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(0, -h * 0.99, h * 0.075, 0, Math.PI * 2);
    ctx.fill();
  } else if (variant === 'osiris') {
    ctx.fillStyle = monochrome ?? '#7a6345';
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = monochrome ?? EGYPT_PALETTE.ivory;
    ctx.beginPath();
    ctx.moveTo(-h * 0.06, -h * 0.88);
    ctx.lineTo(0, -h * 1.12);
    ctx.lineTo(h * 0.06, -h * 0.88);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -h * 0.82, h * 0.08, 0, Math.PI * 2);
    ctx.fill();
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

/** Mural 1 (Ref 1): Winged Goddess Isis stretching feathered wings toward Seated Hathor + hieroglyph columns. */
function createMuralIsisWingsPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 222, 198, 152, 28, false, true);
  applyBedrockGrain(ctxHgt, size, size, 152, 152, 152, 32, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.28);

  // Vertical black-ruled columns of colorful hieroglyphs across the upper half
  for (let x = 22, col = 0; x < size - 16; x += 36, col++) {
    ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(x - 16, 12);
    ctxCol.lineTo(x - 16, 210);
    ctxCol.stroke();

    const rows = x > 360 ? 2 : 4;
    for (let r = 0; r < rows; r++) {
      const color =
        (col + r) % 3 === 0
          ? EGYPT_PALETTE.turquoise
          : (col + r) % 3 === 1
            ? EGYPT_PALETTE.terracotta
            : EGYPT_PALETTE.umber;
      drawHieroglyph(ctxCol, col * 3 + r, x, 36 + r * 42, 10, color);
      drawHieroglyph(ctxHgt, col * 3 + r, x, 36 + r * 42, 10, 'rgb(92,92,92)');
    }
  }

  // Left & Center Royal Cartouches
  for (const [cx, cy, h] of [
    [34, 385, 110],
    [292, 338, 92],
  ] as const) {
    ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
    ctxCol.lineWidth = 4;
    ctxCol.beginPath();
    ctxCol.roundRect(cx - 18, cy - h / 2, 36, h, 18);
    ctxCol.stroke();
    drawHieroglyph(ctxCol, 6, cx, cy - 20, 9, EGYPT_PALETTE.terracotta);
    drawHieroglyph(ctxCol, 0, cx, cy + 16, 9, EGYPT_PALETTE.turquoise);
  }

  // Kneeling Goddess Isis on the left with sweeping spread multi-tiered feathered wings
  ctxCol.fillStyle = '#c89b60';
  ctxCol.beginPath();
  ctxCol.ellipse(122, 412, 68, 72, 0, Math.PI, Math.PI * 2);
  ctxCol.fill();
  ctxCol.fillStyle = '#b46535';
  ctxCol.beginPath();
  ctxCol.arc(118, 224, 22, 0, Math.PI * 2);
  ctxCol.fill();
  // Dark bob wig + white headband
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.fillRect(88, 204, 34, 62);
  ctxCol.fillStyle = EGYPT_PALETTE.ivory;
  ctxCol.fillRect(90, 214, 42, 6);

  // Two broad sweeping feathered wings
  const wingAngles = [-0.28, 0.34];
  for (const ang of wingAngles) {
    ctxCol.save();
    ctxCol.translate(128, 295);
    ctxCol.rotate(ang);
    // Upper navy covert band
    ctxCol.fillStyle = '#1f2b3d';
    ctxCol.beginPath();
    ctxCol.moveTo(0, -14);
    ctxCol.quadraticCurveTo(110, -24, 206, -4);
    ctxCol.lineTo(192, 22);
    ctxCol.lineTo(0, 12);
    ctxCol.closePath();
    ctxCol.fill();
    // Lower burnt-orange & gold flight feathers
    ctxCol.fillStyle = '#c46b2c';
    ctxCol.beginPath();
    ctxCol.moveTo(0, 12);
    ctxCol.lineTo(192, 22);
    ctxCol.lineTo(182, 54);
    ctxCol.quadraticCurveTo(92, 46, 0, 28);
    ctxCol.closePath();
    ctxCol.fill();
    ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
    ctxCol.lineWidth = 1.6;
    for (let f = 14; f < 190; f += 12) {
      ctxCol.beginPath();
      ctxCol.moveTo(f, -12);
      ctxCol.lineTo(f - 6, 48);
      ctxCol.stroke();
    }
    ctxCol.restore();

    ctxHgt.strokeStyle = 'rgb(215,215,215)';
    ctxHgt.lineWidth = 18;
    ctxHgt.beginPath();
    ctxHgt.moveTo(128, 295);
    ctxHgt.lineTo(318, 295 + Math.sin(ang) * 190);
    ctxHgt.stroke();
  }

  // Right: Seated Hathor on checkered turquoise/terracotta throne
  ctxCol.fillStyle = EGYPT_PALETTE.turquoise;
  ctxCol.fillRect(398, 354, 78, 108);
  ctxCol.strokeStyle = EGYPT_PALETTE.terracotta;
  ctxCol.lineWidth = 4;
  ctxCol.strokeRect(398, 354, 78, 108);
  ctxCol.fillStyle = EGYPT_PALETTE.gold;
  ctxCol.fillRect(320, 462, 188, 34);

  // Hathor body & patterned green-gold dress
  ctxCol.fillStyle = '#738e69';
  ctxCol.fillRect(382, 326, 74, 48);
  ctxCol.fillRect(382, 346, 36, 114);
  ctxCol.fillStyle = '#b46535';
  ctxCol.beginPath();
  ctxCol.arc(412, 212, 20, 0, Math.PI * 2);
  ctxCol.fill();
  ctxCol.fillRect(396, 232, 34, 96);
  // Wig + Cow horns + Solar disk
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.fillRect(416, 198, 28, 62);
  ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
  ctxCol.lineWidth = 5;
  ctxCol.beginPath();
  ctxCol.arc(412, 134, 34, 0.2, Math.PI - 0.2);
  ctxCol.stroke();
  ctxCol.fillStyle = '#cf4d24';
  ctxCol.beginPath();
  ctxCol.arc(412, 128, 26, 0, Math.PI * 2);
  ctxCol.fill();
  // Tall Was scepter
  ctxCol.strokeStyle = EGYPT_PALETTE.umber;
  ctxCol.lineWidth = 5;
  ctxCol.beginPath();
  ctxCol.moveTo(334, 218);
  ctxCol.lineTo(334, 462);
  ctxCol.stroke();

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/** Mural 2 (Ref 2): Weighing of the Heart (Hall of Ma'at) with upper seated tribunal & lower Anubis scale. */
function createMuralWeighingHeartPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 196, 156, 102, 34, false, true);
  applyBedrockGrain(ctxHgt, size, size, 150, 150, 150, 34, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.3);

  // Dark brown top, divider, and bottom registers
  ctxCol.fillStyle = '#603b22';
  ctxCol.fillRect(0, 16, size, 12);
  ctxCol.fillRect(0, 146, size, 10);
  ctxCol.fillRect(0, 474, size, 16);

  // Upper Register: Row of 8 seated judges/deities on small thrones
  for (let i = 0; i < 8; i++) {
    const jx = 34 + i * 58;
    ctxCol.fillStyle = i % 2 === 0 ? EGYPT_PALETTE.umber : EGYPT_PALETTE.lapis;
    ctxCol.fillRect(jx - 14, 96, 26, 44);
    ctxCol.fillStyle = i % 2 === 0 ? EGYPT_PALETTE.ivory : EGYPT_PALETTE.terracotta;
    ctxCol.beginPath();
    ctxCol.moveTo(jx - 10, 82);
    ctxCol.lineTo(jx + 22, 138);
    ctxCol.lineTo(jx - 12, 138);
    ctxCol.closePath();
    ctxCol.fill();
    ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
    ctxCol.beginPath();
    ctxCol.arc(jx - 4, 64, 9, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.strokeStyle = EGYPT_PALETTE.umber;
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(jx + 16, 56);
    ctxCol.lineTo(jx + 16, 138);
    ctxCol.stroke();
  }

  // Lower Register: Vertical sepia hieroglyph script columns in the upper backdrop
  for (let x = 18; x < size - 14; x += 26) {
    ctxCol.strokeStyle = 'rgba(72, 48, 24, 0.5)';
    ctxCol.lineWidth = 1.5;
    ctxCol.beginPath();
    ctxCol.moveTo(x - 10, 164);
    ctxCol.lineTo(x - 10, 310);
    ctxCol.stroke();
    for (let r = 0; r < 4; r++) {
      drawHieroglyph(ctxCol, x + r, x, 182 + r * 30, 7, EGYPT_PALETTE.umber);
    }
  }

  // Center: Great Balance Scale
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.fillRect(244, 242, 10, 224);
  ctxCol.fillRect(216, 452, 66, 16);
  ctxCol.strokeStyle = EGYPT_PALETTE.umber;
  ctxCol.lineWidth = 5;
  ctxCol.beginPath();
  ctxCol.moveTo(168, 244);
  ctxCol.lineTo(334, 244);
  ctxCol.stroke();
  // Scale pans
  for (const px of [168, 334]) {
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(px, 244);
    ctxCol.lineTo(px - 18, 392);
    ctxCol.moveTo(px, 244);
    ctxCol.lineTo(px + 18, 392);
    ctxCol.stroke();
    ctxCol.fillStyle = EGYPT_PALETTE.gold;
    ctxCol.fillRect(px - 20, 392, 40, 8);
  }
  ctxHgt.strokeStyle = 'rgb(215,215,215)';
  ctxHgt.lineWidth = 8;
  ctxHgt.beginPath();
  ctxHgt.moveTo(249, 242);
  ctxHgt.lineTo(249, 466);
  ctxHgt.moveTo(168, 244);
  ctxHgt.lineTo(334, 244);
  ctxHgt.stroke();

  // Kneeling Anubis under the scale
  drawEgyptianFigure(ctxCol, 282, 464, 175, 'anubis', -1);
  // Left: White-robed deceased figure
  ctxCol.fillStyle = EGYPT_PALETTE.linen;
  ctxCol.beginPath();
  ctxCol.moveTo(42, 312);
  ctxCol.lineTo(84, 312);
  ctxCol.lineTo(94, 462);
  ctxCol.lineTo(34, 462);
  ctxCol.closePath();
  ctxCol.fill();
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.beginPath();
  ctxCol.arc(64, 294, 14, 0, Math.PI * 2);
  ctxCol.fill();

  // Right: Thoth & crouching Ammit beast
  drawEgyptianFigure(ctxCol, 404, 464, 185, 'horus', -1);
  ctxCol.fillStyle = '#734e30';
  ctxCol.beginPath();
  ctxCol.ellipse(470, 424, 36, 24, -0.4, 0, Math.PI * 2);
  ctxCol.fill();
  ctxCol.beginPath();
  ctxCol.moveTo(448, 398);
  ctxCol.lineTo(426, 366);
  ctxCol.lineTo(458, 384);
  ctxCol.closePath();
  ctxCol.fill();

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/** Mural 3 (Ref 3): Vibrant polychrome lineup of Osiris, Pharaoh, Hathor, Horus & deities under hieroglyph band. */
function createMuralGodsLineupPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 214, 184, 130, 32, false, true);
  applyBedrockGrain(ctxHgt, size, size, 150, 150, 150, 34, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.28);

  // Top green-turquoise & gold reed kheker frieze
  for (let x = 0, i = 0; x < size; x += 14, i++) {
    ctxCol.fillStyle = i % 2 === 0 ? '#3f6e49' : EGYPT_PALETTE.gold;
    ctxCol.fillRect(x, 6, 10, 34);
  }
  ctxCol.fillStyle = EGYPT_PALETTE.terracotta;
  ctxCol.fillRect(0, 42, size, 6);

  // Upper vertical hieroglyph & cartouche register
  for (let x = 22, c = 0; x < size - 16; x += 38, c++) {
    ctxCol.strokeStyle = 'rgba(48, 36, 22, 0.55)';
    ctxCol.lineWidth = 2;
    ctxCol.beginPath();
    ctxCol.moveTo(x - 16, 52);
    ctxCol.lineTo(x - 16, 132);
    ctxCol.stroke();

    if (c % 3 === 1) {
      ctxCol.strokeStyle = EGYPT_PALETTE.lapis;
      ctxCol.lineWidth = 3;
      ctxCol.beginPath();
      ctxCol.roundRect(x - 11, 58, 22, 68, 11);
      ctxCol.stroke();
    }
    drawHieroglyph(ctxCol, c, x, 76, 8, EGYPT_PALETTE.lapis);
    drawHieroglyph(ctxCol, c + 3, x, 110, 8, EGYPT_PALETTE.charcoal);
  }

  // Six full-height standing figures side-by-side
  const lineup: readonly { x: number; variant: 'osiris' | 'pharaoh' | 'hathor' | 'horus' | 'goddess'; facing: 1 | -1 }[] = [
    { x: 46, variant: 'osiris', facing: 1 },
    { x: 122, variant: 'pharaoh', facing: -1 },
    { x: 196, variant: 'hathor', facing: 1 },
    { x: 280, variant: 'pharaoh', facing: -1 },
    { x: 356, variant: 'horus', facing: 1 },
    { x: 432, variant: 'pharaoh', facing: -1 },
    { x: 486, variant: 'goddess', facing: -1 },
  ];
  for (const fig of lineup) {
    drawEgyptianFigure(ctxCol, fig.x, 474, 285, fig.variant, fig.facing);
    drawEgyptianFigure(ctxHgt, fig.x, 474, 285, fig.variant, fig.facing, 'rgb(212,212,212)');
  }

  // Small vertical glyph columns between figures
  for (const gx of [86, 160, 238, 318, 396]) {
    for (let r = 0; r < 4; r++) {
      drawHieroglyph(ctxCol, gx + r, gx, 310 + r * 36, 8, EGYPT_PALETTE.lapis);
    }
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/**
 * Mural 4 (Ref 4): Solar Barque & Seated Anubis Shrine fresco.
 */
function createMuralProcessionPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 212, 174, 122, 34, false, true);
  applyBedrockGrain(ctxHgt, size, size, 152, 152, 152, 32, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  ctxCol.fillStyle = '#c9b48a';
  ctxCol.fillRect(0, 0, size, 72);
  ctxCol.fillRect(0, 444, size, 68);

  for (let x = 18; x < size; x += 56) {
    ctxCol.fillStyle = EGYPT_PALETTE.oliveReed;
    ctxCol.beginPath();
    ctxCol.ellipse(x, 34, 14, 22, 0, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.fillStyle = EGYPT_PALETTE.terracotta;
    ctxCol.fillRect(x + 22, 18, 12, 34);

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

  ctxCol.fillStyle = 'rgba(235, 198, 130, 0.42)';
  ctxCol.beginPath();
  ctxCol.arc(276, 405, 86, Math.PI, 0);
  ctxCol.fill();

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

  drawEgyptianFigure(ctxCol, 202, 384, 210, 'horus', 1);
  drawEgyptianFigure(ctxCol, 276, 384, 210, 'anubis', -1);
  drawEgyptianFigure(ctxCol, 348, 384, 206, 'pharaoh', -1);

  drawEgyptianFigure(ctxHgt, 202, 384, 210, 'horus', 1, 'rgb(210,210,210)');
  drawEgyptianFigure(ctxHgt, 276, 384, 210, 'anubis', -1, 'rgb(210,210,210)');
  drawEgyptianFigure(ctxHgt, 348, 384, 206, 'pharaoh', -1, 'rgb(210,210,210)');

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
  ctxCol.fillRect(124, 170, 20, 8);
  ctxCol.fillRect(114, 148, 6, 18);

  drawWingedSunDisk(ctxCol, 36, 152, 28, 11);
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

  drawHieroglyph(ctxCol, 0, 158, 170, 18, EGYPT_PALETTE.umber);
  drawHieroglyph(ctxCol, 1, 154, 272, 20, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 1, 424, 166, 22, EGYPT_PALETTE.lapis);
  drawHieroglyph(ctxCol, 0, 412, 232, 20, EGYPT_PALETTE.umber);
  drawHieroglyph(ctxCol, 7, 466, 154, 22, EGYPT_PALETTE.charcoal);

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/** Mural 5 (Ref 5): Royal Couple, Offerings, Winged Scarab & Lush Nile Papyrus Marsh with Fish. */
function createMuralPapyrusNilePair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 214, 188, 146, 30, false, true);
  applyBedrockGrain(ctxHgt, size, size, 150, 150, 150, 32, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.25);

  // Top register: Spotted cattle & reed clumps
  ctxCol.fillStyle = '#b48752';
  ctxCol.fillRect(0, 0, size, 78);
  for (let x = 28; x < size - 20; x += 82) {
    ctxCol.fillStyle = '#5c3d22';
    ctxCol.fillRect(x, 34, 34, 20);
    ctxCol.fillRect(x + 2, 54, 5, 16);
    ctxCol.fillRect(x + 27, 54, 5, 16);
    ctxCol.fillStyle = EGYPT_PALETTE.oliveReed;
    ctxCol.beginPath();
    ctxCol.arc(x + 56, 62, 16, Math.PI, 0);
    ctxCol.fill();
  }
  drawEgyptianBlockBand(ctxCol, 78, 14, size, 20);

  // Left: Seated royal couple in white linen
  ctxCol.fillStyle = EGYPT_PALETTE.linen;
  ctxCol.beginPath();
  ctxCol.moveTo(26, 238);
  ctxCol.lineTo(106, 244);
  ctxCol.lineTo(118, 348);
  ctxCol.lineTo(18, 348);
  ctxCol.closePath();
  ctxCol.fill();
  ctxCol.fillStyle = '#9e532b';
  ctxCol.beginPath();
  ctxCol.arc(46, 218, 12, 0, Math.PI * 2);
  ctxCol.arc(76, 218, 12, 0, Math.PI * 2);
  ctxCol.fill();

  // Winged scarab + Horus + 3 kneeling offering figures + Anubis + Seated Queen
  drawWingedSunDisk(ctxCol, 126, 152, 34, 13);
  drawEgyptianFigure(ctxCol, 178, 352, 190, 'horus', 1);
  drawEgyptianFigure(ctxCol, 386, 352, 186, 'anubis', 1);
  drawEgyptianFigure(ctxHgt, 178, 352, 190, 'horus', 1, 'rgb(210,210,210)');
  drawEgyptianFigure(ctxHgt, 386, 352, 186, 'anubis', 1, 'rgb(210,210,210)');

  for (const kx of [244, 294, 342]) {
    ctxCol.fillStyle = '#9c522c';
    ctxCol.beginPath();
    ctxCol.arc(kx, 268, 10, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.fillStyle = kx === 294 ? '#6f8ea6' : EGYPT_PALETTE.linen;
    ctxCol.beginPath();
    ctxCol.moveTo(kx - 9, 282);
    ctxCol.lineTo(kx + 18, 348);
    ctxCol.lineTo(kx - 16, 348);
    ctxCol.closePath();
    ctxCol.fill();
  }

  // Seated Anubis jackal above kneeling figures + Eye of Horus on right
  ctxCol.fillStyle = EGYPT_PALETTE.lapis;
  ctxCol.fillRect(284, 188, 66, 24);
  ctxCol.fillStyle = EGYPT_PALETTE.charcoal;
  ctxCol.beginPath();
  ctxCol.ellipse(314, 178, 22, 10, 0, 0, Math.PI * 2);
  ctxCol.fill();
  drawHieroglyph(ctxCol, 1, 444, 184, 24, EGYPT_PALETTE.lapis);

  // Bottom Nile Marsh Frieze: Blue-grey water + fan-shaped papyrus/lotus umbels + Nile fish
  ctxCol.fillStyle = '#8b834e';
  ctxCol.fillRect(0, 382, size, 32);
  ctxCol.fillStyle = '#6c8aa3';
  ctxCol.fillRect(0, 414, size, 98);

  for (let x = 20; x < 395; x += 48) {
    ctxCol.fillStyle = EGYPT_PALETTE.ivory;
    ctxCol.beginPath();
    ctxCol.moveTo(x, 488);
    ctxCol.arc(x, 456, 24, Math.PI * 1.1, Math.PI * 1.9);
    ctxCol.closePath();
    ctxCol.fill();
    ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
    ctxCol.lineWidth = 1.6;
    ctxCol.stroke();

    ctxCol.fillStyle = EGYPT_PALETTE.ochre;
    ctxCol.beginPath();
    ctxCol.arc(x + 22, 474, 14, Math.PI * 1.1, Math.PI * 1.9);
    ctxCol.fill();
  }
  // Nile Fish at bottom right
  for (const [fx, fy] of [
    [432, 454],
    [474, 482],
    [416, 488],
  ] as const) {
    ctxCol.fillStyle = '#c4d0d8';
    ctxCol.beginPath();
    ctxCol.ellipse(fx, fy, 18, 9, 0, 0, Math.PI * 2);
    ctxCol.fill();
    ctxCol.strokeStyle = EGYPT_PALETTE.charcoal;
    ctxCol.stroke();
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.8)];
}

/**
 * Carved sandstone hieroglyphic relief wall with Winged Sun Disk, vertical cartouches, and deities.
 */
function createMuralHieroglyphsPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(ctxCol, size, size, 198, 162, 112, 42, false, true);
  applyBedrockGrain(ctxHgt, size, size, 148, 148, 148, 46, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256);

  drawEgyptianBlockBand(ctxCol, 14, 14, size, 24);
  drawWingedSunDisk(ctxCol, 256, 76, 188, 22);
  drawWingedSunDisk(ctxHgt, 256, 76, 188, 22, 'rgb(225,225,225)');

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

  drawEgyptianFigure(ctxCol, 200, 405, 220, 'anubis', 1);
  drawEgyptianFigure(ctxCol, 312, 405, 220, 'horus', -1);
  drawEgyptianFigure(ctxHgt, 200, 405, 220, 'anubis', 1, 'rgb(215,215,215)');
  drawEgyptianFigure(ctxHgt, 312, 405, 220, 'horus', -1, 'rgb(215,215,215)');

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

/** Helper creating clean ashlar sandstone wall-top base (uncolored carved stone for top-down view). */
function createTopBaseCanvases(): [HTMLCanvasElement, CanvasRenderingContext2D, HTMLCanvasElement, CanvasRenderingContext2D] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  applyBedrockGrain(
    ctxCol,
    size,
    size,
    EGYPT_PALETTE.sandstoneR + 6,
    EGYPT_PALETTE.sandstoneG + 6,
    EGYPT_PALETTE.sandstoneB + 4,
    40,
    false,
    true,
  );
  applyBedrockGrain(ctxHgt, size, size, 150, 150, 150, 56, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.36);

  return [cCol, ctxCol, cHgt, ctxHgt];
}

/** Clean uncolored sandstone ashlar coping blocks (no drawing) for spacing out top-down reliefs. */
function createWallTopPlainPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, , cHgt] = createTopBaseCanvases();
  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.4)];
}

/** Uncolored carved Winged Sun Disk on ashlar sandstone wall top (Image 6 top & upper-left walls). */
function createWallTopReliefPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol, cHgt, ctxHgt] = createTopBaseCanvases();

  drawWingedSunDisk(ctxCol, 256, 240, 212, 28, EGYPT_PALETTE.carvedShadow);
  drawWingedSunDisk(ctxHgt, 256, 240, 212, 28, 'rgb(74,74,74)');

  for (let i = 0; i < 6; i++) {
    drawHieroglyph(ctxCol, i, 76 + i * 72, 392, 16, EGYPT_PALETTE.carvedSoft);
    drawHieroglyph(ctxHgt, i, 76 + i * 72, 392, 16, 'rgb(88,88,88)');
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

/** Uncolored carved Scarab Beetle medallion on ashlar sandstone wall top (Image 6 upper-left vertical wall). */
function createWallTopScarabPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol, cHgt, ctxHgt] = createTopBaseCanvases();

  ctxCol.strokeStyle = EGYPT_PALETTE.carvedSoft;
  ctxCol.lineWidth = 5;
  ctxCol.beginPath();
  ctxCol.arc(256, 256, 156, 0, Math.PI * 2);
  ctxCol.stroke();

  ctxHgt.strokeStyle = 'rgb(84,84,84)';
  ctxHgt.lineWidth = 6;
  ctxHgt.beginPath();
  ctxHgt.arc(256, 256, 156, 0, Math.PI * 2);
  ctxHgt.stroke();

  drawHieroglyph(ctxCol, 2, 256, 256, 108, EGYPT_PALETTE.carvedShadow);
  drawHieroglyph(ctxHgt, 2, 256, 256, 108, 'rgb(66,66,66)');

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.2)];
}

/** Uncolored carved Deities + Winged Sun Disk frieze on wall top (Image 6 central wall). */
function createWallTopDeitiesPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol, cHgt, ctxHgt] = createTopBaseCanvases();

  drawWingedSunDisk(ctxCol, 256, 184, 146, 22, EGYPT_PALETTE.carvedShadow);
  drawWingedSunDisk(ctxHgt, 256, 184, 146, 22, 'rgb(76,76,76)');

  drawEgyptianFigure(ctxCol, 86, 412, 210, 'horus', 1, EGYPT_PALETTE.carvedShadow);
  drawEgyptianFigure(ctxCol, 426, 412, 210, 'anubis', -1, EGYPT_PALETTE.carvedShadow);

  drawEgyptianFigure(ctxHgt, 86, 412, 210, 'horus', 1, 'rgb(72,72,72)');
  drawEgyptianFigure(ctxHgt, 426, 412, 210, 'anubis', -1, 'rgb(72,72,72)');

  for (let r = 0; r < 3; r++) {
    drawHieroglyph(ctxCol, r * 2, 184, 336 + r * 38, 12, EGYPT_PALETTE.carvedSoft);
    drawHieroglyph(ctxCol, r * 2 + 1, 328, 336 + r * 38, 12, EGYPT_PALETTE.carvedSoft);
  }

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

/** Uncolored carved Eye of Horus, Ankh & hieroglyphs etched into sandstone wall top. */
function createWallTopSymbolsPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const [cCol, ctxCol, cHgt, ctxHgt] = createTopBaseCanvases();

  drawHieroglyph(ctxCol, 1, 256, 178, 66, EGYPT_PALETTE.carvedShadow);
  drawHieroglyph(ctxCol, 0, 152, 344, 52, EGYPT_PALETTE.carvedShadow);
  drawHieroglyph(ctxCol, 5, 360, 344, 52, EGYPT_PALETTE.carvedShadow);

  drawHieroglyph(ctxHgt, 1, 256, 178, 66, 'rgb(70,70,70)');
  drawHieroglyph(ctxHgt, 0, 152, 344, 52, 'rgb(70,70,70)');
  drawHieroglyph(ctxHgt, 5, 360, 344, 52, 'rgb(70,70,70)');

  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 3.0)];
}

function createCeilingPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  // Weathered overhead limestone rock-cut ceiling slabs (slightly darker than walls)
  applyBedrockGrain(ctxCol, size, size, 138, 128, 114, 42, false, true);
  applyBedrockGrain(ctxHgt, size, size, 136, 136, 136, 86, true, true);

  // Coffered stone slab joints
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.45);

  // Subtle soot/age patina & recessed stone coffer borders (no cartoon stars)
  for (let y = 0; y < size; y += 128) {
    for (let x = 0; x < size; x += 256) {
      const offset = ((y / 128) % 2) * 128;
      const sx = (x + offset) % size;
      const tone = (noise2d(sx * 0.13, y * 0.17) - 0.5) * 18;
      ctxCol.fillStyle = tone > 0 ? `rgba(185, 170, 148, 0.08)` : `rgba(54, 44, 34, 0.10)`;
      ctxCol.fillRect(sx + 6, y + 6, 244, 116);

      ctxCol.strokeStyle = 'rgba(64, 52, 38, 0.30)';
      ctxCol.lineWidth = 2;
      ctxCol.strokeRect(sx + 12, y + 12, 232, 104);

      ctxHgt.strokeStyle = 'rgb(72, 72, 72)';
      ctxHgt.lineWidth = 3;
      ctxHgt.strokeRect(sx + 12, y + 12, 232, 104);
    }
  }

  return [
    asColorTex(cCol, 6, 6),
    heightCanvasToNormalTex(cHgt, 3.0, 6, 6),
  ];
}

function createFloorPair(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);

  // Worn pale desert limestone flagstones
  applyBedrockGrain(ctxCol, size, size, 152, 142, 126, 40, false, false);
  applyBedrockGrain(ctxHgt, size, size, 154, 154, 154, 64, true, false);

  // Staggered flagstone rows of varying slab widths (real tomb masonry)
  const rowHeights = [128, 96, 160, 128];
  let curY = 0;
  for (let r = 0; r < rowHeights.length; r++) {
    const rh = rowHeights[r];
    const colW = r % 2 === 0 ? 170 : 128;
    const offset = (r % 2) * 64;

    for (let x = -offset; x < size; x += colW) {
      const sx = Math.max(0, x);
      const sw = Math.min(size - sx, x + colW - sx);
      if (sw <= 4) continue;

      // Subtle per-flagstone tonal variation
      const n = noise2d(r * 7.3 + x * 0.11, curY * 0.19);
      ctxCol.fillStyle = n > 0.5
        ? `rgba(192, 180, 158, ${(n - 0.5) * 0.22})`
        : `rgba(74, 64, 52, ${(0.5 - n) * 0.20})`;
      ctxCol.fillRect(sx + 3, curY + 3, sw - 6, rh - 6);

      // Subtle bevel highlight & shadow on slab edges
      ctxCol.strokeStyle = 'rgba(205, 192, 168, 0.18)';
      ctxCol.lineWidth = 2;
      ctxCol.strokeRect(sx + 4, curY + 4, sw - 8, rh - 8);

      // Recessed mortar joint with fine sand dust
      ctxCol.strokeStyle = 'rgba(62, 52, 40, 0.52)';
      ctxCol.lineWidth = 4;
      ctxCol.strokeRect(sx, curY, sw, rh);

      ctxHgt.strokeStyle = 'rgb(34, 34, 34)';
      ctxHgt.lineWidth = 5;
      ctxHgt.strokeRect(sx, curY, sw, rh);
    }
    curY += rh;
  }

  return [
    asColorTex(cCol, 7, 7),
    heightCanvasToNormalTex(cHgt, 2.8, 7, 7),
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

function createPillarPharaonicTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = makeCanvas(size, size);
  applyBedrockGrain(ctx, size, size, 180, 168, 148, 38, false, true);

  // Subtle vertical sandstone fluting
  for (let x = 0; x < size; x += 24) {
    const fluteGrad = ctx.createLinearGradient(x, 0, x + 24, 0);
    fluteGrad.addColorStop(0, 'rgba(62, 42, 22, 0.16)');
    fluteGrad.addColorStop(0.5, 'rgba(232, 204, 154, 0.10)');
    fluteGrad.addColorStop(1, 'rgba(62, 42, 22, 0.16)');
    ctx.fillStyle = fluteGrad;
    ctx.fillRect(x, 0, 24, size);
  }

  // Carved stone drum joints
  ctx.strokeStyle = 'rgba(54, 36, 20, 0.42)';
  ctx.lineWidth = 3;
  for (const sy of [92, 214, 342, 440]) {
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(size, sy);
    ctx.stroke();
  }

  // Worn, muted ochre & faded mineral bands (no cartoon figures)
  ctx.fillStyle = 'rgba(158, 63, 39, 0.28)';
  ctx.fillRect(0, 44, size, 14);
  ctx.fillStyle = 'rgba(35, 82, 112, 0.24)';
  ctx.fillRect(0, 62, size, 12);
  ctx.fillStyle = 'rgba(180, 134, 62, 0.25)';
  ctx.fillRect(0, 446, size, 16);

  return asColorTex(canvas);
}

function createPillarCapitalTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  applyBedrockGrain(ctx, 512, 256, 182, 170, 150, 34);

  // Subtle carved lotus-petal reliefs in weathered sandstone with faded mineral traces
  const petalW = 32;
  for (let x = 0, i = 0; x < 512; x += petalW, i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(45, 118, 124, 0.24)' : 'rgba(158, 63, 39, 0.22)';
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.quadraticCurveTo(x + petalW * 0.15, 70, x + petalW * 0.5, 42);
    ctx.quadraticCurveTo(x + petalW * 0.85, 70, x + petalW, 256);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(62, 44, 24, 0.45)';
    ctx.lineWidth = 2;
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
  applyBedrockGrain(ctxCol, 512, 128, 182, 170, 150, 36);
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
  applyBedrockGrain(ctx, 128, 256, 180, 168, 148, 34);

  ctx.strokeStyle = EGYPT_PALETTE.gold;
  ctx.lineWidth = 5;
  ctx.strokeRect(8, 8, 112, 240);
  ctx.strokeStyle = EGYPT_PALETTE.lapis;
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 14, 100, 228);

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
  applyBedrockGrain(ctxCol, 256, 128, 174, 162, 144, 36);
  applyBedrockGrain(ctxHgt, 256, 128, 122, 122, 122, 42, true);

  ctxCol.strokeStyle = EGYPT_PALETTE.gold;
  ctxCol.lineWidth = 5;
  ctxCol.strokeRect(6, 6, 244, 116);

  ctxHgt.strokeStyle = 'rgb(228, 228, 228)';
  ctxHgt.lineWidth = 6;
  ctxHgt.strokeRect(6, 6, 244, 116);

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
  applyBedrockGrain(ctx, 256, 256, 186, 174, 152, 34, false, true);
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
  const grad = ctx.createRadialGradient(c, c, c * 0.68, c, c, c);
  grad.addColorStop(0, 'rgba(220, 60, 20, 0)');
  grad.addColorStop(0.55, 'rgba(255, 92, 28, 0.55)');
  grad.addColorStop(0.85, 'rgba(180, 30, 12, 0.25)');
  grad.addColorStop(1, 'rgba(120, 16, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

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

function createLimestonePairForMural(): [THREE.CanvasTexture, THREE.CanvasTexture] {
  const size = 512;
  const [cCol, ctxCol] = makeCanvas(size, size);
  const [cHgt, ctxHgt] = makeCanvas(size, size);
  applyBedrockGrain(ctxCol, size, size, 182, 170, 150, 34, false, true);
  applyBedrockGrain(ctxHgt, size, size, 148, 148, 148, 34, true, true);
  drawAshlarJoints(ctxCol, ctxHgt, size, 128, 256, 0.42);
  return [asColorTex(cCol), heightCanvasToNormalTex(cHgt, 2.4)];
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
  const [muralProcession, muralProcessionNormal] = createLimestonePairForMural();
  const [muralHieroglyphs, muralHieroglyphsNormal] = createLimestonePairForMural();
  const [muralIsisWings, muralIsisWingsNormal] = createLimestonePairForMural();
  const [muralWeighingHeart, muralWeighingHeartNormal] = createLimestonePairForMural();
  const [muralGodsLineup, muralGodsLineupNormal] = createMuralGodsLineupPair();
  const [muralPapyrusNile, muralPapyrusNileNormal] = createMuralPapyrusNilePair();
  const [muralAnubisBier, muralAnubisBierNormal] = createLimestonePairForMural();
  const [muralSolarBarque, muralSolarBarqueNormal] = createLimestonePairForMural();
  const [muralOsirisCourt, muralOsirisCourtNormal] = createLimestonePairForMural();
  const [muralLapisQueen, muralLapisQueenNormal] = createLimestonePairForMural();
  const [wallWritings, wallWritingsNormal] = createLimestonePairForMural();

  blendMuralFromUrl('/murals/mural-procession.jpg', muralProcession, muralProcessionNormal, 11);
  blendMuralFromUrl('/murals/mural-hieroglyphs.jpg', muralHieroglyphs, muralHieroglyphsNormal, 23);
  blendMuralFromUrl('/murals/mural-isis-wings.jpg', muralIsisWings, muralIsisWingsNormal, 37);
  blendMuralFromUrl('/murals/mural-weighing-heart.jpg', muralWeighingHeart, muralWeighingHeartNormal, 41);
  blendMuralFromUrl('/murals/mural-anubis-bier.jpg', muralAnubisBier, muralAnubisBierNormal, 53);
  blendMuralFromUrl('/murals/mural-solar-barque.jpg', muralSolarBarque, muralSolarBarqueNormal, 79);
  blendMuralFromUrl('/murals/mural-osiris-court.jpg', muralOsirisCourt, muralOsirisCourtNormal, 89);
  blendMuralFromUrl('/murals/mural-lapis-queen.jpg', muralLapisQueen, muralLapisQueenNormal, 97);
  blendMuralFromUrl('/murals/mural-hieroglyphs.jpg', wallWritings, wallWritingsNormal, 103, true);
  blendPillarWritingsFromUrl('/murals/mural-hieroglyphs.jpg', pillarFluted);
  const [wallTopPlain, wallTopPlainNormal] = createWallTopPlainPair();
  const [wallTopRelief, wallTopReliefNormal] = createWallTopReliefPair();
  const [wallTopScarab, wallTopScarabNormal] = createWallTopScarabPair();
  const [wallTopDeities, wallTopDeitiesNormal] = createWallTopDeitiesPair();
  const [wallTopSymbols, wallTopSymbolsNormal] = createWallTopSymbolsPair();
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
    muralIsisWings,
    muralIsisWingsNormal,
    muralWeighingHeart,
    muralWeighingHeartNormal,
    muralGodsLineup,
    muralGodsLineupNormal,
    muralPapyrusNile,
    muralPapyrusNileNormal,
    muralAnubisBier,
    muralAnubisBierNormal,
    muralSolarBarque,
    muralSolarBarqueNormal,
    muralOsirisCourt,
    muralOsirisCourtNormal,
    muralLapisQueen,
    muralLapisQueenNormal,
    wallWritings,
    wallWritingsNormal,
    wallTopPlain,
    wallTopPlainNormal,
    wallTopRelief,
    wallTopReliefNormal,
    wallTopScarab,
    wallTopScarabNormal,
    wallTopDeities,
    wallTopDeitiesNormal,
    wallTopSymbols,
    wallTopSymbolsNormal,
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
      muralIsisWings.dispose();
      muralIsisWingsNormal.dispose();
      muralWeighingHeart.dispose();
      muralWeighingHeartNormal.dispose();
      muralGodsLineup.dispose();
      muralGodsLineupNormal.dispose();
      muralPapyrusNile.dispose();
      muralPapyrusNileNormal.dispose();
      muralAnubisBier.dispose();
      muralAnubisBierNormal.dispose();
      muralSolarBarque.dispose();
      muralSolarBarqueNormal.dispose();
      muralOsirisCourt.dispose();
      muralOsirisCourtNormal.dispose();
      muralLapisQueen.dispose();
      muralLapisQueenNormal.dispose();
      wallWritings.dispose();
      wallWritingsNormal.dispose();
      wallTopPlain.dispose();
      wallTopPlainNormal.dispose();
      wallTopRelief.dispose();
      wallTopReliefNormal.dispose();
      wallTopScarab.dispose();
      wallTopScarabNormal.dispose();
      wallTopDeities.dispose();
      wallTopDeitiesNormal.dispose();
      wallTopSymbols.dispose();
      wallTopSymbolsNormal.dispose();
      sand.dispose();
      pitRunes.dispose();
      dustSprite.dispose();
    },
  };
}

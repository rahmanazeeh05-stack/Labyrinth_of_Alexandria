import * as THREE from 'three';
import { CellType } from '../../models/game.models';
import { KomElShoqafaTextureSet } from './kom-el-shoqafa-textures';

export const KOM_CELL_SIZE = 3;
export const KOM_WALL_HEIGHT = 2.9;

/** Something that spins every frame (the loophole vortex). */
export interface Spinner {
  readonly object: THREE.Object3D;
  /** Radians per second around the object's own z axis. */
  readonly speed: number;
}

/** A glow whose opacity breathes between base and base + amplitude. */
export interface Pulse {
  readonly material: THREE.MeshBasicMaterial | THREE.SpriteMaterial;
  readonly base: number;
  readonly amplitude: number;
  readonly speed: number;
  readonly phase: number;
}

/** What the board animates after the scene is built: the scene itself stays static. */
export interface SceneEffects {
  readonly spinners: Spinner[];
  readonly pulses: Pulse[];
}

export function createSceneEffects(): SceneEffects {
  return { spinners: [], pulses: [] };
}

// Colour language, so the three special cells are never mistaken for each other:
//   exit     = tall golden-white light shaft (visible from far away)
//   loophole = spinning cyan vortex (a teleport)
//   pit      = pitch black void inside a glowing red rune ring (it costs a life)
const EXIT_LIGHT = 0xffe9b0;
const LOOPHOLE_GLOW = 0x6fe6ff;
const PIT_WARNING = 0xd9341c;

// One shared swirl texture. disposeObjectTree never disposes maps, so rebuilding the maze keeps it.
let swirlTexture: THREE.CanvasTexture | null = null;

function getSwirlTexture(): THREE.CanvasTexture {
  if (swirlTexture) {
    return swirlTexture;
  }
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const c = size / 2;
  const core = ctx.createRadialGradient(c, c, 0, c, c, c);
  core.addColorStop(0, 'rgba(230, 252, 255, 0.95)');
  core.addColorStop(0.25, 'rgba(120, 225, 255, 0.55)');
  core.addColorStop(1, 'rgba(40, 120, 200, 0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm++) {
    ctx.beginPath();
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const angle = arm * (Math.PI / 2) + t * Math.PI * 2.6;
      const r = 8 + t * (c - 14);
      const x = c + Math.cos(angle) * r;
      const y = c + Math.sin(angle) * r;
      if (t === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.strokeStyle = 'rgba(190, 245, 255, 0.85)';
    ctx.lineWidth = 7;
    ctx.stroke();
  }
  swirlTexture = new THREE.CanvasTexture(canvas);
  swirlTexture.colorSpace = THREE.SRGBColorSpace;
  return swirlTexture;
}

interface SharedMaterials {
  readonly wall: THREE.MeshStandardMaterial;
  readonly wallTopPlain: THREE.MeshStandardMaterial;
  readonly wallTopRelief: THREE.MeshStandardMaterial;
  readonly wallTopScarab: THREE.MeshStandardMaterial;
  readonly wallTopDeities: THREE.MeshStandardMaterial;
  readonly wallTopSymbols: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly floor: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly pillarShaft: THREE.MeshStandardMaterial;
  readonly pillarCapital: THREE.MeshStandardMaterial;
  readonly lintel: THREE.MeshStandardMaterial;
  readonly serpent: THREE.MeshStandardMaterial;
  readonly sarcophagus: THREE.MeshStandardMaterial;
  readonly muralProcession: THREE.MeshStandardMaterial;
  readonly muralHieroglyphs: THREE.MeshStandardMaterial;
  readonly muralIsisWings: THREE.MeshStandardMaterial;
  readonly muralWeighingHeart: THREE.MeshStandardMaterial;
  readonly muralGodsLineup: THREE.MeshStandardMaterial;
  readonly muralPapyrusNile: THREE.MeshStandardMaterial;
  readonly sand: THREE.MeshStandardMaterial;
  readonly alabaster: THREE.MeshStandardMaterial;
  readonly terracotta: THREE.MeshStandardMaterial;
  readonly darkStone: THREE.MeshStandardMaterial;
  readonly darkRecess: THREE.MeshStandardMaterial;
  readonly bronze: THREE.MeshStandardMaterial;
  readonly gold: THREE.MeshStandardMaterial;
  readonly flame: THREE.MeshBasicMaterial;
}

function isOpenCell(cells: readonly (readonly CellType[])[], x: number, y: number): boolean {
  if (y < 0 || y >= cells.length || x < 0 || x >= cells[0].length) {
    return false;
  }
  return cells[y][x] !== 'WALL';
}

function countOpenNeighbors(
  cells: readonly (readonly CellType[])[],
  x: number,
  y: number,
): number {
  let count = 0;
  if (isOpenCell(cells, x, y - 1)) count++;
  if (isOpenCell(cells, x, y + 1)) count++;
  if (isOpenCell(cells, x - 1, y)) count++;
  if (isOpenCell(cells, x + 1, y)) count++;
  return count;
}

/** Builds a Pharaonic temple column with carved plinth, hieroglyphic shaft, and painted lotus capital. */
function buildPillar(wx: number, wz: number, mats: SharedMaterials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.24, 1.58), mats.trim);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.085, 12, 24), mats.trim);
  torus.rotation.x = Math.PI / 2;
  torus.position.y = 0.27;
  group.add(torus);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.63, KOM_WALL_HEIGHT - 0.92, 24),
    mats.pillarShaft,
  );
  shaft.position.y = 0.28 + (KOM_WALL_HEIGHT - 0.92) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Carved bronze & stone necking collar rings
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 24), mats.gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = KOM_WALL_HEIGHT - 0.64;
  group.add(collar);

  // Flared Egyptian lotus-papyrus capital with painted petal motif
  const capital = new THREE.Mesh(
    new THREE.CylinderGeometry(0.86, 0.54, 0.44, 24),
    mats.pillarCapital,
  );
  capital.position.y = KOM_WALL_HEIGHT - 0.4;
  capital.castShadow = true;
  group.add(capital);

  const abacus = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.18, 1.58), mats.trim);
  abacus.position.y = KOM_WALL_HEIGHT - 0.09;
  abacus.castShadow = true;
  abacus.receiveShadow = true;
  group.add(abacus);

  return group;
}

/** Builds a small Egyptian canopic/amphora jar (placed in niches or tucked at wall bases). */
function buildCanopicJar(
  variant: 'alabaster' | 'terracotta',
  scale: number,
  mats: SharedMaterials,
): THREE.Group {
  const jar = new THREE.Group();
  const bodyMat = variant === 'alabaster' ? mats.alabaster : mats.terracotta;

  const vessel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08 * scale, 0.052 * scale, 0.24 * scale, 12),
    bodyMat,
  );
  vessel.position.y = 0.12 * scale;
  vessel.castShadow = true;
  jar.add(vessel);

  const rim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062 * scale, 0.078 * scale, 0.04 * scale, 12),
    mats.gold,
  );
  rim.position.y = 0.25 * scale;
  jar.add(rim);

  const lid = new THREE.Mesh(
    new THREE.SphereGeometry(0.056 * scale, 10, 10),
    variant === 'alabaster' ? mats.darkStone : mats.gold,
  );
  lid.scale.set(0.95, 1.25, 0.95);
  lid.position.y = 0.3 * scale;
  jar.add(lid);

  return jar;
}

/** Builds a glowing Egyptian oil-offering bowl for niches and shrines. */
function buildOfferingBowl(
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
): THREE.Group {
  const group = new THREE.Group();
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.065, 0.08, 12), mats.bronze);
  bowl.position.y = 0.04;
  group.add(bowl);

  const ember = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 10), mats.flame);
  ember.position.y = 0.08;
  group.add(ember);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb854,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.15, 8), flameMat);
  flame.position.y = 0.15;
  group.add(flame);

  if (effects) {
    effects.pulses.push({
      material: flameMat,
      base: 0.72,
      amplitude: 0.25,
      speed: 5.8,
      phase,
    });
  }

  return group;
}

/** Builds a standing bronze Egyptian tripod brazier tucked neatly near chamber walls or portals. */
function buildFloorBrazier(
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.08, 12), mats.bronze);
  base.position.y = 0.04;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.42, 10), mats.bronze);
  stem.position.y = 0.28;
  stem.castShadow = true;
  group.add(stem);

  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.12, 0.13, 14), mats.bronze);
  basin.position.y = 0.54;
  basin.castShadow = true;
  group.add(basin);

  const coals = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.04, 12), mats.flame);
  coals.position.y = 0.6;
  group.add(coals);

  const fireMat = new THREE.MeshBasicMaterial({
    color: 0xffaa44,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 10), fireMat);
  fire.position.y = 0.72;
  group.add(fire);

  if (effects) {
    effects.pulses.push({
      material: fireMat,
      base: 0.7,
      amplitude: 0.28,
      speed: 6.4,
      phase,
    });
  }

  return group;
}

function buildSpiralStaircase(wx: number, wz: number, mats: SharedMaterials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  // The staircase hangs in the shaft ABOVE head height. The explorer is lowered into the
  // open middle of the cell, so the first-person camera never starts inside a column or a step.
  const clearance = 2.05;
  const top = KOM_WALL_HEIGHT - 0.1;
  const coreHeight = top - clearance;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, coreHeight, 20), mats.wall);
  core.position.y = clearance + coreHeight / 2;
  core.castShadow = true;
  group.add(core);

  const stepCount = 10;
  const rise = (top - clearance - 0.1) / (stepCount - 1);
  for (let i = 0; i < stepCount; i++) {
    const angle = (i / stepCount) * Math.PI * 3;
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.13, 0.38), mats.trim);
    const radius = 0.74;
    step.position.set(Math.cos(angle) * radius, clearance + 0.08 + i * rise, Math.sin(angle) * radius);
    step.rotation.y = -angle;
    step.castShadow = true;
    step.receiveShadow = true;
    group.add(step);
  }

  const rotundaWall = new THREE.Mesh(
    new THREE.CylinderGeometry(1.36, 1.36, 3.0, 32, 1, true),
    new THREE.MeshStandardMaterial({
      map: mats.muralHieroglyphs.map,
      normalMap: mats.muralHieroglyphs.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.9,
      side: THREE.BackSide,
    }),
  );
  rotundaWall.position.y = KOM_WALL_HEIGHT + 1.45;
  group.add(rotundaWall);

  // Subtle perimeter sand drift ring on the entrance floor
  const sandRing = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.42, 24), mats.sand);
  sandRing.rotation.x = -Math.PI / 2;
  sandRing.position.y = 0.015;
  group.add(sandRing);

  // Subtle descending shaft light cone
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.35, KOM_WALL_HEIGHT + 2.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xf3e1c4,
      transparent: true,
      opacity: 0.055,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  beam.position.y = (KOM_WALL_HEIGHT + 2.2) / 2;
  group.add(beam);

  const shaftLight = new THREE.PointLight(0xf0dfc2, 1.8, 13, 1.4);
  shaftLight.position.set(0, KOM_WALL_HEIGHT + 1.9, 0);
  group.add(shaftLight);

  return group;
}

function glowMaterial(color: number, opacity: number): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false, // fog would swallow the light: the exit must be seen from far down a corridor
  });
}

/** Monumental Pharaonic Pylon Exit Gate with winged sun disk, flanking braziers, and daylight shaft. */
function buildMonumentalExit(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  textures: KomElShoqafaTextureSet,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const step = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.13, 1.05), mats.trim);
  step.position.set(0, 0.065, 0.15);
  step.receiveShadow = true;
  group.add(step);

  // Flanking Pharaonic pylon jambs + serpent/hieroglyph reliefs + flanking braziers
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.12, 0.64), mats.wall);
    jamb.position.set(side * 0.98, 1.06, 0);
    jamb.castShadow = true;
    group.add(jamb);

    const relief = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.82), mats.serpent);
    relief.position.set(side * 0.98, 1.06, 0.33);
    group.add(relief);

    const brazier = buildFloorBrazier(mats, effects, wx + side);
    brazier.scale.setScalar(0.85);
    brazier.position.set(side * 1.15, 0.12, 0.56);
    group.add(brazier);
  }

  // Carved winged sun disk + polychrome Egyptian cornice lintel
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.5, 0.68), mats.lintel);
  lintel.position.set(0, 2.35, 0);
  lintel.castShadow = true;
  group.add(lintel);

  // Flared Egyptian cavetto cornice crown
  const cavetto = new THREE.Mesh(new THREE.BoxGeometry(2.78, 0.24, 0.78), mats.trim);
  cavetto.position.set(0, 2.72, 0);
  cavetto.castShadow = true;
  group.add(cavetto);

  const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.06, 0.72), mats.gold);
  goldTrim.position.set(0, 2.59, 0);
  group.add(goldTrim);

  // --- Daylight pouring out of the exit -------------------------------------------------
  const shaftOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.15, KOM_WALL_HEIGHT, 24, 1, true),
    glowMaterial(EXIT_LIGHT, 0.2),
  );
  shaftOuter.position.y = KOM_WALL_HEIGHT / 2;
  group.add(shaftOuter);

  const shaftInner = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 0.6, KOM_WALL_HEIGHT, 20, 1, true),
    glowMaterial(0xffffff, 0.3),
  );
  shaftInner.position.y = KOM_WALL_HEIGHT / 2;
  group.add(shaftInner);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(1.45, 28), glowMaterial(EXIT_LIGHT, 0.5));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.035;
  group.add(pool);

  const haloMaterial = new THREE.SpriteMaterial({
    map: textures.dustSprite,
    color: EXIT_LIGHT,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.scale.set(6.5, 6.5, 1);
  halo.position.y = 1.45;
  group.add(halo);

  if (effects) {
    effects.pulses.push(
      { material: shaftOuter.material as THREE.MeshBasicMaterial, base: 0.16, amplitude: 0.1, speed: 1.6, phase: wx },
      { material: pool.material as THREE.MeshBasicMaterial, base: 0.4, amplitude: 0.2, speed: 1.6, phase: wx },
      { material: haloMaterial, base: 0.8, amplitude: 0.2, speed: 1.6, phase: wx },
    );
  }

  const exitLight = new THREE.PointLight(0xffe2a8, 3.4, 20, 1.4);
  exitLight.position.set(0, 1.7, 0.2);
  group.add(exitLight);

  return group;
}

/** A cursed pit: pitch black void inside a carved stone rim with glowing crimson Egyptian runes. */
function buildPit(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  textures: KomElShoqafaTextureSet,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const coping = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 1.14, 0.48, 24, 1, true), mats.darkStone);
  coping.position.y = 0.24;
  coping.castShadow = true;
  group.add(coping);

  // Dark carved stone rim ring
  const rimRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.24, 28), mats.darkStone);
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.48;
  rimRing.receiveShadow = true;
  group.add(rimRing);

  // Four corner stone piers with bronze medallions (matching the top-down pit silhouette)
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.38), mats.trim);
    pier.position.set(Math.cos(angle) * 1.14, 0.26, Math.sin(angle) * 1.14);
    pier.rotation.y = -angle;
    pier.castShadow = true;
    group.add(pier);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.08, 12), mats.bronze);
    cap.position.set(Math.cos(angle) * 1.14, 0.55, Math.sin(angle) * 1.14);
    group.add(cap);
  }

  // The void: pure black inner well
  const void0 = new THREE.Mesh(
    new THREE.CircleGeometry(0.94, 24),
    new THREE.MeshBasicMaterial({ color: 0x050302, toneMapped: false }),
  );
  void0.rotation.x = -Math.PI / 2;
  void0.position.y = 0.03;
  group.add(void0);

  const void1 = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
  );
  void1.rotation.x = -Math.PI / 2;
  void1.position.y = 0.04;
  group.add(void1);

  // Glowing crimson Egyptian rune ring etched around the stone rim
  const runeRingMat = new THREE.MeshBasicMaterial({
    map: textures.pitRunes,
    color: 0xff6e3a,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.26, 32), runeRingMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.49;
  group.add(runeRing);

  // Blood-red warning ring on the floor around the pit, pulsing slowly.
  const warning = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.44, 32), glowMaterial(PIT_WARNING, 0.5));
  warning.rotation.x = -Math.PI / 2;
  warning.position.y = 0.04;
  group.add(warning);

  // A faint ember at the very bottom.
  const ember = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), glowMaterial(0x7a1408, 0.5));
  ember.rotation.x = -Math.PI / 2;
  ember.position.y = 0.05;
  group.add(ember);

  if (effects) {
    effects.pulses.push(
      { material: runeRingMat, base: 0.65, amplitude: 0.35, speed: 2.2, phase: wx },
      { material: warning.material as THREE.MeshBasicMaterial, base: 0.35, amplitude: 0.28, speed: 2.4, phase: wx + wz },
      { material: ember.material as THREE.MeshBasicMaterial, base: 0.25, amplitude: 0.35, speed: 1.3, phase: wz },
    );
  }
  return group;
}

/** A loophole: a spinning cyan vortex in a thin glowing rim. Stepping in teleports the hero. */
function buildLoophole(wx: number, wz: number, effects?: SceneEffects): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const vortexMaterial = new THREE.MeshBasicMaterial({
    map: getSwirlTexture(),
    color: LOOPHOLE_GLOW,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), vortexMaterial);
  vortex.rotation.x = -Math.PI / 2;
  vortex.position.y = 0.05;
  group.add(vortex);

  const rim = new THREE.Mesh(new THREE.RingGeometry(1.12, 1.24, 40), glowMaterial(LOOPHOLE_GLOW, 0.9));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.055;
  group.add(rim);

  // A faint rising veil so it is noticed from a distance too (much weaker than the exit).
  const veil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 1.05, 1.5, 20, 1, true),
    glowMaterial(LOOPHOLE_GLOW, 0.1),
  );
  veil.position.y = 0.75;
  group.add(veil);

  if (effects) {
    effects.spinners.push({ object: vortex, speed: 1.9 });
    effects.pulses.push(
      { material: veil.material as THREE.MeshBasicMaterial, base: 0.07, amplitude: 0.08, speed: 2.8, phase: wx },
      { material: rim.material as THREE.MeshBasicMaterial, base: 0.65, amplitude: 0.3, speed: 2.8, phase: wz },
    );
  }
  return group;
}

function addWallTrim(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.03;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const trimGroup = new THREE.Group();
  trimGroup.position.set(faceDirX * offset, 0, faceDirZ * offset);
  trimGroup.rotation.y = rotY;

  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(KOM_CELL_SIZE, 0.18, 0.08), mats.trim);
  baseboard.position.set(0, 0.09, 0);
  baseboard.receiveShadow = true;
  trimGroup.add(baseboard);

  // Egyptian cavetto cornice + torus molding at top of wall
  const torusMolding = new THREE.Mesh(new THREE.BoxGeometry(KOM_CELL_SIZE, 0.07, 0.08), mats.gold);
  torusMolding.position.set(0, KOM_WALL_HEIGHT - 0.18, 0.01);
  trimGroup.add(torusMolding);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(KOM_CELL_SIZE, 0.16, 0.12), mats.trim);
  cornice.position.set(0, KOM_WALL_HEIGHT - 0.08, 0.02);
  cornice.castShadow = true;
  trimGroup.add(cornice);

  wallGroup.add(trimGroup);
}

/** Adds subtle drifted desert sand along the base of a wall face. */
function addSandDrift(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.12;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const drift = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.32, KOM_CELL_SIZE * 0.9, 6), mats.sand);
  drift.rotation.z = Math.PI / 2;
  drift.scale.set(0.32, 1, 0.72);
  drift.position.set(faceDirX * offset, 0.035, faceDirZ * offset);
  drift.rotation.y = rotY;
  drift.receiveShadow = true;
  wallGroup.add(drift);
}

/** Places a framed painted Pharaonic mural panel directly onto an open wall face. */
function addWallMural(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  muralMaterial: THREE.MeshStandardMaterial,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.024;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const muralGroup = new THREE.Group();
  muralGroup.position.set(faceDirX * offset, 0, faceDirZ * offset);
  muralGroup.rotation.y = rotY;

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.58, 2.34),
    muralMaterial,
  );
  panel.position.set(0, 1.42, 0.008);
  panel.receiveShadow = true;
  muralGroup.add(panel);

  // Flanking carved stone pilasters framing the fresco
  for (const sx of [-1.36, 1.36]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.48, 0.07), mats.trim);
    pilaster.position.set(sx, 1.42, 0.02);
    pilaster.castShadow = true;
    pilaster.receiveShadow = true;
    muralGroup.add(pilaster);
  }

  wallGroup.add(muralGroup);
}

/** Recessed tomb wall shelf / loculi niches holding canopic jars and offering bowls. */
function addLoculiNiches(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.04;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const loculi = new THREE.Group();
  loculi.position.set(faceDirX * offset, 0, faceDirZ * offset);
  loculi.rotation.y = rotY;

  // Hieroglyphic backdrop border
  const frameBack = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 2.26), mats.muralHieroglyphs);
  frameBack.position.set(0, 1.38, -0.01);
  loculi.add(frameBack);

  for (const rowY of [0.82, 1.72]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.11, 0.26), mats.trim);
    shelf.position.set(0, rowY - 0.32, 0.1);
    shelf.castShadow = true;
    loculi.add(shelf);

    for (const colX of [-0.62, 0.62]) {
      const recess = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.54, 0.08), mats.darkRecess);
      recess.position.set(colX, rowY, 0.02);
      loculi.add(recess);
    }
  }

  for (const divX of [-1.14, 0, 1.14]) {
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.86, 0.22), mats.trim);
    divider.position.set(divX, 1.25, 0.09);
    divider.castShadow = true;
    loculi.add(divider);
  }

  // Place canopic jars and glowing oil offering bowls inside the shelf recesses
  const jar1 = buildCanopicJar('alabaster', 0.9, mats);
  jar1.position.set(-0.76, 0.56, 0.14);
  loculi.add(jar1);

  const jar2 = buildCanopicJar('terracotta', 0.82, mats);
  jar2.position.set(-0.48, 0.56, 0.14);
  loculi.add(jar2);

  const bowlLower = buildOfferingBowl(mats, effects, phase);
  bowlLower.scale.setScalar(0.95);
  bowlLower.position.set(0.62, 0.56, 0.14);
  loculi.add(bowlLower);

  const bowlUpper = buildOfferingBowl(mats, effects, phase + 1.5);
  bowlUpper.scale.setScalar(0.95);
  bowlUpper.position.set(-0.62, 1.46, 0.14);
  loculi.add(bowlUpper);

  const jar3 = buildCanopicJar('alabaster', 0.85, mats);
  jar3.position.set(0.54, 1.46, 0.14);
  loculi.add(jar3);

  const jar4 = buildCanopicJar('terracotta', 0.78, mats);
  jar4.position.set(0.76, 1.46, 0.14);
  loculi.add(jar4);

  wallGroup.add(loculi);
}

/** Pharaonic arched shrine & sarcophagus alcove with winged sun disk and offering jar. */
function addSarcophagusNiche(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.04;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const alcove = new THREE.Group();
  alcove.position.set(faceDirX * offset, 0, faceDirZ * offset);
  alcove.rotation.y = rotY;

  const backing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.92, 0.06), mats.darkRecess);
  backing.position.set(0, 1.04, 0.01);
  alcove.add(backing);

  // Painted mural inside the shrine recess behind the altar
  const innerMural = new THREE.Mesh(new THREE.PlaneGeometry(1.96, 1.15), mats.muralProcession);
  innerMural.position.set(0, 1.45, 0.05);
  alcove.add(innerMural);

  for (const side of [-1, 1]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.02, 0.26), mats.trim);
    pilaster.position.set(side * 1.12, 1.01, 0.12);
    pilaster.castShadow = true;
    alcove.add(pilaster);

    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 1.72), mats.serpent);
    strip.position.set(side * 1.12, 1.01, 0.26);
    alcove.add(strip);
  }

  const sarcophagus = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.8, 0.52), mats.sarcophagus);
  sarcophagus.position.set(0, 0.4, 0.28);
  sarcophagus.castShadow = true;
  sarcophagus.receiveShadow = true;
  alcove.add(sarcophagus);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.11, 0.58), mats.trim);
  lid.position.set(0, 0.86, 0.28);
  lid.castShadow = true;
  alcove.add(lid);

  // Small offering bowl & canopic jar on the shrine altar lid
  const altarBowl = buildOfferingBowl(mats, effects, phase);
  altarBowl.position.set(-0.55, 0.92, 0.34);
  alcove.add(altarBowl);

  const altarJar = buildCanopicJar('alabaster', 0.85, mats);
  altarJar.position.set(0.58, 0.92, 0.34);
  alcove.add(altarJar);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.08, 0.12, 12, 24, Math.PI), mats.trim);
  arch.position.set(0, 1.94, 0.14);
  alcove.add(arch);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.36, 0.24), mats.lintel);
  lintel.position.set(0, 2.1, 0.15);
  lintel.castShadow = true;
  alcove.add(lintel);

  wallGroup.add(alcove);
}

/** Egyptian bronze wall torch sconce with flickering flame and dynamic point-light spot. */
function addWallSconce(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  lightSpots?: THREE.Vector3[],
  effects?: SceneEffects,
  lateralOffset = 0,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.08;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const sconce = new THREE.Group();
  sconce.position.set(faceDirX * offset, 1.92, faceDirZ * offset);
  sconce.rotation.y = rotY;

  const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.08), mats.bronze);
  bracket.position.set(lateralOffset, -0.06, 0.04);
  sconce.add(bracket);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.022, 0.16, 10), mats.bronze);
  stem.position.set(lateralOffset, 0.02, 0.13);
  stem.rotation.x = 0.25;
  sconce.add(stem);

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.045, 0.09, 12), mats.bronze);
  bowl.position.set(lateralOffset, 0.1, 0.15);
  sconce.add(bowl);

  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xffb84d,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const flame = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.2, 8), flameMat);
  flame.position.set(lateralOffset, 0.22, 0.15);
  sconce.add(flame);

  if (effects) {
    effects.pulses.push({
      material: flameMat,
      base: 0.76,
      amplitude: 0.24,
      speed: 7.2,
      phase: wallGroup.position.x + wallGroup.position.z + lateralOffset,
    });
  }

  if (lightSpots) {
    lightSpots.push(
      new THREE.Vector3(
        wallGroup.position.x + faceDirX * (offset + 0.56),
        2.18,
        wallGroup.position.z + faceDirZ * (offset + 0.56),
      ),
    );
  } else {
    const light = new THREE.PointLight(0xffa445, 1.75, 12, 1.35);
    light.position.set(lateralOffset, 0.3, 0.56);
    sconce.add(light);
  }

  wallGroup.add(sconce);
}

/** Tucks a pair of Egyptian canopic/amphora jars neatly against the wall baseboard. */
function addCornerJars(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  sideSign: 1 | -1,
  mats: SharedMaterials,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.24;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const cluster = new THREE.Group();
  cluster.position.set(faceDirX * offset, 0, faceDirZ * offset);
  cluster.rotation.y = rotY;

  const mainJar = buildCanopicJar('terracotta', 1.45, mats);
  mainJar.position.set(sideSign * 1.05, 0, 0);
  cluster.add(mainJar);

  const sideJar = buildCanopicJar('alabaster', 1.1, mats);
  sideJar.position.set(sideSign * 0.82, 0, 0.08);
  cluster.add(sideJar);

  wallGroup.add(cluster);
}

/** Adds heavy stone ceiling architrave beams across open cells (for 1st-person & close-up depth). */
function buildCeilingBeams(
  ceilingGroup: THREE.Group,
  cells: readonly (readonly CellType[])[],
  mats: SharedMaterials,
): void {
  const beamGeoX = new THREE.BoxGeometry(KOM_CELL_SIZE, 0.24, 0.34);
  const beamGeoZ = new THREE.BoxGeometry(0.34, 0.24, KOM_CELL_SIZE);

  cells.forEach((row, y) => {
    row.forEach((cell, x) => {
      if (cell === 'WALL' || cell === 'ENTRANCE') {
        return;
      }
      const wx = x * KOM_CELL_SIZE;
      const wz = y * KOM_CELL_SIZE;

      // Span beams where walls or pillars frame the corridor across X or Z
      const wallLeft = !isOpenCell(cells, x - 1, y);
      const wallRight = !isOpenCell(cells, x + 1, y);
      const wallUp = !isOpenCell(cells, x, y - 1);
      const wallDown = !isOpenCell(cells, x, y + 1);

      if ((wallLeft && wallRight) || (x % 2 === 0 && (wallLeft || wallRight))) {
        const beam = new THREE.Mesh(beamGeoX, mats.trim);
        beam.position.set(wx, KOM_WALL_HEIGHT - 0.04, wz);
        beam.castShadow = true;
        ceilingGroup.add(beam);
      } else if ((wallUp && wallDown) || (y % 2 === 0 && (wallUp || wallDown))) {
        const beam = new THREE.Mesh(beamGeoZ, mats.trim);
        beam.position.set(wx, KOM_WALL_HEIGHT - 0.04, wz);
        beam.castShadow = true;
        ceilingGroup.add(beam);
      }
    });
  });
}

export function buildKomElShoqafaScene(
  group: THREE.Group,
  cells: readonly (readonly CellType[])[],
  width: number,
  height: number,
  textures: KomElShoqafaTextureSet,
  lightSpots?: THREE.Vector3[],
  effects?: SceneEffects,
  ceilingGroup?: THREE.Group,
): void {
  const mats: SharedMaterials = {
    wall: new THREE.MeshStandardMaterial({
      map: textures.limestoneWall,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.limestoneRoughness,
      roughness: 0.94,
      envMapIntensity: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
    wallTopPlain: new THREE.MeshStandardMaterial({
      map: textures.wallTopPlain,
      normalMap: textures.wallTopPlainNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.94,
      envMapIntensity: 0.18,
    }),
    wallTopRelief: new THREE.MeshStandardMaterial({
      map: textures.wallTopRelief,
      normalMap: textures.wallTopReliefNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.92,
      envMapIntensity: 0.2,
    }),
    wallTopScarab: new THREE.MeshStandardMaterial({
      map: textures.wallTopScarab,
      normalMap: textures.wallTopScarabNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.92,
      envMapIntensity: 0.2,
    }),
    wallTopDeities: new THREE.MeshStandardMaterial({
      map: textures.wallTopDeities,
      normalMap: textures.wallTopDeitiesNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.92,
      envMapIntensity: 0.2,
    }),
    wallTopSymbols: new THREE.MeshStandardMaterial({
      map: textures.wallTopSymbols,
      normalMap: textures.wallTopSymbolsNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.92,
      envMapIntensity: 0.2,
    }),
    trim: new THREE.MeshStandardMaterial({
      map: textures.limestoneWall,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.94,
      envMapIntensity: 0.18,
    }),
    floor: new THREE.MeshStandardMaterial({
      map: textures.limestoneFloor,
      normalMap: textures.floorNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: textures.limestoneRoughness,
      roughness: 0.94,
      envMapIntensity: 0.14,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      map: textures.roughCeiling,
      normalMap: textures.ceilingNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.94,
      side: THREE.FrontSide,
    }),
    pillarShaft: new THREE.MeshStandardMaterial({
      map: textures.pillarFluted,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.88,
    }),
    pillarCapital: new THREE.MeshStandardMaterial({
      map: textures.pillarCapital,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.86,
    }),
    lintel: new THREE.MeshStandardMaterial({
      map: textures.lintelRelief,
      normalMap: textures.lintelNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.86,
    }),
    serpent: new THREE.MeshStandardMaterial({
      map: textures.serpentRelief,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.86,
    }),
    sarcophagus: new THREE.MeshStandardMaterial({
      map: textures.sarcophagusFront,
      normalMap: textures.sarcophagusNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.86,
    }),
    muralProcession: new THREE.MeshStandardMaterial({
      map: textures.muralProcession,
      normalMap: textures.muralProcessionNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralHieroglyphs: new THREE.MeshStandardMaterial({
      map: textures.muralHieroglyphs,
      normalMap: textures.muralHieroglyphsNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralIsisWings: new THREE.MeshStandardMaterial({
      map: textures.muralIsisWings,
      normalMap: textures.muralIsisWingsNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralWeighingHeart: new THREE.MeshStandardMaterial({
      map: textures.muralWeighingHeart,
      normalMap: textures.muralWeighingHeartNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralGodsLineup: new THREE.MeshStandardMaterial({
      map: textures.muralGodsLineup,
      normalMap: textures.muralGodsLineupNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralPapyrusNile: new THREE.MeshStandardMaterial({
      map: textures.muralPapyrusNile,
      normalMap: textures.muralPapyrusNileNormal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    sand: new THREE.MeshStandardMaterial({
      map: textures.sand,
      roughness: 0.98,
      envMapIntensity: 0.1,
    }),
    alabaster: new THREE.MeshStandardMaterial({
      color: 0xe4d5b6,
      roughness: 0.45,
      metalness: 0.05,
    }),
    terracotta: new THREE.MeshStandardMaterial({
      color: 0xa45735,
      roughness: 0.78,
    }),
    darkStone: new THREE.MeshStandardMaterial({
      color: 0x2c2520,
      roughness: 0.9,
    }),
    darkRecess: new THREE.MeshStandardMaterial({
      color: 0x16110b,
      roughness: 1,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0x7a5b32,
      metalness: 0.7,
      roughness: 0.34,
    }),
    gold: new THREE.MeshStandardMaterial({
      color: 0xc99c3e,
      metalness: 0.78,
      roughness: 0.28,
    }),
    flame: new THREE.MeshBasicMaterial({
      color: 0xffd28a,
      toneMapped: false,
    }),
  };

  const totalW = width * KOM_CELL_SIZE;
  const totalH = height * KOM_CELL_SIZE;
  const centerX = totalW / 2 - KOM_CELL_SIZE / 2;
  const centerZ = totalH / 2 - KOM_CELL_SIZE / 2;

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(totalW, totalH), mats.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(centerX, 0, centerZ);
  floor.receiveShadow = true;
  group.add(floor);

  const overheadRoot = ceilingGroup ?? group;

  // Sculpted painted tomb ceiling (inside ceilingGroup so 3D Top-Down stays unobstructed)
  const ceilingGeo = new THREE.PlaneGeometry(totalW, totalH, width * 2, height * 2);
  const posAttr = ceilingGeo.attributes['position'];
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const wave = Math.sin(vx * 0.45) * Math.cos(vy * 0.45) * 0.05;
    posAttr.setZ(i, wave);
  }
  ceilingGeo.computeVertexNormals();

  const ceiling = new THREE.Mesh(ceilingGeo, mats.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(centerX, KOM_WALL_HEIGHT + 0.08, centerZ);
  overheadRoot.add(ceiling);

  buildCeilingBeams(overheadRoot, cells, mats);

  // Soft airborne golden tomb dust motes
  const moteCount = 120;
  const motePos = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePos[i * 3] = (((i * 73) % 100) / 100) * totalW - KOM_CELL_SIZE / 2;
    motePos[i * 3 + 1] = 0.4 + (((i * 41) % 100) / 100) * 2.1;
    motePos[i * 3 + 2] = (((i * 97) % 100) / 100) * totalH - KOM_CELL_SIZE / 2;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
  const motes = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      map: textures.dustSprite,
      color: 0xf0d8b0,
      size: 0.16,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(motes);

  const wallGeo = new THREE.BoxGeometry(KOM_CELL_SIZE, KOM_WALL_HEIGHT, KOM_CELL_SIZE);
  const plainTopWallMats = [mats.wall, mats.wall, mats.wallTopPlain, mats.wall, mats.wall, mats.wall];
  const topReliefWallSets = [
    [mats.wall, mats.wall, mats.wallTopRelief, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopScarab, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopDeities, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopSymbols, mats.wall, mats.wall, mats.wall],
  ];
  const wallMurals: readonly THREE.MeshStandardMaterial[] = [
    mats.muralIsisWings,
    mats.muralWeighingHeart,
    mats.muralGodsLineup,
    mats.muralProcession,
    mats.muralPapyrusNile,
    mats.muralHieroglyphs,
  ];

  cells.forEach((row, y) => {
    row.forEach((cell, x) => {
      const wx = x * KOM_CELL_SIZE;
      const wz = y * KOM_CELL_SIZE;

      if (cell === 'WALL') {
        if (countOpenNeighbors(cells, x, y) >= 3) {
          group.add(buildPillar(wx, wz, mats));
          return;
        }

        const wallGroup = new THREE.Group();
        wallGroup.position.set(wx, 0, wz);

        const topSeed = Math.abs(x * 11 + y * 23);
        const isHorizontalRun = !isOpenCell(cells, x - 1, y) && !isOpenCell(cells, x + 1, y);
        let wallMaterials = plainTopWallMats;
        if (topSeed % 3 === 0) {
          const idx = isHorizontalRun ? (topSeed % 2 === 0 ? 0 : 2) : (topSeed % 2 === 0 ? 1 : 3);
          wallMaterials = topReliefWallSets[idx];
        }
        const block = new THREE.Mesh(wallGeo, wallMaterials);
        block.position.y = KOM_WALL_HEIGHT / 2;
        block.castShadow = true;
        block.receiveShadow = true;
        wallGroup.add(block);

        const directions: readonly [number, number][] = [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ];
        let placedSconce = false;
        let placedCornerProp = false;
        for (const [dx, dz] of directions) {
          if (!isOpenCell(cells, x + dx, y + dz)) {
            continue;
          }
          addWallTrim(wallGroup, dx, dz, mats);

          const isChamberWall = isOpenCell(cells, x + dx * 2, y + dz * 2);
          const hash = Math.abs(x * 7 + y * 13 + dx * 3 + dz * 5);

          if ((x + y) % 2 === 1) {
            addSandDrift(wallGroup, dx, dz, mats);
          }

          if (isChamberWall && (x + y) % 3 === 0) {
            addSarcophagusNiche(wallGroup, dx, dz, mats, effects, hash);
            if (!placedSconce) {
              addWallSconce(wallGroup, dx, dz, mats, lightSpots, effects, 1.24);
              placedSconce = true;
            }
          } else if (!isChamberWall && (x + y) % 4 === 0) {
            addLoculiNiches(wallGroup, dx, dz, mats, effects, hash);
          } else {
            const muralIdx = Math.abs(x * 31 + y * 17 + (dx + 2) * 7 + (dz + 2) * 13) % wallMurals.length;
            addWallMural(wallGroup, dx, dz, mats, wallMurals[muralIdx]);
            if (!placedSconce && hash % 3 === 0) {
              addWallSconce(wallGroup, dx, dz, mats, lightSpots, effects, 1.15);
              placedSconce = true;
            }
          }

          if (!placedCornerProp && hash % 5 === 0) {
            if (isChamberWall) {
              const brazier = buildFloorBrazier(mats, effects, hash);
              const rotY = Math.atan2(dx, dz);
              const bOff = KOM_CELL_SIZE / 2 + 0.34;
              brazier.position.set(dx * bOff - dz * 1.02, 0, dz * bOff + dx * 1.02);
              brazier.rotation.y = rotY;
              wallGroup.add(brazier);
            } else {
              addCornerJars(wallGroup, dx, dz, hash % 2 === 0 ? 1 : -1, mats);
            }
            placedCornerProp = true;
          }
        }

        group.add(wallGroup);
      } else if (cell === 'ENTRANCE') {
        group.add(buildSpiralStaircase(wx, wz, mats));
      } else if (cell === 'EXIT') {
        group.add(buildMonumentalExit(wx, wz, mats, textures, effects));
      } else if (cell === 'WELL') {
        group.add(buildPit(wx, wz, mats, textures, effects));
      } else if (cell === 'LOOPHOLE') {
        group.add(buildLoophole(wx, wz, effects));
      }
    });
  });
}

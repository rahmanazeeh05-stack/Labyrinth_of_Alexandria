import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CellType } from '../../models/game.models';
import { KomElShoqafaTextureSet } from './kom-el-shoqafa-textures';

export const KOM_CELL_SIZE = 3;
export const KOM_WALL_HEIGHT = 2.9;

/**
 * Runtime prop GLBs (client/public/models/props), prepared by
 * assets-source/props/prepare_props.py. Templates are loaded once and
 * cloned per placement (shared geometry/materials). The procedural
 * builders remain as fallbacks: their tagged parts are swapped out only
 * when a GLB actually loaded. Props are cosmetic only.
 */
const propLoader = new GLTFLoader();
const propTemplateCache = new Map<string, Promise<THREE.Object3D | null>>();

/** Dev perf accounting (?perf=1): real placed-prop counts per maze load. */
const propTemplateTris = new Map<string, number>();
const propPlacementCounts = new Map<string, number>();
/** Placed GLB roots since resetPropRoots() (shadow-distance culling, step B). */
const propRoots: THREE.Object3D[] = [];
let pendingPropSwaps = 0;
/** Templates that finished loading (synchronous fast path for later placements). */
const propResolvedTemplates = new Map<string, THREE.Object3D>();
/** Geometries/materials shared across placements; swap disposal must spare them. */
const sharedGeometries = new Set<THREE.BufferGeometry>();
const sharedGeometryCache = new Map<string, THREE.BufferGeometry>();
const sharedMaterials = new Set<THREE.Material>();

/** Shared geometry cache by parameter key (fallback builders; never disposed by swaps). */
function sharedGeometry<T extends THREE.BufferGeometry>(key: string, make: () => T): T {
  let geo = sharedGeometryCache.get(key) as T | undefined;
  if (!geo) {
    geo = make();
    sharedGeometryCache.set(key, geo);
    sharedGeometries.add(geo);
  }
  return geo;
}

/** Registers the per-build SharedMaterials so swap disposal never frees them. */
function noteSharedMaterials(mats: SharedMaterials): void {
  sharedMaterials.clear();
  for (const value of Object.values(mats)) {
    if (value instanceof THREE.Material) {
      sharedMaterials.add(value);
    }
  }
}

/** Disposes a removed procedural subtree, sparing shared geometry/materials. */
function disposeRemovedSubtree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    const points = obj as THREE.Points;
    if (!mesh.isMesh && !points.isPoints) {
      return;
    }
    const geo = mesh.isMesh ? mesh.geometry : points.geometry;
    if (!sharedGeometries.has(geo)) {
      geo.dispose();
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!sharedMaterials.has(mat)) {
        mat.dispose();
      }
    }
  });
}

function templateTriangles(template: THREE.Object3D): number {
  let tris = 0;
  template.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    const geo = mesh.geometry;
    tris += geo.index ? geo.index.count / 3 : geo.attributes['position'].count / 3;
  });
  return Math.round(tris);
}

export interface PropPlacementStat {
  readonly url: string;
  readonly count: number;
  readonly trisEach: number;
}

/** Clears placed-prop counters; the maze board calls this at each maze load (dev log). */
export function resetPropStats(): void {
  propPlacementCounts.clear();
}

/** Snapshot of placed-prop counts/tris since the last resetPropStats(). */
export function getPropStats(): PropPlacementStat[] {
  return [...propPlacementCounts.entries()].map(([url, count]) => ({
    url,
    count,
    trisEach: propTemplateTris.get(url) ?? 0,
  }));
}

/** Resolves once every queued prop swap has settled (dev log timing aid). */
export function whenPropsSettled(): Promise<void> {
  return new Promise((resolve) => {
    const check = (): void => {
      if (pendingPropSwaps === 0) {
        resolve();
        return;
      }
      setTimeout(check, 100);
    };
    check();
  });
}

/** Clears the placed-root registry; the maze board calls this per maze load. */
export function resetPropRoots(): void {
  propRoots.length = 0;
}

/** Placed GLB roots since the last resetPropRoots() (lantern included; caller filters). */
export function getPropRoots(): readonly THREE.Object3D[] {
  return propRoots;
}

/** Warm GLB flame materials (torch/brazier scans only): additive + emissive lift. */
function warmFlameMaterials(url: string, root: THREE.Object3D): void {
  if (!url.includes('wall-torch') && !url.includes('floor-sconce') && !url.endsWith('brazier.glb')) {
    return;
  }
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat.name === 'prop_flame') {
      mat.blending = THREE.AdditiveBlending;
      mat.transparent = true;
      mat.depthWrite = false;
      mat.emissiveIntensity = 1.35;
    }
  });
}

/** Shared GLB flame materials already registered for emissive flicker. */
const flickeredFlameMats = new Set<THREE.Material>();

/** Registers a clone's shared flame material once for gentle deterministic flicker. */
function registerFlameFlicker(effects: SceneEffects | undefined, clone: THREE.Object3D, speed: number): void {
  if (!effects) {
    return;
  }
  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) {
      return;
    }
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat.name === 'prop_flame' && !flickeredFlameMats.has(mat)) {
      flickeredFlameMats.add(mat);
      effects.pulses.push({ material: mat, base: 1.15, amplitude: 0.35, speed, phase: 0, emissive: true });
    }
  });
}

function loadPropTemplate(url: string): Promise<THREE.Object3D | null> {
  let cached = propTemplateCache.get(url);
  if (!cached) {
    cached = propLoader
      .loadAsync(url)
      .then((gltf) => {
        const scene = gltf.scene as THREE.Object3D;
        warmFlameMaterials(url, scene);
        propResolvedTemplates.set(url, scene);
        return scene;
      })
      .catch(() => null);
    propTemplateCache.set(url, cached);
  }
  return cached;
}

export function swapInProp(
  container: THREE.Group,
  url: string,
  remove: (child: THREE.Object3D) => boolean,
  scale = 1,
  yOffset = 0,
  buildFallback?: () => void,
  onApplied?: (clone: THREE.Object3D) => void,
): void {
  // Already loaded: clone synchronously; callers defer procedural builds, so
  // nothing provisional exists to remove/dispose on this path.
  const ready = propResolvedTemplates.get(url);
  if (ready) {
    applyPropTemplate(container, url, ready, remove, scale, yOffset, onApplied);
    return;
  }
  pendingPropSwaps++;
  void loadPropTemplate(url).then((template) => {
    pendingPropSwaps--;
    if (!template) {
      // Hide-until-loaded: the procedural fallback is built only on failure.
      // Callers that pre-built parts (lantern) simply keep them.
      buildFallback?.();
      return;
    }
    applyPropTemplate(container, url, template, remove, scale, yOffset, onApplied);
  });
}

function applyPropTemplate(
  container: THREE.Group,
  url: string,
  template: THREE.Object3D,
  remove: (child: THREE.Object3D) => boolean,
  scale: number,
  yOffset: number,
  onApplied?: (clone: THREE.Object3D) => void,
): void {
  if (!propTemplateTris.has(url)) {
    propTemplateTris.set(url, templateTriangles(template));
  }
  propPlacementCounts.set(url, (propPlacementCounts.get(url) ?? 0) + 1);
  const clone = template.clone(true);
  clone.scale.setScalar(scale);
  clone.position.y = yOffset;
  clone.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      (obj as THREE.Mesh).castShadow = true;
    }
  });
  for (const child of [...container.children]) {
    if (remove(child)) {
      container.remove(child);
      disposeRemovedSubtree(child);
    }
  }
  clone.name = url;
  container.add(clone);
  propRoots.push(clone);
  onApplied?.(clone);
}

/** Something that spins every frame (the loophole vortex). */
export interface Spinner {
  readonly object: THREE.Object3D;
  /** Radians per second around the object's own z axis. */
  readonly speed: number;
}

/** A glow whose opacity (or emissiveIntensity when emissive) breathes by sin. */
export interface Pulse {
  readonly material: THREE.MeshBasicMaterial | THREE.SpriteMaterial | THREE.MeshStandardMaterial;
  readonly base: number;
  readonly amplitude: number;
  readonly speed: number;
  readonly phase: number;
  readonly emissive?: boolean;
}

/** Rising animated flame spark/ember particles for wall torches. */
export interface SparkEmitter {
  readonly positions: THREE.BufferAttribute;
  readonly phases: readonly number[];
  readonly count: number;
  readonly speed: number;
}

/** What the board animates after the scene is built: the scene itself stays static. */
export interface SceneEffects {
  readonly spinners: Spinner[];
  readonly pulses: Pulse[];
  readonly sparks: SparkEmitter[];
  readonly ambientFlames: THREE.Object3D[];
  readonly ambientPointLights: THREE.PointLight[];
  motes: THREE.Points | null;
}

export function createSceneEffects(): SceneEffects {
  return {
    spinners: [],
    pulses: [],
    sparks: [],
    ambientFlames: [],
    ambientPointLights: [],
    motes: null,
  };
}

// Colour language, so the three special cells are never mistaken for each other:
//   exit     = a shaft of pale daylight from the ceiling with a rope hanging in it
//   loophole = spinning golden-amber sand vortex (a teleport)
//   pit      = sunken limestone shaft with subtle ochre warning glyphs (it costs a life)
const EXIT_LIGHT = 0xffe4a0;
const LOOPHOLE_GLOW = 0xf2c14e;
const PIT_WARNING = 0xc89446;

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
  core.addColorStop(0, 'rgba(255, 246, 205, 0.95)');
  core.addColorStop(0.28, 'rgba(242, 184, 72, 0.55)');
  core.addColorStop(1, 'rgba(160, 108, 28, 0)');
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
    ctx.strokeStyle = 'rgba(255, 224, 140, 0.85)';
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
  readonly muralAnubisBier: THREE.MeshStandardMaterial;
  readonly muralSolarBarque: THREE.MeshStandardMaterial;
  readonly muralOsirisCourt: THREE.MeshStandardMaterial;
  readonly muralLapisQueen: THREE.MeshStandardMaterial;
  readonly wallWritings: THREE.MeshStandardMaterial;
  readonly sand: THREE.MeshStandardMaterial;
  readonly alabaster: THREE.MeshStandardMaterial;
  readonly terracotta: THREE.MeshStandardMaterial;
  readonly faience: THREE.MeshStandardMaterial;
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

  const plinth = new THREE.Mesh(sharedGeometry('pillar-plinth', () => new THREE.BoxGeometry(1.58, 0.24, 1.58)), mats.trim);
  plinth.position.y = 0.12;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const torus = new THREE.Mesh(sharedGeometry('pillar-torus', () => new THREE.TorusGeometry(0.62, 0.085, 12, 24)), mats.trim);
  torus.rotation.x = Math.PI / 2;
  torus.position.y = 0.27;
  group.add(torus);

  const shaft = new THREE.Mesh(
    sharedGeometry('pillar-shaft', () => new THREE.CylinderGeometry(0.54, 0.63, KOM_WALL_HEIGHT - 0.92, 24)),
    mats.pillarShaft,
  );
  shaft.position.y = 0.28 + (KOM_WALL_HEIGHT - 0.92) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Carved bronze & stone necking collar rings
  const collar = new THREE.Mesh(sharedGeometry('pillar-collar', () => new THREE.TorusGeometry(0.55, 0.045, 10, 24)), mats.gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = KOM_WALL_HEIGHT - 0.64;
  group.add(collar);

  // Flared Egyptian lotus-papyrus capital with painted petal motif
  const capital = new THREE.Mesh(
    sharedGeometry('pillar-capital', () => new THREE.CylinderGeometry(0.86, 0.54, 0.44, 24)),
    mats.pillarCapital,
  );
  capital.position.y = KOM_WALL_HEIGHT - 0.4;
  capital.castShadow = true;
  group.add(capital);

  const abacus = new THREE.Mesh(sharedGeometry('pillar-abacus', () => new THREE.BoxGeometry(1.58, 0.18, 1.58)), mats.trim);
  abacus.position.y = KOM_WALL_HEIGHT - 0.09;
  abacus.castShadow = true;
  abacus.receiveShadow = true;
  group.add(abacus);

  return group;
}

/** Builds a realistic Egyptian canopic jar with sculpted guardian lid (jackal, falcon, baboon, human). */
function buildCanopicJar(
  variant: 'alabaster' | 'terracotta' | 'faience',
  scale: number,
  mats: SharedMaterials,
  headType?: 'jackal' | 'falcon' | 'baboon' | 'human',
): THREE.Group {
  const lid = headType ?? 'jackal';
  const jar = new THREE.Group();
  const bodyMat =
    variant === 'alabaster'
      ? mats.alabaster
      : variant === 'faience'
        ? mats.faience
        : mats.terracotta;

  // User scan swap (assets-source/props/prepare_one.py): blue jackal jar,
  // falcon/baboon/human jars, sand jar for the generic lid.
  const jarFile =
    headType === 'falcon'
      ? 'canopic-jar-falcon.glb'
      : headType === 'baboon'
        ? 'canopic-jar-baboon.glb'
        : headType === 'human'
          ? 'canopic-jar-human.glb'
          : headType === 'jackal'
            ? 'canopic-jar-blue.glb'
            : 'canopic-jar-sand.glb';
  // Procedural fallback, built only if the GLB load fails (hide-until-loaded).
  const buildFallback = () => {
  // Tapered limestone/alabaster vessel body
  const vessel = new THREE.Mesh(
    sharedGeometry(`jar-vessel-${scale}`, () => new THREE.CylinderGeometry(0.088 * scale, 0.056 * scale, 0.25 * scale, 14)),
    bodyMat,
  );
  vessel.position.y = 0.125 * scale;
  vessel.castShadow = true;
  jar.add(vessel);

  // Subtle carved inscription collar
  const collar = new THREE.Mesh(
    sharedGeometry(`jar-collar-${scale}`, () => new THREE.CylinderGeometry(0.084 * scale, 0.086 * scale, 0.03 * scale, 14)),
    mats.gold,
  );
  collar.position.y = 0.23 * scale;
  jar.add(collar);

  const headMat = lid === 'jackal' ? mats.darkStone : bodyMat;
  const head = new THREE.Mesh(sharedGeometry(`jar-head-${scale}`, () => new THREE.SphereGeometry(0.062 * scale, 12, 10)), headMat);
  head.scale.set(0.92, 1.18, 0.95);
  head.position.y = 0.295 * scale;
  head.castShadow = true;
  jar.add(head);

  if (lid === 'jackal') {
    for (const sx of [-0.028, 0.028]) {
      const ear = new THREE.Mesh(sharedGeometry(`jar-ear-${scale}`, () => new THREE.ConeGeometry(0.016 * scale, 0.065 * scale, 6)), headMat);
      ear.position.set(sx * scale, 0.375 * scale, -0.01 * scale);
      jar.add(ear);
    }
    const snout = new THREE.Mesh(sharedGeometry(`jar-snout-${scale}`, () => new THREE.ConeGeometry(0.022 * scale, 0.06 * scale, 8)), headMat);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, 0.285 * scale, 0.06 * scale);
    jar.add(snout);
  } else if (lid === 'falcon') {
    const beak = new THREE.Mesh(sharedGeometry(`jar-beak-${scale}`, () => new THREE.ConeGeometry(0.018 * scale, 0.045 * scale, 6)), mats.gold);
    beak.rotation.x = Math.PI / 2 + 0.3;
    beak.position.set(0, 0.285 * scale, 0.058 * scale);
    jar.add(beak);
  } else   if (lid === 'baboon') {
    const muzzle = new THREE.Mesh(sharedGeometry(`jar-muzzle-${scale}`, () => new THREE.BoxGeometry(0.046 * scale, 0.04 * scale, 0.05 * scale)), headMat);
    muzzle.position.set(0, 0.28 * scale, 0.045 * scale);
    jar.add(muzzle);
  }

  };
  swapInProp(jar, `/models/props/${jarFile}`, () => true, scale * 1.11, 0, buildFallback);
  return jar;
}

/** Small weathered turquoise/ochre mummiform Ushabti funerary figurine. */
function buildUshabti(mats: SharedMaterials, scale = 1): THREE.Group {
  const fig = new THREE.Group();
  const buildFallback = () => {
  const body = new THREE.Mesh(sharedGeometry(`ushabti-body-${scale}`, () => new THREE.CylinderGeometry(0.036 * scale, 0.022 * scale, 0.18 * scale, 10)), mats.faience);
  body.position.y = 0.09 * scale;
  body.castShadow = true;
  fig.add(body);

  const head = new THREE.Mesh(sharedGeometry(`ushabti-head-${scale}`, () => new THREE.SphereGeometry(0.034 * scale, 10, 8)), mats.faience);
  head.position.y = 0.2 * scale;
  fig.add(head);
  };
  swapInProp(fig, '/models/props/ushabti.glb', () => true, scale * 1.17, 0, buildFallback);
  return fig;
}

/** Dark polished basalt seated Sekhmet lioness-goddess statue with solar disk crown. */
function buildSekhmetStatue(mats: SharedMaterials): THREE.Group {
  const statue = new THREE.Group();
  const buildFallback = () => {
  const plinth = new THREE.Mesh(sharedGeometry('sekhmet-plinth', () => new THREE.BoxGeometry(0.46, 0.1, 0.56)), mats.trim);
  plinth.position.y = 0.05;
  plinth.castShadow = true;
  statue.add(plinth);

  const throne = new THREE.Mesh(sharedGeometry('sekhmet-throne', () => new THREE.BoxGeometry(0.36, 0.44, 0.36)), mats.darkStone);
  throne.position.set(0, 0.32, -0.06);
  throne.castShadow = true;
  statue.add(throne);

  const legs = new THREE.Mesh(sharedGeometry('sekhmet-legs', () => new THREE.BoxGeometry(0.26, 0.36, 0.22)), mats.darkStone);
  legs.position.set(0, 0.28, 0.1);
  statue.add(legs);

  const torso = new THREE.Mesh(sharedGeometry('sekhmet-torso', () => new THREE.CylinderGeometry(0.11, 0.13, 0.42, 10)), mats.darkStone);
  torso.position.set(0, 0.72, -0.02);
  torso.castShadow = true;
  statue.add(torso);

  const head = new THREE.Mesh(sharedGeometry('sekhmet-head', () => new THREE.SphereGeometry(0.11, 10, 10)), mats.darkStone);
  head.position.set(0, 1.0, 0);
  statue.add(head);

  const solarDisk = new THREE.Mesh(sharedGeometry('sekhmet-disk', () => new THREE.CylinderGeometry(0.12, 0.12, 0.04, 16)), mats.darkStone);
  solarDisk.rotation.x = Math.PI / 2;
  solarDisk.position.set(0, 1.2, 0);
  statue.add(solarDisk);

  // User scan (1.glb Sekhmet, prepared at 0.9 m): scaled to the alcove
  // statue's 1.32 m footprint height when the swap lands.
  };
  swapInProp(statue, '/models/props/sekhmet.glb', () => true, 1.47, 0, buildFallback);
  return statue;
}

/** Builds a glowing Egyptian oil-offering bowl for niches and shrines. */
function buildOfferingBowl(
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
): THREE.Group {
  const group = new THREE.Group();

  // Procedural fallback, built only if the GLB load fails (hide-until-loaded).
  const buildFallback = () => {
    const bowl = new THREE.Mesh(sharedGeometry('offering-bowl', () => new THREE.CylinderGeometry(0.11, 0.065, 0.08, 12)), mats.bronze);
    bowl.position.y = 0.04;
    group.add(bowl);

    const ember = new THREE.Mesh(sharedGeometry('offering-ember', () => new THREE.CylinderGeometry(0.085, 0.085, 0.02, 10)), mats.flame);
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
    const flame = new THREE.Mesh(sharedGeometry('offering-flame', () => new THREE.ConeGeometry(0.055, 0.15, 8)), flameMat);
    flame.position.y = 0.15;
    group.add(flame);

    if (effects) {
      effects.ambientFlames.push(ember, flame);
      effects.pulses.push({
        material: flameMat,
        base: 0.72,
        amplitude: 0.25,
        speed: 5.8,
        phase,
      });
    }
  };
  // User scan (low brazier): GLB is 1.0 m wide, scaled to the bowl's Ø0.22 m.
  swapInProp(group, '/models/props/brazier.glb', () => true, 0.22, 0, buildFallback, (clone) =>
    registerFlameFlicker(effects, clone, 5.8),
  );

  return group;
}

/** Builds a standing bronze Egyptian tripod brazier tucked neatly near chamber walls or portals. */
function buildFloorBrazier(
  mats: SharedMaterials,
  effects?: SceneEffects,
  phase = 0,
  kind: 'standing' | 'low' = 'standing',
): THREE.Group {
  const group = new THREE.Group();

  const buildFallback = () => {
  const base = new THREE.Mesh(sharedGeometry('brazier-base', () => new THREE.CylinderGeometry(0.14, 0.2, 0.08, 12)), mats.bronze);
  base.name = 'propBody';
  base.position.y = 0.04;
  group.add(base);

  const stem = new THREE.Mesh(sharedGeometry('brazier-stem', () => new THREE.CylinderGeometry(0.05, 0.075, 0.42, 10)), mats.bronze);
  stem.name = 'propBody';
  stem.position.y = 0.28;
  stem.castShadow = true;
  group.add(stem);

  const basin = new THREE.Mesh(sharedGeometry('brazier-basin', () => new THREE.CylinderGeometry(0.23, 0.12, 0.13, 14)), mats.bronze);
  basin.name = 'propBody';
  basin.position.y = 0.54;
  basin.castShadow = true;
  group.add(basin);

  const coals = new THREE.Mesh(sharedGeometry('brazier-coals', () => new THREE.CylinderGeometry(0.18, 0.16, 0.04, 12)), mats.flame);
  coals.name = 'propBody';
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
  const fire = new THREE.Mesh(sharedGeometry('brazier-fire', () => new THREE.ConeGeometry(0.11, 0.26, 10)), fireMat);
  fire.name = 'propFlame';
  fire.position.y = 0.72;
  group.add(fire);
  // GLB swap deferred until after the fallback definition (below).

  if (effects) {
    effects.ambientFlames.push(coals, fire);
    effects.pulses.push({
      material: fireMat,
      base: 0.7,
      amplitude: 0.28,
      speed: 6.4,
      phase,
    });
  }
  };
  swapInProp(
    group,
    kind === 'low' ? '/models/props/brazier.glb' : '/models/props/floor-sconce.glb',
    (c) => c.name === 'propBody' || c.name === 'propFlame',
    kind === 'low' ? 1 : 0.85,
    0,
    buildFallback,
    (clone) => registerFlameFlicker(effects, clone, 6.4),
  );

  return group;
}

function buildSpiralStaircase(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  // Clean grounded stone entrance dais on the floor (nothing hanging over the player's head)
  const outerPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.28, 0.08, 24), mats.trim);
  outerPlinth.position.y = 0.04;
  outerPlinth.receiveShadow = true;
  group.add(outerPlinth);

  const innerPad = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.92, 0.05, 24), mats.wall);
  innerPad.position.y = 0.09;
  innerPad.receiveShadow = true;
  group.add(innerPad);

  // Subtle perimeter sand drift ring on the entrance floor
  const sandRing = new THREE.Mesh(new THREE.RingGeometry(1.24, 1.46, 24), mats.sand);
  sandRing.rotation.x = -Math.PI / 2;
  sandRing.position.y = 0.015;
  group.add(sandRing);

  const shaftLight = new THREE.PointLight(0xf0dfc2, 1.6, 12, 1.4);
  shaftLight.position.set(0, KOM_WALL_HEIGHT - 0.3, 0);
  group.add(shaftLight);
  effects?.ambientPointLights.push(shaftLight);

  for (const sx of [-1.05, 1.05]) {
    const sekhmet = buildSekhmetStatue(mats);
    sekhmet.position.set(sx, 0.08, -0.55);
    group.add(sekhmet);
  }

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

/**
 * The exit: a shaft of daylight falling through a hole in the ceiling, with a rope hanging down
 * into it. It looks the same from every side (four corner obelisks, a stone ring on the floor),
 * so the explorer may walk in from any open neighbour. The light is pale daylight and comes
 * from above, which keeps it apart from the amber vortex of a loophole.
 */
function buildMonumentalExit(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  textures: KomElShoqafaTextureSet,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const top = KOM_WALL_HEIGHT - 0.03;
  const SHAFT_RADIUS = 0.75;

  // Stone ring on the floor with a gold inlay, the landing of the shaft
  const ring = new THREE.Mesh(new THREE.TorusGeometry(SHAFT_RADIUS + 0.12, 0.09, 8, 40), mats.trim);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  ring.receiveShadow = true;
  group.add(ring);

  const inlay = new THREE.Mesh(new THREE.TorusGeometry(SHAFT_RADIUS - 0.08, 0.025, 6, 40), mats.gold);
  inlay.rotation.x = Math.PI / 2;
  inlay.position.y = 0.05;
  group.add(inlay);

  // Four small obelisks at the corners of the cell, with gold tips: no front, no side
  const corner = KOM_CELL_SIZE / 2 - 0.42;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const obelisk = new THREE.Mesh(new THREE.BoxGeometry(0.26, 1.25, 0.26), mats.trim);
      obelisk.position.set(sx * corner, 0.62, sz * corner);
      obelisk.castShadow = true;
      group.add(obelisk);

    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.3, 4), mats.gold);
    tip.rotation.y = Math.PI / 4;
    tip.position.set(sx * corner, 1.4, sz * corner);
    group.add(tip);

    // Our model/appearance visuals (Sekhmet + low brazier flank the exit),
    // re-applied on top of main's corrected corner loop (side was undefined).
    const brazier = buildFloorBrazier(mats, effects, wx, 'low');
    brazier.scale.setScalar(0.85);
    brazier.position.set(sx * 1.15, 0.14, 0.64);
    group.add(brazier);

    const sekhmet = buildSekhmetStatue(mats);
    sekhmet.position.set(sx * 1.85, 0, 0.5);
    group.add(sekhmet);
    }
  }

  // The opening in the ceiling: a stone rim and a bright patch of sky
  const rim = new THREE.Mesh(new THREE.TorusGeometry(SHAFT_RADIUS, 0.1, 8, 40), mats.trim);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = top - 0.02;
  group.add(rim);

  const sky = new THREE.Mesh(new THREE.CircleGeometry(SHAFT_RADIUS, 32), glowMaterial(0xfff8e4, 0.95));
  sky.rotation.x = Math.PI / 2;
  sky.position.y = top;
  group.add(sky);

  // The light falling down: a wide soft cone and a narrow bright core
  const shaftOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(SHAFT_RADIUS, SHAFT_RADIUS + 0.25, KOM_WALL_HEIGHT, 28, 1, true),
    glowMaterial(EXIT_LIGHT, 0.14),
  );
  shaftOuter.position.y = KOM_WALL_HEIGHT / 2;
  group.add(shaftOuter);

  const shaftInner = new THREE.Mesh(
    new THREE.CylinderGeometry(SHAFT_RADIUS * 0.5, SHAFT_RADIUS * 0.62, KOM_WALL_HEIGHT, 20, 1, true),
    glowMaterial(0xfff6dc, 0.12),
  );
  shaftInner.position.y = KOM_WALL_HEIGHT / 2;
  group.add(shaftInner);

  const pool = new THREE.Mesh(new THREE.CircleGeometry(SHAFT_RADIUS + 0.4, 32), glowMaterial(0xfff2cc, 0.3));
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.035;
  group.add(pool);

  // A rope hangs from the opening to the floor, knotted every so often, coiled where it lands
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: 0x8a6a3f, roughness: 0.95, metalness: 0 });
  const ropeLength = top - 0.2;
  const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, ropeLength, 8), ropeMaterial);
  rope.position.set(0.18, 0.2 + ropeLength / 2, 0);
  rope.castShadow = true;
  group.add(rope);
  for (let y = 0.55; y < top - 0.2; y += 0.42) {
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), ropeMaterial);
    knot.position.set(0.18, y, 0);
    group.add(knot);
  }
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.045, 6, 18), ropeMaterial);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(0.18, 0.12, 0);
  group.add(coil);

  const haloMaterial = new THREE.SpriteMaterial({
    map: textures.dustSprite,
    color: EXIT_LIGHT,
    transparent: true,
    opacity: 0.36,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
    fog: false,
  });
  const halo = new THREE.Sprite(haloMaterial);
  halo.scale.set(3.8, 3.8, 1);
  halo.position.set(0, 1.6, 0);
  group.add(halo);

  if (effects) {
    effects.pulses.push(
      { material: shaftOuter.material as THREE.MeshBasicMaterial, base: 0.11, amplitude: 0.06, speed: 1.5, phase: wx },
      { material: pool.material as THREE.MeshBasicMaterial, base: 0.24, amplitude: 0.12, speed: 1.5, phase: wx },
      { material: haloMaterial, base: 0.3, amplitude: 0.12, speed: 1.5, phase: wx },
    );
  }

  const exitLight = new THREE.PointLight(0xfff0cc, 1.85, 18, 1.4);
  exitLight.position.set(0, 2.2, 0);
  group.add(exitLight);
  effects?.ambientPointLights.push(exitLight);

  return group;
}

/** A sunken tomb pit: weathered carved limestone shaft with subtle ochre warning glyphs. */
function buildPit(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  textures: KomElShoqafaTextureSet,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const coping = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.12, 0.42, 24, 1, true), mats.trim);
  coping.position.y = 0.21;
  coping.castShadow = true;
  group.add(coping);

  // Carved weathered limestone rim ring
  const rimRing = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.24, 28), mats.trim);
  rimRing.rotation.x = -Math.PI / 2;
  rimRing.position.y = 0.42;
  rimRing.receiveShadow = true;
  group.add(rimRing);

  // Four corner limestone piers
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), mats.wall);
    pier.position.set(Math.cos(angle) * 1.14, 0.24, Math.sin(angle) * 1.14);
    pier.rotation.y = -angle;
    pier.castShadow = true;
    group.add(pier);
  }

  // Deep shadow shaft void
  const void0 = new THREE.Mesh(
    new THREE.CircleGeometry(0.94, 24),
    new THREE.MeshBasicMaterial({ color: 0x0b0907, toneMapped: false }),
  );
  void0.rotation.x = -Math.PI / 2;
  void0.position.y = 0.03;
  group.add(void0);

  // Subtle dusty ochre Egyptian glyph ring etched around the stone rim (replaces neon red)
  const runeRingMat = new THREE.MeshBasicMaterial({
    map: textures.pitRunes,
    color: PIT_WARNING,
    transparent: true,
    opacity: 0.44,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const runeRing = new THREE.Mesh(new THREE.RingGeometry(0.92, 1.22, 32), runeRingMat);
  runeRing.rotation.x = -Math.PI / 2;
  runeRing.position.y = 0.43;
  group.add(runeRing);

  // Faint warm-ochre floor perimeter ring
  const warning = new THREE.Mesh(new THREE.RingGeometry(1.22, 1.38, 32), glowMaterial(PIT_WARNING, 0.22));
  warning.rotation.x = -Math.PI / 2;
  warning.position.y = 0.04;
  group.add(warning);

  if (effects) {
    effects.pulses.push(
      { material: runeRingMat, base: 0.32, amplitude: 0.16, speed: 1.8, phase: wx },
      { material: warning.material as THREE.MeshBasicMaterial, base: 0.16, amplitude: 0.1, speed: 1.8, phase: wx + wz },
    );
  }
  return group;
}

/** A loophole: carved stone portal ring with a spinning warm golden sand vortex. */
function buildLoophole(wx: number, wz: number, mats: SharedMaterials, effects?: SceneEffects): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  // Carved limestone portal ring on the floor
  const stoneRing = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.3, 32), mats.trim);
  stoneRing.rotation.x = -Math.PI / 2;
  stoneRing.position.y = 0.025;
  stoneRing.receiveShadow = true;
  group.add(stoneRing);

  const vortexMaterial = new THREE.MeshBasicMaterial({
    map: getSwirlTexture(),
    color: LOOPHOLE_GLOW,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const vortex = new THREE.Mesh(new THREE.CircleGeometry(1.08, 40), vortexMaterial);
  vortex.rotation.x = -Math.PI / 2;
  vortex.position.y = 0.05;
  group.add(vortex);

  const rim = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.18, 40), glowMaterial(LOOPHOLE_GLOW, 0.65));
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = 0.055;
  group.add(rim);

  const veil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.98, 1.35, 20, 1, true),
    glowMaterial(LOOPHOLE_GLOW, 0.08),
  );
  veil.position.y = 0.68;
  group.add(veil);

  if (effects) {
    effects.spinners.push({ object: vortex, speed: 1.7 });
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
  const frameBack = new THREE.Mesh(new THREE.PlaneGeometry(2.54, 2.26), mats.wall);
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

  // Place sculpted 4-head canopic jars, Ushabti figurines, and offering bowls inside the shelf recesses
  const jar1 = buildCanopicJar('alabaster', 0.9, mats, 'jackal');
  jar1.position.set(-0.76, 0.56, 0.14);
  loculi.add(jar1);

  const jar2 = buildCanopicJar('terracotta', 0.82, mats, 'falcon');
  jar2.position.set(-0.48, 0.56, 0.14);
  loculi.add(jar2);

  const ushabti1 = buildUshabti(mats, 1.05);
  ushabti1.position.set(0.46, 1.46, 0.14);
  loculi.add(ushabti1);

  const ushabti2 = buildUshabti(mats, 0.95);
  ushabti2.position.set(0.68, 1.46, 0.14);
  loculi.add(ushabti2);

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

/** Realistic wall-mounted iron/bronze torch with layered flame and rising ember spark dots. */
function addWallSconce(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  lightSpots?: THREE.Vector3[],
  effects?: SceneEffects,
  lateralOffset = 0,
  sparkTex?: THREE.Texture,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.06;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const sconce = new THREE.Group();
  sconce.position.set(faceDirX * offset, 1.88, faceDirZ * offset);
  sconce.rotation.y = rotY;

  // Procedural fallback, built only if the GLB load fails (hide-until-loaded).
  const buildFallback = () => {
  // Iron wall mount ring & bracket
  const bracket = new THREE.Mesh(sharedGeometry('sconce-bracket', () => new THREE.BoxGeometry(0.09, 0.24, 0.06)), mats.darkStone);
  bracket.name = 'propBody';
  bracket.position.set(lateralOffset, -0.06, 0.03);
  sconce.add(bracket);

  // Angled wooden/iron torch handle
  const handle = new THREE.Mesh(sharedGeometry('sconce-handle', () => new THREE.CylinderGeometry(0.028, 0.018, 0.34, 8)), mats.darkStone);
  handle.name = 'propBody';
  handle.position.set(lateralOffset, 0.02, 0.13);
  handle.rotation.x = 0.42;
  sconce.add(handle);

  // Iron fire basket cage at the torch head
  const basket = new THREE.Mesh(sharedGeometry('sconce-basket', () => new THREE.CylinderGeometry(0.072, 0.036, 0.1, 10)), mats.bronze);
  basket.name = 'propBody';
  basket.position.set(lateralOffset, 0.16, 0.2);
  sconce.add(basket);

  // Glowing coal/ember core
  const coal = new THREE.Mesh(
    sharedGeometry('sconce-coal', () => new THREE.SphereGeometry(0.05, 8, 8)),
    new THREE.MeshBasicMaterial({ color: 0xff6a1a, toneMapped: false }),
  );
  coal.name = 'propBody';
  coal.position.set(lateralOffset, 0.2, 0.2);
  sconce.add(coal);

  // Outer orange-amber flame tongue
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xff8a24,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const outerFlame = new THREE.Mesh(sharedGeometry('sconce-flame', () => new THREE.ConeGeometry(0.072, 0.24, 10)), flameMat);
  outerFlame.name = 'propFlame';
  outerFlame.position.set(lateralOffset, 0.3, 0.2);
  sconce.add(outerFlame);

  // Warm yellow inner flame core (no near-white)
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffb52e,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
  const innerFlame = new THREE.Mesh(sharedGeometry('sconce-core', () => new THREE.ConeGeometry(0.038, 0.15, 8)), coreMat);
  innerFlame.name = 'propFlame';
  innerFlame.position.set(lateralOffset, 0.27, 0.2);
  sconce.add(innerFlame);
  // GLB swap deferred until after the fallback definition (below).

  if (effects) {
    const phase = wallGroup.position.x + wallGroup.position.z + lateralOffset;
    effects.pulses.push(
      { material: flameMat, base: 0.72, amplitude: 0.24, speed: 7.5, phase },
      { material: coreMat, base: 0.78, amplitude: 0.2, speed: 9.2, phase: phase + 1.1 },
    );

    // Rising glowing ember/spark dots drifting up from the torch fire
    const count = 6;
    const arr = new Float32Array(count * 3);
    const phases: number[] = [];
    for (let i = 0; i < count; i++) {
      phases.push((i / count) + ((Math.abs(phase) * 0.13) % 1));
    }
    const sparkGeo = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(arr, 3);
    sparkGeo.setAttribute('position', posAttr);
    const sparkMat = new THREE.PointsMaterial({
      map: sparkTex,
      color: 0xffb84d,
      size: 0.085,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const sparks = new THREE.Points(sparkGeo, sparkMat);
    sparks.position.set(lateralOffset, 0.24, 0.2);
    sconce.add(sparks);
    effects.sparks.push({ positions: posAttr, phases, count, speed: 0.75 });
    effects.ambientFlames.push(coal, outerFlame, innerFlame, sparks);
  }
  };
  swapInProp(sconce, '/models/props/wall-torch.glb', (c) => c.name === 'propBody' || c.name === 'propFlame', 1, 0, buildFallback, (clone) => registerFlameFlicker(effects, clone, 7.5));

  if (lightSpots) {
    lightSpots.push(
      new THREE.Vector3(
        wallGroup.position.x + faceDirX * (offset + 0.56),
        2.18,
        wallGroup.position.z + faceDirZ * (offset + 0.56),
      ),
    );
  } else {
    const light = new THREE.PointLight(0xffa445, 1.75, 14, 1.25);
    light.position.set(lateralOffset, 0.34, 0.56);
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
  variant = 0,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.24;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const cluster = new THREE.Group();
  cluster.position.set(faceDirX * offset, 0, faceDirZ * offset);
  cluster.rotation.y = rotY;

  if (variant % 5 === 4) {
    const sekhmet = buildSekhmetStatue(mats);
    sekhmet.position.set(sideSign * 0.96, 0, 0.08);
    cluster.add(sekhmet);
  } else if (variant % 3 === 2) {
    // Round-topped carved limestone stele leaning against the wall base (artifact variety)
    const steleBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.1), mats.trim);
    steleBody.position.set(sideSign * 1.0, 0.28, -0.02);
    steleBody.rotation.x = -0.14;
    steleBody.castShadow = true;
    cluster.add(steleBody);

    const steleArch = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 12), mats.trim);
    steleArch.rotation.x = Math.PI / 2 - 0.14;
    steleArch.position.set(sideSign * 1.0, 0.55, -0.06);
    steleArch.castShadow = true;
    cluster.add(steleArch);

    const sideJar = buildCanopicJar('faience', 1.15, mats, 'human');
    sideJar.position.set(sideSign * 0.68, 0, 0.08);
    cluster.add(sideJar);
  } else {
    const heads: readonly ('jackal' | 'falcon' | 'baboon' | 'human')[] = ['jackal', 'falcon', 'baboon', 'human'];
    const mainVariant = variant % 2 === 0 ? 'alabaster' : 'faience';
    const mainJar = buildCanopicJar(mainVariant, 1.45, mats, heads[variant % 4]);
    mainJar.position.set(sideSign * 1.05, 0, 0);
    cluster.add(mainJar);

    const sideJar = buildCanopicJar('terracotta', 1.1, mats, heads[(variant + 1) % 4]);
    sideJar.position.set(sideSign * 0.82, 0, 0.08);
    cluster.add(sideJar);
  }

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

      // Span beams consistently across both single-lane corridors and 2-lane halls
      const wallLeft = !isOpenCell(cells, x - 1, y);
      const wallRight = !isOpenCell(cells, x + 1, y);
      const wallUp = !isOpenCell(cells, x, y - 1);
      const wallDown = !isOpenCell(cells, x, y + 1);

      if (wallLeft && wallRight) {
        const beam = new THREE.Mesh(beamGeoX, mats.trim);
        beam.position.set(wx, KOM_WALL_HEIGHT - 0.04, wz);
        beam.castShadow = true;
        ceilingGroup.add(beam);
      } else if (wallUp && wallDown) {
        const beam = new THREE.Mesh(beamGeoZ, mats.trim);
        beam.position.set(wx, KOM_WALL_HEIGHT - 0.04, wz);
        beam.castShadow = true;
        ceilingGroup.add(beam);
      } else if (y % 2 === 0) {
        // Multi-lane hall: span across all lanes on even rows so beams never stop mid-hall
        const beam = new THREE.Mesh(beamGeoX, mats.trim);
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
    muralAnubisBier: new THREE.MeshStandardMaterial({
      map: textures.muralAnubisBier,
      normalMap: textures.muralAnubisBierNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralSolarBarque: new THREE.MeshStandardMaterial({
      map: textures.muralSolarBarque,
      normalMap: textures.muralSolarBarqueNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralOsirisCourt: new THREE.MeshStandardMaterial({
      map: textures.muralOsirisCourt,
      normalMap: textures.muralOsirisCourtNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    muralLapisQueen: new THREE.MeshStandardMaterial({
      map: textures.muralLapisQueen,
      normalMap: textures.muralLapisQueenNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughness: 0.9,
      envMapIntensity: 0.15,
    }),
    wallWritings: new THREE.MeshStandardMaterial({
      map: textures.wallWritings,
      normalMap: textures.wallWritingsNormal,
      normalScale: new THREE.Vector2(1.3, 1.3),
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
    faience: new THREE.MeshStandardMaterial({
      color: 0x26797f,
      roughness: 0.34,
      metalness: 0.08,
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

  // Sculpted painted tomb ceiling (inside ceilingGroup so the 2D View stays unobstructed)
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

  // (Ambient dust motes removed: stray light dots.)

  const wallGeo = new THREE.BoxGeometry(KOM_CELL_SIZE, KOM_WALL_HEIGHT, KOM_CELL_SIZE);
  const plainTopWallMats = [mats.wall, mats.wall, mats.wallTopPlain, mats.wall, mats.wall, mats.wall];
  const topReliefWallSets = [
    [mats.wall, mats.wall, mats.wallTopRelief, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopScarab, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopDeities, mats.wall, mats.wall, mats.wall],
    [mats.wall, mats.wall, mats.wallTopSymbols, mats.wall, mats.wall, mats.wall],
  ];
  const wallMurals: readonly THREE.MeshStandardMaterial[] = [
    mats.muralAnubisBier,
    mats.muralOsirisCourt,
    mats.muralWeighingHeart,
    mats.muralProcession,
    mats.muralHieroglyphs,
    mats.muralSolarBarque,
    mats.muralIsisWings,
    mats.muralLapisQueen,
  ];

  noteSharedMaterials(mats);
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
        let wallMaterials = [...plainTopWallMats];
        if (topSeed % 3 === 0) {
          const idx = isHorizontalRun ? (topSeed % 2 === 0 ? 0 : 2) : (topSeed % 2 === 0 ? 1 : 3);
          wallMaterials = [...topReliefWallSets[idx]];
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
              addWallSconce(wallGroup, dx, dz, mats, lightSpots, effects, 1.24, textures.dustSprite);
              placedSconce = true;
            }
          } else if (!isChamberWall && (x + y) % 4 === 0) {
            addLoculiNiches(wallGroup, dx, dz, mats, effects, hash);
          } else {
            // Balanced tomb ratio: 40% scene murals, 40% carved hieroglyphic writings, 20% plain limestone.
            const muralGate = Math.abs(x * 19 + y * 29 + (dx + 2) * 5 + (dz + 2) * 11) % 10;
            const faceIndex = dx === 1 ? 0 : dx === -1 ? 1 : dz === 1 ? 4 : 5;
            if (muralGate < 4) {
              const muralIdx = Math.abs(x * 31 + y * 17 + (dx + 2) * 7 + (dz + 2) * 13) % wallMurals.length;
              wallMaterials[faceIndex] = wallMurals[muralIdx];
            } else if (muralGate < 8) {
              wallMaterials[faceIndex] = muralGate % 2 === 0 ? mats.wallWritings : mats.muralHieroglyphs;
            }
            if (!placedSconce && hash % 3 === 0) {
              addWallSconce(wallGroup, dx, dz, mats, lightSpots, effects, 1.15, textures.dustSprite);
              placedSconce = true;
            }
          }

          if (!placedCornerProp && hash % 4 === 0) {
            if (isChamberWall) {
              const brazier = buildFloorBrazier(mats, effects, hash);
              const rotY = Math.atan2(dx, dz);
              const bOff = KOM_CELL_SIZE / 2 + 0.34;
              brazier.position.set(dx * bOff - dz * 1.02, 0, dz * bOff + dx * 1.02);
              brazier.rotation.y = rotY;
              wallGroup.add(brazier);
            } else {
              addCornerJars(wallGroup, dx, dz, hash % 2 === 0 ? 1 : -1, mats, hash);
            }
            placedCornerProp = true;
          }
        }

        group.add(wallGroup);
      } else if (cell === 'ENTRANCE') {
        group.add(buildSpiralStaircase(wx, wz, mats, effects));
      } else if (cell === 'EXIT') {
        group.add(buildMonumentalExit(wx, wz, mats, textures, effects));
      } else if (cell === 'WELL') {
        group.add(buildPit(wx, wz, mats, textures, effects));
      } else if (cell === 'LOOPHOLE') {
        group.add(buildLoophole(wx, wz, mats, effects));
      }
    });
  });
}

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
//   pit      = pitch black void inside a blood-red warning ring (it costs a life)
const EXIT_LIGHT = 0xffe9b0;
const LOOPHOLE_GLOW = 0x6fe6ff;
const PIT_WARNING = 0xc2281a;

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
  readonly trim: THREE.MeshStandardMaterial;
  readonly floor: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly pillarShaft: THREE.MeshStandardMaterial;
  readonly lintel: THREE.MeshStandardMaterial;
  readonly serpent: THREE.MeshStandardMaterial;
  readonly sarcophagus: THREE.MeshStandardMaterial;
  readonly darkRecess: THREE.MeshStandardMaterial;
  readonly bronze: THREE.MeshStandardMaterial;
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

function buildPillar(wx: number, wz: number, mats: SharedMaterials): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.22, 1.52), mats.trim);
  plinth.position.y = 0.115;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const torus = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.09, 12, 24), mats.trim);
  torus.rotation.x = Math.PI / 2;
  torus.position.y = 0.26;
  group.add(torus);

  const shaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.54, 0.63, KOM_WALL_HEIGHT - 0.88, 24),
    mats.pillarShaft,
  );
  shaft.position.y = 0.28 + (KOM_WALL_HEIGHT - 0.88) / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  group.add(shaft);

  // Carved necking collar ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.045, 10, 24), mats.trim);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = KOM_WALL_HEIGHT - 0.6;
  group.add(collar);

  // Flared Egyptian papyrus-Corinthian capital
  const capital = new THREE.Mesh(
    new THREE.CylinderGeometry(0.84, 0.54, 0.42, 24),
    mats.pillarShaft,
  );
  capital.position.y = KOM_WALL_HEIGHT - 0.37;
  capital.castShadow = true;
  group.add(capital);

  const abacus = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.15, 1.54), mats.trim);
  abacus.position.y = KOM_WALL_HEIGHT - 0.085;
  abacus.castShadow = true;
  group.add(abacus);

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
      map: mats.wall.map,
      normalMap: mats.wall.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughness: 0.92,
      side: THREE.BackSide,
    }),
  );
  rotundaWall.position.y = KOM_WALL_HEIGHT + 1.45;
  group.add(rotundaWall);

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

function buildMonumentalExit(
  wx: number,
  wz: number,
  mats: SharedMaterials,
  textures: KomElShoqafaTextureSet,
  effects?: SceneEffects,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const step = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.13, 1.0), mats.trim);
  step.position.set(0, 0.07, 0.15);
  step.receiveShadow = true;
  group.add(step);

  // Flanking jambs cleanly below lintel (no overlap)
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.52, 2.08, 0.6), mats.wall);
    jamb.position.set(side * 0.98, 1.05, 0);
    jamb.castShadow = true;
    group.add(jamb);

    const relief = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 1.75), mats.serpent);
    relief.position.set(side * 0.98, 1.05, 0.31);
    group.add(relief);
  }

  // Carved winged sun disk + egg-and-dart cornice lintel sitting cleanly at y=2.10..2.58
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.48, 0.66), mats.lintel);
  lintel.position.set(0, 2.34, 0);
  lintel.castShadow = true;
  group.add(lintel);

  // Classical triangular Greco-Roman pediment sitting cleanly on top of lintel
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.48, 3), mats.trim);
  pediment.rotation.y = Math.PI / 6;
  pediment.scale.set(1.12, 1, 0.4);
  pediment.position.set(0, 2.82, 0);
  group.add(pediment);

  // --- Daylight pouring out of the exit -------------------------------------------------
  // A tall shaft of light (two nested cylinders), a pool of light on the floor and a big soft
  // halo that always faces the camera. None of them use fog, so the glow shows from several
  // cells away whenever there is a clear line of sight.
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

/** A pit: pitch black, deep, inside a blood-red warning ring. Stepping in costs a life. */
function buildPit(wx: number, wz: number, mats: SharedMaterials, effects?: SceneEffects): THREE.Group {
  const group = new THREE.Group();
  group.position.set(wx, 0, wz);

  const coping = new THREE.Mesh(new THREE.CylinderGeometry(0.98, 1.1, 0.46, 20, 1, true), mats.darkRecess);
  coping.position.y = 0.23;
  coping.castShadow = true;
  group.add(coping);

  // Rough lip stones around the opening
  for (let i = 0; i < 9; i++) {
    const angle = (i / 9) * Math.PI * 2;
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.3), mats.trim);
    stone.position.set(Math.cos(angle) * 1.06, 0.4, Math.sin(angle) * 1.06);
    stone.rotation.y = -angle;
    stone.castShadow = true;
    group.add(stone);
  }

  // The void: pure black, with a few ever darker rings so it reads as deep, not as a painted disc.
  const void0 = new THREE.Mesh(
    new THREE.CircleGeometry(0.94, 24),
    new THREE.MeshBasicMaterial({ color: 0x050302, toneMapped: false }),
  );
  void0.rotation.x = -Math.PI / 2;
  void0.position.y = 0.03;
  group.add(void0);
  const void1 = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 24),
    new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false }),
  );
  void1.rotation.x = -Math.PI / 2;
  void1.position.y = 0.04;
  group.add(void1);

  // Blood-red warning ring on the floor around the pit, pulsing slowly.
  const warning = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.42, 32), glowMaterial(PIT_WARNING, 0.55));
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
      { material: warning.material as THREE.MeshBasicMaterial, base: 0.4, amplitude: 0.3, speed: 2.4, phase: wx + wz },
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

  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(KOM_CELL_SIZE, 0.16, 0.06), mats.trim);
  baseboard.position.set(0, 0.085, 0);
  baseboard.receiveShadow = true;
  trimGroup.add(baseboard);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(KOM_CELL_SIZE, 0.14, 0.06), mats.trim);
  cornice.position.set(0, KOM_WALL_HEIGHT - 0.08, 0);
  cornice.castShadow = true;
  trimGroup.add(cornice);

  wallGroup.add(trimGroup);
}

function addLoculiNiches(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.05;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const loculi = new THREE.Group();
  loculi.position.set(faceDirX * offset, 0, faceDirZ * offset);
  loculi.rotation.y = rotY;

  for (const rowY of [0.82, 1.72]) {
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.11, 0.2), mats.trim);
    shelf.position.set(0, rowY - 0.32, 0.08);
    shelf.castShadow = true;
    loculi.add(shelf);

    for (const colX of [-0.62, 0.62]) {
      const recess = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.52, 0.08), mats.darkRecess);
      recess.position.set(colX, rowY, 0.02);
      loculi.add(recess);
    }
  }

  for (const divX of [-1.12, 0, 1.12]) {
    const divider = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.82, 0.18), mats.trim);
    divider.position.set(divX, 1.25, 0.07);
    divider.castShadow = true;
    loculi.add(divider);
  }

  wallGroup.add(loculi);
}

function addSarcophagusNiche(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.05;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const alcove = new THREE.Group();
  alcove.position.set(faceDirX * offset, 0, faceDirZ * offset);
  alcove.rotation.y = rotY;

  const backing = new THREE.Mesh(new THREE.BoxGeometry(2.16, 1.82, 0.06), mats.darkRecess);
  backing.position.set(0, 1.0, 0.01);
  alcove.add(backing);

  for (const side of [-1, 1]) {
    const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.92, 0.24), mats.trim);
    pilaster.position.set(side * 1.12, 0.98, 0.12);
    pilaster.castShadow = true;
    alcove.add(pilaster);
  }

  const sarcophagus = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.82, 0.54), mats.sarcophagus);
  sarcophagus.position.set(0, 0.42, 0.28);
  sarcophagus.castShadow = true;
  sarcophagus.receiveShadow = true;
  alcove.add(sarcophagus);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.12, 0.6), mats.trim);
  lid.position.set(0, 0.9, 0.28);
  lid.castShadow = true;
  alcove.add(lid);

  const arch = new THREE.Mesh(new THREE.TorusGeometry(1.06, 0.12, 12, 24, Math.PI), mats.trim);
  arch.position.set(0, 1.92, 0.12);
  alcove.add(arch);

  const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.32, 0.2), mats.lintel);
  lintel.position.set(0, 2.02, 0.12);
  alcove.add(lintel);

  wallGroup.add(alcove);
}

function addWallSconce(
  wallGroup: THREE.Group,
  faceDirX: number,
  faceDirZ: number,
  mats: SharedMaterials,
  lightSpots?: THREE.Vector3[],
): void {
  const offset = KOM_CELL_SIZE / 2 + 0.08;
  const rotY = Math.atan2(faceDirX, faceDirZ);

  const sconce = new THREE.Group();
  sconce.position.set(faceDirX * offset, 1.95, faceDirZ * offset);
  sconce.rotation.y = rotY;

  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.06, 0.08, 12), mats.bronze);
  bowl.position.set(0, 0, 0.1);
  sconce.add(bowl);

  const candle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.035, 0.12, 10),
    new THREE.MeshStandardMaterial({ color: 0xe8dcc4, roughness: 0.85 }),
  );
  candle.position.set(0, 0.08, 0.1);
  sconce.add(candle);

  const wick = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), mats.flame);
  wick.position.set(0, 0.16, 0.1);
  sconce.add(wick);

  if (lightSpots) {
    // Real point lights are expensive: every lit pixel pays for every light. The caller owns a
    // small pool of lights and moves it to the spots nearest to the hero.
    lightSpots.push(
      new THREE.Vector3(
        wallGroup.position.x + faceDirX * (offset + 0.58),
        1.95 + 0.28,
        wallGroup.position.z + faceDirZ * (offset + 0.58),
      ),
    );
  } else {
    const light = new THREE.PointLight(0xffa94d, 1.65, 11, 1.35);
    light.position.set(0, 0.28, 0.58);
    sconce.add(light);
  }

  wallGroup.add(sconce);
}

export function buildKomElShoqafaScene(
  group: THREE.Group,
  cells: readonly (readonly CellType[])[],
  width: number,
  height: number,
  textures: KomElShoqafaTextureSet,
  lightSpots?: THREE.Vector3[],
  effects?: SceneEffects,
): void {
  const mats: SharedMaterials = {
    wall: new THREE.MeshStandardMaterial({
      map: textures.limestoneWall,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.limestoneRoughness,
      roughness: 0.96,
      envMapIntensity: 0.15,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    }),
    trim: new THREE.MeshStandardMaterial({
      map: textures.limestoneWall,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.96,
      envMapIntensity: 0.15,
    }),
    floor: new THREE.MeshStandardMaterial({
      map: textures.limestoneFloor,
      normalMap: textures.floorNormal,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.limestoneRoughness,
      roughness: 0.96,
      envMapIntensity: 0.12,
    }),
    ceiling: new THREE.MeshStandardMaterial({
      map: textures.roughCeiling,
      normalMap: textures.ceilingNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.96,
      side: THREE.FrontSide,
    }),
    pillarShaft: new THREE.MeshStandardMaterial({
      map: textures.pillarFluted,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.9,
    }),
    lintel: new THREE.MeshStandardMaterial({
      map: textures.lintelRelief,
      normalMap: textures.lintelNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.88,
    }),
    serpent: new THREE.MeshStandardMaterial({
      map: textures.serpentRelief,
      normalMap: textures.limestoneNormal,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.88,
    }),
    sarcophagus: new THREE.MeshStandardMaterial({
      map: textures.sarcophagusFront,
      normalMap: textures.sarcophagusNormal,
      normalScale: new THREE.Vector2(1.35, 1.35),
      roughness: 0.88,
    }),
    darkRecess: new THREE.MeshStandardMaterial({
      color: 0x16110b,
      roughness: 1,
    }),
    bronze: new THREE.MeshStandardMaterial({
      color: 0x6b512e,
      metalness: 0.65,
      roughness: 0.38,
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

  // Sculpted uneven rock-cut ceiling (FrontSide facing down; culled from top-down view)
  const ceilingGeo = new THREE.PlaneGeometry(totalW, totalH, width * 2, height * 2);
  const posAttr = ceilingGeo.attributes['position'];
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vy = posAttr.getY(i);
    const wave = Math.sin(vx * 0.45) * Math.cos(vy * 0.45) * 0.08;
    posAttr.setZ(i, wave);
  }
  ceilingGeo.computeVertexNormals();

  const ceiling = new THREE.Mesh(ceilingGeo, mats.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(centerX, KOM_WALL_HEIGHT + 0.08, centerZ);
  group.add(ceiling);

  // Soft airborne limestone dust motes using radial alpha sprite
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
      color: 0xdcd6d0,
      size: 0.16,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  group.add(motes);

  const wallGeo = new THREE.BoxGeometry(KOM_CELL_SIZE, KOM_WALL_HEIGHT, KOM_CELL_SIZE);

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

        const block = new THREE.Mesh(wallGeo, mats.wall);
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
        for (const [dx, dz] of directions) {
          if (isOpenCell(cells, x + dx, y + dz)) {
            addWallTrim(wallGroup, dx, dz, mats);
            const isChamberWall = isOpenCell(cells, x + dx * 2, y + dz * 2);
            if (isChamberWall && (x + y) % 3 === 0) {
              addSarcophagusNiche(wallGroup, dx, dz, mats);
            } else if (!isChamberWall && (x + y) % 2 === 0) {
              addLoculiNiches(wallGroup, dx, dz, mats);
            } else if (!placedSconce && (x * 7 + y * 13) % 7 === 0) {
              addWallSconce(wallGroup, dx, dz, mats, lightSpots);
              placedSconce = true;
            }
          }
        }

        group.add(wallGroup);
      } else if (cell === 'ENTRANCE') {
        group.add(buildSpiralStaircase(wx, wz, mats));
      } else if (cell === 'EXIT') {
        group.add(buildMonumentalExit(wx, wz, mats, textures, effects));
      } else if (cell === 'WELL') {
        group.add(buildPit(wx, wz, mats, effects));
      } else if (cell === 'LOOPHOLE') {
        group.add(buildLoophole(wx, wz, effects));
      }
    });
  });
}

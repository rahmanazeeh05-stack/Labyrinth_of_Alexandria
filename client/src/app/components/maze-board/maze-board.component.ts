import {
  AfterViewInit,
  Component,
  inject,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
} from '@angular/core';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Direction, GameState } from '../../models/game.models';
import { GameEventService } from '../../services/game-event.service';
import {
  KOM_CELL_SIZE,
  SceneEffects,
  buildKomElShoqafaScene,
  createSceneEffects,
} from './kom-el-shoqafa-builder';
import {
  createGemModel,
  createGuardianModel,
  createHeroModel,
} from './kom-el-shoqafa-entities';
import { DampedAngle, DampedValue, shortestAngle } from './smooth-motion';
import {
  KomElShoqafaTextureSet,
  createKomElShoqafaTextures,
} from './kom-el-shoqafa-textures';

export type CameraMode = '1st' | '3rd' | 'closeup' | 'iso';

/** The order the C key walks through the four view modes. */
const CAMERA_ORDER: readonly CameraMode[] = ['1st', '3rd', 'closeup', 'iso'];

const KEY_TO_DIRECTION: Readonly<Record<string, Direction>> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  w: 'UP',
  s: 'DOWN',
  a: 'LEFT',
  d: 'RIGHT',
};

/** Roughly how long (seconds) the explorer takes to glide to the next cell. Smaller = snappier. */
const HERO_SMOOTH_TIME = 0.15;
/** Guardians are a little heavier than the explorer, so they glide a bit slower. */
const GUARDIAN_SMOOTH_TIME = 0.18;
/** Smooth times for turning on the spot (seconds). */
const HERO_TURN_SMOOTH_TIME = 0.09;
const GUARDIAN_TURN_SMOOTH_TIME = 0.14;
/** Speed limits: three cells per second when walking, about 14 radians per second when turning. */
const MAX_WALK_SPEED = KOM_CELL_SIZE * 3;
const MAX_TURN_SPEED = 14;
/** The next step may be requested once the current one is this close to its end (no stop between steps). */
const CHAIN_DISTANCE = KOM_CELL_SIZE * 0.6;
/** Walking pace while a key is held: one step per this many milliseconds (bigger = slower). */
const HELD_STEP_INTERVAL_MS = 400;
/**
 * A turn happens once per key press (holding the key does not keep turning). This is only a
 * guard against a key bouncing or a double click: two presses closer than this count as one.
 */
const TURN_INTERVAL_MS = 120;
/** The HUD compass only hears about a new heading when it changed by at least this many degrees. */
const HEADING_EMIT_STEP_DEG = 0.25;
/** A standing hero starts walking once the turn is nearly finished (radians, about 20 degrees). */
const TURN_BEFORE_WALK = 0.35;
/** Any jump bigger than this (loophole, respawn, restart) snaps instead of sliding through walls. */
const SNAP_DISTANCE = KOM_CELL_SIZE * 1.5;
/** An enemy only changes its heading when it still has at least this far to go. */
const HEADING_MIN_DISTANCE = 0.08;
/** How many wall sconces really light the scene at once (the nearest ones to the hero). */
const SCONCE_POOL_SIZE = 16;
/** Height of the first-person camera bob while walking, in world units (0 switches it off). */
const HEAD_BOB = 0.035;

@Component({
  selector: 'app-maze-board',
  standalone: true,
  templateUrl: './maze-board.component.html',
  styleUrl: './maze-board.component.scss',
})
export class MazeBoardComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) gameState!: GameState;
  @Input() isMoving = false;
  @Output() readonly moveRequested = new EventEmitter<Direction>();

  @ViewChild('canvasHost', { static: true }) private readonly canvasHost!: ElementRef<HTMLDivElement>;

  cameraMode: CameraMode = '1st';

  private readonly eventService = inject(GameEventService);
  private readonly effects: SceneEffects = createSceneEffects();
  private lastEmittedHeading = Number.NaN;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, 0.25, 110);
  private readonly boardGroup = new THREE.Group();
  private readonly ceilingGroup = new THREE.Group();
  private readonly actorGroup = new THREE.Group();
  private readonly gemGroup = new THREE.Group();
  private readonly fog = new THREE.FogExp2(0x070504, 0.042);
  private readonly hemiLight = new THREE.HemisphereLight(0xd9b88c, 0x1a120b, 0.1);
  private readonly overviewDirLight = new THREE.DirectionalLight(0xf3dfc0, 0.0);
  private readonly lanternLight = new THREE.PointLight(0xffb35c, 1.7, 11, 1.45);
  private readonly sconceSpots: THREE.Vector3[] = [];
  private readonly sconcePool: THREE.PointLight[] = [];
  private readonly clock = new THREE.Clock();
  private readonly targetFocus = new THREE.Vector3();
  private readonly currentFocus = new THREE.Vector3();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private heroMesh: THREE.Group | null = null;
  private readonly enemyMeshes: THREE.Group[] = [];
  private readonly gemMeshes: THREE.Group[] = [];
  private readonly actorMixers: THREE.AnimationMixer[] = [];
  private readonly gemMixers: THREE.AnimationMixer[] = [];
  private readonly enemyTargets: THREE.Vector3[] = [];
  private readonly lastCameraFocus = new THREE.Vector3();
  private readonly focusDelta = new THREE.Vector3();
  private actorsGameId: string | null = null;
  private gemsKey = '';
  private displayYaw = 0;
  private lastCameraYaw = 0;
  private lastTurnAt = 0;
  private lastStepAt = 0;
  /** Keys and buttons that are down right now. The frame loop repeats them, not the operating system. */
  private readonly held = new Set<Direction>();
  private readonly tmpDir = new THREE.Vector3();
  private closeUpTarget: 'hero' | 'enemy' | 'gem' = 'hero';
  private textures: KomElShoqafaTextureSet | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private orbitControls: OrbitControls | null = null;
  private animationFrameId: number | null = null;
  private lastGridKey: string | null = null;
  private heroYaw = 0;
  // Smooth motion state: positions and angles are springs, so starts, stops and turns ease in and out.
  private readonly heroX = new DampedValue();
  private readonly heroZ = new DampedValue();
  private readonly heroTurn = new DampedAngle();
  private readonly enemyX: DampedValue[] = [];
  private readonly enemyZ: DampedValue[] = [];
  private readonly enemyTurn: DampedAngle[] = [];
  private readonly enemyHeading: number[] = [];
  private readonly enemyPhase: number[] = [];
  private walkPhase = 0;
  // A jump of the server position (loophole, respawn, restart) must snap. It is detected when the
  // new state arrives, by comparing the old and the new cell, never by the distance to the model
  // (a chained step can legitimately be almost two cells away from it).
  private heroSnapPending = true;
  private lastLives = Number.POSITIVE_INFINITY;
  private readonly enemySnapPending: boolean[] = [];
  private bobOffset = 0;

  private readonly handleResize = (): void => {
    if (!this.renderer) {
      return;
    }
    const host = this.canvasHost.nativeElement;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  private readonly preventMiddleClick = (event: MouseEvent): void => {
    if (event.button === 1) {
      event.preventDefault();
    }
  };

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === 'c') {
      event.preventDefault();
      if (!event.repeat) {
        this.cycleCameraMode();
      }
      return;
    }
    const dir = KEY_TO_DIRECTION[key];
    if (!dir) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      return; // the frame loop repeats held keys; the OS repeat delay would make it stutter
    }
    this.held.add(dir);
    this.pressNow(dir);
  }

  @HostListener('window:keyup', ['$event'])
  onKeyUp(event: KeyboardEvent): void {
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    const dir = KEY_TO_DIRECTION[key];
    if (dir) {
      this.held.delete(dir);
    }
  }

  @HostListener('window:blur')
  onWindowBlur(): void {
    this.held.clear(); // never keep walking after the window lost focus
  }

  /** An on-screen arrow was pressed down (it stays held until released). */
  holdStart(direction: Direction): void {
    this.held.add(direction);
    this.pressNow(direction);
  }

  /** An on-screen arrow was released (or the pointer left it). */
  holdEnd(direction: Direction): void {
    this.held.delete(direction);
  }

  /**
   * Repeats the held keys every frame, but only for walking (UP / DOWN). LEFT / RIGHT are not
   * repeated: one press turns the view exactly 90 degrees, however long the key stays down.
   */
  private driveHeldKeys(): void {
    if (this.held.size === 0) {
      return;
    }
    const walk: Direction | null = this.held.has('UP') ? 'UP' : this.held.has('DOWN') ? 'DOWN' : null;
    if (walk && performance.now() - this.lastStepAt >= HELD_STEP_INTERVAL_MS) {
      this.pressNow(walk);
    }
  }

  /** Handles a press at once; a step that was really requested restarts the held-key pace. */
  private pressNow(direction: Direction): void {
    if (this.emitMove(direction) && (direction === 'UP' || direction === 'DOWN')) {
      this.lastStepAt = performance.now();
    }
  }

  ngAfterViewInit(): void {
    this.initScene();
    this.syncBoard();
    this.setCameraMode(this.cameraMode);
    this.startLoop();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['gameState'] && this.renderer) {
      this.syncBoard();
    }
  }

  ngOnDestroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.renderer?.domElement.removeEventListener('mousedown', this.preventMiddleClick);
    this.disposeObjectTree(this.boardGroup);
    this.disposeObjectTree(this.ceilingGroup);
    this.disposeObjectTree(this.actorGroup);
    this.disposeObjectTree(this.gemGroup);
    this.textures?.dispose();
    this.envTarget?.dispose();
    this.orbitControls?.dispose();
    this.renderer?.dispose();
  }

  /** The on-screen arrows are only disabled when the game is over (not while a request runs). */
  get controlsDisabled(): boolean {
    return this.gameState.status !== 'IN_PROGRESS';
  }

  /**
   * Tank-style controls, relative to the way the hero faces:
   * UP walks forward, DOWN steps backward, LEFT / RIGHT only turn the body by 90 degrees.
   * Turning never moves the hero and never costs a turn. Only UP / DOWN ask the server to
   * play a turn; the server then decides whether it is a wall, a well, and so on.
   */
  emitMove(direction: Direction): boolean {
    if (this.gameState.status !== 'IN_PROGRESS') {
      return false;
    }
    if (direction === 'LEFT' || direction === 'RIGHT') {
      const now = performance.now();
      if (now - this.lastTurnAt >= TURN_INTERVAL_MS) {
        this.lastTurnAt = now;
        this.turnView(direction);
      }
      return false;
    }
    if (this.isMoving || this.controlsDisabled || !this.canAcceptStep()) {
      return false;
    }
    this.moveRequested.emit(this.resolveDirection(direction));
    return true;
  }

  /** Turns the first-person view by 90 degrees without moving (a pure view change). */
  private turnView(side: 'LEFT' | 'RIGHT'): void {
    this.heroYaw += side === 'LEFT' ? Math.PI / 2 : -Math.PI / 2;
  }

  /** The world direction the hero currently faces (the body only ever faces one of the four). */
  private facingDirection(): Direction {
    const fx = Math.round(Math.sin(this.heroYaw));
    const fz = Math.round(Math.cos(this.heroYaw));
    if (fz > 0) {
      return 'DOWN';
    }
    if (fz < 0) {
      return 'UP';
    }
    return fx > 0 ? 'RIGHT' : 'LEFT';
  }

  /** UP = the way the hero faces, DOWN = the opposite way. */
  private resolveDirection(key: Direction): Direction {
    const facing = this.facingDirection();
    if (key === 'UP') {
      return facing;
    }
    switch (facing) {
      case 'UP':
        return 'DOWN';
      case 'DOWN':
        return 'UP';
      case 'LEFT':
        return 'RIGHT';
      default:
        return 'LEFT';
    }
  }

  /** At the start of a game the view faces the first open corridor next to the entrance. */
  private openFacingYaw(): number {
    const x = this.gameState.hero.x;
    const y = this.gameState.hero.y;
    const order: readonly { d: Direction; dx: number; dy: number }[] = [
      { d: 'DOWN', dx: 0, dy: 1 },
      { d: 'RIGHT', dx: 1, dy: 0 },
      { d: 'UP', dx: 0, dy: -1 },
      { d: 'LEFT', dx: -1, dy: 0 },
    ];
    const open = order.filter((o) => {
      const cell = this.gameState.cells[y + o.dy]?.[x + o.dx];
      return !!cell && cell !== 'WALL';
    });
    // Prefer a plain corridor over a well or a loophole, so the first view is a safe one.
    const plain = open.find((o) => {
      const cell = this.gameState.cells[y + o.dy][x + o.dx];
      return cell !== 'WELL' && cell !== 'LOOPHOLE';
    });
    const chosen = plain ?? open[0];
    if (chosen) {
      return this.yawFor(chosen.d);
    }
    return 0;
  }

  private yawFor(direction: Direction): number {
    switch (direction) {
      case 'UP':
        return Math.PI;
      case 'DOWN':
        return 0;
      case 'LEFT':
        return -Math.PI / 2;
      default:
        return Math.PI / 2;
    }
  }

  /**
   * True when the current step is nearly over, for the hero and for every guardian. The next
   * step may then be requested while the last one is still gliding, so a held key walks on
   * without stopping at every cell, and no guardian is left more than one cell behind.
   */
  private canAcceptStep(): boolean {
    const heroLeft = Math.hypot(this.targetFocus.x - this.heroX.value, this.targetFocus.z - this.heroZ.value);
    if (heroLeft > CHAIN_DISTANCE) {
      return false;
    }
    return this.enemyTargets.every((target, idx) => {
      const x = this.enemyX[idx];
      const z = this.enemyZ[idx];
      return !x || !z || Math.hypot(target.x - x.value, target.z - z.value) <= CHAIN_DISTANCE;
    });
  }

  /** C key: switches to the next view mode (1st person, 3rd person, close-up, 2D view, and round again). */
  cycleCameraMode(): void {
    const next = (CAMERA_ORDER.indexOf(this.cameraMode) + 1) % CAMERA_ORDER.length;
    this.setCameraMode(CAMERA_ORDER[next]);
  }

  /**
   * Mouse controls of the camera. In the 3D views the camera turns only while the mouse wheel
   * is pressed down and dragged (scrolling the wheel still zooms). The 2D view keeps the
   * classic orbit controls: left button turns, right button pans.
   */
  private applyMouseScheme(mode: CameraMode): void {
    const controls = this.orbitControls;
    if (!controls) {
      return;
    }
    if (mode === 'iso') {
      controls.mouseButtons = {
        LEFT: THREE.MOUSE.ROTATE,
        MIDDLE: THREE.MOUSE.DOLLY,
        RIGHT: THREE.MOUSE.PAN,
      };
      controls.enablePan = true;
    } else {
      controls.mouseButtons = {
        LEFT: null,
        MIDDLE: THREE.MOUSE.ROTATE,
        RIGHT: null,
      };
      controls.enablePan = false;
    }
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.applyMouseScheme(mode);
    this.camera.far = mode === 'iso' ? 220 : 60;
    this.camera.updateProjectionMatrix();
    if (this.heroMesh) {
      this.heroMesh.visible = mode !== '1st';
    }
    this.ceilingGroup.visible = mode === '1st' || mode === 'closeup';
    if (this.orbitControls) {
      this.orbitControls.enabled = mode === 'closeup' || mode === '3rd' || mode === 'iso';
    }
    if (mode === 'closeup') {
      this.focusCloseUpTarget();
    } else if (mode === '3rd') {
      this.camera.position.set(
        this.currentFocus.x - Math.sin(this.displayYaw) * 6.0,
        5.2,
        this.currentFocus.z - Math.cos(this.displayYaw) * 6.0,
      );
      this.orbitControls?.target.set(this.currentFocus.x, 0.9, this.currentFocus.z);
      this.orbitControls?.update();
    } else if (mode === 'iso') {
      const cx = (this.gameState.width * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
      const cz = (this.gameState.height * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
      const halfTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
      const halfH = (this.gameState.height * KOM_CELL_SIZE) / 2;
      const halfW = (this.gameState.width * KOM_CELL_SIZE) / 2;
      // Distance at which the whole maze fits on screen, looking almost straight down.
      const dist = Math.max(halfH / halfTan, halfW / (halfTan * this.camera.aspect)) * 1.2;
      this.camera.position.set(cx, dist, cz + dist * 0.22);
      this.orbitControls?.target.set(cx, 0, cz);
      this.orbitControls?.update();
    }
    this.lastCameraFocus.copy(this.currentFocus);
    this.lastCameraYaw = this.displayYaw;
    if (mode === 'iso') {
      this.fog.density = 0.004;
      this.hemiLight.intensity = 0.62;
      this.overviewDirLight.intensity = 0.92;
      this.scene.environmentIntensity = 0.28;
    } else if (mode === 'closeup') {
      this.fog.density = 0.015;
      this.hemiLight.intensity = 0.52;
      this.overviewDirLight.intensity = 0.35;
      this.scene.environmentIntensity = 0.25;
    } else {
      this.fog.density = 0.036;
      this.hemiLight.intensity = 0.24;
      this.overviewDirLight.intensity = 0.0;
      this.scene.environmentIntensity = 0.14;
    }
  }

  cycleCloseUpTarget(): void {
    const order: readonly ('hero' | 'enemy' | 'gem')[] = ['hero', 'enemy', 'gem'];
    const nextIdx = (order.indexOf(this.closeUpTarget) + 1) % order.length;
    this.closeUpTarget = order[nextIdx];
    this.setCameraMode('closeup');
  }

  get closeUpLabel(): string {
    if (this.closeUpTarget === 'enemy') return 'Inspect: Anubis';
    if (this.closeUpTarget === 'gem') return 'Inspect: Gem';
    return 'Inspect: Hero';
  }

  private focusCloseUpTarget(): void {
    let tx = this.currentFocus.x;
    let tz = this.currentFocus.z;
    if (this.closeUpTarget === 'enemy' && this.gameState.enemies.length > 0) {
      tx = this.gameState.enemies[0].x * KOM_CELL_SIZE;
      tz = this.gameState.enemies[0].y * KOM_CELL_SIZE;
    } else if (this.closeUpTarget === 'gem' && this.gameState.gems.length > 0) {
      tx = this.gameState.gems[0].x * KOM_CELL_SIZE;
      tz = this.gameState.gems[0].y * KOM_CELL_SIZE;
    }
    this.camera.position.set(tx + 0.4, 1.45, tz + 2.2);
    this.orbitControls?.target.set(tx, 0.95, tz);
    this.orbitControls?.update();
  }

  private initScene(): void {
    const host = this.canvasHost.nativeElement;
    const width = host.clientWidth || window.innerWidth;
    const height = host.clientHeight || window.innerHeight;

    this.scene.background = new THREE.Color(0x0c0906);
    this.scene.fog = this.fog;

    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    host.appendChild(this.renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.08;
    roomEnv.dispose();
    pmrem.dispose();

    this.scene.add(this.hemiLight);
    this.overviewDirLight.position.set(20, 42, 24);
    this.overviewDirLight.castShadow = true;
    this.overviewDirLight.shadow.mapSize.set(2048, 2048);
    this.overviewDirLight.shadow.bias = -0.0005;
    this.overviewDirLight.shadow.camera.left = -32;
    this.overviewDirLight.shadow.camera.right = 32;
    this.overviewDirLight.shadow.camera.top = 32;
    this.overviewDirLight.shadow.camera.bottom = -32;
    this.overviewDirLight.shadow.camera.far = 100;
    this.scene.add(this.overviewDirLight);
    this.scene.add(this.overviewDirLight.target);
    this.lanternLight.castShadow = true;
    this.lanternLight.shadow.mapSize.set(512, 512);
    this.lanternLight.shadow.camera.far = 12;
    this.lanternLight.shadow.bias = -0.001;
    this.scene.add(this.lanternLight);
    for (let i = 0; i < SCONCE_POOL_SIZE; i++) {
      const light = new THREE.PointLight(0xffa94d, 1.65, 14, 1.25);
      light.visible = false;
      this.sconcePool.push(light);
      this.scene.add(light);
    }
    this.scene.add(this.boardGroup);
    this.scene.add(this.ceilingGroup);
    this.scene.add(this.actorGroup);
    this.scene.add(this.gemGroup);

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.08;
    this.orbitControls.minDistance = 1.2;
    this.orbitControls.maxDistance = 45;
    this.orbitControls.maxPolarAngle = Math.PI / 2 - 0.05;
    this.applyMouseScheme(this.cameraMode);
    // Pressing the wheel would start the browser's auto-scroll cursor; the camera needs it instead.
    this.renderer.domElement.addEventListener('mousedown', this.preventMiddleClick);

    this.textures = createKomElShoqafaTextures();
    window.addEventListener('resize', this.handleResize);
  }

  private syncBoard(): void {
    if (!this.gameState || !this.textures) {
      return;
    }
    const gridKey = this.gameState.cells.map((row) => row.join(',')).join('|');
    if (this.lastGridKey !== gridKey) {
      this.disposeObjectTree(this.boardGroup);
      this.disposeObjectTree(this.ceilingGroup);
      this.sconceSpots.length = 0;
      this.effects.spinners.length = 0;
      this.effects.pulses.length = 0;
      this.effects.sparks.length = 0;
      buildKomElShoqafaScene(
        this.boardGroup,
        this.gameState.cells,
        this.gameState.width,
        this.gameState.height,
        this.textures,
        this.sconceSpots,
        this.effects,
        this.ceilingGroup,
      );
      this.lastGridKey = gridKey;
    }

    const hx = this.gameState.hero.x * KOM_CELL_SIZE;
    const hz = this.gameState.hero.y * KOM_CELL_SIZE;
    if (Math.hypot(hx - this.targetFocus.x, hz - this.targetFocus.z) > SNAP_DISTANCE) {
      this.heroSnapPending = true;
    }
    // After a lost life the hero is back on the entrance: put her there at once, facing the corridor.
    const lives = this.gameState.hero.lives;
    const onEntrance = this.gameState.cells[this.gameState.hero.y]?.[this.gameState.hero.x] === 'ENTRANCE';
    // The server's LifeLost event is the source of truth; the drop in lives stays as a fallback.
    const lifeLost = lives < this.lastLives || (this.gameState.events ?? []).some((e) => e.type === 'LifeLost');
    if (lifeLost && onEntrance && this.gameState.turn > 0) {
      this.heroSnapPending = true;
      this.heroYaw = this.openFacingYaw();
      this.displayYaw = this.heroYaw;
      this.heroTurn.snap(this.heroYaw);
    }
    this.lastLives = lives;
    this.targetFocus.set(hx, 0, hz);
    const cx = (this.gameState.width * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    const cz = (this.gameState.height * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    this.overviewDirLight.target.position.set(cx, 0, cz);
    this.overviewDirLight.position.set(cx + 12, 42, cz + 18);
    if (this.currentFocus.lengthSq() === 0) {
      this.currentFocus.copy(this.targetFocus);
      this.heroX.snap(hx);
      this.heroZ.snap(hz);
      this.lastCameraFocus.copy(this.currentFocus);
      this.camera.position.set(hx, 5.2, hz + 6.0);
      this.orbitControls?.target.set(hx, 0.9, hz);
      this.orbitControls?.update();
    }

    if (this.gameState.turn === 0) {
      this.heroYaw = this.openFacingYaw();
      this.displayYaw = this.heroYaw;
      this.heroTurn.snap(this.heroYaw);
    }

    this.syncEntities();
  }

  private syncEntities(): void {
    const needsActors =
      this.actorsGameId !== this.gameState.gameId ||
      !this.heroMesh ||
      this.enemyMeshes.length !== this.gameState.enemies.length;
    if (needsActors) {
      this.buildActors();
    }
    // Enemies are NOT recreated on every turn: they keep their mesh and glide to the new cell.
    this.gameState.enemies.forEach((enemy, idx) => {
      const nx = enemy.x * KOM_CELL_SIZE;
      const nz = enemy.y * KOM_CELL_SIZE;
      if (Math.hypot(nx - this.enemyTargets[idx].x, nz - this.enemyTargets[idx].z) > SNAP_DISTANCE) {
        this.enemySnapPending[idx] = true;
      }
      this.enemyTargets[idx].set(nx, 0, nz);
    });
    this.syncGems();
  }

  private buildActors(): void {
    this.disposeObjectTree(this.actorGroup);
    this.enemyMeshes.length = 0;
    this.enemyTargets.length = 0;
    this.enemyX.length = 0;
    this.enemyZ.length = 0;
    this.enemyTurn.length = 0;
    this.enemyHeading.length = 0;
    this.enemyPhase.length = 0;
    this.enemySnapPending.length = 0;
    this.actorMixers.length = 0;
    this.heroX.snap(this.currentFocus.x);
    this.heroZ.snap(this.currentFocus.z);
    this.heroTurn.snap(this.displayYaw);
    const registerMixer = (mixer: THREE.AnimationMixer): void => {
      this.actorMixers.push(mixer);
    };

    this.heroMesh = createHeroModel(registerMixer);
    this.heroMesh.position.set(this.currentFocus.x, 0, this.currentFocus.z);
    this.heroMesh.rotation.y = this.displayYaw;
    this.heroMesh.visible = this.cameraMode !== '1st';
    this.actorGroup.add(this.heroMesh);

    let idx0 = 0;
    for (const enemy of this.gameState.enemies) {
      const mesh = createGuardianModel(registerMixer);
      mesh.position.set(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE);
      this.actorGroup.add(mesh);
      this.enemyMeshes.push(mesh);
      idx0++;
      this.enemyTargets.push(new THREE.Vector3(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE));
      this.enemyX.push(new DampedValue(enemy.x * KOM_CELL_SIZE));
      this.enemyZ.push(new DampedValue(enemy.y * KOM_CELL_SIZE));
      this.enemyTurn.push(new DampedAngle(0));
      this.enemyHeading.push(0);
      this.enemySnapPending.push(false);
      this.enemyPhase.push(idx0 * 1.3);
    }
    this.actorsGameId = this.gameState.gameId;
  }

  private syncGems(): void {
    const key = this.gameState.gems.map((g) => `${g.x},${g.y}`).join('|');
    if (key === this.gemsKey) {
      return;
    }
    this.gemsKey = key;
    this.disposeObjectTree(this.gemGroup);
    this.gemMeshes.length = 0;
    this.gemMixers.length = 0;
    const registerMixer = (mixer: THREE.AnimationMixer): void => {
      this.gemMixers.push(mixer);
    };
    for (const gem of this.gameState.gems) {
      const mesh = createGemModel(registerMixer);
      mesh.position.set(gem.x * KOM_CELL_SIZE, 0, gem.y * KOM_CELL_SIZE);
      this.gemGroup.add(mesh);
      this.gemMeshes.push(mesh);
    }
  }

  private startLoop(): void {
    const tick = (): void => {
      this.animationFrameId = requestAnimationFrame(tick);
      const delta = Math.min(this.clock.getDelta(), 0.1);
      const elapsed = this.clock.elapsedTime;

      this.driveHeldKeys();
      this.updateHero(delta);
      this.updateGuardians(delta, elapsed);
      this.updateSceneEffects(delta, elapsed);
      this.publishHeading();

      if (!this.reducedMotion) {
        this.lanternLight.intensity = 1.65 + Math.sin(elapsed * 5.5) * 0.1;
        for (const mixer of this.actorMixers) {
          mixer.update(delta);
        }
        for (const mixer of this.gemMixers) {
          mixer.update(delta);
        }
        for (const gem of this.gemMeshes) {
          const amulet = gem.children[1];
          if (amulet) {
            amulet.rotation.y = elapsed * 1.1;
            amulet.position.y = 0.72 + Math.sin(elapsed * 2.2) * 0.06;
          }
        }
      }

      this.lanternLight.position.set(this.currentFocus.x, 1.85, this.currentFocus.z);
      this.updateSconceLights();
      this.updateCamera();
      this.renderer?.render(this.scene, this.camera);
    };
    tick();
  }

  /** Spins the loophole vortexes and breathes the exit light and the pit glow. */
  private updateSceneEffects(delta: number, elapsed: number): void {
    if (this.reducedMotion) {
      return;
    }
    for (const spinner of this.effects.spinners) {
      spinner.object.rotation.z += spinner.speed * delta;
    }
    for (const pulse of this.effects.pulses) {
      const wave = 0.5 + 0.5 * Math.sin(elapsed * pulse.speed + pulse.phase);
      pulse.material.opacity = pulse.base + pulse.amplitude * wave;
    }
    for (const spark of this.effects.sparks) {
      const attr = spark.positions;
      for (let i = 0; i < spark.count; i++) {
        const life = ((elapsed * spark.speed + spark.phases[i]) % 1);
        const angle = spark.phases[i] * Math.PI * 14 + elapsed * 3.2;
        const spread = 0.045 * (1 - life * 0.4);
        attr.setXYZ(
          i,
          Math.cos(angle) * spread,
          life * 0.42,
          Math.sin(angle) * spread,
        );
      }
      attr.needsUpdate = true;
    }
  }

  /**
   * Tells the HUD compass which way the explorer looks. Heading is a compass angle: 0 = north
   * (map up, world -z), 90 = east, clockwise. The body faces (sin yaw, cos yaw) in (x, z), so
   * heading = 180 - yaw in degrees (yaw PI faces up = 0, yaw PI/2 faces right = 90).
   */
  private publishHeading(): void {
    const heading = (((180 - THREE.MathUtils.radToDeg(this.displayYaw)) % 360) + 360) % 360;
    const moved = Math.abs(((heading - this.lastEmittedHeading + 540) % 360) - 180);
    if (Number.isNaN(this.lastEmittedHeading) || moved >= HEADING_EMIT_STEP_DEG) {
      this.lastEmittedHeading = heading;
      this.eventService.emitHeading(heading);
    }
  }

  /** Keeps the nearest sconces/braziers lit and fades distant ones smoothly so lamps never pop on. */
  private updateSconceLights(): void {
    const fx = this.currentFocus.x;
    const fz = this.currentFocus.z;
    const nearest = [...this.sconceSpots]
      .sort((a, b) => (a.x - fx) ** 2 + (a.z - fz) ** 2 - ((b.x - fx) ** 2 + (b.z - fz) ** 2))
      .slice(0, this.sconcePool.length);
    this.sconcePool.forEach((light, idx) => {
      const spot = nearest[idx];
      if (!spot) {
        light.visible = false;
        return;
      }
      const dist = Math.hypot(spot.x - fx, spot.z - fz);
      const fade = Math.max(0, Math.min(1, (26 - dist) / 10));
      light.visible = fade > 0.01;
      light.intensity = 1.65 * fade;
      light.position.copy(spot);
    });
  }

  /** Moves and turns the explorer for one frame. Position and facing follow springs, not straight lines. */
  private updateHero(delta: number): void {
    if (this.reducedMotion) {
      this.heroTurn.snap(this.heroYaw);
    } else {
      this.heroTurn.update(this.heroYaw, HERO_TURN_SMOOTH_TIME, delta, MAX_TURN_SPEED);
      // Finish the last hair of a turn exactly, so the body never keeps creeping while it walks.
      const left = shortestAngle(this.heroTurn.value, this.heroYaw);
      if (Math.abs(left) < 0.002 && Math.abs(this.heroTurn.velocity) < 0.05) {
        this.heroTurn.snap(this.heroTurn.value + left);
      }
    }
    this.displayYaw = this.heroTurn.value;

    const speed = Math.hypot(this.heroX.velocity, this.heroZ.velocity);
    // A hero that stands still first turns to face the new direction, then walks (no sideways
    // sliding). A hero that is already walking just keeps going and turns on the way, like a car.
    const turnError = Math.abs(shortestAngle(this.displayYaw, this.heroYaw));
    const waitForTurn = !this.reducedMotion && speed < 0.3 && turnError > TURN_BEFORE_WALK;

    if (this.reducedMotion || this.heroSnapPending) {
      // teleport / respawn / restart: no sliding through walls
      this.heroSnapPending = false;
      this.heroX.snap(this.targetFocus.x);
      this.heroZ.snap(this.targetFocus.z);
    } else if (!waitForTurn) {
      this.heroX.update(this.targetFocus.x, HERO_SMOOTH_TIME, delta, MAX_WALK_SPEED);
      this.heroZ.update(this.targetFocus.z, HERO_SMOOTH_TIME, delta, MAX_WALK_SPEED);
    }
    this.currentFocus.set(this.heroX.value, 0, this.heroZ.value);

    // Walking rhythm: one stride per cell, strength follows the real speed (zero when standing).
    const moving = this.reducedMotion ? 0 : Math.hypot(this.heroX.velocity, this.heroZ.velocity);
    const amount = Math.min(1, moving / MAX_WALK_SPEED);
    this.walkPhase += moving * delta * ((Math.PI * 2) / KOM_CELL_SIZE);
    this.bobOffset = Math.sin(this.walkPhase * 2) * HEAD_BOB * amount;
    if (this.heroMesh) {
      this.heroMesh.position.set(this.currentFocus.x, Math.abs(Math.sin(this.walkPhase * 2)) * 0.06 * amount, this.currentFocus.z);
      this.heroMesh.rotation.y = this.displayYaw;
      this.heroMesh.rotation.z = Math.sin(this.walkPhase) * 0.05 * amount;
    }
  }

  /**
   * Moves the guardians for one frame. The server decides every cell (Easy, Medium or Hard
   * strategy); here each guardian only glides to the cell it was given and faces the way it
   * walks. A guardian that stands still keeps its last heading.
   */
  private updateGuardians(delta: number, elapsed: number): void {
    this.enemyMeshes.forEach((mesh, idx) => {
      const target = this.enemyTargets[idx];
      const x = this.enemyX[idx];
      const z = this.enemyZ[idx];
      const turn = this.enemyTurn[idx];
      if (!target || !x || !z || !turn) {
        return;
      }
      const dx = target.x - x.value;
      const dz = target.z - z.value;
      const distance = Math.hypot(dx, dz);
      if (this.reducedMotion || this.enemySnapPending[idx]) {
        this.enemySnapPending[idx] = false;
        x.snap(target.x);
        z.snap(target.z);
      } else {
        x.update(target.x, GUARDIAN_SMOOTH_TIME, delta, MAX_WALK_SPEED);
        z.update(target.z, GUARDIAN_SMOOTH_TIME, delta, MAX_WALK_SPEED);
        if (distance > HEADING_MIN_DISTANCE) {
          this.enemyHeading[idx] = Math.atan2(dx, dz);
        }
      }
      if (this.reducedMotion) {
        turn.snap(this.enemyHeading[idx]);
      } else {
        turn.update(this.enemyHeading[idx], GUARDIAN_TURN_SMOOTH_TIME, delta, MAX_TURN_SPEED);
      }

      const moving = this.reducedMotion ? 0 : Math.hypot(x.velocity, z.velocity);
      const amount = Math.min(1, moving / MAX_WALK_SPEED);
      this.enemyPhase[idx] += moving * delta * ((Math.PI * 2) / KOM_CELL_SIZE);
      const phase = this.enemyPhase[idx];
      const idleFloat = this.reducedMotion ? 0 : Math.sin(elapsed * 1.8 + idx * 1.7) * 0.03;
      mesh.position.set(x.value, idleFloat + Math.abs(Math.sin(phase * 2)) * 0.06 * amount, z.value);
      mesh.rotation.y = turn.value;
      mesh.rotation.z = Math.sin(phase) * 0.05 * amount;
    });
  }

  private updateCamera(): void {
    if (this.cameraMode === '1st') {
      this.camera.position.set(this.currentFocus.x, 1.65 + this.bobOffset, this.currentFocus.z);
      this.camera.lookAt(
        this.currentFocus.x + Math.sin(this.displayYaw) * 4,
        1.45,
        this.currentFocus.z + Math.cos(this.displayYaw) * 4,
      );
      this.lastCameraFocus.copy(this.currentFocus);
      this.lastCameraYaw = this.displayYaw;
      return;
    }

    // The orbit camera must travel with the hero, otherwise the hero walks out of view.
    if (this.cameraMode === '3rd' || (this.cameraMode === 'closeup' && this.closeUpTarget === 'hero')) {
      this.focusDelta.copy(this.currentFocus).sub(this.lastCameraFocus);
      this.camera.position.add(this.focusDelta);
      this.orbitControls?.target.add(this.focusDelta);

      // When the hero turns, the camera swings round with it so it stays behind the hero.
      const dyaw = this.displayYaw - this.lastCameraYaw;
      if (dyaw !== 0) {
        const ox = this.camera.position.x - this.currentFocus.x;
        const oz = this.camera.position.z - this.currentFocus.z;
        const c = Math.cos(dyaw);
        const sn = Math.sin(dyaw);
        this.camera.position.x = this.currentFocus.x + ox * c + oz * sn;
        this.camera.position.z = this.currentFocus.z - ox * sn + oz * c;
      }
    }
    this.lastCameraFocus.copy(this.currentFocus);
    this.lastCameraYaw = this.displayYaw;
    this.orbitControls?.update();
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      this.disposeObjectTree(child);
      if (child instanceof THREE.Sprite) {
        child.material.dispose();
      } else if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
        child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
  }
}

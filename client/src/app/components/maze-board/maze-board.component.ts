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
import { AudioSettingsService } from '../../services/audio-settings.service';
import {
  KOM_CELL_SIZE,
  SceneEffects,
  buildKomElShoqafaScene,
  createSceneEffects,
  getPropRoots,
  getPropStats,
  resetPropRoots,
  resetPropStats,
  swapInProp,
  whenPropsSettled,
} from './kom-el-shoqafa-builder';
import {
  buildLantern,
  createGemModel,
  createGuardianModel,
  createHeroModel,
  getLeftArmBones,
  LanternParts,
  LeftArmBones,
  measureAnimatedMinY,
} from './kom-el-shoqafa-entities';
import { DampedAngle, DampedValue, shortestAngle } from './smooth-motion';
import { GuardianAnimator } from './guardian-animator';
import { ExplorerAnimator } from './explorer-animator';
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
const HERO_SMOOTH_TIME = 0.13;
/** Keep guardian glide crisp so guardians never lag behind fast player movement. */
const GUARDIAN_SMOOTH_TIME = 0.12;
/** Smooth times for turning on the spot (seconds). */
const HERO_TURN_SMOOTH_TIME = 0.075;
const GUARDIAN_TURN_SMOOTH_TIME = 0.1;
/** Speed limits: crisp walking and turning. */
const MAX_WALK_SPEED = KOM_CELL_SIZE * 4.2;
const MAX_TURN_SPEED = 18;
/** Walking pace while a key is held: one step per this many milliseconds (bigger = slower). */
const HELD_STEP_INTERVAL_MS = 360;
const FIRST_PERSON_STEP_INTERVAL_MS = 180;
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
/** World distance at which the looping guardian breathing cue starts. */
const GUARDIAN_BREATH_RANGE = KOM_CELL_SIZE * 2.4;
/** Treat the hero as translating (boots loop) above this spring speed. */
const FOOTSTEP_MOVE_SPEED = 0.45;
/** How many wall sconces really light the scene at once (the nearest ones to the hero). */
const SCONCE_POOL_SIZE = 6;
/** Height of the first-person camera bob while walking, in world units (0 switches it off). */
const HEAD_BOB = 0.035;
/**
 * In-place turn clips: only from rest, only for a clear heading change that
 * is well short of 180 degrees. A 180-degree turn in place and any heading
 * change while walking use DampedAngle alone (no clip).
 */
const TURN_IN_PLACE_MIN_ANGLE = 0.4;
const TURN_IN_PLACE_MAX_ANGLE = 2.6;
const TURN_IN_PLACE_MAX_SPEED = 0.8;

@Component({
  selector: 'app-maze-board',
  standalone: true,
  templateUrl: './maze-board.component.html',
  styleUrl: './maze-board.component.scss',
})
export class MazeBoardComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) gameState!: GameState;
  @Input() isMoving = false;
  /** Rendering-only lantern lighting option (default OFF); never a game rule. */
  @Input() darkMode = false;
  @Output() readonly moveRequested = new EventEmitter<Direction>();

  @ViewChild('canvasHost', { static: true }) private readonly canvasHost!: ElementRef<HTMLDivElement>;

  cameraMode: CameraMode = '1st';

  private readonly eventService = inject(GameEventService);
  private readonly audio = inject(AudioSettingsService);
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
  private readonly torchBeamLight = new THREE.SpotLight(0xffc278, 0, 26, 0.72, 0.75, 0.9);
  private readonly visionSpotLight = new THREE.SpotLight(0xffe0b2, 0, 55, Math.PI / 8, 0.42, 0);
  private readonly sconceSpots: THREE.Vector3[] = [];
  private readonly sconcePool: THREE.PointLight[] = [];
  private readonly timer = new THREE.Timer();
  private readonly targetFocus = new THREE.Vector3();
  private readonly currentFocus = new THREE.Vector3();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private heroMesh: THREE.Group | null = null;
  private readonly enemyMeshes: THREE.Group[] = [];
  private readonly gemMeshes: THREE.Group[] = [];
  private readonly gemMixers: THREE.AnimationMixer[] = [];
  private readonly enemyTargets: THREE.Vector3[] = [];
  private readonly lastCameraFocus = new THREE.Vector3();
  private readonly focusDelta = new THREE.Vector3();
  private actorsGameId: string | null = null;
  private gemsKey = '';
  private displayYaw = 0;
  private cameraYaw = 0;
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
  private readonly cameraTurn = new DampedAngle();
  private readonly enemyX: DampedValue[] = [];
  private readonly enemyZ: DampedValue[] = [];
  private readonly enemyTurn: DampedAngle[] = [];
  private readonly enemyHeading: number[] = [];
  /** Target cell snapshot taken when an in-place turn clip starts (cut detection). */
  private readonly enemyTurnTarget: THREE.Vector3[] = [];
  /** Guardian index with a backend-confirmed catch waiting to play its attack, or -1. */
  private pendingAttackIndex = -1;
  /** Catch-cell snapshot for the pending/playing attack (a new target cuts it). */
  private readonly pendingAttackTarget = new THREE.Vector3();
  /** Turn of the last LifeLost event already turned into an attack. */
  private lastAttackTurn = -1;
  /** Turn of the last GameEnded (LOST) event already turned into roars. */
  private lastRoarTurn = -1;
  private readonly enemyPhase: number[] = [];
  private readonly guardianAnimators: GuardianAnimator[] = [];
  /** Set only while the real explorer GLB is in use; null = procedural fallback. */
  private explorerAnimator: ExplorerAnimator | null = null;
  /** Hand lantern (scene-level, posed each frame); null without the GLB explorer. */
  private lanternParts: LanternParts | null = null;
  private leftArmBones: LeftArmBones | null = null;
  private gripAnchor: THREE.Object3D | null = null;
  private beltAnchor: THREE.Object3D | null = null;
  /** 0 = stowed at the belt (unlit), 1 = raised in the fist (lit). Damped, interruptible. */
  private lanternRaiseWeight = 0;
  private armUpperLength = 0;
  private armForeLength = 0;
  private fingerCurlAngles: number[] = [];
  private readonly preIkArmQ = new THREE.Quaternion();
  private readonly preIkForeQ = new THREE.Quaternion();
  private readonly preIkHandQ = new THREE.Quaternion();
  /** Bone lantern light intensity before flicker (raised by dark mode later). */
  private lanternBaseIntensity = 3;
  /** Snapshots taken when a hero turn clip starts (move-arrival cut detection). */
  private readonly heroTurnSnapshotTarget = new THREE.Vector3();
  private heroTurnSnapshotYaw = 0;
  /** Explorer event clips already started, keyed by turn+type (reset per game). */
  private readonly explorerEventKeys = new Set<string>();
  /** Game status seen on the previous syncBoard; resets once when leaving WON. */
  private lastSyncedStatus: string | null = null;
  /** Hero cell at the last prop-shadow update (8-cell shadow radius). */
  private lastShadowCellX: number | null = null;
  private lastShadowCellY: number | null = null;
  /** Hero cell / overview state at the last prop-visibility update (12-cell cull). */
  private lastVisibilityCellX: number | null = null;
  private lastVisibilityCellY: number | null = null;
  private lastVisibilityOverview = false;
  /** Sound cues already started, keyed by turn+type (reset per game). */
  private readonly sfxEventKeys = new Set<string>();
  /** Dev perf overlay, only with ?perf=1 in the URL; inert in the normal game. */
  private readonly perfMode = new URLSearchParams(window.location.search).get('perf') === '1';
  private perfOverlayEl: HTMLDivElement | null = null;
  private perfFrameCount = 0;
  private perfLastSampleMs = 0;
  private perfFps = 0;
  /** Dev-only (?perf=1) feet diagnostic: once per game, at spawn. */
  private feetDiagGameId: string | null = null;
  private sekhmetDiagLogged = false;
  private lastAnimMs = 0;
  private lastGroundedMs = 0;
  /** Visual delay before snapping back to ENTRANCE after LifeLost so attack/fall clips play first. */
  private pendingRespawnTimer = -1;
  private pendingFallPlayed = false;
  private pendingRespawnTarget: { x: number; z: number; yaw: number } | null = null;
  /** Elapsed loop time in seconds, for the teleport fade. */
  private elapsedSeconds = 0;
  /** Start time of the current teleport fade, or -1 when none is running. */
  private teleportFadeStart = -1;
  /** Original transparent/opacity per hero material, captured at fade start. */
  private readonly teleportMaterials = new Map<THREE.Material, { transparent: boolean; opacity: number }>();
  /** Floor meshes for grounding raycasts (recollected whenever the board rebuilds). */
  private floorMeshes: THREE.Mesh[] = [];
  private readonly groundRaycaster = new THREE.Raycaster();
  /** Lowest animated (idle/walk) SkinnedMesh Y per actor; 0 for fallback models. */
  private heroGroundOffsetY = 0;
  private readonly guardianGroundOffsetY: number[] = [];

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
    const intervalMs = this.cameraMode === '1st' ? FIRST_PERSON_STEP_INTERVAL_MS : HELD_STEP_INTERVAL_MS;
    if (walk && performance.now() - this.lastStepAt >= intervalMs) {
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
    this.ensurePerfOverlay();
    this.syncBoard();
    this.setCameraMode(this.cameraMode);
    this.startLoop();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['darkMode']) {
      this.applyLightingMode();
    }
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
    this.timer.dispose();
    this.perfOverlayEl?.remove();
    this.perfOverlayEl = null;
    this.explorerAnimator?.dispose();
    this.disposeLanternParts();
    this.guardianAnimators.forEach((a) => a.dispose());
    this.audio.setGuardianNear(false);
    this.audio.setHeroWalking(false, true);
    this.disposeObjectTree(this.boardGroup);
    this.disposeObjectTree(this.ceilingGroup);
    this.disposeObjectTree(this.actorGroup);
    this.disposeObjectTree(this.gemGroup);
    this.textures?.dispose();
    this.envTarget?.dispose();
    this.orbitControls?.dispose();
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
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
    if (this.gameState.status !== 'IN_PROGRESS' || this.pendingRespawnTimer > 0) {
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
    // Only a request already in flight blocks the next step. Glide/turn
    // animation state never gates input (no chain-distance gate): a held-key
    // move that arrives during a turn clip cuts that clip (see updateHero /
    // updateGuardians) and the springs simply retarget. Returning false
    // leaves the held-key pace untouched, so driveHeldKeys retries at once.
    if (this.isMoving || this.controlsDisabled) {
      return false;
    }
    this.moveRequested.emit(this.resolveDirection(direction));
    return true;
  }

  /** Turns the first-person view by 90 degrees without moving (a pure view change). */
  private turnView(side: 'LEFT' | 'RIGHT'): void {
    this.heroYaw += side === 'LEFT' ? Math.PI / 2 : -Math.PI / 2;
  }

  /**
   * Starts the explorer's in-place turn clip for a view turn made from rest.
   * Only a clear heading change short of 180 degrees gets a clip; turns while
   * walking and 180-degree turns use DampedAngle alone. Never gates input:
   * the clip is cut by the next move (see updateHero).
   */
  private tryStartHeroTurnClip(): void {
    const animator = this.explorerAnimator;
    if (!animator || this.reducedMotion) {
      return;
    }
    if (animator.isTurning) {
      animator.cancelTurn();
      this.heroTurn.snap(this.displayYaw);
    }
    if (Math.hypot(this.heroX.velocity, this.heroZ.velocity) >= TURN_IN_PLACE_MAX_SPEED) {
      return;
    }
    const delta = shortestAngle(this.heroTurn.value, this.heroYaw);
    const absDelta = Math.abs(delta);
    if (absDelta < TURN_IN_PLACE_MIN_ANGLE || absDelta > TURN_IN_PLACE_MAX_ANGLE) {
      return;
    }
    if (animator.startTurn(delta > 0 ? 'left' : 'right')) {
      this.heroTurnSnapshotTarget.copy(this.targetFocus);
      this.heroTurnSnapshotYaw = this.heroYaw;
    }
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

  /** C key: switches to the next view mode (1st person, 3rd person, close-up, 2D view, and round again). */
  cycleCameraMode(): void {
    const next = (CAMERA_ORDER.indexOf(this.cameraMode) + 1) % CAMERA_ORDER.length;
    this.setCameraMode(CAMERA_ORDER[next]);
  }

  /**
   * Mouse controls of the camera. Nothing changes for the left button (turn) and the wheel
   * (zoom). In 3rd person and in the hero close-up, pressing the wheel and dragging now also
   * turns the camera around the explorer, with the same damping as the left button. The 2D view
   * keeps its classic controls (left turns, wheel zooms, right pans) and first person has no mouse.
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
      return;
    }
    const wheelDragTurns = mode === '3rd' || (mode === 'closeup' && this.closeUpTarget === 'hero');
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: wheelDragTurns ? THREE.MOUSE.ROTATE : THREE.MOUSE.DOLLY,
      RIGHT: null,
    };
    controls.enablePan = false;
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.applyMouseScheme(mode);
    this.camera.far = mode === 'iso' ? 220 : 60;
    this.camera.updateProjectionMatrix();
    if (this.renderer) {
      this.renderer.shadowMap.enabled = mode === 'iso';
    }
    if (this.heroMesh) {
      this.heroMesh.visible = mode !== '1st';
    }
    this.ceilingGroup.visible = mode === '1st' || mode === 'closeup';
    if (this.orbitControls) {
      this.orbitControls.enabled = mode === 'closeup' || mode === '3rd' || mode === 'iso';
    }
    if (mode === 'closeup') {
      if (this.orbitControls) {
        this.orbitControls.minDistance = 1.4;
        this.orbitControls.maxDistance = 6.5;
      }
      this.focusCloseUpTarget();
    } else if (mode === '3rd') {
      if (this.orbitControls) {
        this.orbitControls.minDistance = 3.0;
        this.orbitControls.maxDistance = 14.0;
      }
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
      // Fit the whole maze comfortably on screen with room to zoom in/out within safe bounds.
      const fitDist = Math.max(halfH / halfTan, halfW / (halfTan * this.camera.aspect)) * 1.08;
      this.camera.far = Math.max(220, fitDist * 3);
      this.camera.updateProjectionMatrix();
      if (this.orbitControls) {
        this.orbitControls.minDistance = Math.max(12, fitDist * 0.35);
        this.orbitControls.maxDistance = Math.max(fitDist * 1.55, 45);
      }
      this.camera.position.set(cx, fitDist, cz + fitDist * 0.2);
      this.orbitControls?.target.set(cx, 0, cz);
      this.orbitControls?.update();
    }
    this.lastCameraFocus.copy(this.currentFocus);
    this.lastCameraYaw = this.cameraYaw;
    this.applyCameraLighting(mode);
    this.applyLightingMode();
    this.updatePropVisibility(true);
  }

  /** Per-camera-mode lighting (the normal, non-dark look). */
  private applyCameraLighting(mode: CameraMode): void {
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
    // Quality rule: no shadow pass when the directional light contributes
    // nothing (1st person). Dark mode hides the light entirely (no pass).
    this.overviewDirLight.castShadow = this.overviewDirLight.intensity > 0;
  }

  /**
   * Dark mode (lantern only) is a client rendering option, never a rule:
   * near-black background, exponential fog, faint ambient, directional light
   * off — the explorer's hand-lantern PointLight becomes the main light, so
   * guardians/wells/gems are only seen inside its range. OFF restores the
   * current lighting unchanged. The DOM HUD (including the compass) is not
   * part of the scene and stays readable in both modes.
   */
  private getTopDownVisionRadius(): number {
    const mapSpan = Math.max(this.gameState?.width ?? 12, this.gameState?.height ?? 12) * KOM_CELL_SIZE;
    return Math.max(4.5, Math.min(6.2, mapSpan * 0.125));
  }

  private applyLightingMode(): void {
    if (!this.renderer) {
      return;
    }
    for (const flame of this.effects.ambientFlames) {
      flame.visible = !this.darkMode;
    }
    for (const light of this.effects.ambientPointLights) {
      light.visible = !this.darkMode;
    }
    if (this.effects.motes) {
      this.effects.motes.visible = !(this.darkMode && this.cameraMode === 'iso');
    }

    if (this.darkMode) {
      this.overviewDirLight.visible = false;
      this.scene.environmentIntensity = 0;
      this.sconcePool.forEach((light) => {
        light.visible = false;
      });

      if (this.cameraMode === '1st') {
        this.scene.background = new THREE.Color(0x000000);
        this.scene.fog = new THREE.FogExp2(0x000000, 0.042);
        this.hemiLight.intensity = 0.09;
        this.visionSpotLight.intensity = 0;
        this.torchBeamLight.intensity = 4.2;
        this.lanternLight.distance = 22;
        this.lanternLight.decay = 0.9;
        this.lanternLight.shadow.camera.far = 22;
        this.lanternLight.shadow.camera.updateProjectionMatrix();
        this.lanternLight.intensity = 3.8;
        if (this.lanternParts) {
          this.lanternParts.light.intensity = 0;
        }
      } else if (this.cameraMode === 'iso') {
        const radius = this.getTopDownVisionRadius();
        this.scene.background = new THREE.Color(0x000000);
        this.scene.fog = new THREE.FogExp2(0x000000, 0.002);
        this.hemiLight.intensity = 0;
        this.torchBeamLight.intensity = 0;
        this.visionSpotLight.angle = Math.atan(radius / 28);
        this.visionSpotLight.intensity = 1.65;
        this.lanternLight.distance = radius * 1.05;
        this.lanternLight.decay = 2;
        this.lanternLight.shadow.camera.far = 12;
        this.lanternLight.shadow.camera.updateProjectionMatrix();
        this.lanternLight.intensity = 1.4;
        if (this.lanternParts) {
          this.lanternParts.light.intensity = 0;
        }
      } else {
        this.scene.background = new THREE.Color(0x070504);
        this.scene.fog = new THREE.FogExp2(0x070504, 0.045);
        this.hemiLight.intensity = 0.05;
        this.torchBeamLight.intensity = 0;
        this.visionSpotLight.intensity = 0;
        this.lanternLight.distance = 14;
        this.lanternLight.decay = 1.3;
        this.lanternLight.shadow.camera.far = 14;
        this.lanternLight.shadow.camera.updateProjectionMatrix();
        this.lanternLight.intensity = this.lanternParts ? 0.8 : 2.4;
        if (this.lanternParts) {
          this.lanternParts.light.intensity = this.lanternBaseIntensity;
        }
      }
    } else {
      this.visionSpotLight.intensity = 0;
      this.torchBeamLight.intensity = this.cameraMode === '1st' ? 1.8 : 0;
      this.lanternLight.distance = this.cameraMode === '1st' ? 18 : 11;
      this.lanternLight.decay = this.cameraMode === '1st' ? 1.1 : 1.45;
      this.lanternLight.shadow.camera.far = this.cameraMode === '1st' ? 18 : 12;
      this.lanternLight.shadow.camera.updateProjectionMatrix();
      this.scene.background = new THREE.Color(0x0c0906);
      this.scene.fog = this.fog;
      this.overviewDirLight.visible = true;
      if (this.lanternParts) {
        this.lanternParts.light.intensity = this.lanternBaseIntensity;
      }
      this.applyCameraLighting(this.cameraMode);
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

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.renderer.shadowMap.enabled = this.cameraMode === 'iso';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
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
    this.lanternLight.castShadow = false;
    this.scene.add(this.lanternLight);
    this.scene.add(this.torchBeamLight);
    this.scene.add(this.torchBeamLight.target);
    this.scene.add(this.visionSpotLight);
    this.scene.add(this.visionSpotLight.target);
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
      resetPropRoots();
      if (this.perfMode) {
        resetPropStats();
        this.sekhmetDiagLogged = false;
      }
      this.disposeObjectTree(this.boardGroup);
      this.disposeObjectTree(this.ceilingGroup);
      this.sconceSpots.length = 0;
      this.effects.spinners.length = 0;
      this.effects.pulses.length = 0;
      this.effects.sparks.length = 0;
      this.effects.ambientFlames.length = 0;
      this.effects.ambientPointLights.length = 0;
      this.effects.motes = null;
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
      this.floorMeshes = [];
      this.boardGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          this.floorMeshes.push(obj as THREE.Mesh);
        }
      });
      this.lastGridKey = gridKey;
      this.applyLightingMode();
      // New maze layout (any turn): reset the explorer to idle so a looping
      // victory/death from the previous maze cannot leak in, and forget seen
      // event keys so this maze's clips can fire. Not gated on turn===0.
      this.explorerAnimator?.resetToIdle();
      this.explorerEventKeys.clear();
      if (this.perfMode) {
        void whenPropsSettled().then(() => {
          this.logPropStats();
          this.logSekhmetMaterials();
        });
      }
      this.updatePropShadows(true);
      this.updatePropVisibility(true);
    }

    const hx = this.gameState.hero.x * KOM_CELL_SIZE;
    const hz = this.gameState.hero.y * KOM_CELL_SIZE;
    // After a lost life, let the guardian attack and hero fall play at the catch spot before returning to entrance.
    const lives = this.gameState.hero.lives;
    const onEntrance = this.gameState.cells[this.gameState.hero.y]?.[this.gameState.hero.x] === 'ENTRANCE';
    // The server's LifeLost event is the source of truth; the drop in lives stays as a fallback.
    const lifeLost = lives < this.lastLives || (this.gameState.events ?? []).some((e) => e.type === 'LifeLost');
    if (this.gameState.turn === 0) {
      // A fresh start (also a Retry, which keeps the game id): forget the cues of the old run so
      // sounds and clips fire again, and drop any attack that was still pending.
      this.explorerEventKeys.clear();
      this.sfxEventKeys.clear();
      this.lastRoarTurn = -1;
      this.lastAttackTurn = -1;
      this.pendingAttackIndex = -1;
      this.teleportFadeStart = -1;
      this.pendingRespawnTimer = -1;
      this.pendingFallPlayed = false;
      this.pendingRespawnTarget = null;
      this.bobOffset = 0;
      this.explorerAnimator?.resetToIdle();
    }
    // Status no longer WON (next game/chamber loaded after a win): reset once
    // on the WON -> non-WON edge only. Edge-triggered so keys are never
    // cleared every frame (which would re-fire this game's events).
    if (this.lastSyncedStatus === 'WON' && this.gameState.status !== 'WON') {
      this.explorerAnimator?.resetToIdle();
      this.explorerEventKeys.clear();
    }
    this.lastSyncedStatus = this.gameState.status;
    if (lifeLost && onEntrance && this.gameState.turn > 0 && !this.reducedMotion) {
      const isEnemyKill = (this.gameState.events ?? []).some(
        (e) => e.type === 'LifeLost' && e.cause === 'ENEMY',
      );
      this.pendingRespawnTimer = isEnemyKill ? 3.4 : 1.1;
      this.pendingFallPlayed = !isEnemyKill;
      if (!isEnemyKill) {
        this.explorerAnimator?.playDeath();
      }
      this.pendingRespawnTarget = { x: hx, z: hz, yaw: this.openFacingYaw() };
    } else if (this.pendingRespawnTimer <= 0) {
      if (Math.hypot(hx - this.targetFocus.x, hz - this.targetFocus.z) > SNAP_DISTANCE) {
        this.heroSnapPending = true;
      }
      this.targetFocus.set(hx, 0, hz);
    }
    this.lastLives = lives;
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
      this.cameraYaw = this.heroYaw;
      this.heroTurn.snap(this.heroYaw);
      this.cameraTurn.snap(this.heroYaw);
    }

    this.processEventSounds();
    this.processExplorerEvents();
    this.syncEntities();
  }

  /** Overlay cues for this turn. Music keeps playing on its own element. */
  private processEventSounds(): void {
    for (const event of this.gameState.events ?? []) {
      const key = `${event.turn}:${event.type}`;
      if (this.sfxEventKeys.has(key)) {
        continue;
      }
      this.sfxEventKeys.add(key);
      switch (event.type) {
        case 'GemCollected':
          this.audio.playGemPickup();
          break;
        case 'LifeLost':
          // A pit only gets the hurt cry that fades as she falls; the slash is for guardians.
          if (event.cause === 'WELL') {
            this.audio.playFall();
          } else {
            this.audio.playHit();
          }
          break;
        case 'GameEnded':
          this.audio.setGuardianNear(false);
          this.audio.setHeroWalking(false, true);
          if (event.status === 'WON') {
            this.audio.playVictory();
          } else if (event.status === 'LOST') {
            this.audio.playGameOver();
          }
          break;
        default:
          break;
      }
    }
  }

  /**
   * Starts explorer clips for the backend events of this turn, once each.
   * Mapping (README): GemCollected -> pickup, LifeLost -> hit,
   * TeleportedThroughLoophole -> 0.3 s fade at the new position,
   * GameEnded WON -> victory loop, GameEnded LOST -> death holding its last
   * frame. Nothing is inferred from positions; the entrance snap after a
   * life loss is the existing backend-position logic in syncBoard, consumed
   * the frame after the hit clip starts.
   */
  private processExplorerEvents(): void {
    const animator = this.explorerAnimator;
    if (!animator) {
      return;
    }
    for (const event of this.gameState.events) {
      const key = `${event.turn}:${event.type}`;
      if (this.explorerEventKeys.has(key)) {
        continue;
      }
      this.explorerEventKeys.add(key);
      switch (event.type) {
        case 'GemCollected':
          animator.playPickup();
          break;
        case 'LifeLost':
          // Fall animation is triggered after the guardian strikes (see updateHero).
          break;
        case 'TeleportedThroughLoophole':
          this.startTeleportFade();
          break;
        case 'GameEnded':
          if (event.status === 'WON') {
            animator.playVictory();
          } else if (event.status === 'LOST') {
            animator.playDeath();
          }
          break;
        default:
          break;
      }
    }
  }

  /** Begins the 0.3 s scale/opacity dip shown at the teleport destination. */
  private startTeleportFade(): void {
    if (!this.heroMesh) {
      return;
    }
    this.teleportFadeStart = this.elapsedSeconds;
    this.teleportMaterials.clear();
    this.heroMesh.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        if (!this.teleportMaterials.has(material)) {
          this.teleportMaterials.set(material, { transparent: material.transparent, opacity: material.opacity });
        }
      }
    });
  }

  /**
   * Advances the teleport fade; returns the mesh scale factor for this frame
   * and restores the materials' original transparency when it ends.
   */
  private applyTeleportFade(): number {
    if (this.teleportFadeStart < 0) {
      return 1;
    }
    const progress = (this.elapsedSeconds - this.teleportFadeStart) / 0.3;
    if (progress >= 1) {
      for (const [material, original] of this.teleportMaterials) {
        material.transparent = original.transparent;
        material.opacity = original.opacity;
      }
      this.teleportMaterials.clear();
      this.teleportFadeStart = -1;
      return 1;
    }
    const dip = Math.sin(Math.max(0, progress) * Math.PI);
    for (const [material, original] of this.teleportMaterials) {
      material.transparent = true;
      material.opacity = original.opacity * (1 - 0.65 * dip);
    }
    return 1 - 0.3 * dip;
  }

  private syncEntities(): void {
    const gameChanged = this.actorsGameId !== this.gameState.gameId;
    const needsActors = gameChanged || !this.heroMesh || this.enemyMeshes.length !== this.gameState.enemies.length;
    if (needsActors) {
      if (gameChanged) {
        this.explorerEventKeys.clear();
        this.sfxEventKeys.clear();
      }
      this.buildActors();
    }
    // Enemies are NOT recreated on every turn: they keep their mesh and glide to the new cell.
    // During a LifeLost hold, keep catch-cell steps and ignore the scatter jump so the
    // attack can play; the jump is applied after the explorer respawns.
    this.applyEnemyServerPositions(this.pendingRespawnTimer > 0);
    this.syncPendingAttackEvent();
    this.syncGameEndedRoarEvent();
    this.syncGems();
  }

  /**
   * On a backend GameEnded with status LOST, every guardian roars once.
   * Nothing else triggers roar; in particular it is never inferred from
   * positions or from the hero being caught.
   */
  private syncGameEndedRoarEvent(): void {
    const ended = this.gameState.events.find((e) => e.type === 'GameEnded' && e.status === 'LOST');
    if (!ended || ended.turn === this.lastRoarTurn) {
      return;
    }
    this.lastRoarTurn = ended.turn;
    this.guardianAnimators.forEach((animator) => animator.playRoar());
  }

  /**
   * Copies the server's enemy cells into the glide targets. While the explorer
   * is still playing the LifeLost sequence, a jump bigger than one cell is the
   * post-respawn scatter and must wait.
   */
  private applyEnemyServerPositions(holdLongJumps = false): void {
    this.gameState.enemies.forEach((enemy, idx) => {
      if (!this.enemyTargets[idx]) {
        return;
      }
      const nx = enemy.x * KOM_CELL_SIZE;
      const nz = enemy.y * KOM_CELL_SIZE;
      const dist = Math.hypot(nx - this.enemyTargets[idx].x, nz - this.enemyTargets[idx].z);
      if (holdLongJumps && dist > SNAP_DISTANCE) {
        return;
      }
      if (dist > SNAP_DISTANCE) {
        this.enemySnapPending[idx] = true;
      }
      this.enemyTargets[idx].set(nx, 0, nz);
    });
  }

  /**
   * Records a backend-confirmed catch (LifeLost, cause ENEMY, enemyIndex)
   * as a pending attack for that guardian. The clip itself starts when the
   * guardian arrives at its catch cell (see updateGuardians); a newer move
   * supersedes it and walking wins. Nothing is inferred from positions.
   */
  private syncPendingAttackEvent(): void {
    if (
      this.pendingAttackIndex >= 0 &&
      this.pendingAttackIndex < this.enemyTargets.length &&
      !this.guardianAnimators[this.pendingAttackIndex]?.isAttacking
    ) {
      const pendingTarget = this.enemyTargets[this.pendingAttackIndex];
      if (pendingTarget.x !== this.pendingAttackTarget.x || pendingTarget.z !== this.pendingAttackTarget.z) {
        this.pendingAttackIndex = -1;
      }
    }

    const lost = this.gameState.events.find(
      (e) => e.type === 'LifeLost' && e.cause === 'ENEMY' && typeof e.enemyIndex === 'number',
    );
    if (!lost || lost.turn === this.lastAttackTurn) {
      return;
    }
    this.lastAttackTurn = lost.turn;
    const idx = lost.enemyIndex as number;
    if (idx < 0 || idx >= this.gameState.enemies.length || !this.enemyTargets[idx]) {
      return;
    }
    this.pendingAttackIndex = idx;
    this.pendingAttackTarget.copy(this.enemyTargets[idx]);
  }

  private buildActors(): void {
    // Release mixers/actions before disposing the meshes they animate.
    this.explorerAnimator?.dispose();
    this.explorerAnimator = null;
    this.disposeLanternParts();
    this.heroGroundOffsetY = 0;
    this.guardianAnimators.forEach((a) => a.dispose());
    this.guardianAnimators.length = 0;
    this.guardianGroundOffsetY.length = 0;
    this.disposeObjectTree(this.actorGroup);
    this.enemyMeshes.length = 0;
    this.enemyTargets.length = 0;
    this.enemyX.length = 0;
    this.enemyZ.length = 0;
    this.enemyTurn.length = 0;
    this.enemyHeading.length = 0;
    this.enemyTurnTarget.length = 0;
    this.enemyPhase.length = 0;
    this.enemySnapPending.length = 0;
    this.pendingAttackIndex = -1;
    this.lastAttackTurn = -1;
    this.lastRoarTurn = -1;
    this.audio.setGuardianNear(false);
    this.pendingRespawnTimer = -1;
    this.pendingRespawnTarget = null;
    this.teleportFadeStart = -1;
    this.teleportMaterials.clear();
    this.heroX.snap(this.currentFocus.x);
    this.heroZ.snap(this.currentFocus.z);
    this.heroTurn.snap(this.displayYaw);
    this.cameraTurn.snap(this.cameraYaw);
    const registerGuardian = (mesh: THREE.Group, animations: readonly THREE.AnimationClip[]): void => {
      const idx = this.enemyMeshes.indexOf(mesh);
      if (idx >= 0) {
        this.guardianGroundOffsetY[idx] = measureAnimatedMinY(mesh, animations);
        this.guardianAnimators[idx] = new GuardianAnimator(mesh, animations);
      }
    };

    const registerExplorer = (mesh: THREE.Group, animations: readonly THREE.AnimationClip[]): void => {
      if (this.heroMesh === mesh) {
        this.explorerAnimator?.dispose();
        this.heroGroundOffsetY = measureAnimatedMinY(mesh, animations);
        this.explorerAnimator = new ExplorerAnimator(mesh, animations);
        if (!this.lanternParts) {
          this.lanternParts = buildLantern();
          this.scene.add(this.lanternParts.grip);
          // User scan (lantern.glb, prepared at 0.28 m) becomes the hanging
          // body under the existing grip/hinge rig; procedural body parts
          // stay as fallback until it loads. Flame/lights stay ours.
          swapInProp(
            this.lanternParts.body,
            '/models/props/lantern.glb',
            (c) => c.name === 'lanternBodyPart',
            1,
            -0.28,
          );
          this.applyLightingMode();
        }
        this.leftArmBones = getLeftArmBones(mesh);
        if (this.leftArmBones) {
          mesh.updateMatrixWorld(true);
          const upper = new THREE.Vector3();
          const fore = new THREE.Vector3();
          const hand = new THREE.Vector3();
          this.leftArmBones.arm.getWorldPosition(upper);
          this.leftArmBones.foreArm.getWorldPosition(fore);
          this.leftArmBones.hand.getWorldPosition(hand);
          this.armUpperLength = upper.distanceTo(fore);
          this.armForeLength = fore.distanceTo(hand);
          this.fingerCurlAngles = this.leftArmBones.fingers.map((bone) =>
            bone.name.endsWith('1') ? 1.15 : bone.name.endsWith('2') ? 1.05 : bone.name.endsWith('3') ? 0.6 : 0.5,
          );
          // Palm anchor: bar through the middle of the curled fingers,
          // ~7 rig units (cm, before the rig's 0.01 scale) along the hand bone.
          this.gripAnchor = new THREE.Object3D();
          this.gripAnchor.position.set(0, 7, 0);
          this.leftArmBones.hand.add(this.gripAnchor);
          // Belt anchor on the hips bone (local: +X left, +Y forward, +Z down
          // under the rig's +90deg X rotation), plus a visible belt hook ring.
          const hips = mesh.getObjectByName('mixamorigHips');
          if (hips) {
            this.beltAnchor = new THREE.Object3D();
            this.beltAnchor.position.set(19, 6, 11);
            hips.add(this.beltAnchor);
            const hook = new THREE.Mesh(
              new THREE.TorusGeometry(2.4, 0.55, 8, 18),
              new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.85, roughness: 0.35 }),
            );
            hook.position.copy(this.beltAnchor.position);
            hips.add(hook);
          }
        }
      }
    };
    this.heroMesh = createHeroModel(registerExplorer);
    this.heroMesh.position.set(this.currentFocus.x, this.groundedY(this.currentFocus.x, this.currentFocus.z, this.displayYaw, this.heroGroundOffsetY), this.currentFocus.z);
    this.heroMesh.rotation.y = this.displayYaw;
    this.heroMesh.visible = this.cameraMode !== '1st';
    this.actorGroup.add(this.heroMesh);

    let idx0 = 0;
    for (const enemy of this.gameState.enemies) {
      const mesh = createGuardianModel(registerGuardian);
      mesh.position.set(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE);
      this.actorGroup.add(mesh);
      this.enemyMeshes.push(mesh);
      idx0++;
      this.enemyTargets.push(new THREE.Vector3(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE));
      this.enemyX.push(new DampedValue(enemy.x * KOM_CELL_SIZE));
      this.enemyZ.push(new DampedValue(enemy.y * KOM_CELL_SIZE));
      this.enemyTurn.push(new DampedAngle(0));
      this.enemyHeading.push(0);
      this.enemyTurnTarget.push(new THREE.Vector3(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE));
      this.enemySnapPending.push(false);
      this.enemyPhase.push(idx0 * 1.3);
      this.guardianGroundOffsetY.push(0);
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
    this.timer.connect(document);
    const tick = (): void => {
      this.animationFrameId = requestAnimationFrame(tick);
      this.timer.update();
      const delta = Math.min(this.timer.getDelta(), 0.1);
      const elapsed = this.timer.getElapsed();
      this.elapsedSeconds = elapsed;

      this.driveHeldKeys();
      this.updateHero(delta);
      this.updateGuardians(delta, elapsed);
      this.updateGuardianProximity();
      this.updateSceneEffects(delta, elapsed);
      this.publishHeading();

      if (!this.reducedMotion) {
        this.lanternLight.intensity = this.darkMode ? 0 : 1.65 + Math.sin(elapsed * 5.5) * 0.1;
        // Bone-lantern flicker is applied in updateLanternAndArm (after mixer.update).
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
      this.torchBeamLight.position.set(this.currentFocus.x, 1.72, this.currentFocus.z);
      this.torchBeamLight.target.position.set(
        this.currentFocus.x + Math.sin(this.displayYaw) * 6,
        1.35,
        this.currentFocus.z + Math.cos(this.displayYaw) * 6,
      );
      this.torchBeamLight.target.updateMatrixWorld();
      this.visionSpotLight.position.set(this.currentFocus.x, 28, this.currentFocus.z);
      this.visionSpotLight.target.position.set(this.currentFocus.x, 0, this.currentFocus.z);
      this.visionSpotLight.target.updateMatrixWorld();
      this.updateSconceLights();
      this.updatePropShadows();
      this.updatePropVisibility();
      this.updateCamera();
      this.renderer?.render(this.scene, this.camera);
      this.updatePerfOverlay(performance.now());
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
      if (pulse.emissive) {
        (pulse.material as THREE.MeshStandardMaterial).emissiveIntensity =
          pulse.base + pulse.amplitude * wave;
      } else {
        pulse.material.opacity = pulse.base + pulse.amplitude * wave;
      }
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

  /** Dev-only (?perf=1): create the perf overlay div; no-op in the normal game. */
  private ensurePerfOverlay(): void {
    if (!this.perfMode || this.perfOverlayEl) {
      return;
    }
    const el = document.createElement('div');
    el.style.cssText =
      'position:absolute;bottom:8px;left:8px;z-index:50;pointer-events:none;background:rgba(0,0,0,.78);color:#ffe9b0;font:12px/1.5 monospace;padding:8px 10px;border:1px solid rgba(255,233,176,.35);white-space:pre;';
    this.canvasHost.nativeElement.appendChild(el);
    this.perfOverlayEl = el;
  }

  /** Dev-only (?perf=1): refresh fps + renderer.info ~4x/s; no-op otherwise. */
  private updatePerfOverlay(nowMs: number): void {
    if (!this.perfMode || !this.perfOverlayEl || !this.renderer) {
      return;
    }
    this.perfFrameCount++;
    if (nowMs - this.perfLastSampleMs < 250) {
      return;
    }
    const dt = (nowMs - this.perfLastSampleMs) / 1000;
    if (dt > 0) {
      this.perfFps = Math.round(this.perfFrameCount / dt);
    }
    this.perfFrameCount = 0;
    this.perfLastSampleMs = nowMs;
    const info = this.renderer.info;
    let lights = 0;
    let activeLights = 0;
    let shadowCasters = 0;
    this.scene.traverse((obj) => {
      const light = obj as THREE.Light;
      if (light.isLight) {
        lights++;
        if (light.visible) {
          activeLights++;
        }
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && mesh.castShadow) {
        shadowCasters++;
      }
    });
    this.perfOverlayEl.textContent =
      `fps ${this.perfFps}\n` +
      `calls ${info.render.calls} tris ${info.render.triangles}\n` +
      `geometries ${info.memory.geometries} textures ${info.memory.textures}\n` +
      `lights ${lights} (active ${activeLights}) shadowCasters ${shadowCasters}`;
  }

  /** Dev-only (?perf=1): log real placed-prop counts/tris once per maze load. */
  private logPropStats(): void {
    const byType = {
      torch: { count: 0, tris: 0 },
      brazier: { count: 0, tris: 0 },
      jars: { count: 0, tris: 0 },
      ushabti: { count: 0, tris: 0 },
      sekhmet: { count: 0, tris: 0 },
      other: { count: 0, tris: 0 },
    };
    for (const stat of getPropStats()) {
      const bucket = stat.url.includes('wall-torch')
        ? byType.torch
        : stat.url.includes('floor-sconce') || stat.url.includes('brazier.glb')
          ? byType.brazier
          : stat.url.includes('canopic-jar')
            ? byType.jars
            : stat.url.includes('ushabti')
              ? byType.ushabti
              : stat.url.includes('sekhmet')
                ? byType.sekhmet
                : byType.other;
      bucket.count += stat.count;
      bucket.tris += stat.count * stat.trisEach;
    }
    const fmt = (name: string, b: { count: number; tris: number }): string =>
      `${name}: count=${b.count} tris=${b.tris}`;
    console.info(
      `[perf] props ${fmt('torch', byType.torch)} | ${fmt('brazier', byType.brazier)} | ` +
        `${fmt('jars', byType.jars)} | ${fmt('ushabti', byType.ushabti)} | ` +
        `${fmt('sekhmet', byType.sekhmet)} | ${fmt('other', byType.other)}`,
    );
  }

  /**
   * Quality-rule shadow culling (visual only): GLB prop meshes cast shadows
   * only within ~8 cells of the hero; walls/floor keep theirs everywhere.
   * Recomputed when the hero changes cell, or forced on maze load. The
   * close-up (within-radius) look is unchanged.
   */
  private updatePropShadows(force = false): void {
    const hx = this.gameState?.hero.x ?? 0;
    const hy = this.gameState?.hero.y ?? 0;
    if (!force && hx === this.lastShadowCellX && hy === this.lastShadowCellY) {
      return;
    }
    this.lastShadowCellX = hx;
    this.lastShadowCellY = hy;
    const cx = hx * KOM_CELL_SIZE;
    const cz = hy * KOM_CELL_SIZE;
    const maxDistSq = (8 * KOM_CELL_SIZE) * (8 * KOM_CELL_SIZE);
    const tmp = new THREE.Vector3();
    for (const root of getPropRoots()) {
      if (root.name.endsWith('lantern.glb')) {
        continue;
      }
      root.getWorldPosition(tmp);
      const near = (tmp.x - cx) * (tmp.x - cx) + (tmp.z - cz) * (tmp.z - cz) <= maxDistSq;
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.castShadow = near;
        }
      });
    }
  }

  /**
   * Distance visibility (visual only): in 1st/3rd person, GLB props beyond
   * ~12 cells of the hero are hidden and shown again within ~11 (hysteresis
   * band keeps the prior state). Recomputed only when the hero changes cell
   * (or forced on maze load / camera-mode change). Iso shows everything.
   * Fog and walls already obscure this range in 1st person.
   */
  private updatePropVisibility(force = false): void {
    const hx = this.gameState?.hero.x ?? 0;
    const hy = this.gameState?.hero.y ?? 0;
    const overview = this.cameraMode === 'iso';
    if (!force && overview === this.lastVisibilityOverview) {
      if (overview) {
        return;
      }
      if (hx === this.lastVisibilityCellX && hy === this.lastVisibilityCellY) {
        return;
      }
    }
    this.lastVisibilityOverview = overview;
    this.lastVisibilityCellX = hx;
    this.lastVisibilityCellY = hy;
    const cx = hx * KOM_CELL_SIZE;
    const cz = hy * KOM_CELL_SIZE;
    const showSq = (11 * KOM_CELL_SIZE) * (11 * KOM_CELL_SIZE);
    const hideSq = (12 * KOM_CELL_SIZE) * (12 * KOM_CELL_SIZE);
    const tmp = new THREE.Vector3();
    for (const root of getPropRoots()) {
      if (root.name.endsWith('lantern.glb')) {
        continue;
      }
      if (overview) {
        root.visible = true;
        root.userData['propHidden'] = false;
        continue;
      }
      root.getWorldPosition(tmp);
      const dSq = (tmp.x - cx) * (tmp.x - cx) + (tmp.z - cz) * (tmp.z - cz);
      if (dSq > hideSq) {
        root.visible = false;
        root.userData['propHidden'] = true;
      } else if (dSq < showSq) {
        root.visible = true;
        root.userData['propHidden'] = false;
      } else {
        root.visible = !root.userData['propHidden'];
      }
    }
  }

  /** Dev-only (?perf=1): foot-ray heights/hits + boot-bottom world Y, once at spawn. */
  private logFeetDiagnostic(): void {
    const x = this.currentFocus.x;
    const z = this.currentFocus.z;
    const yaw = this.displayYaw;
    const fwd = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const left = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const names = ['centre', 'toe', 'heel', 'left', 'right'];
    const offsets: Array<[number, number]> = [
      [0, 0],
      [0.2, 0],
      [-0.18, 0],
      [0, 0.15],
      [0, -0.15],
    ];
    const parts: string[] = [];
    let highest = 0;
    offsets.forEach(([f, l], i) => {
      const px = x + fwd.x * f + left.x * l;
      const pz = z + fwd.z * f + left.z * l;
      this.groundRaycaster.set(new THREE.Vector3(px, 3, pz), new THREE.Vector3(0, -1, 0));
      let label = 'miss';
      for (const hit of this.groundRaycaster.intersectObjects(this.floorMeshes, false)) {
        if (!hit.face || hit.point.y >= 1.5) {
          continue;
        }
        const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (normal.y > 0.5) {
          highest = Math.max(highest, hit.point.y);
          label = `${hit.point.y.toFixed(4)} ${hit.object.name || (hit.object as THREE.Mesh).geometry?.type || 'mesh'}`;
          break;
        }
      }
      parts.push(`${names[i]}=${label}`);
    });
    this.heroMesh?.updateMatrixWorld(true);
    let boot = Number.POSITIVE_INFINITY;
    const vertex = new THREE.Vector3();
    this.heroMesh?.traverse((obj) => {
      const skinned = obj as THREE.SkinnedMesh;
      if (!skinned.isSkinnedMesh) {
        return;
      }
      const position = skinned.geometry.getAttribute('position');
      if (!position) {
        return;
      }
      for (let i = 0; i < position.count; i++) {
        skinned.getVertexPosition(i, vertex);
        vertex.applyMatrix4(skinned.matrixWorld);
        if (vertex.y < boot) {
          boot = vertex.y;
        }
      }
    });
    console.info(
      `[feet] ${parts.join(' ')} highest=${highest.toFixed(4)} ` +
        `groupY=${this.heroMesh?.position.y.toFixed(4)} offsetY=${this.heroGroundOffsetY.toFixed(4)} ` +
        `bootWorldY=${Number.isFinite(boot) ? boot.toFixed(4) : 'n/a'} ` +
        `animAt=${this.lastAnimMs.toFixed(1)}ms groundedAt=${this.lastGroundedMs.toFixed(1)}ms`,
    );
  }

  /** Dev-only (?perf=1): Sekhmet material values once per maze load. */
  private logSekhmetMaterials(): void {
    if (this.sekhmetDiagLogged) {
      return;
    }
    this.sekhmetDiagLogged = true;
    const root = getPropRoots().find((r) => r.name.endsWith('sekhmet.glb'));
    if (!root) {
      console.info('[sekhmet] none placed');
      return;
    }
    const seen = new Set<THREE.Material>();
    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) {
        return;
      }
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (seen.has(mat)) {
        return;
      }
      seen.add(mat);
      const map = mat.map;
      console.info(
        `[sekhmet] color=#${mat.color.getHexString()} map=${map ? `yes colorspace=${map.colorSpace}` : 'no'} ` +
          `metalness=${mat.metalness} roughness=${mat.roughness} emissive=#${mat.emissive.getHexString()} ` +
          `envMap=${mat.envMap ? 'set' : 'null'} side=${mat.side} normalMap=${mat.normalMap ? 'yes' : 'no'} ` +
          `sceneEnv=${this.scene.environment ? 'set' : 'null'} envIntensity=${this.scene.environmentIntensity}`,
      );
    });
  }

  /** Keeps the nearest sconces/braziers lit and fades distant ones smoothly so lamps never pop on. */
  private updateSconceLights(): void {
    if (this.darkMode) {
      // Dark mode is lantern-only: the pooled sconce lights stay off. The
      // sconce fixtures themselves are untouched geometry in the scene.
      this.sconcePool.forEach((light) => {
        light.visible = false;
      });
      return;
    }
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

  /** Removes and disposes the scene-level hand lantern and its arm state. */
  private disposeLanternParts(): void {
    if (this.lanternParts) {
      this.scene.remove(this.lanternParts.grip);
      this.disposeObjectTree(this.lanternParts.grip);
      this.lanternParts = null;
    }
    this.leftArmBones = null;
    this.gripAnchor = null;
    this.beltAnchor = null;
    this.lanternRaiseWeight = 0;
    this.fingerCurlAngles = [];
  }

  /**
   * Two-state hand lantern (visual only, never gates input):
   * STOWED (dark mode off, reduced motion, or game ended) hangs unlit at the
   * left hip; RAISED (dark mode on while playing) is held forward in a curled
   * left fist, lit with point + spot lights. The raise weight is damped
   * (~0.6 s, interruptible by toggling or game end). The left arm is posed
   * AFTER mixer.update: analytic two-bone IK blended by the raise weight,
   * fingers curled by the same weight. The lantern itself is scene-level and
   * stays world-upright with a small damped pendulum swing.
   */
  private updateLanternAndArm(delta: number, moving: number): void {
    const lantern = this.lanternParts;
    if (!lantern || !this.heroMesh) {
      return;
    }
    const raisedWanted = this.darkMode && !this.reducedMotion && this.gameState.status === 'IN_PROGRESS' ? 1 : 0;
    this.lanternRaiseWeight = THREE.MathUtils.damp(this.lanternRaiseWeight, raisedWanted, 5, delta);
    if (Math.abs(this.lanternRaiseWeight - raisedWanted) < 0.002) {
      this.lanternRaiseWeight = raisedWanted;
    }
    const rawWeight = this.lanternRaiseWeight;
    const w = rawWeight * rawWeight * (3 - 2 * rawWeight);

    const baseY = this.groundedY(this.currentFocus.x, this.currentFocus.z, this.displayYaw, this.heroGroundOffsetY);
    const forward = new THREE.Vector3(Math.sin(this.displayYaw), 0, Math.cos(this.displayYaw));
    const left = new THREE.Vector3(Math.cos(this.displayYaw), 0, -Math.sin(this.displayYaw));
    const origin = new THREE.Vector3(this.currentFocus.x, baseY, this.currentFocus.z);
    const stowed = origin.clone().addScaledVector(left, 0.3).addScaledVector(forward, 0.06);
    stowed.y += 0.86;
    const raised = origin.clone().addScaledVector(left, 0.18).addScaledVector(forward, 0.52);
    raised.y += 1.28;
    if (this.cameraMode === '1st') {
      // Keep the raised lantern clear of the near plane, bottom-left of view.
      raised.addScaledVector(forward, 0.3).addScaledVector(left, 0.1);
      raised.y -= 0.18;
    }
    // Ignition: flame comes on only near full raise; off at once when lowering.
    const lit = raisedWanted === 1 ? THREE.MathUtils.clamp((rawWeight - 0.75) / 0.25, 0, 1) : 0;
    const flicker = 1 + Math.sin(this.elapsedSeconds * 13.7) * 0.14 + Math.sin(this.elapsedSeconds * 29.3 + 1.3) * 0.08;
    lantern.flame.visible = lit > 0.02;
    lantern.light.intensity = this.lanternBaseIntensity * flicker * lit;
    lantern.spot.intensity = 16 * flicker * lit;
    lantern.glassMaterial.emissiveIntensity = 0.55 * lit;

    const bones = this.leftArmBones;
    if (bones && w > 0.02 && this.armUpperLength > 0 && this.armForeLength > 0) {
    this.heroMesh.updateMatrixWorld(true);
    // Curl the left fingers into a loose fist around the bail bar.
    bones.fingers.forEach((finger, i) => {
      const angle = (this.fingerCurlAngles[i] ?? 0.3) * w;
      finger.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), angle));
    });
    this.preIkArmQ.copy(bones.arm.quaternion);
    this.preIkForeQ.copy(bones.foreArm.quaternion);
    this.preIkHandQ.copy(bones.hand.quaternion);

    // Analytic two-bone IK toward the raised grip point.
    const shoulder = bones.arm.getWorldPosition(new THREE.Vector3());
    const pole = forward.clone().multiplyScalar(-0.75).add(new THREE.Vector3(0, -0.45, 0)).addScaledVector(left, 0.6).normalize();
    const target = raised.clone();
    const toTarget = target.clone().sub(shoulder);
    let dist = toTarget.length();
    const maxDist = (this.armUpperLength + this.armForeLength) * 0.999;
    if (dist > maxDist) {
      toTarget.multiplyScalar(maxDist / dist);
      dist = maxDist;
    }
    const dir = toTarget.normalize();
    const a = (this.armUpperLength ** 2 - this.armForeLength ** 2 + dist ** 2) / (2 * dist);
    const h = Math.sqrt(Math.max(0, this.armUpperLength ** 2 - a ** 2));
    const perp = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    const elbowTarget = shoulder.clone().addScaledVector(dir, a).addScaledVector(perp, h);
    const elbowNow = bones.foreArm.getWorldPosition(new THREE.Vector3());
    this.rotateBoneTowards(bones.arm, elbowNow.clone().sub(shoulder), elbowTarget.clone().sub(shoulder));
    bones.arm.updateWorldMatrix(true, true);
    const wristNow = bones.hand.getWorldPosition(new THREE.Vector3());
    const elbowAfter = bones.foreArm.getWorldPosition(new THREE.Vector3());
    this.rotateBoneTowards(bones.foreArm, wristNow.clone().sub(elbowAfter), target.clone().sub(elbowAfter));

    bones.arm.quaternion.slerpQuaternions(this.preIkArmQ, bones.arm.quaternion.clone(), w);
    bones.foreArm.quaternion.slerpQuaternions(this.preIkForeQ, bones.foreArm.quaternion.clone(), w);
    bones.hand.quaternion.slerpQuaternions(this.preIkHandQ, bones.hand.quaternion.clone(), w);
    }

    // Pin the grip AFTER the skeleton is final: interpolate belt -> palm anchor.
    this.heroMesh.updateMatrixWorld(true);
    const palmWorld = this.gripAnchor
      ? this.gripAnchor.getWorldPosition(new THREE.Vector3())
      : raised.clone();
    const beltWorld = this.beltAnchor
      ? this.beltAnchor.getWorldPosition(new THREE.Vector3())
      : stowed.clone();
    // Grip transfers belt -> palm within the first quarter of the raise
    // (the hand grabs the handle, then lifts it), so grip-to-palm distance
    // stays <1 cm for every mid-raise sample at w>=0.2.
    const grabT = THREE.MathUtils.clamp(rawWeight / 0.25, 0, 1);
    const grab = grabT * grabT * (3 - 2 * grabT);
    lantern.grip.position.lerpVectors(beltWorld, palmWorld, grab);
    const stowedQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.displayYaw);
    // Grip stays upright (yaw only) in both states so the body always hangs
    // below the fist; only its position is welded to the palm/belt anchor.
    const raisedQ = stowedQ;
    lantern.grip.quaternion.slerpQuaternions(stowedQ, raisedQ, w);
    const swing = 0.3 + 0.7 * Math.min(1, moving / 2);
    lantern.body.rotation.set(
      Math.sin(this.elapsedSeconds * 2.3) * 0.21 * swing,
      0,
      Math.cos(this.elapsedSeconds * 1.9) * 0.17 * swing,
    );
  }

  /** Rotates a bone in world space so its current direction swings to the desired one. */
  private rotateBoneTowards(bone: THREE.Object3D, fromDir: THREE.Vector3, toDir: THREE.Vector3): void {
    if (fromDir.lengthSq() < 1e-8 || toDir.lengthSq() < 1e-8 || !bone.parent) {
      return;
    }
    const delta = new THREE.Quaternion().setFromUnitVectors(fromDir.normalize(), toDir.normalize());
    const parentWorldQ = bone.parent.getWorldQuaternion(new THREE.Quaternion());
    const local = bone.quaternion.clone();
    bone.quaternion
      .copy(parentWorldQ.clone().invert())
      .multiply(delta)
      .multiply(parentWorldQ)
      .multiply(local);
  }

  /**
   * Highest floor-top Y under the actor's footprint, measured every
   * placement by five downward raycasts (heel/toe/left/right/centre) from
   * y=3 onto the board meshes (first up-facing hit below 1.5 m per ray).
   * No cache: a centre-only cached ray was poisoned on first placement
   * (before the board's world matrices existed) and returned the maze
   * plane (0) instead of the entrance dais top (0.115), sinking boots.
   * Falls back to 0 (the maze floor plane) when no ray hits.
   */
  private footprintTopYAt(x: number, z: number, yaw: number): number {
    const fwd = { x: Math.sin(yaw), z: Math.cos(yaw) };
    const left = { x: Math.cos(yaw), z: -Math.sin(yaw) };
    const offsets: Array<[number, number]> = [
      [0, 0],
      [0.2, 0],
      [-0.18, 0],
      [0, 0.15],
      [0, -0.15],
    ];
    let top = 0;
    for (const [f, l] of offsets) {
      const px = x + fwd.x * f + left.x * l;
      const pz = z + fwd.z * f + left.z * l;
      this.groundRaycaster.set(new THREE.Vector3(px, 3, pz), new THREE.Vector3(0, -1, 0));
      for (const hit of this.groundRaycaster.intersectObjects(this.floorMeshes, false)) {
        if (!hit.face || hit.point.y >= 1.5) {
          continue;
        }
        const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
        if (normal.y > 0.5) {
          top = Math.max(top, hit.point.y);
          break;
        }
      }
    }
    return top;
  }

  /** Group Y that puts the actor's lowest animated vertex on the highest footprint surface. */
  private groundedY(x: number, z: number, yaw: number, bboxMinY: number): number {
    return this.footprintTopYAt(x, z, yaw) - bboxMinY;
  }

  /** Moves and turns the explorer for one frame. Position and facing follow springs, not straight lines. */
  private updateHero(delta: number): void {
    const turnSmoothTime = this.cameraMode === '1st' ? 0.055 : HERO_TURN_SMOOTH_TIME;
    const moveSmoothTime = this.cameraMode === '1st' ? 0.065 : HERO_SMOOTH_TIME;
    const walkSpeed = this.cameraMode === '1st' ? KOM_CELL_SIZE * 5.5 : MAX_WALK_SPEED;

    // Hold the hero on her current block: Anubis stabs (0..1.0s), hero falls (1.0..2.7s), pause on ground (2.7..3.4s), then return standing.
    if (this.pendingRespawnTimer > 0 && this.pendingRespawnTarget) {
      this.pendingRespawnTimer -= delta;
      if (this.pendingRespawnTimer <= 2.4 && !this.pendingFallPlayed) {
        this.pendingFallPlayed = true;
        this.explorerAnimator?.playDeath();
      }
      if (this.pendingRespawnTimer <= 2.4 && this.cameraMode === '1st') {
        const fallProgress = Math.min(1, (2.4 - this.pendingRespawnTimer) / 0.85);
        this.bobOffset = -1.05 * fallProgress;
      }
      this.explorerAnimator?.update(delta, 0);
      this.syncHeroFootsteps(0);
      if (this.pendingRespawnTimer <= 0) {
        const dest = this.pendingRespawnTarget;
        this.pendingRespawnTimer = -1;
        this.pendingFallPlayed = false;
        this.pendingRespawnTarget = null;
        this.bobOffset = 0;
        this.targetFocus.set(dest.x, 0, dest.z);
        this.currentFocus.set(dest.x, 0, dest.z);
        this.heroX.snap(dest.x);
        this.heroZ.snap(dest.z);
        this.heroYaw = dest.yaw;
        this.displayYaw = dest.yaw;
        this.cameraYaw = dest.yaw;
        this.heroTurn.snap(dest.yaw);
        this.cameraTurn.snap(dest.yaw);
        if (this.gameState.hero.lives > 0) {
          this.explorerAnimator?.resetToIdle();
        }
        if (this.heroMesh) {
          this.heroMesh.position.set(dest.x, this.groundedY(dest.x, dest.z, dest.yaw, this.heroGroundOffsetY), dest.z);
          this.heroMesh.rotation.y = dest.yaw;
          this.heroMesh.rotation.z = 0;
        }
        this.applyEnemyServerPositions(false);
      }
      return;
    }

    // Rotate camera simultaneously with the character whether turning via clip or DampedAngle.
    if (this.reducedMotion) {
      this.cameraTurn.snap(this.heroYaw);
    } else {
      this.cameraTurn.update(this.heroYaw, turnSmoothTime, delta, MAX_TURN_SPEED);
      const camLeft = shortestAngle(this.cameraTurn.value, this.heroYaw);
      if (Math.abs(camLeft) < 0.002 && Math.abs(this.cameraTurn.velocity) < 0.05) {
        this.cameraTurn.snap(this.cameraTurn.value + camLeft);
      }
    }
    this.cameraYaw = this.cameraTurn.value;

    if (this.reducedMotion) {
      this.heroTurn.snap(this.heroYaw);
    } else {
      this.heroTurn.update(this.heroYaw, turnSmoothTime, delta, MAX_TURN_SPEED);
      // Finish the last hair of a turn exactly, so the body never keeps creeping while it walks.
      const left = shortestAngle(this.heroTurn.value, this.heroYaw);
      if (Math.abs(left) < 0.002 && Math.abs(this.heroTurn.velocity) < 0.05) {
        this.heroTurn.snap(this.heroTurn.value + left);
      }
    }
    this.displayYaw = this.heroTurn.value;

    // Never slide sideways while turning in 3rd-person: finish turning to face the new direction first.
    const turnError = Math.abs(shortestAngle(this.displayYaw, this.heroYaw));
    const waitForTurn = this.cameraMode !== '1st' && !this.reducedMotion && turnError > 0.25;

    if (this.reducedMotion || this.heroSnapPending) {
      // teleport / respawn / restart: no sliding through walls
      this.heroSnapPending = false;
      this.heroX.snap(this.targetFocus.x);
      this.heroZ.snap(this.targetFocus.z);
    } else if (waitForTurn) {
      // Zero out residual walk velocity so turning never drifts sideways.
      this.heroX.snap(this.heroX.value);
      this.heroZ.snap(this.heroZ.value);
    } else {
      this.heroX.update(this.targetFocus.x, moveSmoothTime, delta, walkSpeed);
      this.heroZ.update(this.targetFocus.z, moveSmoothTime, delta, walkSpeed);
    }
    this.currentFocus.set(this.heroX.value, 0, this.heroZ.value);

    const glideSpeed = Math.hypot(this.heroX.velocity, this.heroZ.velocity);
    this.syncHeroFootsteps(glideSpeed);
    const moving = this.reducedMotion ? 0 : Math.max(glideSpeed, turnError > 0.08 ? 1.8 : 0);
    if (this.explorerAnimator) {
      // Real GLB explorer: motion clips driven by the glide speed, no bob.
      this.lastAnimMs = performance.now();
      this.explorerAnimator.update(delta, moving);
      if (this.heroMesh) {
        this.lastGroundedMs = performance.now();
        this.heroMesh.position.set(this.currentFocus.x, this.groundedY(this.currentFocus.x, this.currentFocus.z, this.displayYaw, this.heroGroundOffsetY), this.currentFocus.z);
        this.heroMesh.rotation.y = this.displayYaw;
        this.heroMesh.rotation.z = 0;
        this.heroMesh.scale.setScalar(this.applyTeleportFade());
        if (this.perfMode && this.gameState.turn === 0 && this.feetDiagGameId !== this.gameState.gameId) {
          this.feetDiagGameId = this.gameState.gameId;
          this.logFeetDiagnostic();
        }
      }
      this.updateLanternAndArm(delta, moving);
      return;
    }
    // Procedural fallback only: walking rhythm follows the real speed.
    const amount = Math.min(1, moving / MAX_WALK_SPEED);
    this.walkPhase += moving * delta * ((Math.PI * 2) / KOM_CELL_SIZE);
    this.bobOffset = Math.sin(this.walkPhase * 2) * HEAD_BOB * amount;
    if (this.heroMesh) {
      this.heroMesh.position.set(this.currentFocus.x, this.groundedY(this.currentFocus.x, this.currentFocus.z, this.displayYaw, this.heroGroundOffsetY) + Math.abs(Math.sin(this.walkPhase * 2)) * 0.06 * amount, this.currentFocus.z);
      this.heroMesh.rotation.y = this.displayYaw;
      this.heroMesh.rotation.z = Math.sin(this.walkPhase) * 0.05 * amount;
      this.heroMesh.scale.setScalar(this.applyTeleportFade());
    }
  }

  /**
   * Boots follow forward/back translation only. A held walk key, an in-flight
   * walk request, or a real glide keeps the loop up; a pure LEFT/RIGHT turn
   * does not. The audio service itself holds a short grace so a turn that
   * is followed at once by another step never restarts the clip.
   */
  private syncHeroFootsteps(glideSpeed: number): void {
    if (this.gameState.status !== 'IN_PROGRESS' || this.pendingRespawnTimer > 0) {
      this.audio.setHeroWalking(false, true);
      return;
    }
    const walking =
      this.held.has('UP') ||
      this.held.has('DOWN') ||
      this.isMoving ||
      glideSpeed > FOOTSTEP_MOVE_SPEED;
    this.audio.setHeroWalking(walking);
  }

  /** Starts the looping breathing cue when any guardian is within a couple of cells. */
  private updateGuardianProximity(): void {
    if (this.gameState.status !== 'IN_PROGRESS' || this.enemyX.length === 0) {
      this.audio.setGuardianNear(false);
      return;
    }
    const hx = this.heroX.value;
    const hz = this.heroZ.value;
    const near = this.enemyX.some((x, idx) => {
      const z = this.enemyZ[idx];
      return z !== undefined && Math.hypot(x.value - hx, z.value - hz) <= GUARDIAN_BREATH_RANGE;
    });
    this.audio.setGuardianNear(near);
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
      const animator = this.guardianAnimators[idx];
      const snapNow = this.reducedMotion || this.enemySnapPending[idx];
      const speedBefore = Math.hypot(x.velocity, z.velocity);

      const dx = target.x - x.value;
      const dz = target.z - z.value;
      const distance = Math.hypot(dx, dz);
      if (!snapNow && distance > HEADING_MIN_DISTANCE) {
        this.enemyHeading[idx] = Math.atan2(dx, dz);
      }

      // Attack clip playing: hold the catch cell while facing the hero's visual position until it finishes.
      if (animator?.isAttacking) {
        const attackCut =
          snapNow || target.x !== this.pendingAttackTarget.x || target.z !== this.pendingAttackTarget.z;
        if (attackCut) {
          animator.cancelAttack();
          this.pendingAttackIndex = -1;
        } else {
          const hdx = this.currentFocus.x - x.value;
          const hdz = this.currentFocus.z - z.value;
          if (Math.hypot(hdx, hdz) > 0.05) {
            this.enemyHeading[idx] = Math.atan2(hdx, hdz);
          }
          if (this.reducedMotion) {
            turn.snap(this.enemyHeading[idx]);
          } else {
            turn.update(this.enemyHeading[idx], GUARDIAN_TURN_SMOOTH_TIME, delta, MAX_TURN_SPEED);
          }
          animator.update(delta, 0);
          if (!animator.isAttacking) {
            this.pendingAttackIndex = -1;
          }
          mesh.position.set(x.value, this.groundedY(x.value, z.value, turn.value, this.guardianGroundOffsetY[idx] ?? 0), z.value);
          mesh.rotation.y = turn.value;
          return;
        }
      }

      // Trigger the stab as soon as the guardian reaches the catch cell (or bring it right in front of the hero).
      if (
        animator &&
        !snapNow &&
        this.pendingAttackIndex === idx
      ) {
        if (distance > 0.35) {
          // Fast-glide the catching guardian straight to its strike spot so it never lags behind fast player moves.
          x.update(target.x, 0.06, delta, MAX_WALK_SPEED * 2.2);
          z.update(target.z, 0.06, delta, MAX_WALK_SPEED * 2.2);
          const hdx = this.currentFocus.x - x.value;
          const hdz = this.currentFocus.z - z.value;
          if (Math.hypot(hdx, hdz) > 0.05) {
            this.enemyHeading[idx] = Math.atan2(hdx, hdz);
          }
          turn.update(this.enemyHeading[idx], 0.05, delta, MAX_TURN_SPEED);
          animator.update(delta, Math.hypot(x.velocity, z.velocity));
          mesh.position.set(x.value, 0, z.value);
          mesh.rotation.y = turn.value;
          return;
        }
        // Position Anubis 0.95u in front of the hero if they landed on the exact same coordinates so he's always visible.
        const overlapDist = Math.hypot(this.currentFocus.x - target.x, this.currentFocus.z - target.z);
        const strikeX = overlapDist < 0.65 ? this.currentFocus.x + Math.sin(this.displayYaw) * 0.95 : target.x;
        const strikeZ = overlapDist < 0.65 ? this.currentFocus.z + Math.cos(this.displayYaw) * 0.95 : target.z;
        x.snap(strikeX);
        z.snap(strikeZ);
        const hdx = this.currentFocus.x - strikeX;
        const hdz = this.currentFocus.z - strikeZ;
        if (Math.hypot(hdx, hdz) > 0.05) {
          this.enemyHeading[idx] = Math.atan2(hdx, hdz);
          turn.snap(this.enemyHeading[idx]);
        }
        if (animator.playAttack()) {
          animator.update(delta, 0);
          mesh.position.set(x.value, this.groundedY(x.value, z.value, turn.value, this.guardianGroundOffsetY[idx] ?? 0), z.value);
          mesh.rotation.y = turn.value;
          return;
        }
        this.pendingAttackIndex = -1;
      }


      if (snapNow) {
        this.enemySnapPending[idx] = false;
        x.snap(target.x);
        z.snap(target.z);
      } else {
        x.update(target.x, GUARDIAN_SMOOTH_TIME, delta, MAX_WALK_SPEED);
        z.update(target.z, GUARDIAN_SMOOTH_TIME, delta, MAX_WALK_SPEED);
      }
      if (this.reducedMotion) {
        turn.snap(this.enemyHeading[idx]);
      } else {
        turn.update(this.enemyHeading[idx], GUARDIAN_TURN_SMOOTH_TIME, delta, MAX_TURN_SPEED);
      }

      const moving = this.reducedMotion ? 0 : Math.hypot(x.velocity, z.velocity);
      if (animator) {
        // GLB loaded: no procedural bob, animator drives the animation
        mesh.position.set(x.value, this.groundedY(x.value, z.value, turn.value, this.guardianGroundOffsetY[idx] ?? 0), z.value);
        mesh.rotation.y = turn.value;
        animator.update(delta, moving);
      } else {
        // Fallback: procedural animation (no GLB loaded)
        const amount = Math.min(1, moving / MAX_WALK_SPEED);
        this.enemyPhase[idx] += moving * delta * ((Math.PI * 2) / KOM_CELL_SIZE);
        const phase = this.enemyPhase[idx];
        const idleFloat = this.reducedMotion ? 0 : Math.sin(elapsed * 1.8 + idx * 1.7) * 0.03;
        mesh.position.set(x.value, this.groundedY(x.value, z.value, turn.value, this.guardianGroundOffsetY[idx] ?? 0) + idleFloat + Math.abs(Math.sin(phase * 2)) * 0.06 * amount, z.value);
        mesh.rotation.y = turn.value;
        mesh.rotation.z = Math.sin(phase) * 0.05 * amount;
      }
    });
  }

  private updateCamera(): void {
    if (this.cameraMode === '1st') {
      this.camera.position.set(this.currentFocus.x, 1.65 + this.bobOffset, this.currentFocus.z);
      this.camera.lookAt(
        this.currentFocus.x + Math.sin(this.cameraYaw) * 4,
        1.45 + this.bobOffset,
        this.currentFocus.z + Math.cos(this.cameraYaw) * 4,
      );
      this.lastCameraFocus.copy(this.currentFocus);
      this.lastCameraYaw = this.cameraYaw;
      return;
    }

    // The orbit camera must travel with the hero, otherwise the hero walks out of view.
    if (this.cameraMode === '3rd' || (this.cameraMode === 'closeup' && this.closeUpTarget === 'hero')) {
      this.focusDelta.copy(this.currentFocus).sub(this.lastCameraFocus);
      this.camera.position.add(this.focusDelta);
      this.orbitControls?.target.add(this.focusDelta);

      // When the hero turns, the camera swings round with it simultaneously.
      const dyaw = this.cameraYaw - this.lastCameraYaw;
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
    this.lastCameraYaw = this.cameraYaw;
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

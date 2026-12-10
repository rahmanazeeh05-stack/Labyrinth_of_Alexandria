import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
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
import { Direction, GameState, Position } from '../../models/game.models';
import { Mover } from './board-motion';
import { CameraMode, CameraRig, RigTargets } from './camera-rig';
import {
  KOM_CELL_SIZE,
  buildKomElShoqafaScene,
} from './kom-el-shoqafa-builder';
import {
  createGemModel,
  createGuardianModel,
  createHeroModel,
} from './kom-el-shoqafa-entities';
import {
  KomElShoqafaTextureSet,
  createKomElShoqafaTextures,
} from './kom-el-shoqafa-textures';
import { MoveInput, keyToDirection } from './move-input';

export type { CameraMode } from './camera-rig';

/** How long one step of a model takes, in milliseconds. */
const STEP_MS = 240;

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

  cameraMode: CameraMode = '3rd';

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(62, 1, 0.25, 110);
  private readonly boardGroup = new THREE.Group();
  private readonly entityGroup = new THREE.Group();
  private readonly gemGroup = new THREE.Group();
  private readonly fog = new THREE.FogExp2(0x070504, 0.042);
  private readonly hemiLight = new THREE.HemisphereLight(0xd9b88c, 0x1a120b, 0.1);
  private readonly overviewDirLight = new THREE.DirectionalLight(0xf3dfc0, 0.0);
  private readonly lanternLight = new THREE.PointLight(0xffb35c, 1.7, 11, 1.45);
  private readonly clock = new THREE.Clock();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private readonly input = new MoveInput((d) => this.moveRequested.emit(d));
  private rig: CameraRig | null = null;
  private heroMover: Mover | null = null;
  private enemyMovers: Mover[] = [];
  private readonly gemMeshes: THREE.Group[] = [];
  private readonly mixers: THREE.AnimationMixer[] = [];
  private readonly gemMixers: THREE.AnimationMixer[] = [];
  private gemKey = '';
  private boardKey = '';
  private previous: GameState | null = null;
  private textures: KomElShoqafaTextureSet | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private orbitControls: OrbitControls | null = null;
  private animationFrameId: number | null = null;

  private readonly rigTargets: RigTargets = {
    hero: new THREE.Vector3(),
    heroYaw: 0,
    enemy: null,
    gem: null,
    center: new THREE.Vector3(),
    span: 20,
  };

  private readonly readTargets = (): RigTargets => {
    const t = this.rigTargets;
    if (this.heroMover) {
      t.hero.copy(this.heroMover.mesh.position);
      t.heroYaw = this.heroMover.mesh.rotation.y;
    }
    t.enemy = this.enemyMovers.length > 0 ? this.enemyMovers[0].mesh.position : null;
    t.gem = this.gemMeshes.length > 0 ? this.gemMeshes[0].position : null;
    return t;
  };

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

  private readonly handleKey = (event: KeyboardEvent): void => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }
    const direction = keyToDirection(event.key);
    if (direction === null) {
      return;
    }
    event.preventDefault();
    this.emitMove(direction);
  };

  ngAfterViewInit(): void {
    this.initScene();
    this.applyState();
    this.rig?.setMode(this.cameraMode);
    this.startLoop();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!this.renderer) {
      return;
    }
    if (changes['gameState']) {
      this.applyState();
    } else if (changes['isMoving'] && !this.isMoving && !this.heroMover?.moving) {
      // the request is over and no new state came: the move was rejected
      this.finishLater();
    }
  }

  ngOnDestroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKey);
    this.disposeObjectTree(this.boardGroup);
    this.disposeObjectTree(this.entityGroup);
    this.disposeObjectTree(this.gemGroup);
    this.textures?.dispose();
    this.envTarget?.dispose();
    this.orbitControls?.dispose();
    this.renderer?.domElement.remove();
    this.renderer?.dispose();
  }

  get controlsDisabled(): boolean {
    return this.input.isBusy || this.input.isEnded;
  }

  emitMove(direction: Direction): void {
    this.input.press(direction);
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.rig?.setMode(mode);
    this.afterModeChange();
  }

  cycleCloseUpTarget(): void {
    this.cameraMode = 'closeup';
    this.rig?.nextCloseUp();
    this.afterModeChange();
  }

  get closeUpLabel(): string {
    if (this.rig?.closeUp === 'enemy') return 'Inspect: Anubis';
    if (this.rig?.closeUp === 'gem') return 'Inspect: Gem';
    return 'Inspect: Hero';
  }

  private afterModeChange(): void {
    if (this.heroMover) {
      this.heroMover.mesh.visible = this.rig?.heroVisible ?? true;
    }
    const mode = this.cameraMode;
    if (mode === 'iso') {
      this.fog.density = 0.005;
      this.hemiLight.intensity = 0.55;
      this.overviewDirLight.intensity = 0.85;
      this.scene.environmentIntensity = 0.28;
    } else if (mode === 'closeup') {
      this.fog.density = 0.015;
      this.hemiLight.intensity = 0.48;
      this.overviewDirLight.intensity = 0.35;
      this.scene.environmentIntensity = 0.25;
    } else {
      this.fog.density = 0.042;
      this.hemiLight.intensity = 0.1;
      this.overviewDirLight.intensity = 0.0;
      this.scene.environmentIntensity = 0.08;
    }
  }

  // Ends the move after the current change detection, so a queued move can start safely.
  private finishLater(): void {
    Promise.resolve().then(() => this.input.finish());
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
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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
    this.lanternLight.shadow.mapSize.set(1024, 1024);
    this.lanternLight.shadow.bias = -0.001;
    this.scene.add(this.lanternLight);
    this.scene.add(this.boardGroup);
    this.scene.add(this.entityGroup);
    this.scene.add(this.gemGroup);

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.08;
    this.orbitControls.minDistance = 1.2;
    this.orbitControls.maxDistance = 45;
    this.orbitControls.maxPolarAngle = Math.PI / 2 - 0.05;

    this.rig = new CameraRig(this.camera, this.orbitControls, this.readTargets);
    this.rig.smoothFollow = !this.reducedMotion;

    this.textures = createKomElShoqafaTextures();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKey);
  }

  // Takes what the server sent and puts the models on it. The server is always right.
  private applyState(): void {
    const next = this.gameState;
    const prev = this.previous;
    const sameGame = prev !== null && prev.gameId === next.gameId;
    if (!sameGame) {
      this.input.reset();
    }
    this.input.setEnded(next.status !== 'IN_PROGRESS');
    this.syncBoard(next);

    const walked = sameGame && prev !== null && next.turn === prev.turn + 1;
    if (!sameGame || !this.heroMover) {
      this.rebuildEntities(next);
    } else {
      this.moveHero(prev, next, walked);
      this.moveEnemies(prev, next, walked);
    }
    this.syncGems(next);
    this.previous = next;

    if (!this.heroMover?.moving) {
      this.finishLater();
    }
  }

  private syncBoard(state: GameState): void {
    if (!this.textures || this.boardKey === state.gameId) {
      return;
    }
    this.disposeObjectTree(this.boardGroup);
    buildKomElShoqafaScene(this.boardGroup, state.cells, state.width, state.height, this.textures);
    this.boardKey = state.gameId;

    const cx = (state.width * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    const cz = (state.height * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    this.rigTargets.center.set(cx, 0, cz);
    this.rigTargets.span = Math.max(state.width, state.height) * KOM_CELL_SIZE;
    this.overviewDirLight.target.position.set(cx, 0, cz);
    this.overviewDirLight.position.set(cx + 12, 42, cz + 18);
  }

  private rebuildEntities(state: GameState): void {
    this.disposeObjectTree(this.entityGroup);
    this.mixers.length = 0;
    const addMixer = (mixer: THREE.AnimationMixer): void => {
      this.mixers.push(mixer);
    };

    const hero = createHeroModel(addMixer);
    hero.visible = this.rig?.heroVisible ?? true;
    this.entityGroup.add(hero);
    this.heroMover = new Mover(hero);
    this.heroMover.place(state.hero.x * KOM_CELL_SIZE, state.hero.y * KOM_CELL_SIZE, 0);

    this.enemyMovers = [];
    for (const enemy of state.enemies) {
      const mesh = createGuardianModel(addMixer);
      this.entityGroup.add(mesh);
      const mover = new Mover(mesh);
      mover.place(enemy.x * KOM_CELL_SIZE, enemy.y * KOM_CELL_SIZE);
      this.enemyMovers.push(mover);
    }
    this.gemKey = '';
    this.rig?.setMode(this.cameraMode);
  }

  private moveHero(prev: GameState, next: GameState, walked: boolean): void {
    const mover = this.heroMover;
    if (!mover) {
      return;
    }
    const x = next.hero.x * KOM_CELL_SIZE;
    const z = next.hero.y * KOM_CELL_SIZE;
    const jumped = next.events.some(
      (e) => e.type === 'TeleportedThroughLoophole' || e.type === 'LifeLost',
    );
    if (walked && !jumped && distance(prev.hero, next.hero) === 1) {
      const yaw = Math.atan2(next.hero.x - prev.hero.x, next.hero.y - prev.hero.y);
      mover.start(x, z, this.reducedMotion ? 0 : STEP_MS, yaw);
    } else {
      mover.place(x, z);
    }
  }

  private moveEnemies(prev: GameState, next: GameState, walked: boolean): void {
    if (next.enemies.length !== this.enemyMovers.length) {
      this.rebuildEntities(next);
      return;
    }
    next.enemies.forEach((enemy, i) => {
      const x = enemy.x * KOM_CELL_SIZE;
      const z = enemy.y * KOM_CELL_SIZE;
      if (walked && i < prev.enemies.length && distance(prev.enemies[i], enemy) === 1) {
        this.enemyMovers[i].start(x, z, this.reducedMotion ? 0 : STEP_MS);
      } else {
        this.enemyMovers[i].place(x, z);
      }
    });
  }

  private syncGems(state: GameState): void {
    const key = state.gems.map((g) => `${g.x},${g.y}`).join(';');
    if (key === this.gemKey) {
      return;
    }
    this.gemKey = key;
    this.disposeObjectTree(this.gemGroup);
    this.gemMeshes.length = 0;
    this.gemMixers.length = 0;
    for (const gem of state.gems) {
      const mesh = createGemModel((mixer) => this.gemMixers.push(mixer));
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

      if (this.heroMover?.update(delta * 1000)) {
        this.input.finish();
      }
      for (const mover of this.enemyMovers) {
        mover.update(delta * 1000);
      }

      if (!this.reducedMotion) {
        this.lanternLight.intensity = 1.65 + Math.sin(elapsed * 5.5) * 0.1;
        for (const mixer of [...this.mixers, ...this.gemMixers]) {
          mixer.update(delta);
        }
        this.enemyMovers.forEach((m, idx) => {
          m.mesh.position.y = Math.sin(elapsed * 1.8 + idx * 1.7) * 0.03;
        });
        for (const gem of this.gemMeshes) {
          const amulet = gem.children[1];
          if (amulet) {
            amulet.rotation.y = elapsed * 1.1;
            amulet.position.y = 0.72 + Math.sin(elapsed * 2.2) * 0.06;
          }
        }
      }

      if (this.heroMover) {
        const p = this.heroMover.mesh.position;
        this.lanternLight.position.set(p.x, 1.85, p.z);
      }
      this.rig?.update(delta);
      this.renderer?.render(this.scene, this.camera);
    };
    tick();
  }

  private disposeObjectTree(root: THREE.Object3D): void {
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      this.disposeObjectTree(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.Points) {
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

function distance(a: Position, b: Position): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

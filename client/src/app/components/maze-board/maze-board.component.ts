import {
  AfterViewInit,
  Component,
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
import { CellType, Direction, GameState } from '../../models/game.models';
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

export type CameraMode = '1st' | '3rd' | 'closeup' | 'iso';

const KEY_TO_DIRECTION: Readonly<Record<string, Direction>> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
};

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
  private readonly fog = new THREE.FogExp2(0x070504, 0.042);
  private readonly hemiLight = new THREE.HemisphereLight(0xd9b88c, 0x1a120b, 0.1);
  private readonly overviewDirLight = new THREE.DirectionalLight(0xf3dfc0, 0.0);
  private readonly lanternLight = new THREE.PointLight(0xffb35c, 1.7, 11, 1.45);
  private readonly clock = new THREE.Clock();
  private readonly targetFocus = new THREE.Vector3();
  private readonly currentFocus = new THREE.Vector3();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  private heroMesh: THREE.Group | null = null;
  private readonly enemyMeshes: THREE.Group[] = [];
  private readonly gemMeshes: THREE.Group[] = [];
  private readonly mixers: THREE.AnimationMixer[] = [];
  private closeUpTarget: 'hero' | 'enemy' | 'gem' = 'hero';
  private textures: KomElShoqafaTextureSet | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private orbitControls: OrbitControls | null = null;
  private animationFrameId: number | null = null;
  private lastGridRef: readonly (readonly CellType[])[] | null = null;
  private heroYaw = 0;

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

  @HostListener('window:keydown', ['$event'])
  onKeyDown(event: KeyboardEvent): void {
    const dir = KEY_TO_DIRECTION[event.key];
    if (!dir) {
      return;
    }
    event.preventDefault();
    this.emitMove(dir);
  }

  ngAfterViewInit(): void {
    this.initScene();
    this.syncBoard();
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
    this.disposeObjectTree(this.boardGroup);
    this.disposeObjectTree(this.entityGroup);
    this.textures?.dispose();
    this.envTarget?.dispose();
    this.orbitControls?.dispose();
    this.renderer?.dispose();
  }

  get controlsDisabled(): boolean {
    return this.isMoving || this.gameState.status !== 'IN_PROGRESS';
  }

  emitMove(direction: Direction): void {
    if (this.controlsDisabled) {
      return;
    }
    this.updateFacing(direction);
    this.moveRequested.emit(direction);
  }

  setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    if (this.heroMesh) {
      this.heroMesh.visible = mode !== '1st';
    }
    if (this.orbitControls) {
      this.orbitControls.enabled = mode === 'closeup' || mode === '3rd' || mode === 'iso';
    }
    if (mode === 'closeup') {
      this.focusCloseUpTarget();
    } else if (mode === '3rd') {
      this.camera.position.set(this.currentFocus.x - 3.6, 5.2, this.currentFocus.z + 6.0);
      this.orbitControls?.target.set(this.currentFocus.x, 0.9, this.currentFocus.z);
      this.orbitControls?.update();
    } else if (mode === 'iso') {
      const cx = (this.gameState.width * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
      const cz = (this.gameState.height * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
      const span = Math.max(this.gameState.width, this.gameState.height) * KOM_CELL_SIZE;
      this.camera.position.set(cx - span * 0.25, span * 0.82, cz + span * 0.68);
      this.orbitControls?.target.set(cx, 0, cz);
      this.orbitControls?.update();
    }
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

  private updateFacing(direction: Direction): void {
    switch (direction) {
      case 'UP':
        this.heroYaw = Math.PI;
        break;
      case 'DOWN':
        this.heroYaw = 0;
        break;
      case 'LEFT':
        this.heroYaw = -Math.PI / 2;
        break;
      case 'RIGHT':
        this.heroYaw = Math.PI / 2;
        break;
    }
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

    this.orbitControls = new OrbitControls(this.camera, this.renderer.domElement);
    this.orbitControls.enableDamping = true;
    this.orbitControls.dampingFactor = 0.08;
    this.orbitControls.minDistance = 1.2;
    this.orbitControls.maxDistance = 45;
    this.orbitControls.maxPolarAngle = Math.PI / 2 - 0.05;

    this.textures = createKomElShoqafaTextures();
    window.addEventListener('resize', this.handleResize);
  }

  private syncBoard(): void {
    if (!this.gameState || !this.textures) {
      return;
    }
    if (this.lastGridRef !== this.gameState.cells) {
      this.disposeObjectTree(this.boardGroup);
      buildKomElShoqafaScene(
        this.boardGroup,
        this.gameState.cells,
        this.gameState.width,
        this.gameState.height,
        this.textures,
      );
      this.lastGridRef = this.gameState.cells;
    }

    const hx = this.gameState.hero.x * KOM_CELL_SIZE;
    const hz = this.gameState.hero.y * KOM_CELL_SIZE;
    this.targetFocus.set(hx, 0, hz);
    const cx = (this.gameState.width * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    const cz = (this.gameState.height * KOM_CELL_SIZE) / 2 - KOM_CELL_SIZE / 2;
    this.overviewDirLight.target.position.set(cx, 0, cz);
    this.overviewDirLight.position.set(cx + 12, 42, cz + 18);
    if (this.currentFocus.lengthSq() === 0) {
      this.currentFocus.copy(this.targetFocus);
      this.camera.position.set(hx - 3.6, 5.2, hz + 6.0);
      this.orbitControls?.target.set(hx, 0.9, hz);
      this.orbitControls?.update();
    }

    this.syncEntities();
  }

  private syncEntities(): void {
    this.disposeObjectTree(this.entityGroup);
    this.enemyMeshes.length = 0;
    this.gemMeshes.length = 0;
    this.mixers.length = 0;

    const registerMixer = (mixer: THREE.AnimationMixer): void => {
      this.mixers.push(mixer);
    };

    this.heroMesh = createHeroModel(registerMixer);
    this.heroMesh.position.set(this.currentFocus.x, 0, this.currentFocus.z);
    this.heroMesh.rotation.y = this.heroYaw;
    this.heroMesh.visible = this.cameraMode !== '1st';
    this.entityGroup.add(this.heroMesh);

    for (const enemy of this.gameState.enemies) {
      const mesh = createGuardianModel(registerMixer);
      mesh.position.set(enemy.x * KOM_CELL_SIZE, 0, enemy.y * KOM_CELL_SIZE);
      this.entityGroup.add(mesh);
      this.enemyMeshes.push(mesh);
    }

    for (const gem of this.gameState.gems) {
      const mesh = createGemModel(registerMixer);
      mesh.position.set(gem.x * KOM_CELL_SIZE, 0, gem.y * KOM_CELL_SIZE);
      this.entityGroup.add(mesh);
      this.gemMeshes.push(mesh);
    }
  }

  private startLoop(): void {
    const tick = (): void => {
      this.animationFrameId = requestAnimationFrame(tick);
      const delta = this.clock.getDelta();
      const elapsed = this.clock.elapsedTime;

      if (this.reducedMotion) {
        this.currentFocus.copy(this.targetFocus);
      } else {
        this.currentFocus.lerp(this.targetFocus, 0.16);
        this.lanternLight.intensity = 1.65 + Math.sin(elapsed * 5.5) * 0.1;
        for (const mixer of this.mixers) {
          mixer.update(delta);
        }
        this.enemyMeshes.forEach((enemy, idx) => {
          enemy.position.y = Math.sin(elapsed * 1.8 + idx * 1.7) * 0.03;
        });
        for (const gem of this.gemMeshes) {
          const amulet = gem.children[1];
          if (amulet) {
            amulet.rotation.y = elapsed * 1.1;
            amulet.position.y = 0.72 + Math.sin(elapsed * 2.2) * 0.06;
          }
        }
      }

      if (this.heroMesh) {
        this.heroMesh.position.set(this.currentFocus.x, 0, this.currentFocus.z);
        this.heroMesh.rotation.y = this.heroYaw;
      }
      this.lanternLight.position.set(this.currentFocus.x, 1.85, this.currentFocus.z);
      this.updateCamera();
      this.renderer?.render(this.scene, this.camera);
    };
    tick();
  }

  private updateCamera(): void {
    if (this.cameraMode === '1st') {
      const desired = new THREE.Vector3(this.currentFocus.x, 1.65, this.currentFocus.z);
      const lookAt = new THREE.Vector3(
        this.currentFocus.x + Math.sin(this.heroYaw) * 4,
        1.45,
        this.currentFocus.z + Math.cos(this.heroYaw) * 4,
      );
      if (this.reducedMotion) {
        this.camera.position.copy(desired);
      } else {
        this.camera.position.lerp(desired, 0.12);
      }
      this.camera.lookAt(lookAt);
      return;
    }

    this.orbitControls?.update();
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

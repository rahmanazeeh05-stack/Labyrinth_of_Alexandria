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
import { FormsModule } from '@angular/forms';
import * as THREE from 'three';
import { CreateGameRequest, Level, MazeSummary } from '../../models/game.models';

@Component({
  selector: 'app-start-screen',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './start-screen.component.html',
  styleUrl: './start-screen.component.scss',
})
export class StartScreenComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input() mazes: readonly MazeSummary[] = [];
  @Input() levels: readonly Level[] = [];
  @Input() isLoadingMazes = false;
  @Input() isStarting = false;
  @Input() errorMessage: string | null = null;

  @Output() readonly startRequested = new EventEmitter<CreateGameRequest>();
  @Output() readonly retryMazesRequested = new EventEmitter<void>();
  @Output() readonly snapshotRequested = new EventEmitter<void>();
  /** Rendering-only option (lantern-only lighting); never sent to the backend. */
  @Output() readonly darkModeChange = new EventEmitter<boolean>();

  @ViewChild('backdropHost', { static: true }) private readonly backdropHost!: ElementRef<HTMLDivElement>;

  playerName = 'Sara';
  selectedMazeId = '';
  selectedLevel: Level = '';
  seedInput = '';
  /** Dark mode (lantern only). Default OFF; purely a client rendering option. */
  darkMode = false;

  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 60);
  private readonly timer = new THREE.Timer();
  private readonly reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private renderer: THREE.WebGLRenderer | null = null;
  private animationFrameId: number | null = null;

  private readonly handleResize = (): void => {
    if (!this.renderer) {
      return;
    }
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  ngAfterViewInit(): void {
    this.initBackdrop();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['mazes'] && this.mazes.length > 0 && !this.selectedMazeId) {
      const preferred = this.mazes.find((m) => m.id.toLowerCase().includes('kom'));
      this.selectedMazeId = (preferred ?? this.mazes[0]).id;
    }
    if (changes['levels'] && !this.levels.includes(this.selectedLevel)) {
      this.selectedLevel = this.levels.length > 0 ? this.levels[0] : '';
    }
  }

  ngOnDestroy(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
    }
    window.removeEventListener('resize', this.handleResize);
    this.timer.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    this.renderer?.dispose();
    this.renderer?.forceContextLoss();
  }

  get canSubmit(): boolean {
    return (
      !this.isStarting &&
      !this.isLoadingMazes &&
      this.playerName.trim().length > 0 &&
      this.selectedMazeId.length > 0 &&
      this.selectedLevel.length > 0
    );
  }

  submit(): void {
    if (!this.canSubmit) {
      return;
    }
    const trimmedSeed = this.seedInput.trim();
    const parsedSeed = trimmedSeed.length > 0 ? Number(trimmedSeed) : undefined;
    const request: CreateGameRequest = {
      playerName: this.playerName.trim(),
      mazeId: this.selectedMazeId,
      level: this.selectedLevel,
      ...(parsedSeed !== undefined && Number.isFinite(parsedSeed) ? { seed: parsedSeed } : {}),
    };
    this.startRequested.emit(request);
  }

  private initBackdrop(): void {
    const host = this.backdropHost.nativeElement;
    const width = window.innerWidth;
    const height = window.innerHeight;

    this.scene.background = new THREE.Color(0x120a04);
    this.scene.fog = new THREE.FogExp2(0x120a04, 0.08);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    host.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.HemisphereLight(0xb9ada2, 0x2a1809, 0.35));
    const lamp = new THREE.PointLight(0xd9a86c, 2.2, 16, 1.5);
    lamp.position.set(2, 2.2, 2);
    this.scene.add(lamp);

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshStandardMaterial({ color: 0x513116, roughness: 0.95 }),
    );
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);

    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x745a45, roughness: 0.92 });
    const pillarGeo = new THREE.CylinderGeometry(0.42, 0.48, 3.2, 18);
    for (let z = -8; z <= 6; z += 3.5) {
      for (const x of [-2.4, 2.4]) {
        const pillar = new THREE.Mesh(pillarGeo, stoneMat);
        pillar.position.set(x, 1.6, z);
        this.scene.add(pillar);
      }
    }

    window.addEventListener('resize', this.handleResize);
    this.timer.connect(document);
    const tick = (): void => {
      this.animationFrameId = requestAnimationFrame(tick);
      this.timer.update();
      const t = this.reducedMotion ? 0 : this.timer.getElapsed();
      this.camera.position.set(Math.sin(t * 0.2) * 0.6, 1.65, 5.5 - Math.sin(t * 0.15) * 0.8);
      this.camera.lookAt(0.5, 1.35, -4);
      this.renderer?.render(this.scene, this.camera);
    };
    tick();
  }
}

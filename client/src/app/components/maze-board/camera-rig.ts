import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export type CameraMode = '1st' | '3rd' | 'closeup' | 'iso';
export type CloseUpTarget = 'hero' | 'enemy' | 'gem';

/** What the camera needs to know about the scene. Positions are live, read every frame. */
export interface RigTargets {
  hero: THREE.Vector3;
  heroYaw: number;
  enemy: THREE.Vector3 | null;
  gem: THREE.Vector3 | null;
  center: THREE.Vector3;
  span: number;
}

const THIRD_OFFSET = new THREE.Vector3(-3.6, 4.3, 6.0);
const CLOSEUP_OFFSET = new THREE.Vector3(0.4, 0.5, 2.2);
const EYE_HEIGHT = 1.65;

/**
 * Puts the camera for each mode. Third person and close-up follow their target smoothly and
 * keep the angle the player dragged to. First person sits at eye height and looks the way
 * the hero faces. Changing the mode places the camera at once.
 */
export class CameraRig {
  mode: CameraMode = '3rd';
  closeUp: CloseUpTarget = 'hero';
  smoothFollow = true;

  private readonly want = new THREE.Vector3();
  private readonly step = new THREE.Vector3();
  private readonly look = new THREE.Vector3();

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly controls: OrbitControls,
    private readonly targets: () => RigTargets,
  ) {
    this.controls.enablePan = false;
  }

  get heroVisible(): boolean {
    return this.mode !== '1st';
  }

  setMode(mode: CameraMode): void {
    this.mode = mode;
    this.controls.enabled = mode !== '1st';
    this.place();
  }

  /** Goes to the next close-up target that exists (the hero always does). */
  nextCloseUp(): void {
    const order: readonly CloseUpTarget[] = ['hero', 'enemy', 'gem'];
    const t = this.targets();
    let index = order.indexOf(this.closeUp);
    for (let i = 0; i < order.length; i++) {
      index = (index + 1) % order.length;
      const next = order[index];
      if (next === 'hero' || (next === 'enemy' && t.enemy) || (next === 'gem' && t.gem)) {
        this.closeUp = next;
        break;
      }
    }
    this.setMode('closeup');
  }

  /** Called every frame with the seconds since the last frame. */
  update(deltaSeconds: number): void {
    if (this.mode === '1st') {
      this.placeFirstPerson();
      return;
    }
    if (this.mode !== 'iso') {
      this.focus(this.followPoint());
      const k = this.smoothFollow ? 1 - Math.exp(-10 * deltaSeconds) : 1;
      this.step.copy(this.want).sub(this.controls.target).multiplyScalar(k);
      this.controls.target.add(this.step);
      this.camera.position.add(this.step);
    }
    this.controls.update();
  }

  private place(): void {
    const t = this.targets();
    if (this.mode === '1st') {
      this.placeFirstPerson();
      return;
    }
    if (this.mode === 'iso') {
      this.controls.target.set(t.center.x, 0, t.center.z);
      this.camera.position.set(
        t.center.x - t.span * 0.25,
        t.span * 0.82,
        t.center.z + t.span * 0.68,
      );
    } else {
      this.focus(this.followPoint());
      this.controls.target.copy(this.want);
      this.camera.position.copy(this.want).add(this.mode === '3rd' ? THIRD_OFFSET : CLOSEUP_OFFSET);
    }
    this.controls.update();
  }

  private placeFirstPerson(): void {
    const t = this.targets();
    this.camera.position.set(t.hero.x, EYE_HEIGHT, t.hero.z);
    this.look.set(
      t.hero.x + Math.sin(t.heroYaw) * 4,
      EYE_HEIGHT - 0.2,
      t.hero.z + Math.cos(t.heroYaw) * 4,
    );
    this.camera.lookAt(this.look);
  }

  private followPoint(): THREE.Vector3 | null {
    const t = this.targets();
    if (this.mode === 'closeup') {
      if (this.closeUp === 'enemy' && t.enemy) {
        return t.enemy;
      }
      if (this.closeUp === 'gem' && t.gem) {
        return t.gem;
      }
    }
    return t.hero;
  }

  // fills this.want with the point to look at: a little above the ground
  private focus(point: THREE.Vector3 | null): void {
    const p = point ?? this.targets().hero;
    this.want.set(p.x, this.mode === 'closeup' ? 0.95 : 0.9, p.z);
  }
}

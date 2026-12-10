import * as THREE from 'three';

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Moves one model from cell to cell over a short time, and can also place it at once. */
export class Mover {
  private fromX = 0;
  private fromZ = 0;
  private toX = 0;
  private toZ = 0;
  private fromYaw = 0;
  private toYaw = 0;
  private elapsed = 0;
  private duration = 0;
  private running = false;

  constructor(readonly mesh: THREE.Object3D) {}

  get moving(): boolean {
    return this.running;
  }

  /** Puts the model on the spot, no animation. */
  place(x: number, z: number, yaw?: number): void {
    this.running = false;
    this.mesh.position.x = x;
    this.mesh.position.z = z;
    if (yaw !== undefined) {
      this.mesh.rotation.y = yaw;
    }
  }

  /** Starts walking to the spot. A walk still running is finished first. */
  start(x: number, z: number, ms: number, yaw?: number): void {
    this.finish();
    if (ms <= 0) {
      this.place(x, z, yaw);
      return;
    }
    this.fromX = this.mesh.position.x;
    this.fromZ = this.mesh.position.z;
    this.toX = x;
    this.toZ = z;
    this.fromYaw = this.mesh.rotation.y;
    this.toYaw = this.fromYaw;
    if (yaw !== undefined) {
      const diff = yaw - this.fromYaw;
      this.toYaw = this.fromYaw + Math.atan2(Math.sin(diff), Math.cos(diff));
    }
    this.elapsed = 0;
    this.duration = ms;
    this.running = true;
  }

  /** Jumps to the end of the walk, the server position is the truth. */
  finish(): void {
    if (this.running) {
      this.place(this.toX, this.toZ, this.toYaw);
    }
  }

  /** Moves the walk forward. Returns true on the frame it arrives. */
  update(deltaMs: number): boolean {
    if (!this.running) {
      return false;
    }
    this.elapsed += deltaMs;
    const t = Math.min(this.elapsed / this.duration, 1);
    const k = smooth(t);
    this.mesh.position.x = this.fromX + (this.toX - this.fromX) * k;
    this.mesh.position.z = this.fromZ + (this.toZ - this.fromZ) * k;
    this.mesh.rotation.y = this.fromYaw + (this.toYaw - this.fromYaw) * k;
    if (t >= 1) {
      this.running = false;
      return true;
    }
    return false;
  }
}

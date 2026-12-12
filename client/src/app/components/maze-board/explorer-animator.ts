import * as THREE from 'three';

/** Explorer animation states. Turn/event clips are added in later steps. */
export enum ExplorerAnimState {
  Idle,
  Walk,
}

/** Cross-fade duration between animation states, in seconds. */
const CROSSFADE_SECONDS = 0.25;
/** Walk is in place: one cycle covers about 1.4 m of glide (same starting rule as the guardians). */
const WALK_STRIDE_LENGTH = 1.4;
const WALK_CYCLE_SECONDS = 1.23;
const WALK_BASE_SPEED = WALK_STRIDE_LENGTH / WALK_CYCLE_SECONDS;
const WALK_TIME_SCALE_MIN = 0.6;
const WALK_TIME_SCALE_MAX = 1.6;
/** Glide speeds below this (world units per second) play idle instead of walk. */
const IDLE_SPEED_THRESHOLD = 0.05;

/**
 * Removes horizontal root drift from a clip's hips position track by pinning
 * its horizontal components to the first keyframe's values for every
 * keyframe; the vertical component is kept untouched.
 *
 * Two measured corrections to the naive "subtract first-frame x/z" recipe:
 *  1. Subtracting a constant only re-anchors the track — the drift relative
 *     to frame 0 is unchanged (Node-verified: hit stayed at 1.021 m).
 *     Pinning to the first frame is what actually removes the movement.
 *  2. Axis mapping: the hips parent (Explorer_Rig) is rotated +90 deg about
 *     X with scale 0.01, mapping track-local (x, y, z) to world (x, -z, y).
 *     World-horizontal in track space is therefore x/y and world-vertical
 *     is z — pinning literal x/z would erase the vertical bob and keep the
 *     ~1 m fall drift. Pinning x/y brings measured world drift to 0.
 * Verified in Node with the posed skeleton (hit/death drift 0.000 m,
 * under the 0.15 m requirement; vertical y range unchanged).
 */
export function stripHipsHorizontalDrift(clip: THREE.AnimationClip): void {
  const track = clip.tracks.find((t) => t.name.endsWith('Hips.position'));
  if (!track || track.values.length < 3) {
    return;
  }
  const values = track.values;
  const firstX = values[0];
  const firstY = values[1];
  for (let i = 0; i + 1 < values.length; i += 3) {
    values[i] = firstX;
    values[i + 1] = firstY;
  }
}

/**
 * Drives the explorer's SkinnedMesh animation. Presentation only: the
 * backend owns every rule, and idle/walk here follows the measured glide
 * speed exactly like the guardians. Event clips (added in a later step)
 * play only on backend events, never inferred from positions.
 *
 * One AnimationMixer per explorer mesh (there is one hero), clips picked by
 * name, exactly one active action at a time plus the outgoing action during
 * a cross-fade. The procedural fallback model is animated by the caller.
 */
export class ExplorerAnimator {
  private readonly mixer: THREE.AnimationMixer;
  private readonly idleAction: THREE.AnimationAction | null;
  private readonly walkAction: THREE.AnimationAction | null;
  private currentState: ExplorerAnimState | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private disposed = false;

  constructor(mesh: THREE.Group, animations: readonly THREE.AnimationClip[]) {
    this.mixer = new THREE.AnimationMixer(mesh);

    const idleClip = animations.find((a) => a.name === 'idle');
    const walkClip = animations.find((a) => a.name === 'walk');

    this.idleAction = idleClip ? this.mixer.clipAction(idleClip) : null;
    if (this.idleAction) {
      this.idleAction.loop = THREE.LoopRepeat;
      this.idleAction.clampWhenFinished = false;
    }

    this.walkAction = walkClip ? this.mixer.clipAction(walkClip) : null;
    if (this.walkAction) {
      this.walkAction.loop = THREE.LoopRepeat;
      this.walkAction.clampWhenFinished = false;
    }

    // Start in idle directly: there is no previous action to cross-fade from.
    this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1);
  }

  /** Current state, or null before the first transition / after dispose. */
  get state(): ExplorerAnimState | null {
    return this.currentState;
  }

  /**
   * Drive idle/walk from the measured glide speed (world units per second):
   * walk timeScale = speed / (1.4 / 1.23), clamped to 0.6-1.6.
   */
  update(delta: number, speed: number): void {
    if (this.disposed) {
      return;
    }

    if (speed < IDLE_SPEED_THRESHOLD) {
      this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1);
    } else {
      const timeScale = THREE.MathUtils.clamp(speed / WALK_BASE_SPEED, WALK_TIME_SCALE_MIN, WALK_TIME_SCALE_MAX);
      this.transitionTo(this.walkAction, ExplorerAnimState.Walk, timeScale);
      if (this.walkAction) {
        this.walkAction.timeScale = timeScale;
      }
    }

    this.mixer.update(delta);
  }

  /** Stop all actions and release the mixer's cached bindings. */
  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.idleAction?.stop();
    this.walkAction?.stop();
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.currentAction = null;
    this.currentState = null;
  }

  private transitionTo(
    next: THREE.AnimationAction | null,
    state: ExplorerAnimState,
    timeScale: number,
    fadeSeconds: number = CROSSFADE_SECONDS,
  ): void {
    if (!next || this.currentState === state) {
      return;
    }
    const previous = this.currentAction;
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1);
    if (previous && previous !== next) {
      previous.crossFadeTo(next, fadeSeconds, false);
    }
    next.play();
    this.currentAction = next;
    this.currentState = state;
  }
}

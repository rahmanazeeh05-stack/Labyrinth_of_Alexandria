import * as THREE from 'three';

/** Guardian animation states. Turn/Attack/Roar are added in later steps (see below). */
export enum GuardianAnimState {
  Idle,
  Walk,
}

/** Cross-fade duration between animation states, in seconds. */
const CROSSFADE_SECONDS = 0.25;
/**
 * Walk is in place: one 1.23 s cycle (two steps) covers about 1.4 m of glide.
 * The walk clip's timeScale is scaled by measured glide speed / this base speed.
 */
const WALK_STRIDE_LENGTH = 1.4;
const WALK_CYCLE_SECONDS = 1.23;
const WALK_BASE_SPEED = WALK_STRIDE_LENGTH / WALK_CYCLE_SECONDS;
const WALK_TIME_SCALE_MIN = 0.6;
const WALK_TIME_SCALE_MAX = 1.6;
/** Glide speeds below this (world units per second) play idle instead of walk. */
const IDLE_SPEED_THRESHOLD = 0.05;

/**
 * Drives the Three.js SkinnedMesh animation for a single guardian.
 *
 * The backend owns all game rules. This class only reflects backend state:
 *   - idle/walk is driven by the measured glide speed from DampedValue
 *     (walk timeScale = speed / (1.4 / 1.23), clamped to 0.6-1.6)
 *   - turn clips (later step) play only for in-place heading changes
 *   - attack/roar (later step) play only on backend events, never inferred
 *     from positions
 *
 * Each guardian gets its own AnimationMixer (created here, once) and exactly
 * one active action at a time (plus the outgoing action during a cross-fade).
 * The staff is already parented to the right-hand bone with its grip baked
 * into the clips, so it is never touched here.
 */
export class GuardianAnimator {
  private readonly mixer: THREE.AnimationMixer;
  private readonly idleAction: THREE.AnimationAction | null;
  private readonly walkAction: THREE.AnimationAction | null;
  private currentState: GuardianAnimState | null = null;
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
    this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1);
  }

  /** Current state, or null before the first transition / after dispose. */
  get state(): GuardianAnimState | null {
    return this.currentState;
  }

  /**
   * Drive the animation from the measured glide speed (world units per second).
   * Below IDLE_SPEED_THRESHOLD the guardian idles; otherwise it walks with
   * timeScale = speed / (1.4 / 1.23), clamped to 0.6-1.6 so the feet roughly
   * track the glide instead of sliding at camera angles.
   */
  update(delta: number, speed: number): void {
    if (this.disposed) {
      return;
    }

    if (speed < IDLE_SPEED_THRESHOLD) {
      this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1);
    } else {
      const timeScale = THREE.MathUtils.clamp(speed / WALK_BASE_SPEED, WALK_TIME_SCALE_MIN, WALK_TIME_SCALE_MAX);
      this.transitionTo(this.walkAction, GuardianAnimState.Walk, timeScale);
      if (this.walkAction) {
        this.walkAction.timeScale = timeScale;
      }
    }

    this.mixer.update(delta);
  }

  /** Stop all actions and release the mixer's cached bindings for this guardian. */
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
    state: GuardianAnimState,
    timeScale: number,
  ): void {
    if (!next || this.currentState === state) {
      return;
    }
    const previous = this.currentAction;
    next.reset().setEffectiveTimeScale(timeScale).setEffectiveWeight(1);
    if (previous && previous !== next) {
      previous.crossFadeTo(next, CROSSFADE_SECONDS, false);
    }
    next.play();
    this.currentAction = next;
    this.currentState = state;
  }
}

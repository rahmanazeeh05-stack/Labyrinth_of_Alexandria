import * as THREE from 'three';

export enum ExplorerAnimState {
  Idle,
  Walk,
  Turn,
  Pickup,
  Hit,
  Death,
  Victory,
}

export type ExplorerTurnDirection = 'left' | 'right';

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
 * Fade from a finished turn clip back to idle, kept at the 0.05 s cap: the
 * caller snaps the mesh yaw by the clip's measured hips rotation at the same
 * moment, so a normal cross-fade would wobble the already-rotated body.
 */
const TURN_FINISH_FADE_SECONDS = 0.05;

/**
 * Net hips yaw of a turn clip, measured from its own hips quaternion track
 * (first keyframe -> last keyframe, signed about the hips parent's Y axis).
 * For explorer.glb this is +2.139 rad (turn_left) / -2.139 rad
 * (turn_right). Sign verified in Node with the posed skeleton: the
 * shoulder-to-shoulder facing rotates +122.56 deg for turn_left and
 * -122.56 deg for turn_right in world space — the same sign convention as
 * the game's yaw (atan2(dx, dz), positive turns the mesh left).
 */
function measuredHipsYaw(clip: THREE.AnimationClip | undefined): number {
  const track = clip?.tracks.find((t) => t.name.endsWith('Hips.quaternion'));
  if (!track || track.values.length < 8) {
    return 0;
  }
  const values = track.values;
  const first = new THREE.Quaternion(values[0], values[1], values[2], values[3]);
  const lastIndex = values.length - 4;
  const last = new THREE.Quaternion(values[lastIndex], values[lastIndex + 1], values[lastIndex + 2], values[lastIndex + 3]);
  if (first.dot(last) < 0) {
    last.set(-last.x, -last.y, -last.z, -last.w);
  }
  const relative = first.clone().invert().multiply(last);
  const angle = 2 * Math.acos(THREE.MathUtils.clamp(Math.abs(relative.w), -1, 1));
  return angle * Math.sign(relative.y);
}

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
 * speed exactly like the guardians. Turn clips play only in place (the
 * caller holds the mesh yaw, then adds the measured angle on finish).
 * Event clips play only on the backend events documented in the README
 * (GemCollected -> pickup, LifeLost -> hit, GameEnded WON -> victory loop,
 * GameEnded LOST -> death), never inferred from positions.
 *
 * One AnimationMixer per explorer mesh (there is one hero), clips picked by
 * name, exactly one active action at a time plus the outgoing action during
 * a cross-fade. The procedural fallback model is animated by the caller.
 */
export class ExplorerAnimator {
  private readonly mixer: THREE.AnimationMixer;
  private readonly idleAction: THREE.AnimationAction | null;
  private readonly walkAction: THREE.AnimationAction | null;
  private readonly turnLeftAction: THREE.AnimationAction | null;
  private readonly turnRightAction: THREE.AnimationAction | null;
  private readonly pickupAction: THREE.AnimationAction | null;
  private readonly hitAction: THREE.AnimationAction | null;
  private readonly deathAction: THREE.AnimationAction | null;
  private readonly victoryAction: THREE.AnimationAction | null;
  /** Measured net hips yaw per turn clip (radians, signed), from the clips. */
  private readonly turnAngles: Readonly<Record<ExplorerTurnDirection, number>>;
  private currentState: ExplorerAnimState | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private activeTurnAngle: number | null = null;
  private pendingFinishedTurnAngle: number | null = null;
  private finishedTurnAngle: number | null = null;
  private pendingFinishedPickup = false;
  private pendingFinishedHit = false;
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

    const turnLeftClip = animations.find((a) => a.name === 'turn_left');
    const turnRightClip = animations.find((a) => a.name === 'turn_right');
    this.turnLeftAction = turnLeftClip ? this.mixer.clipAction(turnLeftClip) : null;
    this.turnRightAction = turnRightClip ? this.mixer.clipAction(turnRightClip) : null;
    for (const turnAction of [this.turnLeftAction, this.turnRightAction]) {
      if (turnAction) {
        turnAction.loop = THREE.LoopOnce;
        turnAction.clampWhenFinished = true;
      }
    }
    this.turnAngles = {
      left: measuredHipsYaw(turnLeftClip),
      right: measuredHipsYaw(turnRightClip),
    };

    const eventClip = (name: string, loopOnce: boolean): THREE.AnimationAction | null => {
      const clip = animations.find((a) => a.name === name);
      if (!clip) {
        return null;
      }
      const action = this.mixer.clipAction(clip);
      action.loop = loopOnce ? THREE.LoopOnce : THREE.LoopRepeat;
      action.clampWhenFinished = loopOnce;
      return action;
    };
    this.pickupAction = eventClip('pickup', true);
    this.hitAction = eventClip('hit', true);
    this.deathAction = eventClip('death', true);
    this.victoryAction = eventClip('victory', false);

    this.mixer.addEventListener('finished', this.handleFinished);

    // Start in idle directly: there is no previous action to cross-fade from.
    this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1);
  }

  private readonly handleFinished = (event: {
    readonly action: THREE.AnimationAction;
    readonly direction: number;
  }): void => {
    if (
      this.currentState === ExplorerAnimState.Turn &&
      (event.action === this.turnLeftAction || event.action === this.turnRightAction) &&
      this.activeTurnAngle !== null
    ) {
      // Consumed after mixer.update returns, so the fade to idle below does
      // not re-enter the mixer while it is still updating.
      this.pendingFinishedTurnAngle = this.activeTurnAngle;
    }
    if (this.currentState === ExplorerAnimState.Pickup && event.action === this.pickupAction) {
      this.pendingFinishedPickup = true;
    }
    if (this.currentState === ExplorerAnimState.Hit && event.action === this.hitAction) {
      this.pendingFinishedHit = true;
    }
  };

  /** Current state, or null before the first transition / after dispose. */
  get state(): ExplorerAnimState | null {
    return this.currentState;
  }

  /** True while a turn clip is playing (LoopOnce, clamped at its end pose). */
  get isTurning(): boolean {
    return this.currentState === ExplorerAnimState.Turn;
  }

  /** Measured net hips yaw (radians, signed) that the given turn clip adds. */
  measuredTurnAngle(direction: ExplorerTurnDirection): number {
    return this.turnAngles[direction];
  }

  /**
   * Start a turn clip in place. The caller holds the mesh yaw at the old
   * heading while it plays; on finish, consumeFinishedTurnAngle yields the
   * measured angle to add to the yaw. False if no such clip or already turning.
   */
  startTurn(direction: ExplorerTurnDirection): boolean {
    if (this.disposed || this.isTurning) {
      return false;
    }
    const action = direction === 'left' ? this.turnLeftAction : this.turnRightAction;
    if (!action) {
      return false;
    }
    this.activeTurnAngle = this.turnAngles[direction];
    this.pendingFinishedTurnAngle = null;
    this.finishedTurnAngle = null;
    this.transitionTo(action, ExplorerAnimState.Turn, 1);
    return true;
  }

  /** Cut a playing turn clip immediately (a move arrived during the turn). */
  cancelTurn(): void {
    this.turnLeftAction?.stop();
    this.turnRightAction?.stop();
    if (this.currentState === ExplorerAnimState.Turn) {
      this.currentState = null;
      this.currentAction = null;
    }
    this.activeTurnAngle = null;
    this.pendingFinishedTurnAngle = null;
    this.finishedTurnAngle = null;
  }

  /** Measured angle of the turn clip that finished on the latest update, reported once. */
  consumeFinishedTurnAngle(): number | null {
    const angle = this.finishedTurnAngle;
    this.finishedTurnAngle = null;
    return angle;
  }

  /** True while an event clip (pickup/hit) is playing. */
  get isPlayingEventClip(): boolean {
    return this.currentState === ExplorerAnimState.Pickup || this.currentState === ExplorerAnimState.Hit;
  }

  /**
   * GemCollected -> pickup (LoopOnce, timeScale 1). Cross-fades back to
   * idle/walk by glide speed when it finishes; walking interrupts it.
   */
  playPickup(): boolean {
    if (this.disposed || !this.pickupAction || this.currentState === ExplorerAnimState.Pickup) {
      return false;
    }
    if (this.currentState === ExplorerAnimState.Death || this.currentState === ExplorerAnimState.Victory) {
      return false;
    }
    this.pendingFinishedPickup = false;
    this.transitionTo(this.pickupAction, ExplorerAnimState.Pickup, 1);
    return true;
  }

  /**
   * LifeLost -> hit (LoopOnce). Cross-fades back to idle/walk by glide speed
   * when it finishes; walking interrupts it. Death/victory take precedence.
   */
  playHit(): boolean {
    if (this.disposed || !this.hitAction || this.currentState === ExplorerAnimState.Hit) {
      return false;
    }
    if (this.currentState === ExplorerAnimState.Death || this.currentState === ExplorerAnimState.Victory) {
      return false;
    }
    this.pendingFinishedHit = false;
    this.transitionTo(this.hitAction, ExplorerAnimState.Hit, 1);
    return true;
  }

  /** GameEnded LOST -> death (LoopOnce). Holds the last frame; nothing transitions out. */
  playDeath(): boolean {
    if (this.disposed || !this.deathAction || this.currentState === ExplorerAnimState.Death) {
      return false;
    }
    this.transitionTo(this.deathAction, ExplorerAnimState.Death, 1);
    return true;
  }

  /**
   * Full reset to standing idle at t=0 (respawn landing, or a new maze/game
   * load). Complete and safe to call twice: terminal/event clips are stopped
   * first so a looping victory can never leak into the next maze; mixer
   * bindings stay cached (uncacheRoot is dispose-only), then idle plays.
   */
  resetToIdle(): void {
    if (this.disposed) {
      return;
    }
    this.victoryAction?.stop();
    this.victoryAction?.reset();
    this.deathAction?.stop();
    this.deathAction?.reset();
    this.hitAction?.stop();
    this.hitAction?.reset();
    this.pickupAction?.stop();
    this.pickupAction?.reset();
    this.pendingFinishedPickup = false;
    this.pendingFinishedHit = false;
    this.pendingFinishedTurnAngle = null;
    this.activeTurnAngle = null;
    this.finishedTurnAngle = null;
    this.mixer.stopAllAction();
    // NOTE: uncacheRoot is deliberately NOT called here: it releases the
    // bindings behind the cached actions above, leaving their _cacheIndex
    // stale (play() then throws in _lendBinding). Actions stay valid and
    // reusable; dispose() still uncaches when the animator is discarded.
    this.currentState = null;
    this.currentAction = null;
    if (this.idleAction) {
      this.idleAction.reset();
      this.idleAction.setEffectiveWeight(1);
    }
    this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1);
    this.mixer.update(0);
  }

  /** GameEnded WON -> victory (looping on the end screen until a new game resets the animator). */
  playVictory(): boolean {
    if (this.disposed || !this.victoryAction || this.currentState === ExplorerAnimState.Victory) {
      return false;
    }
    if (this.currentState === ExplorerAnimState.Death) {
      return false;
    }
    this.transitionTo(this.victoryAction, ExplorerAnimState.Victory, 1);
    return true;
  }

  /**
   * Drive idle/walk from the measured glide speed (world units per second):
   * walk timeScale = speed / (1.4 / 1.23), clamped to 0.6-1.6.
   */
  update(delta: number, speed: number): void {
    if (this.disposed) {
      return;
    }

    if (this.currentState === ExplorerAnimState.Turn) {
      // A turn clip owns the explorer until it finishes (or the caller cuts
      // it via cancelTurn); glide speed does not interrupt it here.
      this.mixer.update(delta);
      if (this.pendingFinishedTurnAngle !== null) {
        this.finishedTurnAngle = this.pendingFinishedTurnAngle;
        this.pendingFinishedTurnAngle = null;
        this.activeTurnAngle = null;
        this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1, TURN_FINISH_FADE_SECONDS);
      }
      return;
    }

    if (
      this.currentState === ExplorerAnimState.Pickup ||
      this.currentState === ExplorerAnimState.Hit
    ) {
      if (speed >= IDLE_SPEED_THRESHOLD) {
        // Gliding: walk wins. Falling through cross-fades into walk below.
        this.pendingFinishedPickup = false;
        this.pendingFinishedHit = false;
      } else {
        this.mixer.update(delta);
        const finished =
          (this.currentState === ExplorerAnimState.Pickup && this.pendingFinishedPickup) ||
          (this.currentState === ExplorerAnimState.Hit && this.pendingFinishedHit);
        if (finished) {
          this.pendingFinishedPickup = false;
          this.pendingFinishedHit = false;
          this.transitionTo(this.idleAction, ExplorerAnimState.Idle, 1);
        }
        return;
      }
    }

    if (this.currentState === ExplorerAnimState.Death || this.currentState === ExplorerAnimState.Victory) {
      // Terminal end-screen clips: death holds its last frame (clamped),
      // victory loops. Glide speed never transitions out of either.
      this.mixer.update(delta);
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
    this.mixer.removeEventListener('finished', this.handleFinished);
    this.idleAction?.stop();
    this.walkAction?.stop();
    this.turnLeftAction?.stop();
    this.turnRightAction?.stop();
    this.pickupAction?.stop();
    this.hitAction?.stop();
    this.deathAction?.stop();
    this.victoryAction?.stop();
    this.pendingFinishedPickup = false;
    this.pendingFinishedHit = false;
    this.activeTurnAngle = null;
    this.pendingFinishedTurnAngle = null;
    this.finishedTurnAngle = null;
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

import * as THREE from 'three';

export enum GuardianAnimState {
  Idle,
  Walk,
  Turn,
  Attack,
  Roar,
}

export type GuardianTurnDirection = 'left' | 'right';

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
 * Fade from a finished turn clip back to idle. Kept at the 0.05 s cap instead
 * of a normal 0.25 s cross-fade: the caller snaps the object yaw by the
 * clip's measured hips rotation at the same moment, so blending the hips
 * back over 0.25 s would visibly wobble the already-rotated body.
 */
const TURN_FINISH_FADE_SECONDS = 0.05;
/** Attack clip playback rate (1 = real time; lowered temporarily only to capture a screenshot). */
const ATTACK_TIME_SCALE = 1;

/**
 * Net hips yaw of a turn clip, measured from its own hips quaternion track
 * (first keyframe -> last keyframe, signed about the hips parent's Y axis).
 * For anubis.glb this measures about +2.139 rad for turn_left and -2.139 rad
 * for turn_right (122.56 deg, verified in Node against the posed skeleton's
 * shoulder-to-shoulder facing) — not the assumed 90 deg. LoopOnce keeps the
 * end pose clamped, so the loop-point jump seen with LoopRepeat never shows.
 * Returns 0 when the clip or track is missing (the snap is then a no-op and
 * the caller simply continues with DampedAngle toward the heading).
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
 * Drives the Three.js SkinnedMesh animation for a single guardian.
 *
 * The backend owns all game rules. This class only reflects backend state:
 *   - idle/walk is driven by the measured glide speed from DampedValue
 *     (walk timeScale = speed / (1.4 / 1.23), clamped to 0.6-1.6)
 *   - turn clips play only in place (heading changes from rest); the caller
 *     holds the object yaw while the clip plays, then adds the measured hips
 *     angle to the yaw when the clip finishes
 *   - attack plays only on a backend LifeLost with cause ENEMY, on the
 *     guardian at enemyIndex
 *   - roar plays only on a backend GameEnded with status LOST, once per
 *     guardian (queued behind that guardian's attack when both arrive)
 *   - neither is ever inferred from positions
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
  private readonly turnLeftAction: THREE.AnimationAction | null;
  private readonly turnRightAction: THREE.AnimationAction | null;
  private readonly attackAction: THREE.AnimationAction | null;
  private readonly roarAction: THREE.AnimationAction | null;
  /** Measured net hips yaw per turn clip (radians, signed), from the clips. */
  private readonly turnAngles: Readonly<Record<GuardianTurnDirection, number>>;
  private currentState: GuardianAnimState | null = null;
  private currentAction: THREE.AnimationAction | null = null;
  private activeTurnAngle: number | null = null;
  private pendingFinishedTurnAngle: number | null = null;
  private finishedTurnAngle: number | null = null;
  private pendingFinishedAttack = false;
  private pendingFinishedRoar = false;
  /** A roar requested while attacking; played when the attack finishes. */
  private pendingRoar = false;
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

    const attackClip = animations.find((a) => a.name === 'attack');
    this.attackAction = attackClip ? this.mixer.clipAction(attackClip) : null;
    if (this.attackAction) {
      this.attackAction.loop = THREE.LoopOnce;
      this.attackAction.clampWhenFinished = true;
    }

    const roarClip = animations.find((a) => a.name === 'roar');
    this.roarAction = roarClip ? this.mixer.clipAction(roarClip) : null;
    if (this.roarAction) {
      this.roarAction.loop = THREE.LoopOnce;
      this.roarAction.clampWhenFinished = true;
    }

    this.mixer.addEventListener('finished', this.handleFinished);

    // Start in idle directly: there is no previous action to cross-fade from.
    this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1);
  }

  private readonly handleFinished = (event: {
    readonly action: THREE.AnimationAction;
    readonly direction: number;
  }): void => {
    if (
      this.currentState === GuardianAnimState.Turn &&
      (event.action === this.turnLeftAction || event.action === this.turnRightAction) &&
      this.activeTurnAngle !== null
    ) {
      // Consumed after mixer.update returns, so the fade to idle below does
      // not re-enter the mixer while it is still updating.
      this.pendingFinishedTurnAngle = this.activeTurnAngle;
    }
    if (this.currentState === GuardianAnimState.Attack && event.action === this.attackAction) {
      this.pendingFinishedAttack = true;
    }
    if (this.currentState === GuardianAnimState.Roar && event.action === this.roarAction) {
      this.pendingFinishedRoar = true;
    }
  };

  /** Current state, or null before the first transition / after dispose. */
  get state(): GuardianAnimState | null {
    return this.currentState;
  }

  /** True while a turn clip is playing (LoopOnce, clamped at its end pose). */
  get isTurning(): boolean {
    return this.currentState === GuardianAnimState.Turn;
  }

  /** Measured net hips yaw (radians, signed) that the given turn clip adds. */
  measuredTurnAngle(direction: GuardianTurnDirection): number {
    return this.turnAngles[direction];
  }

  /**
   * Start a turn clip in place. The caller holds the object yaw at the old
   * heading while it plays; when the clip finishes, consumeFinishedTurnAngle
   * yields the measured angle to add to the yaw. Returns false when there is
   * no clip for that direction or a turn is already playing.
   */
  startTurn(direction: GuardianTurnDirection): boolean {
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
    this.transitionTo(action, GuardianAnimState.Turn, 1);
    return true;
  }

  /** Cut a playing turn clip immediately (a new move arrived during the turn). */
  cancelTurn(): void {
    this.turnLeftAction?.stop();
    this.turnRightAction?.stop();
    if (this.currentState === GuardianAnimState.Turn) {
      this.currentState = null;
      this.currentAction = null;
    }
    this.activeTurnAngle = null;
    this.pendingFinishedTurnAngle = null;
    this.finishedTurnAngle = null;
  }

  /**
   * The measured angle of the turn clip that finished on the latest update,
   * or null when no turn finished. Reading it clears it (reported once).
   */
  consumeFinishedTurnAngle(): number | null {
    const angle = this.finishedTurnAngle;
    this.finishedTurnAngle = null;
    return angle;
  }

  /** True while the attack clip is playing (LoopOnce, clamped at its end pose). */
  get isAttacking(): boolean {
    return this.currentState === GuardianAnimState.Attack;
  }

  /**
   * Play the attack clip once. Only called for a backend LifeLost with
   * cause ENEMY, on the guardian at enemyIndex — never inferred here.
   * Returns false when there is no attack clip or one is already playing.
   */
  playAttack(): boolean {
    if (this.disposed || this.isAttacking || !this.attackAction) {
      return false;
    }
    this.pendingFinishedAttack = false;
    this.transitionTo(this.attackAction, GuardianAnimState.Attack, ATTACK_TIME_SCALE);
    return true;
  }

  /** Cut a playing attack clip immediately (the guardian started gliding: walk wins). */
  cancelAttack(): void {
    this.attackAction?.stop();
    if (this.currentState === GuardianAnimState.Attack) {
      this.currentState = null;
      this.currentAction = null;
    }
    this.pendingFinishedAttack = false;
    this.pendingRoar = false;
  }

  /** True while the roar clip is playing (LoopOnce, clamped at its end pose). */
  get isRoaring(): boolean {
    return this.currentState === GuardianAnimState.Roar;
  }

  /**
   * Play the roar clip once. Only called for a backend GameEnded with
   * status LOST. When this guardian is mid-attack (the final catch), the
   * roar is queued and plays right after the attack instead of cutting it.
   * Returns false when there is no roar clip or one is already playing.
   */
  playRoar(): boolean {
    if (this.disposed || !this.roarAction || this.currentState === GuardianAnimState.Roar) {
      return false;
    }
    if (this.isAttacking) {
      this.pendingRoar = true;
      return true;
    }
    this.pendingFinishedRoar = false;
    this.transitionTo(this.roarAction, GuardianAnimState.Roar, 1);
    return true;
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

    if (this.currentState === GuardianAnimState.Turn) {
      // A turn clip owns the guardian until it finishes (or the caller cuts
      // it via cancelTurn); glide speed does not interrupt it here.
      this.mixer.update(delta);
      if (this.pendingFinishedTurnAngle !== null) {
        this.finishedTurnAngle = this.pendingFinishedTurnAngle;
        this.pendingFinishedTurnAngle = null;
        this.activeTurnAngle = null;
        this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1, TURN_FINISH_FADE_SECONDS);
      }
      return;
    }

    if (this.currentState === GuardianAnimState.Roar) {
      this.mixer.update(delta);
      if (this.pendingFinishedRoar) {
        this.pendingFinishedRoar = false;
        if (speed < IDLE_SPEED_THRESHOLD) {
          this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1);
        } else {
          const timeScale = THREE.MathUtils.clamp(speed / WALK_BASE_SPEED, WALK_TIME_SCALE_MIN, WALK_TIME_SCALE_MAX);
          this.transitionTo(this.walkAction, GuardianAnimState.Walk, timeScale);
        }
      }
      return;
    }

    if (this.currentState === GuardianAnimState.Attack) {
      if (speed >= IDLE_SPEED_THRESHOLD) {
        // The guardian is gliding: walk wins over the attack clip. Falling
        // through cross-fades from the attack into walk below.
        this.pendingFinishedAttack = false;
        this.pendingRoar = false;
      } else {
        this.mixer.update(delta);
        if (this.pendingFinishedAttack) {
          this.pendingFinishedAttack = false;
          if (this.pendingRoar) {
            // Final catch: the game is lost, so roar right after the attack.
            this.pendingRoar = false;
            this.pendingFinishedRoar = false;
            this.transitionTo(this.roarAction, GuardianAnimState.Roar, 1);
          } else if (speed < IDLE_SPEED_THRESHOLD) {
            // Cross-fade back based on glide speed (idle while held at the
            // catch cell; the caller resumes the glide after this frame).
            this.transitionTo(this.idleAction, GuardianAnimState.Idle, 1);
          } else {
            const timeScale = THREE.MathUtils.clamp(speed / WALK_BASE_SPEED, WALK_TIME_SCALE_MIN, WALK_TIME_SCALE_MAX);
            this.transitionTo(this.walkAction, GuardianAnimState.Walk, timeScale);
          }
        }
        return;
      }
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
    this.mixer.removeEventListener('finished', this.handleFinished);
    this.idleAction?.stop();
    this.walkAction?.stop();
    this.turnLeftAction?.stop();
    this.turnRightAction?.stop();
    this.attackAction?.stop();
    this.pendingFinishedAttack = false;
    this.roarAction?.stop();
    this.pendingFinishedRoar = false;
    this.pendingRoar = false;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.mixer.getRoot());
    this.currentAction = null;
    this.currentState = null;
    this.activeTurnAngle = null;
    this.pendingFinishedTurnAngle = null;
    this.finishedTurnAngle = null;
  }

  private transitionTo(
    next: THREE.AnimationAction | null,
    state: GuardianAnimState,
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

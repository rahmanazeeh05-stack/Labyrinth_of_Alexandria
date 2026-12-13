/**
 * Critically damped spring ("smooth damp"). It moves a value toward a target with a soft
 * start and a soft stop and never overshoots, which is what makes a vehicle in a driving
 * game feel smooth. It keeps its own velocity, so when the target moves on before the value
 * has arrived (the next step of a held key) the motion flows on without a stop.
 */
export class DampedValue {
  value: number;
  velocity = 0;

  constructor(initial = 0) {
    this.value = initial;
  }

  /** Puts the value on the spot with no speed left over (teleport, respawn, new game). */
  snap(value: number): void {
    this.value = value;
    this.velocity = 0;
  }

  /**
   * Moves the value toward the target for one frame.
   *
   * @param target where the value should end up
   * @param smoothTime roughly the time to get there, in seconds (smaller = snappier)
   * @param deltaSeconds seconds since the last frame
   * @param maxSpeed upper limit for the speed, in units per second
   * @returns the new value
   */
  update(target: number, smoothTime: number, deltaSeconds: number, maxSpeed = Number.POSITIVE_INFINITY): number {
    if (deltaSeconds <= 0) {
      return this.value;
    }
    const time = Math.max(0.0001, smoothTime);
    const omega = 2 / time;
    const x = omega * deltaSeconds;
    const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const maxChange = maxSpeed * time;
    const change = Math.max(-maxChange, Math.min(maxChange, this.value - target));
    const reachable = this.value - change;
    const temp = (this.velocity + omega * change) * deltaSeconds;
    this.velocity = (this.velocity - omega * temp) * decay;
    let output = reachable + (change + temp) * decay;
    // Never run past the target: stop exactly on it.
    if (target - this.value > 0 === output > target) {
      output = target;
      this.velocity = 0;
    } else if (Math.abs(target - output) < 0.0005 && Math.abs(this.velocity) < 0.01) {
      output = target;
      this.velocity = 0;
    }
    this.value = output;
    return output;
  }
}

/** Shortest signed turn from one angle to another, in radians, between -PI and PI. */
export function shortestAngle(from: number, to: number): number {
  const diff = to - from;
  return Math.atan2(Math.sin(diff), Math.cos(diff));
}

/** Same spring as DampedValue, but for an angle: it always turns the short way round. */
export class DampedAngle extends DampedValue {
  /** Turns toward the target angle for one frame, see DampedValue.update. */
  override update(target: number, smoothTime: number, deltaSeconds: number, maxSpeed = Number.POSITIVE_INFINITY): number {
    return super.update(this.value + shortestAngle(this.value, target), smoothTime, deltaSeconds, maxSpeed);
  }
}

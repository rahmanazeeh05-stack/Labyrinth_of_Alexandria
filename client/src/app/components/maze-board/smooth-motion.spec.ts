import { DampedAngle, DampedValue, shortestAngle } from './smooth-motion';

describe('DampedValue', () => {
  it('arrives at the target and never passes it', () => {
    const v = new DampedValue(0);
    let max = 0;
    for (let i = 0; i < 120; i++) {
      max = Math.max(max, v.update(3, 0.15, 1 / 60));
    }
    expect(max).toBeLessThanOrEqual(3);
    expect(v.value).toBeCloseTo(3, 2);
  });

  it('starts and stops softly instead of at full speed', () => {
    const v = new DampedValue(0);
    const speeds: number[] = [];
    for (let i = 0; i < 40; i++) {
      v.update(3, 0.15, 1 / 60);
      speeds.push(Math.abs(v.velocity));
    }
    const peak = Math.max(...speeds);
    // Soft start: the first frame is slower than the top speed reached a little later.
    expect(speeds[0]).toBeLessThan(peak);
    // Soft stop: near the end it has slowed down again, well below the top speed.
    expect(speeds[speeds.length - 1]).toBeLessThan(peak);
  });

  it('keeps its speed when the target moves on (chained steps)', () => {
    const v = new DampedValue(0);
    for (let i = 0; i < 12; i++) {
      v.update(3, 0.15, 1 / 60);
    }
    const speedBefore = v.velocity;
    v.update(6, 0.15, 1 / 60);
    expect(v.velocity).toBeGreaterThan(speedBefore * 0.8);
  });

  it('snap removes any speed', () => {
    const v = new DampedValue(0);
    v.update(3, 0.15, 1 / 60);
    v.snap(10);
    expect(v.value).toBe(10);
    expect(v.velocity).toBe(0);
  });

  it('respects the speed limit', () => {
    const v = new DampedValue(0);
    for (let i = 0; i < 30; i++) {
      v.update(100, 0.15, 1 / 60, 4);
    }
    expect(Math.abs(v.velocity)).toBeLessThanOrEqual(4.01);
  });
});

describe('DampedAngle', () => {
  it('turns the short way across the +-PI seam', () => {
    const a = new DampedAngle(Math.PI - 0.1);
    a.update(-Math.PI + 0.1, 0.1, 1 / 60);
    expect(a.value).toBeGreaterThan(Math.PI - 0.1);
  });

  it('shortestAngle wraps into -PI..PI', () => {
    expect(shortestAngle(0, 3 * Math.PI / 2)).toBeCloseTo(-Math.PI / 2, 5);
  });
});

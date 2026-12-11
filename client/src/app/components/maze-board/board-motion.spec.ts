import * as THREE from 'three';
import { Mover } from './board-motion';

describe('Mover', () => {
  let mesh: THREE.Object3D;
  let mover: Mover;

  beforeEach(() => {
    mesh = new THREE.Object3D();
    mover = new Mover(mesh);
    mover.place(0, 0, 0);
  });

  it('walks to the spot and says when it arrives', () => {
    mover.start(3, 0, 200);
    expect(mover.update(100)).toBeFalse();
    expect(mesh.position.x).toBeGreaterThan(0);
    expect(mesh.position.x).toBeLessThan(3);
    expect(mover.update(150)).toBeTrue();
    expect(mesh.position.x).toBe(3);
    expect(mover.moving).toBeFalse();
  });

  it('turns the short way round', () => {
    mesh.rotation.y = Math.PI - 0.1;
    mover.start(0, 3, 100, -Math.PI + 0.1);
    mover.update(100);
    expect(Math.abs(mesh.rotation.y - (Math.PI + 0.1))).toBeLessThan(1e-9);
  });

  it('snaps to the end when a walk is interrupted by a new one', () => {
    mover.start(3, 0, 200);
    mover.update(50);
    mover.start(3, 3, 200);
    expect(mesh.position.x).toBe(3);
    expect(mesh.position.z).toBe(0);
  });

  it('places at once when the time is zero', () => {
    mover.start(6, 6, 0);
    expect(mover.moving).toBeFalse();
    expect(mesh.position.x).toBe(6);
    expect(mesh.position.z).toBe(6);
  });
});

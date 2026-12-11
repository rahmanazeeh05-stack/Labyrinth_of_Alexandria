import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CameraRig, RigTargets } from './camera-rig';

describe('CameraRig', () => {
  let camera: THREE.PerspectiveCamera;
  let controls: OrbitControls;
  let targets: RigTargets;
  let rig: CameraRig;

  beforeEach(() => {
    camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    controls = new OrbitControls(camera, document.createElement('div'));
    targets = {
      hero: new THREE.Vector3(6, 0, 6),
      heroYaw: 0,
      enemy: null,
      gem: new THREE.Vector3(12, 0, 3),
      center: new THREE.Vector3(15, 0, 15),
      span: 30,
    };
    rig = new CameraRig(camera, controls, () => targets);
    rig.smoothFollow = false;
  });

  afterEach(() => controls.dispose());

  it('third person follows the hero and keeps the distance', () => {
    rig.setMode('3rd');
    const gap = camera.position.clone().sub(controls.target);
    targets.hero.set(9, 0, 6);
    rig.update(0.016);
    expect(controls.target.x).toBeCloseTo(9, 5);
    expect(camera.position.clone().sub(controls.target).distanceTo(gap)).toBeLessThan(1e-6);
  });

  it('first person sits at eye height and looks along the facing', () => {
    rig.setMode('1st');
    targets.heroYaw = Math.PI / 2;
    rig.update(0.016);
    expect(camera.position.y).toBeCloseTo(1.65, 5);
    const dir = new THREE.Vector3();
    camera.getWorldDirection(dir);
    expect(dir.x).toBeGreaterThan(0.9);
    expect(rig.heroVisible).toBeFalse();
  });

  it('close-up skips targets that do not exist', () => {
    rig.setMode('closeup');
    rig.nextCloseUp();
    expect(rig.closeUp).toBe('gem'); // there is no enemy
    rig.nextCloseUp();
    expect(rig.closeUp).toBe('hero');
  });

  it('switching modes places the camera at once', () => {
    rig.setMode('iso');
    expect(controls.target.x).toBe(15);
    rig.setMode('3rd');
    expect(controls.target.x).toBe(6);
    expect(rig.heroVisible).toBeTrue();
  });
});

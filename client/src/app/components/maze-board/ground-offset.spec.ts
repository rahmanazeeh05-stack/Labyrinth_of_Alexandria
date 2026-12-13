import * as THREE from 'three';
import { measureAnimatedMinY } from './kom-el-shoqafa-entities';

describe('measureAnimatedMinY', () => {
  function model(rootY: number): THREE.Group {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const count = geometry.getAttribute('position').count;
    geometry.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(count * 4), 4));
    geometry.setAttribute(
      'skinWeight',
      new THREE.Float32BufferAttribute(Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)), 4),
    );
    const bone = new THREE.Bone();
    const mesh = new THREE.SkinnedMesh(geometry, new THREE.MeshBasicMaterial());
    mesh.add(bone);
    mesh.bind(new THREE.Skeleton([bone]));
    const root = new THREE.Group();
    root.add(mesh);
    root.position.y = rootY;
    return root;
  }
  // A new array each time, so the per-model cache is not what makes the test pass.
  const idle = () => [new THREE.AnimationClip('idle', 1, [])];

  it('does not depend on where the model is standing when it is measured', () => {
    expect(measureAnimatedMinY(model(0), idle())).toBeCloseTo(-0.5);
    expect(measureAnimatedMinY(model(0.115), idle())).toBeCloseTo(-0.5);
  });
});

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { stripHipsHorizontalDrift } from './explorer-animator';

interface CachedGltfTemplate {
  readonly scene: THREE.Group;
  readonly animations: readonly THREE.AnimationClip[];
}

const gltfLoader = new GLTFLoader();
const templateCache = new Map<string, Promise<CachedGltfTemplate | null>>();
/** Templates that finished loading (synchronous fast path; no procedural flash). */
const resolvedTemplates = new Map<string, CachedGltfTemplate>();

/**
 * Bounding box of the posed body at idle time 0, SkinnedMesh vertices only
 * (staff and other plain meshes are excluded). Returns null when there is
 * no idle clip or no skinned mesh, so callers can fall back to setFromObject.
 * The temporary mixer is released afterwards; the template keeps the idle
 * pose, which is also the pose each GuardianAnimator starts from.
 */
function measurePosedSkinnedBox(
  root: THREE.Group,
  animations: readonly THREE.AnimationClip[],
): THREE.Box3 | null {
  const idleClip = animations.find((a) => a.name === 'idle');
  if (!idleClip) {
    return null;
  }

  const measureMixer = new THREE.AnimationMixer(root);
  const idleAction = measureMixer.clipAction(idleClip);
  idleAction.play();
  measureMixer.setTime(0);
  root.updateMatrixWorld(true);

  const box = new THREE.Box3();
  const vertex = new THREE.Vector3();
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (!skinned.isSkinnedMesh) {
      return;
    }
    const position = skinned.geometry.getAttribute('position');
    if (!position) {
      return;
    }
    for (let i = 0; i < position.count; i++) {
      skinned.getVertexPosition(i, vertex);
      vertex.applyMatrix4(skinned.matrixWorld);
      box.expandByPoint(vertex);
    }
  });

  measureMixer.stopAllAction();
  measureMixer.uncacheRoot(measureMixer.getRoot());
  return box.isEmpty() ? null : box;
}

/**
 * Lowest SkinnedMesh Y over sampled frames of the named locomotion clips
 * (idle/walk), in the mesh's current (already scaled) space. The static
 * idle pose used for load grounding sits higher than the walk cycle's foot
 * strike, so grounding from idle alone lets boots sink below the floor;
 * the caller instead places the group at floorTopY - this measured minY.
 * Returns 0 when no named clip or skinned mesh is found (fallback models).
 */
export function measureAnimatedMinY(
  root: THREE.Group,
  animations: readonly THREE.AnimationClip[],
  clipNames: readonly string[] = ['idle', 'walk'],
  samplesPerClip = 12,
): number {
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  root.traverse((obj) => {
    const skinned = obj as THREE.SkinnedMesh;
    if (skinned.isSkinnedMesh) {
      skinnedMeshes.push(skinned);
    }
  });
  if (skinnedMeshes.length === 0) {
    return 0;
  }

  const measureMixer = new THREE.AnimationMixer(root);
  const vertex = new THREE.Vector3();
  let minY = Number.POSITIVE_INFINITY;
  for (const clipName of clipNames) {
    const clip = animations.find((a) => a.name === clipName);
    if (!clip) {
      continue;
    }
    const action = measureMixer.clipAction(clip);
    action.loop = THREE.LoopRepeat;
    action.play();
    for (let s = 0; s < samplesPerClip; s++) {
      measureMixer.setTime((clip.duration * s) / samplesPerClip);
      root.updateMatrixWorld(true);
      for (const skinned of skinnedMeshes) {
        const position = skinned.geometry.getAttribute('position');
        if (!position) {
          continue;
        }
        for (let i = 0; i < position.count; i++) {
          skinned.getVertexPosition(i, vertex);
          vertex.applyMatrix4(skinned.matrixWorld);
          if (vertex.y < minY) {
            minY = vertex.y;
          }
        }
      }
    }
    action.stop();
  }
  measureMixer.stopAllAction();
  measureMixer.uncacheRoot(measureMixer.getRoot());
  return Number.isFinite(minY) ? minY : 0;
}

function loadNormalizedGltf(
  url: string,
  targetHeight: number,
  stripDriftClips: readonly string[] = [],
): Promise<CachedGltfTemplate | null> {
  const cached = templateCache.get(url);
  if (cached) {
    return cached;
  }
  const promise = new Promise<CachedGltfTemplate | null>((resolve) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const root = gltf.scene;
        // Strip horizontal root drift from the named clips once, on the
        // cached template, before any mixer binds them (hit/death fall ~1 m).
        for (const clipName of stripDriftClips) {
          const clip = gltf.animations.find((a) => a.name === clipName);
          if (clip) {
            stripHipsHorizontalDrift(clip);
          }
        }
        // Measure height in the posed idle (time 0), over SkinnedMesh parts
        // only. The bind pose is a T-pose with a sideways staff, so the old
        // setFromObject(root) measured arms-out/staff bounds (Y = 1.900),
        // not the standing body (idle Y = 1.878 for anubis.glb).
        // getVertexPosition applies skinning, unlike geometry bounding boxes.
        const posedBox = measurePosedSkinnedBox(root, gltf.animations);
        const box = posedBox ?? new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const scale = size.y > 0 ? targetHeight / size.y : 1;
        root.scale.setScalar(scale);

        // Ground min.y = 0 and center X/Z, using the same posed box.
        const center = new THREE.Vector3();
        box.getCenter(center);
        root.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

        root.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
          }
        });

        const wrapper = new THREE.Group();
        wrapper.add(root);
        const template: CachedGltfTemplate = { scene: wrapper, animations: gltf.animations };
        resolvedTemplates.set(url, template);
        resolve(template);
      },
      undefined,
      () => resolve(null),
    );
  });
  templateCache.set(url, promise);
  return promise;
}

function attachGltfWithFallback(
  url: string,
  targetHeight: number,
  fallbackBuilder: () => THREE.Group,
  onMixerReady?: (mesh: THREE.Group, animations: readonly THREE.AnimationClip[]) => void,
  stripDriftClips: readonly string[] = [],
): THREE.Group {
  const container = new THREE.Group();
  const ready = resolvedTemplates.get(url);
  if (ready) {
    const cloned = cloneSkeleton(ready.scene) as THREE.Group;
    container.add(cloned);
    if (ready.animations.length > 0 && onMixerReady) {
      // Do NOT autoplay animations[0] here. Each guardian gets its own
      // AnimationMixer via GuardianAnimator, which picks clips by name.
      onMixerReady(container, ready.animations);
    }
    return container;
  }

  // Hide-until-loaded: no procedural stand-in while the GLB resolves; the
  // fallback builds only if the load fails, so it never flashes on screen.
  void loadNormalizedGltf(url, targetHeight, stripDriftClips).then((template) => {
    if (!template) {
      container.add(fallbackBuilder());
      return;
    }
    const cloned = cloneSkeleton(template.scene) as THREE.Group;
    container.add(cloned);

    if (template.animations.length > 0 && onMixerReady) {
      onMixerReady(container, template.animations);
    }
  });

  return container;
}

export function createHeroModel(
  onMixerReady?: (mesh: THREE.Group, animations: readonly THREE.AnimationClip[]) => void,
): THREE.Group {
  // Scaled to 1.7 m from the posed idle (time 0) SkinnedMesh box, the same
  // measurement as the guardians. hit/death get their root drift stripped.
  return attachGltfWithFallback('/models/explorer.glb', 1.7, buildHumanExplorer, onMixerReady, ['hit', 'death']);
}

export function createGuardianModel(onMixerReady?: (mesh: THREE.Group, animations: readonly THREE.AnimationClip[]) => void): THREE.Group {
  return attachGltfWithFallback('/models/anubis.glb', 1.9, buildAnubisGuardian, onMixerReady);
}

/** Preloads + normalizes both character GLBs (fire-and-forget during loading/start). */
export function preloadCharacterGlbs(): Promise<void> {
  return Promise.all([
    loadNormalizedGltf('/models/explorer.glb', 1.7, ['hit', 'death']),
    loadNormalizedGltf('/models/anubis.glb', 1.9),
  ]).then(() => undefined);
}

export function createGemModel(onMixerReady?: (mixer: THREE.AnimationMixer) => void): THREE.Group {
  void onMixerReady;
  return buildCarnelianScarab();
}

export interface LanternParts {
  /** Handle rig welded to the fist/belt anchor (bar + ring). Origin = grip centre. */
  readonly grip: THREE.Group;
  /** Hanging body on a hinge below the grip; pendulum swing applies here only. */
  readonly body: THREE.Group;
  readonly light: THREE.PointLight;
  readonly spot: THREE.SpotLight;
  readonly flame: THREE.Mesh;
  readonly glassMaterial: THREE.MeshStandardMaterial;
}

/**
 * Procedural hand lantern: a grip (bail bar + ring) she holds, and a body
 * (stem, cap, glass, flame, base, lights) hanging from it on a hinge.
 */
export function buildLantern(): LanternParts {
  const grip = new THREE.Group();
  const body = new THREE.Group();
  grip.add(body);
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.85, roughness: 0.3 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffc37a,
    emissive: 0xcc7722,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.32,
    roughness: 0.4,
    metalness: 0,
  });

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.007, 8, 20), goldMat);
  handle.position.y = -0.02;
  grip.add(handle);

  // Horizontal bail bar through the fist: the curled fingers close over it
  // and the body hangs below (+Y is up, the grip origin is the grip centre).
  const bail = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.11, 8), goldMat);
  bail.rotation.z = Math.PI / 2;
  bail.position.y = 0.005;
  grip.add(bail);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.03, 8), goldMat);
  stem.name = 'lanternBodyPart';
  stem.position.y = -0.07;
  body.add(stem);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.048, 0.028, 14), goldMat);
  cap.name = 'lanternBodyPart';
  cap.position.y = -0.095;
  body.add(cap);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.044, 0.085, 14), glassMat);
  glass.name = 'lanternBodyPart';
  glass.position.y = -0.145;
  body.add(glass);

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffb45e }),
  );
  flame.scale.set(1, 1.5, 1);
  flame.position.y = -0.145;
  body.add(flame);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.022, 14), goldMat);
  base.name = 'lanternBodyPart';
  base.position.y = -0.198;
  body.add(base);

  const light = new THREE.PointLight(0xffb36b, 2, 18, 2);
  light.position.y = -0.145;
  body.add(light);

  const spot = new THREE.SpotLight(0xffb36b, 0, 13, 0.62, 0.55, 1.4);
  spot.position.y = -0.145;
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -0.25, 4);
  body.add(spotTarget);
  spot.target = spotTarget;
  body.add(spot);

  return { grip, body, light, spot, flame, glassMaterial: glassMat };
}

export interface LeftArmBones {
  readonly arm: THREE.Object3D;
  readonly foreArm: THREE.Object3D;
  readonly hand: THREE.Object3D;
  /** Finger joint bones of the left hand (index/middle/ring/pinky/thumb chains). */
  readonly fingers: THREE.Object3D[];
}

/** Finds the left arm chain and finger bones by their Mixamo names. */
export function getLeftArmBones(container: THREE.Group): LeftArmBones | null {
  const byName = new Map<string, THREE.Object3D>();
  container.traverse((obj) => {
    byName.set(obj.name, obj);
  });
  const arm = byName.get('mixamorigLeftArm');
  const foreArm = byName.get('mixamorigLeftForeArm');
  const hand = byName.get('mixamorigLeftHand');
  if (!arm || !foreArm || !hand) {
    return null;
  }
  const fingers = [...byName.entries()]
    .filter(([name]) => name.startsWith('mixamorigLeftHand') && name !== 'mixamorigLeftHand' && !name.endsWith('End'))
    .map(([, obj]) => obj);
  return { arm, foreArm, hand, fingers };
}

export function buildHumanExplorer(): THREE.Group {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a67d, roughness: 0.68 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b1d12, roughness: 0.85 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x9c825e, roughness: 0.88 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd6cab8, roughness: 0.9 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: 0x544330, roughness: 0.9 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x382415, roughness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc99a45,
    metalness: 0.82,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xffd28a,
    emissive: 0xd9822b,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });

  // Boots, calves, knees, and thighs
  for (const sx of [-0.105, 0.105]) {
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.035, 0.23), leatherMat);
    sole.position.set(sx, 0.018, 0.035);
    group.add(sole);

    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.18, 14), leatherMat);
    boot.position.set(sx, 0.12, 0);
    boot.castShadow = true;
    group.add(boot);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.28, 14), trouserMat);
    calf.position.set(sx, 0.34, 0);
    calf.castShadow = true;
    group.add(calf);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.068, 0.3, 14), trouserMat);
    thigh.position.set(sx, 0.6, 0);
    thigh.castShadow = true;
    group.add(thigh);
  }

  // Pelvis + Tailored Field Jacket + Inner Shirt + Collar
  const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.16, 16), trouserMat);
  hips.scale.set(1.12, 1, 0.72);
  hips.position.y = 0.76;
  group.add(hips);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.17, 0.52, 18), jacketMat);
  torso.scale.set(1.16, 1, 0.74);
  torso.position.y = 1.04;
  torso.castShadow = true;
  group.add(torso);

  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.06), shirtMat);
  shirt.position.set(0, 1.15, 0.13);
  group.add(shirt);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 18), leatherMat);
  belt.scale.set(1.16, 1, 0.76);
  belt.position.y = 0.82;
  group.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.055, 0.03), brassMat);
  buckle.position.set(0, 0.82, 0.145);
  group.add(buckle);

  // Diagonal bandolier strap + canvas/leather satchel
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.62, 0.28), leatherMat);
  strap.position.set(0, 1.04, 0);
  strap.rotation.z = -0.58;
  group.add(strap);

  const satchel = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.22, 0.2), leatherMat);
  satchel.position.set(-0.23, 0.82, -0.02);
  satchel.rotation.z = 0.12;
  satchel.castShadow = true;
  group.add(satchel);

  // Left Shoulder + Upper/Lower Arm + Hand
  const leftShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), jacketMat);
  leftShoulder.position.set(-0.24, 1.24, 0);
  group.add(leftShoulder);

  const leftUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.26, 12), jacketMat);
  leftUpper.position.set(-0.26, 1.1, 0);
  leftUpper.rotation.z = 0.12;
  leftUpper.castShadow = true;
  group.add(leftUpper);

  const leftFore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.24, 12), jacketMat);
  leftFore.position.set(-0.29, 0.87, 0.04);
  leftFore.rotation.x = -0.22;
  leftFore.castShadow = true;
  group.add(leftFore);

  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), skinMat);
  leftHand.position.set(-0.29, 0.74, 0.08);
  group.add(leftHand);

  // Right Shoulder + Articulated Arm Holding Brass Oil-Lamp
  const rightShoulder = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), jacketMat);
  rightShoulder.position.set(0.24, 1.24, 0);
  group.add(rightShoulder);

  const rightUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.26, 12), jacketMat);
  rightUpper.position.set(0.26, 1.12, 0.06);
  rightUpper.rotation.x = -0.45;
  rightUpper.castShadow = true;
  group.add(rightUpper);

  const rightFore = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.25, 12), jacketMat);
  rightFore.position.set(0.26, 0.99, 0.22);
  rightFore.rotation.x = -1.05;
  rightFore.castShadow = true;
  group.add(rightFore);

  const rightHand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 12), skinMat);
  rightHand.position.set(0.26, 0.93, 0.34);
  group.add(rightHand);

  // Brass Oil-Lamp
  const lampBail = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 16, Math.PI), brassMat);
  lampBail.position.set(0.26, 0.88, 0.36);
  group.add(lampBail);

  const lampCap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.068, 0.045, 14), brassMat);
  lampCap.position.set(0.26, 0.85, 0.36);
  group.add(lampCap);

  const lampGlass = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.054, 0.11, 14), glassMat);
  lampGlass.position.set(0.26, 0.77, 0.36);
  group.add(lampGlass);

  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.04, 14), brassMat);
  lampBase.position.set(0.26, 0.7, 0.36);
  group.add(lampBase);

  // Neck, Sculpted Head, Facial Features & Explorer Fedora
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.064, 0.11, 12), skinMat);
  neck.position.y = 1.33;
  group.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.138, 18, 18), skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.position.y = 1.46;
  head.castShadow = true;
  group.add(head);

  const jaw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.075, 0.09, 14), skinMat);
  jaw.position.set(0, 1.39, 0.02);
  group.add(jaw);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.065, 6), skinMat);
  nose.rotation.x = Math.PI / 2.2;
  nose.position.set(0, 1.45, 0.14);
  group.add(nose);

  for (const sx of [-0.048, 0.048]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), hairMat);
    eye.position.set(sx, 1.48, 0.122);
    group.add(eye);
  }

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.136, 14, 14), hairMat);
  hairBack.position.set(0, 1.47, -0.025);
  group.add(hairBack);

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.265, 0.026, 22), jacketMat);
  brim.position.y = 1.545;
  brim.castShadow = true;
  group.add(brim);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.146, 0.15, 0.032, 20), leatherMat);
  hatBand.position.y = 1.57;
  group.add(hatBand);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.118, 0.146, 0.11, 20), jacketMat);
  crown.position.y = 1.62;
  crown.castShadow = true;
  group.add(crown);

  return group;
}

export function buildAnubisGuardian(): THREE.Group {
  const group = new THREE.Group();

  const obsidianMat = new THREE.MeshStandardMaterial({
    color: 0x1b1a19,
    roughness: 0.45,
    metalness: 0.32,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xc9a246,
    metalness: 0.82,
    roughness: 0.26,
  });
  const kiltMat = new THREE.MeshStandardMaterial({
    color: 0x242119,
    roughness: 0.84,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });

  // Sculpted muscular legs + gold shin bands + knee guards
  for (const sx of [-0.11, 0.11]) {
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.22), obsidianMat);
    foot.position.set(sx, 0.03, 0.04);
    group.add(foot);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.048, 0.34, 14), obsidianMat);
    calf.position.set(sx, 0.22, 0);
    calf.castShadow = true;
    group.add(calf);

    const shinBand = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.015, 8, 16), goldMat);
    shinBand.rotation.x = Math.PI / 2;
    shinBand.position.set(sx, 0.36, 0);
    group.add(shinBand);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.066, 0.34, 14), obsidianMat);
    thigh.position.set(sx, 0.54, 0);
    thigh.castShadow = true;
    group.add(thigh);
  }

  // Pleated Shendyt Kilt + Central Gold Apron Tab
  const kilt = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.25, 0.44, 18), kiltMat);
  kilt.position.y = 0.72;
  kilt.castShadow = true;
  group.add(kilt);

  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.04), goldMat);
  apron.position.set(0, 0.71, 0.19);
  apron.rotation.x = -0.18;
  group.add(apron);

  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.028, 10, 22), goldMat);
  belt.rotation.x = Math.PI / 2;
  belt.position.y = 0.93;
  group.add(belt);

  // V-tapered Chest + Layered Gold Usekh Pectoral Collar
  const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.155, 0.22, 16), obsidianMat);
  waist.scale.set(1.1, 1, 0.74);
  waist.position.y = 1.04;
  group.add(waist);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.175, 0.34, 18), obsidianMat);
  chest.scale.set(1.15, 1, 0.78);
  chest.position.y = 1.3;
  chest.castShadow = true;
  group.add(chest);

  const collarOuter = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.032, 10, 22), goldMat);
  collarOuter.rotation.x = Math.PI / 2;
  collarOuter.position.y = 1.45;
  group.add(collarOuter);

  const collarInner = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.024, 10, 20), goldMat);
  collarInner.rotation.x = Math.PI / 2;
  collarInner.position.y = 1.49;
  group.add(collarInner);

  // Sculpted Shoulders, Armlets, Forearms & Clawed Hands
  for (const sx of [-1, 1]) {
    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 12), obsidianMat);
    deltoid.position.set(sx * 0.27, 1.4, 0);
    group.add(deltoid);

    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.05, 0.28, 12), obsidianMat);
    upperArm.position.set(sx * 0.3, 1.24, 0.02);
    upperArm.rotation.z = sx * 0.16;
    upperArm.castShadow = true;
    group.add(upperArm);

    const armlet = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 8, 14), goldMat);
    armlet.rotation.x = Math.PI / 2;
    armlet.position.set(sx * 0.3, 1.28, 0.02);
    group.add(armlet);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.036, 0.28, 12), obsidianMat);
    foreArm.position.set(sx * 0.33, 1.0, 0.08);
    foreArm.rotation.x = -0.32;
    foreArm.castShadow = true;
    group.add(foreArm);
  }

  // Sculpted Jackal Head, Tapered Snout, Tall Ears, and Glowing Eyes
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.095, 0.14, 14), obsidianMat);
  neck.position.y = 1.52;
  group.add(neck);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 18), obsidianMat);
  cranium.scale.set(0.9, 1.05, 1.1);
  cranium.position.y = 1.64;
  cranium.castShadow = true;
  group.add(cranium);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.072, 0.24, 12), obsidianMat);
  snout.rotation.x = Math.PI / 2;
  snout.position.set(0, 1.6, 0.16);
  snout.castShadow = true;
  group.add(snout);

  for (const sx of [-0.078, 0.078]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.32, 8), obsidianMat);
    ear.position.set(sx, 1.88, -0.02);
    ear.rotation.z = -sx * 0.8;
    ear.castShadow = true;
    group.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    eye.position.set(sx * 0.82, 1.66, 0.12);
    group.add(eye);
  }

  return group;
}

export function buildCarnelianScarab(): THREE.Group {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xd4a644,
    metalness: 0.84,
    roughness: 0.22,
  });
  const carnelianMat = new THREE.MeshStandardMaterial({
    color: 0xa82814,
    emissive: 0x450d04,
    emissiveIntensity: 0.32,
    roughness: 0.16,
    metalness: 0.08,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x8d7654,
    roughness: 0.94,
  });

  // Carved limestone pedestal
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.16, 20), stoneMat);
  pedestal.position.y = 0.08;
  pedestal.receiveShadow = true;
  group.add(pedestal);

  // Ornate Carnelian Scarab Medallion (from gem.webp)
  const amulet = new THREE.Group();
  amulet.position.y = 0.72;

  const frame = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.036, 14, 30), goldMat);
  frame.scale.set(0.84, 1.16, 1);
  amulet.add(frame);

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.19, 18, 18), carnelianMat);
  body.scale.set(0.82, 1.1, 0.5);
  amulet.add(body);

  const seam = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.28, 0.22), goldMat);
  seam.position.set(0, -0.02, 0.01);
  amulet.add(seam);

  const scarabHead = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), carnelianMat);
  scarabHead.position.set(0, 0.21, 0.02);
  scarabHead.scale.set(1, 0.78, 0.58);
  amulet.add(scarabHead);

  // 6 flanking cabochon carnelian stones around the bezel (matching gem.webp)
  const cabGeo = new THREE.SphereGeometry(0.048, 10, 10);
  for (const sx of [-0.21, 0.21]) {
    for (const sy of [-0.14, 0.02, 0.16]) {
      const cab = new THREE.Mesh(cabGeo, carnelianMat);
      cab.scale.set(0.85, 1.15, 0.55);
      cab.position.set(sx, sy, 0.01);
      amulet.add(cab);
    }
  }

  group.add(amulet);
  return group;
}

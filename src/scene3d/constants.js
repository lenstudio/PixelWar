import * as THREE from 'three';
import {
  FRONT_STANDS as FOREST_STANDS,
  FIELD_ROWS as VOXEL_ROWS,
  WeatherKind,
} from '../constants.js';
import { COMMANDERS } from '../commanders.js';

export const COMMANDER_BY_ID = new Map(COMMANDERS.map((c) => [c.id, c]));

export const ROOFTOP_SPECTATOR_GESTURES = {
  barton: (rig, lift, beat) => { // Tap the hammer against his raised shield.
    rig.leftArm.rotation.x -= 0.7 * lift;
    rig.rightArm.rotation.z += 0.95 * lift;
    rig.rightArm.rotation.x -= (0.7 + 0.35 * Math.sin(beat * 5)) * lift;
  },
  clara: (rig, lift) => {
    rig.rightArm.rotation.x -= 1.5 * lift;
    rig.leftArm.rotation.z -= 0.75 * lift;
    rig.headGroup.rotation.x += 0.23 * lift;
  },
  hawke: (rig, lift, beat) => { // Inspect the fortifications, then take a few practice swings.
    rig.headGroup.rotation.y += 0.48 * Math.sin(beat);
    rig.headGroup.rotation.x += 0.36 * lift;
    rig.rightArm.rotation.x -= (0.5 + 0.32 * Math.cos(beat * 7)) * lift;
  },
  grom: (rig, lift) => {
    rig.headGroup.rotation.x += 0.68 * (1 - lift);
    rig.root.rotation.x += 0.17 * (1 - lift);
    rig.rightArm.rotation.z -= 0.46 * lift;
  },
  robin: (rig, lift) => {
    rig.leftArm.rotation.x -= 1.42 * lift;
    rig.rightArm.rotation.x -= 1.02 * lift;
    rig.rightArm.rotation.z += 0.66 * lift;
  },
  ignis: (rig, lift, beat) => {
    rig.rightArm.rotation.x -= (1.2 + 0.35 * Math.sin(beat * 7)) * lift;
    rig.floatingFx.position.y += 0.95 * lift;
    rig.floatingFx.rotation.y += 2.5 * lift;
  },
  elsa: (rig, lift, beat) => {
    rig.rightArm.rotation.z += 0.45 * lift;
    rig.headGroup.rotation.z = -0.19 * lift;
    rig.floatingFx.position.y += 0.38 * (1 + Math.sin(beat * 2));
    rig.floatingFx.rotation.z = -0.41 * lift;
  },
  vick: (rig, lift, beat) => { // Hold up his flask and shake it.
    rig.rightArm.rotation.x -= 1.48 * lift;
    rig.rightArm.rotation.z -= 0.28 * Math.sin(beat * 10) * lift;
    rig.headGroup.rotation.y += 0.45 * lift;
  },
  lance: (rig, lift) => {
    rig.rightArm.rotation.x -= 1.42 * lift;
    rig.root.rotation.x -= 0.15 * lift;
  },
  kahn: (rig, lift, beat) => {
    rig.rightArm.rotation.z -= (0.65 + 0.5 * Math.sin(beat * 5)) * lift;
    rig.rightArm.rotation.x -= 1.1 * lift;
  },
  leah: (rig, lift) => {
    rig.leftArm.rotation.set(-1.55 * lift, 0, -0.78 * lift);
    rig.rightArm.rotation.set(-1.55 * lift, 0, 0.78 * lift);
    rig.bodyRoot.position.y += 0.3 * lift;
  },
  temur: (rig, lift, beat) => {
    rig.root.rotation.y += 0.5 * Math.sin(beat);
    rig.rightArm.rotation.x -= 1.25 * lift;
    rig.cape.rotation.x += 0.42 * lift;
  },
  tesla: (rig, lift, beat) => {
    rig.rightArm.rotation.x -= 1.89 * lift;
    rig.rightArm.rotation.z -= 0.16 * Math.sin(beat * 12) * lift;
    rig.floatingFx.position.y += 1.05 * lift;
  },
  draco: (rig, lift) => {
    rig.bodyRoot.position.y += 0.53 * lift;
    rig.leftWing.rotation.y -= 0.55 * lift;
    rig.rightWing.rotation.y += 0.55 * lift;
    rig.headGroup.rotation.x += 0.2 * lift;
  },
  freya: (rig, lift, beat) => {
    rig.leftWing.rotation.y -= 0.35 * lift;
    rig.rightWing.rotation.y += 0.35 * lift;
    rig.leftArm.rotation.z -= (0.85 + 0.42 * Math.sin(beat * 7)) * lift;
    rig.leftArm.rotation.x -= 1.05 * lift;
  },
  merlin: (rig, lift, beat) => {
    rig.headGroup.rotation.x -= 0.42 * lift;
    rig.floatingFx.position.y += 1.1 * lift;
    rig.floatingFx.rotation.x = 0.65 * Math.sin(beat);
  },
  ug: (rig, lift, beat) => {
    rig.rightArm.rotation.x -= (1.3 + 0.5 * Math.cos(beat * 5)) * lift;
    rig.bodyRoot.position.y += 0.28 * lift * Math.abs(Math.sin(beat * 5));
  },
  jack: (rig, lift, beat) => {
    rig.rightArm.rotation.x -= 1.5 * lift;
    rig.floatingFx.position.y += 1.22 * lift;
    rig.floatingFx.rotation.x = beat * 3;
  },
  zero: (rig, lift, beat) => {
    rig.leftArm.rotation.x -= 1.28 * lift;
    rig.rightArm.rotation.x -= 1.28 * lift;
    rig.headGroup.rotation.y += 0.66 * Math.sin(beat);
    rig.floatingFx.rotation.y = -2 * beat;
  },
  ares: (rig, lift, beat) => {
    rig.leftArm.rotation.x -= 2 * lift;
    rig.rightArm.rotation.x -= 2 * lift;
    rig.leftArm.rotation.z -= 0.46 * lift;
    rig.rightArm.rotation.z += 0.46 * lift;
    rig.bodyRoot.position.y += 0.35 * lift * Math.abs(Math.sin(beat * 4));
  },
  brokk: (rig, lift, beat) => {
    rig.leftArm.rotation.x -= (1.14 + 0.25 * Math.sin(beat * 6)) * lift;
    rig.rightArm.rotation.z -= 0.48 * lift;
    rig.root.rotation.x += 0.12 * lift;
  },
  huoqu: (rig, lift, beat) => {
    rig.rightArm.rotation.x -= 1.72 * lift;
    rig.rightArm.rotation.z -= 0.6 * Math.sin(beat) * lift;
    rig.root.rotation.y += 0.25 * lift;
  },
  liguang: (rig, lift) => {
    rig.leftArm.rotation.x -= 0.86 * lift;
    rig.rightArm.rotation.x -= 0.69 * lift;
    rig.headGroup.rotation.x += 0.44 * lift;
    rig.root.rotation.x += 0.27 * lift;
  },
  gabriel: (rig, lift) => {
    rig.leftArm.rotation.x -= 1.06 * lift;
    rig.rightArm.rotation.x -= 1.76 * lift;
    rig.floatingFx.position.y += 0.72 * lift;
    rig.floatingFx.rotation.z = 0.72 * lift;
  },
};

export const TERRAIN_HALF_Z = VOXEL_ROWS * 0.5; // 9.5
export const TERRAIN_BASE_Y = 3.5;
export const VOXEL_STEP_Y = 0.5; // Crisp half-slab Minecraft vertical stepping
export const TERRAIN_RISE_START = 0.22;
export const CASTLE_RISE_START = 1.52;
export const COMMANDER_WALK_START = 2.9;
export const BATTLEFIELD_INTRO_DURATION = 4.15;
export const UNIT_POOL_LIMIT = 12; // Per side and appearance
export const CROWD_THROW_POSE_TIME = 0.42;
export const SCREEN_WEATHER = {
  [WeatherKind.Clear]: '晴朗',
  [WeatherKind.Rain]: '阵雨',
  [WeatherKind.Storm]: '雷暴',
  [WeatherKind.MeteorShower]: '陨石雨',
  [WeatherKind.Snow]: '大雪',
  [WeatherKind.Tornado]: '龙卷风',
  [WeatherKind.Dragon]: '巨龙来袭',
  [WeatherKind.Earthquake]: '地动山摇',
};
export const SCOREBOARD_WIDTH = 32;
export const SCOREBOARD_HEIGHT = 16;
export const SCOREBOARD_FONT = '"LocalNotoSansSC", "LocalNotoSansSCHud", sans-serif';
export const FOREST_SIGN = { x: 0, yOffset: 8.1, z: -43.03, rotY: Math.PI };
export const FOREST_CAMERA_X = 14.6;
export const MOAT_HALF_WIDTH = 55;
export const MOAT_BANK_Z = 16.6;
export const FOREST_POND = { x: 21, z: 27, width: 12, depth: 10 };
export const FOREST_CLEARINGS = [
  ...[-1, 1].flatMap(side => [[side * FOREST_STANDS.x, 19, 9, 6], [side * FOREST_CAMERA_X, 18, 5.5, 4]]),
  [-7, 29, 8, 10], [6, 31, 7, 12], [FOREST_POND.x - 2, 31, 9, 13],
];

export function inForestClearing(x, z, margin = 0) {
  return FOREST_CLEARINGS.some(([cx, cz, width, depth]) =>
    Math.abs(x - cx) < width + margin && Math.abs(z - cz) < depth + margin);
}

export const CAMERA_PRESETS = {
  overview: { pos: new THREE.Vector3(0, 35, 87), target: new THREE.Vector3(0, 18, 0) },
  left: { pos: new THREE.Vector3(-58, 22, 26), target: new THREE.Vector3(14, 14.8, 0) },
  right: { pos: new THREE.Vector3(58, 22, 26), target: new THREE.Vector3(-14, 14.8, 0) },
  cinematic: { pos: new THREE.Vector3(0, 17.5, 46), target: new THREE.Vector3(0, 16.5, 0) },
  smart: { pos: new THREE.Vector3(0, 35, 86), target: new THREE.Vector3(0, 18, 0) },
  scoreboard: { pos: new THREE.Vector3(0, 38.5, 16), target: new THREE.Vector3(0, 33.5, -31) },
};

export const SMART_SHOT_HOLD = 6;
export const SMART_SHOT_REST = 2.5;
export const SMART_AXES = ['x', 'y', 'z'];
export const SMART_ORBIT_SPEED = new THREE.Vector3(0.18, 6, 5.5);
export const SMART_LOOK_SPEED = new THREE.Vector3(8, 4, 4);
export const SMART_VIEWS = [
  { duration: 7, angle: 0, radius: 86, height: 35, look: 0 },
  { duration: 12, angle: -0.9, radius: 53, height: 29, look: 9 },
  { duration: 19, angle: -0.9, endAngle: 0.9, radius: 54, height: 28, look: 9, endLook: -9 },
  { duration: 12, angle: 0.9, radius: 53, height: 29, look: -9 },
  { duration: 43, angle: 0.9, endAngle: Math.PI * 2 - 0.9, radius: 57, height: 25, look: -9, endLook: 9 },
];

// Critically damped motion preserves velocity when a new shot is selected.
export function smoothCameraVector(current, target, velocity, dt, smoothTime, maxSpeed) {
  const omega = 2 / smoothTime;
  const decay = Math.exp(-omega * dt);
  for (const axis of SMART_AXES) {
    const maxChange = maxSpeed[axis] * smoothTime;
    const change = THREE.MathUtils.clamp(current[axis] - target[axis], -maxChange, maxChange);
    const workingTarget = current[axis] - change;
    const temp = (velocity[axis] + omega * change) * dt;
    velocity[axis] = (velocity[axis] - omega * temp) * decay;
    current[axis] = workingTarget + (change + temp) * decay;
  }
}

// ---------------------------------------------------------------------------
// Procedural 16x16 Minecraft Pixel-Art Texture Generator
// ---------------------------------------------------------------------------

export function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createPixelTexture(size, painter, { repeatX = 1, repeatY = 1 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  painter(ctx, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  // Preserve square pixels up close, prefilter distant paving and foliage.
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}



export function quantizeColumnY(s, rawWorldY) {
  return Math.round(rawWorldY / VOXEL_STEP_Y) * VOXEL_STEP_Y;
}

export function getOutsideGroundY(s, wx, wz) {
  const baseY = s.sceneryGroup.position.y;
  if (s.viewDistance === 'low') {
    const onScreenPlinth = Math.abs(wx) <= 18 && wz <= -13.3 && wz >= -25.3;
    return baseY + (onScreenPlinth ? 2 : 0);
  }
  const onCourtyard = wz <= -10 && wz >= -37 && Math.abs(wx) <= 63;
  return baseY + (onCourtyard ? 2 : 0);
}

export function standGroundOffset(s) {
  if (s.viewDistance !== 'high') {
    return s.sceneryGroup.position.y - (FOREST_STANDS.nominalGroundY + FOREST_STANDS.firstStep);
  }
  return s.sceneryGroup.position.y + 2 - FOREST_STANDS.nominalGroundY;
}

export function batchSceneryBoxes(s, roots, targetGroup = this.sceneryGroup) {
  s.sceneryGroup.updateMatrixWorld(true);
  const inverse = new THREE.Matrix4().copy(targetGroup.matrixWorld).invert();
  const animated = new Set(s.sceneryFlags.map((flag) => flag.mesh));
  const batches = new Map();
  for (const root of roots) {
    root.traverse((mesh) => {
      if (!mesh.isMesh || mesh.isInstancedMesh || mesh.geometry?.type !== 'BoxGeometry' ||
        animated.has(mesh) || !mesh.visible || mesh.material.transparent || Array.isArray(mesh.material)) return;
      const key = `${mesh.material.id}:${mesh.castShadow}:${mesh.receiveShadow}`;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(mesh);
    });
  }
  const scale = new THREE.Vector3();
  const matrix = new THREE.Matrix4();
  for (const meshes of batches.values()) {
    if (meshes.length < 3) continue;
    const first = meshes[0];
    const inst = new THREE.InstancedMesh(s._voxelBoxGeo, first.material, meshes.length);
    inst.castShadow = first.castShadow;
    inst.receiveShadow = first.receiveShadow;
    for (let i = 0; i < meshes.length; i++) {
      const mesh = meshes[i];
      const { width, height, depth } = mesh.geometry.parameters;
      scale.set(width, height, depth);
      matrix.multiplyMatrices(inverse, mesh.matrixWorld).scale(scale);
      inst.setMatrixAt(i, matrix);
      mesh.removeFromParent();
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    targetGroup.add(inst);
  }
}

export function disposeInstancedMeshes(root) {
  root?.traverse?.((mesh) => {
    if (mesh.isInstancedMesh) mesh.dispose();
  });
}

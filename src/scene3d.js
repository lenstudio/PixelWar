import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  GAME_WIDTH,
  FRONT_STANDS as FOREST_STANDS,
  AIRDROP_RADIUS,
  AIRDROP_DESCENT,
  FOREST_SIGN_FLIGHT_TIME,
  DIFFICULTY_OPTIONS,
  DOCTRINE_META,
  POSTURE_META,
  TERRAIN_PROFILES,
  RunState,
  FIELD_COLUMNS as VOXEL_COLS,
  FIELD_ROWS as VOXEL_ROWS,
  ROAD_STRETCH,
  CASTLE_HEIGHT,
  FEVER_TIME,
  Role,
  ArrowKind,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  WeatherKind,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
  getUnitBlastLift,
} from './constants.js';
import {
  createCastle,
  voxelProp,
  updateCastle,
  applyCommanderPalette,
  applyCastleCommanderStyle,
  createUnit,
  disposeUnit,
  updateUnit,
  createCatapult,
  updateCatapult,
  createCover,
  updateCover,
  createDragonBoss,
  updateDragonBoss,
  createProjectileBatches,
  updateProjectileBatches,
} from './models3d.js';
import { COMMANDERS } from './commanders.js';
import {
  buildCommanderStanding3D,
  animateCommanderRig,
  disposeCommanderObject3D,
} from './commander-avatars3d.js';
import {
  updateCommanderCastleDecor,
  disposeCommanderCastleDecor,
} from './commander-castles3d.js';
import { VfxSystem3D } from './vfx3d.js';

const COMMANDER_BY_ID = new Map(COMMANDERS.map((c) => [c.id, c]));

const ROOFTOP_SPECTATOR_GESTURES = {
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

const TERRAIN_HALF_Z = VOXEL_ROWS * 0.5; // 9.5
const TERRAIN_BASE_Y = 3.5;
const VOXEL_STEP_Y = 0.5; // Crisp half-slab Minecraft vertical stepping
const TERRAIN_RISE_START = 0.22;
const CASTLE_RISE_START = 1.52;
const COMMANDER_WALK_START = 2.9;
export const BATTLEFIELD_INTRO_DURATION = 4.15;
const UNIT_POOL_LIMIT = 12; // Per side and appearance
const CROWD_THROW_POSE_TIME = 0.42;
const SCREEN_WEATHER = {
  [WeatherKind.Clear]: '晴朗',
  [WeatherKind.Rain]: '阵雨',
  [WeatherKind.Storm]: '雷暴',
  [WeatherKind.MeteorShower]: '陨石雨',
  [WeatherKind.Snow]: '大雪',
  [WeatherKind.Tornado]: '龙卷风',
  [WeatherKind.Dragon]: '巨龙来袭',
  [WeatherKind.Earthquake]: '地动山摇',
};
const SCOREBOARD_WIDTH = 32;
const SCOREBOARD_HEIGHT = 16;
const SCOREBOARD_FONT = '"LocalNotoSansSC", "LocalNotoSansSCHud", sans-serif';
const FOREST_SIGN = { x: 0, yOffset: 8.1, z: -43.03, rotY: Math.PI };
const FOREST_CAMERA_X = 14.6;
const MOAT_HALF_WIDTH = 55;
const MOAT_BANK_Z = 16.6;
const FOREST_POND = { x: 21, z: 27, width: 12, depth: 10 };
const FOREST_CLEARINGS = [
  ...[-1, 1].flatMap(side => [[side * FOREST_STANDS.x, 19, 9, 6], [side * FOREST_CAMERA_X, 18, 5.5, 4]]),
  [-7, 29, 8, 10], [6, 31, 7, 12], [FOREST_POND.x - 2, 31, 9, 13],
];

function inForestClearing(x, z, margin = 0) {
  return FOREST_CLEARINGS.some(([cx, cz, width, depth]) =>
    Math.abs(x - cx) < width + margin && Math.abs(z - cz) < depth + margin);
}

const CAMERA_PRESETS = {
  overview: { pos: new THREE.Vector3(0, 35, 87), target: new THREE.Vector3(0, 18, 0) },
  left: { pos: new THREE.Vector3(-58, 22, 26), target: new THREE.Vector3(14, 14.8, 0) },
  right: { pos: new THREE.Vector3(58, 22, 26), target: new THREE.Vector3(-14, 14.8, 0) },
  cinematic: { pos: new THREE.Vector3(0, 17.5, 46), target: new THREE.Vector3(0, 16.5, 0) },
  smart: { pos: new THREE.Vector3(0, 35, 86), target: new THREE.Vector3(0, 18, 0) },
  scoreboard: { pos: new THREE.Vector3(0, 38.5, 16), target: new THREE.Vector3(0, 33.5, -31) },
};

const SMART_SHOT_HOLD = 6;
const SMART_SHOT_REST = 2.5;
const SMART_AXES = ['x', 'y', 'z'];
const SMART_ORBIT_SPEED = new THREE.Vector3(0.18, 6, 5.5);
const SMART_LOOK_SPEED = new THREE.Vector3(8, 4, 4);
const SMART_VIEWS = [
  { duration: 7, angle: 0, radius: 86, height: 35, look: 0 },
  { duration: 12, angle: -0.9, radius: 53, height: 29, look: 9 },
  { duration: 19, angle: -0.9, endAngle: 0.9, radius: 54, height: 28, look: 9, endLook: -9 },
  { duration: 12, angle: 0.9, radius: 53, height: 29, look: -9 },
  { duration: 43, angle: 0.9, endAngle: Math.PI * 2 - 0.9, radius: 57, height: 25, look: -9, endLook: 9 },
];

// Critically damped motion preserves velocity when a new shot is selected.
function smoothCameraVector(current, target, velocity, dt, smoothTime, maxSpeed) {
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

function makePrng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createPixelTexture(size, painter, { repeatX = 1, repeatY = 1 } = {}) {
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

function buildMinecraftTextures() {
  const textures = {};

  // 1. Grass Top (vibrant sunlit emerald/lime voxel palette)
  textures.grassTop = createPixelTexture(16, (ctx) => {
    const rand = makePrng(101);
    const palette = ['#82aa49', '#91b951', '#9fc05a', '#78a344', '#8fb749'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 2. Grass Side (hanging pixel grass fringe over dirt)
  textures.grassSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(202);
    const dirtPal = ['#866043', '#78543a', '#966d4e', '#6d4b33'];
    const grassPal = ['#5d9b37', '#7cbd48', '#4f882e', '#68aa3e'];
    const fringe = [3, 4, 3, 5, 4, 3, 4, 6, 4, 3, 5, 4, 3, 4, 5, 3];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (y < fringe[x]) {
          ctx.fillStyle = grassPal[Math.floor(rand() * grassPal.length)];
        } else if (y === fringe[x] && rand() < 0.45) {
          ctx.fillStyle = '#477a29';
        } else {
          ctx.fillStyle = rand() < 0.06 ? '#7d7d7d' : dirtPal[Math.floor(rand() * dirtPal.length)];
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 3. Dirt (#866043)
  textures.dirt = createPixelTexture(16, (ctx) => {
    const rand = makePrng(303);
    const palette = ['#866043', '#775339', '#976e4f', '#6b4931', '#8e6748'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = rand() < 0.05 ? '#7d7d7d' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 4. Dirt Path / Village Road Top
  textures.dirtPath = createPixelTexture(16, (ctx) => {
    const rand = makePrng(404);
    const palette = ['#ccb28d', '#c1a381', '#d0b692', '#bc9f7b', '#c7a986'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = rand() < 0.025 ? '#967e62' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 5. Cobblestone (#6b6b6b)
  textures.cobblestone = createPixelTexture(16, (ctx) => {
    const rand = makePrng(505);
    ctx.fillStyle = '#505050';
    ctx.fillRect(0, 0, 16, 16);
    const stones = [
      [1, 1, 6, 4], [8, 1, 7, 3], [1, 6, 4, 4], [6, 5, 5, 5],
      [12, 5, 3, 5], [1, 11, 7, 4], [9, 11, 6, 4],
    ];
    const shades = ['#7d7d7d', '#6b6b6b', '#8c8c8c', '#737373', '#626262'];
    stones.forEach(([sx, sy, sw, sh], idx) => {
      const base = shades[idx % shades.length];
      ctx.fillStyle = base;
      ctx.fillRect(sx, sy, sw, sh);
      // Top-left pixel highlight & bottom-right pixel shade
      ctx.fillStyle = '#999999';
      ctx.fillRect(sx, sy, sw, 1);
      ctx.fillStyle = '#555555';
      ctx.fillRect(sx, sy + sh - 1, sw, 1);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = rand() < 0.5 ? '#878787' : '#5e5e5e';
        ctx.fillRect(sx + Math.floor(rand() * sw), sy + Math.floor(rand() * sh), 1, 1);
      }
    });
  });

  // 6. Smooth Stone (#7d7d7d)
  textures.stone = createPixelTexture(16, (ctx) => {
    const rand = makePrng(606);
    const palette = ['#7d7d7d', '#747474', '#868686', '#6d6d6d', '#8e8e8e'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Classic subtle horizontal stone strata streaks
    ctx.fillStyle = '#656565';
    ctx.fillRect(2, 4, 5, 1);
    ctx.fillRect(9, 10, 6, 1);
    ctx.fillStyle = '#929292';
    ctx.fillRect(3, 13, 4, 1);
  });

  // 7. Oak Log Side (#6b5130)
  textures.oakLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(707);
    const palette = ['#6b5130', '#5c4528', '#785c37', '#4e3a21'];
    for (let x = 0; x < 16; x++) {
      const colShade = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.35 ? palette[Math.floor(rand() * palette.length)] : colShade;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 8. Birch Log Side
  textures.birchLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(808);
    const palette = ['#e4e0d5', '#dad5c8', '#edeae0', '#cfc9bb'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Iconic horizontal dark birch bark dashes
    const knots = [[2, 3, 4], [10, 5, 3], [5, 9, 5], [1, 13, 3], [11, 12, 4]];
    knots.forEach(([kx, ky, kw]) => {
      ctx.fillStyle = '#363636';
      ctx.fillRect(kx, ky, kw, 1);
      ctx.fillStyle = '#636363';
      ctx.fillRect(kx + 1, ky + 1, Math.max(1, kw - 2), 1);
    });
  });

  // 9. Spruce Log Side
  textures.spruceLogSide = createPixelTexture(16, (ctx) => {
    const rand = makePrng(909);
    const palette = ['#3d2914', '#31200f', '#4b331a', '#26180b'];
    for (let x = 0; x < 16; x++) {
      const base = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.3 ? palette[Math.floor(rand() * palette.length)] : base;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 10. Oak Leaves (#4a7c2c)
  textures.oakLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1010);
    const palette = ['#4a7c2c', '#3c6821', '#5a9038', '#2f5418', '#528532'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 11. Birch Leaves
  textures.birchLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1111);
    const palette = ['#6a9a3f', '#5a8733', '#7aad4d', '#4c7329'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 12. Spruce Leaves
  textures.spruceLeaves = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1212);
    const palette = ['#2d5333', '#224228', '#38643e', '#1a341f'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 13. Oak Planks (for fences / bridge accents)
  textures.oakPlanks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1313);
    const palette = ['#a6824e', '#997644', '#b38e58', '#8d6b3d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#6e522d';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillRect(7, 0, 1, 4);
    ctx.fillRect(12, 4, 1, 4);
    ctx.fillRect(4, 8, 1, 4);
    ctx.fillRect(10, 12, 1, 4);
  });

  // 14. Water (crisp cerulean coastal blue)
  textures.water = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1414);
    const palette = ['#3b7dd8', '#4688e3', '#336ec4', '#5c9ced', '#3d82dc'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Crisp horizontal pixel ripple highlights
    ctx.fillStyle = '#7bb4f7';
    ctx.fillRect(2, 3, 5, 1);
    ctx.fillRect(9, 8, 5, 1);
    ctx.fillRect(4, 13, 6, 1);
  }, { repeatX: 48, repeatY: 16 });

  // 15. Sand (riverbank accent)
  textures.sand = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1515);
    const palette = ['#dbd3a0', '#d0c792', '#e4dca9', '#c5bc87'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 16. Snow (high voxel peaks)
  textures.snow = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1616);
    const palette = ['#f4f9fa', '#e8f1f4', '#ffffff', '#dde9ed'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 17. Tiled Valley Grass (vibrant sunlit repeating 16x16 grid)
  textures.valleyGrass = createPixelTexture(16, (ctx) => {
    const rand = makePrng(1717);
    const palette = ['#5da832', '#6ab83b', '#78c744', '#52962b'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, { repeatX: 110, repeatY: 85 });

  // 20. Medieval Limestone / Andesite Stone Bricks
  textures.stoneBricks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2020);
    const palette = ['#9aa0a8', '#8c929b', '#a5abb3', '#7e848d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Clean dark mortar seams
    ctx.fillStyle = '#5c626b';
    for (let x = 0; x < 16; x++) {
      ctx.fillRect(x, 0, 1, 1);
      ctx.fillRect(x, 8, 1, 1);
    }
    for (let y = 0; y < 8; y++) ctx.fillRect(7, y, 1, 1);
    for (let y = 8; y < 16; y++) ctx.fillRect(15, y, 1, 1);
    // Crisp top-edge pixel highlight
    ctx.fillStyle = '#bcc2ca';
    for (let x = 0; x < 16; x++) {
      if (x !== 7) ctx.fillRect(x, 1, 1, 1);
      if (x !== 15) ctx.fillRect(x, 9, 1, 1);
    }
  });

  // 21. Warm Medieval Cream Plaster Wall (with dark oak border strips)
  textures.plasterWall = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2121);
    const palette = ['#ede6d6', '#e4dcc9', '#f3ede0', '#dfd6c1'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#432c19';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
    ctx.fillRect(0, 0, 1, 16);
    ctx.fillRect(15, 0, 1, 16);
  });

  // 22. Rich Dark Oak Log (half-timber framing)
  textures.darkOakLog = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2222);
    const palette = ['#432c19', '#372313', '#4f3520', '#2e1d10'];
    for (let x = 0; x < 16; x++) {
      const col = palette[x % palette.length];
      for (let y = 0; y < 16; y++) {
        ctx.fillStyle = rand() < 0.3 ? palette[Math.floor(rand() * palette.length)] : col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 23. Warm Chestnut / Honey Spruce Planks (cottage roofs)
  textures.sprucePlanks = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2323);
    const palette = ['#8c5a2b', '#7d4e23', '#9b6633', '#6f441e'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#533216';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillRect(6, 0, 1, 4);
    ctx.fillRect(11, 4, 1, 4);
    ctx.fillRect(3, 8, 1, 4);
    ctx.fillRect(13, 12, 1, 4);
  });

  // 24. Blue-Slate Keep Roof Tiles
  textures.blueSlate = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2424);
    const palette = ['#3b5998', '#2f4980', '#4b6cb0', '#283f70'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#1f3159';
    for (const row of [0, 4, 8, 12]) {
      ctx.fillRect(0, row, 16, 1);
    }
    ctx.fillStyle = '#6082c8';
    ctx.fillRect(1, 1, 6, 1);
    ctx.fillRect(9, 5, 5, 1);
    ctx.fillRect(2, 9, 6, 1);
  });

  // 25. Cultivated Crop Greens (emerald/chartreuse rows)
  textures.cropGreens = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2525);
    const palette = ['#65a30d', '#84cc16', '#a3e635', '#4d7c0f'];
    for (let y = 0; y < 16; y++) {
      const isFurrow = y % 4 === 0;
      for (let x = 0; x < 16; x++) {
        if (isFurrow && rand() < 0.72) {
          ctx.fillStyle = '#5c3d24';
        } else {
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 26. Tilled Farmland Soil
  textures.farmland = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2626);
    const palette = ['#5c3d24', '#4f331d', '#68462a', '#462c18'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = y % 4 === 0 ? '#3f2715' : palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  // 27. Hay Bale (golden straw + red twine bands)
  textures.hayBale = createPixelTexture(16, (ctx) => {
    const rand = makePrng(2727);
    const palette = ['#d4b43a', '#c2a32e', '#e5c74d', '#b39526'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 3, 16, 2);
    ctx.fillRect(0, 11, 16, 2);
  });

  // 28. Warm Amber Lantern Glass
  textures.lanternGlow = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#27272a';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(2, 2, 12, 12);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(4, 4, 8, 8);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(5, 5, 6, 6);
    ctx.fillStyle = '#27272a';
    ctx.fillRect(2, 7, 12, 1);
    ctx.fillRect(7, 2, 1, 12);
  });

  // 29. Two-Tone Striped Pennants (Blue/White & Red/White)
  textures.pennantBlue = createPixelTexture(16, (ctx) => {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? '#2563eb' : '#f8fafc';
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
  });

  textures.pennantRed = createPixelTexture(16, (ctx) => {
    for (let x = 0; x < 16; x++) {
      ctx.fillStyle = Math.floor(x / 4) % 2 === 0 ? '#dc2626' : '#f8fafc';
      ctx.fillRect(x, 0, 1, 16);
    }
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(0, 0, 16, 1);
    ctx.fillRect(0, 15, 16, 1);
  });

  // 18. Square Minecraft Sun (16x16 pixel art)
  textures.sun = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(3, 3, 10, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(5, 5, 6, 6);
  });

  // 19. Square Minecraft Moon (16x16 pixel art)
  textures.moon = createPixelTexture(16, (ctx) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(1, 1, 14, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(2, 2, 12, 12);
    // Blocky craters
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(3, 4, 3, 3);
    ctx.fillRect(9, 8, 4, 3);
    ctx.fillRect(5, 11, 2, 2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(10, 3, 2, 2);
  });

  return textures;
}

export class BattleScene3D {
  constructor(containerEl) {
    this.container = containerEl;
    const width = Math.max(1, containerEl.clientWidth || window.innerWidth);
    const height = Math.max(1, containerEl.clientHeight || window.innerHeight);

    // Scene & Minecraft Overworld distance fog
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x9ec4ff, 0.0046);

    // Renderer
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    containerEl.appendChild(this.renderer.domElement);

    // Camera & controls
    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 340);
    this.camera.position.copy(CAMERA_PRESETS.overview.pos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.copy(CAMERA_PRESETS.overview.target);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 18;
    this.controls.maxDistance = 120;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.minPolarAngle = 0.14;
    this.controls.update();

    this.presetName = 'overview';
    this.cameraSpeedLevel = 1;
    this.cameraSpeedMultiplier = 0.5;
    this._cinematicTime = 0;
    this._keyCamInput = { left: false, right: false, up: false, down: false, shift: false };
    this._keyCamOffset = new THREE.Vector3();
    this._keyCamSpherical = new THREE.Spherical();
    this._keyCamRight = new THREE.Vector3();
    this.presetLerpActive = false;
    this._orbitalTransition = false;
    this.targetCamPos = CAMERA_PRESETS.overview.pos.clone();
    this.targetLookAt = CAMERA_PRESETS.overview.target.clone();
    this._smartFocus = null;
    this._smartScanAt = 0;
    this._smartNextFocusAt = 0;
    this._smartShotIndex = 0;
    this._smartShotElapsed = 0;
    this._smartBattleX = 0;
    this._smartOrbitPosition = CAMERA_PRESETS.smart.pos.clone();
    this._smartOrbitGoal = new THREE.Vector3();
    this._smartOrbitVelocity = new THREE.Vector3();
    this._smartLookVelocity = new THREE.Vector3();

    // Cancel auto-lerp when user grabs the camera
    this._onControlsStart = () => {
      this.presetLerpActive = false;
      this._orbitalTransition = false;
      this._smartOrbitVelocity.set(0, 0, 0);
      this._smartLookVelocity.set(0, 0, 0);
    };
    this.controls.addEventListener('start', this._onControlsStart);

    this.time = 0;
    this.lastTerrainVersion = -1;
    this.lastRoundGeneration = null;
    this.lastRoundNumber = null;
    this.lastBattleTime = null;
    this._terrainInitialized = false;
    this._nextColumnTopY = new Float32Array(VOXEL_COLS);
    this._shakeOffset = new THREE.Vector3();
    this._columnTopY = new Float32Array(VOXEL_COLS).fill(5.5);
    this._baselineTopY = null;

    // Build procedural Minecraft textures & matte block materials
    this.mcTex = buildMinecraftTextures();
    this._buildMaterials();

    // Build Minecraft Overworld environment
    this.terrainBaseY = TERRAIN_BASE_Y;
    this._buildSky();
    this._buildLights();
    this._buildTerrain();
    this._buildScenery();
    this._softenBackdrop();
    this._buildAirdrop();

    // Build permanent actors
    this.castles = [createCastle(0), createCastle(1)];
    this.castles[0].group.position.set(gameToWorldX(22), gameToWorldY(254), 0);
    this.castles[1].group.position.set(gameToWorldX(378), gameToWorldY(254), 0);
    this.scene.add(this.castles[0].group, this.castles[1].group);

    // Standing 3D voxel commanders mounted on each castle's command balcony
    this.castleCommanderIds = [null, null];
    this.castleCommanders = [null, null];
    this.commanderSkillPulse = [0, 0];

    this.catapults = [createCatapult(0), createCatapult(1)];
    this.scene.add(this.catapults[0].group, this.catapults[1].group);

    this.dragonObj = createDragonBoss();
    this.dragonObj.group.visible = false;
    this.scene.add(this.dragonObj.group);

    // Dynamic entity pools
    this.unitMap = new Map(); // simUnit -> unitObj
    this.unitPools = new Map(); // side / role / troll variant -> idle models
    this.activeUnits = new Set();
    this.deadUnits = new WeakSet(); // permanently prevent dead/unused slots from re-spawning & twitching!
    this.coverPool = [];
    this.projectileBatches = createProjectileBatches(256, 160);
    this.scene.add(this.projectileBatches.group);

    // VFX system
    this.vfx = new VfxSystem3D(this.scene);

    // Weather state lerping (Overworld clear defaults)
    this._skyTopCurrent = this.skyUniforms.topColor.value.clone();
    this._skyHorizonCurrent = this.skyUniforms.bottomColor.value.clone();
    this._fogCurrent = new THREE.Color(0xcadfe9);
    this._skyTopTarget = new THREE.Color(0x78a7ff);
    this._skyHorizonTarget = new THREE.Color(0xb8d4ff);
    this._fogTarget = new THREE.Color(0x9ec4ff);
    this._sunColorCurrent = new THREE.Color(0xfffdf0);
    this._sunColorTarget = new THREE.Color(0xfffdf0);
    this._cloudColorCurrent = new THREE.Color(0xffffff);
    this._cloudColorTarget = new THREE.Color(0xffffff);
    this._lightningSkyColor = new THREE.Color(0xe0f2fe);
    this._lightningHorizonColor = new THREE.Color(0xffffff);
    this._lightningFogColor = new THREE.Color(0xe2e8f0);
    this._scoreboardFrustum = new THREE.Frustum();
    this._scoreboardProjScreenMatrix = new THREE.Matrix4();
    this._fogDensityCurrent = 0.0046;
    this._fogDensityTarget = 0.0046;
    this.quality = 'high';
    this.viewDistance = 'high';

    // Resize observer
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
    if (typeof ResizeObserver !== 'undefined') {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(containerEl);
    }
  }

  _buildMaterials() {
    const matte = (map, extra = {}) =>
      new THREE.MeshLambertMaterial({
        map,
        ...extra,
      });

    this.mcMats = {
      grassTop: matte(this.mcTex.grassTop),
      grassSide: matte(this.mcTex.grassSide),
      dirt: matte(this.mcTex.dirt),
      dirtPath: matte(this.mcTex.dirtPath),
      cobblestone: matte(this.mcTex.cobblestone),
      stone: matte(this.mcTex.stone),
      stoneBricks: matte(this.mcTex.stoneBricks),
      plasterWall: matte(this.mcTex.plasterWall),
      darkOakLog: matte(this.mcTex.darkOakLog),
      sprucePlanks: matte(this.mcTex.sprucePlanks),
      blueSlate: new THREE.MeshStandardMaterial({
        map: this.mcTex.blueSlate,
        roughness: 0.78,
        metalness: 0.0,
      }),
      cropGreens: matte(this.mcTex.cropGreens),
      farmland: matte(this.mcTex.farmland),
      hayBale: matte(this.mcTex.hayBale),
      lantern: new THREE.MeshStandardMaterial({
        map: this.mcTex.lanternGlow,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.85,
        roughness: 0.35,
      }),
      pennantBlue: new THREE.MeshLambertMaterial({
        map: this.mcTex.pennantBlue,
        side: THREE.DoubleSide,
      }),
      pennantRed: new THREE.MeshLambertMaterial({
        map: this.mcTex.pennantRed,
        side: THREE.DoubleSide,
      }),
      oakLog: matte(this.mcTex.oakLogSide),
      birchLog: matte(this.mcTex.birchLogSide),
      spruceLog: matte(this.mcTex.spruceLogSide),
      oakLeaves: matte(this.mcTex.oakLeaves),
      birchLeaves: matte(this.mcTex.birchLeaves),
      spruceLeaves: matte(this.mcTex.spruceLeaves),
      oakPlanks: matte(this.mcTex.oakPlanks),
      sand: matte(this.mcTex.sand),
      snow: matte(this.mcTex.snow),
      snowmanCoal: matte(null, { color: 0x262d3b }),
      snowmanCarrot: matte(null, { color: 0xf79732 }),
      valleyGrass: matte(this.mcTex.valleyGrass),
      water: new THREE.MeshStandardMaterial({
        map: this.mcTex.water,
        roughness: 0.32,
        metalness: 0.04,
        transparent: true,
        opacity: 0.86,
      }),
    };

    // Multi-material array for authentic Minecraft Grass Blocks (+X, -X, +Y, -Y, +Z, -Z)
    this.mcMats.grassBlock = [
      this.mcMats.grassSide,
      this.mcMats.grassSide,
      this.mcMats.grassTop,
      this.mcMats.dirt,
      this.mcMats.grassSide,
      this.mcMats.grassSide,
    ];

  }

  // A little atmospheric perspective on the village keeps its busy silhouettes
  // behind the armies even as the camera sweeps around to the other side.
  _softenBackdrop() {
    const materials = new Set();
    this.sceneryGroup.traverse((obj) => {
      if (!obj.isMesh) return;
      for (const mat of [].concat(obj.material)) {
        if (!mat.fog || mat.transparent || mat.isMeshBasicMaterial) continue;
        materials.add(mat);
      }
    });
    // Scenery and terrain share textures. Only haze fragments beyond the arena.
    for (const mat of materials) {
      mat.onBeforeCompile = (shader) => {
        shader.vertexShader = 'varying float vLandscapeZ;\n' + shader.vertexShader.replace('#include <project_vertex>', `
          #include <project_vertex>
          vec4 local = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            local = instanceMatrix * local;
          #endif
          vLandscapeZ = (modelMatrix * local).z;`);
        shader.fragmentShader = 'varying float vLandscapeZ;\n' + shader.fragmentShader.replace('#include <fog_fragment>', `
          #include <fog_fragment>
          #ifdef USE_FOG
            float distanceFade = smoothstep(18.0, 88.0, vFogDepth);
            float mist = smoothstep(9.6, 24.0, -vLandscapeZ) * distanceFade;
            gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, 0.31 * mist);
          #endif`);
      };
    }
  }

  _buildSky() {
    // A screen-space sky has no world-space edges for the camera to clip.
    this.skyUniforms = {
      topColor: { value: new THREE.Color(0x4389d6) },
      bottomColor: { value: new THREE.Color(0xfff2d8) },
      sunshine: { value: 1 },
      sunPosition: { value: new THREE.Vector3(50, 56, -120) },
      inverseProjection: { value: this.camera.projectionMatrixInverse },
      cameraWorld: { value: this.camera.matrixWorld },
    };
    this.scene.background = this.skyUniforms.topColor.value.clone();
    const skyGeo = new THREE.BufferGeometry();
    skyGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec2 vScreen;
        void main() {
          vScreen = position.xy;
          gl_Position = vec4(vScreen, 1.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float sunshine;
        uniform vec3 sunPosition;
        uniform mat4 inverseProjection;
        uniform mat4 cameraWorld;
        varying vec2 vScreen;
        void main() {
          vec3 viewRay = (inverseProjection * vec4(vScreen, 1.0, 1.0)).xyz;
          vec3 ray = normalize(mat3(cameraWorld) * viewRay);
          float h = smoothstep(-0.11, 0.43, ray.y);
          vec3 sky = mix(bottomColor, topColor, sqrt(h));
          float alignment = max(0.0, dot(ray, normalize(sunPosition - cameraPosition)));
          sky += vec3(1.0, 0.77, 0.41) * sunshine * (0.24 * pow(alignment, 42.0) + 0.6 * pow(alignment, 320.0));
          gl_FragColor = vec4(sky, 1.0);
          #include <colorspace_fragment>
        }
      `,
      depthTest: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.frustumCulled = false;
    this.skyDome.renderOrder = -100;
    this.scene.add(this.skyDome);

    // Square pixel Minecraft Sun + outer square glow halo
    this.sunGroup = new THREE.Group();
    this.sunDisc = new THREE.Mesh(
      new THREE.BoxGeometry(13.5, 13.5, 0.4),
      new THREE.MeshBasicMaterial({ map: this.mcTex.sun, fog: false })
    );
    this.sunGlow = new THREE.Mesh(
      new THREE.BoxGeometry(19.5, 19.5, 0.2),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.26,
        fog: false,
        depthWrite: false,
      })
    );
    this.sunGlow.position.z = -0.3;
    this.sunGroup.add(this.sunDisc, this.sunGlow);
    this.sunGroup.position.copy(this.skyUniforms.sunPosition.value);
    this.sunGroup.lookAt(0, 16, 0);
    this.scene.add(this.sunGroup);

    // Square pixel Minecraft Moon (opposite side, visible in Storm / Fever dusk)
    this.moonDisc = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 10.5, 0.4),
      new THREE.MeshBasicMaterial({
        map: this.mcTex.moon,
        transparent: true,
        opacity: 0.0,
        fog: false,
      })
    );
    this.moonDisc.position.set(-54, 48, -118);
    this.moonDisc.lookAt(0, 16, 0);
    this.moonDisc.visible = false;
    this.scene.add(this.moonDisc);

    // Stack stepped lobes around a shared cloud base. The cooler undersides
    // stay readable from below even when the weather dims the sun.
    this.clouds = [];
    this.cloudMat = new THREE.MeshBasicMaterial();
    const random = makePrng(1709);
    const banks = [
      [-98,41,-113], [-68,39,-89], [-30,44,-124], [10,39,-100], [72,42,-116], [98,38,-78],
      [-82,46,-34], [-21,40,-53], [40,37,-60], [86,43,-48],
      [-65,46,44], [-12,42,67], [36,45,58], [88,42,52],
    ];
    for (const [x,y,z] of banks) {
      const blocks = [];
      const puff = (cx,cz,r,h) => {
        for (let j=0; j<h; j++) {
          const fraction = (j+0.5)/h;
          const radius = Math.round(r*Math.sqrt(1-(fraction*1.48-0.5)**2));
          const color = j===0 ? 0xc0d5eb : fraction<0.45 ? 0xddebf9 : fraction<0.7 ? 0xf3f8ff : 0xfffdf5;
          blocks.push([color,cx,j+0.5,cz, radius*2,1,radius*1.25],
            [color,cx,j+0.5,cz, radius*1.4,1,radius*1.78]);
        }
      };
      puff(-8,-1,5,4+Math.floor(random()*3));
      puff(-2,0,7,8+Math.floor(random()*4));
      puff(5,-1,5,5+Math.floor(random()*3));
      puff(9,1,4,3);
      puff(2,4,4,4);
      const cGroup = voxelProp(blocks,this.cloudMat);
      cGroup.receiveShadow = false;
      cGroup.position.set(x,y,z);
      cGroup.scale.setScalar(0.64+random()*0.57);
      cGroup.rotation.y = random()*0.75-0.38;
      this.scene.add(cGroup);
      this.clouds.push({ group: cGroup, speed: 0.4+random()*0.42 });
    }
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xe1efff, 0xd0ab89, 1.32);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfffbeb, 1.92);
    this.sunLight.position.set(44, 66, 48);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 195;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = 34;
    this.sunLight.shadow.camera.bottom = -20;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.035;
    this.scene.add(this.sunLight);

    // Subtle cool sky fill from opposite angle so shadowed block faces stay readable
    this.rimLight = new THREE.DirectionalLight(0xaad7ff, 0.86);
    this.rimLight.position.set(-42, 30, -36);
    this.scene.add(this.rimLight);

    // Dynamic lightning flash light
    this.lightningLight = new THREE.PointLight(0xe0f2fe, 0, 130, 1.2);
    this.lightningLight.position.set(0, 32, 8);
    this.scene.add(this.lightningLight);
  }

  _buildTerrain() {
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    this._voxelBoxGeo = unitBox;
    this._dummyObj = new THREE.Object3D();
    this._terrainSwapMatrix = new THREE.Matrix4();
    this._terrainColumns = Array.from({ length: VOXEL_COLS }, () => []);
    this._terrainBatches = [];

    const maxTop = VOXEL_COLS * VOXEL_ROWS;
    const maxCliff = (VOXEL_COLS * 2 + VOXEL_ROWS * 2) * 8; // generous capacity for deep craters/cliffs

    const makeInst = (mat, cap, castShadow = false) => {
      const im = new THREE.InstancedMesh(unitBox, mat, cap);
      im.count = 0;
      im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.receiveShadow = true;
      im.castShadow = castShadow;
      im.frustumCulled = false;
      im.terrainBlocks = [];
      this._terrainBatches.push(im);
      this.scene.add(im);
      return im;
    };

    this.terrainGrassInst = makeInst(this.mcMats.grassBlock, maxTop);
    this.terrainPathInst = makeInst(this.mcMats.dirtPath, maxTop);
    this.terrainStoneBrickInst = makeInst(this.mcMats.stoneBricks, maxTop + maxCliff);
    this.terrainCobbleInst = makeInst(this.mcMats.cobblestone, maxTop + maxCliff);
    this.terrainDirtInst = makeInst(this.mcMats.dirt, maxTop + maxCliff);
    this.terrainStoneInst = makeInst(this.mcMats.stone, maxCliff * 2);
    this.terrainIvyInst = makeInst(this.mcMats.oakLeaves, VOXEL_COLS * 4);
    this.terrainSandInst = makeInst(this.mcMats.sand, maxTop);
    this.terrainSnowInst = makeInst(this.mcMats.snow, maxTop);
    this.elementalSurface = {
      [MagicElement.Ice]: this.terrainSnowInst,
      [MagicElement.Poison]: makeInst(new THREE.MeshLambertMaterial({ color: 0x658431 }), maxTop),
      [MagicElement.Thunder]: makeInst(new THREE.MeshLambertMaterial({ color: 0x7866ab }), maxTop),
      [MagicElement.Wind]: makeInst(new THREE.MeshLambertMaterial({ color: 0x599b88 }), maxTop),
    };
  }

  _quantizeColumnY(rawWorldY) {
    return Math.round(rawWorldY / VOXEL_STEP_Y) * VOXEL_STEP_Y;
  }

  _updateTerrain(terrainY, terrainBaseline = null, newRound = false, profile = 'rolling', elementalTerrain = [], rise = 1) {
    if (!terrainY || terrainY.length === 0) return false;

    let rebuildAll = !this._terrainInitialized || newRound;
    const changedColumns = [];
    const flatY = rise < 1 ? this._quantizeColumnY(gameToWorldY(Math.max(...terrainY))) - VOXEL_STEP_Y : 0;
    // 1. Sample & quantize each 1-block X column to crisp voxel half-slab steps
    let minWy = Infinity;
    for (let ix = 0; ix < VOXEL_COLS; ix++) {
      // Sample the centre of each world column on the simulation grid.
      const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
      const rawWy = gameToWorldY(terrainY[gameX]);
      const qy = this._quantizeColumnY(THREE.MathUtils.lerp(flatY, rawWy, rise));
      this._nextColumnTopY[ix] = qy;
      if (qy !== this._columnTopY[ix]) changedColumns.push(ix);
      if (qy < minWy) minWy = qy;
    }

    // Record initial pristine baseline heights to detect catapult craters
    if (newRound || !this._baselineTopY) {
      this._baselineTopY = new Float32Array(VOXEL_COLS);
      for (let ix = 0; ix < VOXEL_COLS; ix++) {
        const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
        this._baselineTopY[ix] = terrainBaseline?.length
          ? this._quantizeColumnY(gameToWorldY(terrainBaseline[gameX]))
          : this._nextColumnTopY[ix];
      }
      rebuildAll = true;
    } else if (terrainBaseline?.length) {
      const changedSet = changedColumns.length ? new Set(changedColumns) : null;
      for (let ix = 0; ix < VOXEL_COLS; ix++) {
        const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
        const nextBase = this._quantizeColumnY(gameToWorldY(terrainBaseline[gameX]));
        if (nextBase !== this._baselineTopY[ix]) {
          this._baselineTopY[ix] = nextBase;
          if (!changedSet?.has(ix)) changedColumns.push(ix);
        }
      }
    }

    const baseY = Math.floor(Math.max(0.5, Math.min(4.0, minWy - 2.5)));
    if (this.terrainBaseY !== baseY) rebuildAll = true;
    if (!rebuildAll && !changedColumns.length) return false;
    this.terrainBaseY = baseY;
    this._columnTopY.set(this._nextColumnTopY);
    this._terrainInitialized = true;

    const dummy = this._dummyObj;
    const changedBatches = new Set();
    const markMatrix = (inst, index) => {
      if (!rebuildAll) inst.instanceMatrix.addUpdateRange(index * 16, 16);
      changedBatches.add(inst);
    };

    // Keep the material batches dense and update only changed voxel columns. A
    // removed instance is replaced by the last one from its batch, preserving all
    // remaining records and avoiding drawing invisible holes.
    if (rebuildAll) {
      for (const inst of this._terrainBatches) {
        inst.terrainBlocks.length = 0;
        inst.count = 0;
        inst.instanceMatrix.clearUpdateRanges();
      }
      for (let ix = 0; ix < VOXEL_COLS; ix++) {
        this._terrainColumns[ix].length = 0;
      }
    } else {
      for (const ix of changedColumns) {
        const column = this._terrainColumns[ix];
        for (const block of column) {
          const { inst, index } = block;
          const batch = inst.terrainBlocks;
          const last = batch.pop();
          if (last !== block) {
            inst.getMatrixAt(last.index, this._terrainSwapMatrix);
            inst.setMatrixAt(index, this._terrainSwapMatrix);
            batch[index] = last;
            last.index = index;
            markMatrix(inst, index);
          }
          inst.count = batch.length;
        }
        column.length = 0;
      }
    }

    const pushBlock = (column, inst, x, y, z, sy = 1, sx = 1, sz = 1) => {
      const index = inst.terrainBlocks.length;
      if (index >= inst.instanceMatrix.count) return;
      dummy.position.set(x, y, z);
      dummy.scale.set(sx, sy, sz);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      inst.setMatrixAt(index, dummy.matrix);
      const block = { inst, index };
      inst.terrainBlocks.push(block);
      column.push(block);
      inst.count = index + 1;
      markMatrix(inst, index);
    };

    // Rebuild damaged columns only, barring a fresh round or a changed terrain base.
    const columns = rebuildAll ? this._terrainColumns.keys() : changedColumns;
    for (const ix of columns) {
      const column = this._terrainColumns[ix];
      const wx = ix + 0.5 - VOXEL_COLS / 2;
      const topY = this._columnTopY[ix];
      const craterDepth = rise === 1 ? (this._baselineTopY[ix] ?? topY) - topY : 0;
      const isCastlePad = ix < 11 || ix >= VOXEL_COLS - 11;
      const gameX = (ix + 0.5) * GAME_WIDTH / VOXEL_COLS;
      const terrainSide = gameX < GAME_WIDTH / 2 ? 0 : 1;
      const elementalSurface = Math.abs(gameX - ELEMENTAL_TERRAIN_CENTERS[terrainSide]) <= ELEMENTAL_TERRAIN_RADIUS
        ? this.elementalSurface[elementalTerrain[terrainSide]] : null;

      for (let iz = 0; iz < VOXEL_ROWS; iz++) {
        const wz = -TERRAIN_HALF_Z + 0.5 + iz; // -9..+9
        const absZ = Math.abs(wz);
        const hash = ((ix * 73856093) ^ (iz * 19349663)) >>> 0;

        // Top block center is at topY - 0.5 so its top face sits at exact topY!
        const cy = topY - 0.5;

        if (elementalSurface && hash % 7 !== 0) {
          pushBlock(column, elementalSurface, wx, cy, wz);
        } else if (isCastlePad && absZ <= 4.5) {
          // Stone-brick & cobblestone foundation courtyard under Left & Right castles
          if ((hash % 3) === 0) {
            pushBlock(column, this.terrainCobbleInst, wx, cy, wz);
          } else {
            pushBlock(column, this.terrainStoneBrickInst, wx, cy, wz);
          }
        } else if (craterDepth >= 0.95 && absZ <= 5.5) {
          // Deep crater exposes cobblestone / dirt
          if ((hash % 3) === 0) {
            pushBlock(column, this.terrainCobbleInst, wx, cy, wz);
          } else {
            pushBlock(column, this.terrainDirtInst, wx, cy, wz);
          }
        } else if (craterDepth >= 0.45 && absZ <= 4.5) {
          // Shallow crater exposes dirt
          pushBlock(column, this.terrainDirtInst, wx, cy, wz);
        } else if (absZ <= 3.5) {
          // Worn sandstone lane with a small inset diamond at midfield.
          const diamond = Math.abs(wx) + absZ === 2.5;
          const path = profile === 'terraces' ? this.terrainCobbleInst : this.terrainPathInst;
          pushBlock(column, diamond ? this.terrainStoneBrickInst : path, wx, cy, wz);
        } else if (absZ <= 4.5) {
          pushBlock(column, this.terrainStoneBrickInst, wx, cy, wz);
        } else {
          let surface = this.terrainGrassInst;
          if (profile === 'dunes') surface = hash % 7 === 0 ? this.terrainDirtInst : this.terrainSandInst;
          else if (profile === 'snowfield') surface = hash % 9 === 0 ? this.terrainCobbleInst : this.terrainSnowInst;
          else if (profile === 'terraces' && hash % 4 < 3) surface = this.terrainCobbleInst;
          else if (profile === 'basin' && this._baselineTopY[ix] < 7 && hash % 4 < 3) surface = this.terrainDirtInst;
          pushBlock(column, surface, wx, cy, wz);
        }

        // Fill vertical cliff skirt below the top block on perimeter edges (front, back, left, right)
        const isEdge = iz === 0 || iz === VOXEL_ROWS - 1 || ix === 0 || ix === VOXEL_COLS - 1;
        if (isEdge) {
          const underTop = topY - 1.0;
          const depth = Math.max(0, underTop - baseY);
          // Ivy clings to the retaining wall and follows the lip after impacts.
          if (absZ === 9 && depth > 1 && Math.sin(ix * 0.73) + Math.cos(ix * 0.31) > 0.36) {
            const length = Math.min(depth, 1.1 + (hash % 8) * 0.39);
            const front = Math.sign(wz);
            pushBlock(column, this.terrainIvyInst, wx, underTop + 0.45, wz + front * 0.52, 0.84, 1, 0.42);
            pushBlock(column, this.terrainIvyInst, wx, underTop - length / 2, wz + front * 0.53, length, 0.58, 0.24);
          }
          const layers = Math.ceil(depth);
          for (let ly = 0; ly < layers; ly++) {
            const blockTop = underTop - ly;
            const h = Math.min(1, blockTop - baseY);
            if (h <= 0.02) break;
            const by = blockTop - h * 0.5;
            if (ly === 0) {
              // Sub-surface dirt layer right beneath grass/path
              pushBlock(column, this.terrainDirtInst, wx, by, wz, h);
            } else if (ly === 1 || (ix % 6 === 0 && absZ > 8)) {
              pushBlock(column, this.terrainStoneBrickInst, wx, by, wz, h);
            } else {
              pushBlock(column, this.terrainStoneInst, wx, by, wz, h);
            }
          }
        }
      }
    }

    for (const inst of changedBatches) inst.instanceMatrix.needsUpdate = true;

    if (this.sceneryGroup) {
      this.sceneryGroup.position.y = baseY;
    }
    return true;
  }

  // Static scenery boxes share identical UVs. Batch by material and shadow flags,
  // using each original width, height and depth in the instance's local matrix.
  _batchSceneryBoxes(roots, targetGroup = this.sceneryGroup) {
    this.sceneryGroup.updateMatrixWorld(true);
    const inverse = new THREE.Matrix4().copy(targetGroup.matrixWorld).invert();
    const animated = new Set(this.sceneryFlags.map((flag) => flag.mesh));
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
      const inst = new THREE.InstancedMesh(this._voxelBoxGeo, first.material, meshes.length);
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

  _buildLowBackdrop(terraceY = 2.0) {
    const group = new THREE.Group();
    group.name = 'lowBackdropGroup';

    // Crisp tiled voxel stone floor under the main battlefield and scoreboard piers
    const stoneFloorTex = this.mcTex.stoneBricks.clone();
    stoneFloorTex.needsUpdate = true;
    stoneFloorTex.repeat.set(36, 18);
    const stoneFloorMat = new THREE.MeshLambertMaterial({ map: stoneFloorTex, color: 0xcbd5e1 });

    const stoneFloor = new THREE.Mesh(new THREE.BoxGeometry(112, 1.0, 56), stoneFloorMat);
    stoneFloor.position.set(0, -0.5, -7);
    stoneFloor.receiveShadow = true;
    group.add(stoneFloor);

    // Lower cobblestone step rim framing the stone platform
    const rimTex = this.mcTex.cobblestone.clone();
    rimTex.needsUpdate = true;
    rimTex.repeat.set(38, 19);
    const rimMat = new THREE.MeshLambertMaterial({ map: rimTex, color: 0x94a3b8 });
    const stoneRim = new THREE.Mesh(new THREE.BoxGeometry(116, 0.8, 60), rimMat);
    stoneRim.position.set(0, -0.82, -7);
    stoneRim.receiveShadow = true;
    group.add(stoneRim);

    // Raised stone plinth so the scoreboard piers sit flush on the stone floor (Low view Z = -21.5 -> pier Z = -19.3)
    const plinthTex = this.mcTex.stoneBricks.clone();
    plinthTex.needsUpdate = true;
    plinthTex.repeat.set(11, 4);
    const plinthMat = new THREE.MeshLambertMaterial({ map: plinthTex, color: 0xdbe4ee });
    const screenPlinth = new THREE.Mesh(new THREE.BoxGeometry(36, terraceY, 12), plinthMat);
    screenPlinth.position.set(0, terraceY * 0.5, -19.3);
    screenPlinth.receiveShadow = true;
    group.add(screenPlinth);

    // Soft radial mist halo beneath the stone platform to blend edges into the sky fog
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 126);
    grad.addColorStop(0.0, 'rgba(244, 248, 252, 0.92)');
    grad.addColorStop(0.58, 'rgba(232, 240, 248, 0.68)');
    grad.addColorStop(0.84, 'rgba(220, 232, 244, 0.22)');
    grad.addColorStop(1.0, 'rgba(216, 228, 240, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this._lowBackdropMat = new THREE.MeshLambertMaterial({
      color: 0xdbe6f0,
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.9,
    });
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(210, 146), this._lowBackdropMat);
    plate.rotation.x = -Math.PI * 0.5;
    plate.position.set(0, -1.25, -7);
    plate.receiveShadow = true;
    group.add(plate);

    group.visible = false;
    this.lowBackdropGroup = group;
    this.sceneryGroup.add(group);
  }

  _buildScenery() {
    this.sceneryGroup = new THREE.Group();
    this.sceneryGroup.position.y = this.terrainBaseY;
    this.scene.add(this.sceneryGroup);

    this.scoreboardGroup = new THREE.Group();
    this.scoreboardGroup.name = 'scoreboardGroup';
    this.arenaSceneryGroup = new THREE.Group();
    this.arenaSceneryGroup.name = 'arenaSceneryGroup';
    this.farSceneryGroup = new THREE.Group();
    this.farSceneryGroup.name = 'farSceneryGroup';
    this.sceneryGroup.add(this.scoreboardGroup, this.arenaSceneryGroup, this.farSceneryGroup);
    this._buildLowBackdrop();

    this.sceneryFlags = [];
    this.sceneryDetail = [];
    this.highOnlyDetail = [];
    this.arenaEdgeProps = [];
    this.ridgeProps = [];
    this.torchFlames = [];

    const boxGeoCache = new Map();
    this._sceneryBoxGeoCache = boxGeoCache;
    const getGeo = (w, h, d) => {
      const key = `${w.toFixed(2)}_${h.toFixed(2)}_${d.toFixed(2)}`;
      let g = boxGeoCache.get(key);
      if (!g) {
        g = new THREE.BoxGeometry(w, h, d);
        boxGeoCache.set(key, g);
      }
      return g;
    };
    const makeBox = (w, h, d, mat, { cast = false, receive = true } = {}) => {
      const m = new THREE.Mesh(getGeo(w, h, d), mat);
      m.castShadow = cast;
      m.receiveShadow = receive;
      return m;
    };

    const terraceY = 2.0; // courtyard plateau height above valley floor (worldY ≈ 5.0)
    const wallH = 8.5;
    const arrowSlitMat = new THREE.MeshBasicMaterial({ color: 0x1e242c });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.65,
      roughness: 0.35,
    });
    const chimneyMat = this.mcMats.cobblestone;
    const horseWhiteMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    const horseBrownMat = new THREE.MeshLambertMaterial({ color: 0x6b4423 });
    const horseManeMat = new THREE.MeshLambertMaterial({ color: 0x2d1b10 });
    const sheepWoolMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const flowerRedMat = new THREE.MeshLambertMaterial({ color: 0xdc2626 });
    const flowerYellowMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const stemMat = new THREE.MeshLambertMaterial({ color: 0x4a7c2c });
    const grassBladeMat = new THREE.MeshLambertMaterial({ color: 0x5da832 });
    const torchFlameMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const torchCoreMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

    // 1. Coastal Sea Backdrop & Lush Meadow Floor
    const seaWater = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 125),
      this.mcMats.water
    );
    seaWater.rotation.x = -Math.PI * 0.5;
    seaWater.position.set(0, 0.25, -104);
    this.farSceneryGroup.add(seaWater);
    this.riverWater = seaWater;

    // Compact meadow pad under the arena enclosure for Medium view distance
    const arenaMeadow = new THREE.Mesh(
      new THREE.PlaneGeometry(142, 68),
      this.mcMats.valleyGrass
    );
    arenaMeadow.rotation.x = -Math.PI * 0.5;
    arenaMeadow.position.set(0, 0.0, -10);
    arenaMeadow.receiveShadow = true;
    this.arenaSceneryGroup.add(arenaMeadow);

    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 132),
      this.mcMats.valleyGrass
    );
    meadow.rotation.x = -Math.PI * 0.5;
    meadow.position.set(0, -0.02, 24);
    meadow.receiveShadow = true;
    this.farSceneryGroup.add(meadow);

    // Coastal sandy/stone seawall rim behind the rear curtain wall
    const seawallRim = makeBox(142, 1.4, 4.5, this.mcMats.cobblestone, { receive: true });
    seawallRim.position.set(0, 0.7, -40.5);
    this.farSceneryGroup.add(seawallRim);

    // Raised Town Courtyard Plateau (X: -62..+62, Z: -37..-10)
    const courtyard = makeBox(126, terraceY, 28, this.mcMats.grassBlock, { receive: true });
    courtyard.position.set(0, terraceY * 0.5, -24);
    this.arenaSceneryGroup.add(courtyard);

    // 2. Neat Medieval Stone-Brick Road Network & Town Plaza
    const roadY = terraceY + 0.08;
    const addRoad = (x, z, w, d) => {
      const strip = makeBox(w, 0.16, d, this.mcMats.stoneBricks, { receive: true });
      strip.position.set(x, roadY, z);
      this.farSceneryGroup.add(strip);
    };
    // Main East-West avenue
    addRoad(0, -16.5, 114, 3.2);
    // Secondary back lane inside the walls
    addRoad(0, -31.5, 112, 2.2);
    // Fit the connecting stones between the avenues so crossing faces don't compete for depth.
    for (const ax of [-35.5, -18, 0, 18, 35.5]) {
      for (const [from, to] of [[-33.5, -32.6], [-30.4, -18.1], [-14.9, -11.5]]) {
        addRoad(ax, (from + to) / 2, 2.8, to - from);
      }
    }
    // Central cobblestone plaza
    const plaza = makeBox(12, 0.18, 10, this.mcMats.cobblestone, { receive: true });
    plaza.position.set(0, roadY + 0.01, -24);
    this.farSceneryGroup.add(plaza);

    // Central Town Well / Fountain with timber canopy
    const well = new THREE.Group();
    well.position.set(0, terraceY + 0.18, -24);
    const wellBase = makeBox(3.0, 1.0, 3.0, this.mcMats.stoneBricks, { cast: true });
    wellBase.position.y = 0.5;
    const wellWater = new THREE.Mesh(getGeo(1.8, 0.85, 1.8), this.mcMats.water);
    wellWater.position.y = 0.65;
    well.add(wellBase, wellWater);
    for (const [px, pz] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
      const post = makeBox(0.28, 2.4, 0.28, this.mcMats.darkOakLog, { cast: true });
      post.position.set(px, 2.1, pz);
      well.add(post);
    }
    const wellRoof1 = makeBox(3.6, 0.55, 3.6, this.mcMats.sprucePlanks, { cast: true });
    wellRoof1.position.y = 3.45;
    const wellRoof2 = makeBox(2.2, 0.55, 2.2, this.mcMats.sprucePlanks, { cast: true });
    wellRoof2.position.y = 4.0;
    well.add(wellRoof1, wellRoof2);
    this.farSceneryGroup.add(well);

    // 3. Helper: Half-Timbered Medieval Voxel Cottage
    const buildHalfTimberCottage = ({ w = 5.4, d = 4.6, wallH = 3.2, roofMat = this.mcMats.sprucePlanks, rotateY = 0 }) => {
      const g = new THREE.Group();
      // Stone foundation
      const base = makeBox(w + 0.3, 0.7, d + 0.3, this.mcMats.stoneBricks, { cast: true });
      base.position.y = 0.35;
      g.add(base);
      // Cream plaster main body
      const body = makeBox(w, wallH, d, this.mcMats.plasterWall, { cast: true });
      body.position.y = 0.7 + wallH * 0.5;
      g.add(body);
      // Dark oak vertical corner timber beams
      for (const cx of [-w * 0.5, w * 0.5]) {
        for (const cz of [-d * 0.5, d * 0.5]) {
          const beam = makeBox(0.36, wallH + 0.1, 0.36, this.mcMats.darkOakLog);
          beam.position.set(cx, 0.7 + wallH * 0.5, cz);
          g.add(beam);
        }
      }
      // Horizontal oak cross-beam
      const cross = makeBox(w + 0.14, 0.28, d + 0.14, this.mcMats.darkOakLog);
      cross.position.y = 0.7 + wallH * 0.55;
      g.add(cross);
      // Wooden door & warm glowing windows
      const door = makeBox(0.95, 1.65, 0.2, this.mcMats.darkOakLog);
      door.position.set(0, 1.5, d * 0.5 + 0.06);
      const winL = makeBox(0.75, 0.75, 0.18, windowGlowMat, { receive: false });
      winL.position.set(-w * 0.28, 2.35, d * 0.5 + 0.05);
      const winR = makeBox(0.75, 0.75, 0.18, windowGlowMat, { receive: false });
      winR.position.set(w * 0.28, 2.35, d * 0.5 + 0.05);
      g.add(door, winL, winR);
      // Stepped voxel pitched gable roof with overhanging eaves
      const roofBaseY = 0.7 + wallH;
      const steps = 4;
      for (let s = 0; s < steps; s++) {
        const tierD = d + 1.0 - s * 1.15;
        if (tierD <= 0.4) break;
        const slab = makeBox(w + 1.0, 0.58, tierD, roofMat, { cast: true });
        slab.position.y = roofBaseY + 0.25 + s * 0.56;
        g.add(slab);
      }
      // Stone chimney
      const chimney = makeBox(0.85, 2.4, 0.85, chimneyMat);
      chimney.position.set(w * 0.28, roofBaseY + 1.6, -d * 0.18);
      g.add(chimney);

      g.rotation.y = rotateY;
      return g;
    };

    const cottages = [
      { x: -46, z: -24, w: 6.0, d: 4.8, wallH: 3.4, roofMat: this.mcMats.sprucePlanks, rotateY: 0 },
      { x: -46, z: -12.5, w: 5.2, d: 4.4, wallH: 3.0, roofMat: this.mcMats.oakPlanks, rotateY: Math.PI },
      { x: -27, z: -24.5, w: 5.6, d: 4.6, wallH: 3.3, roofMat: this.mcMats.sprucePlanks, rotateY: 0 },
      { x: -9.5, z: -24.5, w: 5.6, d: 4.8, wallH: 3.5, roofMat: this.mcMats.sprucePlanks, rotateY: 0 },
      { x: 9.5, z: -24.5, w: 5.6, d: 4.8, wallH: 3.5, roofMat: this.mcMats.oakPlanks, rotateY: 0 },
      { x: 27, z: -24.5, w: 5.6, d: 4.6, wallH: 3.3, roofMat: this.mcMats.oakPlanks, rotateY: 0 },
      { x: 46, z: -12.5, w: 5.2, d: 4.4, wallH: 3.0, roofMat: this.mcMats.sprucePlanks, rotateY: Math.PI },
      { x: 46, z: -24, w: 6.0, d: 4.8, wallH: 3.4, roofMat: this.mcMats.oakPlanks, rotateY: 0 },
    ];
    for (const c of cottages) {
      const mesh = buildHalfTimberCottage(c);
      mesh.position.set(c.x, terraceY, c.z);
      this.farSceneryGroup.add(mesh);
    }

    // 4. Cultivated Fenced Crop Gardens, Horse Paddocks & Village Props
    const buildCropPlot = (cx, cz, w, d) => {
      const g = new THREE.Group();
      g.position.set(cx, terraceY, cz);
      const soil = makeBox(w, 0.22, d, this.mcMats.farmland);
      soil.position.y = 0.11;
      g.add(soil);
      // Alternating bright green crop strips + irrigation channel
      const crop1 = makeBox(w * 0.36, 0.26, d - 0.6, this.mcMats.cropGreens);
      crop1.position.set(-w * 0.26, 0.22, 0);
      const crop2 = makeBox(w * 0.36, 0.26, d - 0.6, this.mcMats.cropGreens);
      crop2.position.set(w * 0.26, 0.22, 0);
      const channel = new THREE.Mesh(getGeo(0.55, 0.24, d - 0.6), this.mcMats.water);
      channel.position.set(0, 0.2, 0);
      g.add(crop1, crop2, channel);
      // Low oak perimeter fence rails
      for (const fz of [-d * 0.5, d * 0.5]) {
        const rail = makeBox(w + 0.15, 0.16, 0.14, this.mcMats.oakPlanks);
        rail.position.set(0, 0.58, fz);
        g.add(rail);
      }
      for (const fx of [-w * 0.5, w * 0.5]) {
        const rail = makeBox(0.14, 0.16, d + 0.15, this.mcMats.oakPlanks);
        rail.position.set(fx, 0.58, 0);
        g.add(rail);
      }
      for (const px of [-w * 0.5, 0, w * 0.5]) {
        for (const pz of [-d * 0.5, d * 0.5]) {
          const post = makeBox(0.22, 0.85, 0.22, this.mcMats.oakPlanks);
          post.position.set(px, 0.425, pz);
          g.add(post);
        }
      }
      this.farSceneryGroup.add(g);
    };

    buildCropPlot(-9.5, -12.8, 7.2, 3.6);
    buildCropPlot(9.5, -12.8, 7.2, 3.6);
    buildCropPlot(-54, -22, 5.2, 6.2);
    buildCropPlot(54, -22, 5.2, 6.2);

    // Blocky voxel horse & sheep helpers
    const buildVoxelHorse = (coatMat, x, z, rotY = 0) => {
      const h = new THREE.Group();
      h.position.set(x, terraceY, z);
      h.rotation.y = rotY;
      const body = makeBox(0.75, 0.72, 1.35, coatMat);
      body.position.y = 1.02;
      const neck = makeBox(0.45, 0.72, 0.45, coatMat);
      neck.position.set(0, 1.52, 0.56);
      const head = makeBox(0.42, 0.38, 0.66, coatMat);
      head.position.set(0, 1.72, 0.88);
      const mane = makeBox(0.16, 0.68, 0.18, horseManeMat);
      mane.position.set(0, 1.55, 0.36);
      h.add(body, neck, head, mane);
      for (const [lx, lz] of [[-0.24, -0.46], [0.24, -0.46], [-0.24, 0.46], [0.24, 0.46]]) {
        const leg = makeBox(0.22, 0.68, 0.22, coatMat);
        leg.position.set(lx, 0.34, lz);
        h.add(leg);
      }
      this.farSceneryGroup.add(h);
    };
    const buildVoxelSheep = (x, z, rotY = 0) => {
      const s = new THREE.Group();
      s.position.set(x, terraceY, z);
      s.rotation.y = rotY;
      const body = makeBox(0.68, 0.62, 0.92, sheepWoolMat);
      body.position.y = 0.62;
      const head = makeBox(0.4, 0.38, 0.44, horseBrownMat);
      head.position.set(0, 0.74, 0.58);
      s.add(body, head);
      this.farSceneryGroup.add(s);
    };

    buildVoxelHorse(horseWhiteMat, -39.5, -24.5, 0.5);
    buildVoxelHorse(horseBrownMat, -41.2, -21.5, -0.8);
    buildVoxelHorse(horseWhiteMat, 39.5, -24.5, -0.6);
    buildVoxelHorse(horseBrownMat, 41.2, -21.8, 0.9);
    buildVoxelSheep(-13.8, -28.5, 0.4);
    buildVoxelSheep(-12.2, -29.2, -1.1);
    buildVoxelSheep(13.2, -28.6, 1.3);

    // Golden Hay Bale stacks near cottages
    for (const [hx, hz] of [[-32, -27], [-31, -27], [32, -27], [31, -27], [-50, -14], [50, -14]]) {
      const hay = makeBox(1.0, 1.0, 1.0, this.mcMats.hayBale);
      hay.position.set(hx, terraceY + 0.5, hz);
      this.farSceneryGroup.add(hay);
    }

    // Warm Glowing Street Lanterns at town road intersections
    const addStreetLantern = (x, z, yBase = terraceY) => {
      const l = new THREE.Group();
      l.position.set(x, yBase, z);
      const post = makeBox(0.24, 2.3, 0.24, this.mcMats.darkOakLog);
      post.position.y = 1.15;
      const arm = makeBox(0.65, 0.18, 0.18, this.mcMats.darkOakLog);
      arm.position.set(0.22, 2.25, 0);
      const bulb = makeBox(0.38, 0.42, 0.38, this.mcMats.lantern, { receive: false });
      bulb.position.set(0.42, 1.98, 0);
      l.add(post, arm, bulb);
      this.farSceneryGroup.add(l);
    };
    for (const lx of [-37.5, -20, -2.5, 16, 33.5]) {
      addStreetLantern(lx, -18.5);
    }

    // 5. Grand Fortified Outer Curtain Wall, Crenellated Watchtowers & Pennants
    const merlonPositions = [];
    const corbelPositions = [];

    // Rear curtain wall (Z = -36, X = -62..+62)
    const rearWall = makeBox(124, wallH, 2.8, this.mcMats.stoneBricks, { cast: true });
    rearWall.position.set(0, terraceY + wallH * 0.5, -36);
    this.arenaSceneryGroup.add(rearWall);

    // Side flanking walls (X = ±62, Z = -36..-11)
    const sideWallLen = 25;
    for (const sx of [-62, 62]) {
      const sw = makeBox(2.8, wallH, sideWallLen, this.mcMats.stoneBricks, { cast: true });
      sw.position.set(sx, terraceY + wallH * 0.5, -23.5);
      this.arenaSceneryGroup.add(sw);
    }

    // Arrow slits along rear wall
    for (let sx = -54; sx <= 54; sx += 12) {
      if (Math.abs(sx) < 10) continue;
      const slit = new THREE.Mesh(getGeo(0.55, 2.1, 0.25), arrowSlitMat);
      slit.position.set(sx, terraceY + wallH * 0.55, -34.55);
      this.arenaSceneryGroup.add(slit);
    }

    // Collect merlons & corbels along rear wall and side walls for InstancedMesh
    for (let mx = -60; mx <= 60; mx += 2.4) {
      corbelPositions.push([mx, terraceY + wallH - 0.35, -34.55]);
      if (Math.round(mx / 2.4) % 2 === 0) {
        merlonPositions.push([mx, terraceY + wallH + 0.65, -34.95]);
        merlonPositions.push([mx, terraceY + wallH + 0.65, -37.05]);
      }
    }
    for (const sx of [-62, 62]) {
      for (let mz = -34; mz <= -12; mz += 2.4) {
        corbelPositions.push([sx + (sx < 0 ? 1.45 : -1.45), terraceY + wallH - 0.35, mz]);
        if (Math.round(mz / 2.4) % 2 === 0) {
          merlonPositions.push([sx - 1.05, terraceY + wallH + 0.65, mz]);
          merlonPositions.push([sx + 1.05, terraceY + wallH + 0.65, mz]);
        }
      }
    }

    // Instanced merlons & corbels (low draw call count)
    const merlonInst = new THREE.InstancedMesh(getGeo(1.15, 1.3, 0.85), this.mcMats.stoneBricks, merlonPositions.length);
    const corbelInst = new THREE.InstancedMesh(getGeo(1.0, 0.65, 0.65), this.mcMats.cobblestone, corbelPositions.length);
    merlonInst.castShadow = true;
    merlonInst.receiveShadow = true;
    const dummy = this._dummyObj;
    merlonPositions.forEach(([x, y, z], idx) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      merlonInst.setMatrixAt(idx, dummy.matrix);
    });
    corbelPositions.forEach(([x, y, z], idx) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      corbelInst.setMatrixAt(idx, dummy.matrix);
    });
    merlonInst.instanceMatrix.needsUpdate = true;
    corbelInst.instanceMatrix.needsUpdate = true;
    this.arenaSceneryGroup.add(merlonInst, corbelInst);

    // Helper: Waving Two-Tone Pennant Flagpole
    const addPennantPole = (parent, x, y, z, side = 0, scale = 1.0) => {
      const pole = makeBox(0.24 * scale, 4.8 * scale, 0.24 * scale, this.mcMats.darkOakLog, { cast: true });
      pole.position.set(x, y + 2.4 * scale, z);
      parent.add(pole);

      const flagMat = side === 0 ? this.mcMats.pennantBlue : this.mcMats.pennantRed;
      const flagGeo = new THREE.BoxGeometry(3.4 * scale, 1.35 * scale, 0.12);
      flagGeo.translate(1.7 * scale, 0, 0);
      const flag = new THREE.Mesh(flagGeo, flagMat);
      flag.position.set(x, y + 3.95 * scale, z);
      flag.castShadow = true;
      parent.add(flag);
      this.sceneryFlags.push({ mesh: flag, phase: x * 0.13 + z * 0.17 });
    };

    // Helper: Crenellated Stone-Brick Watchtower
    const addWatchtower = (x, z, tw = 5.4, th = 12.2, pennantSide = 0) => {
      const t = new THREE.Group();
      t.position.set(x, terraceY, z);
      const shaft = makeBox(tw, th, tw, this.mcMats.stoneBricks, { cast: true });
      shaft.position.y = th * 0.5;
      const collar = makeBox(tw + 1.0, 1.0, tw + 1.0, this.mcMats.cobblestone, { cast: true });
      collar.position.y = th + 0.35;
      const slitF = new THREE.Mesh(getGeo(0.55, 1.9, 0.22), arrowSlitMat);
      slitF.position.set(0, th * 0.65, tw * 0.5 + 0.04);
      t.add(shaft, collar, slitF);
      // Corner & side battlements on watchtower crown
      const half = (tw + 1.0) * 0.5 - 0.55;
      for (const bx of [-half, 0, half]) {
        for (const bz of [-half, 0, half]) {
          if (bx === 0 && bz === 0) continue;
          const m = makeBox(1.05, 1.25, 1.05, this.mcMats.stoneBricks, { cast: true });
          m.position.set(bx, th + 1.45, bz);
          t.add(m);
        }
      }
      addPennantPole(t, 0, th + 0.85, 0, pennantSide, 1.0);
      this.arenaSceneryGroup.add(t);
    };

    // 6 Rear curtain wall watchtowers + 2 front corner bastions
    addWatchtower(-62, -36, 5.8, 13.0, 0);
    addWatchtower(-38, -36, 5.2, 12.0, 0);
    addWatchtower(-16, -36, 5.2, 12.2, 0);
    addWatchtower(16, -36, 5.2, 12.2, 1);
    addWatchtower(38, -36, 5.2, 12.0, 1);
    addWatchtower(62, -36, 5.8, 13.0, 1);
    addWatchtower(-62, -11, 5.4, 11.4, 0);
    addWatchtower(62, -11, 5.4, 11.4, 1);

    // 6. Signature Tall Central Citadel Keep with Blue-Slate Stepped Gable Hall Roof
    this.backdropTerraceY = terraceY;
    this.backdropCommandersGroup = new THREE.Group();
    this.backdropCommandersGroup.name = 'backdropCommandersCastles';
    this.backdropCastles = [];
    this._backdropCastleKey = '';
    this.farSceneryGroup.add(this.backdropCommandersGroup);
    const keep = new THREE.Group();
    keep.position.set(0, terraceY, -37.5);
    const keepBase = makeBox(15, 13.5, 10.5, this.mcMats.stoneBricks, { cast: true });
    keepBase.position.y = 6.75;
    keep.add(keepBase);
    // Warm arched hall glow window
    const keepWin = makeBox(2.2, 3.0, 0.3, windowGlowMat, { receive: false });
    keepWin.position.set(0, 7.2, 5.3);
    keep.add(keepWin);
    // Blue-slate stepped gable hall roof
    for (let s = 0; s < 5; s++) {
      const rw = 16.2 - s * 2.1;
      const rd = 11.4 - s * 1.1;
      const tier = makeBox(rw, 0.95, rd, this.mcMats.blueSlate, { cast: true });
      tier.position.y = 13.8 + s * 0.92;
      keep.add(tier);
    }
    // Tall central upper watchtower rising behind the blue-slate hall
    const upperTower = makeBox(6.8, 12.5, 6.8, this.mcMats.stoneBricks, { cast: true });
    upperTower.position.set(0, 21.0, -0.8);
    const upperCollar = makeBox(8.0, 1.1, 8.0, this.mcMats.cobblestone, { cast: true });
    upperCollar.position.set(0, 27.6, -0.8);
    keep.add(upperTower, upperCollar);
    for (const bx of [-3.4, 0, 3.4]) {
      for (const bz of [-3.4, 0, 3.4]) {
        if (bx === 0 && bz === 0) continue;
        const m = makeBox(1.2, 1.4, 1.2, this.mcMats.stoneBricks, { cast: true });
        m.position.set(bx, 28.8, -0.8 + bz);
        keep.add(m);
      }
    }
    addPennantPole(keep, 0, 28.1, -0.8, 1, 1.35);

    // Front viewing balcony on central keep for cheering spectators
    const keepBalcony = makeBox(14.8, 0.9, 2.6, this.mcMats.stoneBricks, { cast: true });
    keepBalcony.position.set(0, wallH - 0.45, 5.9);
    const keepParapet = makeBox(14.8, 0.75, 0.55, this.mcMats.cobblestone, { cast: true });
    keepParapet.position.set(0, wallH + 0.35, 6.95);
    keep.add(keepBalcony, keepParapet);
    this.arenaSceneryGroup.add(keep);

    // Mount the scoreboard on its own group so Low view distance shows only the board + piers.
    this.scoreboardGroup.position.set(0, terraceY, -37.5);
    this._buildScoreboard(this.scoreboardGroup, makeBox);
    this._batchSceneryBoxes(this.scoreboardGroup.children.slice(), this.scoreboardGroup);
    this._batchSceneryBoxes(this.arenaSceneryGroup.children.slice(), this.arenaSceneryGroup);
    this._batchSceneryBoxes(this.farSceneryGroup.children.slice(), this.farSceneryGroup);

    // 6b. Cheering Voxel Spectator Crowd Packed Along Walls, Towers & Keep
    this.crowdMembers = [];
    this.cheerStart = [-Infinity, -Infinity];
    const crowdRand = makePrng(9001);
    const leftTunics = [0x2563eb, 0x3b82f6, 0x0ea5e9, 0xf8fafc, 0xfacc15, 0x1d4ed8];
    const rightTunics = [0xdc2626, 0xef4444, 0xf97316, 0xf8fafc, 0xfacc15, 0xb91c1c];
    const centerTunics = [0xf59e0b, 0x10b981, 0x8b5cf6, 0x2563eb, 0xdc2626, 0xf8fafc];
    const headTones = [0xe8be9e, 0xd9a77e, 0xc68e62, 0xf2cfb3, 0x6b4423, 0x3b2820];

    const addSpectator = (x, y, z, rotY = 0, sideHint = null, ringside = false) => {
      const side = sideHint !== null ? sideHint : (x < -5 ? 0 : (x > 5 ? 1 : 2));
      const pool = side === 0 ? leftTunics : (side === 1 ? rightTunics : centerTunics);
      const tunicHex = pool[Math.floor(crowdRand() * pool.length)];
      const headHex = headTones[Math.floor(crowdRand() * headTones.length)];
      const hasFlag = crowdRand() < (ringside ? 0.24 : 0.4);
      const flagHex = side === 0 ? 0x3b82f6 : (side === 1 ? 0xef4444 : (crowdRand() < 0.5 ? 0x3b82f6 : 0xef4444));
      const expression = Math.floor(crowdRand() * 4);
      const accessoryRoll = crowdRand();
      this.crowdMembers.push({
        x,
        y,
        z,
        rotY,
        side,
        ringside,
        phase: x * 0.19 + z * 0.11 + crowdRand() * 1.4,
        speed: 5.8 + crowdRand() * 2.8,
        hopAmp: 0.22 + crowdRand() * 0.2,
        hasFlag,
        tunicHex,
        headHex,
        armHex: tunicHex,
        flagHex,
        expression,
        hat: accessoryRoll < 0.12 ? 'crown' : accessoryRoll < 0.36 ? 'cap' : null,
        prop: hasFlag || !ringside ? null : accessoryRoll > 0.82 ? 'drum' : accessoryRoll > 0.63 ? 'snack' : null,
      });
    };

    const wallWalkY = terraceY + wallH;

    // Rear curtain wall walkway (two staggered rows facing the battlefield)
    for (let x = -58; x <= 58; x += 1.35) {
      if (Math.abs(x + 38) < 2.9 || Math.abs(x - 38) < 2.9) continue;
      if (Math.abs(x + 16) < 2.9 || Math.abs(x - 16) < 2.9) continue;
      if (Math.abs(x) < 7.6) continue;
      addSpectator(x, wallWalkY, -35.65, 0);
      if (Math.round(x * 10) % 2 === 0) {
        addSpectator(x + 0.45, wallWalkY, -36.45, 0);
      }
    }

    // Central keep front balcony
    for (let x = -6.4; x <= 6.4; x += 1.15) {
      addSpectator(x, wallWalkY, -31.5, 0, 2);
    }

    // Central upper tower crown
    const upperCrownY = terraceY + 28.15;
    for (const [tx, tz] of [[-2.2, -35.7], [0, -35.5], [2.2, -35.7], [-2.8, -37.2], [2.8, -37.2]]) {
      addSpectator(tx, upperCrownY, tz, 0, 2);
    }

    // Side flanking walls
    for (let z = -32; z <= -14.5; z += 1.7) {
      addSpectator(-61.5, wallWalkY, z, Math.PI * 0.5, 0);
      addSpectator(61.5, wallWalkY, z, -Math.PI * 0.5, 1);
    }

    // All 8 watchtower rooftops (6 spectators each)
    const towerSpecs = [
      [-62, -36, 13.0, 0], [-38, -36, 12.0, 0], [-16, -36, 12.2, 0],
      [16, -36, 12.2, 1], [38, -36, 12.0, 1], [62, -36, 13.0, 1],
      [-62, -11, 11.4, 0], [62, -11, 11.4, 1],
    ];
    for (const [tx, tz, th, side] of towerSpecs) {
      const ty = terraceY + th + 0.85;
      const rot = tz > -20 ? (tx < 0 ? Math.PI * 0.35 : -Math.PI * 0.35) : 0;
      const offsets = [
        [-1.6, 1.5], [0, 1.65], [1.6, 1.5],
        [-1.7, 0.2], [1.7, 0.2], [0, -1.35],
      ];
      for (const [ox, oz] of offsets) {
        addSpectator(tx + ox, ty, tz + oz, rot, side);
      }
    }

    // Keep the stands below the rear curtain wall, with a clear approach to the arena.
    const arenaStands = [];
    const forestStands = [];
    const frontRow = -28.4;
    const railZ = frontRow + 1.08;
    for (const side of [0,1]) {
      const sign = side ? 1 : -1;
      const team = side ? 0xc32a3a : 0x215ac7;
      const edge = side ? 0xffbb45 : 0x8ee5ff;
      for (const section of [0,1]) {
        const cx = sign * (14.7 + section*14.5);
        for (let row=0; row<3; row++) {
          const y = 8.4 + row*1.35;
          const z = frontRow - row*1.95;
          arenaStands.push([0x69412e,cx,y/2,z, 13.9,y,1.95], [0xb47748,cx,y-0.13,z, 14,0.26,2]);
          for (let seat=0; seat<9; seat++) {
            const x = cx + (seat-4)*1.49 + (row%2 ? 0.24 : -0.12);
            addSpectator(x,y,z,-x*0.015,side,true);
          }
        }
        arenaStands.push([team,cx,7.52,railZ, 13.9,1.78,0.2], [edge,cx,6.7,railZ+0.15, 13.9,0.18,0.16],
          [0x633728,cx,8.74,railZ, 14,0.22,0.28]);
        for (let k=-3;k<=3;k++) {
          const x = cx + 2*k;
          arenaStands.push([edge,x,7.58,railZ+0.13, 0.8,0.64,0.15],[edge,x,7.15,railZ+0.13, 0.4,0.24,0.15]);
        }
        for (const dx of [-6.8,0,6.8]) {
          arenaStands.push([0x543225,cx+dx,5.6,railZ+0.07, 0.34,6.9,0.34],[0xffce71,cx+dx,9.22,railZ+0.07, 0.48,0.48,0.48]);
        }
      }
    }
    for (const side of [-1, 1]) {
      const centerX = side * FOREST_STANDS.x;
      const team = side < 0 ? 0 : 1;
      for (let row = 0; row < 2; row++) {
        const z = FOREST_STANDS.z + row * 1.8;
        const height = FOREST_STANDS.firstStep + row * 0.85;
        forestStands.push([0x785036, centerX, terraceY + height / 2, z, 10.5, height, 1.8]);
        for (let seat = 0; seat < 6; seat++) {
          const x = centerX + (seat - 2.5) * 1.55;
          addSpectator(x, terraceY + height, z, Math.PI + side * 0.31, team, true);
        }
      }
    }
    this.arenaSceneryGroup.add(voxelProp(arenaStands, new THREE.MeshLambertMaterial()));
    this.farSceneryGroup.add(voxelProp(forestStands, new THREE.MeshLambertMaterial()));

    this.crowdThrowers = [0, 1].map((side) => this.crowdMembers.filter((m) =>
      m.ringside && m.side === side && !m.hasFlag && !m.prop));
    const crowdCount = this.crowdMembers.length;
    const flagMembers = this.crowdMembers.filter((m) => m.hasFlag);
    const crowdMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const flagMat = new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide });

    const tunic = createPixelTexture(16, ctx => {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 16, 16);
      ctx.fillStyle = '#bbb6a9'; ctx.fillRect(0, 2, 16, 2);
      ctx.fillStyle = '#615750'; ctx.fillRect(0, 12, 16, 2);
      ctx.fillStyle = '#fff0ad'; ctx.fillRect(7, 11, 3, 4);
    });
    this.crowdBodyInst = new THREE.InstancedMesh(getGeo(0.58, 0.86, 0.36),
      new THREE.MeshLambertMaterial({ map: tunic }), crowdCount);
    const faceCounts = [0, 0, 0, 0];
    for (const member of this.crowdMembers) member.headIndex = faceCounts[member.expression]++;
    const headGeo = getGeo(0.56, 0.56, 0.56).clone();
    const headUV = headGeo.attributes.uv;
    for (let face = 0; face < 6; face++) {
      if (face === 4) continue; // The spectators face +Z in local space.
      for (let vertex = 0; vertex < 4; vertex++) headUV.setXY(face * 4 + vertex, 0.5 / 16, face === 3 ? 0.5 / 16 : 15.5 / 16);
    }
    this.crowdHeads = faceCounts.map((count, expression) => {
      const map = createPixelTexture(16, ctx => {
        ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 16, 16);
        ctx.fillStyle = ['#593923', '#3c2926', '#be733d', '#6a5563'][expression];
        ctx.fillRect(0, 0, 16, 3 + expression % 2);
        ctx.fillRect(expression * 2, 3, 5, 3);
        ctx.fillStyle = '#211a22';
        ctx.fillRect(3, 7, 3, 2); ctx.fillRect(10, 7, 3, expression === 2 ? 1 : 2);
        ctx.fillRect(6, 11, 4, expression === 1 ? 4 : 2);
        if (expression === 0 || expression === 2) {
          ctx.fillRect(5, 10, 1, 2); ctx.fillRect(10, 10, 1, 2);
        }
        ctx.fillStyle = '#eea3a0'; ctx.fillRect(2, 10, 2, 1); ctx.fillRect(12, 10, 2, 1);
      });
      return new THREE.InstancedMesh(headGeo, new THREE.MeshLambertMaterial({ map }), count);
    });
    this.crowdLeftArmInst = new THREE.InstancedMesh(getGeo(0.2, 0.62, 0.2), crowdMat, crowdCount);
    this.crowdRightArmInst = new THREE.InstancedMesh(getGeo(0.2, 0.62, 0.2), crowdMat, crowdCount);
    this.crowdFlagInst = new THREE.InstancedMesh(getGeo(0.66, 0.43, 0.08), flagMat, Math.max(1, flagMembers.length));
    this.crowdPoles = new THREE.InstancedMesh(getGeo(0.06,0.85,0.06), new THREE.MeshLambertMaterial({color:0x623e27}),flagMembers.length);
    const costumeParts = {
      crown: [[0xe8aa40, 0, 0.29, 0, 0.63, 0.13, 0.6],
        [0xffdb73, -0.23, 0.39, 0.22, 0.13, 0.15, 0.13], [0xffdb73, 0.23, 0.39, 0.22, 0.13, 0.15, 0.13],
        [0xffdb73, 0, 0.41, 0.22, 0.15, 0.19, 0.13]],
      cap: [[0x454d6d, 0, 0.29, 0, 0.62, 0.17, 0.6], [0x8e9abd, 0, 0.24, 0.31, 0.59, 0.08, 0.25]],
      drum: [[0x8d482c, 0, 0.54, 0.34, 0.44, 0.31, 0.31],
        [0xf2ce92, 0, 0.71, 0.34, 0.47, 0.07, 0.35], [0xe4ad49, 0, 0.4, 0.34, 0.46, 0.08, 0.33]],
      snack: [[0xc67a34, 0, 0.49, 0, 0.22, 0.36, 0.2], [0xf5ce75, 0, 0.68, 0, 0.16, 0.15, 0.15]],
    };
    const parts = [];
    for (const m of this.crowdMembers) {
      for (const kind of [m.hat, m.prop].filter(Boolean)) {
        m[`${kind}Index`] = parts.length;
        parts.push(...costumeParts[kind]);
      }
    }
    this.crowdCostumeParts = costumeParts;
    this.crowdCostumes = voxelProp(parts, crowdMat);
    this.crowdCostumes.frustumCulled = false;
    this._crowdPartMatrix = new THREE.Matrix4();

    const tmpColor = new THREE.Color();
    let flagIdx = 0;
    for (let i = 0; i < crowdCount; i++) {
      const m = this.crowdMembers[i];
      tmpColor.setHex(m.tunicHex);
      this.crowdBodyInst.setColorAt(i, tmpColor);
      tmpColor.setHex(m.headHex);
      this.crowdHeads[m.expression].setColorAt(m.headIndex, tmpColor);
      tmpColor.setHex(m.armHex);
      this.crowdLeftArmInst.setColorAt(i, tmpColor);
      this.crowdRightArmInst.setColorAt(i, tmpColor);
      if (m.hasFlag) {
        m.flagIdx = flagIdx;
        tmpColor.setHex(m.flagHex);
        this.crowdFlagInst.setColorAt(flagIdx, tmpColor);
        flagIdx++;
      } else {
        m.flagIdx = -1;
      }
    }
    this.crowdFlagInst.count = flagIdx;
    this.crowdBodyInst.instanceColor.needsUpdate = true;
    for (const heads of this.crowdHeads) if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
    this.crowdLeftArmInst.instanceColor.needsUpdate = true;
    this.crowdRightArmInst.instanceColor.needsUpdate = true;
    this.crowdFlagInst.instanceColor.needsUpdate = true;
    this.crowdMeshes = [
      this.crowdBodyInst,
      ...this.crowdHeads,
      this.crowdLeftArmInst,
      this.crowdRightArmInst,
      this.crowdPoles,
      this.crowdFlagInst,
      this.crowdCostumes,
    ];
    this.arenaSceneryGroup.add(...this.crowdMeshes);

    const landscapeStart = this.farSceneryGroup.children.length;
    // Subtle distant coastal cliff islands far left & right (keep horizon open!)
    const addCoastalIsland = (cx, cz, w, d, h) => {
      const isl = new THREE.Group();
      const b1 = makeBox(w, h * 0.55, d, this.mcMats.stone);
      b1.position.y = h * 0.275;
      const b2 = makeBox(w * 0.72, h * 0.45, d * 0.72, this.mcMats.grassBlock);
      b2.position.y = h * 0.775;
      isl.add(b1, b2);
      isl.position.set(cx, 0, cz);
      this.farSceneryGroup.add(isl);
    };
    addCoastalIsland(-118, -112, 34, 22, 8);
    addCoastalIsland(118, -114, 36, 24, 9);

    // Two staggered headlands frame the harbour. Keep the centre low behind the keep.
    const ridgeRandom = makePrng(8192);
    const cliff = new THREE.MeshLambertMaterial({ color: 0x7891b3 });
    const foothill = new THREE.MeshLambertMaterial({ color: 0x608c8c });
    const snowcap = new THREE.MeshLambertMaterial({ color: 0xeaf5ff });
    for (const sign of [-1, 1]) {
      for (let column = 0; column < 36; column++) {
        const x = 10 + column * 4;
        const peak = Math.max(0, 30 - Math.abs(x - (53 + sign * 7)) * 0.86,
          35 - Math.abs(x - (93 - sign * 6)) * 0.68, 24 - Math.abs(x - 137) * 0.76);
        const h = Math.round((8 + peak + ridgeRandom() * 5) / 2) * 2;
        const z = -139 + Math.round(ridgeRandom() * 3);
        const rock = makeBox(4, h, 13, cliff, { receive: false });
        rock.position.set(sign * x, h / 2, z);
        this.farSceneryGroup.add(rock);
        if (h >= 32) {
          const cap = makeBox(4, 2, 13, snowcap, { receive: false });
          cap.position.set(sign * x, h + 1, z);
          this.farSceneryGroup.add(cap);
        }
        const bankH = Math.round(h * 0.38 + 3 * Math.sin(column * 0.65 + sign));
        const bank = makeBox(4, bankH, 13, foothill, { receive: false });
        bank.position.set(sign * x, bankH / 2, z + 13);
        this.farSceneryGroup.add(bank);
      }
    }

    // 7. Authentic Minecraft Voxel Trees (Oak, Birch, Spruce)
    const buildVoxelTree = (type) => {
      const tree = new THREE.Group();
      if (type === 'spruce') {
        const trunk = makeBox(1, 5, 1, this.mcMats.spruceLog, { cast: true });
        trunk.position.y = 2.5;
        tree.add(trunk);
        for (const [w, h, d, y] of [[5, 1, 5, 3.5], [3, 1, 3, 4.5], [5, 1, 5, 5.5], [3, 1, 3, 6.5], [1, 1, 1, 7.5]]) {
          const leaf = makeBox(w, h, d, this.mcMats.spruceLeaves, { cast: true });
          leaf.position.y = y;
          tree.add(leaf);
        }
      } else if (type === 'birch') {
        const trunk = makeBox(1, 4.5, 1, this.mcMats.birchLog, { cast: true });
        trunk.position.y = 2.25;
        const lower = makeBox(5, 2, 5, this.mcMats.birchLeaves, { cast: true });
        lower.position.y = 4.2;
        const upper = makeBox(3, 2, 3, this.mcMats.birchLeaves, { cast: true });
        upper.position.y = 6.2;
        tree.add(trunk, lower, upper);
      } else {
        const trunk = makeBox(1, 3.6, 1, this.mcMats.oakLog, { cast: true });
        trunk.position.y = 1.8;
        const lower = makeBox(5, 2, 5, this.mcMats.oakLeaves, { cast: true });
        lower.position.y = 3.8;
        const upper = makeBox(3, 2, 3, this.mcMats.oakLeaves, { cast: true });
        upper.position.y = 5.8;
        tree.add(trunk, lower, upper);
      }
      return tree;
    };

    // Flanking trees outside the fortress walls & courtyard accent trees
    const treePlacements = [
      // Left exterior grove
      [-70, -28, 'oak', 1.05], [-74, -18, 'spruce', 1.1], [-71, -6, 'birch', 0.95],
      [-76, 8, 'oak', 1.0],
      // Right exterior grove
      [70, -28, 'oak', 1.05], [74, -18, 'spruce', 1.1], [71, -6, 'birch', 0.95],
      [76, 8, 'oak', 1.0],
      // Courtyard accent trees
      [-55, -13, 'oak', 0.72], [55, -13, 'oak', 0.72], [-16.5, -12.2, 'birch', 0.65], [16.5, -12.2, 'birch', 0.65],
    ];
    for (const [tx, tz, type, scale] of treePlacements) {
      const tree = buildVoxelTree(type);
      const isCourtyard = Math.abs(tx) < 60 && tz < -10 && tz > -36;
      tree.position.set(tx, isCourtyard ? terraceY : 0.0, tz);
      tree.scale.setScalar(scale);
      this.farSceneryGroup.add(tree);
    }

    // Dense wall-to-wall instanced foreground forest on raised terrace (X: -82..+82, Z: 11.5..54)
    const { x: pondX, z: pondZ, width: pondW, depth: pondD } = FOREST_POND;
    const west = pondX - pondW / 2, east = pondX + pondW / 2;
    const far = pondZ - pondD / 2, near = pondZ + pondD / 2;
    for (const [x1, x2, z1, z2] of [
      [-90, west, MOAT_BANK_Z, 58.5], [east, 90, MOAT_BANK_Z, 58.5],
      [west, east, MOAT_BANK_Z, far], [west, east, near, 58.5],
      [-90, -MOAT_HALF_WIDTH, 10.5, MOAT_BANK_Z], [MOAT_HALF_WIDTH, 90, 10.5, MOAT_BANK_Z],
    ]) {
      const ground = makeBox(x2 - x1, terraceY, z2 - z1, this.mcMats.grassBlock);
      ground.position.set((x1 + x2) / 2, terraceY / 2, (z1 + z2) / 2);
      this.farSceneryGroup.add(ground);
    }
    this._buildArenaMoat(terraceY, makeBox);

    const fgRand = makePrng(7788);
    const oakTrunks = [];
    const birchTrunks = [];
    const spruceTrunks = [];
    const oakLeaves = [];
    const birchLeaves = [];
    const spruceLeaves = [];

    const pushBox = (arr, x, y, z, sx, sy, sz) => {
      arr.push(x, y, z, sx, sy, sz);
    };

    const fgBaseY = terraceY;
    for (let gx = -82; gx <= 82; gx += 3.8) {
      for (let gz = 11.5; gz <= 54.0; gz += 3.6) {
        const tx = gx + (fgRand() - 0.5) * 2.4;
        const tz = Math.max(11.0, gz + (fgRand() - 0.5) * 2.2);
        // Open a shallow clearing along the road for low and orbiting cameras.
        if (tz > 50 && Math.abs(tx) < 12) continue;
        if (tz < 18 + 3 * Math.cos(tx * 0.16) && Math.abs(tx) < 49) continue;

        let scale;
        if (Math.abs(tx) < 51) {
          scale = THREE.MathUtils.clamp(0.36 + (tz - 13) * 0.022, 0.38, 1.22) * (0.81 + fgRand() * 0.3);
        } else {
          // Tall lush framing wings on left and right sides
          scale = 1.15 + fgRand() * 0.5;
        }

        const r = fgRand();
        if (tz < MOAT_BANK_Z + 1.6 && Math.abs(tx) < MOAT_HALF_WIDTH + 1.5) continue;
        if (inForestClearing(tx, tz, 1.2)) continue;
        if (r < 0.45) {
          // Oak
          pushBox(oakTrunks, tx, fgBaseY + 1.8 * scale, tz, scale, 3.6 * scale, scale);
          pushBox(oakLeaves, tx, fgBaseY + 3.8 * scale, tz, 5.0 * scale, 2.0 * scale, 5.0 * scale);
          pushBox(oakLeaves, tx, fgBaseY + 5.8 * scale, tz, 3.0 * scale, 2.0 * scale, 3.0 * scale);
        } else if (r < 0.75) {
          // Spruce
          pushBox(spruceTrunks, tx, fgBaseY + 2.3 * scale, tz, scale, 4.6 * scale, scale);
          pushBox(spruceLeaves, tx, fgBaseY + 3.2 * scale, tz, 4.8 * scale, 1.1 * scale, 4.8 * scale);
          pushBox(spruceLeaves, tx, fgBaseY + 4.3 * scale, tz, 3.4 * scale, 1.1 * scale, 3.4 * scale);
          pushBox(spruceLeaves, tx, fgBaseY + 5.4 * scale, tz, 4.0 * scale, 1.0 * scale, 4.0 * scale);
          pushBox(spruceLeaves, tx, fgBaseY + 6.4 * scale, tz, 2.2 * scale, 1.1 * scale, 2.2 * scale);
        } else {
          // Birch
          pushBox(birchTrunks, tx, fgBaseY + 2.15 * scale, tz, scale, 4.3 * scale, scale);
          pushBox(birchLeaves, tx, fgBaseY + 4.0 * scale, tz, 4.8 * scale, 2.0 * scale, 4.8 * scale);
          pushBox(birchLeaves, tx, fgBaseY + 5.9 * scale, tz, 3.0 * scale, 1.9 * scale, 3.0 * scale);
        }
      }
    }

    // Extra dense low canopy undergrowth filling gaps between foreground trunks
    for (let i = 0; i < 160; i++) {
      const bx = -80 + fgRand() * 160;
      const bz = 11.2 + fgRand() * 40.0;
      const bs = 0.8 + fgRand() * 0.75;
      const offsetX = (fgRand() - 0.5) * 0.8;
      const offsetZ = (fgRand() - 0.5) * 0.8;
      if (bz < MOAT_BANK_Z + 1.1 && Math.abs(bx) < MOAT_HALF_WIDTH + 1.5) continue;
      if (inForestClearing(bx, bz)) continue;
      const arr = i % 3 === 0 ? spruceLeaves : (i % 2 === 0 ? oakLeaves : birchLeaves);
      pushBox(arr, bx, fgBaseY + 0.85 * bs, bz, 2.8 * bs, 1.7 * bs, 2.8 * bs);
      pushBox(arr, bx + offsetX, fgBaseY + 1.75 * bs, bz + offsetZ, 1.8 * bs, 1.1 * bs, 1.8 * bs);
    }

    const buildFgInst = (data, mat) => {
      const count = data.length / 6;
      if (count <= 0) return;
      const im = new THREE.InstancedMesh(getGeo(1, 1, 1), mat, count);
      im.castShadow = true;
      im.receiveShadow = true;
      im.frustumCulled = false;
      const dummy = this._dummyObj;
      // Forest silhouettes stay fixed when auto quality changes during play.
      for (let i = 0; i < count; i++) {
        const o = i * 6;
        dummy.position.set(data[o], data[o + 1], data[o + 2]);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(data[o + 3], data[o + 4], data[o + 5]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
      this.farSceneryGroup.add(im);
    };

    buildFgInst(oakTrunks, this.mcMats.oakLog);
    buildFgInst(birchTrunks, this.mcMats.birchLog);
    buildFgInst(spruceTrunks, this.mcMats.spruceLog);
    buildFgInst(oakLeaves, this.mcMats.oakLeaves);
    buildFgInst(birchLeaves, this.mcMats.birchLeaves);
    buildFgInst(spruceLeaves, this.mcMats.spruceLeaves);
    this._buildForestSign(terraceY, makeBox);
    this._buildForestVisitors(terraceY, makeBox);

    // Foreground woodland undergrowth: stepped grass mounds, leafy bushes, fallen logs & boulders
    const fgMounds = [
      [-46, 25, 13, 8], [-22, 28, 10, 7], [2, 29, 12, 7],
      [26, 27, 11, 7], [48, 26, 13, 8], [-12, 41, 10, 6], [14, 41, 10, 6],
    ];
    for (const [mx, mz, mw, md] of fgMounds) {
      const mound = makeBox(mw, 1.0, md, this.mcMats.grassBlock, { receive: true });
      mound.position.set(mx, 0.5, mz);
      this.farSceneryGroup.add(mound);
    }

    const bushRand = makePrng(4049);
    for (let i = 0; i < 28; i++) {
      const bx = -58 + bushRand() * 116;
      const bz = 12.6 + bushRand() * 26;
      const bMat = i % 2 === 0 ? this.mcMats.oakLeaves : this.mcMats.birchLeaves;
      const bush = new THREE.Group();
      const b1 = makeBox(2.0, 1.2, 2.0, bMat, { cast: true });
      b1.position.y = 0.6;
      const b2 = makeBox(1.2, 0.8, 1.2, bMat, { cast: true });
      b2.position.set((bushRand() - 0.5) * 0.6, 1.35, (bushRand() - 0.5) * 0.6);
      if (bz < MOAT_BANK_Z + 0.85 && Math.abs(bx) < MOAT_HALF_WIDTH + 1) continue;
      bush.add(b1, b2);
      bush.position.set(bx, 0.0, bz);
      this.farSceneryGroup.add(bush);
    }

    for (const [lx, lz, rot] of [[-41, 22, 0.4], [-14, 26, -0.6], [16, 25, 0.8], [42, 24, -0.35], [-29, 34, 0.2], [31, 35, -0.5]]) {
      const log = makeBox(3.4, 0.85, 0.85, this.mcMats.oakLog, { cast: true });
      log.position.set(lx, 0.425, lz);
      log.rotation.y = rot;
      this.farSceneryGroup.add(log);
      const rock = makeBox(1.0, 0.8, 1.0, this.mcMats.cobblestone, { cast: true });
      rock.position.set(lx + 1.8, 0.4, lz + 0.9);
      this.farSceneryGroup.add(rock);
    }

    this._batchSceneryBoxes(this.farSceneryGroup.children.slice(landscapeStart), this.farSceneryGroup);

    // 8. Battlefield Edge Voxel Props (Torches, Fence Posts, Boulders, Flowers & Grass Tufts)
    for (let i = 0; i < 10; i++) {
      const px = -30 + i * 6.6;
      const pz = (i % 2 === 0 ? 1 : -1) * (TERRAIN_HALF_Z - 1.1);
      const isTorch = i % 2 === 0;
      const prop = new THREE.Group();

      if (isTorch) {
        const stick = makeBox(0.22, 0.85, 0.22, this.mcMats.oakPlanks);
        stick.position.y = 0.425;
        const ember = makeBox(0.26, 0.24, 0.26, torchCoreMat);
        ember.position.y = 0.92;
        const flame = makeBox(0.18, 0.22, 0.18, torchFlameMat);
        flame.position.y = 1.1;
        prop.add(stick, ember, flame);
        this.torchFlames.push({ flame, ember, phase: i * 1.7 });
      } else {
        const post1 = makeBox(0.3, 1.0, 0.3, this.mcMats.oakPlanks);
        post1.position.set(-0.6, 0.5, 0);
        const post2 = makeBox(0.3, 1.0, 0.3, this.mcMats.oakPlanks);
        post2.position.set(0.6, 0.5, 0);
        const rail1 = makeBox(1.2, 0.18, 0.16, this.mcMats.oakPlanks);
        rail1.position.set(0, 0.72, 0);
        const rail2 = makeBox(1.2, 0.18, 0.16, this.mcMats.oakPlanks);
        rail2.position.set(0, 0.36, 0);
        prop.add(post1, post2, rail1, rail2);
      }

      prop.position.set(px, 5.5, pz);
      this.scene.add(prop);
      this.ridgeProps.push({ mesh: prop, px, pz, yOff: 0.0 });
      this.arenaEdgeProps.push(prop);
    }

    for (let i = 0; i < 24; i++) {
      const px = -33 + i * 2.85 + Math.sin(i * 3.7) * 0.6;
      const pz = (i % 2 === 0 ? 1 : -1) * (TERRAIN_HALF_Z - 2.3 - (i % 3) * 0.55);
      const kind = i % 4;
      const prop = new THREE.Group();

      if (kind === 0) {
        const b1 = makeBox(0.75, 0.65, 0.75, this.mcMats.cobblestone);
        b1.position.y = 0.325;
        const b2 = makeBox(0.45, 0.4, 0.45, this.mcMats.stone);
        b2.position.set(0.42, 0.2, 0.2);
        prop.add(b1, b2);
      } else if (kind === 1 || kind === 2) {
        const stem = makeBox(0.12, 0.42, 0.12, stemMat);
        stem.position.y = 0.21;
        const bloom = makeBox(0.28, 0.24, 0.28, kind === 1 ? flowerRedMat : flowerYellowMat);
        bloom.position.y = 0.5;
        prop.add(stem, bloom);
      } else {
        const g1 = makeBox(0.14, 0.58, 0.14, grassBladeMat);
        g1.position.set(-0.14, 0.29, 0.08);
        const g2 = makeBox(0.14, 0.44, 0.14, grassBladeMat);
        g2.position.set(0.14, 0.22, -0.06);
        const g3 = makeBox(0.14, 0.5, 0.14, stemMat);
        g3.position.set(0.02, 0.25, -0.14);
        prop.add(g1, g2, g3);
      }

      prop.position.set(px, 5.5, pz);
      this.scene.add(prop);
      this.ridgeProps.push({ mesh: prop, px, pz, yOff: 0.0 });
      this.sceneryDetail.push(prop);
      this.highOnlyDetail.push(prop);
    }

    // 9. Random Voxel Fireworks Pool Behind the Background Castle
    const MAX_FW_PARTICLES = 420;
    const fwMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
    this.fireworkInst = new THREE.InstancedMesh(getGeo(0.45, 0.45, 0.45), fwMat, MAX_FW_PARTICLES);
    this.fireworkInst.count = 0;
    this.fireworkInst.frustumCulled = false;
    this._fwColor = new THREE.Color(0xffffff);
    this.fireworkInst.setColorAt(0, this._fwColor);
    this.fireworkInst.instanceColor.needsUpdate = true;
    this.farSceneryGroup.add(this.fireworkInst);

    this._fwParticles = [];
    for (let i = 0; i < MAX_FW_PARTICLES; i++) {
      this._fwParticles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        age: 0, maxLife: 1,
        size: 1,
        colorHex: 0xffffff,
        twinkle: false,
        drag: 0.96,
        gravity: 4.5,
      });
    }
    this._fwCursor = 0;
    this._fwRockets = [];
    this._fwTimer = 0.6;

    // 10. Rich Medieval Background Atmosphere
    // 10a. Rotating Medieval Windmill (left courtyard rise)
    const windmill = new THREE.Group();
    windmill.position.set(-54, terraceY, -30);
    const wmBase = makeBox(4.2, 2.8, 4.2, this.mcMats.stoneBricks, { cast: true });
    wmBase.position.y = 1.4;
    const wmBody = makeBox(3.4, 5.4, 3.4, this.mcMats.plasterWall, { cast: true });
    wmBody.position.y = 5.5;
    const wmCap = makeBox(3.8, 1.4, 3.8, this.mcMats.sprucePlanks, { cast: true });
    wmCap.position.y = 8.9;
    const wmCapTop = makeBox(2.2, 0.9, 2.2, this.mcMats.sprucePlanks, { cast: true });
    wmCapTop.position.y = 10.0;
    windmill.add(wmBase, wmBody, wmCap, wmCapTop);

    const bladeHub = new THREE.Group();
    bladeHub.position.set(0, 7.2, 2.05);
    const hubCap = makeBox(0.9, 0.9, 0.7, this.mcMats.darkOakLog);
    bladeHub.add(hubCap);
    const sailMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92, side: THREE.DoubleSide });
    for (let b = 0; b < 4; b++) {
      const armGroup = new THREE.Group();
      armGroup.rotation.z = b * (Math.PI * 0.5);
      const spar = makeBox(0.32, 5.6, 0.24, this.mcMats.darkOakLog, { cast: true });
      spar.position.y = 2.8;
      const sail = makeBox(1.35, 4.2, 0.1, sailMat, { cast: true });
      sail.position.set(0.75, 3.3, 0.08);
      armGroup.add(spar, sail);
      bladeHub.add(armGroup);
    }
    windmill.add(bladeHub);
    this.windmillBlades = bladeHub;
    this.farSceneryGroup.add(windmill);

    // 10b. Coastal Lighthouse (right distant coastal island)
    const lh = new THREE.Group();
    lh.position.set(110, 4.5, -106);
    const lhRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 });
    const lhWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
    for (let t = 0; t < 6; t++) {
      const w = 4.0 - t * 0.22;
      const seg = makeBox(w, 2.4, w, t % 2 === 0 ? lhWhiteMat : lhRedMat);
      seg.position.y = 1.2 + t * 2.4;
      lh.add(seg);
    }
    const lhBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    const lhBeacon = makeBox(2.2, 2.0, 2.2, lhBeaconMat, { receive: false });
    lhBeacon.position.y = 15.4;
    const lhRoof = makeBox(3.0, 0.9, 3.0, lhRedMat);
    lhRoof.position.y = 16.85;
    lh.add(lhBeacon, lhRoof);
    this.lighthouseBeacon = lhBeaconMat;
    this.farSceneryGroup.add(lh);

    // 10c. 2 Voxel Medieval Sailing Ships cruising across the coastal sea
    this.seaShips = [];
    const buildShip = (sailHex) => {
      const ship = new THREE.Group();
      const hull = makeBox(8.2, 1.4, 2.8, this.mcMats.darkOakLog);
      hull.position.y = 0.7;
      const deck = makeBox(6.8, 0.45, 2.4, this.mcMats.oakPlanks);
      deck.position.y = 1.5;
      const stern = makeBox(2.2, 1.6, 2.6, this.mcMats.sprucePlanks);
      stern.position.set(-2.9, 2.1, 0);
      const mast = makeBox(0.32, 6.2, 0.32, this.mcMats.darkOakLog);
      mast.position.set(0.3, 4.5, 0);
      const sMat = new THREE.MeshStandardMaterial({ color: sailHex, roughness: 0.9, side: THREE.DoubleSide });
      const sail = makeBox(0.24, 3.8, 4.2, sMat);
      sail.position.set(0.75, 4.9, 0);
      const topFlag = makeBox(1.5, 0.55, 0.12, sailHex === 0x2563eb ? this.mcMats.pennantBlue : this.mcMats.pennantRed);
      topFlag.position.set(-0.4, 7.35, 0);
      ship.add(hull, deck, stern, mast, sail, topFlag);
      return ship;
    };
    const ship1 = buildShip(0xf8fafc);
    ship1.position.set(-68, 0.25, -62);
    const ship2 = buildShip(0xfef3c7);
    ship2.position.set(54, 0.25, -84);
    ship2.rotation.y = Math.PI;
    this.farSceneryGroup.add(ship1, ship2);
    this.sceneryDetail.push(ship1, ship2);
    this.seaShips.push(
      { group: ship1, speed: 3.4, dir: 1, baseY: 0.25, phase: 0.2 },
      { group: ship2, speed: 2.6, dir: -1, baseY: 0.25, phase: 2.4 }
    );

    // 10d. 3 Festival Hot-Air Balloons drifting in the distant sky
    this.skyBalloons = [];
    const buildBalloon = (primaryHex, stripeHex) => {
      const b = new THREE.Group();
      const pMat = new THREE.MeshStandardMaterial({ color: primaryHex, roughness: 0.85 });
      const sMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.85 });
      const basket = makeBox(1.2, 1.0, 1.2, this.mcMats.oakPlanks);
      basket.position.y = 0;
      const burner = makeBox(0.45, 0.45, 0.45, torchFlameMat, { receive: false });
      burner.position.y = 1.2;
      const ropeL = makeBox(0.1, 1.5, 0.1, this.mcMats.darkOakLog);
      ropeL.position.set(-0.45, 1.15, 0);
      const ropeR = ropeL.clone();
      ropeR.position.x = 0.45;
      const e1 = makeBox(2.8, 1.3, 2.8, pMat);
      e1.position.y = 2.6;
      const e2 = makeBox(4.0, 2.2, 4.0, sMat);
      e2.position.y = 4.35;
      const e3 = makeBox(3.4, 1.4, 3.4, pMat);
      e3.position.y = 6.15;
      const e4 = makeBox(2.0, 0.8, 2.0, sMat);
      e4.position.y = 7.2;
      b.add(basket, burner, ropeL, ropeR, e1, e2, e3, e4);
      return b;
    };
    const bSpecs = [
      { x: -48, y: 31, z: -80, c1: 0x2563eb, c2: 0xfacc15, phase: 0.5 },
      { x: 42, y: 35, z: -90, c1: 0xdc2626, c2: 0xf8fafc, phase: 1.9 },
      { x: -12, y: 39, z: -96, c1: 0x10b981, c2: 0xfacc15, phase: 3.4 },
    ];
    for (const bs of bSpecs) {
      const b = buildBalloon(bs.c1, bs.c2);
      b.position.set(bs.x, bs.y, bs.z);
      this.farSceneryGroup.add(b);
      this.sceneryDetail.push(b);
      this.skyBalloons.push({ group: b, baseY: bs.y, baseX: bs.x, phase: bs.phase });
    }

    // 10e. Festival Pennant Bunting Strings across the town avenue
    const buntingColors = [0x3b82f6, 0xef4444, 0xfacc15, 0xf8fafc];
    const buntingMats = buntingColors.map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.85 }));
    const buntingStart = this.farSceneryGroup.children.length;
    for (const bx of [-35.5, -18, 0, 18, 35.5]) {
      const rope = makeBox(11.0, 0.08, 0.08, this.mcMats.darkOakLog);
      rope.position.set(bx, terraceY + 4.3, -18.5);
      this.farSceneryGroup.add(rope);
      for (let p = -4; p <= 4; p++) {
        const sag = (1 - Math.abs(p) / 5) * 0.45;
        const pMat = buntingMats[(p + 4 + Math.abs(Math.round(bx))) % buntingColors.length];
        const flag = makeBox(0.45, 0.55, 0.1, pMat);
        flag.position.set(bx + p * 1.15, terraceY + 3.98 - sag, -18.5);
        this.farSceneryGroup.add(flag);
      }
    }

    this._batchSceneryBoxes(this.farSceneryGroup.children.slice(buntingStart), this.farSceneryGroup);

    // 10f. Instanced Cottage Chimney Smoke Puffs
    this._chimneySources = cottages.map((c) => ({
      x: c.x + c.w * 0.28 * Math.cos(c.rotateY || 0),
      y: terraceY + 0.7 + c.wallH + 2.9,
      z: c.z - c.d * 0.18 * Math.cos(c.rotateY || 0),
    }));
    const MAX_SMOKE = 50;
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.45 });
    this.chimneySmokeInst = new THREE.InstancedMesh(getGeo(0.55, 0.55, 0.55), smokeMat, MAX_SMOKE);
    this.chimneySmokeInst.frustumCulled = false;
    this._smokePuffs = [];
    for (let i = 0; i < MAX_SMOKE; i++) {
      const src = this._chimneySources[i % this._chimneySources.length];
      this._smokePuffs.push({
        sx: src.x, sy: src.y, sz: src.z,
        age: (i / MAX_SMOKE) * 3.8,
        maxLife: 3.4 + (i % 4) * 0.45,
        wobble: i * 1.7,
      });
    }
    this.farSceneryGroup.add(this.chimneySmokeInst);

    // 10g. Instanced Circling Voxel Seabirds / Doves above the castle
    const BIRD_COUNT = 16;
    const birdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    this.birdLeftWingInst = new THREE.InstancedMesh(getGeo(0.65, 0.1, 0.28), birdMat, BIRD_COUNT);
    this.birdRightWingInst = new THREE.InstancedMesh(getGeo(0.65, 0.1, 0.28), birdMat, BIRD_COUNT);
    this.birdLeftWingInst.frustumCulled = false;
    this.birdRightWingInst.frustumCulled = false;
    this._birds = [];
    for (let i = 0; i < BIRD_COUNT; i++) {
      this._birds.push({
        cx: (i % 2 === 0 ? -18 : 18) + (Math.random() - 0.5) * 18,
        cz: -46 - Math.random() * 28,
        baseY: 23 + Math.random() * 11,
        rx: 12 + Math.random() * 16,
        rz: 7 + Math.random() * 9,
        speed: 0.28 + Math.random() * 0.24,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.farSceneryGroup.add(this.birdLeftWingInst, this.birdRightWingInst);

    // 10h. Instanced Floating Golden Sky Lanterns / Fireflies
    const GLOW_COUNT = 42;
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xfde047, fog: false });
    this.ambientGlowInst = new THREE.InstancedMesh(getGeo(0.28, 0.34, 0.28), glowMat, GLOW_COUNT);
    this.ambientGlowInst.frustumCulled = false;
    this._glowMotes = [];
    for (let i = 0; i < GLOW_COUNT; i++) {
      this._glowMotes.push({
        x: (Math.random() * 2 - 1) * 58,
        y: terraceY + 3 + Math.random() * 22,
        z: -12 - Math.random() * 52,
        speed: 0.6 + Math.random() * 0.9,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.farSceneryGroup.add(this.ambientGlowInst);
    this._buildFestival(terraceY);
  }

  _buildFestival(terraceY) {
    const dark = 0x252136, gold = 0xffb63d, cream = 0xfff1c4;
    const distant = new THREE.MeshLambertMaterial();

    // A flying postal whale with a mail gondola and a two-lobed tail.
    const blue = 0x207899, fin = 0x124969;
    this.whale = voxelProp([
      [blue,0,0,0, 10,4.3,4.6], [blue,0.8,2.45,0, 6.6,0.85,3.4],
      [blue,5.5,0,0, 1.1,3,3.9], [cream,1.1,-1.94,0, 8.4,1.05,4.72],
      [blue,-5.9,0,0, 2,2.6,3], [fin,-7.4,0.58,0, 1.2,1.7,1.7],
      [0xaa5931,0,-4.7,0, 4.4,1.65,2.15], [gold,0,-3.98,0, 4.8,0.38,2.5],
      [cream,0,-4.75,0, 1.72,1,2.24], [0xd53937,0,-4.75,0, 0.49,0.49,2.36],
      ...[-1,1].flatMap(s => [
        [dark,3.48,0.28,s*2.34, 0.91,1,0.18], [0xffffff,3.69,0.5,s*2.45, 0.32,0.32,0.1],
        [0xff8f79,2.61,-0.52,s*2.36, 1.1,0.38,0.22], [fin,-1.65,-0.94,s*2.88, 2.9,0.88,1.4],
        [dark,s*1.65,-3.22,0, 0.18,1.75,0.18],
      ]),
    ], distant);
    this.flukes = voxelProp([[fin,-0.75,0,0, 1.7,0.75,5.6],[blue,-1.9,0,0, 0.86,0.7,7.4]], distant);
    this.flukes.position.set(-7.73,0.68,0);
    this.whale.add(this.flukes);
    this.farSceneryGroup.add(this.whale);
    this.sceneryDetail.push(this.whale);

    this.flock = [];
    for (let i=0; i<4; i++) {
      const feathers = i ? 0xffd347 : 0xfff7e4;
      const hen = voxelProp([
        [feathers,0,0.55,0, 0.94,0.75,0.78], [feathers,0.34,1.02,0, 0.66,0.68,0.68],
        [gold,0.81,0.94,0, 0.32,0.21,0.37], [dark,0.46,1.14,0, 0.13,0.16,0.73],
        [feathers,-0.52,0.86,0, 0.32,0.47,0.49], [gold,0,0.12,0, 0.17,0.3,0.48],
        ...(i ? [] : [[0xe23629,0.31,1.48,0, 0.43,0.29,0.24],[0xd53026,0.64,0.72,0, 0.23,0.28,0.23]]),
      ]);
      hen.scale.setScalar(i ? 0.52 : 0.88);
      this.scene.add(hen);
      this.flock.push(hen);
      this.sceneryDetail.push(hen);
      this.highOnlyDetail.push(hen);
    }
    for (const px of [-24,-13,6,19,26]) {
      const pz = 7.8;
      const mushrooms = voxelProp([0,1,2].flatMap(i => {
        const x = (i-1)*0.67, h = [0.4,0.77,0.54][i];
        return [[cream,x,h/2,0, 0.22,h,0.24], [i===1 ? 0xd93532 : 0xe97a29,x,h,0, h,0.28,h],
          [cream,x+0.1,h+0.14,0.08, 0.16,0.08,0.17]];
      }));
      mushrooms.position.set(px,0,pz);
      this.ridgeProps.push({mesh:mushrooms,px,pz,yOff:0});
      this.scene.add(mushrooms);
      this.sceneryDetail.push(mushrooms);
      this.highOnlyDetail.push(mushrooms);
    }
  }

  _updateWeather(sim, dt) {
    const weather = sim.weather ?? WeatherKind.Clear;
    const wind = typeof sim.getBattleWind === 'function' ? sim.getBattleWind() : (sim.wind ?? 0);
    const isWindy = Math.abs(wind) > 2.2;
    const isFever = (sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME);

    let targetSunIntensity = 1.92;
    let targetHemiIntensity = 0.92;
    let showSun = true;
    let moonTargetOpacity = 0.0;
    this._fogDensityTarget = 0.0046;

    if (weather === WeatherKind.Storm) {
      if (isFever) {
        this._skyTopTarget.setHex(0x36192a);
        this._skyHorizonTarget.setHex(0x5a2838);
        this._fogTarget.setHex(0x3f2030);
      } else {
        this._skyTopTarget.setHex(0x272f42);
        this._skyHorizonTarget.setHex(0x3e4960);
        this._fogTarget.setHex(0x2d364a);
      }
      targetSunIntensity = 0.52;
      targetHemiIntensity = 0.48;
      showSun = false;
      moonTargetOpacity = 0.55;
      this._cloudColorTarget.setHex(0x4b5563);
      this._sunColorTarget.setHex(0xcbd5e1);
      this._fogDensityTarget = 0.0082;
    } else if (weather === WeatherKind.MeteorShower) {
      this._skyTopTarget.setHex(0x3b1219);
      this._skyHorizonTarget.setHex(0x9a3412);
      this._fogTarget.setHex(0x5c2018);
      targetSunIntensity = 0.95;
      targetHemiIntensity = 0.58;
      showSun = false;
      moonTargetOpacity = 0.4;
      this._cloudColorTarget.setHex(0x7c2d12);
      this._sunColorTarget.setHex(0xfb923c);
      this._fogDensityTarget = 0.0072;
    } else if (weather === WeatherKind.Snow) {
      this._skyTopTarget.setHex(0x8ea8c3);
      this._skyHorizonTarget.setHex(0xdbeafe);
      this._fogTarget.setHex(0xcbd5e1);
      targetSunIntensity = 1.05;
      targetHemiIntensity = 0.85;
      showSun = false;
      moonTargetOpacity = 0.0;
      this._cloudColorTarget.setHex(0xf1f5f9);
      this._sunColorTarget.setHex(0xe0f2fe);
      this._fogDensityTarget = 0.0115;
    } else if (weather === WeatherKind.Tornado) {
      this._skyTopTarget.setHex(0x26383a);
      this._skyHorizonTarget.setHex(0x58716c);
      this._fogTarget.setHex(0x475c58);
      targetSunIntensity = 0.70;
      targetHemiIntensity = 0.56;
      showSun = false;
      moonTargetOpacity = 0.25;
      this._cloudColorTarget.setHex(0x64748b);
      this._sunColorTarget.setHex(0x99f6e4);
      this._fogDensityTarget = 0.0105;
    } else if (weather === WeatherKind.Rain) {
      this._skyTopTarget.setHex(0x5c708a);
      this._skyHorizonTarget.setHex(0x8295ad);
      this._fogTarget.setHex(0x70849c);
      targetSunIntensity = 0.92;
      targetHemiIntensity = 0.68;
      showSun = false;
      moonTargetOpacity = 0.0;
      this._cloudColorTarget.setHex(0x9ca3af);
      this._sunColorTarget.setHex(0xe2e8f0);
      this._fogDensityTarget = 0.0068;
    } else if (weather === WeatherKind.Earthquake) {
      // 地动山摇：尘土飞扬的昏黄天空
      this._skyTopTarget.setHex(0x4a3218);
      this._skyHorizonTarget.setHex(0x8a5a24);
      this._fogTarget.setHex(0x6b4a22);
      targetSunIntensity = 0.85;
      targetHemiIntensity = 0.62;
      showSun = false;
      moonTargetOpacity = 0.2;
      this._cloudColorTarget.setHex(0x92703c);
      this._sunColorTarget.setHex(0xfbbf24);
      this._fogDensityTarget = 0.0105;
    } else if (weather === WeatherKind.Dragon) {
      // 巨龙来袭：压抑紫黑天空
      this._skyTopTarget.setHex(0x2a1533);
      this._skyHorizonTarget.setHex(0x6b2f6e);
      this._fogTarget.setHex(0x3a1d42);
      targetSunIntensity = 0.72;
      targetHemiIntensity = 0.55;
      showSun = false;
      moonTargetOpacity = 0.45;
      this._cloudColorTarget.setHex(0x7e3f8f);
      this._sunColorTarget.setHex(0xe879f9);
      this._fogDensityTarget = 0.0085;
    } else if (isFever) {
      // Dramatic Minecraft sunset / golden-crimson Fever atmosphere
      this._skyTopTarget.setHex(0x9a3412);
      this._skyHorizonTarget.setHex(0xf59e0b);
      this._fogTarget.setHex(0xc96b38);
      targetSunIntensity = 1.65;
      targetHemiIntensity = 0.76;
      showSun = true;
      moonTargetOpacity = 0.85;
      this._cloudColorTarget.setHex(0xfed7aa);
      this._sunColorTarget.setHex(0xfdba74);
    } else {
      // Classic Overworld clear sky (slightly cooler/hazier tint in strong wind)
      this._skyTopTarget.setHex(isWindy ? 0x568ccd : 0x4389d6);
      this._skyHorizonTarget.setHex(isWindy ? 0xd5e7f4 : 0xfff2d8);
      this._fogTarget.setHex(isWindy ? 0xc2d6e6 : 0xcadfe9);
      targetSunIntensity = isWindy ? 2.04 : 2.22;
      targetHemiIntensity = 1.32;
      showSun = true;
      moonTargetOpacity = 0.0;
      this._cloudColorTarget.setHex(0xffffff);
      this._sunColorTarget.setHex(0xffebcc);
    }

    const t = Math.min(1, dt * 2.2);
    this._skyTopCurrent.lerp(this._skyTopTarget, t);
    this._skyHorizonCurrent.lerp(this._skyHorizonTarget, t);
    this._fogCurrent.lerp(this._fogTarget, t);
    this._sunColorCurrent.lerp(this._sunColorTarget, t);
    this._cloudColorCurrent.lerp(this._cloudColorTarget, t);
    this._fogDensityCurrent += (this._fogDensityTarget - this._fogDensityCurrent) * t;
    const fogMult = this.viewDistance === 'low' ? 1.28 : this.viewDistance === 'medium' ? 1.08 : 1.0;
    this.scene.fog.density = this._fogDensityCurrent * fogMult;
    if (this._lowBackdropMat && this.lowBackdropGroup?.visible) {
      this._lowBackdropMat.color.copy(this._fogCurrent).lerp(this._skyHorizonCurrent, 0.25);
    }

    if (this.quality === 'low') targetHemiIntensity += 0.24;
    this.sunLight.intensity += (targetSunIntensity - this.sunLight.intensity) * Math.min(1, dt * 3);
    this.hemiLight.intensity += (targetHemiIntensity - this.hemiLight.intensity) * Math.min(1, dt * 3);
    this.sunLight.color.copy(this._sunColorCurrent);
    this.cloudMat.color.copy(this._cloudColorCurrent);
    this.sunGroup.visible = showSun;
    this.skyUniforms.sunshine.value += (Number(showSun) - this.skyUniforms.sunshine.value) * t;

    // Smoothly fade square Minecraft Moon
    const curMoonOp = this.moonDisc.material.opacity;
    const nextMoonOp = curMoonOp + (moonTargetOpacity - curMoonOp) * Math.min(1, dt * 2.5);
    this.moonDisc.material.opacity = nextMoonOp;
    this.moonDisc.visible = nextMoonOp > 0.03;

    // Thunder flash illumination (thunderFlash is [leftFlash, rightFlash] + lightningTimer)
    const tf0 = Array.isArray(sim.thunderFlash) ? (sim.thunderFlash[0] ?? 0) : (sim.thunderFlash ?? 0);
    const tf1 = Array.isArray(sim.thunderFlash) ? (sim.thunderFlash[1] ?? 0) : 0;
    const lTimerFlash = (sim.lightningTimer ?? 0) > 0 ? Math.min(1, sim.lightningTimer * 3) : 0;
    const flash = Math.min(1, Math.max(tf0, tf1, lTimerFlash));
    if (flash > 0.05) {
      this.skyUniforms.topColor.value.copy(this._skyTopCurrent).lerp(this._lightningSkyColor, flash * 0.7);
      this.skyUniforms.bottomColor.value.copy(this._skyHorizonCurrent).lerp(this._lightningHorizonColor, flash * 0.75);
      this.scene.fog.color.copy(this._fogCurrent).lerp(this._lightningFogColor, flash * 0.65);
      this.lightningLight.intensity = this.quality === 'low' ? 0 : flash * 140;
      const activeTx = tf1 > tf0
        ? (sim.thunderX?.[1] ?? 200)
        : tf0 > 0.05
          ? (sim.thunderX?.[0] ?? 200)
          : (sim.lightningX ?? 200);
      this.lightningLight.position.x = gameToWorldX(activeTx);
    } else {
      this.skyUniforms.topColor.value.copy(this._skyTopCurrent);
      this.skyUniforms.bottomColor.value.copy(this._skyHorizonCurrent);
      this.scene.fog.color.copy(this._fogCurrent);
      this.lightningLight.intensity = 0;
    }
    this.scene.background.copy(this.skyUniforms.bottomColor.value).lerp(this.skyUniforms.topColor.value, 0.55);

    // Wind carries the cloud banks at slightly different speeds.
    for (let i = 0; i < this.clouds.length; i++) {
      const c = this.clouds[i];
      if (!c.group.visible) continue;
      c.group.position.x += (wind * 0.5 + 0.65) * c.speed * dt;
      if (c.group.position.x > 110) c.group.position.x = -110;
      if (c.group.position.x < -110) c.group.position.x = 110;
    }

    // Gentle pixel water scroll along the river
    if (this.mcTex?.water) {
      this.mcTex.water.offset.x = (this.time * 0.14) % 1;
    }

    // Subtle Minecraft torch flame pixel flicker
    if (this.torchFlames && this.quality !== 'low' && this.viewDistance !== 'low') {
      for (let i = 0; i < this.torchFlames.length; i++) {
        const tf = this.torchFlames[i];
        const pulse = 0.88 + Math.sin(this.time * 11 + tf.phase) * 0.16;
        tf.flame.scale.set(pulse, 0.9 + Math.cos(this.time * 14 + tf.phase) * 0.2, pulse);
      }
    }

    // Gentle wind-driven waving on fortified wall & citadel pennants
    if (this.sceneryFlags && this.quality !== 'low' && this.viewDistance !== 'low') {
      const windAmp = 0.06 + Math.min(0.22, Math.abs(wind) * 0.04);
      const windSpeed = 3.2 + Math.min(5.0, Math.abs(wind) * 0.8);
      for (let i = 0; i < this.sceneryFlags.length; i++) {
        const sf = this.sceneryFlags[i];
        sf.mesh.rotation.y = Math.sin(this.time * windSpeed + sf.phase) * windAmp + (wind < -0.5 ? Math.PI * 0.04 : 0);
      }
    }
  }

  /**
   * Sample the exact 3D voxel terrain top surface height matching the instanced block column at wx.
   */
  getTerrainWorldY(sim, wx, wz = 0) {
    const terrainY = sim?.terrainY;
    if (!terrainY || terrainY.length === 0) return 5.5;
    const ix = Math.max(0, Math.min(VOXEL_COLS - 1, Math.floor(wx + VOXEL_COLS * 0.5)));
    if (this.lastTerrainVersion === (sim.terrainVersion ?? 0) && this._columnTopY) {
      return this._columnTopY[ix];
    }
    const gameX = Math.min(GAME_WIDTH - 1, Math.floor((ix + 0.5) * (GAME_WIDTH / VOXEL_COLS)));
    return this._quantizeColumnY(gameToWorldY(terrainY[gameX]));
  }

  _unitPoolKey(side, role, isTroll) {
    return `${side}:${role}:${Number(Boolean(isTroll))}`;
  }

  _acquireUnit(side, su) {
    const key = this._unitPoolKey(side, su.role, su.isTroll);
    const obj = this.unitPools.get(key)?.pop() ?? createUnit(side, su.role, Boolean(su.isTroll));
    obj.spawnSerial = su.spawnSerial;
    obj.prevX = null;
    obj.deathProgress = 0;
    obj.deathSoulSpawned = false;
    obj.animPhase = Math.random() * Math.PI * 2;
    obj._lastElemHex = undefined;
    obj.group.visible = true;
    this.scene.add(obj.group);
    return obj;
  }

  _releaseUnit(obj) {
    this.scene.remove(obj.group);
    const key = this._unitPoolKey(obj.side, obj.role, obj.isTroll);
    if (!this.unitPools.has(key)) this.unitPools.set(key, []);
    const pool = this.unitPools.get(key);
    if (pool.length < UNIT_POOL_LIMIT) pool.push(obj);
    else disposeUnit(obj);
  }

  _syncUnits(sim, dt) {
    const activeSet = this.activeUnits;
    activeSet.clear();
    const teams = [
      { list: sim.leftTeam || [], side: 0 },
      { list: sim.rightTeam || [], side: 1 },
      { list: sim.fieldSpectators || [], side: null },
    ];
    const leftCastleTopY = this.castles[0].group.position.y + CASTLE_HEIGHT * 0.2 * 0.68;
    const rightCastleTopY = this.castles[1].group.position.y + CASTLE_HEIGHT * 0.2 * 0.68;

    for (const { list, side: teamSide } of teams) {
      for (let i = 0; i < list.length; i++) {
        const su = list[i];
        if (!su) continue;
        const side = teamSide ?? (su.leftSide ? 0 : 1);
        const toss = su.tornado.standThrow;
        const onStands = su.spectating && toss.standBlend === 1;
        const throwY = toss.active || onStands ? gameToWorldY(toss.y) + this._standGroundOffset() * toss.standBlend : null;

        if (su.alive === true) {
          this.deadUnits.delete(su);
        } else {
          // Dead or unused slot: never re-create or loop death animation!
          if (this.deadUnits.has(su)) continue;
          const existing = this.unitMap.get(su);
          if (!existing) {
            this.deadUnits.add(su);
            continue;
          }
          // Play clean one-shot death animation + single soul wisp
          const wx = gameToWorldX(su.x);
          const wz = laneToWorldZ(su.laneOffset + su.tornado.drift);
          const wy = su.role === Role.DragonRider
            ? gameToWorldY(su.flightY ?? su.groundY ?? 120)
            : (su.garrisonSlot ?? -1) >= 0
              ? (side === 0 ? leftCastleTopY : rightCastleTopY)
              : this.getTerrainWorldY(sim, wx, wz);

          if (!existing.deathSoulSpawned) {
            existing.deathSoulSpawned = true;
            const soulHeight = existing.hpBar.position.y * (su.isTroll ? 0.46 : 0.36);
            this.vfx.spawnSoulWisp(wx, (throwY ?? wy + su.tornado.lift * 0.2) + soulHeight, wz, side, { isTroll: Boolean(su.isTroll), role: su.role });
          }
          const groundY = su.role === Role.DragonRider ? this.getTerrainWorldY(sim, wx, wz) : wy;
          updateUnit(existing, su, { x: wx, y: throwY ?? wy + su.tornado.lift * 0.2, z: wz, groundY: throwY ?? groundY }, this.time, dt, this.camera, 0);
          if (existing.deathProgress >= 1.0) {
            this.deadUnits.add(su);
            this._releaseUnit(existing);
            this.unitMap.delete(su);
          } else {
            activeSet.add(su);
          }
          continue;
        }

        activeSet.add(su);
        let obj = this.unitMap.get(su);
        if (!obj || obj.spawnSerial !== su.spawnSerial || obj.role !== su.role || obj.side !== side || Boolean(obj.isTroll) !== Boolean(su.isTroll)) {
          if (obj) this._releaseUnit(obj);
          obj = this._acquireUnit(side, su);
          this.unitMap.set(su, obj);
        }
        obj.group.visible = true;

        const wx = gameToWorldX(su.x);
        const wz = laneToWorldZ(su.laneOffset + su.tornado.drift);
        const outside = Math.abs(wx) >= VOXEL_COLS / 2 || Math.abs(wz) >= TERRAIN_HALF_Z;
        const outsideFloor = outside ? this._getOutsideGroundY(wx, wz) : null;
        let wy;
        let groundY;
        let slopeAngle = 0;

        if (su.spectating) {
          groundY = throwY ?? outsideFloor ?? this.getTerrainWorldY(sim, wx, wz);
          wy = groundY;
        } else if (su.role === Role.DragonRider) {
          wy = gameToWorldY(su.flightY ?? su.groundY ?? 120);
          groundY = this.getTerrainWorldY(sim, wx, wz);
        } else if ((su.garrisonSlot ?? -1) >= 0) {
          wy = groundY = side === 0 ? leftCastleTopY : rightCastleTopY;
        } else {
          groundY = this.getTerrainWorldY(sim, wx, wz);
          wy = groundY + getUnitBlastLift(su) * 0.2;
          const yL = this.getTerrainWorldY(sim, wx - 1.0, wz);
          const yR = this.getTerrainWorldY(sim, wx + 1.0, wz);
          slopeAngle = Math.atan2(yR - yL, 2.0) * 0.45;

          if (!toss.active && this.quality !== 'low' && (su.deployDust ?? 0) > 0 && Math.random() < dt * 10) {
            this.vfx.spawnBurst(wx, groundY + 0.15, wz, 0xcbd5e1, 2, 3.6);
          }
        }

        if (su.role === Role.Mage && sim.getUnitMagicElement) {
          su.activeMagicElement = sim.getUnitMagicElement(su);
        }
        let renderedY = su.spectating ? wy : throwY ?? wy + su.tornado.lift * 0.2;
        if (!su.spectating && outsideFloor !== null && throwY === null) {
          const height = Math.max(0, renderedY - groundY);
          renderedY += (outsideFloor - groundY) * (1 - Math.min(1, height / 8));
          groundY = outsideFloor;
        }
        updateUnit(obj, su, { x: wx, y: renderedY, z: wz, groundY: throwY ?? groundY }, this.time, dt, this.camera, slopeAngle);
      }
    }

    // Hide / remove stale unit meshes
    for (const [su, obj] of this.unitMap.entries()) {
      if (!activeSet.has(su)) {
        this._releaseUnit(obj);
        this.unitMap.delete(su);
      }
    }
  }

  _syncCovers(sim, visible = true) {
    const covers = visible ? sim.covers || [] : [];
    while (this.coverPool.length < covers.length) {
      const idx = this.coverPool.length;
      const c = createCover(covers[idx]?.isEarthWall ? 2 : idx % 2);
      this.scene.add(c.group);
      this.coverPool.push(c);
    }
    for (let i = 0; i < this.coverPool.length; i++) {
      const sc = covers[i];
      const groundY = sc ? this.getTerrainWorldY(sim, gameToWorldX(sc.x ?? 200), laneToWorldZ(sc.laneOffset ?? 0)) : null;
      updateCover(this.coverPool[i], sc, sim.terrainY, groundY);
    }
  }

  _syncArrows(sim) {
    if (this.projectileBatches) {
      updateProjectileBatches(this.projectileBatches, sim);
    }
  }

  setKeyboardCameraInput(input) {
    const next = {
      left: Boolean(input?.left),
      right: Boolean(input?.right),
      up: Boolean(input?.up),
      down: Boolean(input?.down),
      shift: Boolean(input?.shift),
    };
    const active = next.left || next.right || next.up || next.down;
    this._keyCamInput = next;
    if (active) {
      this.presetLerpActive = false;
      this._orbitalTransition = false;
      this._smartOrbitVelocity.set(0, 0, 0);
      this._smartLookVelocity.set(0, 0, 0);
    }
  }

  setCameraSpeed(level) {
    const idx = Math.max(0, Math.min(2, Math.round(Number(level) || 0)));
    this.cameraSpeedLevel = idx;
    this.cameraSpeedMultiplier = [0.25, 0.5, 0.925][idx];
  }

  setCameraPreset(presetName) {
    const preset = CAMERA_PRESETS[presetName] || CAMERA_PRESETS.overview;
    const roofView = this.presetName === 'scoreboard' || presetName === 'scoreboard';
    this._orbitalTransition = !roofView && (this.presetName === 'smart' || presetName === 'smart');
    this.presetName = presetName in CAMERA_PRESETS ? presetName : 'overview';
    this.targetCamPos.copy(preset.pos);
    this.targetLookAt.copy(preset.target);
    if (this.presetName === 'scoreboard') this._fitScoreboardCamera();
    this.presetLerpActive = true;
    this._smartFocus = null;
    this._smartScanAt = 0;
    this._smartNextFocusAt = 0;
    this._smartShotIndex = 0;
    this._smartShotElapsed = 0;
    this._smartBattleX = 0;
    const { x, y, z } = this.camera.position;
    this._smartOrbitPosition.set(Math.atan2(x, z), y, Math.hypot(x, z));
    this._smartOrbitVelocity.set(0, 0, 0);
    this._smartLookVelocity.set(0, 0, 0);
  }

  _focusSmartCamera(x, y, priority, followDragon = false) {
    if (!Number.isFinite(x)) return false;
    const previous = this._smartFocus;
    if (previous?.until > this.time) {
      // Give each shot time to settle. Only a castle collapse can interrupt it.
      if (priority < 5 || priority <= previous.priority) return false;
    } else if (this.time < this._smartNextFocusAt && priority < 5) {
      return false;
    }
    const until = this.time + SMART_SHOT_HOLD;
    this._smartFocus = {
      x: gameToWorldX(x),
      y: Number.isFinite(y) ? gameToWorldY(y) : 11,
      priority,
      followDragon,
      until,
    };
    this._smartNextFocusAt = until + SMART_SHOT_REST;
    return true;
  }

  _updateSmartCamera(sim, dt) {
    // Long, deliberate shots alternate between a wide shot, the blue side,
    // a front arc to the red side, and a wider sweep behind the battlefield.
    this._smartShotElapsed += dt;
    let shot = SMART_VIEWS[this._smartShotIndex];
    if (this._smartShotElapsed >= shot.duration) {
      this._smartShotElapsed -= shot.duration;
      this._smartShotIndex = (this._smartShotIndex + 1) % SMART_VIEWS.length;
      shot = SMART_VIEWS[this._smartShotIndex];
    }

    if (this.time >= this._smartScanAt) {
      this._smartScanAt = this.time + 0.75;
      let sumX = 0;
      let count = 0;
      let charging = null;
      for (const team of [sim.leftTeam ?? [], sim.rightTeam ?? []]) {
        for (const unit of team) {
          if (!unit.alive || (unit.garrisonSlot ?? -1) >= 0) continue;
          if (!charging && unit.role === Role.Cavalry && (unit.chargeDistance ?? 0) > 0) charging = unit;
          sumX += unit.x;
          count++;
        }
      }
      this._smartBattleX = count ? gameToWorldX(sumX / count) : 0;
      if (sim.dragon?.alive) this._focusSmartCamera(sim.dragon.x, sim.dragon.y, 2, true);
      else if (charging) this._focusSmartCamera(charging.x, charging.groundY, 1);
    }

    const progress = THREE.MathUtils.clamp(this._smartShotElapsed / shot.duration, 0, 1);
    const sweep = shot.endAngle !== undefined;
    // Cosine easing eases in and out of each orbital sweep.
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * progress);
    const angle = sweep ? THREE.MathUtils.lerp(shot.angle, shot.endAngle, ease) : shot.angle;
    const sideLook = sweep ? THREE.MathUtils.lerp(shot.look, shot.endLook, ease) : shot.look;
    const focus = this._smartFocus;
    const focused = focus?.until > this.time;
    if (focused && focus.followDragon && sim.dragon?.alive) {
      focus.x = gameToWorldX(sim.dragon.x);
      focus.y = gameToWorldY(sim.dragon.y);
    }

    let lookX = this._smartBattleX * 0.4 + sideLook;
    let lookY = shot === SMART_VIEWS[0] ? 18 : 15;
    let radius = shot.radius + (sweep ? Math.sin(Math.PI * progress) * 7 : 0);
    if (focused) {
      lookX = THREE.MathUtils.lerp(lookX, THREE.MathUtils.clamp(focus.x, -40, 40), 0.65);
      lookY = THREE.MathUtils.clamp(focus.y, 13, 23);
      radius -= focus.priority >= 3 ? 7 : 3;
    }
    radius = THREE.MathUtils.clamp(radius, 47, CAMERA_PRESETS.smart.pos.z);
    // Rise over the town's tall rear curtain wall and citadel as the orbit
    // moves behind the arena, keeping the armies in view throughout the sweep.
    const rearLift = 47 * THREE.MathUtils.smoothstep(-Math.cos(angle), -0.25, 1);
    const height = Math.max(shot.height + (lookY - 15) * 0.45 + rearLift, lookY + 7);
    this.targetLookAt.set(lookX, lookY, 0);
    this.targetCamPos.set(Math.sin(angle) * radius, height, Math.cos(angle) * radius);
  }

  _advanceSmartCamera(dt) {
    const goalAngle = Math.atan2(this.targetCamPos.x, this.targetCamPos.z);
    const angle = this._smartOrbitPosition.x;
    const angleOffset = THREE.MathUtils.euclideanModulo(goalAngle - angle + Math.PI, Math.PI * 2) - Math.PI;
    this._smartOrbitGoal.set(angle + angleOffset, this.targetCamPos.y, Math.hypot(this.targetCamPos.x, this.targetCamPos.z));
    smoothCameraVector(this._smartOrbitPosition, this._smartOrbitGoal, this._smartOrbitVelocity, dt, 1.8, SMART_ORBIT_SPEED);
    const orbit = this._smartOrbitPosition;
    this.camera.position.set(Math.sin(orbit.x) * orbit.z, orbit.y, Math.cos(orbit.x) * orbit.z);
    smoothCameraVector(this.controls.target, this.targetLookAt, this._smartLookVelocity, dt, 1.6, SMART_LOOK_SPEED);
  }

  _getOutsideGroundY(wx, wz) {
    const baseY = this.sceneryGroup.position.y;
    if (this.viewDistance === 'low') {
      const onScreenPlinth = Math.abs(wx) <= 18 && wz <= -13.3 && wz >= -25.3;
      return baseY + (onScreenPlinth ? 2 : 0);
    }
    const onCourtyard = wz <= -10 && wz >= -37 && Math.abs(wx) <= 63;
    return baseY + (onCourtyard ? 2 : 0);
  }

  _standGroundOffset() {
    if (this.viewDistance !== 'high') {
      return this.sceneryGroup.position.y - (FOREST_STANDS.nominalGroundY + FOREST_STANDS.firstStep);
    }
    return this.sceneryGroup.position.y + 2 - FOREST_STANDS.nominalGroundY;
  }

  _maybeSpawnSnowman(x, laneOffset) {
    const sim = this._lastSim;
    if (!sim) return;
    const side = x < GAME_WIDTH / 2 ? 0 : 1;
    const center = ELEMENTAL_TERRAIN_CENTERS[side];
    if (sim.elementalTerrain?.[side] !== MagicElement.Ice ||
        Math.abs(x - center) > ELEMENTAL_TERRAIN_RADIUS || Math.abs(laneToWorldZ(laneOffset)) >= TERRAIN_HALF_Z) return;

    const snowmen = this.snowmen ??= [null, null];
    const previous = snowmen[side];
    if ((previous?.generation === sim.roundGeneration && previous?.until > this.time) || Math.random() >= 0.18) return;

    const group = previous?.group ?? new THREE.Group();
    if (!previous) {
      const { snow, snowmanCoal, snowmanCarrot, darkOakLog } = this.mcMats;
      const block = (material, w, h, d, x, y, z) => {
        const mesh = new THREE.Mesh(this._voxelBoxGeo, material);
        mesh.scale.set(w, h, d);
        mesh.position.set(x, y, z);
        mesh.castShadow = mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
      };
      block(snow, 1.35, 0.90, 1.20, 0, 0.45, 0);
      block(snow, 1.10, 0.86, 0.98, 0, 1.29, 0);
      block(snow, 0.90, 0.84, 0.83, 0, 2.12, 0);
      block(snowmanCarrot, 0.18, 0.18, 0.46, 0, 2.10, 0.56);
      for (const sign of [-1, 1]) {
        block(snowmanCoal, 0.14, 0.15, 0.07, sign * 0.23, 2.30, 0.42);
        block(darkOakLog, 0.72, 0.13, 0.14, sign * 0.78, 1.61, 0).rotation.z = sign * 0.52;
      }
      block(snowmanCoal, 0.14, 0.14, 0.08, 0, 1.36, 0.49);
      block(snowmanCoal, 0.14, 0.14, 0.08, 0, 0.96, 0.49);
      this.scene.add(group);
    }
    const margin = ELEMENTAL_TERRAIN_RADIUS - 6;
    group.position.x = gameToWorldX(THREE.MathUtils.clamp(x, center - margin, center + margin));
    group.position.z = 5.5;
    group.rotation.y = side === 0 ? 0.23 : -0.23;
    snowmen[side] = { group, generation: sim.roundGeneration, until: this.time + 9 };
  }

  _updateSnowmen(sim, visible) {
    for (const snowman of this.snowmen ?? []) {
      if (!snowman) continue;
      const { group, generation, until } = snowman;
      const remaining = until - this.time;
      group.visible = visible && generation === sim.roundGeneration && remaining > 0;
      if (!group.visible) continue;
      group.position.y = this.getTerrainWorldY(sim, group.position.x, group.position.z);
      const pop = THREE.MathUtils.smoothstep(9 - remaining, 0, 0.28);
      const melt = THREE.MathUtils.smoothstep(remaining, 0, 0.55);
      group.scale.set(0.8 + pop * 0.2, Math.max(0.01, pop * melt), 0.8 + pop * 0.2);
    }
  }

  handleEvent(type, payload = {}) {
    if (type === 'magic_cast' && payload.element === MagicElement.Ice) {
      this._maybeSpawnSnowman(payload.x, payload.laneOffset ?? 0);
    }
    if (type === 'stand_land') {
      this.standImpact = { x: gameToWorldX(payload.x), time: this.time };
      payload = { ...payload, y: payload.y - this._standGroundOffset() / 0.2 };
    }
    let fans = null;
    if (type === 'unit_die' || type === 'castle_hit') fans = 1 - payload.side;
    if (type === 'charge_shout') fans = payload.side;
    if (type === 'dragon_slayer' && (payload.side === 0 || payload.side === 1)) {
      fans = payload.side;
      this.scoreboard.spectators.reactionAt = this.time;
    }
    if (type === 'commander_skill' && (payload.side === 0 || payload.side === 1)) {
      this.commanderSkillPulse[payload.side] = 1.65;
      fans = payload.side;
    }
    if (type === 'round_win') fans = 0;
    if (type === 'game_over') fans = 1;
    if ((type === 'commander_skill' && payload.cast) || type === 'round_win' || type === 'game_over') {
      this.scoreboard.spectators.reactionAt = this.time;
    }
    if ((fans === 0 || fans === 1) && (this.time - this.cheerStart[fans] > 1.65 || payload.destroyed)) {
      this.cheerStart[fans] = this.time;
    }
    if (this.presetName === 'smart' && this.presetLerpActive) {
      if (type === 'castle_hit') this._focusSmartCamera(payload.x, payload.y, payload.destroyed ? 5 : 3);
      else if (type === 'dragon_slayer') {
        this._focusSmartCamera(payload.x, payload.y, 3, true);
      } else if (type === 'dragon_swoop') {
        this._focusSmartCamera(payload.x, payload.y - 26, 3, true);
      } else if (type === 'dragon_fire' && payload.boss) {
        this._focusSmartCamera((payload.sourceX + payload.x) / 2, (payload.sourceY + payload.y) / 2, 2);
      } else if (type === 'dragon_fire' || (type === 'dragon_grab' && !payload.swoop)) {
        this._focusSmartCamera(payload.x, payload.y, 2, type === 'dragon_grab' && !payload.rider);
      } else if (type === 'charge_shout') this._focusSmartCamera(payload.x, payload.y, 1);
    }
    if (this.vfx) {
      this.vfx.handleEvent(type, payload, this._lastSim);
    }
  }

  sync(sim, dt = 0.016, matchup = null, introElapsed = null) {
    const safeDt = Math.min(0.1, Math.max(0.001, dt));
    this.time += safeDt;
    this._lastSim = sim;
    const inIntro = introElapsed !== null;
    const introStarting = inIntro && (!this._inBattlefieldIntro || introElapsed < this._lastIntroElapsed);
    const introEnded = !inIntro && this._inBattlefieldIntro;
    this._inBattlefieldIntro = inIntro;
    this._lastIntroElapsed = introElapsed;
    const terrainRise = inIntro ? THREE.MathUtils.smoothstep(introElapsed, TERRAIN_RISE_START, CASTLE_RISE_START) : 1;
    const castleRise = inIntro ? THREE.MathUtils.smoothstep(introElapsed, CASTLE_RISE_START, COMMANDER_WALK_START) : 1;
    const commanderWalk = inIntro ? THREE.MathUtils.clamp(
      (introElapsed - COMMANDER_WALK_START) / (BATTLEFIELD_INTRO_DURATION - COMMANDER_WALK_START), 0, 1,
    ) : 1;

    // 1. Deformable voxel terrain sync
    const tv = sim.terrainVersion ?? 0;
    const newRound = sim.roundGeneration !== undefined
      ? sim.roundGeneration !== this.lastRoundGeneration
      : sim.currentRound !== this.lastRoundNumber || tv < this.lastTerrainVersion ||
        (this.lastBattleTime !== null && (sim.battleTime ?? 0) < this.lastBattleTime);
    if (newRound) {
      this.cheerStart.fill(-Infinity);
      this.standImpact = null;
      for (const obj of this.unitMap.values()) this._releaseUnit(obj);
      this.unitMap.clear();
      this.deadUnits = new WeakSet();
      this._smartFocus = null;
      this._smartScanAt = 0;
      this._smartNextFocusAt = this.time + SMART_SHOT_REST;
      const overview = CAMERA_PRESETS.overview;
      const preset = !inIntro && this.presetName === 'scoreboard' ? CAMERA_PRESETS.scoreboard : overview;
      this.targetCamPos.copy(preset.pos);
      this.targetLookAt.copy(preset.target);
      if (preset === CAMERA_PRESETS.scoreboard) this._fitScoreboardCamera();
      this.camera.position.copy(this.targetCamPos);
      this.controls.target.copy(this.targetLookAt);
      this.controls.update();
      this._smartOrbitPosition.set(
        Math.atan2(overview.pos.x, overview.pos.z),
        overview.pos.y,
        Math.hypot(overview.pos.x, overview.pos.z),
      );
      this._smartOrbitVelocity.set(0, 0, 0);
      this._smartLookVelocity.set(0, 0, 0);
    }
    if (introStarting) {
      this.camera.position.copy(CAMERA_PRESETS.overview.pos);
      this.controls.target.copy(CAMERA_PRESETS.overview.target);
      this.controls.update();
    } else if (introEnded) {
      this.setCameraPreset(this.presetName);
    }
    // Keep both castles in the shot on narrow screens, then restore the normal view.
    if (inIntro || introEnded) {
      const zoom = inIntro ? Math.min(1, this.camera.aspect / 1.55) : 1;
      if (this.camera.zoom !== zoom) {
        this.camera.zoom = zoom;
        this.camera.updateProjectionMatrix();
      }
    }
    this.lastRoundGeneration = sim.roundGeneration;
    this.lastRoundNumber = sim.currentRound;
    this.lastBattleTime = sim.battleTime ?? 0;
    if (newRound || tv !== this.lastTerrainVersion || terrainRise !== this._terrainRise) {
      const terrainChanged = this._updateTerrain(sim.terrainY, sim.terrainBaseline, newRound, sim.terrainProfile, sim.elementalTerrain, terrainRise);
      this._terrainRise = terrainRise;
      this.lastTerrainVersion = tv;
      // Keep arena-edge torches, fences, boulders & flowers seated flush on voxel terrain
      if (terrainChanged && this.ridgeProps) {
        for (let i = 0; i < this.ridgeProps.length; i++) {
          const rp = this.ridgeProps[i];
          rp.mesh.position.y = this.getTerrainWorldY(sim, rp.px, rp.pz) + rp.yOff;
        }
      }
    }

    // 2. Sky, weather, fog, lighting, clouds, river, torch flicker
    this._updateWeather(sim, safeDt);
    const showArena = this.viewDistance !== 'low';
    const showFar = this.viewDistance === 'high';
    if (this.quality !== 'low' && showArena) {
      const sceneryUpdateDue = this.time >= (this._nextCrowdUpdate ?? 0);
      // Match new throws to a hand before drawing their first frame, even on medium quality.
      const needsReleasePose = sim.crowdStones?.some((stone) => stone.active && !stone.releasePoint);
      if (sceneryUpdateDue || needsReleasePose) this._updateCrowd(sim);
      if (sceneryUpdateDue) {
        if (showFar) {
          this._updateForestVisitors();
          this._updateMoatWildlife();
        }
        this._nextCrowdUpdate = this.time + (this.quality === 'medium' ? 0.083 : 0);
      }
    }
    if (this.quality !== 'low' && showFar && this.backdropCastles?.length) {
      for (const entry of this.backdropCastles) {
        updateCommanderCastleDecor(entry.castle, this.time, safeDt);
      }
    }
    if (this.quality !== 'low' && showFar) this._updateFireworks(sim, safeDt);
    this._updateAtmosphere(sim, safeDt, matchup);
    this._updateAirdrop(sim);
    this._updateForestSign(sim);

    // 3. Castles (grounded flush on voxel cobblestone foundation)
    const leftGroundY = this.getTerrainWorldY(sim, gameToWorldX(22), 0);
    const rightGroundY = this.getTerrainWorldY(sim, gameToWorldX(378), 0);
    const castleDepth = (1 - castleRise) * 26;
    this.castles[0].group.position.y = leftGroundY - castleDepth;
    this.castles[1].group.position.y = rightGroundY - castleDepth;
    const wind = typeof sim.getBattleWind === 'function' ? sim.getBattleWind() : (sim.wind ?? 0);
    const castleHp = sim.castleHp || [300, 300];
    for (const [side, castle] of this.castles.entries()) {
      updateCastle(castle, castleHp[side], this.time, wind, safeDt, sim.castleMaxHp?.[side], newRound, {
        posture: sim.posture?.[side], rallying: sim.rallying?.[side], battleTime: sim.battleTime,
      });
      updateCommanderCastleDecor(castle, this.time, safeDt);
      castle.group.visible = castleRise > 0;
    }
    this._syncCastleCommanders(sim, safeDt, commanderWalk);

    // 4. Catapults (flush with exact 3D voxel terrain)
    const leftCatY = sim.leftCatapult
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.leftCatapult.x), laneToWorldZ(sim.leftCatapult.laneOffset ?? 0))
      : null;
    const rightCatY = sim.rightCatapult
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.rightCatapult.x), laneToWorldZ(sim.rightCatapult.laneOffset ?? 0))
      : null;
    updateCatapult(this.catapults[0], inIntro ? null : sim.leftCatapult, safeDt, leftCatY);
    updateCatapult(this.catapults[1], inIntro ? null : sim.rightCatapult, safeDt, rightCatY);

    // 5. Covers, Units, Dragon, Projectiles
    this._syncCovers(sim, !inIntro);
    this._updateSnowmen(sim, !inIntro);
    if (!inIntro) this._syncUnits(sim, safeDt);
    const bossFireGroundY = !inIntro && sim.dragon?.alive &&
      (sim.dragon.firePhase === 'windup' || sim.dragon.firePhase === 'breath')
      ? this.getTerrainWorldY(sim, gameToWorldX(sim.dragon.fireX ?? sim.dragon.x), laneToWorldZ(sim.dragon.fireLane ?? 0))
      : null;
    updateDragonBoss(this.dragonObj, inIntro ? null : sim.dragon, this.time, this.camera, safeDt, newRound, bossFireGroundY);
    this._syncArrows(sim);

    // 6. VFX (pass terrain sampler so Mage beams, domes, and thunderbolts sit flush)
    this.vfx.sync(sim, safeDt, (s, x, z) => this.getTerrainWorldY(s, x, z),
      unit => this.unitMap.get(unit)?.group.position.y);
    this.vfx.group.visible = !inIntro;

    // 7. Camera preset animation
    const camDt = safeDt * this.cameraSpeedMultiplier;
    if (!inIntro && this.presetName === 'smart' && this.presetLerpActive) {
      if (!sim.paused) this._updateSmartCamera(sim, camDt);
      this._advanceSmartCamera(camDt);
    } else if (!inIntro && this.presetName === 'cinematic' && this.presetLerpActive) {
      this._cinematicTime += camDt;
      const orbitAngle = Math.sin(this._cinematicTime * 0.22) * 0.58;
      this.targetCamPos.set(Math.sin(orbitAngle) * 52, 16.5 + Math.sin(this._cinematicTime * 0.4) * 2.5, Math.cos(orbitAngle) * 46);
      this.targetLookAt.set(Math.sin(orbitAngle * 0.4) * 6, 16.5, 0);
    }

    if (!inIntro && this.presetLerpActive && this.presetName !== 'smart') {
      if (this._orbitalTransition) {
        this._advanceSmartCamera(camDt);
      } else {
        const lerpAmt = Math.min(1, camDt * 4.2);
        this.camera.position.lerp(this.targetCamPos, lerpAmt);
        this.controls.target.lerp(this.targetLookAt, lerpAmt);
      }
      if (
        this.presetName !== 'cinematic' &&
        this.camera.position.distanceTo(this.targetCamPos) < 0.08 &&
        this.controls.target.distanceTo(this.targetLookAt) < 0.08
      ) {
        this.presetLerpActive = false;
        this._orbitalTransition = false;
      }
    }

    if (this._keyCamInput.left || this._keyCamInput.right || this._keyCamInput.up || this._keyCamInput.down) {
      const h = (this._keyCamInput.right ? 1 : 0) - (this._keyCamInput.left ? 1 : 0);
      const v = (this._keyCamInput.down ? 1 : 0) - (this._keyCamInput.up ? 1 : 0);
      const kDt = safeDt * this.cameraSpeedMultiplier;
      if (this._keyCamInput.shift) {
        if (h !== 0) {
          this._keyCamRight.setFromMatrixColumn(this.camera.matrixWorld, 0);
          this._keyCamRight.y = 0;
          if (this._keyCamRight.lengthSq() > 1e-6) this._keyCamRight.normalize();
          const panStep = h * 34 * kDt;
          const prevX = this.controls.target.x;
          const prevZ = this.controls.target.z;
          const nextX = THREE.MathUtils.clamp(prevX + this._keyCamRight.x * panStep, -65, 65);
          const nextZ = THREE.MathUtils.clamp(prevZ + this._keyCamRight.z * panStep, -45, 45);
          const dx = nextX - prevX;
          const dz = nextZ - prevZ;
          this.controls.target.x = nextX;
          this.controls.target.z = nextZ;
          this.camera.position.x += dx;
          this.camera.position.z += dz;
        }
        if (v !== 0) {
          this._keyCamOffset.subVectors(this.camera.position, this.controls.target);
          this._keyCamSpherical.setFromVector3(this._keyCamOffset);
          this._keyCamSpherical.radius = THREE.MathUtils.clamp(
            this._keyCamSpherical.radius + v * 38 * kDt,
            this.controls.minDistance,
            this.controls.maxDistance,
          );
          this.camera.position.copy(this.controls.target).add(this._keyCamOffset.setFromSpherical(this._keyCamSpherical));
        }
      } else {
        this._keyCamOffset.subVectors(this.camera.position, this.controls.target);
        this._keyCamSpherical.setFromVector3(this._keyCamOffset);
        this._keyCamSpherical.theta += h * 1.15 * kDt;
        this._keyCamSpherical.phi = THREE.MathUtils.clamp(
          this._keyCamSpherical.phi + v * 0.75 * kDt,
          this.controls.minPolarAngle,
          this.controls.maxPolarAngle,
        );
        this.camera.position.copy(this.controls.target).add(this._keyCamOffset.setFromSpherical(this._keyCamSpherical));
      }
    }

    this.controls.update();

    // Medium quality renders moving shadows at 10Hz. Models and camera remain smooth.
    if (this.quality === 'medium' && this.time >= (this._nextShadowUpdate ?? 0)) {
      this.renderer.shadowMap.needsUpdate = true;
      this._nextShadowUpdate = this.time + 0.1;
    }

    // 8. Camera shake from sim.shakeFrames
    const shakeFrames = sim.shakeFrames ?? 0;
    if (shakeFrames > 0 && this.presetName !== 'smart' && !this._orbitalTransition) {
      const intensity = Math.min(1.4, shakeFrames * 0.14);
      this._shakeOffset.set(
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity * 0.4
      );
      this.camera.position.add(this._shakeOffset);
      this.renderer.render(this.scene, this.camera);
      this.camera.position.sub(this._shakeOffset);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  _buildArenaMoat(terraceY, makeBox) {
    const width = MOAT_HALF_WIDTH * 2;
    const near = MOAT_BANK_Z - 0.24;
    const far = TERRAIN_HALF_Z;
    const depth = near - far;
    const water = new THREE.PlaneGeometry(width, depth);
    for (let i = 0; i < water.attributes.uv.count; i++) {
      water.attributes.uv.setX(i, water.attributes.uv.getX(i) * width / depth);
    }
    this.moatWater = new THREE.Mesh(water, this.mcMats.water.clone());
    this.moatWater.material.opacity = 0.66;
    this.moatWater.position.set(0, terraceY * 0.63, (far + near) / 2);
    this.moatWater.rotation.x = -Math.PI / 2;
    this.arenaSceneryGroup.add(this.moatWater);

    const { cobblestone, stoneBricks } = this.mcMats;
    const stoneCount = 28;
    const section = width / stoneCount;
    for (let i = 0; i < stoneCount; i++) {
      const x = -MOAT_HALF_WIDTH + (i + 0.5) * section;
      const bank = makeBox(section, terraceY, 0.55, cobblestone);
      bank.position.set(x, terraceY / 2, MOAT_BANK_Z + 0.035);
      const coping = makeBox(section - 0.055, 0.22, 0.82, stoneBricks);
      coping.position.set(x, terraceY + 0.055, MOAT_BANK_Z + 0.015);
      this.arenaSceneryGroup.add(bank, coping);
    }
    for (const side of [-1, 1]) {
      const endBank = makeBox(0.58, terraceY, depth, cobblestone);
      endBank.position.set(side * (MOAT_HALF_WIDTH + 0.29), terraceY / 2, (near + far) / 2);
      this.arenaSceneryGroup.add(endBank);
    }
    this._buildMoatWildlife();
  }

  _buildMoatWildlife() {
    const group = new THREE.Group();
    group.position.copy(this.moatWater.position);
    this.farSceneryGroup.add(group);
    const palette = new THREE.MeshLambertMaterial();
    const ducks = [];
    const fish = [];
    const bill = 0xf8a43f, eye = 0x232b33;

    for (const [index, centerX] of [-33, 0, 33].entries()) {
      for (let i = 0; i < 2; i++) {
        const bird = new THREE.Group();
        const feathers = i ? 0xffdc77 : 0xfff4df;
        const wing = i ? 0xeeb04a : 0xdacbb5;
        const body = voxelProp([
          [feathers, 0, 0.20, 0, 1.20, 0.54, 0.73],
          [feathers, -0.56, 0.41, 0, 0.40, 0.24, 0.46],
          [feathers, 0.38, 0.59, 0, 0.37, 0.53, 0.38],
          [feathers, 0.54, 0.86, 0, 0.54, 0.47, 0.47],
          [bill, 0.90, 0.79, 0, 0.35, 0.17, 0.32],
          ...[-1, 1].flatMap(side => [
            [wing, -0.12, 0.28, side * 0.36, 0.68, 0.24, 0.16],
            [eye, 0.65, 0.92, side * 0.24, 0.10, 0.10, 0.03],
          ]),
        ], palette);
        const wake = voxelProp([-1, 1].flatMap(side => [
          [0xa3d9f4, -0.78, 0.025, side * 0.38, 0.35, 0.02, 0.07],
          [0x76b9e5, -1.17, 0.025, side * 0.52, 0.40, 0.02, 0.06],
        ]), palette);
        bird.scale.setScalar(i ? 0.62 : 1);
        bird.add(body, wake);
        group.add(bird);
        ducks.push({ bird, body, centerX, phase: index * 2.1 - i * 0.69 });
      }

      for (const [i, color] of [0xff984f, 0xf9dc83, 0x68dbca].entries()) {
        const swimmer = new THREE.Group();
        const body = voxelProp([
          [color, 0, 0, 0, 0.94, 0.30, 0.36],
          [color, 0.44, 0, 0, 0.28, 0.21, 0.27],
          [color, -0.11, 0.16, 0, 0.36, 0.15, 0.13],
          [eye, 0.43, 0.05, 0, 0.08, 0.075, 0.30],
        ], palette);
        const tail = voxelProp([
          [color, -0.12, 0, 0, 0.28, 0.14, 0.19],
          [color, -0.30, 0.025, 0, 0.18, 0.34, 0.14],
        ], palette);
        tail.position.x = -0.42;
        swimmer.add(body, tail);
        group.add(swimmer);
        fish.push({ swimmer, tail, centerX, phase: index * 2.7 + i * 1.8, index: fish.length });
      }
    }
    this.moatWildlife = { group, palette, ducks, fish };
    this._updateMoatWildlife();
  }

  _updateMoatWildlife() {
    const { ducks, fish } = this.moatWildlife;
    for (const { bird, body, centerX, phase } of ducks) {
      const angle = this.time * 0.32 + phase;
      const x = Math.cos(angle), z = Math.sin(angle);
      bird.position.set(centerX + 8.5 * x, 0, 1.43 * z);
      bird.rotation.y = Math.atan2(-1.43 * x, -8.5 * z);
      body.position.y = Math.sin(this.time * 4 + phase) * 0.075;
      body.rotation.z = Math.sin(this.time * 4 + phase) * 0.075;
    }
    for (const { swimmer, tail, centerX, phase, index } of fish) {
      const angle = this.time * 0.68 + phase;
      const x = Math.cos(angle), z = Math.sin(angle);
      const leap = (this.time + index * 2.2) % 10 - 1.5;
      const height = 0.90 * Math.max(0, 1 - (leap / 0.47) ** 2);
      swimmer.position.set(centerX + 11 * x, -0.36 + height + 0.05 * Math.sin(angle * 2), 1.8 * z);
      swimmer.rotation.set(0, Math.atan2(-1.8 * x, -11 * z), -leap * height * 3, 'YXZ');
      tail.rotation.y = Math.sin(this.time * 12 + phase) * 0.62;
    }
  }

  _buildForestVisitors(terraceY, makeBox) {
    const group = new THREE.Group();
    group.position.y = terraceY;
    this.farSceneryGroup.add(group);
    const palette = new THREE.MeshLambertMaterial();
    const addVoxels = (parent, parts) => {
      const mesh = voxelProp(parts, palette);
      parent.add(mesh);
      return mesh;
    };
    const plank = 0x926341, log = 0x593a2a, iron = 0x33393d;
    const people = [];
    const addPerson = (x, y, z, heading, coat, skin, hat, activity) => {
      const person = new THREE.Group();
      person.position.set(x, y, z);
      person.rotation.y = heading;
      group.add(person);
      const isCamera = activity === 'camera';
      const bodyParts = [
        [coat, 0, 0.94, 0, 0.63, 0.68, 0.38], [coat, -0.43, 0.95, 0, 0.2, 0.58, 0.24],
        [skin, -0.43, 0.63, 0, 0.19, 0.16, 0.23], [skin, 0, 1.57, 0, 0.52, 0.56, 0.49],
        [0x332e2a, -0.13, 1.6, 0.251, 0.08, 0.065, 0.018],
        [0x332e2a, 0.13, 1.6, 0.251, 0.08, 0.065, 0.018],
        [hat, 0, 1.82, 0, 0.7, 0.09, 0.64], [hat, 0, 1.94, -0.03, 0.54, 0.2, 0.49],
      ];
      const legs = [];
      for (const side of [-1, 1]) {
        if (isCamera) {
          const leg = new THREE.Group();
          leg.position.set(side * 0.16, 0.62, 0);
          addVoxels(leg, [[0x3e4651, 0, -0.27, 0, 0.27, 0.54, 0.31], [iron, 0, -0.55, 0.045, 0.28, 0.14, 0.38]]);
          person.add(leg);
          legs.push(leg);
        } else {
          bodyParts.push([0x3e4651, side * 0.16, 0.31, 0, 0.27, 0.62, 0.31]);
        }
      }
      addVoxels(person, bodyParts);
      const arm = new THREE.Group();
      arm.position.set(0.43, 1.19, 0);
      person.add(arm);
      const parts = [[coat, 0, -0.21, 0, 0.2, 0.43, 0.24], [skin, 0, -0.49, 0, 0.19, 0.15, 0.23]];
      if (activity === 'grill') parts.push([iron, 0, -0.81, 0, 0.07, 0.67, 0.10]);
      addVoxels(arm, parts);
      const actor = { arm, phase: x * 0.73, activity };
      if (isCamera) {
        Object.assign(actor, { person, legs, centerX: x, centerZ: z });
        const camera = new THREE.Group();
        camera.position.set(0.44, 1.51, 0.23);
        addVoxels(camera, [
          [iron, 0, 0, 0.08, 0.43, 0.35, 0.69], [0x4f5861, 0, 0, 0.48, 0.31, 0.29, 0.24],
          [0x84bace, 0, 0, 0.607, 0.21, 0.20, 0.025], [iron, 0, 0.23, 0.11, 0.13, 0.12, 0.42],
          [0xe36d51, 0.12, 0.183, 0.25, 0.065, 0.036, 0.09], [0x536474, -0.16, 0.055, -0.325, 0.22, 0.16, 0.13],
        ]);
        person.add(camera);
        actor.camera = camera;
      }
      people.push(actor);
      return { person, actor };
    };

    const canvas = new THREE.MeshLambertMaterial({ color: 0xd99b4c });
    const trim = new THREE.MeshLambertMaterial({ color: 0x70938b });
    for (const [x, z, material] of [[-9, 27, canvas], [-3, 31, trim]]) {
      for (const side of [-1, 1]) {
        const roof = makeBox(2.12, 0.16, 3.9, material, { cast: true });
        roof.position.set(x + side * 0.76, 0.94, z);
        roof.rotation.z = -side * 0.82;
        group.add(roof);
      }
      addVoxels(group, [[log, x, 1.63, z, 0.13, 0.13, 4.08], [0xb79868, x, 0.04, z, 3, 0.08, 3.9],
        [0x674a35, x, 0.58, z - 1.74, 1.45, 1.16, 0.15]]);
    }
    addPerson(-11.2, 0, 30.1, 0.63, 0x577e59, 0xca925c, 0x625044, 'camp');
    addPerson(-6.3, 0, 28.7, -0.64, 0x8e5449, 0xebbe91, 0xb48951, 'camp');
    addPerson(-1.5, 0, 27.3, -1.45, 0x53738a, 0x986548, 0x536b60, 'camp');
    addPerson(-FOREST_CAMERA_X, 0, MOAT_BANK_Z + 1.35, Math.PI, 0xc3944d, 0xd5a275, 0x475761, 'camera');
    addPerson(FOREST_CAMERA_X, 0, MOAT_BANK_Z + 1.65, Math.PI, 0x697e87, 0xab7656, 0x7a5044, 'camera');

    const grillX = 5.5, grillZ = 27;
    const props = [
      [iron, grillX, 0.83, grillZ, 2.4, 0.38, 1.28],
      [0xb44022, grillX, 1.03, grillZ, 1.96, 0.12, 0.96],
      [plank, 9.4, 0.95, 28, 2.1, 0.2, 1.13], [log, 9.4, 0.42, 28, 0.36, 0.86, 0.53],
      [0xe3d6bd, 9.3, 1.09, 28, 0.65, 0.08, 0.53], [0x7a4837, 9.3, 1.19, 28, 0.37, 0.14, 0.26],
      [plank, -7, 0.35, 23.8, 2.1, 0.37, 0.58], [log, -7.8, 0.13, 23.8, 0.26, 0.26, 0.54],
      [log, -6.2, 0.13, 23.8, 0.26, 0.26, 0.54],
    ];
    for (const dx of [-0.98, 0.98]) for (const dz of [-0.47, 0.47]) {
      props.push([iron, grillX + dx, 0.39, grillZ + dz, 0.16, 0.78, 0.16]);
    }
    for (let bar = -4; bar <= 4; bar++) {
      props.push([iron, grillX + bar * 0.25, 1.13, grillZ, 0.07, 0.08, 1.16]);
    }
    for (const dx of [-0.66, 0, 0.66]) {
      props.push([0xbb694b, grillX + dx, 1.23, grillZ, 0.46, 0.16, 0.43]);
    }
    addPerson(5.35, 0, 25.88, 0, 0xc29455, 0xc79062, 0xe9dbbd, 'grill');
    addPerson(7.2, 0, 28.5, -1.5, 0x8d5450, 0xe9ba86, 0x543f36, 'camp');
    addPerson(10.15, 0, 26.65, -0.44, 0x607656, 0xa57354, 0x735438, 'camp');

    const smoke = [];
    for (let i = 0; i < 4; i++) {
      const puff = addVoxels(group, [[0xa2a49f, 0, 0, 0, 1, 1, 1]]);
      smoke.push(puff);
    }

    const pond = FOREST_POND;
    const waterLevel = -0.53;
    const bank = makeBox(pond.width, terraceY - 0.78, pond.depth, this.mcMats.sand);
    bank.position.set(pond.x, -(terraceY + 0.78) / 2, pond.z);
    group.add(bank);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(pond.width, pond.depth), this.mcMats.water);
    water.rotation.x = -Math.PI / 2;
    water.position.set(pond.x, waterLevel, pond.z);
    group.add(water);
    const dockZ = pond.z + pond.depth / 2 - 0.65;
    for (let board = 0; board < 8; board++) {
      props.push([board % 2 ? plank : 0xa9774d, pond.x, 0.1, dockZ + (board - 3.5) * 0.39, 5.5, 0.23, 0.384]);
    }
    for (const dx of [-2.48, 2.48]) {
      props.push([log, pond.x + dx, -0.27, dockZ - 1.2, 0.26, 1.27, 0.26]);
    }
    for (const [dx, dz] of [[-5.7,-3.9], [-5.3,3.8], [5.65,2.1], [4.5,-4.6], [-3.2,-4.6]]) {
      props.push([0x828678, pond.x + dx, -0.17, pond.z + dz, 1.05, 0.75, 0.92]);
    }
    addVoxels(group, props);
    for (const [dx, coat, skin, hat] of [[-1.4, 0x456f85, 0xe5b281, 0xcba469], [1.45, 0x667a4c, 0xbe8559, 0xa58d61]]) {
      const dockY = 0.215;
      const { person, actor } = addPerson(pond.x + dx, dockY, dockZ - 0.6, Math.PI, coat, skin, hat, 'fish');
      addVoxels(actor.arm, [[log, 0, -0.93, 0, 0.075, 1.24, 0.075]]);
      actor.line = addVoxels(person, [[0xd4d8d5, 0, 0, 0, 0.026, 1, 0.026]]);
      actor.bobber = addVoxels(person, [[0xd45038, 0, 0, 0, 0.18, 0.12, 0.18], [0xf7e6c9, 0, 0.08, 0, 0.12, 0.06, 0.12]]);
      actor.waterY = waterLevel - dockY;
    }
    this.forestVisitors = { group, people, smoke, grillX, grillZ, water, materials: [palette, canvas, trim] };
    this._updateForestVisitors();
  }

  _updateForestVisitors() {
    const { people, smoke, grillX, grillZ } = this.forestVisitors;
    for (const actor of people) {
      const { arm, phase, activity, line, bobber, waterY } = actor;
      const wave = Math.sin(this.time * (activity === 'grill' ? 4 : 2) + phase);
      if (activity === 'camera') {
        const { person, legs, camera, centerX, centerZ } = actor;
        const patrol = this.time * 0.36 + phase;
        const stride = Math.sin(this.time * 7 + phase) * Math.abs(Math.cos(patrol));
        person.position.set(centerX + Math.sin(patrol) * 3.2, Math.abs(stride) * 0.06, centerZ + Math.cos(patrol) * 0.7);
        person.rotation.y = Math.atan2(-person.position.x * 0.52, -person.position.z);
        legs[0].rotation.z = stride * 0.52;
        legs[1].rotation.z = -stride * 0.52;
        arm.rotation.x = -1.94;
        camera.rotation.x = -0.13 + stride * 0.035;
      } else if (activity === 'fish') {
        const angle = 1.8 + 0.16 * wave;
        arm.rotation.x = -angle;
        const tipY = arm.position.y - 1.55 * Math.cos(angle);
        const tipZ = 1.55 * Math.sin(angle);
        const bobY = waterY + 0.045 * wave;
        bobber.position.set(arm.position.x, bobY, tipZ);
        line.position.set(arm.position.x, (tipY + bobY) / 2, tipZ);
        line.scale.y = tipY - bobY;
      } else {
        arm.rotation.x = activity === 'grill' ? -1.56 + 0.19 * wave : -0.35 - 0.28 * wave;
      }
    }
    for (const [i, puff] of smoke.entries()) {
      const age = (this.time * 0.65 + i / smoke.length) % 1;
      puff.position.set(grillX + age * 0.85, 1.31 + age * 2.3, grillZ - age * 0.36);
      puff.scale.setScalar(0.48 * Math.sin(age * Math.PI));
    }
  }

  _buildForestSign(terraceY, makeBox) {
    const sign = new THREE.Group();
    sign.position.set(FOREST_SIGN.x, terraceY + FOREST_SIGN.yOffset, FOREST_SIGN.z);
    sign.rotation.y = FOREST_SIGN.rotY;
    const { darkOakLog, sprucePlanks } = this.mcMats;
    const addBox = (mat, x, y, z, w, h, d) => {
      const piece = makeBox(w, h, d, mat, { cast: true });
      piece.position.set(x, y, z);
      sign.add(piece);
    };
    addBox(sprucePlanks, 0, 0, 0, 11.9, 3.95, 0.54);

    const drawSign = (ctx) => {
      ctx.fillStyle = '#283a33';
      ctx.fillRect(0, 0, 768, 768);
      ctx.strokeStyle = '#bb9e64';
      ctx.lineWidth = 5;
      ctx.strokeRect(15, 24, 738, 720);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#dac991';
      ctx.font = '600 54px "LocalNotoSansSC", sans-serif';
      ctx.save();
      ctx.translate(384, 258);
      ctx.scale(1, 3.25);
      ctx.fillText('Powered by', 0, 0, 680);
      ctx.restore();
      ctx.fillStyle = '#f2ead2';
      ctx.font = '700 77px "LocalNotoSansSC", sans-serif';
      ctx.save();
      ctx.translate(384, 481);
      ctx.scale(1, 3.25);
      ctx.fillText("LEN's Ai Station", 0, 0, 710);
      ctx.restore();
    };
    const map = createPixelTexture(768, drawSign);
    document.fonts?.load('700 54px "LocalNotoSansSC"').then(() => {
      const ctx = map.image?.getContext?.('2d');
      if (ctx) {
        drawSign(ctx);
        map.needsUpdate = true;
      }
    }).catch(() => {});
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(11.22, 3.48),
      new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
    plate.position.set(0, 0, 0.29);
    plate.receiveShadow = true;
    sign.add(plate);
    this.sceneryGroup.add(sign);

    const debris = new THREE.Group();
    for (let i = 0; i < 8; i++) {
      const isPost = i < 2;
      debris.add(makeBox(isPost ? 1.8 : 0.85, 0.24, isPost ? 0.36 : 0.54,
        isPost ? darkOakLog : sprucePlanks, { cast: true }));
    }
    debris.visible = false;
    this.sceneryGroup.add(debris);
    this.forestSign = { sign, plate, debris, terraceY };
  }

  _updateForestSign(sim) {
    const { sign, debris, terraceY } = this.forestSign;
    const state = sim.forestSign;
    if (state.phase === 'forest' && this.viewDistance !== 'high') {
      sign.visible = false;
      debris.visible = false;
      return;
    }
    sign.visible = state.phase !== 'broken';
    debris.visible = state.phase === 'broken';
    if (state.phase === 'forest') {
      sign.position.set(FOREST_SIGN.x, terraceY + FOREST_SIGN.yOffset, FOREST_SIGN.z);
      sign.rotation.set(0, FOREST_SIGN.rotY, 0);
      return;
    }

    const x = gameToWorldX(state.x);
    const ground = this.getTerrainWorldY(sim, x, 0);
    if (state.phase === 'flying') {
      const t = THREE.MathUtils.clamp((sim.battleTime - state.dropAt) / FOREST_SIGN_FLIGHT_TIME, 0, 1);
      const arc = 4 * t * (1 - t);
      sign.position.set(
        THREE.MathUtils.lerp(FOREST_SIGN.x, x, t),
        THREE.MathUtils.lerp(terraceY + FOREST_SIGN.yOffset, ground + 2.1, t) + 16 * arc,
        THREE.MathUtils.lerp(FOREST_SIGN.z, 0, t),
      );
      sign.rotation.set(-0.55 * arc, FOREST_SIGN.rotY + t * (2 * Math.PI - FOREST_SIGN.rotY - 0.22), 0.35 * arc);
      return;
    }
    sign.position.set(x, ground + 2.1, 0);
    sign.rotation.set(0, -0.22, 0);

    if (!debris.visible) return;
    const age = Math.max(0, sim.battleTime - state.brokenAt);
    for (const [i, piece] of debris.children.entries()) {
      const t = Math.min(1, age / (0.56 + (i % 3) * 0.12));
      const angle = i * 2.4;
      const spread = t * (2.1 + (i % 4) * 0.65);
      const pieceX = x + Math.cos(angle) * spread;
      const pieceZ = Math.sin(angle) * spread;
      const floor = this.getTerrainWorldY(sim, pieceX, pieceZ);
      piece.position.set(pieceX, THREE.MathUtils.lerp(ground + 3.3, floor + 0.13, t) + 6 * t * (1 - t), pieceZ);
      piece.rotation.set(Math.sin(t * Math.PI) * 1.2, angle + t * 4, Math.sin(t * Math.PI) * 0.8);
    }
  }

  _buildScoreboard(keep, makeBox) {
    // The castle's viewing gallery carries the display in its front wall.
    const gallery = new THREE.Group();
    gallery.position.set(0, 22.6, 3.3);
    keep.add(gallery);
    const { stoneBricks, cobblestone, blueSlate } = this.mcMats;
    const addMasonry = (mat, x, y, z, w, h, d) => {
      const mesh = makeBox(w, h, d, mat, { cast: true });
      mesh.position.set(x, y, z);
      gallery.add(mesh);
    };
    const halfWidth = SCOREBOARD_WIDTH / 2;
    const halfHeight = SCOREBOARD_HEIGHT / 2;
    addMasonry(stoneBricks, 0, 0, -0.2, SCOREBOARD_WIDTH + 1.8, SCOREBOARD_HEIGHT + 0.6, 5.4);
    addMasonry(cobblestone, 0, -halfHeight - 0.4, 0.1, SCOREBOARD_WIDTH + 2.2, 0.55, 5.9);
    addMasonry(stoneBricks, 0, -halfHeight - 0.85, -0.65, SCOREBOARD_WIDTH - 1, 0.5, 4.6);
    addMasonry(blueSlate, 0, halfHeight + 0.42, 0.05, SCOREBOARD_WIDTH + 2.8, 0.65, 6.1);
    addMasonry(blueSlate, 0, halfHeight + 0.93, -0.28, SCOREBOARD_WIDTH + 0.7, 0.45, 5.22);
    addMasonry(cobblestone, 0, halfHeight + 1.97, 0.63, SCOREBOARD_WIDTH + 0.4, 1.63, 1.45);
    addMasonry(blueSlate, 0, halfHeight + 0.22, 2.76, SCOREBOARD_WIDTH + 1.6, 0.44, 0.86);
    addMasonry(cobblestone, 0, -halfHeight - 0.22, 2.76, SCOREBOARD_WIDTH + 1.6, 0.44, 0.86);
    for (const side of [-1, 1]) {
      addMasonry(cobblestone, side * (halfWidth + 0.5), 0, 2.76, 1, SCOREBOARD_HEIGHT + 0.4, 1.1);
      const pierX = side * 11.7;
      const pierTop = -halfHeight - 0.9;
      const pierBase = -gallery.position.y;
      addMasonry(stoneBricks, pierX, (pierTop + pierBase) / 2, -1.1, 3.5, pierTop - pierBase, 5.6);
      addMasonry(cobblestone, pierX, pierBase + 0.55, -1.1, 4.7, 1.1, 6.5);
      addMasonry(stoneBricks, pierX, pierTop - 0.35, -1.1, 4.4, 1.2, 6.1);
      addMasonry(cobblestone, pierX, pierTop + 0.1, -1.1, 5.6, 0.7, 6.6);
    }
    const canvas = document.createElement('canvas');
    canvas.width = 1536;
    canvas.height = 768;
    const context = canvas.getContext('2d');
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    // A little backlight keeps the ink legible without bypassing the scene's lighting and fog.
    const display = new THREE.Mesh(new THREE.PlaneGeometry(SCOREBOARD_WIDTH, SCOREBOARD_HEIGHT),
      new THREE.MeshStandardMaterial({
        map: texture, emissiveMap: texture, emissive: 0xcbd9e6, emissiveIntensity: 0.36,
        roughness: 0.9,
      }));
    display.position.z = 2.58;
    display.receiveShadow = true;
    gallery.add(display);
    const spectators = this._buildScoreboardSpectators(gallery);
    this.scoreboard = { display, context, texture, spectators, key: '', nextRefresh: 0 };
    const screenText = COMMANDERS.map(({ name, title }) => name + title).join('') +
      TERRAIN_PROFILES.map(([, label]) => label).join('') + '战场实况蓝方红方城堡存活击杀伤害总比分时间累计最高天气地形空投进攻防御撤退';
    Promise.allSettled([
      document.fonts?.load('700 88px "DSEG7Classic"'),
      document.fonts?.load('700 36px "LocalNotoSansSC"', screenText),
      document.fonts?.load('700 36px "LocalNotoSansSCHud"', screenText),
    ]).then(() => {
      if (this.scoreboard) {
        this.scoreboard.key = '';
        this.scoreboard.nextRefresh = 0;
      }
    });
  }

  _buildScoreboardSpectators(gallery) {
    // Keep the character rigs off the render tree. Their articulated boxes share
    // two instanced draws across the entire roof, even on low graphics quality.
    const counts = [0, 0];
    const roster = COMMANDERS.map((commander) => {
      const { id } = commander;
      const group = buildCommanderStanding3D(commander, { includeAuraRing: false, castShadow: false });
      group.scale.setScalar(0.94);
      const parts = [];
      group.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const { material } = mesh;
        const { width, height, depth } = mesh.geometry.parameters;
        const color = new THREE.Color(material.userData.voxelColor ?? material.color);
        const batch = material.isMeshBasicMaterial || material.emissiveIntensity >= 0.5 ? 1 : 0;
        counts[batch]++;
        parts.push({ mesh, dimensions: new THREE.Vector3(width, height, depth), color, batch, index: -1 });
      });
      return { id, group, rig: group.userData.commanderRig, parts, gesture: ROOFTOP_SPECTATOR_GESTURES[id] };
    });
    const materials = [new THREE.MeshStandardMaterial({ roughness: 0.85 }), new THREE.MeshBasicMaterial()];
    const batches = counts.map((count, index) => {
      const batch = new THREE.InstancedMesh(this._voxelBoxGeo, materials[index], count);
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, SCOREBOARD_HEIGHT / 2 + 2.75, 1), SCOREBOARD_WIDTH / 2 + 2);
      batch.count = 0;
      gallery.add(batch);
      return batch;
    });
    return { roster, seated: [], batches, matrix: new THREE.Matrix4(), lineup: '', nextUpdate: 0, reactionAt: -Infinity };
  }

  _updateScoreboardSpectators(sim) {
    if (this.viewDistance === 'low') return;
    const crowd = this.scoreboard.spectators;
    const lineup = `${sim.roundGeneration}:${sim.commanders.join('/')}`;
    if (crowd.lineup !== lineup) {
      crowd.lineup = lineup;
      crowd.nextUpdate = 0;
      crowd.seated = crowd.roster.filter(({ id }) => !sim.commanders.includes(id));
      for (let i = crowd.seated.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [crowd.seated[i], crowd.seated[j]] = [crowd.seated[j], crowd.seated[i]];
      }

      const frontCount = Math.ceil(crowd.seated.length / 2);
      const counts = [0, 0];
      for (const [seat, entry] of crowd.seated.entries()) {
        const rear = seat >= frontCount;
        const column = rear ? seat - frontCount : seat;
        const rowCount = rear ? crowd.seated.length - frontCount : frontCount;
        const x = (column - (rowCount - 1) / 2) * 2.4 + (rear ? 0.35 : -0.35);
        entry.group.position.set(x, SCOREBOARD_HEIGHT / 2 + (rear ? 2.785 : 1.155), rear ? 0.68 : 2.02);
        for (const part of entry.parts) {
          part.index = counts[part.batch]++;
          crowd.batches[part.batch].setColorAt(part.index, part.color);
        }
      }
      for (const [index, batch] of crowd.batches.entries()) {
        batch.count = counts[index];
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    }

    if (this.time < crowd.nextUpdate) return;
    crowd.nextUpdate = this.time + (this.quality === 'low' ? 0.08 : 0.032);
    for (const { group, rig, parts, gesture } of crowd.seated) {
      const beat = this.time * (0.82 + rig.seed * 0.059) + rig.seed * 1.8;
      const elapsed = this.time - crowd.reactionAt - Math.abs(group.position.x) * 0.033;
      const reaction = elapsed > 0 && elapsed < 1.45 ? Math.sin(elapsed * Math.PI / 1.45) : 0;
      const lift = Math.max(Math.max(0, Math.sin(beat)) ** 2, reaction);
      animateCommanderRig(rig, this.time, reaction * 0.4, -group.position.x * 0.032, 0);
      gesture(rig, lift, beat);
      group.updateMatrixWorld(true);
      for (const { mesh, dimensions, batch, index } of parts) {
        crowd.batches[batch].setMatrixAt(index, crowd.matrix.copy(mesh.matrixWorld).scale(dimensions));
      }
    }
    for (const batch of crowd.batches) batch.instanceMatrix.needsUpdate = true;
  }

  _updateScoreboard(sim, matchup) {
    const board = this.scoreboard;
    const view = matchup ? (matchup.drawing ? 'draw' : 'matchup') : `${sim.roundGeneration}:${sim.state}:${sim.commanders.join('/')}`;
    if (view === board.view && this.time < board.nextRefresh) return;
    const boardInterval = matchup ? 0.13 : this.presetName === 'scoreboard'
      ? (this.quality === 'low' ? 0.4 : this.quality === 'medium' ? 0.25 : 0.2)
      : (this.quality === 'low' ? 2.5 : this.quality === 'medium' ? 1.5 : 1.0);
    board.nextRefresh = this.time + boardInterval;
    if (board.display) {
      this._scoreboardProjScreenMatrix.multiplyMatrices(
        this.camera.projectionMatrix,
        this.camera.matrixWorldInverse
      );
      this._scoreboardFrustum.setFromProjectionMatrix(this._scoreboardProjScreenMatrix);
      if (!this._scoreboardFrustum.intersectsObject(board.display)) return;
    }
    board.view = view;
    const { context: ctx, texture } = board;
    const round = sim.currentRound ?? 1;
    const seriesScore = sim.roundWins.join(':');
    const seconds = Math.floor(sim.battleTime ?? 0);
    const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
    const names = [sim.getCommanderName(0), sim.getCommanderName(1)];
    const winner = sim.getRoundWinner();
    let state = '对战中';
    if (winner !== null) state = `${names[winner]} 获胜`;
    else if (sim.state === RunState.Draw) state = '双方战平';
    else if (this._inBattlefieldIntro) state = '开局准备';
    else if (sim.paused) state = '暂停';
    const weather = SCREEN_WEATHER[sim.weather] ?? '晴朗';
    const wind = sim.getBattleWind();
    const windLabel = Math.abs(wind) <= 0.08 ? '无风' : `${wind > 0 ? '东' : '西'}风 ${Math.abs(wind).toFixed(1)}`;
    const mode = sim.sandboxConfig ? '沙盒' : `战役 · ${DIFFICULTY_OPTIONS.find(([id]) => id === sim.difficulty)?.[1] ?? '普通'}`;
    const total = sim.currentScore ?? 0;
    const best = sim.highScore ?? 0;
    const feverTime = sim.feverTime ?? FEVER_TIME;
    const buff = sim.getBuffTag() || '';
    const fever = feverTime > 0 && seconds >= feverTime ? '激战' : '';
    const terrain = TERRAIN_PROFILES.find(([id]) => id === sim.terrainProfile)?.[1] ?? '平地';
    const drop = sim.airdrop;
    const activeDrop = sim.state === RunState.Fighting && drop?.phase !== 'waiting' ? drop : null;
    let supply = '等待投放';
    if (activeDrop) {
      supply = drop.phase === 'falling' ? '降落中' : drop.contested ? '争夺中' : drop.owner < 0
        ? '待占领' : `${names[drop.owner]} ${Math.floor(drop.progress * 100)}%`;
    } else if (sim.state !== RunState.Fighting) supply = '本局已结束';
    const teams = [0, 1].map(side => {
      const stats = sim.roundStats?.[side];
      const commander = COMMANDER_BY_ID.get(sim.getCommander(side));
      return {
        name: names[side], title: commander?.title, accent: commander?.accent,
        troops: sim.getAliveCount(side), kills: stats?.kills ?? 0, damage: Math.round(stats?.damage ?? 0),
        hp: Math.max(0, Math.round(sim.castleHp?.[side] ?? 0)), maxHp: sim.castleMaxHp?.[side] ?? 1,
        orders: [DOCTRINE_META[sim.formation[side]]?.nameZh, POSTURE_META[sim.posture[side]]?.nameZh].filter(Boolean).join('  /  '),
      };
    });
    const mapTick = this.presetName === 'scoreboard' ? Math.floor(sim.battleTime * 4) : seconds;
    const key = JSON.stringify(matchup ?? [sim.roundGeneration, round, seriesScore, mapTick, state, weather, windLabel,
      supply, terrain, mode, total, best, buff, fever, teams]);
    if (board.key === key) return;
    board.key = key;

    const rect = (color, x, y, width, height) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, width, height);
    };
    const text = (value, x, y, size, color, maxWidth, font = SCOREBOARD_FONT) => {
      ctx.fillStyle = color;
      ctx.font = `700 ${size}px ${font}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(value, x, y, maxWidth);
    };
    const label = '#a7bcd0';
    const white = '#f1f6ff';
    const gold = '#ffd887';
    const digits = '"DSEG7Classic", monospace';
    rect('#091422', 0, 0, ctx.canvas.width, ctx.canvas.height);
    rect('#293e52', 12, 12, 1512, 744);
    rect('#0b1828', 16, 16, 1504, 736);
    rect('#13283a', 40, 36, 1456, 72);
    rect('#e6b663', 40, 36, 7, 72);
    text(matchup?.heading || '战场实况', 768, 71, 49, white, 820);
    text(mode, 1320, 72, 28, label, 330);

    if (matchup) {
      for (const [side, fighter] of matchup.fighters.entries()) {
        const x = side === 0 ? 40 : 989;
        const cx = x + 253.5;
        const color = fighter.color || label;
        rect(side === 0 ? '#112e43' : '#39202c', x, 152, 507, 522);
        rect(color, x, 152, 507, 6);
        text(fighter.status || (side === 0 ? '蓝方' : '红方'), cx, 250, 44, color, 440);
        rect('#ffffff27', x + 42, 318, 423, 2);
        text(fighter.name, cx, 408, 88, white, 440);
        text(fighter.title, cx, 510, 40, color, 440);
      }
      text('VS', 768, 390, 112, matchup.drawing ? label : gold, 290, '"Silkscreen", monospace');
      text(`总比分  ${seriesScore}`, 768, 521, 40, white, 350);
      texture.needsUpdate = true;
      return;
    }

    for (const [side, team] of teams.entries()) {
      const blue = side === 0;
      const x = blue ? 40 : 989;
      const cx = x + 253.5;
      const color = blue ? '#82d5ff' : '#ff9d9d';
      rect(blue ? '#102c41' : '#36202b', x, 126, 507, 358);
      rect(color, x, 126, 507, 6);
      text(blue ? '蓝方' : '红方', x + 62, 166, 29, color, 105);
      text(team.title || '', x + 315, 166, 29, team.accent || color, 340);
      text(team.name, cx, 226, 61, white, 450);
      rect('#ffffff27', x + 26, 269, 455, 2);
      text('城堡', x + 67, 305, 31, label, 94);
      text(`${team.hp} / ${team.maxHp}`, x + 333, 305, 37, white, 284);
      rect('#060e19', x + 26, 335, 455, 14);
      rect(color, x + 26, 335, 455 * Math.min(1, team.hp / Math.max(1, team.maxHp)), 14);
      const metrics = [['存活', team.troops], ['击杀', team.kills], ['伤害', team.damage]];
      for (const [i, [name, value]] of metrics.entries()) {
        const metricX = x + 90 + i * 164;
        text(name, metricX, 381, 29, label, 145);
        text(value, metricX, 423, 41, white, 145, digits);
      }
      text(team.orders, cx, 462, 27, color, 455);
    }
    rect('#132135', 563, 126, 410, 358);
    text(`第 ${round} 回合`, 768, 162, 34, label, 350);
    text('总比分', 768, 210, 25, label, 350);
    text(seriesScore, 768, 277, 96, gold, 355, digits);
    text(clock, 768, 363, 54, white, 356, digits);
    const status = sim.state === RunState.Fighting && fever ? `${state} · ${fever}` : state;
    text(status, 768, 423, 33, '#a2edce', 370);
    text(`累计 ${total}  ·  最高 ${best}`, 768, 462, 23, label, 370);

    const fieldInfo = [
      ['天气 / 风向', `${weather} · ${windLabel}`],
      ['战场地形', [terrain, buff].filter(Boolean).join(' · ')],
      ['空投补给', supply],
    ];
    for (const [i, [name, value]] of fieldInfo.entries()) {
      const x = 40 + i * 490;
      rect('#142638', x, 500, 476, 84);
      text(name, x + 238, 522, 24, label, 420);
      text(value, x + 238, 556, 34, i === 2 && activeDrop ? gold : white, 420);
    }
    text('战场分布', 768, 609, 27, label, 360);
    this._drawScoreboardMinimap(ctx, sim, activeDrop);
    texture.needsUpdate = true;
  }

  _drawScoreboardMinimap(ctx, sim, drop) {
    const left = 40, width = 1456, top = 631, height = 99;
    const mapX = x => left + Math.round(x / GAME_WIDTH * width);
    ctx.fillStyle = '#123147'; ctx.fillRect(left, top, width / 2, height);
    ctx.fillStyle = '#392431'; ctx.fillRect(left + width / 2, top, width / 2, height);
    ctx.fillStyle = '#ffffff55'; ctx.fillRect(left + width / 2 - 1, top, 2, height);
    if (drop) {
      ctx.fillStyle = '#ffe18c40';
      ctx.fillRect(mapX(drop.x - AIRDROP_RADIUS), top, width * AIRDROP_RADIUS * 2 / GAME_WIDTH, height);
      ctx.fillStyle = '#ffe18c'; ctx.fillRect(mapX(drop.x) - 8, top + 31, 16, 16);
    }
    ctx.beginPath();
    ctx.strokeStyle = '#b7aa8fb0';
    ctx.lineWidth = 2;
    for (let x = 0; x < GAME_WIDTH; x += 4) {
      const y = top + 73 + ((sim.terrainY[x] ?? 242) - 242) * 0.46;
      if (x === 0) ctx.moveTo(mapX(x), y);
      else ctx.lineTo(mapX(x), y);
    }
    ctx.stroke();
    for (const [side, team] of [sim.leftTeam, sim.rightTeam].entries()) {
      ctx.fillStyle = side === 0 ? '#82d5ff' : '#ff9d9d';
      const castle = mapX(sim.getCastleX(side === 0));
      ctx.fillRect(castle - 11, top + 35, 22, 38);
      for (const unit of team) {
        if (!unit.alive) continue;
        const size = unit.isTroll || unit.role === Role.DragonRider ? 13 : 8;
        const y = top + 48 + Math.max(-24, Math.min(24, (unit.laneOffset + unit.tornado.drift) * 2.1));
        ctx.fillRect(mapX(unit.x) - size / 2, y, size, size);
      }
    }
    if (sim.dragon?.alive) {
      ctx.fillStyle = '#ecc4f8';
      ctx.fillRect(mapX(sim.dragon.x) - 8, top + 11, 16, 13);
    }
  }

  _buildAirdrop() {
    const frame = new THREE.Group();
    frame.visible = false;
    const wood = 0xb77942;
    const iron = 0x4e6377;
    const gold = 0xffd771;
    const crate = voxelProp([
      [wood, 0, 0.76, 0, 1.85, 1.48, 1.64],
      [0x735034, 0, 1.44, 0, 1.94, 0.22, 1.72],
      [iron, -0.65, 0.77, 0, 0.21, 1.54, 1.75],
      [iron, 0.65, 0.77, 0, 0.21, 1.54, 1.75],
      [gold, 0, 0.93, 0.87, 0.42, 0.36, 0.11],
      [0x76501e, 0, 0.91, 0.94, 0.09, 0.15, 0.06],
    ]);
    const canopy = voxelProp([
      [0xf1b645, 0, 5.2, 0, 3.5, 0.5, 2.5],
      [0xffdf89, 0, 5.55, 0, 2.45, 0.36, 1.9],
      [0xd98434, 0, 4.77, 0, 4.4, 0.38, 2.8],
      ...[-1, 1].flatMap(side => [
        [0xf7e4b6, side * 1.05, 3.08, 0.66, 0.07, 3.12, 0.07],
        [0xf7e4b6, side * 1.05, 3.08, -0.66, 0.07, 3.12, 0.07],
      ]),
    ]);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62),
      new THREE.MeshBasicMaterial({ color: gold }));
    frame.add(crate, canopy, marker);
    this.scene.add(frame);
    this.airdropView = { frame, crate, canopy, marker };
  }

  _updateAirdrop(sim) {
    const { frame, crate, canopy, marker } = this.airdropView;
    const drop = sim.airdrop;
    frame.visible = sim.state === RunState.Fighting && Boolean(drop && drop.phase !== 'waiting');
    if (!frame.visible) return;
    const falling = drop.phase === 'falling';
    const flight = falling ? Math.max(0, drop.timer / AIRDROP_DESCENT) : 0;
    const x = gameToWorldX(drop.x);
    frame.position.set(x, this.getTerrainWorldY(sim, x) + 19 * flight, 0);
    const sway = Math.sin(sim.battleTime * 4) * flight;
    crate.rotation.z = sway * 0.12;
    canopy.rotation.z = sway * 0.12;
    canopy.visible = falling;
    marker.visible = !falling;
    marker.position.y = 2.3 + Math.sin(sim.battleTime * 4) * 0.23;
    marker.rotation.set(0.55, sim.battleTime * 1.8, Math.PI / 4);
    marker.material.color.setHex(drop.contested ? 0xffffff : drop.owner === 0 ? 0x62cfff : drop.owner === 1 ? 0xff7765 : 0xffd771);
  }

  _updateCrowd(sim) {
    if (!this.crowdMembers || !this.crowdMembers.length || !this.crowdBodyInst) return;
    const t = this.time;
    const isFever = (sim.battleTime ?? 0) >= (sim.feverTime ?? FEVER_TIME);
    const hasDragon = Boolean(sim.dragon && sim.dragon.active);
    const hasShake = (sim.shakeFrames ?? 0) > 0;
    const excitement = 0.22 + (isFever ? 0.35 : 0) + (hasDragon ? 0.2 : 0) + (hasShake ? 0.25 : 0);

    const dummy = this._dummyObj;
    const parts = this._crowdPartMatrix;
    const updateCostume = (kind, index) => {
      for (const [, x, y, z, w, h, d] of this.crowdCostumeParts[kind]) {
        parts.makeScale(w, h, d).setPosition(x, y, z).premultiply(dummy.matrix);
        this.crowdCostumes.setMatrixAt(index++, parts);
      }
    };
    for (const stone of sim.crowdStones ?? []) {
      if (!stone.active || stone.releasePoint) continue;
      const side = stone.startX < GAME_WIDTH * 0.5 ? 0 : 1;
      const fromFrontStand = stone.startZ > 0;
      const candidates = this.crowdThrowers[side].filter((m) =>
        (m.z > 0) === fromFrontStand && t - (m.throwAt ?? -Infinity) >= CROWD_THROW_POSE_TIME);
      if (!candidates.length) continue;
      const thrower = candidates[Math.floor(Math.random() * candidates.length)];
      thrower.throwAt = t;
      thrower.releasedStone = stone;
    }

    for (let i = 0; i < this.crowdMembers.length; i++) {
      const m = this.crowdMembers[i];
      const wave = Math.sin(t * m.speed + m.phase);
      const elapsed = t - (this.cheerStart[m.side] ?? -Infinity) - Math.abs(m.x)*0.021;
      const cheer = elapsed > 0 && elapsed < 1.55 ? Math.sin(elapsed*Math.PI/1.55) : 0;
      const hiddenForest = m.z > 0 && this.viewDistance !== 'high';
      const size = hiddenForest ? 0 : (m.ringside ? 1.35 : 1);
      const hop = Math.max(0, wave)**2 * m.hopAmp * (excitement + 1.35*cheer);
      const impact = this.standImpact;
      const startleAge = impact ? t - impact.time : Infinity;
      const startle = startleAge < 0.85 && Math.abs(m.z - FOREST_STANDS.z) < 3
        ? Math.max(0, 1 - Math.abs(m.x - impact.x) / 4) * Math.sin(Math.PI * startleAge / 0.85) : 0;
      const baseY = m.y + hop + startle * 0.42;
      const cosR = Math.cos(m.rotY);
      const sinR = Math.sin(m.rotY);

      // Body
      dummy.position.set(m.x, baseY + 0.43*size, m.z);
      dummy.rotation.set(-startle * 0.55, m.rotY, 0, 'YXZ');
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      this.crowdBodyInst.setMatrixAt(i, dummy.matrix);
      if (m.prop === 'drum') updateCostume('drum', m.drumIndex);

      // Head
      dummy.position.set(m.x, baseY + 1.12*size, m.z);
      dummy.rotation.set(Math.sin(t * m.speed * 0.5 + m.phase) * 0.1, m.rotY, 0);
      dummy.updateMatrix();
      this.crowdHeads[m.expression].setMatrixAt(m.headIndex, dummy.matrix);
      if (m.hat) updateCostume(m.hat, m[`${m.hat}Index`]);

      // Raised cheering arms
      const armPump = wave * 0.26;
      const lift = Math.min(1, 0.24 + excitement*0.3 + cheer + armPump + startle + (m.hasFlag ? 0.32 : 0));
      const angle = 1.87 - 1.55*lift;
      const reach = (0.36+0.31*Math.sin(angle))*size;
      const armY = baseY + (0.76+0.31*Math.cos(angle))*size;
      dummy.position.set(m.x-reach*cosR,armY,m.z+reach*sinR);
      dummy.rotation.set(0,m.rotY,angle);
      dummy.updateMatrix();
      this.crowdLeftArmInst.setMatrixAt(i, dummy.matrix);

      const rx = m.x + reach*cosR;
      const rz = m.z - reach*sinR;
      dummy.position.set(rx, armY, rz);
      dummy.rotation.set(0, m.rotY, -angle, 'YXZ');
      const throwAge = t - (m.throwAt ?? -Infinity);
      if (throwAge < CROWD_THROW_POSE_TIME) {
        const progress = throwAge / CROWD_THROW_POSE_TIME;
        const blend = 1 - progress * progress;
        const pitch = (0.9 + 1.6 * progress) * blend;
        dummy.position.set(m.x + 0.36 * size * cosR, baseY + 0.76 * size, m.z - 0.36 * size * sinR);
        dummy.rotation.set(pitch, m.rotY, -angle * (1 - blend), 'YXZ');
        dummy.translateY(0.31 * size);
        if (m.releasedStone) {
          dummy.translateY(0.31 * size);
          m.releasedStone.releasePoint = dummy.position.clone();
          dummy.translateY(-0.31 * size);
          m.releasedStone = null;
        }
      }
      dummy.updateMatrix();
      this.crowdRightArmInst.setMatrixAt(i, dummy.matrix);
      if (m.prop === 'snack') updateCostume('snack', m.snackIndex);
      if (m.prop === 'drum') {
        for (const hand of [-1, 1]) {
          const beat = Math.max(0, hand * wave);
          dummy.position.set(m.x, baseY + (0.89 + beat * 0.18) * size, m.z);
          dummy.rotation.set(-1.3 + beat * 0.52, m.rotY, hand * 0.38, 'YXZ');
          dummy.translateX(hand * 0.28 * size);
          dummy.translateY(-0.19 * size);
          dummy.updateMatrix();
          const arm = hand < 0 ? this.crowdLeftArmInst : this.crowdRightArmInst;
          arm.setMatrixAt(i, dummy.matrix);
        }
        dummy.rotation.order = 'XYZ';
      }

      // Mini cheer flag attached to raised right hand
      if (m.flagIdx >= 0) {
        const hand = 0.29*Math.sin(angle)*size;
        dummy.position.set(rx+hand*cosR,armY+size*(0.34+0.29*Math.cos(angle)),rz-hand*sinR);
        dummy.rotation.set(0,m.rotY,armPump);
        dummy.updateMatrix();
        this.crowdPoles.setMatrixAt(m.flagIdx,dummy.matrix);
        dummy.translateY(0.21*size);
        dummy.translateX(0.32*size);
        dummy.updateMatrix();
        this.crowdFlagInst.setMatrixAt(m.flagIdx, dummy.matrix);
      }
    }

    this.crowdBodyInst.instanceMatrix.needsUpdate = true;
    for (const heads of this.crowdHeads) heads.instanceMatrix.needsUpdate = true;
    this.crowdCostumes.instanceMatrix.needsUpdate = true;
    this.crowdLeftArmInst.instanceMatrix.needsUpdate = true;
    this.crowdRightArmInst.instanceMatrix.needsUpdate = true;
    this.crowdFlagInst.instanceMatrix.needsUpdate = true;
    this.crowdPoles.instanceMatrix.needsUpdate = true;
  }

  _emitFireworkParticle(x, y, z, vx, vy, vz, colorHex, maxLife = 1.2, size = 1.0, twinkle = false, drag = 0.955, gravity = 4.5) {
    const pool = this._fwParticles;
    if (!pool || !pool.length) return;
    const len = pool.length;
    for (let tries = 0; tries < len; tries++) {
      const idx = (this._fwCursor + tries) % len;
      const p = pool[idx];
      if (!p.active || tries === len - 1) {
        p.active = true;
        p.x = x; p.y = y; p.z = z;
        p.vx = vx; p.vy = vy; p.vz = vz;
        p.age = 0;
        p.maxLife = maxLife;
        p.size = size;
        p.colorHex = colorHex;
        p.twinkle = twinkle;
        p.drag = drag;
        p.gravity = gravity;
        this._fwCursor = (idx + 1) % len;
        return;
      }
    }
  }

  _spawnFireworkRocket() {
    const palette = [0xff3b5c, 0xfacc15, 0x38bdf8, 0x4ade80, 0xe879f9, 0xfb923c, 0x60a5fa, 0xffffff];
    const patterns = ['sphere', 'ring', 'willow'];
    const c1 = palette[Math.floor(Math.random() * palette.length)];
    let c2 = palette[Math.floor(Math.random() * palette.length)];
    if (c2 === c1) c2 = 0xfef08a;
    this._fwRockets.push({
      x: (Math.random() * 2 - 1) * 54,
      y: 12,
      z: -48 - Math.random() * 20,
      vy: 20 + Math.random() * 8,
      burstY: 26 + Math.random() * 18,
      color1: c1,
      color2: c2,
      pattern: patterns[Math.floor(Math.random() * patterns.length)],
      trailTimer: 0,
    });
  }

  _burstFirework(r) {
    // Bright white flash core
    this._emitFireworkParticle(r.x, r.y, r.z, 0, 0, 0, 0xffffff, 0.24, 3.6, false, 1.0, 0.0);

    const count = Math.round((34 + Math.floor(Math.random() * 13)) * (this.quality === 'medium' ? 0.55 : 1));
    if (r.pattern === 'ring') {
      const tilt = (Math.random() - 0.5) * 0.65;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const spd = 11.5 + Math.random() * 2.5;
        const vx = Math.cos(a) * spd;
        const vy = Math.sin(a) * spd * Math.sin(tilt);
        const vz = Math.sin(a) * spd * Math.cos(tilt);
        const col = i % 2 === 0 ? r.color1 : r.color2;
        this._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.15 + Math.random() * 0.45, 1.25, true, 0.94, 4.2);
      }
    } else if (r.pattern === 'willow') {
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(1 - Math.random() * 1.4);
        const spd = 6.5 + Math.random() * 7.5;
        const vx = Math.sin(phi) * Math.cos(theta) * spd;
        const vy = Math.cos(phi) * spd + 2.5;
        const vz = Math.sin(phi) * Math.sin(theta) * spd;
        const col = i % 3 === 0 ? 0xfef08a : 0xfacc15;
        this._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.65 + Math.random() * 0.6, 1.1, true, 0.93, 7.2);
      }
    } else {
      // Classic glowing voxel sphere burst
      for (let i = 0; i < count; i++) {
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const spd = 9.0 + Math.random() * 5.0;
        const vx = Math.sin(phi) * Math.cos(theta) * spd;
        const vy = Math.cos(phi) * spd;
        const vz = Math.sin(phi) * Math.sin(theta) * spd;
        const col = i % 2 === 0 ? r.color1 : r.color2;
        this._emitFireworkParticle(r.x, r.y, r.z, vx, vy, vz, col, 1.15 + Math.random() * 0.5, 1.2, Math.random() < 0.6, 0.945, 5.2);
      }
    }
  }

  _updateFireworks(sim, dt) {
    if (!this.fireworkInst || !this._fwParticles) return;
    const isFever = (sim?.battleTime ?? 0) >= (sim?.feverTime ?? FEVER_TIME);
    const isRoundWin = sim?.state === 1;

    this._fwTimer -= dt;
    if (this._fwTimer <= 0) {
      this._spawnFireworkRocket();
      const fwScale = this.quality === 'medium' ? 1.5 : 1;
      this._fwTimer = ((isFever || isRoundWin)
        ? 0.55 + Math.random() * 0.9
        : 1.0 + Math.random() * 1.9) * fwScale;
    }

    // Update rising rockets
    for (let i = this._fwRockets.length - 1; i >= 0; i--) {
      const r = this._fwRockets[i];
      r.y += r.vy * dt;
      r.trailTimer -= dt;
      if (r.trailTimer <= 0) {
        r.trailTimer = 0.045;
        this._emitFireworkParticle(
          r.x + (Math.random() - 0.5) * 0.2,
          r.y - 0.2,
          r.z + (Math.random() - 0.5) * 0.2,
          (Math.random() - 0.5) * 0.8,
          -2.5,
          (Math.random() - 0.5) * 0.8,
          0xfef08a,
          0.35,
          0.7,
          false,
          0.95,
          2.0
        );
      }
      if (r.y >= r.burstY) {
        this._burstFirework(r);
        this._fwRockets.splice(i, 1);
      }
    }

    // Update particles & write into InstancedMesh
    const dummy = this._dummyObj;
    let visible = 0;
    const pool = this._fwParticles;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxLife) {
        p.active = false;
        continue;
      }
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow - p.gravity * dt;
      p.vz *= dragPow;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const lifeT = p.age / p.maxLife;
      let scale = p.size * (1 - lifeT * 0.85);
      if (p.twinkle && lifeT > 0.45) {
        scale *= 0.65 + 0.5 * Math.sin(this.time * 28 + i * 1.9);
      }
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(Math.max(0.05, scale));
      dummy.updateMatrix();
      this.fireworkInst.setMatrixAt(visible, dummy.matrix);
      this._fwColor.setHex(p.colorHex);
      this.fireworkInst.setColorAt(visible, this._fwColor);
      visible++;
    }

    this.fireworkInst.count = visible;
    if (visible > 0) {
      this.fireworkInst.instanceMatrix.clearUpdateRanges();
      this.fireworkInst.instanceMatrix.addUpdateRange(0, visible * 16);
      this.fireworkInst.instanceMatrix.needsUpdate = true;
      this.fireworkInst.instanceColor.clearUpdateRanges();
      this.fireworkInst.instanceColor.addUpdateRange(0, visible * 3);
      this.fireworkInst.instanceColor.needsUpdate = true;
    }
  }

  _updateAtmosphere(sim, dt, matchup) {
    const t = this.time;
    this._updateScoreboard(sim, matchup);
    this._updateScoreboardSpectators(sim);
    if (this.viewDistance !== 'high') return;
    if (this.whale.visible) {
      const phase = t * 0.054 - 0.28;
      this.whale.position.set(65*Math.sin(phase),33+1.2*Math.sin(t*0.68),-49+8*Math.cos(phase));
      this.whale.rotation.y = Math.atan2(8*Math.sin(phase),65*Math.cos(phase));
      this.whale.rotation.z = 0.08*Math.cos(t*0.68);
      this.flukes.rotation.z = 0.34*Math.sin(t*2.4);
      // Delay each chick's path so they follow their mother around the turn.
      for (let i=0; i<this.flock.length; i++) {
        const hen = this.flock[i];
        if (!hen.visible) continue;
        const a = t*0.44-i*0.34;
        const x = -5+3.5*Math.sin(a), z = 7.88+0.71*Math.cos(a);
        const step = Math.abs(Math.sin(12*t-i));
        hen.position.set(x,this.getTerrainWorldY(sim,x,z)+0.16*step,z);
        hen.rotation.y = Math.atan2(0.71*Math.sin(a),3.5*Math.cos(a));
        hen.rotation.z = 0.08*step-0.6*Math.max(0,Math.sin(3*a))**8;
      }
    }
    const wind = typeof sim?.getBattleWind === 'function' ? sim.getBattleWind() : (sim?.wind ?? 0);
    const dummy = this._dummyObj;

    // 1. Rotating medieval windmill blades
    if (this.windmillBlades) {
      this.windmillBlades.rotation.z -= (0.55 + Math.abs(wind) * 0.28) * dt;
    }

    // 2. Gentle lighthouse beacon pulse
    if (this.lighthouseBeacon) {
      this.lighthouseBeacon.emissiveIntensity = 1.0 + Math.sin(t * 2.8) * 0.55;
    }

    // 3. Cruising & bobbing sailing ships
    if (this.seaShips && this.quality !== 'low') {
      for (const s of this.seaShips) {
        s.group.position.x += s.dir * s.speed * dt;
        if (s.group.position.x > 145) s.group.position.x = -145;
        if (s.group.position.x < -145) s.group.position.x = 145;
        s.group.position.y = s.baseY + Math.sin(t * 1.4 + s.phase) * 0.16;
        s.group.rotation.z = Math.sin(t * 1.1 + s.phase) * 0.035;
      }
    }

    // 4. Gently bobbing festival hot-air balloons
    if (this.skyBalloons && this.quality !== 'low') {
      for (const b of this.skyBalloons) {
        b.group.position.y = b.baseY + Math.sin(t * 0.65 + b.phase) * 1.4;
        b.group.position.x = b.baseX + Math.sin(t * 0.22 + b.phase) * 3.5;
      }
    }

    // 5. Lazy cottage chimney smoke drifting with live wind
    if (this.chimneySmokeInst?.visible && this._smokePuffs) {
      for (let i = 0; i < this._smokePuffs.length; i++) {
        const sp = this._smokePuffs[i];
        sp.age = (sp.age + dt) % sp.maxLife;
        const lifeT = sp.age / sp.maxLife;
        const x = sp.sx + (wind * 0.55 + 0.35) * sp.age + Math.sin(t * 1.5 + sp.wobble) * 0.25;
        const y = sp.sy + lifeT * 5.2;
        const z = sp.sz + Math.cos(t * 1.2 + sp.wobble) * 0.2;
        const sc = 0.55 + lifeT * 1.15;
        dummy.position.set(x, y, z);
        dummy.rotation.set(lifeT * 0.8, lifeT * 0.6, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        this.chimneySmokeInst.setMatrixAt(i, dummy.matrix);
      }
      this.chimneySmokeInst.instanceMatrix.needsUpdate = true;
    }

    // 6. Circling voxel seabirds / doves with wing-flapping
    if (this.birdLeftWingInst?.visible && this._birds) {
      for (let i = 0; i < this._birds.length; i++) {
        const bd = this._birds[i];
        const a = t * bd.speed + bd.phase;
        const bx = bd.cx + Math.cos(a) * bd.rx;
        const bz = bd.cz + Math.sin(a) * bd.rz;
        const by = bd.baseY + Math.sin(a * 2.0) * 0.9;
        const yaw = -a;
        const flap = Math.sin(t * 9.0 + bd.phase) * 0.58;

        dummy.position.set(bx - 0.3, by, bz);
        dummy.rotation.set(0, yaw, flap);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        this.birdLeftWingInst.setMatrixAt(i, dummy.matrix);

        dummy.position.set(bx + 0.3, by, bz);
        dummy.rotation.set(0, yaw, -flap);
        dummy.updateMatrix();
        this.birdRightWingInst.setMatrixAt(i, dummy.matrix);
      }
      this.birdLeftWingInst.instanceMatrix.needsUpdate = true;
      this.birdRightWingInst.instanceMatrix.needsUpdate = true;
    }

    // 7. Floating golden sky lanterns / firefly motes
    if (this.ambientGlowInst?.visible && this._glowMotes) {
      for (let i = 0; i < this._glowMotes.length; i++) {
        const gm = this._glowMotes[i];
        const gx = gm.x + Math.sin(t * 0.4 + gm.phase) * 1.4;
        const gy = gm.y + Math.sin(t * gm.speed + gm.phase) * 0.9;
        const gz = gm.z + Math.cos(t * 0.35 + gm.phase) * 1.2;
        const sc = 0.72 + Math.sin(t * 3.5 + gm.phase) * 0.28;
        dummy.position.set(gx, gy, gz);
        dummy.rotation.set(0, t * 0.6 + gm.phase, 0);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        this.ambientGlowInst.setMatrixAt(i, dummy.matrix);
      }
      this.ambientGlowInst.instanceMatrix.needsUpdate = true;
    }
  }

  _applyPixelRatio(width, height) {
    const dpr = window.devicePixelRatio || 1;
    let targetDpr;
    if (this.quality === 'high') {
      targetDpr = Math.min(dpr, 2);
    } else if (this.quality === 'medium') {
      targetDpr = Math.min(dpr, 1.15);
    } else {
      // Low quality caps total rendered pixels (~500K px) so high-res tablets stay smooth.
      const area = Math.max(1, width * height);
      const budgetDpr = Math.sqrt(500000 / area);
      targetDpr = Math.max(0.5, Math.min(dpr, 0.72, budgetDpr));
    }
    this.renderer.setPixelRatio(targetDpr);
  }

  setViewDistance(level) {
    const v = level === 'low' || level === 'medium' ? level : 'high';
    this.viewDistance = v;
    this._nextCrowdUpdate = 0;
    this._applyVisibility();
  }

  _applyVisibility() {
    const q = this.quality || 'high';
    const v = this.viewDistance || 'high';
    const showArena = v !== 'low';
    const showFar = v === 'high';

    if (this.lowBackdropGroup) this.lowBackdropGroup.visible = v === 'low';
    if (this.arenaSceneryGroup) this.arenaSceneryGroup.visible = showArena;
    if (this.farSceneryGroup) this.farSceneryGroup.visible = showFar;

    // Bring the scoreboard closer to the battlefield when village cottages are hidden.
    if (this.scoreboardGroup) {
      const targetZ = v === 'low' ? -21.5 : v === 'medium' ? -24.5 : -37.5;
      if (this.scoreboardGroup.position.z !== targetZ) {
        this.scoreboardGroup.position.z = targetZ;
        this.scoreboardGroup.updateMatrixWorld(true);
        if (this.presetName === 'scoreboard') {
          this.presetLerpActive = true;
          this._fitScoreboardCamera();
        }
      }
    }

    for (const prop of (this.arenaEdgeProps || [])) {
      if (prop) prop.visible = showArena;
    }
    if (this.scoreboard?.spectators?.batches) {
      for (const batch of this.scoreboard.spectators.batches) {
        batch.visible = showArena;
      }
      if (showArena) this.scoreboard.spectators.nextUpdate = 0;
    }

    for (const detail of this.sceneryDetail) detail.visible = showFar && q !== 'low';
    for (const detail of (this.highOnlyDetail || [])) detail.visible = showFar && q === 'high';
    for (const detail of [this.ambientGlowInst, this.chimneySmokeInst]) {
      if (detail) detail.visible = showFar && q === 'high';
    }
    for (const detail of [this.birdLeftWingInst, this.birdRightWingInst]) {
      if (detail) detail.visible = showFar && q !== 'low';
    }
    const cloudStep = v === 'low'
      ? Infinity
      : v === 'medium'
        ? (q === 'low' ? 4 : 2)
        : (q === 'high' ? 1 : q === 'medium' ? 2 : 4);
    for (let i = 0; i < this.clouds.length; i++) {
      this.clouds[i].group.visible = Number.isFinite(cloudStep) && i % cloudStep === 0;
    }
    for (const mesh of (this.crowdMeshes || [])) if (mesh) mesh.visible = showArena && q !== 'low';
    if (this.moatWildlife?.group) this.moatWildlife.group.visible = showFar && q !== 'low';
    if (this.forestVisitors?.group) this.forestVisitors.group.visible = showFar && q !== 'low';
    if (this.fireworkInst) {
      const showFw = showFar && q !== 'low';
      this.fireworkInst.visible = showFw;
      if (!showFw) {
        this.fireworkInst.count = 0;
        if (this._fwRockets) this._fwRockets.length = 0;
        if (this._fwParticles) {
          for (let i = 0; i < this._fwParticles.length; i++) this._fwParticles[i].active = false;
        }
      }
    }
    if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
  }

  setQuality(level) {
    const q = level === 'low' || level === 'medium' ? level : 'high';
    this.quality = q;
    this.renderer.shadowMap.autoUpdate = q === 'high';
    this._nextShadowUpdate = 0;
    this._nextCrowdUpdate = 0;

    if (q === 'low') {
      this.renderer.shadowMap.enabled = false;
      if (this.sunLight) this.sunLight.castShadow = false;
      if (this.lightningLight) this.lightningLight.intensity = 0;
    } else {
      this.renderer.shadowMap.enabled = true;
      if (this.sunLight) {
        this.sunLight.castShadow = true;
        const size = q === 'high' ? 2048 : 1024;
        if (this.sunLight.shadow.mapSize.x !== size) {
          this.sunLight.shadow.mapSize.set(size, size);
          if (this.sunLight.shadow.map) {
            this.sunLight.shadow.map.dispose();
            this.sunLight.shadow.map = null;
          }
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.rimLight) this.rimLight.visible = q !== 'low';

    this._applyVisibility();
    if (this.vfx) {
      this.vfx.qualityScale = q === 'high' ? 1.0 : q === 'medium' ? 0.55 : 0.22;
    }
    this.resize();
  }

  resize() {
    if (!this.container) return;
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);
    const aspect = width / height;
    if (this.presetName === 'scoreboard' && aspect !== this.camera.aspect) this.presetLerpActive = true;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this._applyPixelRatio(width, height);
    this.renderer.setSize(width, height);
    if (this.presetName === 'scoreboard' && this.presetLerpActive) this._fitScoreboardCamera();
  }

  _fitScoreboardCamera() {
    const vertical = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const halfWidth = SCOREBOARD_WIDTH / 2 + 4.5;
    const halfHeight = SCOREBOARD_HEIGHT / 2 + 7;
    const distance = Math.min(this.controls.maxDistance - 1,
      Math.max(halfHeight, halfWidth / this.camera.aspect) / vertical);
    this.scoreboard.display.getWorldPosition(this.targetLookAt);
    this.targetCamPos.copy(this.targetLookAt);
    this.targetCamPos.y += 4;
    this.targetCamPos.z += distance;
  }

  _rebuildBackdropCommandersCastles(activeId0, activeId1) {
    if (!this.backdropCommandersGroup) return;
    const key = `${activeId0 || ''}|${activeId1 || ''}`;
    if (key === this._backdropCastleKey) return;
    this._backdropCastleKey = key;

    if (this.backdropCastles?.length) {
      for (const entry of this.backdropCastles) {
        disposeCommanderCastleDecor(entry.castle);
        this.backdropCommandersGroup.remove(entry.castle.group);
        if (entry.plinth) {
          this.backdropCommandersGroup.remove(entry.plinth);
          entry.plinth.geometry?.dispose?.();
        }
      }
      this.backdropCastles = [];
    }

    const pool = COMMANDERS.filter((c) => c.id !== activeId0 && c.id !== activeId1);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const slots = [
      // Back ridge behind scoreboard wall (10)
      [-74, 3.0, -56, 0.70, 0.28, 0],
      [-58, 5.4, -68, 0.74, 0.20, 0],
      [-44, 2.8, -54, 0.66, 0.14, 0],
      [-30, 5.8, -70, 0.72, 0.10, 0],
      [-19, 4.2, -60, 0.66, 0.05, 0],
      [19, 4.2, -60, 0.66, -0.05, 1],
      [30, 5.8, -70, 0.72, -0.10, 1],
      [44, 2.8, -54, 0.66, -0.14, 1],
      [58, 5.4, -68, 0.74, -0.20, 1],
      [74, 3.0, -56, 0.70, -0.28, 1],
      // Far left flank curving around arena (6)
      [-78, 2.8, -36, 0.68, 0.78, 0],
      [-82, 3.6, -16, 0.70, 1.25, 0],
      [-80, 2.4, 4, 0.68, 1.55, 0],
      [-78, 3.2, 24, 0.66, 1.92, 0],
      [-68, 2.2, 42, 0.62, 2.28, 0],
      [-50, 1.8, 54, 0.58, 2.62, 0],
      // Far right flank curving around arena (6)
      [78, 2.8, -36, 0.68, -0.78, 1],
      [82, 3.6, -16, 0.70, -1.25, 1],
      [80, 2.4, 4, 0.68, -1.55, 1],
      [78, 3.2, 24, 0.66, -1.92, 1],
      [68, 2.2, 42, 0.62, -2.28, 1],
      [50, 1.8, 54, 0.58, -2.62, 1],
    ];
    const baseY = this.backdropTerraceY ?? 5;
    const count = Math.min(slots.length, pool.length);

    for (let i = 0; i < count; i++) {
      const cmd = pool[i];
      const [x, yOffset, z, scale, rotY, sideHint] = slots[i];
      const castle = createCastle(sideHint);
      applyCastleCommanderStyle(castle, cmd);
      if (castle.commander?.unit) castle.commander.unit.visible = false;
      if (castle.cat?.group) castle.cat.group.visible = false;
      castle.group.position.set(x, baseY + yOffset, z);
      castle.group.scale.setScalar(scale);
      castle.group.rotation.y = rotY;
      castle.group.traverse((o) => {
        if (o.isMesh) o.castShadow = false;
      });
      this.backdropCommandersGroup.add(castle.group);

      const plinthGeo = new THREE.BoxGeometry(10.5 * scale, 16, 12.5 * scale);
      const plinth = new THREE.Mesh(plinthGeo, this.mcMats.stoneBricks);
      plinth.position.set(x, baseY + yOffset - 8, z);
      plinth.rotation.y = rotY;
      plinth.castShadow = false;
      plinth.receiveShadow = true;
      this.backdropCommandersGroup.add(plinth);

      this.backdropCastles.push({ castle, cmd, plinth });
    }
  }

  _syncCastleCommanders(sim, dt, walk = 1) {
    const id0 = sim.commanders?.[0] || sim.commanderState?.[0]?.id || null;
    const id1 = sim.commanders?.[1] || sim.commanderState?.[1]?.id || null;
    const ids = [id0, id1];

    if (id0 !== this.castleCommanderIds[0] || id1 !== this.castleCommanderIds[1]) {
      this._rebuildBackdropCommandersCastles(id0, id1);
      const cmds = [
        id0 ? COMMANDER_BY_ID.get(id0) || null : null,
        id1 ? COMMANDER_BY_ID.get(id1) || null : null,
      ];

      // Update both sides' shared troop & castle palettes (aware of mirror matches)
      applyCommanderPalette(0, cmds[0], cmds[1]);
      applyCommanderPalette(1, cmds[1], cmds[0]);
      applyCastleCommanderStyle(this.castles[0], cmds[0]);
      applyCastleCommanderStyle(this.castles[1], cmds[1]);

      for (let side = 0; side < 2; side++) {
        if (ids[side] === this.castleCommanderIds[side]) continue;

        const prev = this.castleCommanders[side];
        if (prev?.group) {
          this.castles[side].commandDeck.remove(prev.group);
          disposeCommanderObject3D(prev.group);
          this.castleCommanders[side] = null;
        }

        const cmd = cmds[side];
        const castle = this.castles[side];
        if (cmd) {
          const group = buildCommanderStanding3D(cmd, {
            includePedestal: false,
            includeAuraRing: true,
            castShadow: true,
          });
          // Face opposing castle (+X for side 0, -X for side 1) with a slight front-camera turn
          const baseYaw = side === 0 ? Math.PI * 0.5 - 0.16 : -Math.PI * 0.5 + 0.16;
          const baseScale = 1.28;
          group.position.set(0, 0.02, 0);
          group.scale.setScalar(baseScale);
          group.rotation.y = baseYaw;
          castle.commandDeck.add(group);
          if (castle.commander?.unit) castle.commander.unit.visible = false;
          this.castleCommanders[side] = {
            group,
            rig: group.userData.commanderRig,
            baseScale,
            baseYaw,
            commander: cmd,
          };
        } else if (castle.commander?.unit) {
          castle.commander.unit.visible = true;
        }
      }

      this.castleCommanderIds[0] = id0;
      this.castleCommanderIds[1] = id1;
    }

    for (let side = 0; side < 2; side++) {
      if (this.commanderSkillPulse[side] > 0) {
        this.commanderSkillPulse[side] = Math.max(0, this.commanderSkillPulse[side] - dt);
      }
      const entry = this.castleCommanders[side];
      if (!entry || !this.castles[side].commandDeck.visible) continue;
      const direction = side === 0 ? 1 : -1;
      entry.group.visible = walk > 0;
      entry.group.position.x = -direction * 2.65 * (1 - walk);

      const pulseNorm = this.commanderSkillPulse[side] > 0 ? this.commanderSkillPulse[side] / 1.65 : 0;
      const pulseWave = Math.sin(pulseNorm * Math.PI);
      const skillActive = (sim.commanderState?.[side]?.skillActiveTimer ?? 0) > 0;
      const hover = Math.min(1.25, (sim.rallying?.[side] ? 0.45 : 0) + (skillActive ? 0.35 : 0) + pulseWave * 1.1);

      const turn = THREE.MathUtils.smoothstep(walk, 0.72, 1);
      const yaw = THREE.MathUtils.lerp(direction * Math.PI / 2, entry.baseYaw, turn);
      animateCommanderRig(entry.rig, this.time, hover, yaw, 0);

      const stride = Math.sin(walk * Math.PI * 6) * (1 - turn);
      entry.rig.leftLeg.rotation.x = stride * 0.75;
      entry.rig.rightLeg.rotation.x = -stride * 0.75;
      entry.rig.leftArm.rotation.x -= stride * 0.55;
      entry.rig.rightArm.rotation.x += stride * 0.55;

      // Brief heroic scale & elevation pulse when casting commander skill
      const scale = entry.baseScale * (1 + pulseWave * 0.24);
      entry.group.scale.setScalar(scale);
      entry.group.position.y = 0.02 + Math.abs(stride) * 0.12 + pulseWave * 0.42;

      if (entry.rig.auraRing && entry.rig.auraMat) {
        entry.rig.auraRing.visible = walk === 1;
        const idlePulse = 0.5 + 0.5 * Math.sin(this.time * 3.1 + side * Math.PI);
        const ringScale = 1 + idlePulse * 0.04 + pulseWave * 0.36;
        entry.rig.auraRing.scale.set(ringScale, 1 + pulseWave * 0.6, ringScale);
        entry.rig.auraRing.rotation.y = this.time * (0.45 + pulseWave * 2.2) * (side === 0 ? 1 : -1);
        entry.rig.auraMat.emissiveIntensity = 0.55 + idlePulse * 0.25 + pulseWave * 2.4;
        entry.rig.auraMat.opacity = Math.min(1, 0.72 + pulseWave * 0.28);
      }
    }
  }

  dispose() {
    window.removeEventListener('resize', this._onResize);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.controls.removeEventListener('start', this._onControlsStart);
    this.controls.dispose();
    if (this.mcTex) {
      Object.values(this.mcTex).forEach((tex) => tex?.dispose?.());
    }
    if (this.mcMats) {
      const disposedMats = new Set();
      for (const mat of Object.values(this.mcMats)) {
        if (!mat || Array.isArray(mat) || disposedMats.has(mat)) continue;
        disposedMats.add(mat);
        mat.dispose?.();
      }
    }
    if (this._sceneryBoxGeoCache) {
      for (const geo of this._sceneryBoxGeoCache.values()) geo?.dispose?.();
      this._sceneryBoxGeoCache.clear();
    }
    this.sceneryGroup?.traverse((mesh) => {
      if (mesh.isInstancedMesh) mesh.dispose();
    });
    this._voxelBoxGeo?.dispose?.();
    this.scoreboard.texture.dispose();
    this.scoreboard.display.geometry.dispose();
    this.scoreboard.display.material.dispose();
    for (const entry of this.backdropCastles || []) {
      disposeCommanderCastleDecor(entry.castle);
      entry.plinth?.geometry?.dispose?.();
    }
    this.backdropCastles = [];
    for (const { group } of this.scoreboard.spectators.roster) disposeCommanderObject3D(group);
    for (const batch of this.scoreboard.spectators.batches) {
      batch.material.dispose();
      batch.dispose();
    }
    this.forestSign.plate.geometry.dispose();
    this.forestSign.plate.material.map.dispose();
    this.forestSign.plate.material.dispose();
    this.forestVisitors.group.traverse(mesh => {
      if (mesh.isInstancedMesh) mesh.dispose();
    });
    this.forestVisitors.water.geometry.dispose();
    this.moatWater.geometry.dispose();
    this.moatWater.material.dispose();
    this.moatWildlife.group.traverse(mesh => {
      if (mesh.isInstancedMesh) mesh.dispose();
    });
    this.moatWildlife.palette.dispose();
    for (let side = 0; side < 2; side++) {
      if (this.castleCommanders?.[side]?.group) {
        this.castles[side].commandDeck.remove(this.castleCommanders[side].group);
        disposeCommanderObject3D(this.castleCommanders[side].group);
        this.castleCommanders[side] = null;
      }
    }
    for (const castle of this.castles) {
      disposeCommanderCastleDecor(castle);
      castle.commandDeck.traverse(mesh => {
        if (mesh.isInstancedMesh) mesh.dispose();
      });
    }
    for (const material of this.forestVisitors.materials) material.dispose();
    this.skyDome.geometry.dispose();
    this.skyDome.material.dispose();
    for (const obj of this.unitMap.values()) {
      this.scene.remove(obj.group);
      disposeUnit(obj);
    }
    this.unitMap.clear();
    for (const pool of this.unitPools.values()) {
      for (const obj of pool) disposeUnit(obj);
    }
    this.unitPools.clear();
    if (this.projectileBatches?.group) {
      this.projectileBatches.group.traverse((mesh) => {
        if (mesh.isInstancedMesh) {
          mesh.geometry?.dispose?.();
          mesh.material?.dispose?.();
          mesh.dispose();
        }
      });
      this.scene.remove(this.projectileBatches.group);
      this.projectileBatches = null;
    }
    this.vfx.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

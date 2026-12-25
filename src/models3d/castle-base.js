import * as THREE from 'three';
import {
  CASTLE_MAX_HP,
  CASTLE_HEIGHT,
  CASTLE_HALF_WIDTH,
  FRONT_STANDS,
  Posture,
} from '../constants.js';
import {
  getBasicMat,
  getPlaneGeo,
  getCastleBrickGeo,
  getEdgesGeo,
  getLineBasicMat,
  getBoxGeo,
  enableShadow,
  } from './voxel-primitives.js';
import {
  PALETTE,
  _sidePalettes,
  registerSideColorMat,
  getCommanderFlagTexture,
  getBlockTexture,
  voxelMat,
  voxelProp,
  teamColors,
  createMinecraftHead,
  createVoxelTorch,
  createHealthBar,
} from './palette-textures.js';
import { applyCommanderCastleArchitecture } from './castle-profiles.js';

export function applyCastleCommanderStyle(castleObj, commander) {
  if (!castleObj) return;
  const side = castleObj.side ?? 0;
  const pal = _sidePalettes[side];
  if (commander) {
    const wideTex = getCommanderFlagTexture(commander, true, pal);
    const sqTex = getCommanderFlagTexture(commander, false, pal);
    if (castleObj.topFlagMat && wideTex) {
      castleObj.topFlagMat.map = wideTex;
      castleObj.topFlagMat.color.setHex(0xffffff);
      castleObj.topFlagMat.needsUpdate = true;
    }
    if (castleObj.bannerMat && sqTex) {
      castleObj.bannerMat.map = sqTex;
      castleObj.bannerMat.color.setHex(0xffffff);
      castleObj.bannerMat.needsUpdate = true;
    }
    if (castleObj.roofWoolMat) {
      const neutralTex = getBlockTexture('woolNeutral');
      if (neutralTex && castleObj.roofWoolMat.map !== neutralTex) {
        castleObj.roofWoolMat.map = neutralTex;
        castleObj.roofWoolMat.needsUpdate = true;
      }
    }
  } else {
    const fallbackTex = getBlockTexture(side === 0 ? 'bannerBlue' : 'bannerRed');
    if (castleObj.topFlagMat && fallbackTex) {
      castleObj.topFlagMat.map = fallbackTex;
      castleObj.topFlagMat.needsUpdate = true;
    }
    if (castleObj.bannerMat && fallbackTex) {
      castleObj.bannerMat.map = fallbackTex;
      castleObj.bannerMat.needsUpdate = true;
    }
    if (castleObj.roofWoolMat) {
      const teamWoolTex = getBlockTexture(side === 0 ? 'woolBlue' : 'woolRed');
      if (teamWoolTex && castleObj.roofWoolMat.map !== teamWoolTex) {
        castleObj.roofWoolMat.map = teamWoolTex;
        castleObj.roofWoolMat.needsUpdate = true;
      }
    }
  }
  applyCommanderCastleArchitecture(castleObj, commander);
}

export const CASTLE_STAGE_THRESHOLDS = [0.85, 0.7, 0.55, 0.4, 0.25, 0.1, 0.0];

export function spawnCastleDebris(
  castleObj,
  count,
  ox,
  oy,
  oz,
  spreadY = 2.6,
  spreadZ = 3.2,
  impulse = 1.0,
  matTypes = null
) {
  const { debrisPool, faceDir } = castleObj;
  let spawned = 0;
  for (let i = 0; i < debrisPool.length && spawned < count; i++) {
    const p = debrisPool[i];
    if (p.active) continue;
    p.active = true;
    p.age = 0;
    p.maxLife = 1.35 + Math.random() * 0.95;
    p.size = (0.34 + Math.random() * 0.44) * (0.85 + Math.min(0.45, impulse * 0.18));
    p.mesh.scale.setScalar(p.size);

    if (matTypes && matTypes.length > 0) {
      const pick = matTypes[Math.floor(Math.random() * matTypes.length)];
      p.mesh.material = castleObj.debrisMats[pick] || castleObj.debrisMats.stone;
    } else {
      const keys = ['stone', 'cobble', 'cracked', 'oak', 'wool'];
      p.mesh.material = castleObj.debrisMats[keys[Math.floor(Math.random() * keys.length)]];
    }

    p.mesh.position.set(
      ox + (Math.random() - 0.5) * 1.4,
      Math.max(0.6, oy + (Math.random() - 0.5) * spreadY),
      oz + (Math.random() - 0.5) * spreadZ
    );
    p.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);

    const outSpeed = (3.4 + Math.random() * 6.8) * impulse;
    p.vx = faceDir * outSpeed + (Math.random() - 0.35) * 2.8 * impulse;
    p.vy = (4.2 + Math.random() * 7.2) * impulse;
    p.vz = (Math.random() - 0.5) * 6.4 * impulse;
    p.rx = (Math.random() - 0.5) * 11;
    p.ry = (Math.random() - 0.5) * 11;
    p.rz = (Math.random() - 0.5) * 11;
    p.bounces = 0;
    p.mesh.visible = true;
    spawned++;
  }
}

// One draw per moving prop. Rows: colour, centre xyz, dimensions xyz.

function towerStoneRelief(width, height, splitY, outsideX, outsideZ, material) {
  const face = width / 2;
  const lower = [
    [0xd0d0d0, 0, 0.62, 0, width + 0.44, 0.48, width + 0.44],
    [0xfafafa, 0, 1.02, 0, width + 0.26, 0.24, width + 0.26],
    [0xf0f0f0, 0, splitY - 0.12, 0, width + 0.18, 0.24, width + 0.18],
  ];
  const upper = [[0xd4d4d4, 0, height - 0.48, 0, width + 0.24, 0.24, width + 0.24]];
  for (let y = 1.48, course = 0; y < height - 0.63; y += 0.58, course++) {
    if (Math.abs(y - splitY) < 0.31) continue;
    const rows = y < splitY ? lower : upper;
    const longX = course % 2 === 0 ? 0.42 : 0.64;
    const longZ = course % 2 === 0 ? 0.64 : 0.42;
    const tint = course % 3 === 0 ? 0xbec6d0 : 0xf1f5f9;
    rows.push(
      [tint, outsideX * (face - 0.2), y, outsideZ * face, longX, 0.47, 0.22],
      [tint, outsideX * face, y, outsideZ * (face - 0.18), 0.22, 0.47, longZ],
      [tint, -outsideX * (face - 0.18), y, outsideZ * face, longZ, 0.47, 0.22],
      [tint, outsideX * face, y, -outsideZ * (face - 0.18), 0.22, 0.47, longX],
    );
  }
  for (let i = -2; i <= 2; i++) {
    const along = i * width * 0.19;
    upper.push(
      [0xd6d6d6, along, height - 0.19, outsideZ * (face + 0.1), 0.26, 0.38, 0.4],
      [0xd6d6d6, outsideX * (face + 0.1), height - 0.19, along, 0.4, 0.38, 0.26],
    );
  }
  return [voxelProp(lower, material), voxelProp(upper, material)];
}

function createCastleCommander(colors, faceDir) {
  const unit = new THREE.Group();
  const gold = 0xf3c466, steel = 0xbac5d2, leather = 0x3e302d;
  const hipHeight = 0.9;
  const torso = new THREE.Group();
  torso.position.y = hipHeight;
  unit.add(torso);
  const armor = voxelProp([
    [colors.secondary, 0, 1.36, 0, 0.53, 0.94, 0.93],
    [colors.primary, 0.29, 1.45, 0, 0.09, 0.76, 0.82],
    [gold, 0.349, 1.55, 0, 0.047, 0.32, 0.24],
    [gold, 0.36, 1.58, 0, 0.04, 0.12, 0.41],
    [leather, 0, 0.97, 0, 0.61, 0.15, 0.95],
  ]);
  armor.position.y = -hipHeight;
  torso.add(armor);
  const legs = [-1, 1].map(side => {
    const leg = new THREE.Group();
    leg.position.set(0, hipHeight, side * 0.24);
    leg.add(voxelProp([
      [colors.secondary, 0, -0.37, 0, 0.43, 0.71, 0.36],
      [leather, 0.085, -0.77, 0, 0.64, 0.26, 0.39],
    ]));
    unit.add(leg);
    return leg;
  });
  const head = new THREE.Group();
  head.position.set(0, 2.13 - hipHeight, 0);
  head.add(createMinecraftHead(colors.faceTex, colors.hair, 0.76), voxelProp([
    [gold, 0.02, 0.29, 0, 0.83, 0.18, 0.84],
    [colors.primary, -0.03, 0.44, 0, 0.70, 0.18, 0.72],
    [gold, 0.39, 0.44, 0, 0.13, 0.2, 0.25],
    [colors.accent, 0.465, 0.45, 0, 0.04, 0.115, 0.13],
    [colors.cloth, -0.14, 0.62, 0, 0.54, 0.21, 0.26],
  ]));
  torso.add(head);

  const cape = new THREE.Group();
  cape.position.set(-0.29, 1.76 - hipHeight, 0);
  cape.add(voxelProp([
    [colors.cloth, -0.02, -0.62, 0, 0.13, 1.25, 0.96],
    [gold, -0.025, -1.2, 0, 0.155, 0.13, 0.98],
  ]));
  torso.add(cape);

  const arms = [-1, 1].map(side => {
    const arm = new THREE.Group();
    arm.position.set(0, 1.69 - hipHeight, side * 0.59);
    const parts = [
      [gold, 0, -0.035, 0, 0.51, 0.24, 0.39],
      [colors.primary, 0, -0.32, 0, 0.31, 0.55, 0.28],
      [steel, 0.01, -0.63, 0, 0.30, 0.25, 0.29],
    ];
    if (side === faceDir) parts.push(
      [leather, 0.16, -0.69, 0, 0.135, 0.33, 0.16],
      [gold, 0.16, -0.86, 0, 0.45, 0.12, 0.21],
      [steel, 0.16, -1.28, 0, 0.155, 0.77, 0.14],
      [0xe5f0f3, 0.16, -1.72, 0, 0.09, 0.13, 0.1],
    );
    arm.add(voxelProp(parts));
    torso.add(arm);
    return arm;
  });
  const sword = arms[faceDir === 1 ? 1 : 0];
  const signal = arms[faceDir === 1 ? 0 : 1];
  return { unit, torso, legs, head, cape, sword, signal, mode: null, startedAt: 0 };
}

export function poseCastleCommander(commander, faceDir, time, posture, rallying, wind) {
  const { unit, torso, legs, head, cape, sword, signal } = commander;
  const mode = rallying ? 'rally' : posture;
  if (commander.mode !== mode || time < commander.startedAt) {
    commander.mode = mode;
    commander.startedAt = time;
  }
  const age = (time - commander.startedAt) * (faceDir === 1 ? 1 : 0.94);
  const pulse = (phase, riseStart, riseEnd, fallStart, fallEnd) =>
    THREE.MathUtils.smoothstep(phase, riseStart, riseEnd) * (1 - THREE.MathUtils.smoothstep(phase, fallStart, fallEnd));
  const yaw = faceDir === 1 ? -0.33 : Math.PI + 0.33;
  const sway = Math.sin(age * 5);
  let step = 0, jump = 0, squash = 0, kick = 0;
  unit.rotation.y = yaw;
  torso.rotation.set(0, 0, 0);
  head.rotation.set(0, 0, 0);
  cape.rotation.set(0, 0, -0.17 - Math.abs(wind) * 0.21 + sway * 0.11);

  if (rallying) {
    const beat = age % 2.3;
    const first = pulse(beat, 0.14, 0.42, 0.43, 0.76);
    const second = pulse(beat, 0.82, 1.06, 1.07, 1.37);
    const cheer = Math.max(first, second);
    jump = first * 0.72 + second * 0.54;
    squash = 0.15 * (pulse(beat, 0, 0.13, 0.14, 0.29) + pulse(beat, 0.71, 0.77, 0.83, 0.93)
      + pulse(beat, 1.30, 1.39, 1.45, 1.64));
    kick = 0.56 * (first - second);
    torso.rotation.set(-faceDir * 0.21 * (first - second), 0, 0.2 * cheer);
    head.rotation.z = 0.16 + 0.27 * cheer;
    sword.rotation.set(-faceDir * (0.2 + cheer * 0.56), 0, 1.22 + cheer * 1.65);
    signal.rotation.set(faceDir * (0.36 + cheer * 0.67), 0, 0.91 + cheer * 1.52);
    cape.rotation.z -= 0.43 * cheer;
  } else if (posture === Posture.Attack) {
    const beat = age % 2.15;
    const windup = pulse(beat, 0, 0.53, 0.59, 0.79);
    const thrust = pulse(beat, 0.6, 0.79, 1.02, 1.63);
    step = -0.27 * windup + 0.52 * thrust;
    squash = 0.13 * windup - 0.055 * thrust;
    torso.rotation.set(0, -faceDir * 0.33 * windup, 0.36 * windup - 0.44 * thrust);
    head.rotation.z = -0.15 * windup + 0.2 * thrust;
    sword.rotation.set(-faceDir * (0.23 + 0.45 * windup), 0, 1.16 + 1.69 * windup + 0.69 * thrust);
    signal.rotation.set(faceDir * 0.52, 0, 0.36 + 0.52 * windup - 0.82 * thrust);
    cape.rotation.z -= 0.63 * thrust;
  } else if (posture === Posture.Retreat) {
    const beat = age % 2.45;
    const scurry = pulse(beat, 0, 0.25, 1.25, 2.22);
    const shuffle = Math.sin(beat * 23) * scurry;
    step = -0.55 * scurry;
    jump = Math.abs(shuffle) * 0.12;
    kick = shuffle * 0.45;
    squash = 0.1 * scurry;
    unit.rotation.y += -faceDir * 0.26 * scurry;
    torso.rotation.set(faceDir * shuffle * 0.19, 0, 0.23 * scurry);
    head.rotation.set(0, -faceDir * (0.95 * scurry + 0.29 * shuffle), 0.2 * scurry);
    sword.rotation.set(-faceDir * 0.58, 0, 1.02 + 0.23 * shuffle);
    signal.rotation.set(faceDir * (0.52 + 0.46 * scurry), 0, 1.07 + 0.83 * scurry + 0.45 * shuffle);
    cape.rotation.z += 0.23 * scurry;
  } else {
    const beat = age % 3.15;
    const duck = pulse(beat, 0.09, 0.49, 0.92, 1.36);
    const peek = pulse(beat, 0.92, 1.55, 2.08, 2.82);
    step = -0.22 * duck + 0.19 * peek;
    squash = 0.23 * duck - 0.06 * peek;
    torso.rotation.set(-faceDir * 0.31 * peek, 0, -0.37 * peek + 0.19 * duck);
    head.rotation.set(0, -faceDir * 0.49 * peek, -0.36 * duck + 0.38 * peek);
    sword.rotation.set(-faceDir * (0.35 + 0.39 * duck), 0, 0.98 + 0.49 * duck);
    signal.rotation.set(faceDir * 0.45, 0, 0.75 + 1.32 * peek);
  }

  // Keep the animated steps on the balcony and squash from the feet, not the hips.
  unit.position.set(faceDir * (step - 0.26), jump, 0);
  unit.scale.set(1.19 * (1 + squash * 0.35), 1.19 * (1 - squash), 1.19 * (1 + squash * 0.35));
  legs[0].rotation.z = kick;
  legs[1].rotation.z = -kick;
}


export function createCastle(side) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const structureRoot = new THREE.Group();
  group.add(structureRoot);

  const faceDir = side === 0 ? 1 : -1;

  const w = CASTLE_HALF_WIDTH * 0.2 * 2; // 8.4
  const h = CASTLE_HEIGHT * 0.2; // 15.6
  const d = 11.5;
  const keepH = h * 0.68; // ~10.6

  // Cloned per-castle masonry materials so hit flash only affects the hit castle
  const stoneBrickMat = voxelMat(PALETTE.stoneLight, {
    tex: 'stoneBricks',
    roughness: 0.94,
    unique: true,
  });
  const stoneBrickSingleMat = voxelMat(PALETTE.stoneLight, {
    tex: 'stoneBricks',
    rx: 1,
    ry: 1,
    roughness: 0.94,
    unique: true,
  });
  const cobbleMat = voxelMat(PALETTE.cobble, {
    tex: 'cobblestone',
    rx: 3,
    ry: 2,
    roughness: 0.96,
    unique: true,
  });
  const cobbleSingleMat = voxelMat(PALETTE.cobble, {
    tex: 'cobblestone',
    rx: 1,
    ry: 1,
    roughness: 0.96,
    unique: true,
  });
  const crackedMat = voxelMat(PALETTE.stoneDark, {
    tex: 'crackedStoneBricks',
    rx: 1,
    ry: 1,
    roughness: 0.98,
    unique: true,
  });
  const oakPlankMat = voxelMat(PALETTE.oakPlank, {
    tex: 'oakPlanks',
    rx: 2,
    ry: 2,
    roughness: 0.92,
    unique: true,
  });
  const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', rx: 1, ry: 2, roughness: 0.94, unique: true });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.45, metalness: 0.6, unique: true });
  const roofWoolMat = voxelMat(c.primary, {
    tex: c.woolTex,
    rx: 2,
    ry: 2,
    roughness: 0.95,
    unique: true,
  });
  const bannerMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9, side: 'd', unique: true });
  const topFlagMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9, side: 'd', unique: true });
  const trimMat = voxelMat(c.accent, {
    tex: 'ironBlock',
    roughness: 0.48,
    metalness: 0.32,
    unique: true,
  });
  const windowMat = voxelMat(0xfef08a, {
    emissive: 0xf59e0b,
    emissiveIntensity: 0.75,
    roughness: 0.35,
    unique: true,
  });
  const torchOuterMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 });
  const torchInnerMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.98 });

  const flashMats = [stoneBrickMat, stoneBrickSingleMat, cobbleMat, cobbleSingleMat, roofWoolMat];

  // Cobblestone foundation plinth extending below ground (stays anchored)
  const plinth = enableShadow(new THREE.Mesh(getBoxGeo(w + 1.2, 3.0, d + 1.2), cobbleMat));
  plinth.position.y = -1.1;
  group.add(plinth);

  // Modular 3-tier stone-brick keep body so upper tiers visibly break away
  const tierH = keepH / 3;
  const keepLower = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78), stoneBrickMat));
  keepLower.position.y = tierH * 0.5;
  const keepMid = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78, tierH), stoneBrickMat));
  keepMid.position.y = tierH * 1.5;
  const keepUpper = enableShadow(new THREE.Mesh(getCastleBrickGeo(w, tierH + 0.04, d * 0.78, tierH * 2), stoneBrickMat));
  keepUpper.position.y = tierH * 2.5;
  structureRoot.add(keepLower, keepMid, keepUpper);
  // Barred cellar recesses below the balcony, with separate stone and iron batches.
  const cellarStone = [];
  const cellarGrilles = [];
  for (const sideZ of [-1, 1]) {
    const wallZ = d * 0.39 * sideZ;
    cellarStone.push([0xc4c4c4, 0, 0.52 - tierH / 2, wallZ + sideZ * 0.08, w, 0.25, 0.23]);
    for (const x of [-1.36, 1.36]) {
      cellarStone.push(
        [0xe5e5e5, x, -0.34, wallZ + sideZ * 0.17, 0.92, 0.27, 0.36],
        [0xd2d2d2, x, 0.95, wallZ + sideZ * 0.14, 1.04, 0.23, 0.31],
        [0xdadada, x, 1.11, wallZ + sideZ * 0.13, 0.52, 0.16, 0.3],
      );
      cellarGrilles.push(
        [0x20232b, x, 0.3, wallZ + sideZ * 0.08, 0.78, 1.1, 0.18],
        [0x999eaa, x, 0.29, wallZ + sideZ * 0.19, 0.68, 0.11, 0.11],
      );
      for (const offset of [-0.18, 0, 0.18]) {
        cellarGrilles.push([0x8d98a6, x + offset, 0.3, wallZ + sideZ * 0.2, 0.065, 1.0, 0.13]);
      }
    }
  }
  keepLower.add(voxelProp(cellarStone, stoneBrickSingleMat), voxelProp(cellarGrilles));

  // Recessed balcony between the corner towers. Parent it to the breakable tier.
  const timber = 0x673b2b, brass = 0xffbf49, ink = 0x292439;
  const balcony = voxelProp([
    [ink,0,0,0, 3.4,2.85,0.25], [timber,0,-1.27,0.8, 3.85,0.35,2.1],
    ...[-1,1].flatMap(s => [
      [timber,s*1.64,0,1.43, 0.24,2.65,0.24], [brass,s*1.64,0.92,1.43, 0.34,0.27,0.34],
      [0xffc261,s*1.04,0.26,0.14, 0.65,1.55,0.12], [timber,s*1.04,0.33,0.22, 0.68,0.14,0.1],
      [0x93502f,s*1.22,-0.88,1.5, 0.7,0.47,0.65], [0x538640,s*1.22,-0.52,1.5, 0.82,0.34,0.72],
      [0xff829b,s*1.19,-0.27,1.5, 0.34,0.27,0.32],
    ]),
  ]);
  balcony.add(voxelProp([
    [0xffffff,0,1.42,0.7, 3.9,0.34,1.85],
    [0xd4d4d4,0,1.23,1.52, 3.94,0.15,0.26],
  ], roofWoolMat));
  balcony.position.z = d * 0.39;
  keepMid.add(balcony);
  const fur = side === 0 ? 0xffaa49 : 0xfff0d6;
  const cat = voxelProp([
    [fur,0,0.39,0, 0.76,0.76,0.64], [0xfff6de,0,0.34,0.32, 0.45,0.62,0.08],
    [fur,0,1,0, 1.05,0.75,0.8], [c.cloth,0,0.62,0, 0.83,0.17,0.79],
    [0xee7977,0,0.93,0.42, 0.16,0.11,0.12],
    ...[-1,1].flatMap(s => [[ink,s*0.26,1.09,0.41, 0.13,0.19,0.08],
      [side ? ink : fur,s*0.37,1.46,0, 0.3,0.29,0.45], [0xfff6de,s*0.26,0.1,0.38, 0.24,0.2,0.25]]),
  ]);
  cat.position.set(0,-1.09,1.31);
  balcony.add(cat);
  for (const s of [-1,1]) {
    const standard = new THREE.Mesh(getBoxGeo(3.25,2.45,0.16), bannerMat);
    standard.position.set(0,0,s*(d*0.39+0.12));
    keepUpper.add(standard);
  }

  // Jagged cobblestone ruin core revealed as upper tiers break off
  const ruinCore = new THREE.Group();
  const ruinChunks = [
    [-faceDir * 1.4, 2.2, -1.8, 3.4, 4.4, 3.2, crackedMat],
    [faceDir * 0.8, 1.5, 1.6, 3.2, 3.0, 3.4, cobbleSingleMat],
    [-faceDir * 0.4, 1.9, 0.2, 4.2, 3.8, 2.8, crackedMat],
    [faceDir * 2.1, 1.1, -2.1, 2.2, 2.2, 2.4, cobbleSingleMat],
    [-faceDir * 2.2, 2.6, 2.1, 2.6, 5.2, 2.5, cobbleSingleMat],
  ];
  ruinChunks.forEach(([rx, ry, rz, rw, rh, rd, mat]) => {
    const m = enableShadow(new THREE.Mesh(getBoxGeo(rw, rh, rd), mat));
    m.position.set(rx, ry, rz);
    ruinCore.add(m);
  });
  ruinCore.visible = false;
  group.add(ruinCore);

  // Cobblestone horizontal trim belt
  const belt = enableShadow(new THREE.Mesh(getBoxGeo(w + 0.45, 0.7, d * 0.78 + 0.45), cobbleMat));
  belt.position.y = h * 0.48;
  structureRoot.add(belt);

  // Voxel stepped cobblestone gatehouse arch + oak-plank double door
  const gateL = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 3.8, 0.75), cobbleSingleMat));
  gateL.position.set(faceDir * (w * 0.5 + 0.15), 1.9, -1.5);
  const gateR = gateL.clone();
  gateR.position.z = 1.5;
  structureRoot.add(gateL, gateR);

  const gateArchTop = new THREE.Group();
  const gateTop = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.85, 3.8), cobbleSingleMat));
  gateTop.position.set(faceDir * (w * 0.5 + 0.15), 4.05, 0);
  const gateStep = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 0.6, 2.5), stoneBrickSingleMat));
  gateStep.position.set(faceDir * (w * 0.5 + 0.15), 4.7, 0);
  gateArchTop.add(gateTop, gateStep);
  structureRoot.add(gateArchTop);

  const gateDoor = enableShadow(new THREE.Mesh(getBoxGeo(0.45, 3.55, 2.35), oakPlankMat));
  gateDoor.position.set(faceDir * (w * 0.5 + 0.2), 1.78, 0);
  structureRoot.add(gateDoor);

  // Layered gate hardware leaves the passage clear when the gate is breached.
  const gateFittings = voxelProp([
    [0xfafafa, faceDir * 0.23, 1.53, 0, 0.11, 0.18, 2.2],
    [0xd4d4d4, faceDir * 0.23, -1.5, 0, 0.11, 0.2, 2.2],
    ...[-1, 1].flatMap(s => [
      [0xa3a3a3, faceDir * 0.24, 0, s * 1.04, 0.13, 2.96, 0.16],
      [0xfafafa, faceDir * 0.255, 0.66, s * 0.59, 0.12, 0.15, 0.79],
      [0xfafafa, faceDir * 0.255, -0.68, s * 0.59, 0.12, 0.15, 0.79],
      [0xffffff, faceDir * 0.3, 0, s * 0.21, 0.15, 0.32, 0.12],
    ]),
  ], trimMat);
  gateDoor.add(gateFittings);
  gateDoor.add(voxelProp([-1, 1].flatMap(s => [
    ...[0.19, 0.49, 0.79].map(z => [0x554637, faceDir * 0.228, 0, s * z, 0.025, 3.04, 0.037]),
    ...[0.66, -0.68].flatMap(y => [0.32, 0.62, 0.91].map(z => [
      0xd6bf91, faceDir * 0.33, y, s * z, 0.11, 0.12, 0.12,
    ])),
  ])));

  const gateCrestX = faceDir * (w * 0.5 + 0.75);
  const archTrim = voxelProp([
    [0x9ca3af, gateCrestX, 4.24, 0, 0.2, 0.28, 3.76],
    [0xfafafa, gateCrestX, 4.6, 0, 0.2, 0.16, 2.55],
    [0xcbd5e1, gateCrestX, 4.53, 0, 0.24, 1.16, 1.16],
    ...[-1, 1].map(s => [0xfafafa, gateCrestX, 4.23, s * 1.57, 0.3, 0.4, 0.34]),
  ], trimMat);
  const gateCrest = new THREE.Mesh(getPlaneGeo(0.94, 0.94), bannerMat);
  gateCrest.position.set(gateCrestX + faceDir * 0.13, 4.53, 0);
  gateCrest.rotation.y = faceDir * Math.PI / 2;
  gateArchTop.add(archTrim, gateCrest);

  // The battered gate reveals a dark passage and individual splintered planks.
  const gateBreach = new THREE.Group();
  const passageMat = voxelMat(0x16120e, { roughness: 1 });
  const passage = new THREE.Mesh(getBoxGeo(0.13, 3.35, 2.32), passageMat);
  passage.position.set(faceDir * (w * 0.5 + 0.14), 1.69, 0);
  gateBreach.add(passage);
  const wreckage = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const plank = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 2.4 - i * 0.22, 0.38), oakPlankMat));
    plank.position.set(faceDir * (w * 0.5 + 0.48 + i * 0.12), 0.8 + (i % 2) * 0.25, -0.85 + i * 0.43);
    plank.rotation.set((i - 2) * 0.27, 0.3 * Math.sin(i), faceDir * (0.38 + i * 0.14));
    wreckage.add(plank);
  }
  gateBreach.add(wreckage);
  gateBreach.visible = false;
  structureRoot.add(gateBreach);

  const breachFlames = [];
  const ruinFireOuter = new THREE.MeshBasicMaterial({ color: 0xef6c12 });
  const ruinFireCore = new THREE.MeshBasicMaterial({ color: 0xffde69 });
  const fireGeo = getBoxGeo(0.62, 1.1, 0.62);
  for (let i = 0; i < 4; i++) {
    const flame = new THREE.Group();
    flame.position.set(faceDir * (w * 0.5 + 0.75 + (i % 2) * 0.5), 0.5 + (i % 2) * 0.25, -1.7 + i * 1.1);
    const outer = new THREE.Mesh(fireGeo, ruinFireOuter);
    const core = new THREE.Mesh(fireGeo, ruinFireCore);
    core.scale.set(0.55, 0.7, 0.55);
    core.position.y = -0.23;
    flame.add(outer, core);
    flame.visible = false;
    group.add(flame);
    breachFlames.push(flame);
  }

  // Iron bar portcullis grid (purely cubic bars)
  const portcullisGroup = new THREE.Group();
  for (let i = -2; i <= 2; i++) {
    const bar = new THREE.Mesh(getBoxGeo(0.14, 3.2, 0.12), ironMat);
    bar.position.set(faceDir * (w * 0.5 + 0.5), 1.85, i * 0.44);
    portcullisGroup.add(bar);
  }
  const crossBar = new THREE.Mesh(getBoxGeo(0.14, 0.14, 2.2), ironMat);
  crossBar.position.set(faceDir * (w * 0.5 + 0.5), 2.5, 0);
  portcullisGroup.add(crossBar);
  structureRoot.add(portcullisGroup);

  // Individual crenellation merlons so they snap off progressively
  const battlementGroup = new THREE.Group();
  const frontCrenels = [];
  const backCrenels = [];
  const crenelCount = 5;
  for (let i = 0; i < crenelCount; i++) {
    const cz = -d * 0.34 + (i / (crenelCount - 1)) * d * 0.68;
    const frontCrenel = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 1.15, 1.05), stoneBrickSingleMat));
    frontCrenel.position.set(faceDir * (w * 0.45), keepH + 0.58, cz);
    battlementGroup.add(frontCrenel);
    frontCrenels.push(frontCrenel);

    const backCrenel = enableShadow(new THREE.Mesh(getBoxGeo(0.9, 1.15, 1.05), stoneBrickSingleMat));
    backCrenel.position.set(-faceDir * (w * 0.45), keepH + 0.58, cz);
    battlementGroup.add(backCrenel);
    backCrenels.push(backCrenel);
  }
  structureRoot.add(battlementGroup);

  // A raised command balcony projects from the arena-facing parapet.
  const commandDeck = new THREE.Group();
  commandDeck.position.set(faceDir * (w / 2 + 0.66), keepH + 1.44, 0.15);
  battlementGroup.add(commandDeck);
  const commandFloor = enableShadow(new THREE.Mesh(getBoxGeo(2.85, 0.28, 3.0), stoneBrickSingleMat));
  commandFloor.position.y = -0.14;
  commandDeck.add(commandFloor, voxelProp([
    [0x9ca3af, faceDir * 1.31, 0.31, 0, 0.17, 0.54, 2.82],
    [0xfafafa, faceDir * 1.37, 0.62, 0, 0.2, 0.1, 2.88],
    ...[-1, 1].flatMap(z => [
      [0xcbd5e1, 0, 0.37, z * 1.38, 2.67, 0.17, 0.14],
      [0x94a3b8, faceDir * 1.21, 0.37, z * 1.38, 0.25, 0.73, 0.25],
      [0x71717a, -faceDir * 0.98, -0.91, z * 1.06, 0.98, 1.52, 0.27],
      [0x9ca3af, -faceDir * 0.44, -0.49, z * 1.06, 0.55, 0.53, 0.27],
    ]),
  ], trimMat), voxelProp([-1, 1].map(z => [
    0xffffff, faceDir * 1.21, 0.78, z * 1.38, 0.24, 0.2, 0.24,
  ]), windowMat));
  // Covered passage from the keep onto the command balcony.
  commandDeck.add(voxelProp([
    [0x9ca3af, -faceDir * 2.08, -0.14, 0, 2.2, 0.28, 2.9],
    [0x9ca3af, -faceDir * 2.08, 2.15, -1.28, 2.2, 4.3, 0.34],
    [0x9ca3af, -faceDir * 2.08, 2.15, 1.28, 2.2, 4.3, 0.34],
    [0xcbd5e1, -faceDir * 2.08, 4.3, 0, 2.38, 0.35, 2.96],
  ], stoneBrickSingleMat), voxelProp([
    [0x16120e, -faceDir * 3.12, 2.15, 0, 0.16, 4.3, 2.24],
  ], passageMat));
  const deckStandard = new THREE.Mesh(getPlaneGeo(0.92, 0.92), bannerMat);
  deckStandard.position.set(faceDir * 1.5, 0.22, 0);
  deckStandard.rotation.y = faceDir * Math.PI / 2;
  commandDeck.add(deckStandard);
  const commander = createCastleCommander(c, faceDir);
  commandDeck.add(commander.unit);
  poseCastleCommander(commander, faceDir, 0, Posture.Guard, false, 0);

  // Glowing voxel torches on front battlements & flanking gate
  const braziers = [];
  [
    [faceDir * (w * 0.46), keepH + 1.15, -1.9, 1.25],
    [faceDir * (w * 0.46), keepH + 1.15, 1.9, 1.25],
    [faceDir * (w * 0.5 + 0.48), 2.8, -1.95, 0.85],
    [faceDir * (w * 0.5 + 0.48), 2.8, 1.95, 0.85],
  ].forEach(([tx, ty, tz, sc]) => {
    const t = createVoxelTorch(sc, torchOuterMat, torchInnerMat);
    t.torchGroup.position.set(tx, ty, tz);
    structureRoot.add(t.torchGroup);
    braziers.push({ group: t.torchGroup, outerFlame: t.outerFlame, innerFlame: t.innerFlame });
  });

  // 4 Modular Square Minecraft Corner Watchtowers (lower stub, upper shaft, collar, wool roof)
  const towers = [];
  const towerPositions = [
    [faceDir * (w * 0.42), -d * 0.4],
    [faceDir * (w * 0.42), d * 0.4],
    [-faceDir * (w * 0.42), -d * 0.42],
    [-faceDir * (w * 0.42), d * 0.42],
  ];
  towerPositions.forEach(([tx, tz], idx) => {
    const isRear = idx >= 2;
    const th = isRear ? h * 0.92 : h * 0.8;
    const tw = isRear ? 2.7 : 2.3;
    const splitH = th * 0.52;

    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);

    const lowerShaft = enableShadow(new THREE.Mesh(getCastleBrickGeo(tw, splitH, tw), stoneBrickMat));
    lowerShaft.position.y = splitH * 0.5;
    const [lowerDetail, upperDetail] = towerStoneRelief(
      tw, th, splitH, Math.sign(tx), Math.sign(tz), stoneBrickSingleMat,
    );
    tGroup.add(lowerShaft, lowerDetail);

    const upperGroup = new THREE.Group();
    const upperH = th - splitH;
    const upperShaft = enableShadow(new THREE.Mesh(getCastleBrickGeo(tw, upperH + 0.04, tw, splitH), stoneBrickMat));
    upperShaft.position.y = splitH + upperH * 0.5;
    const win = new THREE.Mesh(getBoxGeo(0.24, 1.0, 0.65), windowMat);
    win.position.set(faceDir * (tw * 0.5 + 0.02), th * 0.65, 0);
    upperGroup.add(upperShaft, upperDetail, win);
    const slit = voxelProp([
      [ink,0,0,0, 1.22,2.44,0.17], [ink,0,1.2,0, 0.82,0.36,0.17],
      [timber,0,0,0.18, 0.13,2.1,0.1], [timber,0,0.32,0.18, 0.9,0.15,0.1],
      [ink,0,1.31,0, 0.76,0.33,0.18], [brass,0,1.34,0.13, 0.42,0.29,0.16],
      [0x646274,0,-1.31,0, 1.72,0.28,0.6],
      [0x858599,0,-1.48,0.13, 1.38,0.12,0.55],
    ]);
    const slitLight = new THREE.Mesh(getBoxGeo(0.78, 2, 0.12), windowMat);
    slitLight.position.z = 0.1;
    slit.add(slitLight, voxelProp([
      [0xb3b3b3,0,-1.9,0, tw+0.12,0.5,0.18],
      [0xfafafa,0,-2.2,0, tw+0.14,0.13,0.21],
    ], trimMat));
    slit.position.set(0,th*0.79,Math.sign(tz)*tw/2);
    slit.rotation.y = tz < 0 ? Math.PI : 0;
    upperGroup.add(slit);
    tGroup.add(upperGroup);

    const collarGroup = new THREE.Group();
    const collar = enableShadow(new THREE.Mesh(getBoxGeo(tw + 0.55, 0.75, tw + 0.55), cobbleSingleMat));
    collar.position.y = th + 0.2;
    collarGroup.add(collar);

    const mOff = (tw + 0.55) * 0.5 - 0.35;
    [
      [-mOff, -mOff],
      [-mOff, mOff],
      [mOff, -mOff],
      [mOff, mOff],
    ].forEach(([mx, mz]) => {
      const m = enableShadow(new THREE.Mesh(getBoxGeo(0.7, 0.75, 0.7), stoneBrickSingleMat));
      m.position.set(mx, th + 0.92, mz);
      collarGroup.add(m);
    });
    tGroup.add(collarGroup);

    const roofGroup = new THREE.Group();
    for (let step = 0; step < 3; step++) {
      const rw = tw + 0.4 - step * 0.75;
      const tier = enableShadow(new THREE.Mesh(getBoxGeo(rw, 0.95, rw), roofWoolMat));
      tier.position.y = th + 1.0 + step * 0.95;
      roofGroup.add(tier);
    }
    const finial = new THREE.Mesh(getBoxGeo(0.55, 0.55, 0.55), trimMat);
    finial.position.y = th + 3.8;
    roofGroup.add(finial);
    tGroup.add(roofGroup);

    structureRoot.add(tGroup);
    towers.push({ group: tGroup, lowerShaft, upperGroup, collarGroup, roofGroup, tx, tz, th });
  });

  // Modular central voxel citadel keep + stepped wool roof + flagpole
  const citadel = new THREE.Group();
  const citadelBody = enableShadow(new THREE.Mesh(getCastleBrickGeo(3.8, 4.6, 4.0), stoneBrickMat));
  citadelBody.position.set(-faceDir * 0.8, keepH + 2.2, 0);
  citadel.add(citadelBody);

  const citadelRoof = new THREE.Group();
  for (let step = 0; step < 4; step++) {
    const cw = 4.3 - step * 0.9;
    const tier = enableShadow(new THREE.Mesh(getBoxGeo(cw, 0.95, cw), roofWoolMat));
    tier.position.set(-faceDir * 0.8, keepH + 4.95 + step * 0.95, 0);
    citadelRoof.add(tier);
  }
  citadel.add(citadelRoof);
  structureRoot.add(citadel);

  const flagpoleGroup = new THREE.Group();
  const pole = enableShadow(new THREE.Mesh(getBoxGeo(0.24, 5.4, 0.24), oakLogMat));
  pole.position.set(-faceDir * 0.8, keepH + 10.6, 0);
  flagpoleGroup.add(pole);

  const bannerGeo = new THREE.BoxGeometry(3.8, 1.6, 0.14, 4, 1, 1);
  bannerGeo.translate(1.9 * faceDir, 0, 0);
  const banner = new THREE.Mesh(bannerGeo, topFlagMat);
  banner.position.set(-faceDir * 0.8, keepH + 12.1, 0);
  banner.castShadow = true;
  flagpoleGroup.add(banner);
  structureRoot.add(flagpoleGroup);

  // Hanging Minecraft wool banners on front parapet
  const frontFlags = [];
  const frontFlagGroups = [];
  [-2.9, 2.9].forEach((fz) => {
    const fg = new THREE.Group();
    const fPole = new THREE.Mesh(getBoxGeo(0.14, 2.8, 0.14), oakLogMat);
    fPole.position.set(faceDir * (w * 0.45), keepH + 2.0, fz);
    const fCloth = enableShadow(new THREE.Mesh(getBoxGeo(0.12, 1.9, 0.95), bannerMat));
    fCloth.position.set(faceDir * (w * 0.45 + 0.14), keepH + 2.15, fz);
    fg.add(fPole, fCloth);
    structureRoot.add(fg);
    frontFlags.push(fCloth);
    frontFlagGroups.push(fg);
  });

  // Progressive cracked stone-brick damage patches
  const damageGroup = new THREE.Group();
  const scorchData = [
    [faceDir * (w * 0.5 + 0.06), h * 0.35, -1.8, 1.5, 1.6],
    [faceDir * (w * 0.5 + 0.06), h * 0.48, 2.1, 1.8, 1.4],
    [faceDir * (w * 0.5 + 0.06), h * 0.2, 0.7, 1.5, 1.3],
    [0, h * 0.38, d * 0.39 + 0.06, 2.0, 1.7],
    [faceDir * (w * 0.5 + 0.06), h * 0.15, -2.4, 1.4, 1.4],
  ];
  const scorches = scorchData.map(([rx, ry, rz, sw, sh]) => {
    const isSide = rz > d * 0.35;
    const m = new THREE.Mesh(getBoxGeo(isSide ? sw : 0.28, sh, isSide ? 0.28 : sw), crackedMat);
    m.position.set(rx, ry, rz);
    m.visible = false;
    damageGroup.add(m);
    return m;
  });
  structureRoot.add(damageGroup);

  // Growing pile of Minecraft cobblestone / stone-brick / wool rubble around castle base
  const rubblePile = new THREE.Group();
  const rubbleBlocks = [];
  for (let i = 0; i < 18; i++) {
    const sz = 0.65 + (i % 4) * 0.26;
    const mat =
      i % 5 === 0
        ? roofWoolMat
        : i % 3 === 0
          ? crackedMat
          : i % 2 === 0
            ? cobbleSingleMat
            : stoneBrickSingleMat;
    const r = enableShadow(new THREE.Mesh(getBoxGeo(sz, sz * 0.82, sz), mat));
    const ring = i < 9 ? 0 : 1;
    const rx = faceDir * (w * 0.48 + ring * 1.15 + ((i * 37) % 10) * 0.14);
    const rz = -4.2 + ((i * 1.37) % 8.4);
    const ry = sz * 0.4 + (ring === 0 && i % 3 === 0 ? 0.45 : 0);
    r.position.set(rx, ry, rz);
    r.rotation.set(i * 0.22, i * 0.75, i * 0.19);
    r.visible = false;
    rubblePile.add(r);
    rubbleBlocks.push(r);
  }
  group.add(rubblePile);

  // Pooled Minecraft voxel debris fragments for impact bursts & structural crumbling
  const debrisMats = {
    stone: stoneBrickSingleMat,
    cobble: cobbleSingleMat,
    cracked: crackedMat,
    oak: oakPlankMat,
    wool: roofWoolMat,
  };
  const debrisUnitGeo = getBoxGeo(1, 1, 1);
  const debrisPool = [];
  for (let i = 0; i < 80; i++) {
    const mesh = enableShadow(new THREE.Mesh(debrisUnitGeo, cobbleSingleMat), true, false);
    mesh.visible = false;
    group.add(mesh);
    debrisPool.push({
      mesh,
      active: false,
      age: 0,
      maxLife: 1.5,
      size: 0.5,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      bounces: 0,
    });
  }

  // Rising voxel smoke cubes for heavily damaged / collapsed ruin
  const ruinSmoke = [];
  const smokeMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46, transparent: true, opacity: 0.65 });
  for (let i = 0; i < 10; i++) {
    const sm = new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), smokeMat);
    sm.visible = false;
    group.add(sm);
    ruinSmoke.push({
      mesh: sm,
      phase: (i / 10) * Math.PI * 2,
      ox: (Math.random() - 0.5) * (w * 0.7),
      oz: (Math.random() - 0.5) * (d * 0.55),
    });
  }

  return {
    group,
    structureRoot,
    cat,
    side,
    faceDir,
    w,
    h,
    d,
    keepH,
    dims: { w, d, h, keepH, faceDir },
    themeMaterials: {
      stone: [stoneBrickMat, stoneBrickSingleMat],
      darkStone: [cobbleMat, cobbleSingleMat, crackedMat],
      roof: roofWoolMat,
      trim: trimMat,
      wood: [oakPlankMat, oakLogMat],
      iron: ironMat,
      windowGlow: windowMat,
      torchGlow: torchOuterMat,
      torchCore: torchInnerMat,
    },
    banner,
    bannerMat,
    topFlagMat,
    roofWoolMat,
    trimMat,
    bannerGeo,
    bannerBasePos: Float32Array.from(bannerGeo.attributes.position.array),
    frontFlags,
    frontFlagGroups,
    braziers,
    towers,
    battlementGroup,
    commandDeck,
    commander,
    frontCrenels,
    backCrenels,
    citadel,
    citadelBody,
    citadelRoof,
    flagpoleGroup,
    keep: keepLower,
    keepLower,
    keepMid,
    keepUpper,
    belt,
    gateArchTop,
    gateDoor,
    gateBreach,
    breachFlames,
    portcullisGroup,
    ruinCore,
    scorches,
    rubblePile,
    rubbleBlocks,
    debrisPool,
    debrisMats,
    ruinSmoke,
    flashMats,
    windowMat,
    lastHp: CASTLE_MAX_HP,
    prevHp: CASTLE_MAX_HP,
    hitFlash: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    collapseProgress: 0,
    stageTriggered: CASTLE_STAGE_THRESHOLDS.map(() => false),
    _hideDefaultRoofs: false,
    _hideDefaultCitadel: false,
    _hideCornerTowers: false,
    _hideCrenels: false,
    citadelVisibleByStage: true,
    citadelBodyVisibleByStage: true,
    citadelRoofVisibleByStage: true,
    setCastleStructureConfig(cfg = {}) {
      const c = cfg && typeof cfg === 'object' ? cfg : {};
      const hideRoofs = !!c.hideDefaultRoofs;
      const hideCitadel = !!c.hideDefaultCitadel;
      const hideTowers = c.hideCornerTowers || false; // false | 'all' | 'front' | 'rear'
      const hideCrenels = !!c.hideCrenels;
      const ts = c.towerScale;
      const sx = typeof ts === 'number' ? ts : (ts?.x ?? 1);
      const sy = typeof ts === 'number' ? ts : (ts?.y ?? 1);
      const sz = typeof ts === 'number' ? ts : (ts?.z ?? 1);

      this._hideDefaultRoofs = hideRoofs;
      this._hideDefaultCitadel = hideCitadel;
      this._hideCornerTowers = hideTowers;
      this._hideCrenels = hideCrenels;

      for (let i = 0; i < this.towers.length; i++) {
        const t = this.towers[i];
        if (!t) continue;
        const isFront = i === 0 || i === 1;
        const isRear = i === 2 || i === 3;
        const hiddenByCfg =
          hideTowers === 'all' ||
          (hideTowers === 'front' && isFront) ||
          (hideTowers === 'rear' && isRear);
        if (t.group) {
          t.group.visible = !hiddenByCfg;
          t.group.scale.set(sx, sy, sz);
        }
        const stageVis = t.roofVisibleByStage ?? true;
        if (t.roofGroup) t.roofGroup.visible = !hideRoofs && stageVis;
        if (t.roof) t.roof.visible = !hideRoofs && stageVis;
      }

      for (const cr of this.frontCrenels) {
        if (cr) cr.visible = !hideCrenels && (cr.userData.stageVisible ?? true);
      }
      for (const cr of this.backCrenels) {
        if (cr) cr.visible = !hideCrenels && (cr.userData.stageVisible ?? true);
      }

      const citVis = !hideCitadel && (this.citadelVisibleByStage ?? true);
      if (this.citadel) this.citadel.visible = citVis;
      if (this.citadelBody) this.citadelBody.visible = citVis && (this.citadelBodyVisibleByStage ?? true);
      if (this.citadelRoof) this.citadelRoof.visible = citVis && (this.citadelRoofVisibleByStage ?? true);
    },
    setDefaultRoofVisibility(showRoofs = true, showCitadel = true) {
      this.setCastleStructureConfig({
        hideDefaultRoofs: !showRoofs,
        hideDefaultCitadel: !showCitadel,
        hideCornerTowers: this._hideCornerTowers,
        hideCrenels: this._hideCrenels,
      });
    },
  };
}


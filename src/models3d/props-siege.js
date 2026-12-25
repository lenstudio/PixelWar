import * as THREE from 'three';
import {
  FIELD_COLUMNS,
  FIELD_ROWS,
  GAME_WIDTH,
  EARTH_WALL_HALF_WIDTH,
  EARTH_WALL_HEIGHT,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  getBoxGeo,
  enableShadow,
  batchUnitParts,
  addVoxelDetails,
  smoothStep,
  impactPose,
  } from './voxel-primitives.js';
import {
  PALETTE,
  voxelMat,
  teamColors,
  createMinecraftHead,
  createHealthBar,
  setHealthBarRatio,
} from './palette-textures.js';

// ============================================================================
// 4. Minecraft Oak-Plank & Cobblestone Catapult / Trebuchet
// ============================================================================

export function createCatapult(side) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const faceDir = side === 0 ? 1 : -1;

  const oakPlankMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', rx: 2, ry: 1, roughness: 0.92 });
  const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
  const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', roughness: 0.96 });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.45, metalness: 0.65 });
  const teamWoolMat = voxelMat(c.primary, { tex: c.woolTex, roughness: 0.94 });
  const ropeMat = voxelMat(0xbca477, { roughness: 1 });
  const crestMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.87 });

  // Heavy oak timber chassis
  const baseL = enableShadow(new THREE.Mesh(getBoxGeo(4.8, 0.48, 0.48), oakPlankMat));
  baseL.position.set(0, 0.82, 1.15);
  const baseR = baseL.clone();
  baseR.position.z = -1.15;
  group.add(baseL, baseR);

  const crossF = enableShadow(new THREE.Mesh(getBoxGeo(0.52, 0.44, 2.75), oakLogMat));
  crossF.position.set(1.8, 0.8, 0);
  const crossB = crossF.clone();
  crossB.position.x = -1.8;
  group.add(crossF, crossB);

  // Cobblestone ballast block at base + team wool side trim
  const ballast = enableShadow(new THREE.Mesh(getBoxGeo(1.4, 0.62, 1.8), cobbleMat));
  ballast.position.set(1.25 * faceDir, 1.1, 0);
  group.add(ballast);

  const trimL = enableShadow(new THREE.Mesh(getBoxGeo(1.9, 0.54, 0.16), teamWoolMat));
  trimL.position.set(0, 0.85, 1.44);
  const trimR = trimL.clone();
  trimR.position.z = -1.44;
  group.add(trimL, trimR);

  // Upright oak-log A-frame posts & stepped braces
  [-1.15, 1.15].forEach((z) => {
    const post = enableShadow(new THREE.Mesh(getBoxGeo(0.46, 2.35, 0.44), oakLogMat));
    post.position.set(0.55 * faceDir, 1.98, z);
    group.add(post);

    const braceF = enableShadow(new THREE.Mesh(getBoxGeo(0.36, 2.2, 0.36), oakPlankMat));
    braceF.position.set(1.35 * faceDir, 1.68, z);
    braceF.rotation.z = faceDir * 0.56;
    group.add(braceF);

    const braceB = enableShadow(new THREE.Mesh(getBoxGeo(0.36, 2.4, 0.36), oakPlankMat));
    braceB.position.set(-0.55 * faceDir, 1.68, z);
    braceB.rotation.z = -faceDir * 0.62;
    group.add(braceB);
    addVoxelDetails(group, ironMat, [
      [0.52, 0.18, 0.50, 0.55 * faceDir, 2.42, z],
      [0.44, 0.21, 0.48, 1.74 * faceDir, 0.98, z],
      [0.44, 0.21, 0.48, -1.37 * faceDir, 1.02, z],
    ]);
    addVoxelDetails(group, crestMat, [[0.72, 0.64, 0.12, 0.55 * faceDir, 1.62, z * 1.24]], true);
  });

  const stopBar = enableShadow(new THREE.Mesh(getBoxGeo(0.48, 0.48, 2.8), oakLogMat));
  stopBar.position.set(1.3 * faceDir, 2.96, 0);
  group.add(stopBar);

  // Open, iron-shod wheels keep the chassis lighter and the spokes readable.
  [
    [1.75, 1.54],
    [1.75, -1.54],
    [-1.75, 1.54],
    [-1.75, -1.54],
  ].forEach(([wx, wz]) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(wx, 0.72, wz);
    for (let i = 0; i < 8; i++) {
      const angle = i * Math.PI / 4;
      addVoxelDetails(wGroup, ironMat, [[0.54, 0.14, 0.31, Math.cos(angle) * 0.65, Math.sin(angle) * 0.65, 0, 0, 0, angle + Math.PI / 2]], true);
    }
    addVoxelDetails(wGroup, oakLogMat, [[1.26, 0.16, 0.24, 0, 0, 0], [0.16, 1.26, 0.24, 0, 0, 0]], true);
    const hub = new THREE.Mesh(getBoxGeo(0.4, 0.4, 0.38), ironMat);
    wGroup.add(hub);
    group.add(wGroup);
  });

  // Throwing arm + blocky bucket + cubic cobblestone boulder
  const armPivot = new THREE.Group();
  armPivot.position.set(0.55 * faceDir, 2.42, 0);
  const armBeam = enableShadow(new THREE.Mesh(getBoxGeo(4.2, 0.32, 0.36), oakPlankMat));
  armBeam.position.set(-1.9 * faceDir, 0, 0);
  armPivot.add(armBeam);
  addVoxelDetails(armPivot, ropeMat, [
    [0.13, 0.41, 0.42, faceDir * -0.18, 0, 0],
    [0.13, 0.41, 0.42, faceDir * -0.35, 0, 0],
    [0.13, 0.41, 0.42, faceDir * -0.52, 0, 0],
  ]);
  addVoxelDetails(group, oakLogMat, [[0.42, 0.42, 2.53, 0.55 * faceDir, 2.42, 0]]);

  // Blocky iron/oak throwing bucket
  const cupBase = enableShadow(new THREE.Mesh(getBoxGeo(1.05, 0.22, 1.05), ironMat));
  cupBase.position.set(-3.7 * faceDir, 0.16, 0);
  const cupWallF = new THREE.Mesh(getBoxGeo(0.16, 0.42, 1.05), ironMat);
  cupWallF.position.set(-4.15 * faceDir, 0.38, 0);
  const cupWallB = cupWallF.clone();
  cupWallB.position.x = -3.25 * faceDir;
  armPivot.add(cupBase, cupWallF, cupWallB);

  // Cubic cobblestone boulder
  const stone = enableShadow(new THREE.Mesh(getBoxGeo(0.84, 0.84, 0.84), cobbleMat));
  stone.position.set(-3.7 * faceDir, 0.68, 0);
  armPivot.add(stone);
  group.add(armPivot);

  batchUnitParts(group, { stone });
  return { group, faceDir, armPivot, stone };
}

export function updateCatapult(catObj, simCat, dt, groundYOverride = null) {
  if (!simCat || simCat.alive === false || (simCat.hp ?? 1) <= 0) {
    catObj.group.visible = false;
    return;
  }
  catObj.group.visible = true;
  const wx = gameToWorldX(simCat.x);
  const wy = groundYOverride !== null ? groundYOverride : gameToWorldY(simCat.groundY ?? simCat.y ?? 255);
  const wz = laneToWorldZ(simCat.laneOffset ?? 0);
  catObj.group.position.set(wx, wy, wz);

  const faceDir = catObj.faceDir;
  const fired = Math.max(0, Math.min(1, ((simCat.armAngle ?? 0.2) - 0.2) / 0.8));
  const windUp = smoothStep(1 - (simCat.reloadTimer ?? 4) / 1.2) * (1 - smoothStep(fired));
  const kick = smoothStep((fired - 0.67) / 0.33);
  catObj.armPivot.rotation.z = faceDir * (0.34 + windUp * 0.13 - smoothStep(fired) * 1.98);
  catObj.group.rotation.z = faceDir * (kick * 0.075 + impactPose(simCat.hurtFlash ?? 0) * 0.07);
  catObj.stone.visible = fired < 0.08;
  catObj.stone.scale.setScalar(smoothStep(1 - fired / 0.1));
}

// ============================================================================
// 5. Voxel Battlefield Covers (Cobblestone Walls & Oak/Hay Barricades)
// ============================================================================

export function createCover(kind = 0) {
  const group = new THREE.Group();
  const isStone = kind === 1;

  if (kind === 2) {
    const clay = voxelMat(0x9a5525, { tex: 'dirt', roughness: 0.96 });
    const stone = voxelMat(0xd99c58, { tex: 'sandstone', roughness: 0.94 });
    const width = EARTH_WALL_HALF_WIDTH * 2 * FIELD_COLUMNS / GAME_WIDTH;
    const height = EARTH_WALL_HEIGHT * 0.2;
    const base = enableShadow(new THREE.Mesh(getBoxGeo(width, height - 0.55, FIELD_ROWS), clay));
    base.position.y = (height - 0.55) / 2;
    group.add(base);
    for (let i = -4; i <= 4; i++) {
      const capHeight = i % 2 === 0 ? 0.55 : 0.25;
      const cap = enableShadow(new THREE.Mesh(getBoxGeo(width * 0.82, capHeight, FIELD_ROWS / 9), i % 2 === 0 ? stone : clay));
      cap.position.set(0, height - 0.55 + capHeight / 2, i * FIELD_ROWS / 9);
      group.add(cap);
    }
    return { group, base };
  }

  if (isStone) {
    // Voxel Cobblestone & Stone-Brick Wall
    const cobbleMat = voxelMat(PALETTE.cobble, { tex: 'cobblestone', rx: 2, ry: 1, roughness: 0.96 });
    const brickMat = voxelMat(PALETTE.stoneLight, { tex: 'stoneBricks', rx: 1, ry: 1, roughness: 0.94 });

    const base = enableShadow(new THREE.Mesh(getBoxGeo(1.35, 2.2, 4.8), cobbleMat));
    base.position.y = 1.1;
    group.add(base);

    for (let i = -1; i <= 1; i++) {
      const top = enableShadow(new THREE.Mesh(getBoxGeo(1.4, 0.72, 1.05), brickMat));
      top.position.set(0, 2.56, i * 1.55);
      group.add(top);
    }
    return { group, base };
  } else {
    // Voxel Oak-Plank Barricade + Hay Bale Cubes
    const oakPlankMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', rx: 2, ry: 1, roughness: 0.92 });
    const oakLogMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
    const hayMat = voxelMat(PALETTE.hay, { tex: 'hayBale', roughness: 0.95 });

    const base = enableShadow(new THREE.Mesh(getBoxGeo(1.25, 2.0, 4.6), oakPlankMat));
    base.position.y = 1.0;
    group.add(base);

    // Upright oak log posts (purely cubic, zero cones)
    for (let i = -2; i <= 2; i++) {
      const post = enableShadow(new THREE.Mesh(getBoxGeo(0.42, 2.75, 0.42), oakLogMat));
      post.position.set(0, 1.38, i * 1.05);
      group.add(post);
    }

    // Stacked Minecraft hay bales tucked behind the barricade
    const hay1 = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), hayMat));
    hay1.position.set(0.62, 0.48, -0.9);
    const hay2 = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), hayMat));
    hay2.position.set(0.62, 0.48, 0.95);
    group.add(hay1, hay2);

    return { group, base };
  }
}

export function updateCover(coverObj, simCover, terrainY, groundYOverride = null) {
  const alive = simCover && simCover.alive !== false && (simCover.hp ?? 0) > 0;
  coverObj.group.visible = alive;
  if (!alive) return;
  const cx = simCover.x ?? 200;
  const wx = gameToWorldX(cx);
  const groundGameY = terrainY
    ? terrainY[Math.max(0, Math.min(terrainY.length - 1, Math.round(cx)))]
    : simCover.y ?? 255;
  const wy = groundYOverride !== null ? groundYOverride : gameToWorldY(groundGameY);
  const wz = laneToWorldZ(simCover.laneOffset ?? 0);
  const hpRatio = Math.max(0.25, Math.min(1, (simCover.hp ?? 100) / (simCover.maxHp || 100)));
  let riseOffsetY = 0;
  let shakeX = 0;
  let shakeZ = 0;
  let riseScaleY = 1;
  if (simCover.isEarthWall && (simCover.riseTimer ?? 0) > 0) {
    const riseP = 1 - Math.max(0, Math.min(1, simCover.riseTimer / 0.48));
    const easeOut = 1 - (1 - riseP) ** 3;
    riseOffsetY = -(1 - easeOut) * 3.05;
    const shake = (1 - riseP) * (1 - riseP) * 0.12;
    shakeX = Math.sin(riseP * 44) * shake;
    shakeZ = Math.cos(riseP * 37) * shake;
    riseScaleY = 0.72 + 0.28 * easeOut + Math.sin(riseP * Math.PI) * 0.06;
  }
  coverObj.group.position.set(wx + shakeX, wy - (1 - hpRatio) * 1.1 + riseOffsetY, wz + shakeZ);
  coverObj.group.scale.y = (0.55 + hpRatio * 0.45) * riseScaleY;
}


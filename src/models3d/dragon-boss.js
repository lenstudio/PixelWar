import * as THREE from 'three';
import {
  CASTLE_MAX_HP,
  MAGIC_ELEMENT_META,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  getBasicMat,
  getBoxGeo,
  enableShadow,
  addVoxelDetails,
  addWingWeb,
  batchUnitParts,
  smoothStep,
} from './voxel-primitives.js';
import {
  PALETTE,
  voxelMat,
  createHealthBar,
  setHealthBarRatio,
} from './palette-textures.js';

const BOSS_BREATH_BLOCKS = 64;
const bossFirePalette = [0xfffbeb, 0xfde047, 0xf97316, 0xdc2626, 0x9a3412].map((color) => new THREE.Color(color));
const bossIcePalette = [0xf0f9ff, 0xbae6fd, 0x38bdf8, 0x0284c7, 0x1e3a8a].map((color) => new THREE.Color(color));
const bossPoisonPalette = [0xf7fee7, 0xbef264, 0x4ade80, 0x16a34a, 0x14532d].map((color) => new THREE.Color(color));
const bossThunderPalette = [0xffffff, 0xe9d5ff, 0xa78bfa, 0x7c3aed, 0x38bdf8].map((color) => new THREE.Color(color));
const BOSS_BREATH_PALETTES = {
  fire: bossFirePalette,
  ice: bossIcePalette,
  poison: bossPoisonPalette,
  thunder: bossThunderPalette,
};
const breathTransform = new THREE.Object3D();
const breathTarget = new THREE.Vector3();
const forwardAxis = new THREE.Vector3(1, 0, 0);

// ============================================================================
// 6. Iconic Minecraft Ender Dragon Boss
// ============================================================================

export function createDragonBoss() {
  const group = new THREE.Group();
  const root = new THREE.Group();
  group.add(root);
  root.scale.setScalar(1.8); // boss 视觉放大 180%

  const bodyMat = voxelMat(PALETTE.enderBody, { tex: 'enderScales', rx: 2, ry: 2, roughness: 0.9 });
  const bodyAltMat = voxelMat(PALETTE.enderBodyAlt, { roughness: 0.92 });
  const spineMat = voxelMat(PALETTE.enderSpine, { roughness: 0.85 });
  const wingMat = voxelMat(PALETTE.enderWing, { roughness: 0.88, side: 'd' });
  const eyeOuterMat = new THREE.MeshBasicMaterial({ color: 0xf5d0fe });
  const eyeInnerMat = voxelMat(PALETTE.enderEye, {
    emissive: PALETTE.enderEye,
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  const fangMat = voxelMat(0xdcd2f0, { roughness: 0.65 });
  const seamMat = voxelMat(0x783d98, { emissive: 0x8611ae, emissiveIntensity: 0.44, unique: true });

  // Obsidian-black Ender Dragon Torso + Gray Dorsal Spine Plates
  const torso = enableShadow(new THREE.Mesh(getBoxGeo(4.8, 1.9, 2.2), bodyMat));
  root.add(torso);

  const belly = new THREE.Mesh(getBoxGeo(4.2, 0.42, 1.8), bodyAltMat);
  belly.position.set(0, -0.88, 0);
  root.add(belly);
  for (const sign of [-1, 1]) {
    addVoxelDetails(root, bodyAltMat, [
      [0.86, 0.62, 0.22, 1.44, 0.33, sign * 1.12, 0, 0, -0.24],
      [0.80, 0.48, 0.24, 0.62, 0.09, sign * 1.09, 0, 0, -0.24],
      [0.80, 0.44, 0.22, -0.38, -0.04, sign * 1.08, 0, 0, -0.24],
    ], true);
    addVoxelDetails(root, seamMat, [[0.76, 0.08, 0.10, 1.38, 0.32, sign * 1.23, 0, 0, -0.24], [0.65, 0.07, 0.11, 0.60, 0.11, sign * 1.21, 0, 0, -0.24]]);
  }

  for (let i = -2; i <= 2; i++) {
    const plate = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.65, 0.36), spineMat));
    plate.position.set(i * 0.95, 1.24, 0);
    root.add(plate);
  }

  // Articulated 3-segment Voxel Neck
  const neckSegments = [];
  let neckParent = root;
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    seg.position.set(i === 0 ? 2.45 : 0.95, i === 0 ? 0.32 : 0.18, 0);
    const box = enableShadow(new THREE.Mesh(getBoxGeo(0.95, 0.95, 0.95), bodyMat));
    box.position.x = 0.45;
    const sp = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.38, 0.24), spineMat));
    sp.position.set(0.45, 0.64, 0);
    seg.add(box, sp);
    neckParent.add(seg);
    neckSegments.push(seg);
    neckParent = seg;
  }

  // Iconic Cubic Ender Dragon Head
  const head = new THREE.Group();
  head.position.set(1.02, 0.24, 0);
  const skull = enableShadow(new THREE.Mesh(getBoxGeo(1.65, 1.25, 1.45), bodyMat));
  skull.position.x = 0.62;
  const snout = enableShadow(new THREE.Mesh(getBoxGeo(1.35, 0.62, 1.05), bodyMat));
  snout.position.set(1.88, 0.08, 0);
  // Iconic Ender Dragon raised nostrils
  const nostrilL = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.22, 0.22), bodyAltMat));
  nostrilL.position.set(2.3, 0.48, 0.28);
  const nostrilR = nostrilL.clone();
  nostrilR.position.z = -0.28;

  // Glowing magenta eyes (#e879f9) with light-lavender outer pixels
  const eyeLOuter = new THREE.Mesh(getBoxGeo(0.48, 0.24, 0.08), eyeOuterMat);
  eyeLOuter.position.set(1.08, 0.24, 0.74);
  const eyeLInner = new THREE.Mesh(getBoxGeo(0.24, 0.24, 0.11), eyeInnerMat);
  eyeLInner.position.set(1.08, 0.24, 0.75);
  const eyeROuter = eyeLOuter.clone();
  eyeROuter.position.z = -0.74;
  const eyeRInner = eyeLInner.clone();
  eyeRInner.position.z = -0.75;

  // Gray ear/horn blocks
  const hornL = enableShadow(new THREE.Mesh(getBoxGeo(0.72, 0.32, 0.24), spineMat));
  hornL.position.set(0.05, 0.76, 0.46);
  const hornR = hornL.clone();
  hornR.position.z = -0.46;

  // Hinged Lower Jaw
  const jaw = new THREE.Group();
  jaw.position.set(0.85, -0.42, 0);
  const jawMesh = enableShadow(new THREE.Mesh(getBoxGeo(1.55, 0.36, 0.96), bodyAltMat));
  jawMesh.position.set(0.72, -0.1, 0);
  jaw.add(jawMesh);
  for (const sign of [-1, 1]) {
    addVoxelDetails(head, spineMat, [[0.54, 0.16, 0.22, 1.04, 0.43, sign * 0.73, 0, 0, -0.14], [0.43, 0.30, 0.20, -0.37, 0.91, sign * 0.45, 0, 0, -0.4]], true);
    addVoxelDetails(head, fangMat, [[0.18, 0.24, 0.15, 1.76, -0.31, sign * 0.38], [0.16, 0.20, 0.14, 2.15, -0.28, sign * 0.37]]);
    addVoxelDetails(jaw, fangMat, [[0.16, 0.22, 0.14, 1.1, 0.11, sign * 0.37]]);
  }
  addVoxelDetails(head, seamMat, [[0.19, 0.12, 0.71, 2.25, -0.29, 0]]);

  head.add(skull, snout, nostrilL, nostrilR, eyeLOuter, eyeLInner, eyeROuter, eyeRInner, hornL, hornR, jaw);
  neckParent.add(head);

  // Blocky Hinged Ender Dragon Wings (zero cones!)
  function buildWing(sideSign) {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.45, 0.78, sideSign * 1.1);
    const innerArm = enableShadow(new THREE.Mesh(getBoxGeo(0.55, 0.42, 3.85), bodyAltMat));
    innerArm.position.set(0.2, 0.08, sideSign * 1.9);
    shoulder.add(innerArm);
    addWingWeb(shoulder, wingMat, sideSign, 4.1, 3.82, 0.3, -0.02, [0.55, 0.68, 0.87, 1, 0.92, 0.86]);
    addVoxelDetails(shoulder, spineMat, [[0.22, 0.16, 3.95, -1.14, 0.01, sideSign * 1.65, 0, -sideSign * 0.63]], true);

    const tip = new THREE.Group();
    tip.position.set(0.2, 0.08, sideSign * 3.82);
    const outerArm = enableShadow(new THREE.Mesh(getBoxGeo(0.38, 0.3, 4.4), bodyAltMat));
    outerArm.position.set(0.08, 0, sideSign * 2.18);
    tip.add(outerArm);
    addWingWeb(tip, wingMat, sideSign, 3.7, 4.43, 0.18, -0.04, [1, 0.92, 0.78, 0.83, 0.66, 0.50, 0.29, 0.15]);
    addVoxelDetails(tip, spineMat, [[0.18, 0.14, 2.75, -1.41, -0.03, sideSign * 0.93, 0, -sideSign * 0.76], [0.15, 0.13, 2.6, -0.66, -0.035, sideSign * 2.72, 0, -sideSign * 0.42]], true);
    shoulder.add(tip);
    return { shoulder, tip };
  }

  const leftWing = buildWing(1);
  const rightWing = buildWing(-1);
  root.add(leftWing.shoulder, rightWing.shoulder);

  // Articulated 5-segment Voxel Tail with Gray Dorsal Plates
  const tail = new THREE.Group();
  tail.position.set(-2.4, 0.12, 0);
  const tailSegments = [];
  let tailParent = tail;
  for (let i = 0; i < 5; i++) {
    const s = 1.0 - i * 0.12;
    const tSeg = new THREE.Group();
    tSeg.position.set(i === 0 ? 0 : -1.05 * (s + 0.12), 0, 0);
    const tBox = enableShadow(new THREE.Mesh(getBoxGeo(1.05 * s, 0.85 * s, 0.85 * s), bodyMat));
    tBox.position.x = -0.52 * s;
    const tSpine = enableShadow(new THREE.Mesh(getBoxGeo(0.42 * s, 0.36 * s, 0.24 * s), spineMat));
    tSpine.position.set(-0.52 * s, 0.56 * s, 0);
    tSeg.add(tBox, tSpine);
    tailParent.add(tSeg);
    tailSegments.push(tSeg);
    tailParent = tSeg;
  }
  root.add(tail);

  // 4 Blocky Tucked Ender Dragon Legs
  const legs = [
    [1.35, 0.95],
    [1.35, -0.95],
    [-1.45, 0.95],
    [-1.45, -0.95],
  ].map(([lx, lz]) => {
    const joint = new THREE.Group();
    joint.position.set(lx, -0.55, lz);
    const leg = enableShadow(new THREE.Mesh(getBoxGeo(0.75, 1.1, 0.55), bodyAltMat));
    leg.position.y = -0.33;
    leg.rotation.z = 0.45;
    const claw = new THREE.Mesh(getBoxGeo(0.62, 0.24, 0.52), spineMat);
    claw.position.set(-0.35, -0.87, 0);
    addVoxelDetails(claw, fangMat, [[0.24, 0.11, 0.09, 0.33, -0.06, 0.14], [0.24, 0.11, 0.09, 0.33, -0.06, -0.14]]);
    joint.add(leg, claw);
    root.add(joint);
    return joint;
  });

  const hpBar = createHealthBar(5.4, 0.44, 0xe879f9);
  hpBar.position.set(0, 5.55, 0);
  group.add(hpBar);

  batchUnitParts(root, {});

  const mouthGlowMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mouthGlow = new THREE.Mesh(getBoxGeo(0.72, 0.58, 0.62), mouthGlowMat);
  mouthGlow.position.set(1.85, -0.26, 0);
  mouthGlow.visible = false;
  head.add(mouthGlow);

  const breathGroup = new THREE.InstancedMesh(getBoxGeo(1, 1, 1), new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  }), BOSS_BREATH_BLOCKS);
  breathGroup.position.set(2.05, -0.26, 0);
  breathGroup.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  breathGroup.frustumCulled = false;
  breathGroup.visible = false;
  head.add(breathGroup);

  return { group, root, leftWing, rightWing, head, jaw, neckSegments, tailSegments, legs, seamMat, hpBar, mouthGlow, breathGroup };
}

export function updateDragonBoss(dragonObj, simDragon, time, camera, dt = 1 / 60, newRound = false, fireGroundY = null) {
  const active = Boolean(simDragon && simDragon.alive === true && (simDragon.hp ?? 0) > 0);
  dragonObj.group.visible = active;
  if (!active) {
    dragonObj.yaw = undefined;
    if (dragonObj.breathGroup) dragonObj.breathGroup.visible = false;
    if (dragonObj.mouthGlow) dragonObj.mouthGlow.visible = false;
    return;
  }

  const wx = gameToWorldX(simDragon.x ?? 200);
  const wy = gameToWorldY(simDragon.y ?? 95);
  const wz = laneToWorldZ(simDragon.laneOffset ?? 0);
  dragonObj.group.position.set(wx, wy, wz);

  const firePhase = simDragon.firePhase ?? 'idle';
  const isWindup = firePhase === 'windup';
  const isBreathing = firePhase === 'breath';
  const swoopPhase = simDragon.swoopPhase ?? 'idle';
  const swoopTelegraph = swoopPhase === 'telegraph';
  const swoopDive = swoopPhase === 'dive';
  const swoopPullout = swoopPhase === 'pullout';
  const swoopActive = swoopPhase !== 'idle';
  const dir = (swoopActive
    ? (simDragon.swoopDir ?? simDragon.vx ?? 1)
    : firePhase !== 'idle'
      ? (simDragon.fireDir ?? simDragon.vx ?? 1)
      : (simDragon.vx ?? simDragon.dir ?? 1)) >= 0 ? 1 : -1;
  const facing = dir >= 0 ? 0 : Math.PI;
  if (newRound || dragonObj.yaw === undefined) {
    dragonObj.yaw = facing;
    dragonObj.root.rotation.z = 0;
  }
  const turn = THREE.MathUtils.euclideanModulo(facing - dragonObj.yaw + Math.PI, Math.PI * 2) - Math.PI;
  const yawSpeed = (firePhase !== 'idle' || swoopActive) ? 12 : 7;
  dragonObj.yaw += turn * (1 - Math.exp(-yawSpeed * dt));
  dragonObj.root.rotation.y = dragonObj.yaw;
  dragonObj.root.rotation.x = -turn * 0.16;

  const targetWx = gameToWorldX(simDragon.fireX ?? simDragon.x ?? 200);
  const targetWy = Number.isFinite(fireGroundY) ? fireGroundY : gameToWorldY(simDragon.fireY ?? 240);
  const targetWz = laneToWorldZ(simDragon.fireLane ?? 0);
  const aimPitch = -THREE.MathUtils.clamp(
    Math.atan2(Math.max(2, wy - targetWy), Math.max(4, Math.abs(targetWx - wx))),
    0.18,
    0.85,
  );

  const diving = simDragon.grabPhase === 'dive';
  const carrying = simDragon.grabPhase === 'carry';
  const pitch = swoopDive
    ? -0.58
    : swoopPullout
      ? 0.46
      : swoopTelegraph
        ? 0.26
        : diving
          ? -0.36
          : carrying
            ? 0.19
            : isBreathing
              ? aimPitch * 0.42
              : isWindup
                ? 0.08
                : 0;
  dragonObj.root.rotation.z += (pitch - dragonObj.root.rotation.z) * (1 - Math.exp(-(swoopActive ? 10 : 6) * dt));
  dragonObj.root.position.y = swoopDive ? 0 : Math.sin(time * 5.2 - 0.7) * 0.22;

  let flap;
  let tipFlap;
  let wingSweep = 0;
  if (swoopTelegraph) {
    flap = 0.72 + Math.sin(time * 8) * 0.14;
    tipFlap = 0.35;
    wingSweep = -0.15;
  } else if (swoopDive) {
    flap = 0.22 + Math.sin(time * 16) * 0.10;
    tipFlap = -0.25;
    wingSweep = -0.58;
  } else if (swoopPullout) {
    flap = Math.sin(time * 12) * 0.78;
    tipFlap = Math.sin(time * 12 - 0.85) * 0.52;
    wingSweep = -0.05;
  } else {
    flap = Math.sin(time * 5.2) * 0.55;
    tipFlap = Math.sin(time * 5.2 - 0.85) * 0.42;
  }
  const wingBlend = 1 - Math.exp(-Math.max(0, dt) * 12);
  dragonObj.leftWing.shoulder.rotation.x = flap;
  dragonObj.leftWing.tip.rotation.x = tipFlap;
  dragonObj.rightWing.shoulder.rotation.x = -flap;
  dragonObj.rightWing.tip.rotation.x = -tipFlap;
  dragonObj.leftWing.shoulder.rotation.y += (wingSweep - dragonObj.leftWing.shoulder.rotation.y) * wingBlend;
  dragonObj.rightWing.shoulder.rotation.y = -dragonObj.leftWing.shoulder.rotation.y;

  const fireDuration = simDragon.fireDuration || 0.95;
  const breathElapsed = isBreathing
    ? THREE.MathUtils.clamp(fireDuration - (simDragon.firePhaseTimer ?? 0), 0, fireDuration)
    : 0;
  const charge = isWindup
    ? smoothStep(1 - (simDragon.firePhaseTimer ?? 0) / 0.42)
    : 0;
  const release = isBreathing
    ? smoothStep(breathElapsed / 0.08) * (1 - smoothStep((breathElapsed - (fireDuration - 0.14)) / 0.14))
    : 0;
  const breathRecoil = isBreathing ? Math.sin(time * 28) * 0.025 : 0;

  dragonObj.head.rotation.z = swoopTelegraph
    ? 0.28
    : swoopDive
      ? -0.22
      : swoopPullout
        ? 0.18
        : isBreathing
          ? aimPitch * 0.4 + breathRecoil
          : charge * 0.24;
  dragonObj.jaw.rotation.z = swoopTelegraph
    ? -0.56
    : swoopDive
      ? -0.48
      : swoopPullout
        ? -0.34
        : -0.06 - charge * 0.62 - release * 0.56;
  dragonObj.seamMat.emissiveIntensity = swoopTelegraph
    ? 2.2 + 0.5 * Math.sin(time * 18)
    : swoopDive
      ? 3.0
      : swoopPullout
        ? 1.9
        : 0.4 + charge * 1.5 + release * 2.2 + (simDragon.hurtFlash ?? 0) * 3;
  for (let i = 0; i < dragonObj.legs.length; i++) {
    dragonObj.legs[i].rotation.z = (swoopDive ? -0.52 : carrying ? -0.42 : diving ? -0.2 : 0.14) +
      Math.sin(time * 5.2 - i * 0.45) * 0.10 - release * 0.32;
  }

  // Undulate articulated voxel neck & tail segments
  if (dragonObj.neckSegments) {
    dragonObj.neckSegments.forEach((seg, i) => {
      seg.rotation.z = Math.sin(time * 3.0 - i * 0.6) * 0.07 +
        (swoopDive ? -0.08 : swoopTelegraph ? 0.12 : swoopPullout ? 0.08 :
          isBreathing ? aimPitch * 0.14 + breathRecoil * 0.4 : charge * 0.10);
    });
  }
  if (dragonObj.tailSegments) {
    dragonObj.tailSegments.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * 3.8 - i * 0.55) * 0.14;
      seg.rotation.z = Math.cos(time * 2.6 - i * 0.5) * 0.05;
    });
  }

  // Throat/mouth glow during windup & breath
  const breathElem = simDragon.fireElement || 'fire';
  const palette = BOSS_BREATH_PALETTES[breathElem] || bossFirePalette;
  const mouthGlow = dragonObj.mouthGlow;
  if (mouthGlow) {
    const showGlow = isWindup || isBreathing;
    mouthGlow.visible = showGlow;
    if (showGlow) {
      const pulse = isBreathing
        ? 0.92 + Math.sin(time * 32) * 0.18
        : 0.45 + charge * 0.65 + Math.sin(time * 18) * 0.08 * charge;
      mouthGlow.scale.setScalar(pulse);
      if (isWindup) {
        mouthGlow.material.color.lerpColors(palette[2], palette[1], charge);
        mouthGlow.material.opacity = 0.5 + charge * 0.45;
      } else {
        mouthGlow.material.color.copy(palette[0]);
        mouthGlow.material.opacity = 0.72 + release * 0.25;
      }
    }
  }

  // Continuous 3D voxel breath stream anchored directly inside dragon's mouth
  const breath = dragonObj.breathGroup;
  if (breath) {
    breath.visible = isBreathing;
    if (isBreathing) {
      dragonObj.group.updateMatrixWorld(true);
      breathTarget.set(targetWx, targetWy + 0.35, targetWz);
      breath.parent.worldToLocal(breathTarget).sub(breath.position);
      const length = breathTarget.length();
      if (length > 0.001) breath.quaternion.setFromUnitVectors(forwardAxis, breathTarget.normalize());

      const travelTime = THREE.MathUtils.clamp(length / 58, 0.12, 0.22);
      const streamCutoff = Math.max(0.05, fireDuration - travelTime * 0.85);
      const isIce = breathElem === 'ice';
      const isPoison = breathElem === 'poison';
      const isThunder = breathElem === 'thunder';
      const thunderTick = isThunder ? Math.floor(time * 28) * 3.1 : 0;
      let visibleBlocks = 0;
      for (let i = 0; i < BOSS_BREATH_BLOCKS; i++) {
        const phase = ((breathElapsed / travelTime) - (i / BOSS_BREATH_BLOCKS));
        const emitAge = breathElapsed - (i / BOSS_BREATH_BLOCKS) * travelTime;
        if (emitAge < 0) continue;
        const cycle = Math.floor(phase);
        const emittedAt = cycle * travelTime + (i / BOSS_BREATH_BLOCKS) * travelTime;
        if (emittedAt > streamCutoff) continue;
        const p = phase - cycle;
        if (p <= 0 || p >= 1) continue;

        const core = i % 3 !== 2;
        const angle = i * 2.39996 + time * 14 + p * 3.4;
        let coneSpread = (0.14 + p * p * (1.25 + length * 0.05)) * (core ? 0.38 : 1.0);
        if (isPoison) coneSpread *= 1.12;
        const fade = smoothStep(p / 0.08) * (1 - smoothStep((p - 0.8) / 0.2));
        let baseSize = (0.28 + p * 0.58) * fade * (core ? 0.95 : 0.72);
        let stretch = (0.55 + length * (core ? 0.065 : 0.038)) * fade;
        let offY = Math.sin(angle) * coneSpread;
        let offZ = Math.cos(angle) * coneSpread;
        if (isIce) {
          stretch *= 1.25;
          baseSize *= 0.82;
        } else if (isPoison) {
          baseSize *= 1.15;
        } else if (isThunder) {
          stretch *= 1.45;
          baseSize *= 0.62;
          const jitter = Math.sin(i * 7.3 + thunderTick);
          const jitter2 = Math.cos(i * 5.1 + thunderTick * 1.3);
          offY = jitter * (0.35 + p * 0.95) * (core ? 0.55 : 1.15);
          offZ = jitter2 * (0.35 + p * 0.95) * (core ? 0.55 : 1.15);
        }
        breathTransform.position.set(p * length, offY, offZ);
        breathTransform.rotation.set(angle, p * 0.32, -p * 0.24);
        breathTransform.scale.set(stretch, baseSize, baseSize);
        breathTransform.updateMatrix();
        breath.setMatrixAt(visibleBlocks, breathTransform.matrix);
        const colorIdx = core
          ? Math.min(2, Math.floor(p * 3))
          : Math.min(4, 2 + Math.floor(p * 3));
        breath.setColorAt(visibleBlocks++, palette[colorIdx]);
      }
      breath.count = visibleBlocks;
      breath.instanceMatrix.needsUpdate = true;
      if (breath.instanceColor) breath.instanceColor.needsUpdate = true;
    }
  }

  const maxHp = simDragon.maxHp || 180;
  setHealthBarRatio(dragonObj.hpBar, (simDragon.hp ?? maxHp) / maxHp, camera);
}


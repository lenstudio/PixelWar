import * as THREE from 'three';
import { setHealthBarRatio } from './palette-textures.js';
import { CASTLE_MAX_HP, Posture } from '../constants.js';
import { } from './voxel-primitives.js';
import {
  CASTLE_STAGE_THRESHOLDS,
  spawnCastleDebris,
  poseCastleCommander,
} from './castle-base.js';

export function updateCastle(castleObj, hp, time, wind = 0, dt = 0.016, maxHp = CASTLE_MAX_HP, newRound = false,
  { posture = Posture.Guard, rallying = false, battleTime = time } = {}) {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const ratio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
  const {
    structureRoot,
    bannerGeo,
    bannerBasePos,
    faceDir,
    w,
    h,
    keepH,
    towers,
    frontCrenels,
    backCrenels,
    frontFlagGroups,
    braziers,
    citadel,
    citadelBody,
    citadelRoof,
    flagpoleGroup,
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
    rubbleBlocks,
    debrisPool,
    ruinSmoke,
    flashMats,
    stageTriggered,
  } = castleObj;

  // --- Clean Round Reset when HP increases (e.g. new round starts) ---
  if (newRound || hp > castleObj.prevHp + 0.5) {
    if (newRound) castleObj.prevHp = hp;
    castleObj.collapseProgress = 0;
    castleObj.hitFlash = 0;
    castleObj.shakeTimer = 0;
    castleObj.shakeIntensity = 0;
    structureRoot.position.set(0, 0, 0);
    structureRoot.rotation.set(0, 0, 0);
    citadel.position.set(0, 0, 0);
    citadel.rotation.set(0, 0, 0);
    castleObj.battlementGroup.position.set(0, 0, 0);
    castleObj.battlementGroup.rotation.set(0, 0, 0);

    keepLower.visible = true;
    keepMid.visible = true;
    keepUpper.visible = true;
    belt.visible = true;
    gateArchTop.visible = true;
    gateDoor.visible = true;
    portcullisGroup.visible = true;
    citadelBody.visible = !castleObj._hideDefaultCitadel;
    citadelRoof.visible = !castleObj._hideDefaultCitadel;
    if (citadel) citadel.visible = !castleObj._hideDefaultCitadel;
    castleObj.citadelVisibleByStage = true;
    castleObj.citadelBodyVisibleByStage = true;
    castleObj.citadelRoofVisibleByStage = true;
    flagpoleGroup.visible = true;
    ruinCore.visible = false;

    frontCrenels.forEach((c) => {
      c.userData.stageVisible = true;
      c.visible = !castleObj._hideCrenels;
    });
    backCrenels.forEach((c) => {
      c.userData.stageVisible = true;
      c.visible = !castleObj._hideCrenels;
    });
    frontFlagGroups.forEach((fg) => {
      fg.visible = true;
    });
    braziers.forEach((b) => {
      b.group.visible = true;
    });
    towers.forEach((t) => {
      t.group.rotation.set(0, 0, 0);
      t.group.position.y = 0;
      t.lowerShaft.visible = true;
      t.upperGroup.visible = true;
      t.collarGroup.visible = true;
      t.roofVisibleByStage = true;
      t.roofGroup.visible = !castleObj._hideDefaultRoofs;
      if (t.roof) t.roof.visible = !castleObj._hideDefaultRoofs;
    });
    for (let i = 0; i < stageTriggered.length; i++) {
      stageTriggered[i] = ratio <= CASTLE_STAGE_THRESHOLDS[i];
    }
    for (let i = 0; i < debrisPool.length; i++) {
      debrisPool[i].active = false;
      debrisPool[i].mesh.visible = false;
    }
    for (let i = 0; i < ruinSmoke.length; i++) {
      ruinSmoke[i].mesh.visible = false;
    }
    for (let i = 0; i < flashMats.length; i++) {
      flashMats[i].emissive.setHex(0x000000);
      flashMats[i].emissiveIntensity = 0;
    }
  }

  // --- Hit Detection: Shake, Flash & Impact Debris Burst ---
  const damageTaken = castleObj.prevHp - hp;
  if (damageTaken > 0.25) {
    castleObj.hitFlash = Math.min(0.32, 0.16 + damageTaken * 0.012);
    castleObj.shakeTimer = Math.min(0.36, 0.16 + damageTaken * 0.01);
    castleObj.shakeIntensity = Math.min(0.55, 0.14 + damageTaken * 0.018);

    // Burst voxel masonry fragments from castle front face
    const hitCount = Math.min(18, Math.max(4, Math.round(damageTaken * 0.65)));
    const hitImpulse = 0.85 + Math.min(0.8, damageTaken * 0.025);
    const burstY = 2.5 + Math.random() * Math.max(2.5, keepH * Math.max(0.3, ratio));
    spawnCastleDebris(
      castleObj,
      hitCount,
      faceDir * (w * 0.52),
      burstY,
      (Math.random() - 0.5) * 4.2,
      2.6,
      3.4,
      hitImpulse,
      ['stone', 'cobble', 'cracked', 'oak']
    );
  }
  castleObj.prevHp = hp;
  castleObj.lastHp = hp;

  // --- Progressive Structural Crumbling Stages (85%, 70%, 55%, 40%, 25%, 10%, 0%) ---
  // Stage 0 (< 85%): outer front merlons & top torch snap off
  if (ratio <= 0.85 && !stageTriggered[0]) {
    stageTriggered[0] = true;
    spawnCastleDebris(castleObj, 10, faceDir * (w * 0.45), keepH + 0.8, 0, 1.4, 7.2, 1.05, [
      'stone',
      'cobble',
      'cracked',
    ]);
  }
  // Stage 1 (< 70%): front corner tower wool roofs & center merlon break away
  if (ratio <= 0.7 && !stageTriggered[1]) {
    stageTriggered[1] = true;
    spawnCastleDebris(castleObj, 14, faceDir * (w * 0.42), towers[0].th + 2.0, -3.8, 2.2, 2.6, 1.25, [
      'wool',
      'wool',
      'stone',
      'cobble',
    ]);
    spawnCastleDebris(castleObj, 14, faceDir * (w * 0.42), towers[1].th + 2.0, 3.8, 2.2, 2.6, 1.25, [
      'wool',
      'wool',
      'stone',
      'cobble',
    ]);
  }
  // Stage 2 (< 55%): gatehouse lintel, portcullis, front banners & remaining front merlons crumble
  if (ratio <= 0.55 && !stageTriggered[2]) {
    stageTriggered[2] = true;
    spawnCastleDebris(castleObj, 16, faceDir * (w * 0.5), 4.4, 0, 3.2, 4.2, 1.2, [
      'cobble',
      'stone',
      'oak',
      'wool',
    ]);
  }
  // Stage 3 (< 40%): keep upper tier, front tower upper shafts & rear tower roofs collapse
  if (ratio <= 0.4 && !stageTriggered[3]) {
    stageTriggered[3] = true;
    spawnCastleDebris(castleObj, 22, faceDir * (w * 0.25), keepH * 0.88, 0, 3.4, 7.5, 1.35, [
      'stone',
      'cobble',
      'cracked',
      'wool',
    ]);
  }
  // Stage 4 (< 25%): central citadel roof, flagpole, gate door & rear merlons collapse
  if (ratio <= 0.25 && !stageTriggered[4]) {
    stageTriggered[4] = true;
    spawnCastleDebris(castleObj, 24, -faceDir * 0.6, keepH + 4.5, 0, 3.6, 5.5, 1.45, [
      'wool',
      'wool',
      'oak',
      'stone',
      'cracked',
    ]);
  }
  // Stage 5 (< 10%): citadel body, keep mid tier & rear tower upper shafts break away
  if (ratio <= 0.1 && !stageTriggered[5]) {
    stageTriggered[5] = true;
    spawnCastleDebris(castleObj, 26, 0, keepH * 0.65, 0, 3.8, 8.0, 1.5, [
      'stone',
      'cobble',
      'cracked',
    ]);
  }
  // Stage 6 (<= 0%): full collapse wave!
  if (hp <= 0 && !stageTriggered[6]) {
    stageTriggered[6] = true;
    castleObj.shakeTimer = 0.65;
    castleObj.shakeIntensity = 0.65;
    spawnCastleDebris(castleObj, 36, faceDir * 0.8, 4.5, 0, 4.8, 9.0, 1.75, [
      'stone',
      'cobble',
      'cracked',
      'oak',
      'wool',
    ]);
  }

  // Apply deterministic structural visibility for current HP ratio
  frontCrenels[0].userData.stageVisible = ratio > 0.85;
  frontCrenels[4].userData.stageVisible = ratio > 0.85;
  frontCrenels[0].visible = !castleObj._hideCrenels && ratio > 0.85;
  frontCrenels[4].visible = !castleObj._hideCrenels && ratio > 0.85;
  braziers[0].group.visible = ratio > 0.85;

  frontCrenels[2].userData.stageVisible = ratio > 0.7;
  frontCrenels[2].visible = !castleObj._hideCrenels && ratio > 0.7;
  towers[0].roofVisibleByStage = ratio > 0.7;
  towers[1].roofVisibleByStage = ratio > 0.7;
  towers[0].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[0].roofVisibleByStage;
  towers[1].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[1].roofVisibleByStage;
  if (towers[0].roof) towers[0].roof.visible = towers[0].roofGroup.visible;
  if (towers[1].roof) towers[1].roof.visible = towers[1].roofGroup.visible;

  frontCrenels[1].userData.stageVisible = ratio > 0.55;
  frontCrenels[3].userData.stageVisible = ratio > 0.55;
  frontCrenels[1].visible = !castleObj._hideCrenels && ratio > 0.55;
  frontCrenels[3].visible = !castleObj._hideCrenels && ratio > 0.55;
  braziers[1].group.visible = ratio > 0.55;
  gateArchTop.visible = ratio > 0.55;
  portcullisGroup.visible = ratio > 0.55;
  frontFlagGroups[0].visible = ratio > 0.55;
  frontFlagGroups[1].visible = ratio > 0.55;

  keepUpper.visible = ratio > 0.4;
  castleObj.commandDeck.visible = keepUpper.visible;
  if (castleObj.commandDeck.visible && castleObj.commander.unit.visible) {
    poseCastleCommander(castleObj.commander, faceDir, battleTime, posture, rallying, wind);
  }
  towers[0].collarGroup.visible = ratio > 0.4;
  towers[1].collarGroup.visible = ratio > 0.4;
  towers[0].upperGroup.visible = ratio > 0.4;
  towers[1].upperGroup.visible = ratio > 0.4;
  towers[2].roofVisibleByStage = ratio > 0.4;
  towers[3].roofVisibleByStage = ratio > 0.4;
  towers[2].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[2].roofVisibleByStage;
  towers[3].roofGroup.visible = !castleObj._hideDefaultRoofs && towers[3].roofVisibleByStage;
  if (towers[2].roof) towers[2].roof.visible = towers[2].roofGroup.visible;
  if (towers[3].roof) towers[3].roof.visible = towers[3].roofGroup.visible;
  ruinCore.visible = ratio <= 0.4;

  castleObj.citadelRoofVisibleByStage = ratio > 0.25;
  citadelRoof.visible = !castleObj._hideDefaultCitadel && castleObj.citadelRoofVisibleByStage;
  flagpoleGroup.visible = ratio > 0.25;
  gateDoor.visible = ratio > 0.55;
  gateBreach.visible = ratio <= 0.55 && hp > 0;
  braziers[2].group.visible = ratio > 0.25;
  braziers[3].group.visible = ratio > 0.25;
  backCrenels.forEach((c) => {
    c.userData.stageVisible = ratio > 0.25;
    c.visible = !castleObj._hideCrenels && ratio > 0.25;
  });
  towers[2].collarGroup.visible = ratio > 0.25;
  towers[3].collarGroup.visible = ratio > 0.25;

  castleObj.citadelBodyVisibleByStage = ratio > 0.1;
  citadelBody.visible = !castleObj._hideDefaultCitadel && castleObj.citadelBodyVisibleByStage;
  keepMid.visible = ratio > 0.1;
  belt.visible = ratio > 0.1;
  towers[2].upperGroup.visible = ratio > 0.1;
  towers[3].upperGroup.visible = ratio > 0.1;

  // Cracked stone-brick patches & growing cobblestone rubble pile
  scorches[0].visible = ratio <= 0.85;
  scorches[1].visible = ratio <= 0.7;
  scorches[2].visible = ratio <= 0.55;
  scorches[3].visible = ratio <= 0.4;
  scorches[4].visible = ratio <= 0.25;

  const visibleRubbleCount =
    hp <= 0
      ? rubbleBlocks.length
      : Math.min(rubbleBlocks.length, Math.floor((1 - ratio) * (rubbleBlocks.length + 2)));
  for (let i = 0; i < rubbleBlocks.length; i++) {
    rubbleBlocks[i].visible = i < visibleRubbleCount;
  }

  // Slight structural tilt on surviving towers at low HP
  towers[0].group.rotation.z = ratio < 0.35 ? -faceDir * 0.08 : 0;
  towers[1].group.rotation.z = ratio < 0.25 ? faceDir * 0.1 : 0;
  towers[2].group.rotation.z = ratio < 0.18 ? -faceDir * 0.07 : 0;
  towers[3].group.rotation.z = ratio < 0.15 ? faceDir * 0.09 : 0;

  // --- Full Collapse Sink & Tilt when Destroyed (hp <= 0) ---
  if (hp <= 0) {
    castleObj.collapseProgress = Math.min(1, castleObj.collapseProgress + safeDt * 0.92);
  }
  const cp = castleObj.collapseProgress;
  const collapseEase = cp * cp;

  // --- Hit Shake & Masonry Flash Decay ---
  let sx = 0;
  let sy = 0;
  let sz = 0;
  if (castleObj.shakeTimer > 0) {
    castleObj.shakeTimer = Math.max(0, castleObj.shakeTimer - safeDt);
    const amp = castleObj.shakeIntensity * (castleObj.shakeTimer / 0.28);
    sx = (Math.random() - 0.5) * amp * 1.4 - faceDir * amp * 0.45;
    sy = (Math.random() - 0.5) * amp * 0.6;
    sz = (Math.random() - 0.5) * amp * 1.2;
  }
  structureRoot.position.set(sx, sy - collapseEase * 2.55, sz);
  const cat = castleObj.cat;
  const startled = Math.min(1, castleObj.hitFlash * 7);
  cat.scale.y = 1 + 0.035 * Math.sin(time * 3) - startled * 0.63;
  cat.rotation.y = faceDir * 0.5 + Math.sin(time * 1.55) * 0.48;
  cat.position.z = 1.31 - startled * 0.65;
  structureRoot.rotation.set(collapseEase * 0.06, 0, -faceDir * collapseEase * 0.14);

  if (castleObj.hitFlash > 0) {
    castleObj.hitFlash = Math.max(0, castleObj.hitFlash - safeDt);
    const fAmt = Math.min(1, castleObj.hitFlash * 4.0);
    for (let i = 0; i < flashMats.length; i++) {
      flashMats[i].emissive.setHex(0xdc2626);
      flashMats[i].emissiveIntensity = fAmt * 0.42;
    }
  } else {
    for (let i = 0; i < flashMats.length; i++) {
      if (flashMats[i].emissiveIntensity > 0) {
        flashMats[i].emissive.setHex(0x000000);
        flashMats[i].emissiveIntensity = 0;
      }
    }
  }

  // --- Update Pooled Voxel Debris Physics ---
  for (let i = 0; i < debrisPool.length; i++) {
    const p = debrisPool[i];
    if (!p.active) continue;
    p.age += safeDt;
    if (p.age >= p.maxLife) {
      p.active = false;
      p.mesh.visible = false;
      continue;
    }
    p.vy -= 26.0 * safeDt;
    p.mesh.position.x += p.vx * safeDt;
    p.mesh.position.y += p.vy * safeDt;
    p.mesh.position.z += p.vz * safeDt;

    const floorY = p.size * 0.5;
    if (p.mesh.position.y < floorY) {
      p.mesh.position.y = floorY;
      if (p.bounces < 2 && Math.abs(p.vy) > 1.8) {
        p.vy = -p.vy * 0.34;
        p.vx *= 0.62;
        p.vz *= 0.62;
        p.rx *= 0.5;
        p.ry *= 0.5;
        p.rz *= 0.5;
        p.bounces++;
      } else {
        p.vy = 0;
        p.vx *= 0.82;
        p.vz *= 0.82;
        p.rx *= 0.75;
        p.ry *= 0.75;
        p.rz *= 0.75;
      }
    }

    p.mesh.rotation.x += p.rx * safeDt;
    p.mesh.rotation.y += p.ry * safeDt;
    p.mesh.rotation.z += p.rz * safeDt;

    // Shrink cleanly in final 28% of lifetime
    const remain = 1 - p.age / p.maxLife;
    if (remain < 0.28) {
      p.mesh.scale.setScalar(Math.max(0.01, p.size * (remain / 0.28)));
    }
  }

  // Fires flicker as the breach grows. Sparse flames remain among the ruins.
  for (let i = 0; i < breachFlames.length; i++) {
    const flame = breachFlames[i];
    flame.visible = ratio <= 0.4 && (ratio <= 0.25 || i % 2 === 0);
    if (flame.visible) {
      const flicker = Math.sin(time * 14 + i * 2.3);
      flame.scale.set(0.86 + flicker * 0.1, 0.9 + Math.abs(flicker) * 0.6, 0.86 + flicker * 0.1);
      flame.rotation.y = Math.floor(time * 6 + i) * Math.PI / 2;
    }
  }

  // --- Rising Voxel Smoke from Ruined / Heavily Damaged Castle ---
  const showSmoke = ratio <= 0.25;
  for (let i = 0; i < ruinSmoke.length; i++) {
    const s = ruinSmoke[i];
    s.mesh.visible = showSmoke;
    if (!showSmoke) continue;
    const cycle = ((time * 0.45 + s.phase) % 1 + 1) % 1;
    s.mesh.position.set(
      s.ox + wind * cycle * 0.16,
      1.6 + cycle * 6.8,
      s.oz + Math.sin(time * 1.4 + i) * 0.4
    );
    const sc = (0.45 + cycle * 0.85) * (1 - cycle * 0.7);
    s.mesh.scale.setScalar(Math.max(0.05, sc));
    s.mesh.rotation.y = time * 0.6 + i;
  }

  // --- Banner Wave & Torch Flicker ---
  if (flagpoleGroup.visible) {
    const posAttr = bannerGeo.attributes.position;
    const windStrength = 0.26 + Math.min(1.0, Math.abs(wind) * 0.08);
    const waveSpeed = 4.2 + Math.abs(wind) * 0.5;
    for (let i = 0; i < posAttr.count; i++) {
      const bx = bannerBasePos[i * 3];
      const by = bannerBasePos[i * 3 + 1];
      const bz = bannerBasePos[i * 3 + 2];
      const dist = Math.abs(bx) / 3.8;
      const wave = Math.sin(time * waveSpeed - dist * 4.5) * windStrength * dist;
      posAttr.setZ(i, bz + wave);
      posAttr.setY(i, by - (1 - ratio) * dist * 0.45);
    }
    posAttr.needsUpdate = true;
  }

  castleObj.frontFlags.forEach((f, idx) => {
    if (frontFlagGroups[idx].visible) {
      f.rotation.z = Math.sin(time * 4.6 + idx * 1.4) * 0.12;
    }
  });

  if (braziers) {
    braziers.forEach((b, idx) => {
      if (!b.group.visible) return;
      const f = 0.86 + Math.sin(time * 16 + idx * 2.1) * 0.2;
      b.outerFlame.scale.set(f, 0.85 + Math.cos(time * 19 + idx) * 0.26, f);
      b.innerFlame.scale.set(f * 0.9, 0.9 + Math.sin(time * 23 + idx) * 0.22, f * 0.9);
    });
  }

  if (ratio < 0.3) {
    castleObj.windowMat.emissiveIntensity = 0.3 + Math.abs(Math.sin(time * 9)) * 0.8;
  } else {
    castleObj.windowMat.emissiveIntensity = 0.75 + castleObj.hitFlash * 4.0;
  }
}


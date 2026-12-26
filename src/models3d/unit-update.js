import * as THREE from 'three';
import { setHealthBarRatio } from './palette-textures.js';
import {
  FRONT_STANDS,
  Role,
  MagicElement,
  MAGIC_ELEMENT_META,
  FlightPhase,
  Posture,
  gameToWorldX,
  gameToWorldY,
  laneToWorldZ,
} from '../constants.js';
import {
  getBasicMat,
  smoothStep,
  impactPose,
  } from './voxel-primitives.js';
import { DRAGON_BREATH_BLOCKS } from './units-special.js';

const TROT_OFFSETS = [0, Math.PI, Math.PI, 0];
const GALLOP_OFFSETS = [0, 0.75, 2.8, 3.55];
const breathTransform = new THREE.Object3D();
const breathTarget = new THREE.Vector3();
const breathPalette = [0xfff3d2, 0xf9b0ff, 0xd85bfa, 0x852fcd].map((color) => new THREE.Color(color));
const forwardAxis = new THREE.Vector3(1, 0, 0);
const throwPivotOffset = new THREE.Vector3();
const TROLL_LANDING_TIME = 0.32;
const RANK_SCALE_BY_LV = [1, 1.0, 1.24, 1.52];
const DRAGON_RANK_SCALE_BY_LV = [1, 1.0, 1.18, 1.38];

function getUnitRankScale(role, lv) {
  const table = role === Role.DragonRider ? DRAGON_RANK_SCALE_BY_LV : RANK_SCALE_BY_LV;
  return table[lv] ?? 1.0;
}

export function updateUnit(uObj, simUnit, worldPos, time, dt, camera, slopeAngle = 0) {
  const { group, parts, role, side, hpBar, flashMeshes } = uObj;
  const wx = worldPos.x;
  const wy = worldPos.y;
  const wz = worldPos.z;

  group.position.set(wx, wy, wz);
  const groundY = worldPos.groundY ?? wy;
  const altitude = Math.max(0, wy - groundY);
  const sSize = parts.shadowSize ?? 1.25;
  const altScale = 1 / (1 + altitude * 0.04);
  parts.shadowDisc.position.y = groundY - wy + 0.034;
  parts.shadowDisc.scale.set((role === Role.Cavalry ? 1.3 : 1) * sSize * altScale, sSize * 0.72 * altScale, 1);

  const spectating = simUnit.spectating;
  const attackingFromOutside = spectating && (simUnit.drawing || simUnit.attackFlash > 0);
  const toss = simUnit.tornado?.standThrow;
  const trollStandThrow = toss?.active && toss.fromTroll;
  const facing = trollStandThrow ? Math.atan2(laneToWorldZ(toss.startLane) - FRONT_STANDS.z,
    gameToWorldX(toss.standX) - gameToWorldX(toss.startX)) : attackingFromOutside
    ? Math.atan2(wz - laneToWorldZ(simUnit.effectLaneOffset), gameToWorldX(simUnit.effectX) - wx)
    : spectating ? Math.atan2(wz, -wx) : (simUnit.facing ?? (side === 0 ? 1 : -1)) >= 0 ? 0 : Math.PI;
  const alive = simUnit.alive !== false && (simUnit.hp ?? 1) > 0;

  if (!alive) {
    // Keep the fallen silhouette on screen briefly before it shrinks away.
    uObj.deathProgress = Math.min(1, uObj.deathProgress + dt * 1.85);
    const p = uObj.deathProgress;
    const falling = smoothStep(p / 0.62);
    parts.bodyRoot.rotation.x = falling * (side === 0 ? 1.44 : -1.44);
    parts.bodyRoot.rotation.z = falling * -0.32;
    parts.bodyRoot.position.x = 0;
    parts.bodyRoot.position.z = 0;
    parts.bodyRoot.position.y = role === Role.DragonRider ? -2.4 * falling : 0.24 * falling - 0.28 * p;
    const baseDeathScale = uObj._rankScale ?? 1;
    const fadeScale = Math.max(0.01, baseDeathScale * (1 - smoothStep((p - 0.48) / 0.52)));
    parts.bodyRoot.scale.setScalar(fadeScale);
    parts.shadowDisc.scale.multiplyScalar(fadeScale);
    hpBar.visible = false;
    if (parts.wardGroup) parts.wardGroup.visible = false;
    if (parts.healCross) parts.healCross.visible = false;
    if (parts.breathGroup) parts.breathGroup.visible = false;
    parts.burnFlame.visible = false;
    if (parts.iceBlock) parts.iceBlock.visible = false;
    if (parts.poisonBubbles) parts.poisonBubbles.visible = false;
    if (parts.slowShackles) parts.slowShackles.visible = false;
    if (parts.earthDebris) parts.earthDebris.visible = false;
    if (parts.atkAura) parts.atkAura.visible = false;
    if (parts.rankBadge) parts.rankBadge.visible = false;
    if (parts.rankLv2Group) parts.rankLv2Group.visible = false;
    if (parts.rankLv3Group) parts.rankLv3Group.visible = false;
    if (parts.rankRing) parts.rankRing.visible = false;
    uObj._rankRingLv = 0;
    return;
  }

  // Alive reset
  uObj.deathProgress = 0;
  uObj.deathSoulSpawned = false;
  const rLv = (!uObj.isTroll && !simUnit.isCraftsman && !simUnit.isAmbush && (simUnit.garrisonSlot ?? -1) < 0)
    ? Math.max(1, Math.min(3, simUnit.roleLevel ?? 1))
    : 1;
  const rankScale = getUnitRankScale(role, rLv);
  uObj._rankScale = rankScale;
  parts.bodyRoot.scale.setScalar(rankScale);
  parts.shadowDisc.scale.multiplyScalar(rankScale);
  if (parts.teamRing) parts.teamRing.scale.set(rankScale, 1, rankScale);
  if (parts.rankRing) parts.rankRing.scale.set(rankScale, 1, rankScale);
  if (parts.slowShackles) parts.slowShackles.scale.setScalar(rankScale);
  if (parts.iceBlock && parts.baseIceScale) {
    parts.iceBlock.scale.set(
      parts.baseIceScale.x * rankScale,
      parts.baseIceScale.y * rankScale,
      parts.baseIceScale.z * rankScale,
    );
  }
  const baseHpBarY = parts.baseHpBarY ?? hpBar.position.y;
  hpBar.position.y = baseHpBarY * rankScale;
  const rankBadgeScale = 1 + (rankScale - 1) * 0.45;
  if (parts.rankBadge) {
    parts.rankBadge.position.y = hpBar.position.y - 0.45 * rankBadgeScale;
    parts.rankBadge.scale.setScalar(rankBadgeScale);
  }
  const justSpawned = uObj.prevX === null;
  const blend = 1 - Math.exp(-Math.max(0, dt) * 12);
  if (justSpawned) {
    uObj._moveBlend = 0;
    uObj._gaitPhase = uObj.animPhase;
    uObj._wasDrawing = false;
    uObj._drawProgress = 0;
    uObj._bowRecoil = 0;
    uObj._facingYaw = facing;
    uObj._wingPhase = uObj.animPhase;
    uObj._castPhase = uObj.animPhase;
    uObj._castBlend = 0;
    uObj._pitch = 0;
    uObj._trollAirborne = false;
    uObj._trollLanding = 0;
    uObj._rankRingLv = 0;
  }
  const turn = THREE.MathUtils.euclideanModulo(facing - uObj._facingYaw + Math.PI, Math.PI * 2) - Math.PI;
  uObj._facingYaw += turn * blend;

  const clampedSlope = Math.max(-0.35, Math.min(0.35, slopeAngle));
  const slopePitch = role === Role.DragonRider ? 0 : role === Role.Cavalry ? clampedSlope : clampedSlope * 0.35;
  const windborne = (simUnit.tornado?.lift ?? 0) > 0;
  const trollBlast = simUnit.blastLiftTimer > 0 && (simUnit.thrownToCastle || simUnit.trollRamLift);
  const tumbling = !uObj.isTroll && role !== Role.DragonRider && (trollStandThrow || trollBlast);
  const throwProgress = trollStandThrow ? toss.standBlend : trollBlast
    ? THREE.MathUtils.clamp(1 - simUnit.blastLiftTimer / (simUnit.blastLiftDuration || 0.42), 0, 1) : 0;
  uObj._trollLanding = uObj._trollAirborne && !tumbling && !windborne ? TROLL_LANDING_TIME :
    Math.max(0, uObj._trollLanding - dt);
  uObj._trollAirborne = tumbling;
  const landing = uObj._trollLanding / TROLL_LANDING_TIME;
  const bracing = landing > 0 ? Math.sin(Math.PI * landing) * landing : 0;
  const tuck = Math.sin(Math.PI * throwProgress);
  const airbornePose = Math.min(1, tuck + bracing);
  const body = parts.bodyRoot;
  if (simUnit.tornado?.dragonHeld) {
    body.rotation.set(Math.sin(time * 8) * 0.12, uObj._facingYaw, Math.sin(time * 6) * 0.18, 'XYZ');
  } else if (tumbling || landing > 0) {
    if (tumbling) {
      uObj._trollSpinDirection = trollStandThrow ? 1 : Math.sign(simUnit.knockbackVelocity * Math.cos(uObj._facingYaw)) || 1;
    }
    const turnover = trollStandThrow || simUnit.thrownToCastle
      ? 2 * Math.PI * smoothStep((throwProgress - 0.12) / 0.84) : 0;
    const pitch = turnover - 0.58 * Math.sin(2 * Math.PI * throwProgress) + bracing * 0.52;
    body.rotation.set(tuck * 0.31, uObj._facingYaw, -uObj._trollSpinDirection * pitch, 'YZX');
  } else if (windborne) {
    const tilt = Math.min(1, simUnit.tornado.lift / 24);
    if ((simUnit.tornado.bossSwoop ?? 0) > 0) {
      const spinRate = simUnit.tornado.swoopSpin || 6.5;
      const tumble = time * spinRate + uObj.animPhase;
      body.rotation.set(
        Math.sin(tumble * 0.65) * 1.05 * tilt,
        uObj._facingYaw + Math.sin(tumble * 0.45) * 1.6 * tilt,
        tumble * tilt,
        'XYZ',
      );
    } else {
      const spin = time * 4 + uObj.animPhase;
      body.rotation.set(Math.sin(spin) * 0.8 * tilt, uObj._facingYaw + Math.sin(spin * 0.7) * 1.1 * tilt,
        Math.cos(spin) * 1.2 * tilt, 'XYZ');
    }
  } else {
    body.rotation.set(0, uObj._facingYaw, Math.cos(uObj._facingYaw) * slopePitch, 'XYZ');
  }
  parts.bodyRoot.position.y = 0;

  const dx = uObj.prevX === null ? 0 : wx - uObj.prevX;
  uObj.prevX = wx;
  const moving = Math.abs(dx) > 0.004 || Math.abs(simUnit.vx ?? 0) > 0.1;

  const frozen = (simUnit.freezeTimer ?? 0) > 0;
  const poisoned = (simUnit.poisonTicks ?? 0) > 0;
  const slowed = (simUnit.slowTimer ?? 0) > 0 || (!frozen && (simUnit.iceSlowTimer ?? 0) > 0);
  const atkBuffed = (simUnit.atkBuffTimer ?? 0) > 0;

  const t = time + uObj.animPhase;
  const galloping = role === Role.Cavalry && (simUnit.chargeDistance ?? 0) >= 16;
  const speed = uObj.isTroll ? 5.4 : role === Role.Cavalry ? (galloping ? 13.5 : 9.4) : 8.2;
  const moveTarget = moving && !frozen && !windborne && !(simUnit.knockbackTimer > 0) && landing === 0 ? 1 : 0;
  uObj._moveBlend += (moveTarget - uObj._moveBlend) * blend;
  if (!frozen) {
    const moveSign = Math.sign((dx || simUnit.vx || 1) * (simUnit.facing ?? (side === 0 ? 1 : -1)));
    uObj._gaitPhase += dt * speed * uObj._moveBlend * moveSign * (slowed ? 0.63 : 1);
  }
  const gait = uObj._gaitPhase;
  const stride = frozen ? 0 : uObj._moveBlend;
  const swing = Math.sin(gait) * stride;
  const walkBob = role !== Role.DragonRider && role !== Role.Mage
    ? (1 - Math.cos(gait * 2)) * stride * (role === Role.Cavalry ? 0.12 : uObj.isTroll ? 0.08 : 0.055)
    : 0;
  parts.bodyRoot.position.y = walkBob;

  // Classic Minecraft red hurt flash / green heal flash
  const hurt = simUnit.hurtFlash ?? 0;
  const heal = simUnit.healFlash ?? 0;
  const recoil = Math.min(1, Math.max(0, hurt * 5));
  if (!tumbling && landing === 0 && role !== Role.DragonRider) {
    parts.bodyRoot.rotation.z += Math.cos(uObj._facingYaw) * recoil * 0.14;
    parts.bodyRoot.position.y += recoil * 0.06;
  }
  if (flashMeshes && flashMeshes.length > 0) {
    const nextState = hurt > 0.01 ? 1 : heal > 0.01 ? 2 : 0;
    if (nextState !== uObj._flashState) {
      uObj._flashState = nextState;
      const flashMat = nextState === 1
        ? getBasicMat('unit_hurt_flash', { color: 0xff5555 })
        : nextState === 2
          ? getBasicMat('unit_heal_flash', { color: 0x4ade80 })
          : null;
      for (let i = 0; i < flashMeshes.length; i++) {
        const entry = flashMeshes[i];
        entry.mesh.material = flashMat || entry.origMat;
      }
    }
  }

  // Voxel burn flame feedback
  const burning = (simUnit.burnTicks ?? 0) > 0;
  parts.burnFlame.visible = burning;
  if (burning) {
    const size = (uObj.isTroll ? 1.8 : role === Role.Cavalry || role === Role.DragonRider ? 1.24 : 1) * rankScale;
    const fScale = (0.84 + Math.abs(Math.sin(t * 16)) * 0.38) * size;
    parts.burnFlame.position.set(Math.sin(t * 7) * 0.12 * size, role === Role.DragonRider ? 0.4 * rankScale : size * 1.6, 0);
    parts.burnFlame.scale.set(fScale, (0.9 + Math.abs(Math.cos(t * 14)) * 0.45) * size, fScale);
    parts.burnFlame.rotation.y = Math.floor(t * 8) * (Math.PI * 0.5);
  }

  // Elemental status effect visuals
  if (parts.iceBlock) {
    parts.iceBlock.visible = frozen;
  }
  if (parts.poisonBubbles) {
    parts.poisonBubbles.visible = poisoned;
    if (poisoned) {
      const size = (uObj.isTroll ? 2.45 : role === Role.Cavalry ? 1.4 : 1) * rankScale;
      for (let i = 0; i < parts.poisonBubbles.children.length; i++) {
        const b = parts.poisonBubbles.children[i];
        const phase = i / parts.poisonBubbles.children.length;
        const ang = t * 3.2 + phase * Math.PI * 2;
        const rise = (t * 1.4 + phase) % 1;
        b.position.set(Math.cos(ang) * 0.73 * size, (0.45 + rise * 2.1) * size, Math.sin(ang) * 0.73 * size);
        b.scale.setScalar((Math.sin(Math.PI * rise) * 0.83 + 0.17) * rankScale);
      }
    }
  }
  if (parts.slowShackles) {
    parts.slowShackles.visible = slowed;
  }
  parts.earthDebris.visible = simUnit.attackSlowTimer > 0;
  if (parts.earthDebris.visible) {
    const size = (uObj.isTroll ? 2.4 : role === Role.Cavalry ? 1.5 : 1) * rankScale;
    for (let i = 0; i < parts.earthDebris.children.length; i++) {
      const rock = parts.earthDebris.children[i];
      const angle = t * 2.7 + i * Math.PI * 2 / 3;
      rock.position.set(Math.cos(angle) * size, (1.4 + 0.25 * Math.sin(angle)) * size, Math.sin(angle) * size);
      rock.rotation.set(angle, -angle, 0);
    }
  }
  if (parts.atkAura) {
    parts.atkAura.visible = atkBuffed;
    if (atkBuffed) {
      for (let i = 0; i < parts.atkAura.children.length; i++) {
        const c = parts.atkAura.children[i];
        const ang = t * 4.5 + (i * Math.PI * 2) / 3;
        c.position.set(Math.cos(ang) * 0.65 * rankScale, (1.35 + Math.sin(t * 6 + i) * 0.2) * rankScale, Math.sin(ang) * 0.65 * rankScale);
        c.rotation.set(t * 3, t * 4, 0);
      }
    }
  }

  if (uObj.isTroll) {
    parts.legL.rotation.z = swing * 0.48;
    parts.legR.rotation.z = -swing * 0.48;
    const attackFlash = frozen ? 0 : simUnit.attackFlash ?? 0;
    const strike = impactPose(attackFlash, 0.48);
    const smash = strike * 1.66;
    const lunge = -strike * 0.20 + recoil * 0.055;
    parts.armL.rotation.z = -swing * 0.42 + Math.sin(t * 2.0) * 0.08 + smash * 0.4;
    parts.armL.rotation.x = -strike * 0.24;
    parts.armR.rotation.z = (moving ? swing * 0.32 : 0.12) + smash;
    parts.armR.rotation.y = strike * 0.32;
    parts.chin.rotation.z = -strike * 0.23;
    if (parts.trollRig) parts.trollRig.rotation.z = lunge;
    if (parts.head) parts.head.rotation.z = Math.sin(t * 2.2) * 0.05 + strike * 0.16;
  } else if (role === Role.Shield) {
    parts.legL.rotation.z = swing * 0.58;
    parts.legR.rotation.z = -swing * 0.58;
    const blockFlash = frozen ? 0 : simUnit.blockFlash ?? 0;
    const blocking = impactPose(blockFlash, 0.2);
    const attackAnim = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0) * 1.15;
    parts.helmet.rotation.z = 0.12 * recoil - 0.13 * attackAnim + swing * 0.065;
    parts.helmet.rotation.y = -blocking * 0.14;
    parts.weaponPivot.rotation.z = 0.35 + attackAnim + (moving ? swing * 0.25 : 0);
    parts.armL.rotation.z = 0.58 + blocking * 0.24 - swing * 0.08;
    parts.shieldPivot.position.x = 0.62 + blocking * 0.18;
    parts.shieldPivot.position.y = 1.16 + Math.abs(swing) * 0.04 + blocking * 0.12;
    parts.shieldPivot.rotation.y = -blocking * 0.14;
    parts.shieldPivot.rotation.z = -blocking * 0.12 + swing * 0.035;
    if (parts.capeBack) {
      parts.capeBack.rotation.z = -(moving ? 0.18 + Math.abs(swing) * 0.1 : 0.04) - (blocking ? 0.08 : 0);
    }
    if (parts.shieldBossMat) {
      if (blocking) {
        parts.shieldBossMat.emissive.setHex(side === 0 ? 0xe0f2fe : 0xfef08a);
        parts.shieldBossMat.emissiveIntensity = Math.min(2.0, blockFlash * 8.0);
      } else {
        parts.shieldBossMat.emissive.setHex(0x000000);
        parts.shieldBossMat.emissiveIntensity = 0;
      }
    }
  } else if (role === Role.Infantry) {
    parts.legL.rotation.z = swing * 0.72;
    parts.legR.rotation.z = -swing * 0.72;
    const attackAnim = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0) * 1.1;
    parts.bodyRoot.rotation.z = -stride * 0.08 - attackAnim * 0.1;
    if (parts.armL) parts.armL.rotation.z = -swing * 0.65 + 0.18;
    if (parts.weaponPivot) {
      parts.weaponPivot.rotation.z = 0.28 + attackAnim * 0.85 + (moving ? swing * 0.2 : 0);
      parts.weaponPivot.position.x = attackAnim * 0.18;
    }
    if (parts.head) parts.head.rotation.z = stride * 0.06 - attackAnim * 0.08;
    if (parts.pennant) parts.pennant.rotation.y = Math.sin(t * (moving ? 11 : 6)) * (0.14 + stride * 0.24);
  } else if (role === Role.Cavalry) {
    const offsets = galloping ? GALLOP_OFFSETS : TROT_OFFSETS;
    for (let i = 0; i < parts.legs.length; i++) {
      const phase = gait + offsets[i];
      const lift = Math.max(0, Math.sin(phase + 0.8)) * stride;
      parts.legs[i].rotation.z = Math.sin(phase) * stride * (galloping ? 0.88 : 0.55);
      parts.knees[i].rotation.z = -lift * (galloping ? 0.95 : 0.56);
    }
    const strike = impactPose(frozen ? 0 : simUnit.attackFlash ?? 0);
    const charge = smoothStep((simUnit.chargeDistance ?? 0) / 28) * stride;
    parts.weaponPivot.rotation.z = 0.24 - charge * 0.26 - strike * 0.36 + swing * 0.075;
    parts.weaponPivot.position.x = 0.16 + strike * 0.22;
    parts.rider.rotation.z = -charge * 0.18 - strike * 0.14 + swing * 0.045;
    parts.rider.rotation.x = swing * 0.06 - strike * 0.08;
    parts.rider.position.y = 1.72 - walkBob * 0.37 - charge * 0.05;
    parts.horseHead.rotation.z = Math.cos(gait * 2) * stride * 0.10 - charge * 0.17 + recoil * 0.12;
    parts.horseTail.rotation.y = Math.sin(t * 4) * (0.10 + stride * 0.20);
    parts.horseTail.rotation.z = stride * -0.27;
    if (parts.cape) parts.cape.rotation.z = 0.32 + stride * 0.20 + Math.sin(gait - 0.8) * stride * 0.10;
    if (parts.pennant) parts.pennant.rotation.y = Math.sin(t * (galloping ? 14 : 8)) * (0.13 + stride * 0.27);
  } else if (role === Role.Bow) {
    parts.legL.rotation.z = swing * 0.58;
    parts.legR.rotation.z = -swing * 0.58;
    const draw = simUnit.drawing
      ? Math.min(1, (simUnit.drawTimer ?? 0) / Math.max(0.05, simUnit.drawDuration ?? 0.3))
      : 0;
    const tension = smoothStep(draw);
    if (uObj._wasDrawing && !simUnit.drawing && uObj._drawProgress > 0.7 && !frozen && !recoil) uObj._bowRecoil = 1;
    uObj._wasDrawing = Boolean(simUnit.drawing);
    uObj._drawProgress = draw;
    uObj._bowRecoil = Math.max(0, uObj._bowRecoil - dt * 7.5);
    const aimRad = ((simUnit.aimDeg ?? 32) * Math.PI) / 180;
    const goal = simUnit.drawing ? THREE.MathUtils.clamp(aimRad * 0.85, -0.5, 1.25) : -0.14 + Math.max(0, uObj._bowRecoil) * aimRad * 0.62;
    if (justSpawned) parts.bowPivot.rotation.z = goal;
    else parts.bowPivot.rotation.z += (goal - parts.bowPivot.rotation.z) * blend;
    parts.bowPivot.position.x = 0.26 - uObj._bowRecoil * 0.055;
    parts.nockedArrow.visible = simUnit.drawing;
    const nockX = 0.24 - tension * 0.28 + Math.sin(uObj._bowRecoil * 14) * uObj._bowRecoil * 0.095;
    parts.nockedArrow.position.x = nockX + 0.525;
    for (const [string, sign] of [[parts.stringTop, 1], [parts.stringBottom, -1]]) {
      const dx = 0.26 - nockX;
      string.position.set((0.26 + nockX) / 2, sign * 0.325, 0);
      string.rotation.z = Math.atan2(-sign * dx, 0.65);
      string.scale.y = Math.hypot(dx, 0.65);
    }
    parts.aimArmR.position.x = 0.08 - tension * 0.32;
    parts.aimArmR.rotation.y = -0.54 - tension * 0.55;
    parts.aimArmR.rotation.z = airbornePose * 0.61;
    parts.hood.rotation.z = (parts.bowPivot.rotation.z * 0.38 + swing * 0.045) * (1 - recoil * 0.7);
    parts.hood.rotation.y = -tension * 0.14;
    parts.scarf.rotation.z = -(stride * 0.4 + Math.sin(t * 4.1) * 0.09);
  } else if (role === Role.Mage) {
    const casting =
      (simUnit.attackFlash ?? 0) > 0 ||
      (simUnit.healFlash ?? 0) > 0 ||
      (simUnit.protectionTimer ?? 0) > 0;
    const targetCast = casting && !frozen ? 1 : 0;
    uObj._castBlend += (targetCast - uObj._castBlend) * blend;
    const cb = uObj._castBlend;
    uObj._castPhase += dt * (2.2 + cb * 2.4);
    parts.hatGroup.rotation.z = Math.sin(t * 2.8) * 0.035 - cb * 0.09 + swing * 0.055;
    parts.head.rotation.z = parts.hatGroup.rotation.z * 0.7;
    parts.skirtGroup.rotation.x = -swing * 0.13;

    // Subtle walk cycle inside split robe + cape sway
    if (parts.legL && parts.legR) {
      parts.legL.rotation.z = swing * 0.42;
      parts.legR.rotation.z = -swing * 0.42;
    }
    parts.bodyRoot.position.y += Math.abs(swing) * 0.075;
    if (parts.capeTop && parts.capeBot) {
      const capeBase = moving ? 0.2 : 0.04;
      parts.capeTop.rotation.z = -(capeBase + cb * 0.24 + Math.sin(t * 3.8) * 0.07);
      parts.capeBot.rotation.z = -(capeBase * 0.6 + cb * 0.18 + Math.sin(t * 3.8 - 0.9) * 0.11);
    }

    // Dramatic casting pose: staff raised, arm lifted, crystal spins & pulses
    if (parts.armR) {
      parts.armR.rotation.z = 0.42 + cb * 0.62 + (moving ? -swing * 0.18 : 0);
    }
    if (parts.armL) {
      parts.armL.rotation.z = 0.55 + cb * 0.48 + (moving ? swing * 0.16 : 0);
    }
    parts.staffPivot.position.y = 1.16 + cb * 0.34 + Math.sin(t * 2.8) * 0.04;
    parts.staffPivot.rotation.z = -cb * 0.22 + Math.sin(t * 2.4) * 0.06;

    const spinSpeed = 2.4 + cb * 4.2;
    parts.crystal.rotation.y += spinSpeed * dt;
    parts.crystal.rotation.x += spinSpeed * 0.55 * dt;
    parts.crystal.position.y = 1.82 + Math.sin(t * 4.2) * 0.06 + cb * 0.08;
    if (parts.crystalShell) {
      parts.crystalShell.rotation.y -= spinSpeed * 1.4 * dt;
      parts.crystalShell.scale.setScalar(1 + cb * 0.18 + Math.sin(t * 8) * 0.05);
    }
    parts.crystalMat.emissiveIntensity = 1.7 + cb * 1.9 + Math.sin(t * 5) * 0.25;

    // Tint mage crystal & runes to match active magic element
    const mElem = simUnit.activeMagicElement ?? simUnit.magicElement ?? MagicElement.Fire;
    const elemHex = (MAGIC_ELEMENT_META[mElem] ?? MAGIC_ELEMENT_META[MagicElement.Fire]).hex;
    if (uObj._lastElemHex !== elemHex) {
      uObj._lastElemHex = elemHex;
      parts.crystalMat.color.setHex(elemHex);
      parts.crystalMat.emissive.setHex(elemHex);
      if (parts.crystalShell?.material?.color) parts.crystalShell.material.color.setHex(elemHex);
      if (parts.bookRune?.material?.color) parts.bookRune.material.color.setHex(elemHex);
      if (parts.motes) {
        for (let i = 0; i < parts.motes.length; i++) {
          if (parts.motes[i].material?.color) parts.motes[i].material.color.setHex(elemHex);
        }
      }
    }
    parts.runeHalo.visible = cb > 0.22;
    parts.runeHalo.rotation.set(0.22, -uObj._castPhase * 1.45, 0.16);
    parts.runeHalo.scale.setScalar(0.58 + cb * 0.7);

    // Floating off-hand enchanted grimoire lifts & tilts open during cast
    if (parts.bookPivot) {
      parts.bookPivot.position.set(
        0.48 + cb * 0.16,
        1.24 + cb * 0.28 + Math.sin(t * 3.4) * 0.06,
        0.54
      );
      parts.bookPivot.rotation.z = -0.28 + cb * 0.36;
      parts.bookPivot.rotation.y = -0.35 + Math.sin(t * 2.0) * 0.08;
      const pageFlutter = Math.sin(t * 18) * cb * 0.055;
      parts.bookLeft.rotation.x = 0.42 - cb * 0.55 + pageFlutter;
      parts.bookRight.rotation.x = -0.42 + cb * 0.55 + pageFlutter;
      if (parts.bookRune) {
        parts.bookRune.rotation.y = uObj._castPhase * 1.45;
        parts.bookRune.position.y = 0.28 + Math.sin(t * 5.0) * 0.06 + cb * 0.08;
      }
    }

    // 3 orbiting pixel rune motes widen & accelerate when casting
    if (parts.motes) {
      const orbitR = 0.68 + cb * 0.26;
      const orbitW = uObj._castPhase;
      for (let i = 0; i < parts.motes.length; i++) {
        const ang = orbitW + (i * Math.PI * 2) / parts.motes.length;
        const m = parts.motes[i];
        m.position.set(
          Math.cos(ang) * orbitR,
          1.72 + i * 0.26 + Math.sin(t * 3.8 + i * 2.1) * 0.14 + cb * 0.16,
          Math.sin(ang) * orbitR
        );
        m.rotation.set(t * 2.5 + i, t * 3.2, 0);
      }
    }
  } else if (role === Role.Priest) {
    const casting = (simUnit.healFlash ?? 0) > 0 || (simUnit.attackFlash ?? 0) > 0;
    const targetCast = casting && !frozen ? 1 : 0;
    uObj._castBlend += (targetCast - uObj._castBlend) * blend;
    const cb = uObj._castBlend;
    if (parts.legL && parts.legR) {
      parts.legL.rotation.z = swing * 0.36;
      parts.legR.rotation.z = -swing * 0.36;
    }
    if (parts.skirtGroup) parts.skirtGroup.rotation.x = -swing * 0.09;
    if (parts.armR) parts.armR.rotation.z = 0.38 + cb * 0.65 + (moving ? -swing * 0.14 : 0);
    if (parts.armL) parts.armL.rotation.z = 0.22 + cb * 0.55 + (moving ? swing * 0.14 : 0);
    if (parts.staffPivot) {
      parts.staffPivot.position.y = 1.16 + cb * 0.32 + Math.sin(t * 2.2) * 0.03;
      parts.staffPivot.rotation.z = -cb * 0.18 + Math.sin(t * 2.0) * 0.04;
    }
    if (parts.haloGroup) {
      parts.haloGroup.rotation.x += dt * (0.9 + cb * 2.2);
      parts.haloGroup.scale.setScalar(1 + cb * 0.22 + Math.sin(t * 3.5) * 0.04);
    }
    if (parts.crystal) {
      parts.crystal.rotation.y += dt * (1.8 + cb * 3.5);
    }
    if (parts.crystalMat) {
      parts.crystalMat.emissiveIntensity = 1.6 + cb * 2.0 + Math.sin(t * 4) * 0.25;
    }
  } else if (role === Role.DragonRider) {
    const phase = simUnit.flightPhase ?? FlightPhase.Cruise;
    const isDive = phase === FlightPhase.Dive || phase === FlightPhase.GrabDive;
    const isBreath = phase === FlightPhase.Breath;
    const carrying = phase === FlightPhase.GrabCarry;
    const isClimb = phase === FlightPhase.Climb || carrying;
    const airBreathDuration = 0.55;
    const airBreathing = phase === FlightPhase.Cruise && !frozen && (simUnit.attackFlash ?? 0) > 0;
    const breathing = (isBreath || airBreathing) && !frozen;
    const breathDuration = isBreath ? 0.8 : airBreathDuration;
    const breathElapsed = isBreath
      ? THREE.MathUtils.clamp(0.8 - simUnit.flightTimer, 0, 0.8)
      : airBreathing
        ? THREE.MathUtils.clamp(airBreathDuration - (simUnit.attackFlash ?? 0), 0, airBreathDuration)
        : 0;
    const inhale = phase === FlightPhase.Dive && !frozen ? 1 - smoothStep(simUnit.flightTimer / 0.24) :
      breathing ? 1 - smoothStep(breathElapsed / 0.13) : 0;
    const release = breathing ? smoothStep(breathElapsed / 0.09) * (1 - smoothStep((breathElapsed - (breathDuration - 0.18)) / 0.18)) : 0;
    const breathRecoil = breathing ? Math.sin(Math.PI * smoothStep(breathElapsed / 0.2)) : 0;
    const airStrike = 0;

    const targetPitch = isDive ? -0.34 : isBreath ? -0.22 : isClimb ? 0.34 : Math.sin(t * 2.2) * 0.04;
    uObj._pitch += (targetPitch - uObj._pitch) * Math.min(1, dt * 8);
    parts.bodyRoot.rotation.z = uObj._pitch - airStrike * 0.12 + recoil * 0.14;
    parts.bodyRoot.rotation.x = THREE.MathUtils.clamp(-turn * 0.16, -0.32, 0.32);
    parts.bodyRoot.position.y = spectating ? 1.5 : Math.sin(uObj._wingPhase - 0.7) * (isDive ? 0.10 : 0.22);

    const wingFreq = isClimb ? 9.0 : isDive ? 4.2 : 6.6;
    if (!frozen) uObj._wingPhase += wingFreq * dt;
    const innerFlap = spectating ? 0 : isDive ? 0.26 + Math.sin(uObj._wingPhase) * 0.2 : Math.sin(uObj._wingPhase) * 0.56;
    const outerFlap = spectating ? 0 : Math.sin(uObj._wingPhase - 0.9) * 0.44;
    parts.wingL.shoulder.rotation.x = innerFlap;
    parts.wingL.outer.rotation.x = outerFlap;
    parts.wingR.shoulder.rotation.x = -innerFlap;
    parts.wingR.outer.rotation.x = -outerFlap;
    parts.wingL.shoulder.rotation.y += ((isDive ? -0.25 : -0.07) - parts.wingL.shoulder.rotation.y) * blend;
    parts.wingR.shoulder.rotation.y = -parts.wingL.shoulder.rotation.y;

    parts.neck1.rotation.z = Math.sin(t * 3.2) * 0.06 + inhale * 0.18 + breathRecoil * 0.13 - release * 0.14 + airStrike * 0.11;
    parts.neck2.rotation.z = Math.sin(t * 3.2 - 0.6) * 0.075 + inhale * 0.14 + breathRecoil * 0.18 - release * 0.18;
    parts.jawPivot.rotation.z = -0.06 - inhale * 0.30 - release * 0.58 - breathRecoil * 0.24 - airStrike * 0.48;
    parts.rider.rotation.z = uObj._pitch * 0.48 - airStrike * 0.26;
    parts.lanceGroup.rotation.z = 0.32 - airStrike * 0.45 - (isDive ? 0.3 : 0);
    for (let i = 0; i < parts.drakeLegs.length; i++) {
      parts.drakeLegs[i].rotation.z = spectating ? 0 : (carrying ? 0.04 : isDive ? -0.79 : -0.35) +
        Math.sin(uObj._wingPhase - i * 0.55) * 0.13;
    }

    const breath = parts.breathGroup;
    breath.visible = breathing;
    if (breathing) {
      breathTarget.set(gameToWorldX(simUnit.effectX ?? simUnit.x), gameToWorldY(simUnit.effectY ?? 240),
        laneToWorldZ(simUnit.effectLaneOffset ?? 0));
      breath.parent.worldToLocal(breathTarget).sub(breath.position);
      const length = breathTarget.length();
      if (length > 0.001) breath.quaternion.setFromUnitVectors(forwardAxis, breathTarget.normalize());
      const travelTime = THREE.MathUtils.clamp(length / 92, 0.13, 0.24);
      const emitStep = isBreath ? 0.018 : 0.012;
      let visibleBlocks = 0;
      for (let i = 0; i < DRAGON_BREATH_BLOCKS; i++) {
        const emittedAt = i * emitStep;
        const p = (breathElapsed - emittedAt) / travelTime;
        if (p <= 0 || p >= 1) continue;
        const core = i % 3 !== 2;
        const angle = i * 2.4 + p * 2.8;
        const spread = (0.10 + p * p * 1.8) * (core ? 0.38 : 1);
        const fade = smoothStep(p / 0.12) * (1 - smoothStep((p - 0.76) / 0.24));
        const size = (0.22 + p * 0.62) * fade * (core ? 1 : 0.65);
        breathTransform.position.set(p * length, Math.sin(angle) * spread, Math.cos(angle) * spread);
        breathTransform.rotation.set(angle, p * 0.19, -p * 0.17);
        breathTransform.scale.set((0.42 + length * (core ? 0.13 : 0.052)) * fade, size, size);
        breathTransform.updateMatrix();
        breath.setMatrixAt(visibleBlocks, breathTransform.matrix);
        breath.setColorAt(visibleBlocks++, breathPalette[core ? Math.floor(p * 3) : 3]);
      }
      breath.count = visibleBlocks;
      breath.instanceMatrix.needsUpdate = true;
      if (breath.instanceColor) breath.instanceColor.needsUpdate = true;
    }

    if (parts.tail1) {
      parts.tail1.rotation.y = Math.sin(t * 4.2) * 0.16;
      parts.tail2.rotation.y = Math.sin(t * 4.2 - 0.9) * 0.22;
      parts.tail3.rotation.y = Math.sin(t * 4.2 - 1.8) * 0.28;
    }
    if (parts.cape1) {
      parts.cape1.rotation.z = 0.18 + Math.sin(t * 10.5) * 0.14;
      parts.cape2.rotation.z = Math.sin(t * 10.5 - 1.1) * 0.24;
    }
    if (parts.lPennant) parts.lPennant.rotation.y = Math.sin(t * 13) * 0.28;
  }

  if (tumbling || landing > 0) {
    const pose = airbornePose;
    if (role === Role.Cavalry) {
      for (let i = 0; i < parts.legs.length; i++) {
        parts.legs[i].rotation.z *= 1 - pose;
        parts.knees[i].rotation.z -= pose * (i < 2 ? 0.95 : 0.58);
      }
      parts.rider.rotation.z -= pose * 0.48;
    } else {
      parts.legL.rotation.z -= pose * 0.60;
      parts.legR.rotation.z += pose * 0.36;
      const leadArm = parts.weaponPivot ?? parts.armR;
      if (leadArm) leadArm.rotation.z += pose * 0.61;
      if (parts.armL) parts.armL.rotation.z += pose * 0.42;
    }
    // Keep the torso on the flight arc; rotating around the feet makes the body swing wide.
    const pivotHeight = (role === Role.Cavalry ? 1.65 : 1.15) * rankScale * smoothStep(throwProgress / 0.15) *
      (1 - smoothStep((throwProgress - 0.8) / 0.2));
    throwPivotOffset.set(0, pivotHeight, 0).applyQuaternion(body.quaternion);
    body.position.x = -throwPivotOffset.x;
    body.position.y += pivotHeight - throwPivotOffset.y - bracing * 0.27;
    body.position.z = -throwPivotOffset.z;
  } else {
    body.position.x = 0;
    body.position.z = 0;
  }

  // Voxel protective magic ward cage
  const warded = (simUnit.protectionTimer ?? 0) > 0 && (simUnit.protectionHp ?? 0) > 0;
  if (parts.wardGroup) {
    parts.wardGroup.visible = Boolean(warded);
    if (parts.wardGroup.visible) {
      parts.wardRing.rotation.y = t * 2.4;
      parts.wardWire.rotation.y = -t * 0.9;
      if (parts.baseWardY != null) parts.wardGroup.position.y = parts.baseWardY * rankScale;
      parts.wardGroup.scale.setScalar(rankScale * (1 + Math.sin(t * 6.0) * 0.04));
      const wardFade = smoothStep(simUnit.protectionTimer / 0.45);
      parts.wardWire.material.opacity = wardFade * (0.42 + recoil * 0.4);
      parts.wardRing.position.y = -0.25 + Math.sin(t * 2.5) * 0.22;
      parts.wardBubbleMat.opacity = wardFade * (0.065 + recoil * 0.11);
    }
  }

  // Rising 3D voxel '+' healing cross
  if (parts.healCross) {
    const showHeal = heal > 0.01;
    parts.healCross.visible = showHeal;
    if (showHeal) {
      parts.healCross.position.y = hpBar.position.y + (1 - Math.min(1, heal)) * 0.9 + Math.sin(t * 10) * 0.1;
      parts.healCrossMat.opacity = Math.min(1, heal * 2.5);
      if (camera) parts.healCross.quaternion.copy(camera.quaternion);
    }
  }

  // Role mastery badges, orbiting golden motes & ground corner-pip halo
  const showRank = !spectating && rLv >= 2;
  if (parts.rankBadge) {
    parts.rankBadge.visible = showRank;
    if (showRank && camera) parts.rankBadge.quaternion.copy(camera.quaternion);
  }
  if (parts.rankLv2Group) {
    const showLv2 = !spectating && rLv === 2;
    parts.rankLv2Group.visible = showLv2;
    if (showLv2) {
      parts.rankLv2Group.position.y = Math.sin(t * 2.8) * 0.03;
    }
  }
  if (parts.rankLv3Group) {
    const showLv3 = !spectating && rLv >= 3;
    parts.rankLv3Group.visible = showLv3;
    if (showLv3) {
      parts.rankLv3Group.position.y = Math.sin(t * 3.8) * 0.06;
      if (parts.rankMotes) {
        for (let i = 0; i < parts.rankMotes.length; i++) {
          const ang = t * 3.2 + i * Math.PI;
          const mote = parts.rankMotes[i];
          mote.position.set(Math.cos(ang) * 0.56, 0.14 + Math.sin(t * 5.0 + i * Math.PI) * 0.08, Math.sin(ang) * 0.28);
          mote.rotation.set(t * 2.4 + i, t * 3.1, 0);
        }
      }
    }
  }
  if (parts.rankRing) {
    parts.rankRing.visible = showRank;
    if (showRank) {
      if (uObj._rankRingLv !== rLv) {
        uObj._rankRingLv = rLv;
        const ringMat = rLv >= 3 ? parts.rankRingLv3Mat : parts.rankRingLv2Mat;
        for (let i = 0; i < parts.rankRingMeshes.length; i++) {
          parts.rankRingMeshes[i].material = ringMat;
        }
      }
      parts.rankRing.rotation.y = rLv >= 3 ? t * 0.85 : t * 0.35;
    }
  }

  const maxHp = simUnit.maxHp || 100;
  setHealthBarRatio(hpBar, spectating ? 1 : (simUnit.hp ?? maxHp) / maxHp, camera);
}


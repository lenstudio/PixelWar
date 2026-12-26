import * as THREE from 'three';
import { Role } from '../constants.js';
import {
  _sharedMaterials,
  _sharedGeometries,
  getBasicMat,
  getLineBasicMat,
  getPlaneGeo,
  getEdgesGeo,
  getBoxGeo,
  addVoxelDetails,
  enableShadow,
  batchUnitParts,
} from './voxel-primitives.js';
import {
  PALETTE,
  registerSideColorMat,
  makePixelTexture,
  voxelMat,
  teamColors,
  createHealthBar,
} from './palette-textures.js';
import {
  buildTrollRig,
  buildShieldRig,
  buildInfantryRig,
  buildArcherRig,
} from './units-melee.js';
import {
  buildCavalryRig,
  buildMageRig,
  buildPriestRig,
  buildDragonRiderRig,
} from './units-special.js';

// ============================================================================
// Unit Lifecycle & Factory
// ============================================================================

export function disposeUnit(unit) {
  const materials = new Set();
  const geometries = new Set();
  unit.group.traverse((mesh) => {
    if (!mesh.isMesh && !mesh.isLineSegments) return;
    if (mesh.isInstancedMesh) mesh.dispose();
    if (mesh.geometry && !_sharedGeometries.has(mesh.geometry)) geometries.add(mesh.geometry);
    for (const material of [].concat(mesh.material)) {
      if (material && !_sharedMaterials.has(material)) materials.add(material);
    }
  });
  materials.forEach((material) => material.dispose());
  geometries.forEach((geometry) => geometry.dispose());
}


export function createUnit(side, role, isTroll = false) {
  const c = teamColors(side);
  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const parts = { bodyRoot };

  // Shared materials; hurt/heal flash swaps flashable meshes to shared flash materials
  const primaryMat = voxelMat(c.primary, { tex: c.woolTex, roughness: 0.92 });
  const secondaryMat = registerSideColorMat(side, voxelMat(c.secondary, { roughness: 0.92 }), 'secondary');
  const armorMat = voxelMat(c.accent, { tex: c.armorTex, roughness: 0.46, metalness: 0.26 });
  const ironMat = voxelMat(PALETTE.iron, { tex: 'ironBlock', roughness: 0.42, metalness: 0.38 });
  const goldMat = voxelMat(PALETTE.gold, { roughness: 0.35, metalness: 0.36 });
  const crestMat = voxelMat(c.cloth, { tex: c.bannerTex, roughness: 0.9 });
  const trimMat = registerSideColorMat(side, voxelMat(side === 0 ? 0xb2eeff : 0xffcb56), 'trim');
  const oakMat = voxelMat(PALETTE.oakPlank, { tex: 'oakPlanks', roughness: 0.92 });
  const darkWoodMat = voxelMat(PALETTE.oakLog, { tex: 'oakLog', roughness: 0.94 });
  const leatherMat = voxelMat(PALETTE.leather, { roughness: 0.95 });
  const skinMat = voxelMat(PALETTE.skin, { roughness: 0.92 });
  const bootsMat = voxelMat(side === 0 ? 0x334155 : 0x261b21, { roughness: 0.85, metalness: 0.25 });

  const feedbackMats = new Set([primaryMat, secondaryMat, armorMat]);

  // A stepped pixel decal stays legible over stone, grass and crater terrain.
  const shadowSize = isTroll
    ? 4.6
    : role === Role.DragonRider
      ? 2.4
      : role === Role.Cavalry
        ? 2.1
        : role === Role.Shield
          ? 1.38
          : 1.25;
  const shadowMap = makePixelTexture('unitContactShadow', (ctx) => {
    const layers = [[0.22, 1, 5, 14, 6], [0.35, 3, 3, 10, 10], [0.65, 4, 5, 8, 6]];
    for (const [opacity, x, y, width, height] of layers) {
      ctx.fillStyle = `rgba(255,255,255,${opacity})`;
      ctx.fillRect(x, y, width, height);
    }
  });
  const shadowMat = getBasicMat('unit_shadow_mat', {
    map: shadowMap, color: 0x090d16, transparent: true, opacity: 0.45, depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(getPlaneGeo(1, 1), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.scale.set(shadowSize, shadowSize * 0.72, 1);
  group.add(shadowDisc);
  parts.shadowDisc = shadowDisc;
  parts.shadowSize = shadowSize;

  // Subtle fixed left-blue / right-red voxel foot ring so mirror matches stay readable
  const teamRingMat = getBasicMat(`unit_team_ring_${side}`, {
    color: side === 0 ? 0x38bdf8 : 0xf43f5e,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const ringSpan = shadowSize * 0.72;
  const ringHalf = ringSpan * 0.5;
  const ringThick = Math.max(0.06, shadowSize * 0.045);
  const teamRing = new THREE.Group();
  teamRing.position.y = 0.035;
  const rN = new THREE.Mesh(getBoxGeo(ringSpan, 0.03, ringThick), teamRingMat);
  rN.position.z = ringHalf;
  const rS = rN.clone();
  rS.position.z = -ringHalf;
  const rE = new THREE.Mesh(getBoxGeo(ringThick, 0.03, Math.max(0.05, ringSpan - ringThick)), teamRingMat);
  rE.position.x = ringHalf;
  const rW = rE.clone();
  rW.position.x = -ringHalf;
  teamRing.add(rN, rS, rE, rW);
  if (role === Role.DragonRider) teamRing.visible = false;
  group.add(teamRing);
  parts.teamRing = teamRing;

  // Voxel arcane protective ward cage (strictly cubic, zero spheres/toruses)
  const bubbleSize = isTroll ? 5.8 : role === Role.DragonRider ? 4.4 : role === Role.Cavalry ? 2.9 : 2.1;
  const bubbleCenterY = isTroll ? 3.8 : role === Role.DragonRider ? 0.9 : role === Role.Cavalry ? 1.55 : 1.22;
  const wardGroup = new THREE.Group();
  wardGroup.position.y = bubbleCenterY;

  const wardBubbleMat = getBasicMat(`ward_bubble_${side}`, {
    color: c.magic,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const wardBubbleGeo = getBoxGeo(bubbleSize, bubbleSize, bubbleSize);
  const wardBubble = new THREE.Mesh(wardBubbleGeo, wardBubbleMat);
  const wardWireMat = getLineBasicMat(`ward_wire_${side}`, {
    color: side === 0 ? 0xbae6fd : 0xfda4af,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const wardWire = new THREE.LineSegments(getEdgesGeo(wardBubbleGeo, `ward_edges_${bubbleSize}`), wardWireMat);
  wardWire.scale.setScalar(1.025);

  // Square voxel rune ring around waist
  const wardRing = new THREE.Group();
  const rHalf = bubbleSize * 0.56;
  const rBarMat = getBasicMat(`ward_rbar_${side}`, {
    color: side === 0 ? 0x7dd3fc : 0xfb7185,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const barN = new THREE.Mesh(getBoxGeo(bubbleSize * 1.16, 0.08, 0.08), rBarMat);
  barN.position.z = rHalf;
  const barS = barN.clone();
  barS.position.z = -rHalf;
  const barE = new THREE.Mesh(getBoxGeo(0.08, 0.08, bubbleSize * 1.16), rBarMat);
  barE.position.x = rHalf;
  const barW = barE.clone();
  barW.position.x = -rHalf;
  wardRing.add(barN, barS, barE, barW);
  wardRing.position.y = -0.25;

  wardGroup.add(wardBubble, wardWire, wardRing);
  wardGroup.visible = false;
  group.add(wardGroup);
  parts.wardGroup = wardGroup;
  parts.wardBubbleMat = wardBubbleMat;
  parts.wardWire = wardWire;
  parts.wardRing = wardRing;
  parts.baseWardY = bubbleCenterY;

  // Rising 3D voxel '+' healing cross
  const healCross = new THREE.Group();
  const healCrossMat = getBasicMat('heal_cross_mat', {
    color: 0x4ade80,
    transparent: true,
    opacity: 0.94,
    depthWrite: false,
  });
  healCross.add(
    new THREE.Mesh(getBoxGeo(0.2, 0.72, 0.16), healCrossMat),
    new THREE.Mesh(getBoxGeo(0.72, 0.2, 0.16), healCrossMat)
  );
  healCross.position.y = role === Role.Cavalry ? 3.65 : 3.0;
  healCross.visible = false;
  healCross.renderOrder = 15;
  group.add(healCross);
  parts.healCross = healCross;
  parts.healCrossMat = healCrossMat;

  // Stacked Minecraft voxel burn flame
  const burnFlame = new THREE.Group();
  const bOuter = new THREE.Mesh(
    getBoxGeo(0.55, 0.78, 0.55),
    getBasicMat('burn_outer_mat', { color: 0xf97316, transparent: true, opacity: 0.85 })
  );
  bOuter.position.y = 0.2;
  const bInner = new THREE.Mesh(
    getBoxGeo(0.32, 0.52, 0.32),
    getBasicMat('burn_inner_mat', { color: 0xfef08a, transparent: true, opacity: 0.95 })
  );
  bInner.position.y = 0.12;
  burnFlame.add(bOuter, bInner);
  burnFlame.position.y = 1.6;
  burnFlame.visible = false;
  group.add(burnFlame);
  parts.burnFlame = burnFlame;

  const iceBlock = new THREE.Group();
  const iceMat = voxelMat(0x9de9ff, { transparent: true, opacity: 0.42, emissive: 0x0ea5e9, emissiveIntensity: 0.65, depthWrite: false });
  addVoxelDetails(iceBlock, iceMat, [
    [1.26, 1.75, 1.19, 0, 0.99, 0, 0, 0.16],
    [0.42, 1.62, 0.43, 0.51, 0.78, 0.46, 0.15, 0.25, 0.1],
    [0.40, 1.38, 0.45, -0.54, 0.75, -0.40, -0.18, -0.32],
    [0.48, 0.38, 0.53, 0.30, 1.94, -0.18, 0, 0.24],
  ]);
  addVoxelDetails(iceBlock, getBasicMat('ice_crystal_edges', { color: 0xe0f2fe }), [
    [0.14, 1.28, 0.14, -0.7, 0.76, 0.58, 0, 0, -0.2],
    [0.15, 1.08, 0.15, 0.71, 0.65, -0.5, 0, 0, 0.24],
  ]);
  iceBlock.scale.set(isTroll ? 2.3 : role === Role.Cavalry ? 1.65 : 1, isTroll ? 2.85 : role === Role.Cavalry ? 1.5 : 1, isTroll ? 2.3 : 1);
  if (role === Role.DragonRider) iceBlock.position.y = -0.9;
  iceBlock.visible = false;
  group.add(iceBlock);
  parts.iceBlock = iceBlock;
  parts.baseIceScale = iceBlock.scale.clone();

  // Floating lime/emerald voxel bubbles for Poison status
  const poisonBubbles = new THREE.Group();
  const poisonMatA = getBasicMat('poison_a_mat', { color: 0x4ade80, transparent: true, opacity: 0.9 });
  const poisonMatB = getBasicMat('poison_b_mat', { color: 0xa3e635, transparent: true, opacity: 0.9 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(getBoxGeo(0.34, 0.34, 0.34), i % 2 === 0 ? poisonMatA : poisonMatB);
    poisonBubbles.add(b);
  }
  poisonBubbles.visible = false;
  group.add(poisonBubbles);
  parts.poisonBubbles = poisonBubbles;

  // Frost carried on the feet after thawing.
  const slowShackles = new THREE.Group();
  const shackleMat = getBasicMat('frost_shackles', { color: 0x7dd3fc });
  const shackleTopMat = getBasicMat('frost_shackles_light', { color: 0xe0f2fe });
  const shL = new THREE.Mesh(getBoxGeo(0.67, 0.36, 0.67), shackleMat);
  shL.position.set(0, 0.16, 0.22);
  const shR = new THREE.Mesh(getBoxGeo(0.67, 0.36, 0.67), shackleTopMat);
  shR.position.set(0, 0.16, -0.22);
  slowShackles.add(shL, shR);
  slowShackles.visible = false;
  group.add(slowShackles);
  parts.slowShackles = slowShackles;

  const earthDebris = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const material = getBasicMat(i % 2 === 0 ? 'earth_debris_light' : 'earth_debris_dark', { color: i % 2 === 0 ? 0xfbbf24 : 0xb45309 });
    earthDebris.add(new THREE.Mesh(getBoxGeo(0.31, 0.31, 0.31), material));
  }
  earthDebris.visible = false;
  group.add(earthDebris);
  parts.earthDebris = earthDebris;

  // Orbiting fiery-gold cubes for Fire Magic +攻击 buff
  const atkAura = new THREE.Group();
  const atkMatA = getBasicMat('atk_a_mat', { color: 0xf97316, transparent: true, opacity: 0.95 });
  const atkMatB = getBasicMat('atk_b_mat', { color: 0xfde047, transparent: true, opacity: 0.95 });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(getBoxGeo(0.22, 0.22, 0.22), i % 2 === 0 ? atkMatA : atkMatB);
    atkAura.add(c);
  }
  atkAura.visible = false;
  group.add(atkAura);
  parts.atkAura = atkAura;

  // Classic Minecraft Steve legs (4x12x4 proportion, bottom at y = 0)
  function addSteveLegs(pantsMat, bootMat = bootsMat) {
    const legL = new THREE.Group();
    legL.position.set(0, 0.78, 0.18);
    const upperL = enableShadow(new THREE.Mesh(getBoxGeo(0.32, 0.54, 0.32), pantsMat));
    upperL.position.y = -0.27;
    const bootL = enableShadow(new THREE.Mesh(getBoxGeo(0.35, 0.26, 0.35), bootMat));
    bootL.position.y = -0.65;
    legL.add(upperL, bootL);

    const legR = legL.clone();
    legR.position.z = -0.18;
    bodyRoot.add(legL, legR);
    return { legL, legR };
  }

  // Classic Minecraft Steve arm (4x12x4 proportion)
  function createSteveArm(sleeveMat, zPos, handMat = skinMat) {
    const arm = new THREE.Group();
    arm.position.set(0, 1.5, zPos);
    const sleeve = enableShadow(new THREE.Mesh(getBoxGeo(0.3, 0.46, 0.3), sleeveMat));
    sleeve.position.y = -0.23;
    const hand = enableShadow(new THREE.Mesh(getBoxGeo(0.28, 0.32, 0.28), handMat));
    hand.position.y = -0.6;
    arm.add(sleeve, hand);
    return arm;
  }


  const rigCtx = {
    side, c, bodyRoot, parts,
    primaryMat, secondaryMat, armorMat, ironMat, goldMat,
    crestMat, trimMat, oakMat, darkWoodMat, leatherMat, skinMat, bootsMat,
    feedbackMats, addSteveLegs, createSteveArm,
  };

  if (isTroll) {
    buildTrollRig(rigCtx);
  } else if (role === Role.Shield) {
    buildShieldRig(rigCtx);
  } else if (role === Role.Infantry) {
    buildInfantryRig(rigCtx);
  } else if (role === Role.Bow) {
    buildArcherRig(rigCtx);
  } else if (role === Role.Cavalry) {
    buildCavalryRig(rigCtx);
  } else if (role === Role.Mage) {
    buildMageRig(rigCtx);
  } else if (role === Role.Priest) {
    buildPriestRig(rigCtx);
  } else {
    buildDragonRiderRig(rigCtx);
  }

  const hpBar = createHealthBar(
    isTroll ? 3.6 : role === Role.DragonRider ? 2.4 : role === Role.Cavalry ? 1.8 : 1.35,
    0.22,
    side === 0 ? 0x3b82f6 : 0xef4444
  );
  hpBar.position.y = isTroll
    ? 9.0
    : role === Role.DragonRider
      ? 4.2
      : role === Role.Cavalry
        ? 3.75
        : role === Role.Mage
          ? 3.95
          : role === Role.Shield
            ? 3.1
            : 2.95;
  group.add(hpBar);
  parts.baseHpBarY = hpBar.position.y;

  // Role mastery rank badges & ground ring (attached directly to group, outside bodyRoot)
  if (!isTroll) {
    const rankBadge = new THREE.Group();
    rankBadge.position.y = hpBar.position.y - 0.45;
    rankBadge.renderOrder = 14;
    rankBadge.visible = false;

    const lv2CyanMat = getBasicMat('rank_lv2_cyan', { color: 0x38bdf8 });
    const lv2LightMat = getBasicMat('rank_lv2_light', { color: 0xe0f2fe });
    const rankLv2Group = new THREE.Group();
    const chevL = new THREE.Mesh(getBoxGeo(0.28, 0.09, 0.1), lv2CyanMat);
    chevL.position.set(-0.11, 0, 0);
    chevL.rotation.z = 0.58;
    const chevR = new THREE.Mesh(getBoxGeo(0.28, 0.09, 0.1), lv2CyanMat);
    chevR.position.set(0.11, 0, 0);
    chevR.rotation.z = -0.58;
    const pipC = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.12), lv2LightMat);
    pipC.position.set(0, 0.16, 0);
    pipC.rotation.z = Math.PI / 4;
    const pipL = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.1), lv2LightMat);
    pipL.position.set(-0.34, 0.04, 0);
    pipL.rotation.z = Math.PI / 4;
    const pipR = new THREE.Mesh(getBoxGeo(0.1, 0.1, 0.1), lv2LightMat);
    pipR.position.set(0.34, 0.04, 0);
    pipR.rotation.z = Math.PI / 4;
    rankLv2Group.add(chevL, chevR, pipC, pipL, pipR);
    rankLv2Group.visible = false;

    const lv3GoldMat = getBasicMat('rank_lv3_gold', { color: 0xfbbf24 });
    const lv3BrightMat = getBasicMat('rank_lv3_bright', { color: 0xfef08a });
    const lv3GemMat = getBasicMat(`rank_lv3_gem_${side}`, { color: side === 0 ? 0x38bdf8 : 0xf43f5e });
    const rankLv3Group = new THREE.Group();
    const crownBase = new THREE.Mesh(getBoxGeo(0.7, 0.14, 0.18), lv3GoldMat);
    const prongL = new THREE.Mesh(getBoxGeo(0.15, 0.24, 0.16), lv3GoldMat);
    prongL.position.set(-0.27, 0.17, 0);
    const prongC = new THREE.Mesh(getBoxGeo(0.16, 0.32, 0.18), lv3BrightMat);
    prongC.position.set(0, 0.21, 0);
    const prongR = new THREE.Mesh(getBoxGeo(0.15, 0.24, 0.16), lv3GoldMat);
    prongR.position.set(0.27, 0.17, 0);
    const tipL = new THREE.Mesh(getBoxGeo(0.11, 0.11, 0.11), lv3BrightMat);
    tipL.position.set(-0.27, 0.32, 0);
    const tipR = new THREE.Mesh(getBoxGeo(0.11, 0.11, 0.11), lv3BrightMat);
    tipR.position.set(0.27, 0.32, 0);
    const crownGem = new THREE.Mesh(getBoxGeo(0.14, 0.14, 0.22), lv3GemMat);
    crownGem.position.set(0, 0.02, 0);
    const rankMotes = [];
    for (let i = 0; i < 2; i++) {
      const mote = new THREE.Mesh(getBoxGeo(0.12, 0.12, 0.12), lv3BrightMat);
      rankLv3Group.add(mote);
      rankMotes.push(mote);
    }
    rankLv3Group.add(crownBase, prongL, prongC, prongR, tipL, tipR, crownGem);
    rankLv3Group.visible = false;

    rankBadge.add(rankLv2Group, rankLv3Group);
    group.add(rankBadge);
    parts.rankBadge = rankBadge;
    parts.rankLv2Group = rankLv2Group;
    parts.rankLv3Group = rankLv3Group;
    parts.rankMotes = rankMotes;

    if (role !== Role.DragonRider) {
      const rankRingLv2Mat = getBasicMat('rank_ring_lv2_mat', {
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
      });
      const rankRingLv3Mat = getBasicMat('rank_ring_lv3_mat', {
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      });
      const rrHalf = ringHalf + 0.16;
      const rrLen = Math.max(0.22, rrHalf * 0.5);
      const rrThick = 0.065;
      const rankRing = new THREE.Group();
      rankRing.position.y = 0.05;
      const rankRingMeshes = [];
      const cornerGeoX = getBoxGeo(rrLen, 0.032, rrThick);
      const cornerGeoZ = getBoxGeo(rrThick, 0.032, rrLen);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const barX = new THREE.Mesh(cornerGeoX, rankRingLv2Mat);
          barX.position.set(sx * (rrHalf - rrLen * 0.5), 0, sz * rrHalf);
          const barZ = new THREE.Mesh(cornerGeoZ, rankRingLv2Mat);
          barZ.position.set(sx * rrHalf, 0, sz * (rrHalf - rrLen * 0.5));
          rankRing.add(barX, barZ);
          rankRingMeshes.push(barX, barZ);
        }
      }
      rankRing.visible = false;
      group.add(rankRing);
      parts.rankRing = rankRing;
      parts.rankRingMeshes = rankRingMeshes;
      parts.rankRingLv2Mat = rankRingLv2Mat;
      parts.rankRingLv3Mat = rankRingLv3Mat;
    }
  }

  batchUnitParts(bodyRoot, parts);

  const flashMeshes = [];
  bodyRoot.traverse((mesh) => {
    if (mesh.isMesh && !Array.isArray(mesh.material) && feedbackMats.has(mesh.material)) {
      flashMeshes.push({ mesh, origMat: mesh.material });
    }
  });

  return {
    group,
    side,
    role,
    isTroll: Boolean(isTroll),
    parts,
    hpBar,
    flashMeshes,
    _flashState: 0,
    animPhase: Math.random() * Math.PI * 2,
    deathProgress: 0,
    deathSoulSpawned: false,
    prevX: null,
  };
}

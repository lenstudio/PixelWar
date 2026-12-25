import * as THREE from '../../assets/vendor/three/three.module.min.js';
import { createBuilderContext } from './castle-builder-kit.js';
import {
  buildBartonCastle,
  buildClaraCastle,
  buildHawkeCastle,
  buildGromCastle,
  buildRobinCastle,
  buildIgnisCastle,
  buildElsaCastle,
  buildVickCastle,
  buildLanceCastle,
  buildKahnCastle,
  buildLeahCastle,
  buildTemurCastle,
} from './castle-themes-a.js';
import {
  buildTeslaCastle,
  buildDracoCastle,
  buildFreyaCastle,
  buildMerlinCastle,
  buildUgCastle,
  buildJackCastle,
  buildZeroCastle,
  buildAresCastle,
  buildBrokkCastle,
  buildHuoquCastle,
  buildLiguangCastle,
  buildGabrielCastle,
} from './castle-themes-b.js';

// ============================================================================
// 24 Commander Castle Profiles Registry
// All 24 profiles hide default pyramid tower roofs & central citadel and apply
// bold, vivid wall tints so every commander's fortress is unmistakably distinct.
// ============================================================================

const SLENDER_TALL_TOWERS = Object.freeze({ x: 0.72, y: 1.24, z: 0.72 });
const SQUAT_BASTION_TOWERS = Object.freeze({ x: 1.32, y: 0.84, z: 1.32 });

export const COMMANDER_CASTLE_PROFILES = Object.freeze({
  barton: Object.freeze({
    id: 'barton',
    name: '北境铁砧堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x64748b,
    darkStoneTint: 0x334155,
    roofTint: 0x1e293b,
    trimTint: 0x94a3b8,
    windowGlow: 0xf97316,
    torchColor: 0xf97316,
    build: buildBartonCastle,
  }),
  clara: Object.freeze({
    id: 'clara',
    name: '圣辉修道院',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xfaf6ee,
    darkStoneTint: 0xd9cbb0,
    roofTint: 0xf59e0b,
    trimTint: 0xfef08a,
    windowGlow: 0xfef08a,
    torchColor: 0xfde047,
    build: buildClaraCastle,
  }),
  hawke: Object.freeze({
    id: 'hawke',
    name: '鹰眼要塞',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x6c8299,
    darkStoneTint: 0x3b4c5e,
    roofTint: 0x475569,
    trimTint: 0xfbbf24,
    windowGlow: 0xfde68a,
    torchColor: 0xf59e0b,
    build: buildHawkeCastle,
  }),
  grom: Object.freeze({
    id: 'grom',
    name: '巨魔古石垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x5c6b52,
    darkStoneTint: 0x2f3829,
    roofTint: 0x4d7c0f,
    trimTint: 0xa3e635,
    windowGlow: 0xa3e635,
    torchColor: 0x84cc16,
    build: buildGromCastle,
  }),
  robin: Object.freeze({
    id: 'robin',
    name: '舍伍德林堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: false,
    stoneTint: 0x7c9a68,
    darkStoneTint: 0x4a3b2c,
    roofTint: 0x15803d,
    trimTint: 0x4ade80,
    windowGlow: 0xfef08a,
    torchColor: 0x4ade80,
    build: buildRobinCastle,
  }),
  ignis: Object.freeze({
    id: 'ignis',
    name: '焦炎黑曜塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x26202b,
    darkStoneTint: 0x141018,
    roofTint: 0xea580c,
    trimTint: 0xff5500,
    windowGlow: 0xff5500,
    torchColor: 0xff4500,
    build: buildIgnisCastle,
  }),
  elsa: Object.freeze({
    id: 'elsa',
    name: '极霜冰晶宫',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xe0f2fe,
    darkStoneTint: 0x7dd3fc,
    roofTint: 0x38bdf8,
    trimTint: 0xf0f9ff,
    windowGlow: 0x7dd3fc,
    torchColor: 0x38bdf8,
    build: buildElsaCastle,
  }),
  vick: Object.freeze({
    id: 'vick',
    name: '疫毒炼金堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x4c3d63,
    darkStoneTint: 0x261e36,
    roofTint: 0x16a34a,
    trimTint: 0x4ade80,
    windowGlow: 0x22c55e,
    torchColor: 0x22c55e,
    build: buildVickCastle,
  }),
  lance: Object.freeze({
    id: 'lance',
    name: '赤焰圣骑堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xfaf0e6,
    darkStoneTint: 0xc2a88d,
    roofTint: 0xdc2626,
    trimTint: 0xfbbf24,
    windowGlow: 0xfca5a5,
    torchColor: 0xef4444,
    build: buildLanceCastle,
  }),
  kahn: Object.freeze({
    id: 'kahn',
    name: '狼骑汗帐垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0xc49a6c,
    darkStoneTint: 0x6b4423,
    roofTint: 0xd97706,
    trimTint: 0xfde68a,
    windowGlow: 0xf59e0b,
    torchColor: 0xf97316,
    build: buildKahnCastle,
  }),
  leah: Object.freeze({
    id: 'leah',
    name: '疾风沙城寨',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0xf5d0a9,
    darkStoneTint: 0xc2854c,
    roofTint: 0xdc2626,
    trimTint: 0xfbbf24,
    windowGlow: 0xfacc15,
    torchColor: 0xfbbf24,
    build: buildLeahCastle,
  }),
  temur: Object.freeze({
    id: 'temur',
    name: '苍狼风雕堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x7aa39e,
    darkStoneTint: 0x3b5956,
    roofTint: 0x14b8a6,
    trimTint: 0x5eead4,
    windowGlow: 0x2dd4bf,
    torchColor: 0x14b8a6,
    build: buildTemurCastle,
  }),
  tesla: Object.freeze({
    id: 'tesla',
    name: '雷霆线圈塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0x5c6482,
    darkStoneTint: 0x2c3047,
    roofTint: 0x7c3aed,
    trimTint: 0xd97706,
    windowGlow: 0x67e8f9,
    torchColor: 0x8b5cf6,
    build: buildTeslaCastle,
  }),
  draco: Object.freeze({
    id: 'draco',
    name: '龙脊熔岩堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0x3b2c3d,
    darkStoneTint: 0x1c1221,
    roofTint: 0xc026d3,
    trimTint: 0xff5500,
    windowGlow: 0xff5500,
    torchColor: 0xd946ef,
    build: buildDracoCastle,
  }),
  freya: Object.freeze({
    id: 'freya',
    name: '女武神翼殿',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0xc8b5c2,
    darkStoneTint: 0x5c3a4d,
    roofTint: 0xec4899,
    trimTint: 0xfbbf24,
    windowGlow: 0xfde68a,
    torchColor: 0xf472b6,
    build: buildFreyaCastle,
  }),
  merlin: Object.freeze({
    id: 'merlin',
    name: '星穹观星塔',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x3b3570,
    darkStoneTint: 0x1e1a42,
    roofTint: 0x4f46e5,
    trimTint: 0xfde047,
    windowGlow: 0x818cf8,
    torchColor: 0x6366f1,
    build: buildMerlinCastle,
  }),
  ug: Object.freeze({
    id: 'ug',
    name: '毒泥巨魔巢',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x7a623c,
    darkStoneTint: 0x3d2e19,
    roofTint: 0x65a30d,
    trimTint: 0xfef9c3,
    windowGlow: 0x84cc16,
    torchColor: 0x84cc16,
    build: buildUgCastle,
  }),
  jack: Object.freeze({
    id: 'jack',
    name: '命运骰子楼',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0x8b5cf6,
    darkStoneTint: 0x4c1d95,
    roofTint: 0xe11d48,
    trimTint: 0xfde047,
    windowGlow: 0xfde047,
    torchColor: 0xe11d48,
    build: buildJackCastle,
  }),
  zero: Object.freeze({
    id: 'zero',
    name: '镜像棱镜堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x1e2430,
    darkStoneTint: 0x0f131a,
    roofTint: 0x38bdf8,
    trimTint: 0xe2e8f0,
    windowGlow: 0x38bdf8,
    torchColor: 0x38bdf8,
    build: buildZeroCastle,
  }),
  ares: Object.freeze({
    id: 'ares',
    name: '血铁战神垒',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: false,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x2b1d22,
    darkStoneTint: 0x170d10,
    roofTint: 0xdc2626,
    trimTint: 0xff2424,
    windowGlow: 0xff2424,
    torchColor: 0xef4444,
    build: buildAresCastle,
  }),
  brokk: Object.freeze({
    id: 'brokk',
    name: '矮人符文锻堡',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SQUAT_BASTION_TOWERS,
    stoneTint: 0x8a8178,
    darkStoneTint: 0x423d38,
    roofTint: 0x78716c,
    trimTint: 0xfbbf24,
    windowGlow: 0xfbbf24,
    torchColor: 0xf59e0b,
    build: buildBrokkCastle,
  }),
  huoqu: Object.freeze({
    id: 'huoqu',
    name: '冠军侯汉阙',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'front',
    hideCrenels: true,
    stoneTint: 0xb85a46,
    darkStoneTint: 0x5c231a,
    roofTint: 0x134e4a,
    trimTint: 0xf59e0b,
    windowGlow: 0xf59e0b,
    torchColor: 0xf97316,
    build: buildHuoquCastle,
  }),
  liguang: Object.freeze({
    id: 'liguang',
    name: '飞将烽火台',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: 'all',
    hideCrenels: true,
    stoneTint: 0x9e9580,
    darkStoneTint: 0x575246,
    roofTint: 0x575246,
    trimTint: 0xd97706,
    windowGlow: 0xff6b00,
    torchColor: 0xff6b00,
    build: buildLiguangCastle,
  }),
  gabriel: Object.freeze({
    id: 'gabriel',
    name: '炽天使圣殿',
    hideDefaultRoofs: true,
    hideDefaultCitadel: true,
    hideCornerTowers: false,
    hideCrenels: true,
    towerScale: SLENDER_TALL_TOWERS,
    stoneTint: 0xf8fafc,
    darkStoneTint: 0xcbd5e1,
    roofTint: 0x3b82f6,
    trimTint: 0xfbbf24,
    windowGlow: 0x60a5fa,
    torchColor: 0x60a5fa,
    build: buildGabrielCastle,
  }),
});

export function getCommanderCastleProfile(commanderId) {
  if (!commanderId) return null;
  return COMMANDER_CASTLE_PROFILES[commanderId] || null;
}

// ============================================================================
// Material Tinting & Lifecycle API
// ============================================================================

function tintMaterials(target, colorHex, setEmissive = false) {
  if (!target || colorHex == null) return;
  const list = Array.isArray(target) ? target : [target];
  for (let i = 0; i < list.length; i++) {
    const m = list[i];
    if (!m) continue;
    if (m.color) m.color.setHex(colorHex);
    if (setEmissive && m.emissive) m.emissive.setHex(colorHex);
  }
}

function applyThemeTints(castleObj, profile) {
  const tm = castleObj?.themeMaterials;
  const side = castleObj?.side ?? 0;

  if (!profile) {
    if (tm) {
      tintMaterials(tm.stone, 0xd4d0c8);
      tintMaterials(tm.darkStone, 0xa8a49c);
      tintMaterials(tm.roof, side === 0 ? 0x2563eb : 0xdc2626);
      tintMaterials(tm.trim, side === 0 ? 0x93c5fd : 0xfca5a5);
      tintMaterials(tm.windowGlow, 0xfef08a, true);
      tintMaterials(tm.torchGlow, 0xf97316);
    }
    return;
  }

  if (tm) {
    // The masonry texture already darkens the tint. Leave enough contrast to
    // read the blocks on obsidian, iron, and other dark styles at battle zoom.
    const light = new THREE.Color(0xffffff);
    tintMaterials(tm.stone, new THREE.Color(profile.stoneTint).lerp(light, 0.09).getHex());
    tintMaterials(tm.darkStone, new THREE.Color(profile.darkStoneTint).lerp(light, 0.05).getHex());
    tintMaterials(tm.roof, profile.roofTint);
    tintMaterials(tm.trim, profile.trimTint);
    tintMaterials(tm.windowGlow, profile.windowGlow, true);
    tintMaterials(tm.torchGlow, profile.torchColor);
  } else {
    tintMaterials(castleObj.roofWoolMat, profile.roofTint);
    tintMaterials(castleObj.trimMat, profile.trimTint);
    tintMaterials(castleObj.windowMat, profile.windowGlow, true);
    if (Array.isArray(castleObj.braziers)) {
      for (const b of castleObj.braziers) {
        if (b?.outerFlame?.material?.color) {
          b.outerFlame.material.color.setHex(profile.torchColor);
        }
      }
    }
  }
}

export function disposeCommanderCastleDecor(castleObj) {
  if (!castleObj) return;
  if (typeof castleObj.setCastleStructureConfig === 'function') {
    castleObj.setCastleStructureConfig(null);
  } else {
    castleObj.setDefaultRoofVisibility?.(true, true);
  }

  const prev = castleObj._commanderCastleDecor;
  if (prev) {
    if (prev.baseGroup && prev.baseGroup.parent) {
      prev.baseGroup.parent.remove(prev.baseGroup);
    }
    if (prev.upperGroup && prev.upperGroup.parent) {
      prev.upperGroup.parent.remove(prev.upperGroup);
    }
    if (prev.geometries) {
      for (const g of prev.geometries) {
        if (g && typeof g.dispose === 'function') g.dispose();
      }
    }
    if (prev.materials) {
      for (const m of prev.materials) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    }
  }
  castleObj._commanderCastleDecor = null;
  castleObj._commanderCastleAnim = null;
  castleObj._commanderCastleProfile = null;
}

export function applyCommanderCastleArchitecture(castleObj, commander) {
  if (!castleObj) return null;
  const commanderId = typeof commander === 'string' ? commander : commander?.id;
  const profile = getCommanderCastleProfile(commanderId);
  if (profile && castleObj._commanderCastleProfile === profile) return profile;

  disposeCommanderCastleDecor(castleObj);
  applyThemeTints(castleObj, profile);
  if (!profile) {
    if (typeof castleObj.setCastleStructureConfig === 'function') {
      castleObj.setCastleStructureConfig(null);
    } else {
      castleObj.setDefaultRoofVisibility?.(true, true);
    }
    return null;
  }

  if (typeof castleObj.setCastleStructureConfig === 'function') {
    castleObj.setCastleStructureConfig({
      hideDefaultRoofs: !!profile.hideDefaultRoofs,
      hideDefaultCitadel: !!profile.hideDefaultCitadel,
      hideCornerTowers: profile.hideCornerTowers || false,
      hideCrenels: !!profile.hideCrenels,
      towerScale: profile.towerScale || { x: 1, y: 1, z: 1 },
    });
  } else {
    castleObj.setDefaultRoofVisibility?.(!profile.hideDefaultRoofs, !profile.hideDefaultCitadel);
  }

  const ctx = createBuilderContext(castleObj, profile);
  profile.build(ctx);

  const baseHost = castleObj.structureRoot || castleObj.group;
  const upperHost = castleObj.keepUpper || castleObj.group;
  if (baseHost) baseHost.add(ctx.base);
  if (upperHost) {
    if (upperHost === castleObj.group) {
      ctx.upper.position.y = 0;
    }
    upperHost.add(ctx.upper);
  }

  castleObj._commanderCastleDecor = {
    commanderId: profile.id,
    baseGroup: ctx.base,
    upperGroup: ctx.upper,
    geometries: Array.from(ctx.geoCache.values()),
    materials: Array.from(ctx.matCache.values()),
  };
  castleObj._commanderCastleAnim = ctx.anims;
  castleObj._commanderCastleProfile = profile;
  return profile;
}

export function updateCommanderCastleDecor(castleObj, t = 0, dt = 0.016) {
  const anims = castleObj?._commanderCastleAnim;
  if (!anims || anims.length === 0) return;
  const safeDt = Math.min(0.05, Math.max(0, dt || 0.016));

  for (let i = 0; i < anims.length; i++) {
    const a = anims[i];
    switch (a.type) {
      case 'spinY':
        if (a.obj) a.obj.rotation.y += a.speed * safeDt;
        break;
      case 'spinX':
        if (a.obj) a.obj.rotation.x += a.speed * safeDt;
        break;
      case 'spinZ':
        if (a.obj) a.obj.rotation.z += a.speed * safeDt;
        break;
      case 'spinXYZ':
        if (a.obj) {
          a.obj.rotation.x += (a.sx || 0) * safeDt;
          a.obj.rotation.y += (a.sy || 0) * safeDt;
          a.obj.rotation.z += (a.sz || 0) * safeDt;
        }
        break;
      case 'bob':
        if (a.obj) {
          a.obj.position.y = a.baseY + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'orbit':
        if (a.obj) {
          const ang = t * a.speed + (a.phase || 0);
          a.obj.position.x = a.cx + Math.cos(ang) * a.radius;
          a.obj.position.z = a.cz + Math.sin(ang) * a.radius;
          a.obj.position.y = a.cy + Math.sin(ang * 1.7) * (a.bobAmp || 0.3);
          a.obj.rotation.y = -ang;
        }
        break;
      case 'pulse':
        if (a.mat && 'emissiveIntensity' in a.mat) {
          a.mat.emissiveIntensity = a.base + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'swayY':
        if (a.obj) {
          a.obj.rotation.y = (a.baseY || 0) + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      case 'swayZ':
        if (a.obj) {
          a.obj.rotation.z = (a.baseZ || 0) + Math.sin(t * a.speed + (a.phase || 0)) * a.amp;
        }
        break;
      default:
        break;
    }
  }
}

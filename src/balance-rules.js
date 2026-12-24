/**
 * 正式服与压测台共享的平衡规则配置（纯 ES 模块，无 DOM / 压测台依赖）
 *
 * 继承链：v1 -> v2 -> v3 -> v4 -> v5 -> v6 -> rework_v8 -> rework_v8_showcase -> rework_v8_formation
 * 注意：不继承 v7（Brokk 巨魔血量 0.65 单变量实验），也不包含压测台专用的 economyWeights。
 */

export const RULES_MODES = Object.freeze({
  CLASSIC: 'classic',
  V8_SHOWCASE: 'rework_v8_showcase',
  V8_FORMATION: 'rework_v8_formation',
});

export const DEFAULT_RULES_MODE = RULES_MODES.V8_SHOWCASE;

export const PRODUCTION_RULES_OPTIONS = Object.freeze([
  Object.freeze({
    id: RULES_MODES.V8_SHOWCASE,
    label: 'v8 观赏性整合（默认 · 7兵种）',
    shortLabel: 'v8 整合',
    description: '正式 7 兵种（盾/步/骑/弓/术/牧/龙）、无保护罩、新相克、24 统帅特化、自然龙卷风 0.82x。',
  }),
  Object.freeze({
    id: RULES_MODES.V8_FORMATION,
    label: 'v8 阵法试点（实验）',
    shortLabel: 'v8 阵法',
    description: '在 v8 整合基础上开启 Brokk / Huoqu / Tesla 分兵种指挥。',
  }),
  Object.freeze({
    id: RULES_MODES.CLASSIC,
    label: '经典规则（旧版）',
    shortLabel: '经典规则',
    description: '保留旧版规则标记供对照或回退。',
  }),
]);

export function normalizeRulesMode(mode) {
  if (mode === RULES_MODES.CLASSIC) return RULES_MODES.CLASSIC;
  if (mode === RULES_MODES.V8_FORMATION) return RULES_MODES.V8_FORMATION;
  if (mode === RULES_MODES.V8_SHOWCASE) return RULES_MODES.V8_SHOWCASE;
  return DEFAULT_RULES_MODE;
}

export function resolveRulesMode(ruleSet, formationPilot = false) {
  if (ruleSet === RULES_MODES.CLASSIC) {
    return RULES_MODES.CLASSIC;
  }
  return formationPilot ? RULES_MODES.V8_FORMATION : RULES_MODES.V8_SHOWCASE;
}

/**
 * 实验方案 v1（rework_v1）
 */
export const REWORK_V1_CONFIG = Object.freeze({
  id: 'rework_v1',
  label: '实验方案 v1（牧师/术士分拆 + 无保护罩 + 新相克）',
  disableShield: true,

  // 相对正式服 ROLE_META 的倍率覆写
  roleMults: Object.freeze({
    // 盾兵: 移速 16 -> 18.5
    0: Object.freeze({ moveSpeedMult: 18.5 / 16.0 }),
    // 骑兵: hp 85 -> 108
    1: Object.freeze({ hpMult: 108 / 85 }),
    // 弓手: range 125 -> 112, attackInterval 0.5 -> 0.56
    2: Object.freeze({ rangeMult: 112 / 125, attackIntervalMult: 0.56 / 0.5 }),
    // 术士 (底层 Role.Mage): hp 55 -> 50, damage 12 -> 14, moveSpeed 9 -> 9.5, range 65 -> 72, interval 1.6 -> 1.5
    3: Object.freeze({ hpMult: 50 / 55, damageMult: 14 / 12, moveSpeedMult: 9.5 / 9.0, rangeMult: 72 / 65, attackIntervalMult: 1.5 / 1.6 }),
    // 龙骑: hp 140 -> 130, trainingTime 12 -> 9.5
    4: Object.freeze({ hpMult: 130 / 140, trainingTimeMult: 9.5 / 12.0 }),
  }),

  // 牧师 (从 Mage 分拆，纯辅助无攻击魔法、无保护罩)
  priest: Object.freeze({
    hp: 55,
    moveSpeed: 10.0,
    range: 72.0,
    attackInterval: 1.8,
    trainingTime: 5.5,
    populationCost: 5,
    supportRange: 72.0,
    healAmount: 15,
    healCooldown: 4.5,
    healLockout: 1.8,
    cleanseCooldown: 4.5,
    atkSpdCooldown: 6.0,
    atkSpdDuration: 5.0,
    atkSpdIntervalMult: 0.82,
    moveSpdCooldown: 6.0,
    moveSpdDuration: 5.0,
    moveSpdMult: 1.22,
    rangeCooldown: 6.5,
    rangeDuration: 5.0,
    rangeMult: 1.15,
    maxBuffTargets: 3,
  }),

  // 术士 (复用 Role.Mage，纯属性魔法输出，分单体与范围)
  warlock: Object.freeze({
    baseDamage: 14,
    attackInterval: 1.5,
    singleMult: 1.25, // 火/冰/雷 单体爆发
    aoeRadius: 22.0,  // 毒/风/土 范围 AoE
    aoeMult: 0.72,
    aoeMaxTargets: 4,
    // 0:Fire, 1:Poison, 2:Ice, 3:Earth, 4:Wind, 5:Thunder
    aoeElements: Object.freeze([1, 3, 4]),
  }),

  // 兵种相克补偿倍率（叠加在正式服 simulation.js 现有系数之上）
  counters: Object.freeze({
    // 骑兵取消原有 1.2x 物理易伤
    cavalryPhysVulnFix: 1 / 1.2,
    // 骑兵冲锋状态额外箭矢减伤
    cavalryChargeArrowMult: 0.75,
    // 骑兵对后排 (弓/术士/牧师) 近战加成
    cavalryVsBacklineMult: 1.35,
    // 盾兵抗箭矢微调 (0.4 -> 0.35)
    shieldArrowMult: 0.35 / 0.4,
    // 弓手防空 (对龙骑) 与点杀法系
    bowVsDragonMult: 1.35,
    bowVsWarlockPriestMult: 1.35 / 1.5, // 原版已有 arrow->Mage 1.5x，这里调为净 1.35x
    // 魔法对各兵种净倍率修正
    magicVsShieldMult: 1.6 / 1.5,  // 原版 1.5x -> 1.6x
    magicVsBowMult: 0.9 / (2 / 3), // 原版 0.67x -> 0.9x
    magicVsCavalryMult: 0.5 / (1 / 3), // 原版 0.33x -> 0.5x
    // 原版龙骑完全魔免，rework_v1 改为 0.65x 高魔抗伤害（允许术士补刀防空）
    magicVsDragonDirectMult: 0.65,
  }),
});

/**
 * 实验方案 v2（rework_v2）
 */
export const REWORK_V2_CONFIG = Object.freeze({
  id: 'rework_v2',
  label: '实验方案 v2（降术士AoE + 强骑兵盾兵 + 调巨魔/龙卷风）',
  disableShield: true,
  trollHpMult: 0.8,
  maxTornadoes: 2,
  tornadoExtraDecay: 0.35,

  roleMults: Object.freeze({
    // 盾兵: hp 90 -> 110, moveSpeed 16 -> 18.5
    0: Object.freeze({ hpMult: 110 / 90, moveSpeedMult: 18.5 / 16.0 }),
    // 骑兵: hp 85 -> 120, damage 14 -> 18, populationCost 6 -> 5 (-1)
    1: Object.freeze({ hpMult: 120 / 85, damageMult: 18 / 14, populationCostDelta: -1 }),
    // 弓手: range 125 -> 112, attackInterval 0.5 -> 0.56
    2: Object.freeze({ rangeMult: 112 / 125, attackIntervalMult: 0.56 / 0.5 }),
    // 术士 (Role.Mage): hp 55 -> 50, damage 12 -> 11, moveSpeed 9 -> 9.5, range 65 -> 72, interval 1.6 -> 1.75
    3: Object.freeze({ hpMult: 50 / 55, damageMult: 11 / 12, moveSpeedMult: 9.5 / 9.0, rangeMult: 72 / 65, attackIntervalMult: 1.75 / 1.6 }),
    // 龙骑: hp 140 -> 130, trainingTime 12 -> 9.5
    4: Object.freeze({ hpMult: 130 / 140, trainingTimeMult: 9.5 / 12.0 }),
  }),

  priest: REWORK_V1_CONFIG.priest,

  warlock: Object.freeze({
    baseDamage: 11,
    attackInterval: 1.75,
    singleMult: 1.20,
    aoeRadius: 22.0,
    aoeMult: 0.55,
    aoeMaxTargets: 3,
    aoeElements: Object.freeze([1, 3, 4]),
  }),

  counters: Object.freeze({
    cavalryPhysVulnFix: 1 / 1.2,
    cavalryChargeArrowMult: 0.60,
    cavalryVsBacklineMult: 1.35,
    shieldArrowMult: 0.28 / 0.4,
    bowVsDragonMult: 1.35,
    bowVsWarlockPriestMult: 1.35 / 1.5,
    magicVsShieldMult: 1.6 / 1.5,
    magicVsBowMult: 0.9 / (2 / 3),
    magicVsCavalryMult: 0.35 / (1 / 3),
    magicVsDragonDirectMult: 0.65,
  }),
});

/**
 * 实验方案 v3（rework_v3）
 */
export const REWORK_V3_CONFIG = Object.freeze({
  id: 'rework_v3',
  label: '实验方案 v3（底层收尾 + 9统帅调优 + 龙卷风降频）',
  disableShield: true,
  trollHpMult: 0.8,
  maxTornadoes: 1,
  tornadoExtraDecay: 0.85,

  roleMults: Object.freeze({
    0: Object.freeze({ hpMult: 110 / 90, moveSpeedMult: 18.5 / 16.0 }),
    1: Object.freeze({ hpMult: 120 / 85, damageMult: 18 / 14, populationCostDelta: -1 }),
    2: Object.freeze({ rangeMult: 112 / 125, attackIntervalMult: 0.62 / 0.5 }),
    3: Object.freeze({ hpMult: 50 / 55, damageMult: 1.0, moveSpeedMult: 9.5 / 9.0, rangeMult: 72 / 65, attackIntervalMult: 1.75 / 1.6 }),
    4: Object.freeze({ hpMult: 130 / 140, trainingTimeMult: 9.5 / 12.0 }),
  }),

  priest: REWORK_V1_CONFIG.priest,

  warlock: Object.freeze({
    baseDamage: 12,
    attackInterval: 1.75,
    singleMult: 1.20,
    aoeRadius: 22.0,
    aoeMult: 0.55,
    aoeMaxTargets: 3,
    aoeElements: Object.freeze([1, 3, 4]),
  }),

  counters: REWORK_V2_CONFIG.counters,

  commanderMods: Object.freeze({
    grom: Object.freeze({ outgoingDmgMult: 0.84, incomingDmgMult: 1.14, trollHpMult: 0.78, skillCooldownMult: 1.20 }),
    ignis: Object.freeze({ outgoingDmgMult: 0.87, incomingDmgMult: 1.12, skillCooldownMult: 1.20 }),
    brokk: Object.freeze({ outgoingDmgMult: 0.88, incomingDmgMult: 1.12, trollHpMult: 0.82 }),
    tesla: Object.freeze({ outgoingDmgMult: 0.89, incomingDmgMult: 1.10, skillCooldownMult: 1.18 }),
    huoqu: Object.freeze({ outgoingDmgMult: 1.26, incomingDmgMult: 0.84, trainTimeMult: 0.88, skillCooldownMult: 0.80 }),
    lance: Object.freeze({ outgoingDmgMult: 1.20, incomingDmgMult: 0.86, trainTimeMult: 0.92, skillCooldownMult: 0.82 }),
    freya: Object.freeze({ outgoingDmgMult: 1.18, incomingDmgMult: 0.88, skillCooldownMult: 0.82 }),
    gabriel: Object.freeze({ outgoingDmgMult: 1.15, incomingDmgMult: 0.84, skillCooldownMult: 0.85 }),
    robin: Object.freeze({ outgoingDmgMult: 1.14, incomingDmgMult: 0.90, skillCooldownMult: 0.85 }),
  }),
});

/**
 * 实验方案 v4（rework_v4）
 */
export const REWORK_V4_CONFIG = Object.freeze({
  ...REWORK_V3_CONFIG,
  id: 'rework_v4',
  label: '实验方案 v4（v3 + 新增 3人口/2s 轻步兵反骑）',
  infantry: Object.freeze({
    hp: 60,
    damage: 9,
    attackInterval: 0.85,
    moveSpeed: 20.0,
    range: 13.0,
    trainingTime: 2.0,
    populationCost: 3,
    vsCavalryMult: 1.40,
    vsAoeDragonMult: 1.20,
  }),
});

/**
 * 实验方案 v5（rework_v5）
 */
export const REWORK_V5_CONFIG = Object.freeze({
  ...REWORK_V4_CONFIG,
  id: 'rework_v5',
  label: '实验方案 v5（7兵种 + 24统帅激进特化与强相克）',

  infantry: Object.freeze({
    hp: 70,
    damage: 9,
    attackInterval: 0.85,
    moveSpeed: 22.0,
    range: 13.0,
    trainingTime: 2.0,
    populationCost: 3,
    vsCavalryMult: 1.45,
    vsAoeDragonMult: 1.25,
  }),

  counters: Object.freeze({
    cavalryPhysVulnFix: 1 / 1.2,
    cavalryChargeArrowMult: 0.60,
    cavalryVsBacklineMult: 1.45,
    shieldArrowMult: 0.28 / 0.4,
    bowVsDragonMult: 1.45,
    bowVsWarlockPriestMult: 1.35 / 1.5,
    magicVsShieldMult: 1.70 / 1.5,
    magicVsBowMult: 0.9 / (2 / 3),
    magicVsCavalryMult: 0.35 / (1 / 3),
    magicVsDragonDirectMult: 0.65,
  }),

  // 24 位统帅激进特化配置
  commanderProfiles: Object.freeze({
    // 铁壁固守系
    barton:  Object.freeze({ shieldClass: 'shield',   mageClass: 'priest',  weights: [45, 5, 25, 20, 5],  outgoingDmgMult: 1.05, incomingDmgMult: 0.95 }),
    clara:   Object.freeze({ shieldClass: 'mixed',    mageClass: 'priest',  weights: [35, 10, 20, 30, 5], outgoingDmgMult: 0.98, incomingDmgMult: 0.96 }),
    hawke:   Object.freeze({ shieldClass: 'shield',   mageClass: 'priest',  weights: [35, 5, 40, 15, 5],  outgoingDmgMult: 1.00, incomingDmgMult: 0.98 }),
    grom:    Object.freeze({ shieldClass: 'shield',   mageClass: 'priest',  weights: [50, 5, 20, 20, 5],  outgoingDmgMult: 0.80, incomingDmgMult: 1.18, trollHpMult: 0.72, skillCooldownMult: 1.25 }),
    brokk:   Object.freeze({ shieldClass: 'shield',   mageClass: 'mixed',   weights: [45, 5, 25, 20, 5],  outgoingDmgMult: 0.92, incomingDmgMult: 1.08, trollHpMult: 0.82 }),

    // 远程火力与元素系
    robin:   Object.freeze({ shieldClass: 'shield',   mageClass: 'priest',  weights: [20, 5, 55, 15, 5],  outgoingDmgMult: 1.16, incomingDmgMult: 0.90, skillCooldownMult: 0.85 }),
    ignis:   Object.freeze({ shieldClass: 'infantry', mageClass: 'warlock', weights: [20, 5, 30, 40, 5],  outgoingDmgMult: 0.86, incomingDmgMult: 1.14, skillCooldownMult: 1.20 }),
    elsa:    Object.freeze({ shieldClass: 'shield',   mageClass: 'warlock', weights: [25, 5, 30, 35, 5],  outgoingDmgMult: 0.96, incomingDmgMult: 1.02 }),
    vick:    Object.freeze({ shieldClass: 'infantry', mageClass: 'warlock', weights: [25, 5, 20, 45, 5],  outgoingDmgMult: 1.12, incomingDmgMult: 0.92 }),
    liguang: Object.freeze({ shieldClass: 'shield',   mageClass: 'priest',  weights: [30, 5, 45, 15, 5],  outgoingDmgMult: 0.92, incomingDmgMult: 1.06 }),

    // 骑兵突击与快攻系
    lance:   Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [15, 55, 10, 15, 5], outgoingDmgMult: 1.22, incomingDmgMult: 0.85, trainTimeMult: 0.90, skillCooldownMult: 0.80 }),
    kahn:    Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [55, 20, 10, 15, 0], outgoingDmgMult: 1.10, incomingDmgMult: 0.92, trainTimeMult: 0.85 }),
    leah:    Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [35, 35, 15, 10, 5], outgoingDmgMult: 0.92, incomingDmgMult: 1.06 }),
    temur:   Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [15, 40, 30, 10, 5], outgoingDmgMult: 1.00, incomingDmgMult: 0.98 }),
    huoqu:   Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [10, 45, 35, 10, 0], outgoingDmgMult: 1.32, incomingDmgMult: 0.82, trainTimeMult: 0.85, skillCooldownMult: 0.78 }),

    // 奥术法阵与龙骑制空系
    tesla:   Object.freeze({ shieldClass: 'shield',   mageClass: 'warlock', weights: [20, 5, 20, 50, 5],  outgoingDmgMult: 0.90, incomingDmgMult: 1.10, skillCooldownMult: 1.15 }),
    draco:   Object.freeze({ shieldClass: 'infantry', mageClass: 'warlock', weights: [25, 5, 15, 15, 40], outgoingDmgMult: 0.95, incomingDmgMult: 1.02 }),
    freya:   Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [15, 30, 10, 15, 30], outgoingDmgMult: 1.16, incomingDmgMult: 0.88, skillCooldownMult: 0.82 }),
    merlin:  Object.freeze({ shieldClass: 'shield',   mageClass: 'mixed',   weights: [25, 5, 15, 45, 10], outgoingDmgMult: 0.92, incomingDmgMult: 1.06 }),
    gabriel: Object.freeze({ shieldClass: 'shield',   mageClass: 'mixed',   weights: [30, 5, 20, 35, 10], outgoingDmgMult: 1.18, incomingDmgMult: 0.84, skillCooldownMult: 0.82 }),

    // 奇招怪杰系
    ug:      Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [45, 10, 20, 20, 5], outgoingDmgMult: 1.02, incomingDmgMult: 0.98 }),
    jack:    Object.freeze({ shieldClass: 'mixed',    mageClass: 'mixed',   weights: [25, 20, 25, 15, 15], outgoingDmgMult: 1.00, incomingDmgMult: 0.98 }),
    zero:    Object.freeze({ shieldClass: 'mixed',    mageClass: 'mixed',   weights: [25, 20, 25, 15, 15], outgoingDmgMult: 1.00, incomingDmgMult: 0.98 }),
    ares:    Object.freeze({ shieldClass: 'infantry', mageClass: 'priest',  weights: [35, 40, 10, 10, 5], outgoingDmgMult: 1.18, incomingDmgMult: 0.88, skillCooldownMult: 0.82 }),
  }),
});

/**
 * 实验方案 v6（rework_v6）
 */
export const REWORK_V6_CONFIG = Object.freeze({
  ...REWORK_V5_CONFIG,
  id: 'rework_v6',
  label: '实验方案 v6（v5 终版收尾：微调 4 离群统帅）',
  commanderProfiles: Object.freeze({
    ...REWORK_V5_CONFIG.commanderProfiles,
    brokk:   Object.freeze({ ...REWORK_V5_CONFIG.commanderProfiles.brokk,   outgoingDmgMult: 0.78, incomingDmgMult: 1.20, trollHpMult: 0.72 }),
    gabriel: Object.freeze({ ...REWORK_V5_CONFIG.commanderProfiles.gabriel, outgoingDmgMult: 0.98, incomingDmgMult: 1.00, skillCooldownMult: 1.00 }),
    grom:    Object.freeze({ ...REWORK_V5_CONFIG.commanderProfiles.grom,    outgoingDmgMult: 0.72, incomingDmgMult: 1.24, trollHpMult: 0.65, skillCooldownMult: 1.30 }),
    leah:    Object.freeze({ ...REWORK_V5_CONFIG.commanderProfiles.leah,    outgoingDmgMult: 1.22, incomingDmgMult: 0.84, trainTimeMult: 0.88, skillCooldownMult: 0.80 }),
    kahn:    Object.freeze({ ...REWORK_V5_CONFIG.commanderProfiles.kahn,    outgoingDmgMult: 1.15, incomingDmgMult: 0.89, trainTimeMult: 0.82 }),
  }),
});

const BROKK_PASSIVE_TUNING = Object.freeze({ trollDrMax: 0.16 });
const BROKK_ACTIVE_TUNING = Object.freeze({ skillHealShields: 14 });
const BROKK_COMP_PROFILES = Object.freeze({
  ...REWORK_V6_CONFIG.commanderProfiles,
  // 盾兵 / 骑兵 / 弓手 / 牧师与术士 / 龙骑
  brokk: Object.freeze({ ...REWORK_V6_CONFIG.commanderProfiles.brokk, weights: Object.freeze([35, 10, 25, 25, 5]) }),
});

export const REWORK_V8_COMBO = Object.freeze({
  ...REWORK_V6_CONFIG,
  id: 'rework_v8',
  label: 'v8 组合 · 被动 + 主动 + 配兵',
  commanderSpecOverrides: Object.freeze({ brokk: Object.freeze({ ...BROKK_PASSIVE_TUNING, ...BROKK_ACTIVE_TUNING }) }),
  commanderProfiles: BROKK_COMP_PROFILES,
});

export const REWORK_V8_SHOWCASE = Object.freeze({
  ...REWORK_V8_COMBO,
  id: 'rework_v8_showcase',
  label: 'v8 观赏性整合 · 龙卷风 / 轻步兵 / 施法时机',
  naturalTornadoLifeMult: 0.82,
  infantry: Object.freeze({ ...REWORK_V8_COMBO.infantry, recoilMult: 0.85 }),
  commanderSpecOverrides: Object.freeze({
    brokk: Object.freeze({
      ...REWORK_V8_COMBO.commanderSpecOverrides.brokk,
      aiMinWoundedShields: 2,
      aiEmergencySummonRange: 80,
    }),
  }),
});

export const REWORK_V8_FORMATION = Object.freeze({
  ...REWORK_V8_SHOWCASE,
  id: 'rework_v8_formation',
  label: 'v8 阵法试点 · Brokk / Huoqu / Tesla 分兵种指挥',
  formationRoleOrders: true,
});

export function getProductionReworkConfig(mode) {
  if (mode === RULES_MODES.V8_SHOWCASE) return REWORK_V8_SHOWCASE;
  if (mode === RULES_MODES.V8_FORMATION) return REWORK_V8_FORMATION;
  return null;
}

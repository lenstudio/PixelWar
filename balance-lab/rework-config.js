import {
  REWORK_V1_CONFIG,
  REWORK_V2_CONFIG,
  REWORK_V3_CONFIG,
  REWORK_V4_CONFIG,
  REWORK_V5_CONFIG,
  REWORK_V6_CONFIG,
  REWORK_V8_COMBO,
  REWORK_V8_SHOWCASE as BASE_REWORK_V8_SHOWCASE,
  REWORK_V8_FORMATION as BASE_REWORK_V8_FORMATION,
} from '../src/balance-rules.js';

export {
  REWORK_V1_CONFIG,
  REWORK_V2_CONFIG,
  REWORK_V3_CONFIG,
  REWORK_V4_CONFIG,
  REWORK_V5_CONFIG,
  REWORK_V6_CONFIG,
};

/**
 * 压测台专用扩展：v7（Brokk 巨魔血量单变量）、economyWeights 及各项实验方案
 * 核心生产规则从 ../src/balance-rules.js 导入，确保零分叉。
 */
export const REWORK_V7_CONFIG = Object.freeze({
  ...REWORK_V6_CONFIG,
  id: 'rework_v7',
  label: '实验方案 v7（Brokk 巨魔血量单变量）',
  commanderProfiles: Object.freeze({
    ...REWORK_V6_CONFIG.commanderProfiles,
    brokk: Object.freeze({ ...REWORK_V6_CONFIG.commanderProfiles.brokk, trollHpMult: 0.65 }),
  }),
});

const BROKK_PASSIVE_TUNING = Object.freeze({ trollDrMax: 0.16 });
const BROKK_ACTIVE_TUNING = Object.freeze({ skillHealShields: 14 });
const BROKK_COMP_PROFILES = REWORK_V8_COMBO.commanderProfiles;

const LAB_ECONOMY_WEIGHTS = Object.freeze({
  cav_rush: Object.freeze([15, 70, 15, 0, 0]),
  arrow_rain: Object.freeze([35, 0, 55, 10, 0]),
});

const REWORK_V8_SHOWCASE = Object.freeze({
  ...BASE_REWORK_V8_SHOWCASE,
  label: 'v8 观赏性整合 · 龙卷风 / 轻步兵 / 施法时机 / 流派配兵',
  economyWeights: LAB_ECONOMY_WEIGHTS,
});

const REWORK_V8_FORMATION = Object.freeze({
  ...BASE_REWORK_V8_FORMATION,
  label: 'v8 阵法实验 · Brokk / Huoqu / Tesla 分兵种指挥',
  economyWeights: LAB_ECONOMY_WEIGHTS,
});

const NEXT_ROUND_EXPERIMENTS = Object.freeze([
  REWORK_V8_FORMATION,
  Object.freeze({ ...REWORK_V8_FORMATION, id: 'rework_v8_brace', label: '专项 · 盾兵迎面架盾', frontalShieldBrace: true }),
  Object.freeze({ ...REWORK_V8_FORMATION, id: 'rework_v8_troll_suppression', label: '专项 · 术士火毒抑制巨魔自愈', trollAntiRegen: Object.freeze({ duration: 3, multiplier: 0.75 }) }),
  Object.freeze({ ...REWORK_V8_FORMATION, id: 'rework_v8_elemental_arrows', label: '专项 · 火毒属性箭压盾', shieldArrowEffectMultiplier: 0.5 }),
  Object.freeze({ ...REWORK_V8_FORMATION, id: 'rework_v8_strategy_caps', label: '专项 · 统帅谋略上限', strategyCaps: Object.freeze({ brokk: 90, huoqu: 105, tesla: 110 }) }),
  Object.freeze({ ...REWORK_V8_FORMATION, id: 'rework_v8_population_caps', label: '专项 · 统帅人口上限', populationCaps: Object.freeze({ brokk: 35, huoqu: 34, tesla: 32 }) }),
]);

const COUNTERPLAY_EXPERIMENTS = Object.freeze([
  Object.freeze({
    ...REWORK_V8_FORMATION,
    id: 'rework_v8_huoqu_volley',
    label: 'Huoqu · 骑弓就位再开破阵',
    commanderSpecOverrides: Object.freeze({
      ...REWORK_V8_FORMATION.commanderSpecOverrides,
      huoqu: Object.freeze({ aiVolleySync: 64 }),
    }),
  }),
  Object.freeze({
    ...REWORK_V8_FORMATION,
    id: 'rework_v8_tesla_disrupt',
    label: 'Tesla · 雷击拖慢有盾护的巨魔',
    teslaTrollSlow: 1.2,
  }),
]);

const BROKK_V8_VARIANTS = Object.freeze([
  Object.freeze({
    ...REWORK_V6_CONFIG,
    id: 'rework_v8_passive',
    label: 'v8 被动单测 · 巨魔减伤上限 24% → 16%',
    commanderSpecOverrides: Object.freeze({ brokk: BROKK_PASSIVE_TUNING }),
  }),
  Object.freeze({
    ...REWORK_V6_CONFIG,
    id: 'rework_v8_active',
    label: 'v8 主动单测 · 单个盾兵治疗 20 → 14',
    commanderSpecOverrides: Object.freeze({ brokk: BROKK_ACTIVE_TUNING }),
  }),
  Object.freeze({
    ...REWORK_V6_CONFIG,
    id: 'rework_v8_comp',
    label: 'v8 配兵单测 · 盾骑弓法龙 35/10/25/25/5',
    commanderProfiles: BROKK_COMP_PROFILES,
  }),
  REWORK_V8_COMBO,
  REWORK_V8_SHOWCASE,
  REWORK_V8_FORMATION,
]);

export const BROKK_V8_MODES = Object.freeze(BROKK_V8_VARIANTS.map(({ id, label }) => Object.freeze({ id, label })));
export const NEXT_ROUND_MODES = Object.freeze(NEXT_ROUND_EXPERIMENTS.map(({ id, label }, index) => Object.freeze({ id, label: index === 0 ? '专项对照 · v8 阵法实验' : label })));
export const COUNTERPLAY_MODES = Object.freeze(COUNTERPLAY_EXPERIMENTS.map(({ id, label }) => Object.freeze({ id, label })));

export function getReworkConfig(rulesMode) {
  if (rulesMode === 'rework_v7') return REWORK_V7_CONFIG;
  if (rulesMode === 'rework_v6') return REWORK_V6_CONFIG;
  if (rulesMode === 'rework_v5') return REWORK_V5_CONFIG;
  if (rulesMode === 'rework_v4') return REWORK_V4_CONFIG;
  if (rulesMode === 'rework_v3') return REWORK_V3_CONFIG;
  if (rulesMode === 'rework_v2') return REWORK_V2_CONFIG;
  if (rulesMode === 'rework_v1') return REWORK_V1_CONFIG;
  return [...BROKK_V8_VARIANTS, ...NEXT_ROUND_EXPERIMENTS, ...COUNTERPLAY_EXPERIMENTS].find(({ id }) => id === rulesMode) ?? null;
}

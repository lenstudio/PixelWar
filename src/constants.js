export const GAME_WIDTH = 400;
// Preserve save coordinates and ballistic calculations on the original grid.
export const FIELD_COLUMNS = 100;
export const FIELD_ROWS = 19;
export const TERRAIN_PROFILES = [
  ['rolling', '起伏原野'], ['valley', '夹谷'], ['hills', '中央丘陵'],
  ['steps', '断阶'], ['slope', '长斜坡'], ['terraces', '岩石梯田'],
  ['basin', '双洼盆地'], ['dunes', '风蚀沙脊'], ['snowfield', '雪原鞍部'],
  ['canyon', '裂谷'], ['twin_peaks', '双峰'], ['plateau', '高地台原'],
  ['moat', '护城河谷'], ['sawtooth', '锯齿山脊'], ['arch', '拱桥坡'],
  ['crater', '陨石坑'], ['stairway', '单向阶梯'], ['island', '孤岛高台'],
];
export const AIRDROP_RADIUS = 32;
export const AIRDROP_DESCENT = 4;
export const FOREST_SIGN_FLIGHT_TIME = 2.4;
export const DIFFICULTY_OPTIONS = [['easy', '休闲'], ['normal', '普通'], ['hard', '困难'], ['hell', '地狱']];
export const ROAD_STRETCH = FIELD_COLUMNS / (GAME_WIDTH * 0.2);
export const TOP_Y = 24;
export const BOTTOM_Y = 282;
export const TEAM_SIZE = 35;
export const CASTLE_MAX_HP = 300;
export const CASTLE_HEIGHT = 78;
export const CASTLE_HALF_WIDTH = 21;

export const GRAVITY = 175.0;
export const MIN_SHOT_SPEED = 160.0;
export const MAX_SHOT_SPEED = 400.0;
export const WIND_ACCELERATION = 45.0;

export const MAX_ARROWS = 256;
export const MAX_CROWD_STONES = 48;
export const MAX_STUCK_ARROWS = 24;
export const MAX_PARTICLES = 40;
export const MAX_POPUPS = 10;
export const MAX_BLASTS = 6;
export const MAX_DRAGON_FIRES = 6;
export const WIND_STREAK_COUNT = 5;
export const RAIN_COUNT = 24;

export const INITIAL_POOL = 80; // 20 population, expressed in quarter-points
export const POOL_CAP = 140;
export const POOL_REGEN_RATE = 2.8;
export const EMERGENCY_THRESHOLD = 10;
export const FEVER_TIME = 120.0;
export const RECRUIT_QUEUE_SIZE = 6;
export const MIN_POPULATION = 15;
export const MAX_SIMULTANEOUS_TRAINING = 3;
export const DEPLOYMENT_INTERVAL = 0.55;
export const CASTLE_GUARD_COUNT = 2;

export const BOW_MIN_RANGE = 20.0;
export const BOW_STANDOFF_RANGE = 50.0;
export const WALL_ARCHER_RANGE = 125.0 * 1.2;
export const WALL_ARCHER_INTERVAL = 0.8;
export const WALL_ARCHER_DAMAGE = 5;

export const DRAGON_AIR_DAMAGE = 18;
export const DRAGON_AIR_RANGE = 56.0;
export const DRAGON_AIR_STANDOFF = 42.0;
export const DRAGON_BREATH_RADIUS = 34.0;
export const DRAGON_WIND_SPEED_FACTOR = 0.35;
export const DRAGON_RAIN_DAMAGE_PERCENT = 75;
export const DRAGON_STORM_DAMAGE_PERCENT = 60;

export const MAGE_SUPPORT_RANGE = 68.0;
export const MAGE_WARD_RANGE = 76.0;
export const ENHANCED_WARD_RANGE = 100.0;
export const THUNDER_RANGE = 140.0;
export const THUNDER_RADIUS = 20.0;
export const THUNDER_DAMAGE = 10;
export const THUNDER_MAX_TARGETS = 4;

export const Role = Object.freeze({
  Shield: 0,
  Cavalry: 1,
  Bow: 2,
  Mage: 3,
  Warlock: 3,
  DragonRider: 4,
  Infantry: 5,
  Priest: 6,
});

export const ROLE_COUNT = 7;

export const ROLE_MASTERY_MAX_LEVEL = 3;
export const ROLE_MASTERY_TITLES = Object.freeze(['新兵', '精锐', '传奇']);
export const ROLE_MASTERY_COLORS = Object.freeze({ 1: '#94a3b8', 2: '#38bdf8', 3: '#fbbf24' });
export const ROLE_MASTERY_REWARD_SP = Object.freeze([0, 8, 15]);
export const ROLE_MASTERY_BUFF_SECONDS = Object.freeze([0, 0, 6]);

export const ROLE_MASTERY_CONFIG = Object.freeze([
  Object.freeze({
    role: Role.Shield,
    thresholds: Object.freeze([8, 20]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '震荡反击：全攻击格挡；每格挡 3 次释放震荡波击退并反弹近身敌军',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        recoilMult: 1, arrowBlockBonus: 0, blockAllAttacks: false, rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.16, damageMult: 1.08, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        recoilMult: 0.75, arrowBlockBonus: 0.24, blockAllAttacks: false, rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+16%、攻击+8%、箭矢格挡+24%、抗击退+25%',
      }),
      Object.freeze({
        hpMult: 1.32, damageMult: 1.16, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        recoilMult: 0.50, arrowBlockBonus: 0.48, blockAllAttacks: true, rewardSp: 15, buffSeconds: 6,
        capstoneZh: '震荡反击：全攻击格挡；每格挡 3 次释放震荡波击退并反弹近身敌军',
        summaryZh: '生命+32%、攻击+16%、全攻击格挡+48%、抗击退+50%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.Cavalry,
    thresholds: Object.freeze([6, 15]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '破阵穿凿：冲锋造成范围践踏击退；首冲强力击退',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        chargeDamageMult: 1, chargeMaxDist: 48, chargeKnockbackMult: 1, rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.12, damageMult: 1.08, attackRateMult: 1, moveSpeedMult: 1.22, rangeMult: 1,
        chargeDamageMult: 1.18, chargeMaxDist: 68, chargeKnockbackMult: 1.30, rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+12%、攻击+8%、移速+22%、冲锋距+42%、冲锋伤+18%、击退+30%',
      }),
      Object.freeze({
        hpMult: 1.24, damageMult: 1.16, attackRateMult: 1, moveSpeedMult: 1.45, rangeMult: 1,
        chargeDamageMult: 1.35, chargeMaxDist: 92, chargeKnockbackMult: 1.65, rewardSp: 15, buffSeconds: 6,
        capstoneZh: '破阵穿凿：冲锋造成范围践踏击退；首冲强力击退',
        summaryZh: '生命+24%、攻击+16%、移速+45%、冲锋距+92%、冲锋伤+35%、击退+65%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.Bow,
    thresholds: Object.freeze([10, 24]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '穿云连珠：每第 5 箭伤害 +55% 并贯穿后方 1 名敌军(70%)',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.08, damageMult: 1.06, attackRateMult: 1.24, moveSpeedMult: 1, rangeMult: 1.18,
        rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+8%、攻击+6%、射速+24%、射程+18%',
      }),
      Object.freeze({
        hpMult: 1.16, damageMult: 1.12, attackRateMult: 1.52, moveSpeedMult: 1, rangeMult: 1.38,
        rewardSp: 15, buffSeconds: 6,
        capstoneZh: '穿云连珠：每第 5 箭伤害 +55% 并贯穿后方 1 名敌军(70%)',
        summaryZh: '生命+16%、攻击+12%、射速+52%、射程+38%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.Warlock,
    thresholds: Object.freeze([5, 12]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '奥术连锁：每第 3 次施法引爆连锁波(最多 3 敌 45% 伤+灼烧)',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        aoeRadiusMult: 1, rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.10, damageMult: 1.06, attackRateMult: 1.25, moveSpeedMult: 1, rangeMult: 1.10,
        aoeRadiusMult: 1.10, rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+10%、魔伤+6%、施法+25%、射程+10%、AoE范围+10%',
      }),
      Object.freeze({
        hpMult: 1.20, damageMult: 1.12, attackRateMult: 1.55, moveSpeedMult: 1, rangeMult: 1.20,
        aoeRadiusMult: 1.20, rewardSp: 15, buffSeconds: 6,
        capstoneZh: '奥术连锁：每第 3 次施法引爆连锁波(最多 3 敌 45% 伤+灼烧)',
        summaryZh: '生命+20%、魔伤+12%、施法+55%、射程+20%、AoE范围+20%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.DragonRider,
    thresholds: Object.freeze([3, 7]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '烈焰风暴：龙息附加 +35% 爆燃、3 秒灼烧并小幅击退',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        breathRadiusMult: 1, rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.16, damageMult: 1.10, attackRateMult: 1.15, moveSpeedMult: 1.16, rangeMult: 1,
        breathRadiusMult: 1.20, rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+16%、攻击+10%、攻速+15%、移速+16%、龙息范围+20%',
      }),
      Object.freeze({
        hpMult: 1.34, damageMult: 1.22, attackRateMult: 1.32, moveSpeedMult: 1.34, rangeMult: 1,
        breathRadiusMult: 1.45, rewardSp: 15, buffSeconds: 6,
        capstoneZh: '烈焰风暴：龙息附加 +35% 爆燃、3 秒灼烧并小幅击退',
        summaryZh: '生命+34%、攻击+22%、攻速+32%、移速+34%、龙息范围+45%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.Infantry,
    thresholds: Object.freeze([12, 30]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '浴血连斩：25% 概率额外横扫(55%)；击杀回复 12% 生命',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.18, damageMult: 1.10, attackRateMult: 1.22, moveSpeedMult: 1.15, rangeMult: 1,
        rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+18%、攻击+10%、攻速+22%、移速+15%',
      }),
      Object.freeze({
        hpMult: 1.40, damageMult: 1.22, attackRateMult: 1.45, moveSpeedMult: 1.30, rangeMult: 1,
        rewardSp: 15, buffSeconds: 6,
        capstoneZh: '浴血连斩：25% 概率额外横扫(55%)；击杀回复 12% 生命',
        summaryZh: '生命+40%、攻击+22%、攻速+45%、移速+30%',
      }),
    ]),
  }),
  Object.freeze({
    role: Role.Priest,
    thresholds: Object.freeze([6, 14]),
    rewardSp: ROLE_MASTERY_REWARD_SP,
    buffSeconds: ROLE_MASTERY_BUFF_SECONDS,
    capstoneZh: '净愈圣光波：治疗扩散至附近 2 名友军(45%)并净化',
    bonuses: Object.freeze([
      Object.freeze({
        hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1,
        healMult: 1, supportRangeMult: 1, extraBuffTargets: 0, rewardSp: 0, buffSeconds: 0,
        summaryZh: '基础属性',
      }),
      Object.freeze({
        hpMult: 1.14, damageMult: 1, attackRateMult: 1.14, moveSpeedMult: 1, rangeMult: 1,
        healMult: 1.18, supportRangeMult: 1.35, extraBuffTargets: 0, rewardSp: 8, buffSeconds: 0,
        summaryZh: '生命+14%、治疗+18%、施法+14%、施法范围+35%',
      }),
      Object.freeze({
        hpMult: 1.28, damageMult: 1, attackRateMult: 1.28, moveSpeedMult: 1, rangeMult: 1,
        healMult: 1.38, supportRangeMult: 1.75, extraBuffTargets: 1, rewardSp: 15, buffSeconds: 6,
        capstoneZh: '净愈圣光波：治疗扩散至附近 2 名友军(45%)并净化',
        summaryZh: '生命+28%、治疗+38%、施法+28%、施法范围+75%、增益目标+1',
      }),
    ]),
  }),
]);

export function getRoleMasteryLevel(role, producedCount) {
  const cfg = ROLE_MASTERY_CONFIG[role];
  if (!cfg) return 1;
  const produced = Math.max(0, Math.trunc(Number(producedCount) || 0));
  if (produced >= cfg.thresholds[1]) return 3;
  if (produced >= cfg.thresholds[0]) return 2;
  return 1;
}

export function getRoleMasteryBonus(role, level) {
  const cfg = ROLE_MASTERY_CONFIG[role];
  if (!cfg) {
    return { hpMult: 1, damageMult: 1, attackRateMult: 1, moveSpeedMult: 1, rangeMult: 1, rewardSp: 0, buffSeconds: 0, summaryZh: '基础属性' };
  }
  const lv = Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, Math.trunc(Number(level) || 1)));
  return cfg.bonuses[lv - 1];
}

export function getRoleMasteryProgress(role, producedCount) {
  const cfg = ROLE_MASTERY_CONFIG[role] || ROLE_MASTERY_CONFIG[0];
  const produced = Math.max(0, Math.trunc(Number(producedCount) || 0));
  const level = getRoleMasteryLevel(cfg.role, produced);
  const isMax = level >= ROLE_MASTERY_MAX_LEVEL;
  const prevThreshold = level === 1 ? 0 : cfg.thresholds[level - 2];
  const nextThreshold = isMax ? cfg.thresholds[1] : cfg.thresholds[level - 1];
  const span = Math.max(1, nextThreshold - prevThreshold);
  const remaining = isMax ? 0 : Math.max(0, nextThreshold - produced);
  const progress = isMax ? 1 : Math.max(0, Math.min(1, (produced - prevThreshold) / span));
  return {
    role: cfg.role,
    level,
    title: ROLE_MASTERY_TITLES[level - 1],
    produced,
    prevThreshold,
    nextThreshold,
    remaining,
    progress,
    isMax,
    thresholds: cfg.thresholds,
    rewardSp: cfg.rewardSp,
    buffSeconds: cfg.buffSeconds,
    capstoneZh: cfg.capstoneZh,
    bonus: cfg.bonuses[level - 1],
    nextBonus: isMax ? null : cfg.bonuses[level],
  };
}

export const ROLE_META = Object.freeze([
  Object.freeze({
    id: Role.Shield,
    key: 'Shield',
    symbol: 'S',
    nameZh: '盾',
    nameEn: 'Shield',
    color: '#4ea8de',
    hp: 110,
    damage: 6,
    attackInterval: 1.2,
    moveSpeed: 18.5,
    range: 12.0,
    trainingTime: 3.0,
    populationCost: 4,
  }),
  Object.freeze({
    id: Role.Cavalry,
    key: 'Cavalry',
    symbol: 'C',
    nameZh: '骑',
    nameEn: 'Cavalry',
    color: '#f4a261',
    hp: 120,
    damage: 18,
    attackInterval: 0.9,
    moveSpeed: 60.0,
    range: 16.0,
    trainingTime: 5.0,
    populationCost: 5,
  }),
  Object.freeze({
    id: Role.Bow,
    key: 'Bow',
    symbol: 'B',
    nameZh: '弓',
    nameEn: 'Bow',
    color: '#52b788',
    hp: 45,
    damage: 6,
    attackInterval: 0.62,
    moveSpeed: 12.0,
    range: 112.0,
    trainingTime: 3.5,
    populationCost: 4,
  }),
  Object.freeze({
    id: Role.Warlock,
    key: 'Warlock',
    symbol: 'W',
    nameZh: '术',
    nameEn: 'Warlock',
    color: '#9b5de5',
    hp: 50,
    damage: 12,
    attackInterval: 1.75,
    moveSpeed: 9.5,
    range: 72.0,
    trainingTime: 6.0,
    populationCost: 6,
  }),
  Object.freeze({
    id: Role.DragonRider,
    key: 'DragonRider',
    symbol: 'D',
    nameZh: '龙',
    nameEn: 'Dragon Rider',
    color: '#e63946',
    hp: 130,
    damage: 24,
    attackInterval: 1.2,
    moveSpeed: 24.0,
    range: 110.0,
    trainingTime: 9.5,
    populationCost: 12,
  }),
  Object.freeze({
    id: Role.Infantry,
    key: 'Infantry',
    symbol: 'I',
    nameZh: '步',
    nameEn: 'Infantry',
    color: '#38bdf8',
    hp: 70,
    damage: 9,
    attackInterval: 0.85,
    moveSpeed: 22.0,
    range: 13.0,
    trainingTime: 2.0,
    populationCost: 3,
  }),
  Object.freeze({
    id: Role.Priest,
    key: 'Priest',
    symbol: 'P',
    nameZh: '牧',
    nameEn: 'Priest',
    color: '#fde047',
    hp: 55,
    damage: 0,
    attackInterval: 1.8,
    moveSpeed: 10.0,
    range: 72.0,
    trainingTime: 5.5,
    populationCost: 5,
  }),
]);

export const Doctrine = Object.freeze({
  Guard: 0,
  Volley: 1,
  Dragon: 2,
  Rush: 3,
  Count: 4,
});

export const DOCTRINE_META = Object.freeze([
  Object.freeze({ id: Doctrine.Guard, key: 'Guard', nameZh: '重装', nameEn: 'Guard' }),
  Object.freeze({ id: Doctrine.Volley, key: 'Volley', nameZh: '箭雨', nameEn: 'Volley' }),
  Object.freeze({ id: Doctrine.Dragon, key: 'Dragon', nameZh: '制空', nameEn: 'Dragon' }),
  Object.freeze({ id: Doctrine.Rush, key: 'Rush', nameZh: '快攻', nameEn: 'Rush' }),
]);

export const Posture = Object.freeze({
  Attack: 0,
  Guard: 1,
  Retreat: 2,
});

export const POSTURE_META = Object.freeze([
  Object.freeze({ id: Posture.Attack, key: 'Attack', nameZh: '进攻', nameEn: 'Attack' }),
  Object.freeze({ id: Posture.Guard, key: 'Guard', nameZh: '防御', nameEn: 'Guard' }),
  Object.freeze({ id: Posture.Retreat, key: 'Retreat', nameZh: '撤退', nameEn: 'Retreat' }),
]);

export const FlightPhase = Object.freeze({
  Cruise: 0,
  Dive: 1,
  Breath: 2,
  Climb: 3,
  GrabDive: 4,
  GrabCarry: 5,
});

export const FRONT_STANDS = Object.freeze({ x: 23, z: 18.8, firstStep: 0.8, nominalGroundY: 5.5 });

export const RunState = Object.freeze({
  Fighting: 0,
  RoundWin: 1,
  GameOver: 2,
  Draw: 3,
});

export const ArrowKind = Object.freeze({
  Normal: 0,
  Fire: 1,
  Boulder: 2,
  Ice: 3,
  Poison: 4,
  Thunder: 5,
  Earth: 6,
  Wind: 7,
});

export const MagicElement = Object.freeze({
  Fire: 0,
  Poison: 1,
  Ice: 2,
  Earth: 3,
  Wind: 4,
  Thunder: 5,
});

export const MAGIC_ELEMENT_COUNT = 6;

export const ARROW_MAGIC_ELEMENT = Object.freeze({
  [ArrowKind.Fire]: MagicElement.Fire,
  [ArrowKind.Ice]: MagicElement.Ice,
  [ArrowKind.Poison]: MagicElement.Poison,
  [ArrowKind.Thunder]: MagicElement.Thunder,
  [ArrowKind.Earth]: MagicElement.Earth,
  [ArrowKind.Wind]: MagicElement.Wind,
});

export const MAGIC_ELEMENT_META = Object.freeze([
  Object.freeze({
    id: MagicElement.Fire,
    key: 'Fire',
    nameZh: '火魔法',
    shortZh: '火',
    effectZh: '高伤害',
    color: '#f97316',
    hex: 0xf97316,
  }),
  Object.freeze({
    id: MagicElement.Poison,
    key: 'Poison',
    nameZh: '毒魔法',
    shortZh: '毒',
    effectZh: '持续伤害',
    color: '#22c55e',
    hex: 0x22c55e,
  }),
  Object.freeze({
    id: MagicElement.Ice,
    key: 'Ice',
    nameZh: '冰魔法',
    shortZh: '冰',
    effectZh: '冻结后减速',
    color: '#38bdf8',
    hex: 0x38bdf8,
  }),
  Object.freeze({
    id: MagicElement.Earth,
    key: 'Earth',
    nameZh: '土魔法',
    shortZh: '土',
    effectZh: '降低攻速，召唤阻挡地面单位的土墙',
    color: '#d97706',
    hex: 0xd97706,
  }),
  Object.freeze({
    id: MagicElement.Wind,
    key: 'Wind',
    nameZh: '风魔法',
    shortZh: '风',
    effectZh: '击退',
    color: '#14b8a6',
    hex: 0x14b8a6,
  }),
  Object.freeze({
    id: MagicElement.Thunder,
    key: 'Thunder',
    nameZh: '雷魔法',
    shortZh: '雷',
    effectZh: '连锁伤害',
    color: '#a78bfa',
    hex: 0xa78bfa,
  }),
]);

export const ELEMENTAL_TERRAIN_CENTERS = [146, GAME_WIDTH - 146];
export const ELEMENTAL_TERRAIN_RADIUS = 22;
export const EARTH_WALL_HALF_WIDTH = 9;
export const EARTH_WALL_HEIGHT = 26;
export const ELEMENTAL_TERRAIN_META = Object.freeze({
  [MagicElement.Ice]: { name: '雪地', effect: '减慢进入区域的敌军移速' },
  [MagicElement.Poison]: { name: '毒沼泽', effect: '向进入区域的敌军施加持续中毒' },
  [MagicElement.Earth]: { name: '土围墙', effect: '预置一堵可摧毁的土墙，阻挡双方地面单位和低空弹道' },
  [MagicElement.Thunder]: { name: '雷击区', effect: '每两秒落雷，打击区域内的敌军' },
  [MagicElement.Wind]: { name: '旋风带', effect: '每两秒将区域内的敌军吹退' },
});

export const WeatherKind = Object.freeze({
  Clear: 0,
  Rain: 1,
  Storm: 2,
  MeteorShower: 3,
  Snow: 4,
  Tornado: 6,
  Dragon: 7, // 巨龙来袭：boss 以天气形式入场
  Earthquake: 8, // 地动山摇：持续时间内地形不断随机起伏变化
});

export const WEATHER_KINDS = Object.freeze(Object.values(WeatherKind));

export const SNOW_ATTACK_RATE_MULT = 0.65;
export const MAX_METEORS = 8;
export const METEOR_EXPLOSION_RADIUS = 22.0;
export const METEOR_DAMAGE = 26;
export const MAX_TORNADOES = 3;
export const TORNADO_RADIUS = 22.0;
export const TORNADO_DPS_TICK = 0.45;
export const TORNADO_TICK_DAMAGE = 9;

export const Strategy = Object.freeze({
  StrongBow: 0,
  FireArrow: 1,
  IronWall: 2,
  IronCavalry: 3,
  HolyHeal: 4,
  MagicShield: 5,
  DragonRage: 6,
  AirControl: 7,
  Recruit: 8,
  Fortify: 9,
  Recover: 10,
  AllAttack: 11,
  Hurricane: 12,
  ArrowRain: 13,
  Thunder: 14,
  IceArrow: 15,
  PoisonArrow: 16,
  SummonTroll: 17,
  Repair: 18,
  RainDance: 19,
  Ambush: 20,
  Stakes: 21,
  DragonHarpoon: 22,
  FireWall: 23,
  EarthShift: 24,
  SkyPunish: 25,
  Count: 26,
});

export const STRATEGY_COUNT = 26;

export const STRATEGY_META = Object.freeze([
  Object.freeze({
    id: Strategy.StrongBow,
    key: 'StrongBow',
    nameZh: '强弩',
    nameEn: 'Strong Bow',
    cost: 25,
    duration: 8,
    desc: '弓手射程 +25%，射速 +30%',
  }),
  Object.freeze({
    id: Strategy.FireArrow,
    key: 'FireArrow',
    nameZh: '火矢',
    nameEn: 'Fire Arrow',
    cost: 25,
    duration: 8,
    desc: '弓箭点燃敌人，造成 +50% 伤害并附加灼烧',
  }),
  Object.freeze({
    id: Strategy.IronWall,
    key: 'IronWall',
    nameZh: '铁壁',
    nameEn: 'Iron Wall',
    cost: 20,
    duration: 8,
    desc: '盾兵格挡 90% 箭矢，并减少 60% 击退',
  }),
  Object.freeze({
    id: Strategy.IronCavalry,
    key: 'IronCavalry',
    nameZh: '铁骑',
    nameEn: 'Iron Cavalry',
    cost: 35,
    duration: 6,
    desc: '骑兵移速 +40%、冲锋伤害 +30%，无视盾阵阻挡',
  }),
  Object.freeze({
    id: Strategy.HolyHeal,
    key: 'HolyHeal',
    nameZh: '圣愈',
    nameEn: 'Holy Heal',
    cost: 25,
    duration: 8,
    desc: '法师治疗更快，每次回复 +27 生命（狂热期同样生效）',
  }),
  Object.freeze({
    id: Strategy.MagicShield,
    key: 'MagicShield',
    nameZh: '魔盾',
    nameEn: 'Magic Shield',
    cost: 30,
    duration: 6,
    desc: '护盾值翻倍（50），并扩大防巨石结界范围',
  }),
  Object.freeze({
    id: Strategy.DragonRage,
    key: 'DragonRage',
    nameZh: '龙怒',
    nameEn: 'Dragon Rage',
    cost: 35,
    duration: 8,
    desc: '龙骑伤害 +40%，龙息范围 +20%',
  }),
  Object.freeze({
    id: Strategy.AirControl,
    key: 'AirControl',
    nameZh: '制空',
    nameEn: 'Air Control',
    cost: 25,
    duration: 8,
    desc: '龙骑移速 +30%，空战装填更快',
  }),
  Object.freeze({
    id: Strategy.Recruit,
    key: 'Recruit',
    nameZh: '急征',
    nameEn: 'Recruit',
    cost: 30,
    duration: 10,
    desc: '援军训练速度 +50%',
  }),
  Object.freeze({
    id: Strategy.Fortify,
    key: 'Fortify',
    nameZh: '固城',
    nameEn: 'Fortify',
    cost: 25,
    duration: 10,
    desc: '城堡承伤 -40%，城墙弓手射速 +25%',
  }),
  Object.freeze({
    id: Strategy.Recover,
    key: 'Recover',
    nameZh: '休整',
    nameEn: 'Recover',
    cost: 20,
    duration: 6,
    desc: '野战单位每秒回复 +2 生命',
  }),
  Object.freeze({
    id: Strategy.AllAttack,
    key: 'AllAttack',
    nameZh: '总攻',
    nameEn: 'All Attack',
    cost: 40,
    duration: 8,
    desc: '全军移速 +20%，伤害 +20%',
  }),
  Object.freeze({
    id: Strategy.Hurricane,
    key: 'Hurricane',
    nameZh: '飓风',
    nameEn: 'Hurricane',
    cost: 30,
    duration: 6,
    desc: '召唤强顺风，增幅己方箭矢与龙骑',
  }),
  Object.freeze({
    id: Strategy.ArrowRain,
    key: 'ArrowRain',
    nameZh: '箭雨',
    nameEn: 'Arrow Rain',
    cost: 30,
    duration: 6,
    desc: '最多 4 名弓手发动 3 波双箭齐射',
  }),
  Object.freeze({
    id: Strategy.Thunder,
    key: 'Thunder',
    nameZh: '雷鸣',
    nameEn: 'Thunder',
    cost: 35,
    duration: 6,
    desc: '法师对密集地面敌军降下 3 道落雷',
  }),
  Object.freeze({
    id: Strategy.IceArrow,
    key: 'IceArrow',
    nameZh: '冰矢',
    nameEn: 'Ice Arrow',
    cost: 25,
    duration: 8,
    desc: '弓手发射冰箭，命中冻结 3 秒；解冻后移速降低 50%，持续 3 秒',
  }),
  Object.freeze({
    id: Strategy.PoisonArrow,
    key: 'PoisonArrow',
    nameZh: '毒矢',
    nameEn: 'Poison Arrow',
    cost: 25,
    duration: 8,
    desc: '弓手发射毒箭，命中使目标持续中毒掉血',
  }),
  Object.freeze({
    id: Strategy.SummonTroll,
    key: 'SummonTroll',
    nameZh: '巨魔召唤',
    nameEn: 'Summon Troll',
    cost: 40,
    duration: 0,
    desc: '召唤2倍巨型重装巨魔（无时间限制，5名盾兵血量），冲撞击飞、抓人投回敌堡、范围重击打飞回城',
  }),
  Object.freeze({
    id: Strategy.Repair,
    key: 'Repair',
    nameZh: '修城',
    nameEn: 'Repair',
    cost: 25,
    duration: 0,
    desc: '召唤1名工匠（220生命）修复城堡，每秒+4生命，最多修复80点；工匠被攻击会中断修复，可被击杀',
  }),
  Object.freeze({
    id: Strategy.RainDance,
    key: 'RainDance',
    nameZh: '祈雨',
    nameEn: 'Rain Dance',
    cost: 25,
    duration: 0,
    desc: '立即天降大雨（约14秒），浇灭全场灼烧，双方龙骑伤害降低',
  }),
  Object.freeze({
    id: Strategy.Ambush,
    key: 'Ambush',
    nameZh: '伏兵',
    nameEn: 'Ambush',
    cost: 40,
    duration: 0,
    desc: '敌军阵后杀出3名轻骑（不占人口），突袭敌方弓手与法师，15秒后撤离',
  }),
  Object.freeze({
    id: Strategy.Stakes,
    key: 'Stakes',
    nameZh: '拒马',
    nameEn: 'Stakes',
    cost: 20,
    duration: 8,
    desc: '阵前布下拒马：敌方骑兵冲锋伤害减半，且无法击退我方盾兵',
  }),
  Object.freeze({
    id: Strategy.DragonHarpoon,
    key: 'DragonHarpoon',
    nameZh: '龙枪',
    nameEn: 'Dragon Harpoon',
    cost: 25,
    duration: 8,
    desc: '弓手与法师对龙骑伤害 +60%',
  }),
  Object.freeze({
    id: Strategy.FireWall,
    key: 'FireWall',
    nameZh: '火墙',
    nameEn: 'Fire Wall',
    cost: 35,
    duration: 5,
    desc: '中场燃起一道火墙，敌军地面部队穿越时持续受伤并灼烧',
  }),
  Object.freeze({
    id: Strategy.EarthShift,
    key: 'EarthShift',
    nameZh: '地动',
    nameEn: 'Earth Shift',
    cost: 35,
    duration: 0,
    desc: '大地翻涌：己方阵地抬升为高地，中场塌陷成深谷，敌军需下谷再爬坡，移速降低且弓手射程受限',
  }),
  Object.freeze({
    id: Strategy.SkyPunish,
    key: 'SkyPunish',
    nameZh: '天罚',
    nameEn: 'Sky Punishment',
    cost: 40,
    duration: 0,
    desc: '从天空降下 6 颗陨石随机砸向敌方阵地，爆炸伤敌并附带 5 秒燃烧',
  }),
]);

export function gameToWorldX(x) {
  return (x - GAME_WIDTH / 2) * (FIELD_COLUMNS / GAME_WIDTH);
}

export function worldToGameX(x) {
  return x * (GAME_WIDTH / FIELD_COLUMNS) + GAME_WIDTH / 2;
}

export function gameToWorldY(y) {
  return (282 - y) * 0.2;
}

export function laneToWorldZ(laneOffset) {
  return laneOffset * 0.45;
}

export function getUnitBlastLift(unit) {
  const remaining = Math.min(1, unit.blastLiftTimer / (unit.blastLiftDuration || 0.42));
  return remaining > 0 ? 4 * remaining * (1 - remaining) * unit.blastLiftHeight : 0;
}

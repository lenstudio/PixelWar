import {
  GAME_WIDTH,
  TEAM_SIZE,
  FEVER_TIME,
  Role,
  ROLE_META,
  Posture,
  FlightPhase,
  WeatherKind,
  Strategy,
} from './constants.js';
import { COMMANDER_SPECS, MARK_KIND } from './commander-runtime.js';

// Transient per-sim tactical cache (kept outside commanderState so save/load stays pure JSON)
const SIM_TACTICAL_CACHE = new WeakMap();

const MIN_FIELD_X = 44.0;
const MAX_FIELD_X = GAME_WIDTH - 44.0;
const MAX_LANE_OFFSET = 14.0;
const STALEMATE_BOTH_HOLD_SEC = 7.0;
const LATE_GAME_NO_HOLD_SEC = 75.0;

const NEUTRAL_FORMATION_MODIFIERS = Object.freeze({
  moveSpeedMult: 1.0,
  outgoingDmgMult: 1.0,
  rangedDmgMult: 1.0,
  meleeDmgMult: 1.0,
  chargeDmgMult: 1.0,
  incomingDmgMult: 1.0,
  rangedDr: 0,
  chargeDr: 0,
  magicDr: 0,
  attackRateMult: 1.0,
  rangeMult: 1.0,
  healMult: 1.0,
  kbResist: 0,
});

function clampFieldX(x) {
  return Math.max(MIN_FIELD_X, Math.min(MAX_FIELD_X, x));
}

function clampLane(z) {
  return Math.max(-MAX_LANE_OFFSET, Math.min(MAX_LANE_OFFSET, z));
}

function getSimTime(sim) {
  if (typeof sim?.battleTime === 'number') return sim.battleTime;
  if (typeof sim?.elapsed === 'number') return sim.elapsed;
  return 0;
}

function getCastleX(sim, side) {
  if (typeof sim?.getCastleX === 'function') return sim.getCastleX(side === 0);
  return side === 0 ? 22.0 : 378.0;
}

function getTeam(sim, side) {
  return side === 0 ? sim.leftTeam : sim.rightTeam;
}

function getBattleWind(sim) {
  if (typeof sim?.getBattleWind === 'function') return sim.getBattleWind();
  return typeof sim?.wind === 'number' ? sim.wind : 0;
}

function isStrategyActive(sim, side, strat) {
  if (typeof sim?.isStrategyActive === 'function') return sim.isStrategyActive(side, strat);
  return (sim?.strategyTimer?.[side]?.[strat] ?? 0) > 0;
}

function getCommanderId(sim, side) {
  return sim?.commanderState?.[side]?.id || sim?.commanders?.[side] || null;
}

function getUnitRange(sim, unit, dir) {
  if (typeof sim?._attackRange === 'function') {
    return sim._attackRange(unit, dir);
  }
  return ROLE_META[unit.role]?.range ?? 16.0;
}

function offsetFromCastle(castleX, dir, offset) {
  return clampFieldX(castleX + dir * offset);
}

function isBehind(unitX, anchorX, dir) {
  return (anchorX - unitX) * dir;
}

function isAhead(unitX, anchorX, dir) {
  return (unitX - anchorX) * dir;
}

function spreadUniform(idx, count, halfSpan) {
  if (count <= 1) return 0;
  return ((idx / (count - 1)) * 2 - 1) * halfSpan;
}

function alternatingLane(idx, step, maxSpan) {
  if (idx === 0) return 0;
  const tier = Math.ceil(idx / 2);
  const sign = idx % 2 === 1 ? 1 : -1;
  return clampLane(sign * Math.min(maxSpan, tier * step));
}

// ============================================================================
// 16 Classic Historical Formations (8 Chinese + 8 Western)
// ============================================================================

export const HISTORICAL_FORMATIONS = Object.freeze({
  // ---- 8 Classic Chinese Formations ----
  arrowhead: Object.freeze({
    id: 'arrowhead',
    nameZh: '锋矢阵',
    nameEn: 'Arrowhead',
    origin: 'zh',
    desc: '锐角箭矢突击阵型：中军尖刀突前，两翼阶梯后收；冲锋与正面伤害 +14%，移速 +8%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Cavalry || unit.role === Role.Shield;
      const lane = isFront
        ? alternatingLane(rIdx, 3.2, 13.0)
        : spreadUniform(rIdx, rCount, 8.5);
      const xLead = isFront ? 12.0 - Math.abs(lane) * 1.05 : -10.0 - Math.abs(lane) * 0.35;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers(unit) {
      const isFront = unit.role === Role.Cavalry || unit.role === Role.Shield;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        moveSpeedMult: 1.08,
        chargeDmgMult: 1.14,
        meleeDmgMult: isFront ? 1.10 : 1.0,
      };
    },
  }),

  crane_wing: Object.freeze({
    id: 'crane_wing',
    nameZh: '鹤翼阵',
    nameEn: 'Crane Wing',
    origin: 'zh',
    desc: '中军稳固、两翼前伸包抄：侧翼与远程伤害 +12%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isCenter = unit.role === Role.Shield || unit.isTroll;
      if (isCenter) {
        const lane = spreadUniform(rIdx, rCount, 5.5);
        return { targetLaneOffset: clampLane(lane), xLeadOffset: -4.0 };
      }
      // Outer wings sweep forward at |lane| in [7.5, 14]
      const sign = rIdx % 2 === 0 ? 1 : -1;
      const wingTier = Math.floor(rIdx / 2);
      const lane = sign * Math.min(14.0, 8.0 + wingTier * 2.2);
      const xLead = 4.0 + (Math.abs(lane) - 7.0) * 1.1;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers(unit) {
      const onFlank = Math.abs(unit.laneOffset || 0) >= 6.5;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        rangedDmgMult: 1.12,
        outgoingDmgMult: onFlank ? 1.12 : 1.0,
      };
    },
  }),

  fish_scale: Object.freeze({
    id: 'fish_scale',
    nameZh: '鱼鳞阵',
    nameEn: 'Fish Scale',
    origin: 'zh',
    desc: '层叠鱼鳞前锋与厚实中军：前排承伤 -10%，近战伤害 +8%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Shield || unit.isTroll || unit.role === Role.Cavalry;
      if (isFront) {
        const tier = rIdx % 3; // 0: tip scale, 1: mid scale, 2: wide base
        const halfSpan = tier === 0 ? 4.5 : tier === 1 ? 8.5 : 12.5;
        const lane = spreadUniform(Math.floor(rIdx / 3), Math.max(1, Math.ceil(rCount / 3)), halfSpan);
        const xLead = tier === 0 ? 10.0 : tier === 1 ? 3.0 : -4.0;
        return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
      }
      const lane = spreadUniform(rIdx, rCount, 9.5);
      return { targetLaneOffset: clampLane(lane), xLeadOffset: -10.0 };
    },
    getModifiers(unit) {
      const isFront = unit.role === Role.Shield || unit.isTroll || unit.role === Role.Cavalry;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        incomingDmgMult: isFront ? 0.90 : 1.0,
        meleeDmgMult: 1.08,
      };
    },
  }),

  wild_goose: Object.freeze({
    id: 'wild_goose',
    nameZh: '雁行阵',
    nameEn: 'Wild Goose',
    origin: 'zh',
    desc: '斜列阶梯齐射阵型：弓手攻速 +10%，射程 +8%。',
    computeSlot(unit, gIdx, gCount) {
      const t = gCount <= 1 ? 0.5 : gIdx / (gCount - 1);
      const lane = -13.0 + t * 26.0;
      const xLead = -11.0 + t * 22.0;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers(unit) {
      const isBow = unit.role === Role.Bow;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        attackRateMult: isBow ? 1.10 : 1.0,
        rangeMult: isBow || unit.role === Role.Mage ? 1.08 : 1.0,
      };
    },
  }),

  long_snake: Object.freeze({
    id: 'long_snake',
    nameZh: '长蛇阵',
    nameEn: 'Long Snake',
    origin: 'zh',
    desc: '蜿蜒蛇行机动阵型：全军移速 +12%，伤害 +8%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount, snap) {
      const phase = (unit.x * 0.085) + ((snap?.updatedAt ?? 0) * 0.55) + gIdx * 0.65;
      const lane = Math.sin(phase) * 11.5;
      const xLead = 8.0 - (gIdx % 5) * 3.5;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        moveSpeedMult: 1.12,
        outgoingDmgMult: 1.08,
      };
    },
  }),

  crescent: Object.freeze({
    id: 'crescent',
    nameZh: '偃月阵',
    nameEn: 'Crescent',
    origin: 'zh',
    desc: '内凹半月包围弧：对踏入前弧口袋的敌军伤害 +14%。',
    computeSlot(unit, gIdx, gCount) {
      const u = gCount <= 1 ? 0 : (gIdx / (gCount - 1)) * 2 - 1; // [-1, 1]
      const lane = u * 13.5;
      // Concave arc: wings (+1 / -1) curve forward (+9), center (0) recessed (-7)
      const xLead = u * u * 16.0 - 7.0;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers(unit, snap) {
      const nearPocket =
        snap && snap.enemyGround > 0 && Math.abs(snap.enemyFrontX - unit.x) <= 75;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        outgoingDmgMult: nearPocket ? 1.14 : 1.06,
      };
    },
  }),

  circle: Object.freeze({
    id: 'circle',
    nameZh: '圆阵',
    nameEn: 'Circle',
    origin: 'zh',
    desc: '外盾内法环形圆阵：全军承伤 -12%，治疗与护盾效率 +12%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isCore = unit.role === Role.Mage || unit.role === Role.Bow;
      if (isCore) {
        const angle = (rIdx / Math.max(1, rCount)) * Math.PI * 2;
        const lane = Math.sin(angle) * 4.5;
        const xLead = Math.cos(angle) * 4.0 - 2.0;
        return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
      }
      const angle = (rIdx / Math.max(1, rCount)) * Math.PI * 2;
      const lane = Math.sin(angle) * 12.5;
      const xLead = Math.cos(angle) * 10.5;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        incomingDmgMult: 0.88,
        healMult: 1.12,
      };
    },
  }),

  square: Object.freeze({
    id: 'square',
    nameZh: '方阵',
    nameEn: 'Square',
    origin: 'zh',
    desc: '严整外盾内弓方阵：盾兵承伤 -8%，弓手射程 +8%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Shield || unit.isTroll;
      if (isFront) {
        const lane = spreadUniform(rIdx, rCount, 12.0);
        return { targetLaneOffset: clampLane(lane), xLeadOffset: 8.0 };
      }
      const lane = spreadUniform(rIdx, rCount, 9.0);
      return { targetLaneOffset: clampLane(lane), xLeadOffset: -8.0 };
    },
    getModifiers(unit) {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        incomingDmgMult: unit.role === Role.Shield ? 0.92 : 1.0,
        rangeMult: unit.role === Role.Bow ? 1.08 : 1.0,
      };
    },
  }),

  // ---- 8 Classic Western Formations ----
  phalanx: Object.freeze({
    id: 'phalanx',
    nameZh: '马其顿方阵',
    nameEn: 'Phalanx',
    origin: 'west',
    desc: '致密长枪重装正面墙：近战伤害 +14%，抗击退 +35%，移速 -6%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Shield || unit.isTroll;
      if (isFront) {
        const row = rIdx % 2;
        const lane = spreadUniform(Math.floor(rIdx / 2), Math.max(1, Math.ceil(rCount / 2)), 9.5);
        return { targetLaneOffset: clampLane(lane), xLeadOffset: row === 0 ? 7.0 : 2.0 };
      }
      const lane = spreadUniform(rIdx, rCount, 7.5);
      return { targetLaneOffset: clampLane(lane), xLeadOffset: -8.0 };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        meleeDmgMult: 1.14,
        kbResist: 0.35,
        moveSpeedMult: 0.94,
      };
    },
  }),

  testudo: Object.freeze({
    id: 'testudo',
    nameZh: '罗马龟甲阵',
    nameEn: 'Testudo',
    origin: 'west',
    desc: '超紧密封闭盾箱：远程箭矢承伤 -20%，移速 -8%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Shield || unit.isTroll;
      if (isFront) {
        const row = rIdx % 2;
        const lane = spreadUniform(Math.floor(rIdx / 2), Math.max(1, Math.ceil(rCount / 2)), 6.2);
        return { targetLaneOffset: clampLane(lane), xLeadOffset: row === 0 ? 5.0 : -1.0 };
      }
      const lane = spreadUniform(rIdx, rCount, 5.0);
      return { targetLaneOffset: clampLane(lane), xLeadOffset: -7.0 };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        rangedDr: 0.20,
        moveSpeedMult: 0.92,
      };
    },
  }),

  triplex_acies: Object.freeze({
    id: 'triplex_acies',
    nameZh: '罗马三列阵',
    nameEn: 'Triplex Acies',
    origin: 'west',
    desc: '棋盘式三列错落梯队：攻速 +10%，范围与魔法承伤 -12%。',
    computeSlot(unit, gIdx, gCount) {
      const rank = gIdx % 3;
      const col = Math.floor(gIdx / 3);
      const colsPerRank = Math.max(1, Math.ceil(gCount / 3));
      const baseLane = spreadUniform(col, colsPerRank, 10.5);
      const stagger = rank === 1 ? 3.2 : rank === 2 ? -2.0 : 0.0;
      const xLead = rank === 0 ? 10.0 : rank === 1 ? 0.0 : -10.0;
      return { targetLaneOffset: clampLane(baseLane + stagger), xLeadOffset: xLead };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        attackRateMult: 1.10,
        magicDr: 0.12,
      };
    },
  }),

  wedge: Object.freeze({
    id: 'wedge',
    nameZh: '楔形阵',
    nameEn: 'Wedge',
    origin: 'west',
    desc: '重型尖锥凿穿阵型：近战与冲锋伤害 +16%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Cavalry || unit.role === Role.Shield || unit.isTroll;
      const lane = isFront
        ? alternatingLane(rIdx, 2.4, 10.5)
        : spreadUniform(rIdx, rCount, 7.5);
      const xLead = isFront ? 13.0 - Math.abs(lane) * 1.25 : -9.0;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        meleeDmgMult: 1.16,
        chargeDmgMult: 1.16,
      };
    },
  }),

  oblique_order: Object.freeze({
    id: 'oblique_order',
    nameZh: '斜行阵',
    nameEn: 'Oblique Order',
    origin: 'west',
    desc: '单翼重兵突击、弱翼牵制：强翼伤害 +14%，全军移速 +8%。',
    computeSlot(unit, gIdx, gCount) {
      // Concentrate 70% of units on the strong (+laneOffset) strike flank
      const strongWing = gIdx % 10 < 7;
      if (strongWing) {
        const lane = 4.5 + ((gIdx % 5) / 4) * 9.5; // [+4.5, +14]
        return { targetLaneOffset: clampLane(lane), xLeadOffset: 10.5 };
      }
      const lane = -5.0 - ((gIdx % 3) / 2) * 7.5; // [-12.5, -5]
      return { targetLaneOffset: clampLane(lane), xLeadOffset: -9.0 };
    },
    getModifiers(unit) {
      const onStrongWing = (unit.laneOffset || 0) >= 2.0;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        moveSpeedMult: 1.08,
        outgoingDmgMult: onStrongWing ? 1.14 : 1.0,
      };
    },
  }),

  line_formation: Object.freeze({
    id: 'line_formation',
    nameZh: '线列阵',
    nameEn: 'Line Formation',
    origin: 'west',
    desc: '横跨全宽双排火力线：远程与元素伤害 +14%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isFront = unit.role === Role.Shield || unit.role === Role.Cavalry || unit.isTroll;
      const lane = spreadUniform(rIdx, rCount, 14.0);
      return { targetLaneOffset: clampLane(lane), xLeadOffset: isFront ? 6.0 : -6.0 };
    },
    getModifiers(unit) {
      const isRangedOrMagic = unit.role === Role.Bow || unit.role === Role.Mage;
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        rangedDmgMult: 1.14,
        outgoingDmgMult: isRangedOrMagic ? 1.14 : 1.0,
      };
    },
  }),

  hollow_square: Object.freeze({
    id: 'hollow_square',
    nameZh: '空心方阵',
    nameEn: 'Hollow Square',
    origin: 'west',
    desc: '四周盾墙护卫空心核心：所受骑兵冲锋伤害 -25%。',
    computeSlot(unit, gIdx, gCount, rIdx, rCount) {
      const isCore = unit.role === Role.Bow || unit.role === Role.Mage;
      if (isCore) {
        const lane = spreadUniform(rIdx, rCount, 5.5);
        return { targetLaneOffset: clampLane(lane), xLeadOffset: 0.0 };
      }
      // Perimeter shields distributed across front, flanks, and rear
      const edge = rIdx % 4;
      if (edge === 0) {
        return { targetLaneOffset: clampLane(spreadUniform(Math.floor(rIdx / 4), Math.max(1, Math.ceil(rCount / 4)), 10.5)), xLeadOffset: 10.0 };
      }
      if (edge === 1) {
        return { targetLaneOffset: 12.5, xLeadOffset: spreadUniform(Math.floor(rIdx / 4), Math.max(1, Math.ceil(rCount / 4)), 7.0) };
      }
      if (edge === 2) {
        return { targetLaneOffset: -12.5, xLeadOffset: spreadUniform(Math.floor(rIdx / 4), Math.max(1, Math.ceil(rCount / 4)), 7.0) };
      }
      return { targetLaneOffset: clampLane(spreadUniform(Math.floor(rIdx / 4), Math.max(1, Math.ceil(rCount / 4)), 10.5)), xLeadOffset: -10.0 };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        chargeDr: 0.25,
      };
    },
  }),

  column: Object.freeze({
    id: 'column',
    nameZh: '纵队阵',
    nameEn: 'Column',
    origin: 'west',
    desc: '窄幅深纵高速突进：移速 +14%，首击与冲锋伤害 +10%。',
    computeSlot(unit, gIdx) {
      const lane = alternatingLane(gIdx % 5, 1.8, 4.0);
      const xLead = 8.0 - (gIdx % 6) * 3.2;
      return { targetLaneOffset: clampLane(lane), xLeadOffset: xLead };
    },
    getModifiers() {
      return {
        ...NEUTRAL_FORMATION_MODIFIERS,
        moveSpeedMult: 1.14,
        outgoingDmgMult: 1.10,
        chargeDmgMult: 1.10,
      };
    },
  }),
});

// Zero dynamically adapts his historical formation to counter the scanned enemy dominant role
const ZERO_ADAPTIVE_FORMATIONS = Object.freeze({
  [Role.Cavalry]: 'hollow_square',
  [Role.Bow]: 'testudo',
  [Role.Shield]: 'wedge',
  [Role.Mage]: 'triplex_acies',
  [Role.DragonRider]: 'crane_wing',
});

// ============================================================================
// Side Snapshot Cache (with zero-allocation slot indexing for 3D geometry)
// ============================================================================

function createEmptySideSnapshot() {
  return {
    updatedAt: -1,
    side: 0,
    commanderId: null,
    formationId: 'square',
    dir: 1,
    castleX: 22,
    enemyCastleX: 378,
    castleHpRatio: 1,
    enemyCastleHpRatio: 1,
    totalMobile: 0,
    totalGround: 0,
    centroidX: 80,
    coreMassX: 80,
    frontGroundX: 44,
    rearGroundX: 44,
    shields: 0,
    frontShieldX: -1,
    rearShieldX: -1,
    shieldedShields: 0,
    unshieldedShields: 0,
    cavalry: 0,
    frontCavX: -1,
    rearCavX: -1,
    bows: 0,
    frontBowX: -1,
    rearBowX: -1,
    mages: 0,
    frontMageX: -1,
    rearMageX: -1,
    trolls: 0,
    frontTrollX: -1,
    rearTrollX: -1,
    dragons: 0,
    divingDragons: 0,
    enemyTotalMobile: 0,
    enemyGround: 0,
    enemyFrontX: 378,
    enemyClosestToCastleDist: 400,
    enemyFrozenCount: 0,
    enemyParalyzedCount: 0,
    enemyMarkedFreyaCount: 0,
    enemyMarkedHuoquCount: 0,
    enemyMarkedRobinCount: 0,
    enemyDiving: false,
    inCombat: false,
    order: Posture.Attack,
    rallyX: 80,
    tacticLabel: '',
    wantsHold: false,
    breakingStalemate: false,
    noVanguardHold: false,
    groundRankBySlot: new Int8Array(TEAM_SIZE),
    roleRankBySlot: new Int8Array(TEAM_SIZE),
    roleCounts: new Int8Array(8), // 0..6 roles + 7=troll
  };
}

function getCachePair(sim) {
  let pair = SIM_TACTICAL_CACHE.get(sim);
  if (!pair) {
    pair = [createEmptySideSnapshot(), createEmptySideSnapshot()];
    SIM_TACTICAL_CACHE.set(sim, pair);
  }
  return pair;
}

function computeSideSnapshot(sim, side, out) {
  const team = getTeam(sim, side);
  const enemy = getTeam(sim, 1 - side);
  const dir = side === 0 ? 1 : -1;
  const castleX = getCastleX(sim, side);
  const enemyCastleX = getCastleX(sim, 1 - side);
  const now = getSimTime(sim);

  out.updatedAt = now;
  out.side = side;
  out.commanderId = getCommanderId(sim, side);
  out.formationId = resolveFormationId(sim, side);
  out.dir = dir;
  out.castleX = castleX;
  out.enemyCastleX = enemyCastleX;
  out.castleHpRatio = (sim.castleHp?.[side] ?? 300) / Math.max(1, sim.castleMaxHp?.[side] ?? 300);
  out.enemyCastleHpRatio =
    (sim.castleHp?.[1 - side] ?? 300) / Math.max(1, sim.castleMaxHp?.[1 - side] ?? 300);

  out.groundRankBySlot.fill(-1);
  out.roleRankBySlot.fill(-1);
  out.roleCounts.fill(0);

  let totalMobile = 0;
  let totalGround = 0;
  let groundSumX = 0;
  let frontGroundX = castleX;
  let rearGroundX = enemyCastleX;

  let shields = 0;
  let frontShieldX = -1;
  let rearShieldX = -1;
  let shieldedShields = 0;
  let unshieldedShields = 0;

  let cavalry = 0;
  let frontCavX = -1;
  let rearCavX = -1;

  let bows = 0;
  let frontBowX = -1;
  let rearBowX = -1;

  let mages = 0;
  let frontMageX = -1;
  let rearMageX = -1;

  let trolls = 0;
  let frontTrollX = -1;
  let rearTrollX = -1;

  let dragons = 0;
  let divingDragons = 0;

  let inCombat = false;

  // First pass: scan enemy team for threats, marks, freezes, front line
  let enemyTotalMobile = 0;
  let enemyGround = 0;
  let enemyFrontX = enemyCastleX;
  let enemyClosestToCastleDist = 400;
  let enemyFrozenCount = 0;
  let enemyParalyzedCount = 0;
  let enemyMarkedFreyaCount = 0;
  let enemyMarkedHuoquCount = 0;
  let enemyMarkedRobinCount = 0;
  let enemyDiving = false;

  if (enemy) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      const e = enemy[i];
      if (!e || !e.alive || e.garrisonSlot >= 0) continue;
      enemyTotalMobile++;
      if (e.freezeTimer > 0) enemyFrozenCount++;
      if (e.paralyzeTimer > 0) enemyParalyzedCount++;
      if (e.markTimer > 0) {
        if (e.markKind === MARK_KIND.FreyaAerial) enemyMarkedFreyaCount++;
        else if (e.markKind === MARK_KIND.HuoquBreak) enemyMarkedHuoquCount++;
        else if (e.markKind === MARK_KIND.RobinEagle) enemyMarkedRobinCount++;
      }
      if (e.role === Role.DragonRider) {
        if (e.flightPhase === FlightPhase.Dive || e.flightPhase === FlightPhase.Breath) {
          enemyDiving = true;
        }
      } else {
        enemyGround++;
        if (side === 0 ? e.x < enemyFrontX : e.x > enemyFrontX) {
          enemyFrontX = e.x;
        }
      }
      const distToCastle = Math.abs(e.x - castleX);
      if (distToCastle < enemyClosestToCastleDist) {
        enemyClosestToCastleDist = distToCastle;
      }
    }
  }

  // Second pass: scan friendly team & assign deterministic formation ranks
  if (team) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      const u = team[i];
      if (!u || !u.alive || u.garrisonSlot >= 0) continue;
      totalMobile++;

      if (u.attackFlash > 0 || u.hurtFlash > 0 || u.drawing) {
        inCombat = true;
      }

      if (u.role === Role.DragonRider) {
        dragons++;
        if (u.flightPhase === FlightPhase.Dive || u.flightPhase === FlightPhase.Breath) {
          divingDragons++;
        }
        continue;
      }

      // Ground unit
      out.groundRankBySlot[i] = totalGround;
      totalGround++;
      groundSumX += u.x;
      if (totalGround === 1 || (side === 0 ? u.x > frontGroundX : u.x < frontGroundX)) {
        frontGroundX = u.x;
      }
      if (totalGround === 1 || (side === 0 ? u.x < rearGroundX : u.x > rearGroundX)) {
        rearGroundX = u.x;
      }

      if (!inCombat) {
        const range = getUnitRange(sim, u, dir);
        if (Math.abs(enemyCastleX - u.x) <= Math.max(range + 10, 34)) {
          inCombat = true;
        } else if (enemyGround > 0 && Math.abs(enemyFrontX - u.x) <= Math.max(range + 8, 28)) {
          inCombat = true;
        }
      }

      if (u.isTroll) {
        out.roleRankBySlot[i] = trolls;
        trolls++;
        out.roleCounts[7] = trolls;
        if (frontTrollX < 0 || (side === 0 ? u.x > frontTrollX : u.x < frontTrollX)) frontTrollX = u.x;
        if (rearTrollX < 0 || (side === 0 ? u.x < rearTrollX : u.x > rearTrollX)) rearTrollX = u.x;
      } else if (u.role === Role.Shield) {
        out.roleRankBySlot[i] = shields;
        shields++;
        out.roleCounts[Role.Shield] = shields;
        if (frontShieldX < 0 || (side === 0 ? u.x > frontShieldX : u.x < frontShieldX)) frontShieldX = u.x;
        if (rearShieldX < 0 || (side === 0 ? u.x < rearShieldX : u.x > rearShieldX)) rearShieldX = u.x;
        if (u.protectionHp > 0 && u.protectionTimer > 0) shieldedShields++;
        else unshieldedShields++;
      } else if (u.role === Role.Infantry) {
        out.roleRankBySlot[i] = out.roleCounts[Role.Infantry];
        out.roleCounts[Role.Infantry]++;
        if (frontShieldX < 0 || (side === 0 ? u.x > frontShieldX : u.x < frontShieldX)) frontShieldX = u.x;
        if (rearShieldX < 0 || (side === 0 ? u.x < rearShieldX : u.x > rearShieldX)) rearShieldX = u.x;
      } else if (u.role === Role.Cavalry) {
        out.roleRankBySlot[i] = cavalry;
        cavalry++;
        out.roleCounts[Role.Cavalry] = cavalry;
        if (frontCavX < 0 || (side === 0 ? u.x > frontCavX : u.x < frontCavX)) frontCavX = u.x;
        if (rearCavX < 0 || (side === 0 ? u.x < rearCavX : u.x > rearCavX)) rearCavX = u.x;
      } else if (u.role === Role.Bow) {
        out.roleRankBySlot[i] = bows;
        bows++;
        out.roleCounts[Role.Bow] = bows;
        if (frontBowX < 0 || (side === 0 ? u.x > frontBowX : u.x < frontBowX)) frontBowX = u.x;
        if (rearBowX < 0 || (side === 0 ? u.x < rearBowX : u.x > rearBowX)) rearBowX = u.x;
      } else if (u.role === Role.Mage) {
        out.roleRankBySlot[i] = mages;
        mages++;
        out.roleCounts[Role.Mage] = mages;
        if (frontMageX < 0 || (side === 0 ? u.x > frontMageX : u.x < frontMageX)) frontMageX = u.x;
        if (rearMageX < 0 || (side === 0 ? u.x < rearMageX : u.x > rearMageX)) rearMageX = u.x;
      } else if (u.role === Role.Priest) {
        out.roleRankBySlot[i] = out.roleCounts[Role.Priest];
        out.roleCounts[Role.Priest]++;
        if (frontMageX < 0 || (side === 0 ? u.x > frontMageX : u.x < frontMageX)) frontMageX = u.x;
        if (rearMageX < 0 || (side === 0 ? u.x < rearMageX : u.x > rearMageX)) rearMageX = u.x;
      }
    }
  }

  const centroidX = totalGround > 0 ? groundSumX / totalGround : offsetFromCastle(castleX, dir, 56);
  const coreMassX =
    totalGround >= 3 ? (groundSumX - frontGroundX) / (totalGround - 1) : centroidX;

  out.totalMobile = totalMobile;
  out.totalGround = totalGround;
  out.centroidX = centroidX;
  out.coreMassX = coreMassX;
  out.frontGroundX = totalGround > 0 ? frontGroundX : offsetFromCastle(castleX, dir, 56);
  out.rearGroundX = totalGround > 0 ? rearGroundX : offsetFromCastle(castleX, dir, 48);

  out.shields = shields;
  out.frontShieldX = frontShieldX;
  out.rearShieldX = rearShieldX;
  out.shieldedShields = shieldedShields;
  out.unshieldedShields = unshieldedShields;

  out.cavalry = cavalry;
  out.frontCavX = frontCavX;
  out.rearCavX = rearCavX;

  out.bows = bows;
  out.frontBowX = frontBowX;
  out.rearBowX = rearBowX;

  out.mages = mages;
  out.frontMageX = frontMageX;
  out.rearMageX = rearMageX;

  out.trolls = trolls;
  out.frontTrollX = frontTrollX;
  out.rearTrollX = rearTrollX;

  out.dragons = dragons;
  out.divingDragons = divingDragons;

  out.enemyTotalMobile = enemyTotalMobile;
  out.enemyGround = enemyGround;
  out.enemyFrontX = enemyFrontX;
  out.enemyClosestToCastleDist = enemyClosestToCastleDist;
  out.enemyFrozenCount = enemyFrozenCount;
  out.enemyParalyzedCount = enemyParalyzedCount;
  out.enemyMarkedFreyaCount = enemyMarkedFreyaCount;
  out.enemyMarkedHuoquCount = enemyMarkedHuoquCount;
  out.enemyMarkedRobinCount = enemyMarkedRobinCount;
  out.enemyDiving = enemyDiving;
  out.inCombat = inCombat;

  return out;
}

// ============================================================================
// Shared micro-formation helpers used by individual commander profiles
// ============================================================================

function holdBehindShields(snap, unit, minBehind, maxBehind) {
  if (snap.shields <= 0 || snap.frontShieldX < 0) return null;
  const behind = isBehind(unit.x, snap.frontShieldX, snap.dir);
  if (behind < minBehind) {
    return { hold: true, speedMult: 0.0 };
  }
  if (behind <= maxBehind) {
    return { hold: false, speedMult: 0.92 };
  }
  return { hold: false, speedMult: 1.0 };
}

function paceWithAnchor(snap, unit, anchorX, maxAhead, slowAhead, slowMult = 0.72) {
  if (anchorX < 0) return null;
  const ahead = isAhead(unit.x, anchorX, snap.dir);
  if (ahead > maxAhead) {
    return { hold: true, speedMult: 0.0 };
  }
  if (ahead > slowAhead) {
    return { hold: false, speedMult: slowMult };
  }
  return null;
}

function holdAtRally(snap, unit, rallyX, tolerance = 8) {
  const pastRally = isAhead(unit.x, rallyX, snap.dir);
  if (pastRally >= -tolerance) {
    return { hold: true, speedMult: 0.0 };
  }
  return { hold: false, speedMult: 1.0 };
}

// ============================================================================
// 24 Bespoke Commander Tactical Formation AI Profiles (mapped to 16 formations)
// ============================================================================

export const COMMANDER_AI_PROFILES = Object.freeze({
  // 01. 铁砧老爹·巴顿 -> 罗马龟甲阵 (Testudo)
  barton: Object.freeze({
    id: 'barton',
    formationId: 'testudo',
    offenseRating: 32,
    rallyOffset: 62,
    maxLeadAhead: 24,
    maxHoldSeconds: 11.5,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st, sim, side } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 62);
      const anvilActive = st.anvilWallTimer > 0 || isStrategyActive(sim, side, Strategy.IronWall);
      if (anvilActive && snap.shields >= 2) {
        return { order: Posture.Attack, rallyX, tacticLabel: '壁垒压阵', wantsHold: false, noVanguardHold: true };
      }
      const fiveStackReady = snap.shields >= 5 || (snap.shields >= 4 && snap.mages >= 1);
      if (!fiveStackReady && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '集结五盾', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '铁壁平推', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (unit.role === Role.Shield && !unit.isTroll && snap.shields >= 2 && st.anvilWallTimer <= 0) {
        const paced = paceWithAnchor(snap, unit, snap.rearShieldX, 24, 14, 0.72);
        if (paced) return paced;
      }
      if (unit.role === Role.Mage || unit.role === Role.Bow) {
        const res = holdBehindShields(snap, unit, 16, 36);
        if (res) return res;
      }
      return null;
    },
  }),

  // 02. 圣光修女·克拉拉 -> 圆阵 (Circle)
  clara: Object.freeze({
    id: 'clara',
    formationId: 'circle',
    offenseRating: 26,
    rallyOffset: 66,
    maxLeadAhead: 26,
    maxHoldSeconds: 11.0,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX =
        st.sanctuaryTimer > 0 ? clampFieldX(st.sanctuaryX) : offsetFromCastle(snap.castleX, snap.dir, 66);
      if (st.sanctuaryTimer > 0) {
        return { order: Posture.Guard, rallyX, tacticLabel: '圣光庇护', wantsHold: true };
      }
      const clusterReady = snap.shields >= 2 && snap.mages >= 2;
      if (!clusterReady && snap.totalGround < 5 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '圣咏集结', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '圣盾推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.sanctuaryTimer > 0 && Math.abs(unit.x - st.sanctuaryX) <= 48) {
        return { hold: true, speedMult: 0.0 };
      }
      if (unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 18, 36);
        if (res) return res;
      }
      if (unit.role === Role.Shield && !unit.isTroll && snap.mages > 0 && snap.frontMageX >= 0) {
        const paced = paceWithAnchor(snap, unit, snap.frontMageX, 38, 26, 0.74);
        if (paced) return paced;
      }
      return null;
    },
  }),

  // 03. 堡垒建筑师·霍克 -> 空心方阵 (Hollow Square)
  hawke: Object.freeze({
    id: 'hawke',
    formationId: 'hollow_square',
    offenseRating: 40,
    rallyOffset: 30,
    maxLeadAhead: 26,
    maxHoldSeconds: 11.5,
    bowBehindShieldMin: 14,
    bowBehindShieldMax: 30,
    mageBehindShieldMin: 14,
    mageBehindShieldMax: 30,
    evaluateMacro(ctx) {
      const { snap, sim, side } = ctx;
      const gateRallyX = offsetFromCastle(snap.castleX, snap.dir, 30);
      const fortifyActive = isStrategyActive(sim, side, Strategy.Fortify);
      const enemyDepleted = snap.enemyTotalMobile <= 2 && snap.totalGround >= 4;
      const bigAdvantage = snap.totalGround >= snap.enemyTotalMobile + 4 && !fortifyActive;
      if (enemyDepleted || bigAdvantage) {
        return { order: Posture.Attack, rallyX: gateRallyX, tacticLabel: '出城反推', wantsHold: false };
      }
      return { order: Posture.Guard, rallyX: gateRallyX, tacticLabel: '城门固守', wantsHold: true };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (snap.wantsHold && unit.role === Role.Shield && !unit.isTroll) {
        const distFromCastle = Math.abs(unit.x - snap.castleX);
        if (distFromCastle <= 34) {
          return { hold: true, speedMult: 0.0 };
        }
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 14, 30);
        if (res) return res;
      }
      return null;
    },
  }),

  // 04. 沉睡山岭·格罗姆 -> 鱼鳞阵 (Fish Scale)
  grom: Object.freeze({
    id: 'grom',
    formationId: 'fish_scale',
    offenseRating: 62,
    rallyOffset: 60,
    maxLeadAhead: 30,
    maxHoldSeconds: 12.0,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 38,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 60);
      if (st.dormant) {
        return { order: Posture.Guard, rallyX, tacticLabel: '蛰伏待机', wantsHold: true };
      }
      if (st.earthAwakenTimer > 0 || snap.trolls > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '巨魔反推', wantsHold: false, noVanguardHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '重装推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.dormant) {
        return holdAtRally(snap, unit, snap.rallyX, 10);
      }
      if (snap.trolls > 0 && !unit.isTroll && snap.frontTrollX >= 0) {
        const paced = paceWithAnchor(snap, unit, snap.frontTrollX, 24, 10, 0.78);
        if (paced) return paced;
      }
      return null;
    },
  }),

  // 05. 神射猎王·罗宾 -> 雁行阵 (Wild Goose)
  robin: Object.freeze({
    id: 'robin',
    formationId: 'wild_goose',
    offenseRating: 78,
    rallyOffset: 72,
    maxLeadAhead: 32,
    maxHoldSeconds: 9.5,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 72);
      if (st.volleyMarkTimer > 0 || snap.enemyMarkedRobinCount > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '鹰眼齐射', wantsHold: false };
      }
      if (snap.shields < 2 && snap.bows >= 1 && snap.enemyClosestToCastleDist > 90) {
        return { order: Posture.Guard, rallyX, tacticLabel: '待盾护弓', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '远程狙阵', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (unit.role === Role.Bow) {
        const res = holdBehindShields(snap, unit, 18, 36);
        if (res) return res;
      }
      if (unit.role === Role.Shield && !unit.isTroll && snap.bows > 0 && snap.frontBowX >= 0) {
        const paced = paceWithAnchor(snap, unit, snap.frontBowX, 42, 30, 0.8);
        if (paced) return paced;
      }
      return null;
    },
  }),

  // 06. 焦土纵火狂·伊格尼斯 -> 线列阵 (Line Formation)
  ignis: Object.freeze({
    id: 'ignis',
    formationId: 'line_formation',
    offenseRating: 92,
    rallyOffset: 74,
    maxLeadAhead: 36,
    maxHoldSeconds: 8.5,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st, sim } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 74);
      const isWet = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
      if (st.fireWallTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '火墙强攻', wantsHold: false, noVanguardHold: true };
      }
      if (sim.weather === WeatherKind.Clear) {
        return { order: Posture.Attack, rallyX, tacticLabel: '晴日焦土', wantsHold: false };
      }
      if (isWet && snap.totalGround < snap.enemyTotalMobile + 2 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '雨天控线', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '炎矢推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, sim } = ctx;
      const isWet = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
      if (unit.role === Role.Bow) {
        const res = holdBehindShields(snap, unit, isWet ? 20 : 14, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 07. 寒霜女爵·艾莎 -> 雁行阵 (Wild Goose)
  elsa: Object.freeze({
    id: 'elsa',
    formationId: 'wild_goose',
    offenseRating: 64,
    rallyOffset: 70,
    maxLeadAhead: 30,
    maxHoldSeconds: 9.5,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 70);
      if (snap.enemyFrozenCount > 0 || st.skillActiveTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '寒霜碎冰', wantsHold: false, noVanguardHold: true };
      }
      if (snap.shields < 2 && snap.bows >= 1 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '叠霜固阵', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '冰矢压制', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (snap.enemyFrozenCount > 0) {
        return { hold: false, speedMult: 1.0 };
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 18, 36);
        if (res) return res;
      }
      return null;
    },
  }),

  // 08. 沼泽毒师·维克 -> 线列阵 (Line Formation)
  vick: Object.freeze({
    id: 'vick',
    formationId: 'line_formation',
    offenseRating: 62,
    rallyOffset: 68,
    maxLeadAhead: 28,
    maxHoldSeconds: 10.0,
    bowBehindShieldMin: 20,
    bowBehindShieldMax: 38,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 68);
      if (st.poisonCloudTimer > 0) {
        const cloudBackX = clampFieldX(st.poisonCloudX - snap.dir * 30);
        return { order: Posture.Guard, rallyX: cloudBackX, tacticLabel: '毒雾拉扯', wantsHold: true };
      }
      const grouped = snap.shields >= 2 && snap.bows >= 2;
      if (!grouped && snap.totalGround < 5 && snap.enemyClosestToCastleDist > 86) {
        return { order: Posture.Guard, rallyX, tacticLabel: '毒阵集结', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '瘟疫蚕食', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.poisonCloudTimer > 0 && unit.role === Role.Bow) {
        const behindCloud = isBehind(unit.x, st.poisonCloudX, snap.dir);
        if (behindCloud < 16) return { hold: true, speedMult: 0.0 };
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 20, 38);
        if (res) return res;
      }
      return null;
    },
  }),

  // 09. 赤红枪骑·兰斯 -> 锋矢阵 (Arrowhead)
  lance: Object.freeze({
    id: 'lance',
    formationId: 'arrowhead',
    offenseRating: 90,
    rallyOffset: 76,
    maxLeadAhead: 32,
    maxHoldSeconds: 8.5,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st, sim, side } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 76);
      const chargeBuff = st.redHornTimer > 0 || isStrategyActive(sim, side, Strategy.IronCavalry);
      if (chargeBuff) {
        return { order: Posture.Attack, rallyX, tacticLabel: '赤骑破阵', wantsHold: false, noVanguardHold: true };
      }
      if (snap.cavalry > 0 && snap.cavalry < 2 && snap.totalGround < 4 && snap.enemyClosestToCastleDist > 92) {
        return { order: Posture.Guard, rallyX, tacticLabel: '铁骑攒波', wantsHold: true };
      }
      if (
        snap.cavalry >= 2 &&
        snap.frontCavX >= 0 &&
        snap.rearCavX >= 0 &&
        Math.abs(snap.frontCavX - snap.rearCavX) > 48 &&
        snap.enemyClosestToCastleDist > 95
      ) {
        return { order: Posture.Attack, rallyX, tacticLabel: '铁骑攒波', wantsHold: false };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '赤骑冲锋', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st, sim, side } = ctx;
      const chargeBuff = st.redHornTimer > 0 || isStrategyActive(sim, side, Strategy.IronCavalry);
      if (chargeBuff) return { hold: false, speedMult: 1.0 };
      if (unit.role === Role.Cavalry) {
        if (snap.cavalry < 2 && snap.totalGround < 4) {
          return holdAtRally(snap, unit, snap.rallyX, 8);
        }
        if (snap.cavalry >= 2 && snap.rearCavX >= 0) {
          const paced = paceWithAnchor(snap, unit, snap.rearCavX, 36, 20, 0.7);
          if (paced) return paced;
        }
      }
      return null;
    },
  }),

  // 10. 蝗群征兵官·卡恩 -> 纵队阵 (Column)
  kahn: Object.freeze({
    id: 'kahn',
    formationId: 'column',
    offenseRating: 74,
    rallyOffset: 68,
    maxLeadAhead: 38,
    maxHoldSeconds: 8.0,
    bowBehindShieldMin: 14,
    bowBehindShieldMax: 30,
    mageBehindShieldMin: 14,
    mageBehindShieldMax: 30,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 68);
      if (snap.totalGround >= 6 || st.skillActiveTimer > 0 || st.aiHoldTimer >= 3.0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '蝗群狂潮', wantsHold: false, noVanguardHold: true };
      }
      if (snap.totalGround >= 1 && snap.totalGround < 6 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '蓄兵成潮', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '人海冲阵', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (snap.totalGround >= 6 || st.skillActiveTimer > 0) {
        return { hold: false, speedMult: 1.0 };
      }
      if (snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      return null;
    },
  }),

  // 11. 闪电袭城者·莉亚 -> 斜行阵 (Oblique Order)
  leah: Object.freeze({
    id: 'leah',
    formationId: 'oblique_order',
    offenseRating: 92,
    rallyOffset: 84,
    maxLeadAhead: 46,
    maxHoldSeconds: 8.0,
    bowBehindShieldMin: 14,
    bowBehindShieldMax: 30,
    mageBehindShieldMin: 14,
    mageBehindShieldMax: 30,
    evaluateMacro(ctx) {
      const { snap, st, now } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 84);
      const earlyWindow = now < COMMANDER_SPECS.leah.earlyCastleTime;
      if (earlyWindow || st.blitzTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '闪电速推', wantsHold: false, noVanguardHold: true };
      }
      if (snap.totalMobile + 2 <= snap.enemyTotalMobile && snap.totalMobile < 5 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '重整突击', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '疾电奔袭', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st, now } = ctx;
      if (now < COMMANDER_SPECS.leah.earlyCastleTime || st.blitzTimer > 0) {
        return { hold: false, speedMult: 1.0 };
      }
      if (snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      return null;
    },
  }),

  // 12. 逐风可汗·铁木尔 -> 鹤翼阵 (Crane Wing)
  temur: Object.freeze({
    id: 'temur',
    formationId: 'crane_wing',
    offenseRating: 80,
    rallyOffset: 74,
    maxLeadAhead: 36,
    maxHoldSeconds: 9.0,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st, sim } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 74);
      const relWind = getBattleWind(sim) * snap.dir;
      const tailwind = st.windOverrideTimer > 0 || relWind >= 0.12;
      const headwind = st.windOverrideTimer <= 0 && relWind <= -0.12;
      if (tailwind) {
        return { order: Posture.Attack, rallyX, tacticLabel: '顺风强攻', wantsHold: false, noVanguardHold: true };
      }
      if (headwind && snap.enemyClosestToCastleDist > 82) {
        return { order: Posture.Guard, rallyX, tacticLabel: '逆风蓄势', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '逐风游击', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st, sim } = ctx;
      const relWind = getBattleWind(sim) * snap.dir;
      if (st.windOverrideTimer > 0 || relWind >= 0.12) {
        return { hold: false, speedMult: 1.0 };
      }
      if (relWind <= -0.12 && snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      if (unit.role === Role.Bow) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 13. 雷鸣大法师·特斯拉 -> 罗马三列阵 (Triplex Acies)
  tesla: Object.freeze({
    id: 'tesla',
    formationId: 'triplex_acies',
    offenseRating: 86,
    rallyOffset: 68,
    maxLeadAhead: 26,
    maxHoldSeconds: 9.5,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 32,
    evaluateRoleOrders({ orders, front, count, wounded, enemyFront, st }) {
      if (!count[Role.Mage]) return;
      const mageDistance = enemyFront - front[Role.Mage];
      const shieldLead = front[Role.Shield] - front[Role.Mage];
      const screened = shieldLead >= 8 && shieldLead <= 65;
      if (!screened && Math.abs(mageDistance) <= 48) {
        orders[Role.Mage] = Posture.Retreat;
        if (count[Role.Shield]) orders[Role.Shield] = Posture.Attack;
      } else if (screened && st.teslaBoltsRemaining > 0) {
        orders[Role.Shield] = Posture.Attack;
        if (wounded[Role.Mage] * 2 <= count[Role.Mage]) orders[Role.Mage] = Posture.Attack;
      } else if (screened && mageDistance >= 0 && mageDistance <= 50) {
        orders[Role.Mage] = Posture.Guard;
      }
    },
    evaluateMacro(ctx) {
      const { snap, st, sim } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 68);
      const stormSurge =
        sim.weather === WeatherKind.Storm ||
        st.teslaBoltsRemaining > 0 ||
        snap.enemyParalyzedCount > 0;
      if (stormSurge) {
        return { order: Posture.Attack, rallyX, tacticLabel: '雷暴强推', wantsHold: false, noVanguardHold: true };
      }
      if (snap.shields < 2 && snap.mages >= 1 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '护法集阵', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '盾法缓推', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st, sim } = ctx;
      const stormSurge =
        sim.weather === WeatherKind.Storm ||
        st.teslaBoltsRemaining > 0 ||
        snap.enemyParalyzedCount > 0;
      if (unit.role === Role.Shield && !unit.isTroll && snap.mages > 0 && snap.frontMageX >= 0 && !stormSurge) {
        const paced = paceWithAnchor(snap, unit, snap.frontMageX, 30, 18, 0.64);
        if (paced) return paced;
      }
      if (unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 14, 30);
        if (res) return res;
      }
      return null;
    },
  }),

  // 14. 龙裔空骑·德拉科 -> 鹤翼阵 (Crane Wing)
  draco: Object.freeze({
    id: 'draco',
    formationId: 'crane_wing',
    offenseRating: 84,
    rallyOffset: 70,
    maxLeadAhead: 32,
    maxHoldSeconds: 10.0,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 70);
      if (snap.divingDragons > 0 || st.skillActiveTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '龙息协同', wantsHold: false, noVanguardHold: true };
      }
      if (snap.dragons > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '空地齐进', wantsHold: false };
      }
      if (snap.totalGround < 5 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '待龙升空', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '龙骑压制', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (snap.dragons === 0 && snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 15. 苍穹女武神·芙蕾雅 -> 斜行阵 (Oblique Order)
  freya: Object.freeze({
    id: 'freya',
    formationId: 'oblique_order',
    offenseRating: 86,
    rallyOffset: 76,
    maxLeadAhead: 32,
    maxHoldSeconds: 9.5,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 76);
      const ambushTriggered =
        snap.enemyMarkedFreyaCount > 0 || snap.divingDragons > 0 || st.skillActiveTimer > 0;
      if (ambushTriggered) {
        return { order: Posture.Attack, rallyX, tacticLabel: '空骑猎杀', wantsHold: false, noVanguardHold: true };
      }
      if (snap.cavalry > 0 && snap.enemyClosestToCastleDist > 92) {
        return { order: Posture.Guard, rallyX, tacticLabel: '待标伏击', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '双线夹击', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      const ambushTriggered =
        snap.enemyMarkedFreyaCount > 0 || snap.divingDragons > 0 || st.skillActiveTimer > 0;
      if (ambushTriggered) return { hold: false, speedMult: 1.0 };
      if (unit.role === Role.Cavalry && snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 10);
      }
      return null;
    },
  }),

  // 16. 星辉大贤者·梅林 -> 圆阵 (Circle)
  merlin: Object.freeze({
    id: 'merlin',
    formationId: 'circle',
    offenseRating: 78,
    rallyOffset: 64,
    maxLeadAhead: 26,
    maxHoldSeconds: 11.5,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st, now } = ctx;
      if (st.starZoneTimer > 0) {
        return {
          order: Posture.Guard,
          rallyX: clampFieldX(st.starZoneX),
          tacticLabel: '星阵固守',
          wantsHold: true,
        };
      }
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 64);
      const earlyScaling = now < 42 && st.starlightStacks < 1 && snap.mages + snap.dragons < 3;
      if (earlyScaling && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '蓄辉稳守', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '星辉推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.starZoneTimer > 0) {
        if (Math.abs(unit.x - st.starZoneX) <= 50) {
          return { hold: true, speedMult: 0.0 };
        }
        return { hold: false, speedMult: 1.0 };
      }
      if (unit.role === Role.Mage || unit.role === Role.Bow) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 17. 巨魔驯兽师·乌格 -> 偃月阵 (Crescent)
  ug: Object.freeze({
    id: 'ug',
    formationId: 'crescent',
    offenseRating: 76,
    rallyOffset: 66,
    maxLeadAhead: 28,
    maxHoldSeconds: 10.0,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 36,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 66);
      if (st.trollFrenzyTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '狂魔投掷', wantsHold: false, noVanguardHold: true };
      }
      if (snap.trolls > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '巨魔护航', wantsHold: false };
      }
      if (snap.totalGround < 4 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '蓄力唤魔', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '毒盾推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (snap.trolls > 0 && !unit.isTroll && snap.frontTrollX >= 0) {
        const paced = paceWithAnchor(snap, unit, snap.frontTrollX, 24, 12, 0.76);
        if (paced) return paced;
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 18. 骰子赌徒·杰克 -> 长蛇阵 (Long Snake)
  jack: Object.freeze({
    id: 'jack',
    formationId: 'long_snake',
    offenseRating: 72,
    rallyOffset: 70,
    maxLeadAhead: 34,
    maxHoldSeconds: 9.0,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 70);
      if (st.gambleBuffTimer > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '变天猛攻', wantsHold: false, noVanguardHold: true };
      }
      if (st.weatherStableTimer >= 10.0 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '静候变天', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '伺机押注', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.gambleBuffTimer > 0) return { hold: false, speedMult: 1.0 };
      if (st.weatherStableTimer >= 10.0 && snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      return null;
    },
  }),

  // 19. 镜像智械·零号 -> 长蛇阵 (Long Snake) + 动态扫描变阵反制
  zero: Object.freeze({
    id: 'zero',
    formationId: 'long_snake',
    offenseRating: 70,
    rallyOffset: 70,
    maxLeadAhead: 30,
    maxHoldSeconds: 9.5,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 34,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 70);
      const enemyDom = st.scannedEnemyRole;
      if ((enemyDom === Role.Cavalry || enemyDom === Role.Shield) && snap.totalGround < 5 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '防反克制', wantsHold: true };
      }
      if (enemyDom === Role.Bow || enemyDom === Role.Mage) {
        return { order: Posture.Attack, rallyX, tacticLabel: '反制突进', wantsHold: false, noVanguardHold: true };
      }
      if (enemyDom === Role.DragonRider) {
        return { order: Posture.Attack, rallyX, tacticLabel: '对空反制', wantsHold: false };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '扫描推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (st.scannedEnemyRole === Role.Bow || st.scannedEnemyRole === Role.Mage) {
        return { hold: false, speedMult: 1.0 };
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 20. 狂血战神·阿瑞斯 -> 楔形阵 (Wedge)
  ares: Object.freeze({
    id: 'ares',
    formationId: 'wedge',
    offenseRating: 95,
    rallyOffset: 74,
    maxLeadAhead: 34,
    maxHoldSeconds: 9.0,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 32,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 32,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 74);
      const bloodRage = snap.castleHpRatio <= COMMANDER_SPECS.ares.rageThreshold || st.bloodRageTimer > 0;
      if (bloodRage) {
        return { order: Posture.Attack, rallyX, tacticLabel: '残血死战', wantsHold: false, noVanguardHold: true };
      }
      if (snap.totalGround < 4 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '蓄血稳防', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '战神推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      if (snap.castleHpRatio <= COMMANDER_SPECS.ares.rageThreshold || st.bloodRageTimer > 0) {
        return { hold: false, speedMult: 1.0 };
      }
      if (snap.wantsHold) {
        return holdAtRally(snap, unit, snap.rallyX, 8);
      }
      return null;
    },
  }),

  // 21. 岩石锻造师·布洛克 -> 马其顿方阵 (Phalanx)
  brokk: Object.freeze({
    id: 'brokk',
    formationId: 'phalanx',
    offenseRating: 58,
    rallyOffset: 62,
    maxLeadAhead: 24,
    maxHoldSeconds: 11.0,
    bowBehindShieldMin: 18,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 32,
    evaluateRoleOrders({ orders, front, count, enemyFront, trollFront }) {
      if (!count[Role.Shield]) {
        for (const role of [Role.Bow, Role.Mage]) {
          if (count[role] && Math.abs(enemyFront - front[role]) <= 55) orders[role] = Posture.Retreat;
        }
        return;
      }
      const shieldFront = front[Role.Shield];
      if (trollFront !== -Infinity && shieldFront - trollFront > 24 && enemyFront - shieldFront > 18) {
        orders[Role.Shield] = Posture.Guard;
      } else if (trollFront >= shieldFront - 24 && trollFront <= shieldFront + 36) {
        orders[Role.Shield] = Posture.Attack;
      }
    },
    evaluateMacro(ctx) {
      const { snap } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 62);
      if (snap.trolls > 0) {
        return { order: Posture.Attack, rallyX, tacticLabel: '盾魔共生', wantsHold: false };
      }
      if (snap.shields < 3 && snap.enemyClosestToCastleDist > 85) {
        return { order: Posture.Guard, rallyX, tacticLabel: '锻盾待魔', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '岩盾推进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (snap.trolls > 0 && snap.frontTrollX >= 0) {
        if (unit.role === Role.Shield && !unit.isTroll) {
          const aheadOfTroll = isAhead(unit.x, snap.frontTrollX, snap.dir);
          if (aheadOfTroll > 26) return { hold: true, speedMult: 0.0 };
          if (aheadOfTroll > 12) return { hold: false, speedMult: 0.68 };
        }
        if (unit.isTroll && snap.shields > 0 && snap.frontShieldX >= 0) {
          const trollAhead = isAhead(unit.x, snap.frontShieldX, snap.dir);
          if (trollAhead > 28) return { hold: true, speedMult: 0.0 };
          if (trollAhead > 16) return { hold: false, speedMult: 0.78 };
        }
      }
      if (unit.role === Role.Bow || unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 16, 34);
        if (res) return res;
      }
      return null;
    },
  }),

  // 22. 破阵游骑·霍去 -> 楔形阵 (Wedge)
  huoqu: Object.freeze({
    id: 'huoqu',
    formationId: 'wedge',
    offenseRating: 88,
    rallyOffset: 76,
    maxLeadAhead: 38,
    maxHoldSeconds: 9.0,
    bowBehindShieldMin: 20,
    bowBehindShieldMax: 42,
    mageBehindShieldMin: 18,
    mageBehindShieldMax: 36,
    evaluateRoleOrders({ orders, front, count, wounded, enemyFront, st, marked }) {
      if (!count[Role.Cavalry]) return;
      const cavDistance = enemyFront - front[Role.Cavalry];
      const bowGap = front[Role.Cavalry] - front[Role.Bow];
      if (marked || (st.huoquWindowTimer > 0 && count[Role.Bow] && bowGap <= 44)) {
        orders[Role.Cavalry] = Posture.Attack;
        if (count[Role.Bow] && orders[Role.Bow] !== Posture.Retreat) orders[Role.Bow] = Posture.Attack;
      } else if (count[Role.Bow] && bowGap > 44 && cavDistance > 24 && cavDistance < 90) {
        orders[Role.Cavalry] = wounded[Role.Cavalry] * 2 > count[Role.Cavalry] ? Posture.Retreat : Posture.Guard;
        if (orders[Role.Bow] !== Posture.Retreat) orders[Role.Bow] = Posture.Attack;
      }
    },
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 76);
      const markedSurge = snap.enemyMarkedHuoquCount > 0 || st.huoquWindowTimer > 0;
      if (markedSurge) {
        return { order: Posture.Attack, rallyX, tacticLabel: '破阵集火', wantsHold: false, noVanguardHold: true };
      }
      if (snap.cavalry === 0 && snap.bows >= 1 && snap.totalGround < 4 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '待骑破阵', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '骑弓二段', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st } = ctx;
      const markedSurge = snap.enemyMarkedHuoquCount > 0 || st.huoquWindowTimer > 0;
      if (unit.role === Role.Bow) {
        if (markedSurge) {
          return { hold: false, speedMult: 1.0 };
        }
        if (snap.cavalry > 0 && snap.frontCavX >= 0) {
          const behindCav = isBehind(unit.x, snap.frontCavX, snap.dir);
          if (behindCav < 24) return { hold: true, speedMult: 0.0 };
        } else if (snap.shields > 0) {
          const res = holdBehindShields(snap, unit, 18, 36);
          if (res) return res;
        }
      }
      return null;
    },
  }),

  // 23. 飞将军·李广 -> 方阵 (Square)
  liguang: Object.freeze({
    id: 'liguang',
    formationId: 'square',
    offenseRating: 82,
    rallyOffset: 70,
    maxLeadAhead: 28,
    maxHoldSeconds: 10.0,
    bowBehindShieldMin: 14,
    bowBehindShieldMax: 40,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 36,
    evaluateMacro(ctx) {
      const { snap, st } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 70);
      if (st.holdShieldTimer > 0) {
        return { order: Posture.Guard, rallyX, tacticLabel: '盾定齐射', wantsHold: true };
      }
      if (snap.shields < 2 && snap.bows >= 1 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '结阵待盾', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '盾弓联阵', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap } = ctx;
      if (unit.role === Role.Bow) {
        if (snap.shields > 0 && snap.frontShieldX >= 0) {
          const behind = isBehind(unit.x, snap.frontShieldX, snap.dir);
          if (behind < 14) return { hold: true, speedMult: 0.0 };
          if (behind > 40) return { hold: false, speedMult: 1.0 };
          return { hold: false, speedMult: 0.94 };
        }
      }
      if (unit.role === Role.Shield && !unit.isTroll && snap.bows > 0 && snap.frontBowX >= 0) {
        const aheadOfBows = isAhead(unit.x, snap.frontBowX, snap.dir);
        if (aheadOfBows > 36) return { hold: true, speedMult: 0.0 };
        if (aheadOfBows > 24) return { hold: false, speedMult: 0.72 };
      }
      return null;
    },
  }),

  // 24. 圣盾秘法师·加百列 -> 罗马龟甲阵 (Testudo)
  gabriel: Object.freeze({
    id: 'gabriel',
    formationId: 'testudo',
    offenseRating: 66,
    rallyOffset: 66,
    maxLeadAhead: 26,
    maxHoldSeconds: 10.5,
    bowBehindShieldMin: 16,
    bowBehindShieldMax: 34,
    mageBehindShieldMin: 16,
    mageBehindShieldMax: 32,
    evaluateMacro(ctx) {
      const { snap, st, sim, side } = ctx;
      const rallyX = offsetFromCastle(snap.castleX, snap.dir, 66);
      const curtainActive = st.arcaneCurtainTimer > 0 || isStrategyActive(sim, side, Strategy.MagicShield);
      if (curtainActive) {
        return { order: Posture.Attack, rallyX, tacticLabel: '帷幕震荡', wantsHold: false, noVanguardHold: true };
      }
      if (snap.shields >= 1 && snap.mages === 0 && snap.totalGround < 4 && snap.enemyClosestToCastleDist > 88) {
        return { order: Posture.Guard, rallyX, tacticLabel: '待法套盾', wantsHold: true };
      }
      return { order: Posture.Attack, rallyX, tacticLabel: '盾幕齐进', wantsHold: false };
    },
    evaluateUnitMove(ctx, unit) {
      const { snap, st, sim, side } = ctx;
      const curtainActive = st.arcaneCurtainTimer > 0 || isStrategyActive(sim, side, Strategy.MagicShield);
      if (unit.role === Role.Shield && !unit.isTroll && !curtainActive && snap.mages > 0 && snap.frontMageX >= 0) {
        const hasShield = unit.protectionHp > 0 && unit.protectionTimer > 0;
        const aheadOfMage = isAhead(unit.x, snap.frontMageX, snap.dir);
        if (!hasShield && aheadOfMage > 24 && aheadOfMage < 68) {
          return { hold: true, speedMult: 0.0 };
        }
        if (aheadOfMage > 34) {
          return { hold: false, speedMult: 0.72 };
        }
      }
      if (unit.role === Role.Mage) {
        const res = holdBehindShields(snap, unit, 14, 30);
        if (res) return res;
      }
      return null;
    },
  }),
});

// ============================================================================
// Active Formation Lookup & Combat Modifiers
// ============================================================================

function resolveFormationId(sim, side) {
  const commanderId = getCommanderId(sim, side);
  if (!commanderId) return null;
  if (commanderId === 'zero') {
    const scanned = sim?.commanderState?.[side]?.scannedEnemyRole;
    if (scanned >= 0 && ZERO_ADAPTIVE_FORMATIONS[scanned]) {
      return ZERO_ADAPTIVE_FORMATIONS[scanned];
    }
  }
  return COMMANDER_AI_PROFILES[commanderId]?.formationId || null;
}

export function getCommanderFormation(sim, side) {
  const formationId = resolveFormationId(sim, side);
  return formationId ? HISTORICAL_FORMATIONS[formationId] || null : null;
}

export function applyCommanderFormationRoleOrders(commanderId, context) {
  COMMANDER_AI_PROFILES[commanderId]?.evaluateRoleOrders?.(context);
}

export function getFormationCombatModifiers(sim, unit) {
  if (!sim || !unit || !unit.alive || unit.spectating || unit.garrisonSlot >= 0) {
    return NEUTRAL_FORMATION_MODIFIERS;
  }
  const side = unit.leftSide ? 0 : 1;
  const formation = getCommanderFormation(sim, side);
  if (!formation) return NEUTRAL_FORMATION_MODIFIERS;
  const pair = SIM_TACTICAL_CACHE.get(sim);
  const snap = pair ? pair[side] : null;
  return formation.getModifiers(unit, snap);
}

// ============================================================================
// Macro Tactical AI Evaluation
// ============================================================================

export function evaluateCommanderMacroAI(sim, side, dt = 0.05) {
  const st = sim?.commanderState?.[side];
  const commanderId = getCommanderId(sim, side);
  const profile = commanderId ? COMMANDER_AI_PROFILES[commanderId] : null;
  const pair = getCachePair(sim);
  const snap = computeSideSnapshot(sim, side, pair[side]);
  const formation = getCommanderFormation(sim, side);

  if (!st || !profile) {
    return {
      order: sim?.posture?.[side] ?? Posture.Attack,
      rallyX: offsetFromCastle(snap.castleX, snap.dir, 70),
      tacticLabel: '',
    };
  }

  // Respect player manual order — never override when not in 'auto'
  if (sim.manualOrder && sim.manualOrder[side] !== 'auto') {
    snap.order = sim.posture?.[side] ?? Posture.Attack;
    snap.wantsHold = false;
    snap.breakingStalemate = false;
    return {
      order: snap.order,
      rallyX: st.aiRallyX || offsetFromCastle(snap.castleX, snap.dir, profile.rallyOffset),
      tacticLabel: st.aiTacticLabel || '',
    };
  }

  const now = getSimTime(sim);
  const safeDt = Math.max(0, Math.min(0.5, Number.isFinite(dt) ? dt : 0.05));

  if (typeof st.aiHoldTimer !== 'number' || !Number.isFinite(st.aiHoldTimer)) st.aiHoldTimer = 0;
  if (typeof st.aiLastCombatTime !== 'number' || !Number.isFinite(st.aiLastCombatTime)) st.aiLastCombatTime = now;

  if (snap.inCombat) {
    st.aiLastCombatTime = now;
  }

  const ctx = { sim, side, st, snap, now, dt: safeDt, profile, formation };
  const raw = profile.evaluateMacro(ctx);

  let order = raw.order;
  const rallyX = clampFieldX(raw.rallyX);
  let baseLabel = raw.tacticLabel || '稳步推进';
  let wantsHold = Boolean(raw.wantsHold);
  let breakingStalemate = false;
  let noVanguardHold = Boolean(raw.noVanguardHold);

  if (wantsHold && !snap.inCombat && snap.totalMobile > 0) {
    st.aiHoldTimer += safeDt;
  } else if (snap.inCombat || !wantsHold) {
    st.aiHoldTimer = Math.max(0, st.aiHoldTimer - safeDt * 2.5);
  }

  // ---- CRITICAL Anti-Stalemate & Emergency Safeguards ----

  if (now > LATE_GAME_NO_HOLD_SEC || now >= FEVER_TIME) {
    if (wantsHold) {
      order = Posture.Attack;
      wantsHold = false;
      breakingStalemate = true;
      noVanguardHold = true;
      baseLabel = '狂热总攻';
    }
  }

  if (snap.castleHpRatio < 0.40 && snap.enemyClosestToCastleDist <= 95) {
    order = Posture.Attack;
    wantsHold = false;
    breakingStalemate = true;
    noVanguardHold = true;
    st.aiHoldTimer = 0;
    baseLabel = '回防解围';
  }

  if (wantsHold && st.aiHoldTimer >= profile.maxHoldSeconds) {
    order = Posture.Attack;
    wantsHold = false;
    breakingStalemate = true;
    noVanguardHold = true;
    baseLabel = '破僵强攻';
  }

  const enemySt = sim.commanderState?.[1 - side];
  if (wantsHold && enemySt) {
    const enemyHold = enemySt.aiHoldTimer || 0;
    const lastGlobalCombat = Math.max(st.aiLastCombatTime || 0, enemySt.aiLastCombatTime || 0);
    if (
      st.aiHoldTimer > STALEMATE_BOTH_HOLD_SEC &&
      enemyHold > STALEMATE_BOTH_HOLD_SEC &&
      now - lastGlobalCombat > STALEMATE_BOTH_HOLD_SEC
    ) {
      const enemyId = getCommanderId(sim, 1 - side);
      const enemyProfile = enemyId ? COMMANDER_AI_PROFILES[enemyId] : null;
      const enemyOffense = enemyProfile?.offenseRating ?? 50;
      const shouldBreak =
        snap.totalMobile > snap.enemyTotalMobile ||
        (snap.totalMobile === snap.enemyTotalMobile && profile.offenseRating > enemyOffense) ||
        (snap.totalMobile === snap.enemyTotalMobile && profile.offenseRating === enemyOffense && side === 0);
      if (shouldBreak) {
        order = Posture.Attack;
        wantsHold = false;
        breakingStalemate = true;
        noVanguardHold = true;
        baseLabel = '主动破僵';
      }
    }
  }

  const tacticLabel = formation ? `${formation.nameZh}·${baseLabel}` : baseLabel;

  st.aiOrder = order;
  st.aiRallyX = rallyX;
  st.aiTacticLabel = tacticLabel;

  snap.order = order;
  snap.rallyX = rallyX;
  snap.tacticLabel = tacticLabel;
  snap.wantsHold = wantsHold;
  snap.breakingStalemate = breakingStalemate;
  snap.noVanguardHold = noVanguardHold;

  return { order, rallyX, tacticLabel };
}

// ============================================================================
// Micro Unit Pacing, Vanguard Wait-for-Reinforcements & 3D Formation Geometry
// ============================================================================

function findUnitSlotIndex(team, unit) {
  if (!team) return -1;
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (team[i] === unit) return i;
  }
  return -1;
}

function computeUnitFormationSlot(sim, unit, snap, formation) {
  if (!formation) return { targetLaneOffset: null, xLeadOffset: 0 };
  const team = getTeam(sim, snap.side);
  const slotIdx = findUnitSlotIndex(team, unit);
  if (slotIdx < 0) return { targetLaneOffset: null, xLeadOffset: 0 };
  const gIdx = snap.groundRankBySlot[slotIdx];
  const rIdx = snap.roleRankBySlot[slotIdx];
  if (gIdx < 0) return { targetLaneOffset: null, xLeadOffset: 0 };
  const roleBucket = unit.isTroll ? 5 : unit.role;
  const rCount = Math.max(1, snap.roleCounts[roleBucket] || 1);
  return formation.computeSlot(unit, gIdx, Math.max(1, snap.totalGround), Math.max(0, rIdx), rCount, snap);
}

function hasImmediateCombatTarget(sim, unit, snap) {
  const dir = snap.dir;
  const range = getUnitRange(sim, unit, dir);
  const melee = unit.role === Role.Shield || unit.role === Role.Cavalry;
  const engageRange = melee ? Math.max(range + 10, 28) : range;

  if (Math.abs(snap.enemyCastleX - unit.x) <= Math.max(engageRange, 34)) {
    return true;
  }

  const enemy = getTeam(sim, 1 - snap.side);
  if (!enemy) return false;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const e = enemy[i];
    if (!e || !e.alive || e.garrisonSlot >= 0) continue;
    const dist = Math.abs(e.x - unit.x);
    if (e.role === Role.DragonRider) {
      if (!melee && dist <= range) return true;
      continue;
    }
    if (dist <= engageRange) return true;
  }
  return false;
}

export function getUnitTacticalMoveDecision(sim, unit) {
  if (!sim || !unit || !unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider) {
    return { hold: false, speedMult: 1.0, targetLaneOffset: null };
  }

  const side = unit.leftSide ? 0 : 1;
  if (sim.manualOrder && sim.manualOrder[side] !== 'auto') {
    return { hold: false, speedMult: 1.0, targetLaneOffset: null };
  }

  const commanderId = getCommanderId(sim, side);
  const profile = commanderId ? COMMANDER_AI_PROFILES[commanderId] : null;
  const st = sim.commanderState?.[side];
  if (!profile || !st) {
    return { hold: false, speedMult: 1.0, targetLaneOffset: null };
  }

  const pair = getCachePair(sim);
  let snap = pair[side];
  const now = getSimTime(sim);
  if (snap.updatedAt < 0 || Math.abs(now - snap.updatedAt) > 0.25) {
    snap = computeSideSnapshot(sim, side, snap);
  }

  const formation = getCommanderFormation(sim, side);

  // CRITICAL Anti-Stalemate Failsafe 1: NEVER hold if an enemy or enemy castle is in attack range!
  if (hasImmediateCombatTarget(sim, unit, snap)) {
    return { hold: false, speedMult: 1.0, targetLaneOffset: null };
  }

  const slotGeom = computeUnitFormationSlot(sim, unit, snap, formation);
  const targetLaneOffset = slotGeom.targetLaneOffset;

  // CRITICAL Anti-Stalemate Failsafe 2: Emergency castle defense or stalemate break
  if (
    snap.breakingStalemate ||
    (snap.castleHpRatio < 0.40 && snap.enemyClosestToCastleDist <= 95) ||
    now > LATE_GAME_NO_HOLD_SEC ||
    now >= FEVER_TIME
  ) {
    return { hold: false, speedMult: 1.0, targetLaneOffset };
  }

  // 1. Bespoke per-commander micro formation logic
  const ctx = { sim, side, st, snap, now, profile, formation };
  const bespoke = profile.evaluateUnitMove(ctx, unit);
  if (bespoke) {
    return { hold: bespoke.hold, speedMult: bespoke.speedMult, targetLaneOffset };
  }

  // 2. Active friendly zone anchoring (Clara Sanctuary / Merlin Star Circle)
  if (st.sanctuaryTimer > 0 && Math.abs(unit.x - st.sanctuaryX) <= 46) {
    return { hold: true, speedMult: 0.0, targetLaneOffset };
  }
  if (st.starZoneTimer > 0 && Math.abs(unit.x - st.starZoneX) <= 50) {
    return { hold: true, speedMult: 0.0, targetLaneOffset };
  }

  // 3. Geometric X-rank shaping & Vanguard Wait-for-Reinforcements
  if (!snap.noVanguardHold && snap.totalGround >= 3) {
    const desiredX = snap.coreMassX + snap.dir * (slotGeom.xLeadOffset || 0);
    const aheadOfSlot = isAhead(unit.x, desiredX, snap.dir);
    const leadAhead = isAhead(unit.x, snap.coreMassX, snap.dir);
    const enemyDist = Math.abs(snap.enemyFrontX - unit.x);
    if (leadAhead > profile.maxLeadAhead && enemyDist > 32) {
      return { hold: true, speedMult: 0.0, targetLaneOffset };
    }
    if ((leadAhead > profile.maxLeadAhead * 0.72 || aheadOfSlot > 14) && enemyDist > 38) {
      return { hold: false, speedMult: 0.78, targetLaneOffset };
    }
  }

  return { hold: false, speedMult: 1.0, targetLaneOffset };
}

// ============================================================================
// Short Chinese Tactical Label for HUD (includes active Historical Formation)
// ============================================================================

export function getCommanderTacticLabel(sim, side) {
  const st = sim?.commanderState?.[side];
  if (st?.aiTacticLabel) return st.aiTacticLabel;
  const formation = getCommanderFormation(sim, side);
  if (formation) return `${formation.nameZh}·稳步推进`;
  const commanderId = getCommanderId(sim, side);
  if (!commanderId || !COMMANDER_AI_PROFILES[commanderId]) return '';
  return '稳步推进';
}

import { Role } from '../constants.js';
import {
  NEUTRAL_FORMATION_MODIFIERS,
  alternatingLane,
  clampLane,
  spreadUniform,
} from './ai-snapshot.js';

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
export const ZERO_ADAPTIVE_FORMATIONS = Object.freeze({
  [Role.Cavalry]: 'hollow_square',
  [Role.Bow]: 'testudo',
  [Role.Shield]: 'wedge',
  [Role.Mage]: 'triplex_acies',
  [Role.DragonRider]: 'crane_wing',
});


import { Posture, Role, Strategy, WeatherKind } from '../constants.js';
import { COMMANDER_SPECS } from '../commander-runtime.js';
import {
  clampFieldX,
  holdAtRally,
  holdBehindShields,
  isAhead,
  isBehind,
  isStrategyActive,
  offsetFromCastle,
  paceWithAnchor,
} from './ai-snapshot.js';

export const ARCANE_AI_PROFILES = Object.freeze({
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


import { Posture, Role, Strategy, WeatherKind } from '../constants.js';
import { COMMANDER_SPECS } from '../commander-runtime.js';
import {
  clampFieldX,
  getBattleWind,
  holdAtRally,
  holdBehindShields,
  isBehind,
  isStrategyActive,
  offsetFromCastle,
  paceWithAnchor,
} from './ai-snapshot.js';

export const MARTIAL_AI_PROFILES = Object.freeze({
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

});

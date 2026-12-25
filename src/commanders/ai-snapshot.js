import {
  FlightPhase,
  GAME_WIDTH,
  Posture,
  ROLE_META,
  Role,
  TEAM_SIZE,
} from '../constants.js';
import { MARK_KIND } from '../commander-runtime.js';

// Transient per-sim tactical cache (kept outside commanderState so save/load stays pure JSON)
export const SIM_TACTICAL_CACHE = new WeakMap();

export const MIN_FIELD_X = 44.0;
export const MAX_FIELD_X = GAME_WIDTH - 44.0;
export const MAX_LANE_OFFSET = 14.0;
export const STALEMATE_BOTH_HOLD_SEC = 7.0;
export const LATE_GAME_NO_HOLD_SEC = 75.0;

export const NEUTRAL_FORMATION_MODIFIERS = Object.freeze({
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

export function clampFieldX(x) {
  return Math.max(MIN_FIELD_X, Math.min(MAX_FIELD_X, x));
}

export function clampLane(z) {
  return Math.max(-MAX_LANE_OFFSET, Math.min(MAX_LANE_OFFSET, z));
}

export function getSimTime(sim) {
  if (typeof sim?.battleTime === 'number') return sim.battleTime;
  if (typeof sim?.elapsed === 'number') return sim.elapsed;
  return 0;
}

export function getCastleX(sim, side) {
  if (typeof sim?.getCastleX === 'function') return sim.getCastleX(side === 0);
  return side === 0 ? 22.0 : 378.0;
}

export function getTeam(sim, side) {
  return side === 0 ? sim.leftTeam : sim.rightTeam;
}

export function getBattleWind(sim) {
  if (typeof sim?.getBattleWind === 'function') return sim.getBattleWind();
  return typeof sim?.wind === 'number' ? sim.wind : 0;
}

export function isStrategyActive(sim, side, strat) {
  if (typeof sim?.isStrategyActive === 'function') return sim.isStrategyActive(side, strat);
  return (sim?.strategyTimer?.[side]?.[strat] ?? 0) > 0;
}

export function getCommanderId(sim, side) {
  return sim?.commanderState?.[side]?.id || sim?.commanders?.[side] || null;
}

export function getUnitRange(sim, unit, dir) {
  if (typeof sim?._attackRange === 'function') {
    return sim._attackRange(unit, dir);
  }
  return ROLE_META[unit.role]?.range ?? 16.0;
}

export function offsetFromCastle(castleX, dir, offset) {
  return clampFieldX(castleX + dir * offset);
}

export function isBehind(unitX, anchorX, dir) {
  return (anchorX - unitX) * dir;
}

export function isAhead(unitX, anchorX, dir) {
  return (unitX - anchorX) * dir;
}

export function spreadUniform(idx, count, halfSpan) {
  if (count <= 1) return 0;
  return ((idx / (count - 1)) * 2 - 1) * halfSpan;
}

export function alternatingLane(idx, step, maxSpan) {
  if (idx === 0) return 0;
  const tier = Math.ceil(idx / 2);
  const sign = idx % 2 === 1 ? 1 : -1;
  return clampLane(sign * Math.min(maxSpan, tier * step));
}


// ============================================================================
// Side Snapshot Cache (with zero-allocation slot indexing for 3D geometry)
// ============================================================================

export function createEmptySideSnapshot() {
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

export function getCachePair(sim) {
  let pair = SIM_TACTICAL_CACHE.get(sim);
  if (!pair) {
    pair = [createEmptySideSnapshot(), createEmptySideSnapshot()];
    SIM_TACTICAL_CACHE.set(sim, pair);
  }
  return pair;
}

export function computeSideSnapshot(sim, side, out, resolveFormationIdFn = null) {
  const team = getTeam(sim, side);
  const enemy = getTeam(sim, 1 - side);
  const dir = side === 0 ? 1 : -1;
  const castleX = getCastleX(sim, side);
  const enemyCastleX = getCastleX(sim, 1 - side);
  const now = getSimTime(sim);

  out.updatedAt = now;
  out.side = side;
  out.commanderId = getCommanderId(sim, side);
  out.formationId = resolveFormationIdFn ? resolveFormationIdFn(sim, side) : null;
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

export function holdBehindShields(snap, unit, minBehind, maxBehind) {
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

export function paceWithAnchor(snap, unit, anchorX, maxAhead, slowAhead, slowMult = 0.72) {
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

export function holdAtRally(snap, unit, rallyX, tolerance = 8) {
  const pastRally = isAhead(unit.x, rallyX, snap.dir);
  if (pastRally >= -tolerance) {
    return { hold: true, speedMult: 0.0 };
  }
  return { hold: false, speedMult: 1.0 };
}


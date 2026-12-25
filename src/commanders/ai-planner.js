import { FEVER_TIME, Posture, Role, TEAM_SIZE } from '../constants.js';
import { HISTORICAL_FORMATIONS, ZERO_ADAPTIVE_FORMATIONS } from './ai-formations.js';
import { MARTIAL_AI_PROFILES } from './ai-profiles-martial.js';
import { ARCANE_AI_PROFILES } from './ai-profiles-arcane.js';
import {
  LATE_GAME_NO_HOLD_SEC,
  NEUTRAL_FORMATION_MODIFIERS,
  SIM_TACTICAL_CACHE,
  STALEMATE_BOTH_HOLD_SEC,
  clampFieldX,
  computeSideSnapshot,
  getCachePair,
  getCommanderId,
  getSimTime,
  getTeam,
  getUnitRange,
  isAhead,
  offsetFromCastle,
} from './ai-snapshot.js';

export const COMMANDER_AI_PROFILES = Object.freeze({
  ...MARTIAL_AI_PROFILES,
  ...ARCANE_AI_PROFILES,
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
  const snap = computeSideSnapshot(sim, side, pair[side], resolveFormationId);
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
    snap = computeSideSnapshot(sim, side, snap, resolveFormationId);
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

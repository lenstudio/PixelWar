import {
  FIELD_COLUMNS,
  GAME_WIDTH,
  Role,
  TEAM_SIZE,
  laneToWorldZ,
} from '../constants.js';
import { COMMANDER_SPECS, MARK_KIND } from './runtime-specs.js';

export function getTeam(sim, side) {
  return side === 0 ? sim.leftTeam : sim.rightTeam;
}

export function getEnemyTeam(sim, side) {
  return side === 0 ? sim.rightTeam : sim.leftTeam;
}

export function getCmdId(sim, side) {
  return sim?.commanderState?.[side]?.id || sim?.commanders?.[side] || null;
}

export function getState(sim, side) {
  return sim?.commanderState?.[side] || null;
}

export function clampX(x) {
  return Math.max(0, Math.min(GAME_WIDTH - 1, Math.trunc(x)));
}

export function terrainYAt(sim, x) {
  return sim.terrainY[clampX(x)] ?? 240;
}

export function countAliveRole(team, role, { excludeTroll = false, excludeGarrison = true } = {}) {
  let c = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.role !== role) continue;
    if (excludeTroll && u.isTroll) continue;
    if (excludeGarrison && u.garrisonSlot >= 0) continue;
    c++;
  }
  return c;
}

export function findFrontlineX(sim, side) {
  const team = getTeam(sim, side);
  const home = sim.getCastleX(side === 0);
  let best = home;
  let found = false;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
    if (!found || (side === 0 ? u.x > best : u.x < best)) {
      best = u.x;
      found = true;
    }
  }
  return found ? best : GAME_WIDTH / 2;
}

export function findDensestClusterX(team, radius, { roleFilter = -1, groundOnly = true, unitFilter = null } = {}) {
  let bestX = -1;
  let bestCount = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0) continue;
    if (groundOnly && u.role === Role.DragonRider) continue;
    if (roleFilter >= 0 && u.role !== roleFilter) continue;
    if (unitFilter && !unitFilter(u)) continue;
    let count = 0;
    for (let j = 0; j < TEAM_SIZE; j++) {
      const o = team[j];
      if (!o.alive || o.garrisonSlot >= 0) continue;
      if (groundOnly && o.role === Role.DragonRider) continue;
      if (roleFilter >= 0 && o.role !== roleFilter) continue;
      if (unitFilter && !unitFilter(o)) continue;
      if (Math.abs(o.x - u.x) <= radius) count++;
    }
    if (count > bestCount) {
      bestCount = count;
      bestX = u.x;
    }
  }
  return { x: bestX, count: bestCount };
}

export function findBrokkWoundedShields(team, healAmount) {
  return findDensestClusterX(team, COMMANDER_SPECS.brokk.skillHealRadius, {
    roleFilter: Role.Shield,
    unitFilter: (unit) => !unit.isTroll && unit.maxHp - unit.hp >= healAmount,
  });
}

export function isBowBehindShield(sim, bow) {
  if (!bow || bow.role !== Role.Bow || bow.garrisonSlot >= 0) return false;
  const side = bow.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const dir = bow.leftSide ? 1 : -1;
  const range = COMMANDER_SPECS.liguang.behindShieldRange;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const s = team[i];
    if (!s.alive || s.garrisonSlot >= 0 || s.role !== Role.Shield || s.isTroll) continue;
    const ahead = (s.x - bow.x) * dir;
    if (ahead >= 0 && ahead <= range) return true;
  }
  return false;
}

export function countNearbyShieldsForTroll(sim, troll) {
  const side = troll.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const range = COMMANDER_SPECS.brokk.symbiosisRange;
  let count = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (!u.alive || u.garrisonSlot >= 0 || u.role !== Role.Shield || u.isTroll) continue;
    if (Math.abs(u.x - troll.x) <= range) count++;
  }
  return count;
}

export function isShieldNearTroll(sim, shield) {
  if (!shield || shield.role !== Role.Shield || shield.isTroll) return false;
  const side = shield.leftSide ? 0 : 1;
  const team = getTeam(sim, side);
  const range = COMMANDER_SPECS.brokk.symbiosisRange;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const u = team[i];
    if (u.alive && u.isTroll && Math.abs(u.x - shield.x) <= range) return true;
  }
  return false;
}

export function spawnGroundZone(sim, side, kind, x, radius, duration, dmg) {
  if (!sim.groundZones) return;
  let slot = null;
  let oldest = sim.groundZones[0];
  for (let i = 0; i < sim.groundZones.length; i++) {
    const z = sim.groundZones[i];
    if (!z.active) {
      slot = z;
      break;
    }
    if (z.timer < oldest.timer) oldest = z;
  }
  const target = slot || oldest;
  target.active = true;
  target.kind = kind;
  target.side = side;
  target.x = Math.max(24, Math.min(GAME_WIDTH - 24, x));
  target.radius = radius;
  target.timer = duration;
  target.tickTimer = 0.25;
  target.dmg = dmg;
}

export function applyPoisonStack(target, stacksToAdd, duration = 4.0, dpsPerStack = 2) {
  if (!target.alive || target.garrisonSlot >= 0 || target.role === Role.DragonRider) return;
  const maxStacks = COMMANDER_SPECS.vick.poisonMaxStacks;
  const prev = target.poisonStacks || 0;
  target.poisonStacks = Math.min(maxStacks, Math.max(1, prev + stacksToAdd));
  if (target.poisonTicks <= 0) target.poisonTickTimer = 1.0;
  target.poisonTicks = Math.max(target.poisonTicks, Math.ceil(duration));
  target.poisonDmg = Math.max(target.poisonDmg || 2, target.poisonStacks * dpsPerStack);
}

export function spawnFreeTrollAt(sim, side, x, hpBonus = 0) {
  if (sim.battleTime < 120) {
    const st = getState(sim, side);
    if (st) st.pendingTrollSpawn = { x, hpBonus };
    return null;
  }
  const isLeft = side === 0;
  const slot = sim._trollSlot(side);
  if (!slot) return null;
  const clampedX = Math.max(46, Math.min(GAME_WIDTH - 46, x));
  sim._initializeUnit(slot, Role.Shield, isLeft, clampedX, { applyRoleMastery: false });
  slot.isTroll = true;
  const baseHp = 450 * (1 + hpBonus);
  const trollHp = sim._unitMaxHp(baseHp, side);
  slot.hp = trollHp;
  slot.maxHp = trollHp;
  slot.laneOffset = 0;
  slot.deployDust = 0.85;
  slot.reloadTimer = 0.4;
  slot.trollRockCooldown = 0.8;
  slot.trollGrabCooldown = 1.2;
  slot.trollRegenTimer = 1.0;
  sim._applyTrollReworkHp?.(slot);
  sim._addPopup(slot.x, slot.groundY - 40.0, '巨魔降临');
  return slot;
}

export function triggerChainLightning(sim, side, originUnit, baseDamage, excludeSet = null, enhanced = false) {
  if (baseDamage <= 0) return;
  const spec = COMMANDER_SPECS.tesla;
  const weatherStrike = side === null;
  const candidates = weatherStrike ? [...sim.leftTeam, ...sim.rightTeam] : getEnemyTeam(sim, side);
  const visited = excludeSet ? new Set(excludeSet) : new Set();
  if (originUnit) visited.add(originUnit);

  let currentX = originUnit ? originUnit.x : GAME_WIDTH / 2;
  let currentY = originUnit ? sim._hitY(originUnit) : 200;
  let currentLane = (originUnit?.laneOffset ?? 0) + (originUnit?.tornado.drift ?? 0);
  let chainDmg = Math.max(1, Math.round(baseDamage * (enhanced ? spec.chainDmgRatio : 0.5)));
  const maxJumps = weatherStrike ? 2 : enhanced ? spec.chainMaxJumps : 1;

  for (let jump = 0; jump < maxJumps; jump++) {
    let best = null;
    let bestDist = spec.chainRange + 0.01;
    for (const u of candidates) {
      if (visited.has(u)) continue;
      if (weatherStrike ? !sim._canWeatherLightningHit(u) : !u.alive || u.garrisonSlot >= 0 || u.role === Role.DragonRider) continue;
      const dx = u.x - currentX;
      const laneDelta = u.laneOffset + u.tornado.drift - currentLane;
      const d = weatherStrike ? Math.hypot(dx, laneToWorldZ(laneDelta) * GAME_WIDTH / FIELD_COLUMNS) : Math.abs(dx);
      if (d <= spec.chainRange && d < bestDist) {
        bestDist = d;
        best = u;
      }
    }
    if (!best) break;
    visited.add(best);
    const nextX = best.x;
    const nextY = sim._hitY(best);
    const nextLane = best.laneOffset + best.tornado.drift;
    if (weatherStrike) {
      sim._shockWeatherUnit(best, chainDmg);
      chainDmg = Math.max(1, Math.ceil(chainDmg / 2));
    } else {
      sim._damageUnit(best, chainDmg, side === 0, true, false);
    }
    sim._emit('chain_lightning', {
      side,
      x1: currentX,
      y1: currentY,
      lane1: currentLane,
      x2: nextX,
      y2: nextY,
      lane2: nextLane,
      color: weatherStrike ? '#7dd3fc' : '#a78bfa',
    });
    currentX = nextX;
    currentY = nextY;
    currentLane = nextLane;
  }
}

export function pickRobinSniperTarget(sim, bow, opponents) {
  const side = bow.leftSide ? 0 : 1;
  const rangeRight = sim._attackRange(bow, 1);
  const rangeLeft = sim._attackRange(bow, -1);
  let best = null;
  let bestHp = Infinity;
  let bestMarked = false;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const t = opponents[i];
    if (!t.alive || t.garrisonSlot >= 0) continue;
    if (t.role !== Role.Bow && t.role !== Role.Mage) continue;
    const dist = Math.abs(t.x - bow.x);
    const range = t.x >= bow.x ? rangeRight : rangeLeft;
    if (dist > range) continue;
    const marked = t.markKind === MARK_KIND.RobinEagle && t.markTimer > 0;
    if (marked && !bestMarked) {
      bestMarked = true;
      best = t;
      bestHp = t.hp;
    } else if (marked === bestMarked && t.hp < bestHp) {
      best = t;
      bestHp = t.hp;
    }
  }
  return best || sim._chooseTarget(bow, opponents, false);
}


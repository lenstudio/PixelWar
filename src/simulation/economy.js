import {
  GAME_WIDTH,
  TEAM_SIZE,
  INITIAL_POOL,
  POOL_CAP,
  POOL_REGEN_RATE,
  EMERGENCY_THRESHOLD,
  FEVER_TIME,
  RECRUIT_QUEUE_SIZE,
  MAX_SIMULTANEOUS_TRAINING,
  DEPLOYMENT_INTERVAL,
  CASTLE_GUARD_COUNT,
  Role,
  ROLE_COUNT,
  ROLE_META,
  ROLE_MASTERY_MAX_LEVEL,
  ROLE_MASTERY_TITLES,
  getRoleMasteryLevel,
  getRoleMasteryBonus,
  Doctrine,
  Posture,
  FlightPhase,
  RunState,
  ArrowKind,
  MAGIC_ELEMENT_COUNT,
  Strategy,
} from '../constants.js';
import {
  applyCommanderFormationRoleOrders,
  evaluateCommanderMacroAI,
} from '../commander-ai.js';
import {
  MARK_KIND,
  onUnitInitialized,
  getCommanderRoleWeights,
  getCommanderRoleCost,
  getCommanderTrainingTime,
  getCommanderMaxTrainingSlots,
  getCommanderPopRegenMult,
} from '../commander-runtime.js';
import {
  normalizeRulesMode,
  getProductionReworkConfig,
} from '../balance-rules.js';
import {
  BASE_RANGE,
  BASE_RALLY_THRESHOLD,
  CASTLE_UPGRADE_HP,
  DIFFICULTIES,
  DOCTRINE_WEIGHTS,
  LANE_OFFSETS,
  LEVEL_HP_BONUS,
  MANUAL_ORDERS,
  POPULATION_COST,
  RALLY_X,
  ROLE_LIMIT_PERCENT,
  TRAINING_TIME,
  UNIT_HP,
  UPGRADE_COSTS,
  clampCol,
  isUnitMasteryEligible,
  resetUnit,
} from './state.js';

export function setRulesMode(sim, mode, { applyImmediately = false } = {}) {
  sim.pendingRulesMode = normalizeRulesMode(mode);
  if (applyImmediately && !sim._customReworkCfg) {
    sim.rulesMode = sim.pendingRulesMode;
    sim._applyRulesConfig(getProductionReworkConfig(sim.rulesMode));
  }
  return sim.pendingRulesMode;
}

export function setCustomReworkConfig(sim, cfg) {
  sim._customReworkCfg = cfg || null;
  sim._applyRulesConfig(sim._customReworkCfg);
}

export function applyRulesConfig(sim, cfg) {
  sim._reworkCfg = cfg || null;
  sim.commanderSpecOverrides = cfg?.commanderSpecOverrides || null;
  sim.experimentalFormationRoleOrders = Boolean(cfg?.formationRoleOrders);
}

export function cmdProfile(sim, side) {
  if (!sim._reworkCfg?.commanderProfiles) return null;
  const cid = sim.commanders?.[side];
  return cid ? (sim._reworkCfg.commanderProfiles[cid] || null) : null;
}

export function cmdMod(sim, side) {
  const prof = sim._cmdProfile(side);
  if (prof) return prof;
  if (!sim._reworkCfg?.commanderMods) return null;
  const cid = sim.commanders?.[side];
  return cid ? (sim._reworkCfg.commanderMods[cid] || null) : null;
}

export function resolveReworkSubclasses(sim, side) {
  const prof = sim._cmdProfile(side);
  return {
    mageClass: prof?.mageClass || 'mixed',
    shieldClass: prof?.shieldClass || 'mixed',
  };
}

export function applyTrollReworkHp(sim, unit) {
  if (!sim._reworkCfg || !unit || !unit.isTroll || unit._trollHpScaled) return;
  const side = unit.leftSide ? 0 : 1;
  const cm = sim._cmdMod(side);
  const tHpMult = (sim._reworkCfg.trollHpMult ?? 1) * (cm?.trollHpMult ?? 1);
  unit._shieldClass = '';
  if (tHpMult !== 1) {
    const scaled = Math.max(1, Math.round(unit.maxHp * tHpMult));
    unit.maxHp = scaled;
    unit.hp = scaled;
  }
  unit._trollHpScaled = true;
}

export function roleCost(sim, side, role) {
  return getCommanderRoleCost(sim, side, role, POPULATION_COST[role]);
}

export function trainingTime(sim, side, role) {
  const base = getCommanderTrainingTime(sim, side, role, TRAINING_TIME[role]);
  if (!sim._reworkCfg) return base;
  const cm = sim._cmdMod(side);
  const mult = cm?.trainTimeMult ?? 1;
  return Math.max(0.3, base * mult);
}

export function unitMaxHp(sim, base, side) {
  const difficulty = side === 1 && !sim.sandboxConfig ? DIFFICULTIES[sim.difficulty].hp : 1;
  return Math.round(base * difficulty * (1 + (sim.unitLevel[side] - 1) * LEVEL_HP_BONUS));
}

export function setFormation(sim, side, formation) {
  if (formation === 'auto') formation = -1;
  if ((side !== 0 && side !== 1) || !Number.isInteger(formation) || formation < -1 || formation >= Doctrine.Count) return false;
  sim.manualFormation[side] = formation;
  if (formation >= 0) {
    sim.formation[side] = formation;
    sim.rallyThreshold[side] = BASE_RALLY_THRESHOLD[formation];
    sim.queueReplanTimer[side] = 0;
  }
  return true;
}

export function setManualOrder(sim, side, order) {
  if ((side !== 0 && side !== 1) || !MANUAL_ORDERS.includes(order)) return false;
  sim.manualOrder[side] = order;
  sim.roleOrderTimer = 0;
  if (order === 'auto') {
    sim.postureTimer[side] = 0;
  } else {
    sim._applyManualOrder(side);
  }
  return true;
}

export function setRoleOrder(sim, side, role, order) {
  if ((side !== 0 && side !== 1) || !Number.isInteger(role) || role < 0 || role >= ROLE_COUNT ||
      (order !== -1 && !Object.values(Posture).includes(order))) return false;
  sim.manualRoleOrders[side][role] = order;
  sim.roleOrderTimer = 0;
  return true;
}

export function getRolePosture(sim, side, role) {
  if (role === Role.Shield && sim.commanderState[side].holdShieldTimer > 0) return Posture.Guard;
  const override = sim.manualRoleOrders[side][role];
  if (override >= 0) return override;
  if (sim.manualOrder[side] !== 'auto') return sim.posture[side];
  return sim.autoRoleOrders[side][role];
}

export function unitPosture(sim, unit) {
  const side = unit.leftSide ? 0 : 1;
  if (unit.garrisonSlot >= 0 || unit.gateGuardTimer > 0) return Posture.Guard;
  if (unit.isTroll) {
    const override = sim.manualRoleOrders[side][Role.Shield];
    return override >= 0 ? override : Posture.Attack;
  }
  return sim.getRolePosture(side, unit.role);
}

export function isRallyingUnit(sim, unit, side) {
  return unit.gateGuardTimer <= 0 && !(unit.role === Role.Shield && sim.commanderState[side].holdShieldTimer > 0) &&
    sim.rallying[side] && sim.manualRoleOrders[side][unit.role] < 0;
}

export function applyManualOrder(sim, side) {
  const order = sim.manualOrder[side];
  sim.posture[side] = order === 'retreat' ? Posture.Retreat : order === 'defend' ? Posture.Guard : Posture.Attack;
  sim.rallying[side] = order === 'defend';
  sim.postureTimer[side] = 0;
}

export function getUpgradeStatus(sim, side, kind) {
  if ((side !== 0 && side !== 1) || !['units', 'castle'].includes(kind)) return { level: 0, cost: 0, canUpgrade: false, reason: '无效升级' };
  const level = kind === 'units' ? sim.unitLevel[side] : sim.castleLevel[side];
  const cost = UPGRADE_COSTS[level - 1] ?? 0;
  const reason = level >= 3 ? '已满级' : sim.paused || sim.state !== RunState.Fighting || sim.castleHp[side] <= 0 ? '当前无法升级' : sim.strategyPoints[side] < cost ? `需要 ${cost} 战术点` : '';
  return { level, cost, canUpgrade: !reason, reason };
}

export function upgrade(sim, side, kind) {
  const status = sim.getUpgradeStatus(side, kind);
  if (!status.canUpgrade) return false;
  sim.strategyPoints[side] -= status.cost;
  if (kind === 'units') {
    const prevArmyLevel = sim.unitLevel[side];
    sim.unitLevel[side]++;
    const nextArmyLevel = sim.unitLevel[side];
    const armyRatio = (1 + (nextArmyLevel - 1) * LEVEL_HP_BONUS) / (1 + (prevArmyLevel - 1) * LEVEL_HP_BONUS);
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    for (const unit of team) {
      if (!unit.alive) continue;
      const previousMax = unit.maxHp;
      unit.level = nextArmyLevel;
      unit.maxHp = Math.max(1, Math.round(previousMax * armyRatio));
      unit.hp = Math.max(1, Math.min(unit.maxHp, unit.hp + Math.max(0, unit.maxHp - previousMax)));
    }
  } else {
    sim.castleLevel[side]++;
    sim.castleMaxHp[side] += CASTLE_UPGRADE_HP;
    sim.castleHp[side] = Math.min(sim.castleMaxHp[side], sim.castleHp[side] + CASTLE_UPGRADE_HP);
    const catapult = side === 0 ? sim.leftCatapult : sim.rightCatapult;
    catapult.maxHp += 20;
    if (catapult.alive) catapult.hp += 20;
  }
  sim._emit('upgrade_done', { side, kind });
  return true;
}

export function roleLimit(_sim, role, population) {
  if (role === Role.DragonRider) return Math.max(1, Math.floor(population / 10));
  return Math.max(1, Math.floor((population * ROLE_LIMIT_PERCENT[role] + 99) / 100));
}

export function usedPopulation(sim, team) {
  const side = team === sim.leftTeam ? 0 : 1;
  let used = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (team[i].alive && !team[i].isTroll && !team[i].isAmbush) used += sim._roleCost(side, team[i].role);
  }
  return used;
}

export function trainingCount(sim, side) {
  let count = 0;
  for (let r = 0; r < ROLE_COUNT; r++) {
    if (sim.training[side][r].active) count++;
  }
  return count;
}

export function committedPopulation(sim, side) {
  let used = sim._usedPopulation(side === 0 ? sim.leftTeam : sim.rightTeam);
  for (let role = 0; role < ROLE_COUNT; role++) {
    if (sim.training[side][role].active) used += sim._roleCost(side, role);
  }
  return used;
}

export function getRecruitStatus(sim, side, role) {
  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  let aliveOfRole = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (team[i].alive && team[i].role === role) aliveOfRole++;
  }
  const isTraining = Boolean(sim.training[side]?.[role]?.active);
  let queuedOfRole = 0;
  const qCount = sim.recruitCount[side] ?? 0;
  const queue = sim.recruitQueue[side];
  for (let i = 0; i < qCount; i++) {
    if (queue[i] === role) queuedOfRole++;
  }
  const totalCount = aliveOfRole + (isTraining ? 1 : 0) + queuedOfRole;
  const popMax = Math.floor(sim.populationBudget[side] / 4);
  const limit = sim._roleLimit(role, popMax);
  const cost = sim._roleCost(side, role);
  const free = sim.populationBudget[side] - sim._committedPopulation(side);
  const active = sim._trainingCount(side);
  const maxSlots = getCommanderMaxTrainingSlots(sim, side, role);
  const atLimit = totalCount >= limit;
  const fighting = !sim.paused && sim.state === RunState.Fighting && sim.castleHp[side] > 0;
  const canStartNow =
    fighting &&
    !atLimit &&
    !isTraining &&
    active < maxSlots &&
    cost <= free &&
    cost <= sim.reservePopulation[side];
  const queueFull = qCount >= RECRUIT_QUEUE_SIZE;
  const canQueue = fighting && !atLimit && !queueFull;
  return {
    canStartNow,
    canQueue,
    atLimit,
    queueFull,
    cost,
    count: totalCount,
    limit,
    queuedCount: queuedOfRole,
    freePop: free,
  };
}

export function recruitUnit(sim, side, role) {
  if (sim.paused || sim.state !== RunState.Fighting) return false;
  if (side !== 0 && side !== 1) return false;
  if (role < 0 || role >= ROLE_COUNT) return false;
  if (sim.castleHp[side] <= 0) return false;

  const status = sim.getRecruitStatus(side, role);
  if (status.atLimit) return false;

  if (status.canStartNow) {
    sim.reservePopulation[side] -= status.cost;
    sim.training[side][role].active = true;
    sim.training[side][role].remaining = sim._trainingTime(side, role);
    sim._emit('recruit_start', { side, role });
    return true;
  }
  if (status.canQueue) {
    sim.recruitQueue[side][sim.recruitCount[side]++] = role;
    sim._emit('recruit_start', { side, role });
    return true;
  }
  return false;
}

export function cancelTraining(sim, side, role) {
  if (side !== 0 && side !== 1) return false;
  if (role < 0 || role >= ROLE_COUNT) return false;
  if (!sim.training[side][role].active) return false;
  sim.training[side][role].active = false;
  sim.training[side][role].remaining = 0.0;
  sim.reservePopulation[side] = Math.min(
    POOL_CAP,
    sim.reservePopulation[side] + sim._roleCost(side, role)
  );
  return true;
}

export function cancelQueuedRecruit(sim, side, index) {
  if (side !== 0 && side !== 1) return false;
  if (index < 0 || index >= sim.recruitCount[side]) return false;
  for (let i = index + 1; i < sim.recruitCount[side]; i++) {
    sim.recruitQueue[side][i - 1] = sim.recruitQueue[side][i];
  }
  sim.recruitCount[side]--;
  return true;
}

const ROLE_FULL_NAME_ZH = Object.freeze(['盾兵', '骑兵', '弓兵', '术士', '龙骑士', '步兵', '牧师']);

export function recordRoleProduction(sim, side, role) {
  if ((side !== 0 && side !== 1) || !Number.isInteger(role) || role < 0 || role >= ROLE_COUNT) return false;
  if (!Array.isArray(sim.roleProduced) || !Array.isArray(sim.roleLevel)) return false;
  sim.roleProduced[side][role] = (sim.roleProduced[side][role] ?? 0) + 1;
  const produced = sim.roleProduced[side][role];
  const prevLv = Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, sim.roleLevel[side][role] ?? 1));
  const newLv = getRoleMasteryLevel(role, produced);
  if (newLv <= prevLv) return false;

  sim.roleLevel[side][role] = newLv;
  const prevHpMult = getRoleMasteryBonus(role, prevLv).hpMult ?? 1;
  const nextBonus = getRoleMasteryBonus(role, newLv);
  const nextHpMult = nextBonus.hpMult ?? 1;
  const hpRatio = nextHpMult / Math.max(0.01, prevHpMult);
  const rewardSp = nextBonus.rewardSp ?? 0;
  const buffSeconds = nextBonus.buffSeconds ?? 0;
  const capstoneZh = nextBonus.capstoneZh || '';

  if (rewardSp > 0) {
    sim._addStrategyPoints(side, rewardSp);
  }

  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  const promoted = [];
  let anchorUnit = null;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const unit = team[i];
    if (!unit.alive || unit.role !== role || !isUnitMasteryEligible(unit)) continue;
    unit.roleLevel = newLv;
    const prevMax = unit.maxHp;
    const nextMax = Math.max(1, Math.round(prevMax * hpRatio));
    unit.hp = Math.min(nextMax, unit.hp + Math.max(0, nextMax - prevMax));
    unit.maxHp = nextMax;
    unit.healFlash = Math.max(unit.healFlash, 0.55);
    if (buffSeconds > 0) {
      unit.hasteTimer = Math.max(unit.hasteTimer || 0, buffSeconds);
    }
    promoted.push(unit);
    if (!anchorUnit || (side === 0 ? unit.x > anchorUnit.x : unit.x < anchorUnit.x)) {
      anchorUnit = unit;
    }
  }

  const gateX = sim.getCastleX(side === 0);
  const anchorX = anchorUnit ? anchorUnit.x : gateX;
  const anchorY = anchorUnit ? sim._hitY(anchorUnit) : (sim.terrainY[clampCol(gateX)] - 16.0);
  const anchorLane = anchorUnit ? (anchorUnit.laneOffset + anchorUnit.tornado.drift) : 0;
  const meta = ROLE_META[role];
  const fullNameZh = ROLE_FULL_NAME_ZH[role] || meta.nameZh;
  sim._addPopup(anchorX, anchorY - 26.0, `${fullNameZh} Lv.${newLv}!`);

  const promotedUnits = promoted
    .sort((a, b) => (side === 0 ? b.x - a.x : a.x - b.x))
    .slice(0, 6)
    .map((u) => ({
      x: u.x,
      y: sim._hitY(u),
      laneOffset: u.laneOffset + u.tornado.drift,
    }));

  sim._emit('role_level_up', {
    side,
    role,
    roleKey: meta.key,
    roleNameZh: fullNameZh,
    level: newLv,
    prevLevel: prevLv,
    title: ROLE_MASTERY_TITLES[newLv - 1],
    produced,
    summaryZh: nextBonus.summaryZh,
    rewardSp,
    buffSeconds,
    capstoneZh,
    x: anchorX,
    y: anchorY,
    laneOffset: anchorLane,
    promotedUnits,
  });
  return true;
}

export function initializeUnit(sim, a, role, isLeft, x, opts = {}) {
  resetUnit(a);
  a.role = role;
  a.x = x;
  a.homeX = x;
  a.targetX = x;
  a.groundY = sim.terrainY[clampCol(x)];
  a.flightY = 96.0;
  a.leftSide = isLeft;
  a.facing = isLeft ? 1 : -1;
  a.laneOffset = LANE_OFFSETS[sim._nextRand() % 4];
  a.targetX = isLeft ? RALLY_X[role] : GAME_WIDTH - RALLY_X[role];
  const side = isLeft ? 0 : 1;
  const applyRoleMastery = opts?.applyRoleMastery !== false;
  a.level = sim.unitLevel[side];
  a.roleLevel = applyRoleMastery
    ? Math.max(1, Math.min(ROLE_MASTERY_MAX_LEVEL, sim.roleLevel?.[side]?.[role] ?? 1))
    : 1;
  a.spawnSerial = ++sim.spawnSerial;
  const baseMaxHp = sim._unitMaxHp(UNIT_HP[role], side);
  const masteryHpMult = a.roleLevel > 1 ? (getRoleMasteryBonus(role, a.roleLevel).hpMult ?? 1) : 1;
  a.hp = Math.max(1, Math.round(baseMaxHp * masteryHpMult));
  a.maxHp = a.hp;
  a.reloadTimer = 0.45 + sim._randUnit() * 1.4;
  a.healCooldown = 2.8 + sim._randUnit();
  a.protectionCooldown = 1.5 + sim._randUnit();
  a.atkBuffCooldown = 1.5 + sim._randUnit();
  a.cleanseCooldown = 1.5 + sim._randUnit();
  a.wallCooldown = 1.5 + sim._randUnit();
  a.drawDuration = 0.25 + sim._randUnit() * 0.12;
  a.walkPhase = sim._randUnit() * 6.28;
  if (role === Role.Bow) {
    const roll = sim._randUnit();
    if (roll < 0.35) a.arrowElement = ArrowKind.Normal;
    else if (roll < 0.52) a.arrowElement = ArrowKind.Fire;
    else if (roll < 0.66) a.arrowElement = ArrowKind.Ice;
    else if (roll < 0.80) a.arrowElement = ArrowKind.Poison;
    else if (roll < 0.90) a.arrowElement = ArrowKind.Thunder;
    else if (roll < 0.95) a.arrowElement = ArrowKind.Earth;
    else a.arrowElement = ArrowKind.Wind;
  } else if (role === Role.Mage) {
    a.magicElement = sim._mageElementCounter[side]++ % MAGIC_ELEMENT_COUNT;
  }
  onUnitInitialized(sim, a);
  if (sim._reworkCfg) {
    if (role === Role.Priest) {
      a._mageClass = 'priest';
      a.protectionCooldown = 999;
      a.wallCooldown = 999;
      a.atkBuffCooldown = 999;
    } else if (role === Role.Warlock) {
      a._mageClass = 'warlock';
      a.healCooldown = 999;
      a.cleanseCooldown = 999;
      a.protectionCooldown = 999;
      a.wallCooldown = 999;
      a.atkBuffCooldown = 999;
    } else if (role === Role.Infantry) {
      a._shieldClass = 'infantry';
    } else if (role === Role.Shield) {
      a._shieldClass = 'shield';
    }
    if (sim._reworkCfg.disableShield) {
      a.protectionHp = 0;
      a.protectionTimer = 0;
      a.protectionCooldown = 999;
    }
    sim._prevReload.set(a, a.reloadTimer || 0);
  }
}

export function initializeGuard(sim, unit, isLeft, position) {
  const offset = position === 0 ? -10.0 : 10.0;
  const x = sim.getCastleX(isLeft) + (isLeft ? offset : -offset);
  sim._initializeUnit(unit, Role.Bow, isLeft, x, { applyRoleMastery: false });
  unit.arrowElement = ArrowKind.Normal;
  unit.garrisonSlot = position;
  unit.laneOffset = 0;
  unit.groundY = sim._unitGroundY(unit);
}

export function deployTeam(sim, team, population, isLeft) {
  const pop = Math.max(5, Math.min(TEAM_SIZE, population));
  const side = isLeft ? 0 : 1;
  const style = sim.manualFormation[side] >= 0 ? sim.manualFormation[side] : sim._nextRand() % Doctrine.Count;
  sim.formation[side] = style;
  sim.populationBudget[side] = pop * 4;
  sim.reservePopulation[side] = INITIAL_POOL;
  sim.deploymentCooldown[side] = 0.0;
  sim.recruitCount[side] = 0;
  sim.queueReplanTimer[side] = 0.0;
  for (let r = 0; r < ROLE_COUNT; r++) {
    sim.training[side][r].active = false;
    sim.training[side][r].remaining = 0.0;
  }
  sim.posture[side] = Posture.Guard;
  sim.autoRoleOrders[side].fill(Posture.Guard);
  sim.roleOrderTimer = 0;
  sim.rallying[side] = true;
  sim.postureTimer[side] = 0.0;
  sim.rallyThreshold[side] = Math.min(pop, BASE_RALLY_THRESHOLD[style] + (sim._nextRand() % 2));
  sim.shieldPreviouslyPresent[side] = false;
  sim.enemyPreviouslyDiving[side] = false;
  sim.recruited[side] = CASTLE_GUARD_COUNT;
  sim.losses[side] = 0;

  for (let i = 0; i < TEAM_SIZE; i++) {
    resetUnit(team[i]);
    team[i].alive = false;
    if (i < CASTLE_GUARD_COUNT) {
      sim._initializeGuard(team[i], isLeft, i);
    }
  }
}

export function updateReinforcements(sim, dt) {
  const firstSide = sim.animTick & 1;
  for (let step = 0; step < 2; step++) {
    const side = (step + firstSide) & 1;
    if (sim.castleHp[side] <= 0) continue;
    sim.reservePopulation[side] = Math.min(
      POOL_CAP,
      sim.reservePopulation[side] + POOL_REGEN_RATE * getCommanderPopRegenMult(sim, side) * dt
    );
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
    let slot = null;
    const allyCount = Array(ROLE_COUNT).fill(0);
    const enemyCount = Array(ROLE_COUNT).fill(0);
    let alive = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive) {
        alive++;
        allyCount[team[i].role]++;
      } else if (!slot) {
        slot = team[i];
      }
      if (enemy[i].alive) enemyCount[enemy[i].role]++;
    }

    const trainingSpeed =
      (side === 1 && !sim.sandboxConfig ? DIFFICULTIES[sim.difficulty].training : 1) *
      (alive < EMERGENCY_THRESHOLD ? 1.5 : 1.0) *
      (sim.battleTime >= FEVER_TIME ? 2.0 : 1.0) *
      (sim.isStrategyActive(side, Strategy.Recruit) ? 1.5 : 1.0);
    sim.deploymentCooldown[side] = Math.max(0.0, sim.deploymentCooldown[side] - dt);
    sim.queueReplanTimer[side] -= dt;

    let readyRole = -1;
    let longestWait = 0.0;
    for (let role = 0; role < ROLE_COUNT; role++) {
      const order = sim.training[side][role];
      if (!order.active) continue;
      order.remaining -= dt * trainingSpeed;
      if (order.remaining <= longestWait) {
        longestWait = order.remaining;
        readyRole = role;
      }
    }

    if (slot && readyRole >= 0 && sim.deploymentCooldown[side] <= 0.0) {
      const spawnX = 44.0 + sim._randUnit() * 5.0;
      sim._initializeUnit(slot, readyRole, side === 0, side === 0 ? spawnX : GAME_WIDTH - spawnX);
      slot.deployDust = 0.1;
      sim.recruited[side]++;
      sim._recordRoleProduction(side, readyRole);
      allyCount[readyRole]++;
      alive++;
      sim.training[side][readyRole].active = false;
      sim.training[side][readyRole].remaining = 0.0;
      sim.deploymentCooldown[side] = DEPLOYMENT_INTERVAL;
    }

    let free = sim.populationBudget[side] - sim._committedPopulation(side);
    let active = sim._trainingCount(side);
    for (let role = 0; role < ROLE_COUNT; role++) {
      if (sim.training[side][role].active) allyCount[role]++;
    }

    const style = sim.formation[side];
    const weights = getCommanderRoleWeights(sim, side, DOCTRINE_WEIGHTS[style].slice()).slice();
    if (enemyCount[4] >= 2) {
      weights[2] = Math.floor((weights[2] * 13) / 10);
      weights[4] = Math.floor((weights[4] * 13) / 10);
    }
    if (enemyCount[0] >= 5) {
      weights[3] = Math.floor((weights[3] * 13) / 10);
    }
    if (style === Doctrine.Rush) {
      if (enemyCount[0] >= 2 && allyCount[3] < 3) weights[3] += 18;
      if (enemyCount[4] >= 1 && allyCount[2] < 3) weights[2] += 8;
    }
    if (style === Doctrine.Volley) {
      if (allyCount[0] * 2 < allyCount[2] + 2) weights[0] += 15;
      if (allyCount[3] * 3 < allyCount[2] + 2) weights[3] += 18;
      if (allyCount[4] === 0) weights[4] += 22;
      if (allyCount[1] === 0) weights[1] += 10;
    }
    if (style === Doctrine.Dragon && allyCount[4] >= 1) {
      weights[4] = Math.floor((weights[4] * 2) / 3);
      weights[0] += 6;
      weights[2] += 4;
    }
    if (allyCount[0] === 0) weights[0] += 32;

    const popMax = Math.floor(sim.populationBudget[side] / 4);
    const maxSlotsCap = Math.max(
      MAX_SIMULTANEOUS_TRAINING,
      getCommanderMaxTrainingSlots(sim, side, Role.Shield)
    );

    if (!sim.autoRecruit[side]) {
      while (active < maxSlotsCap && free >= 4 && sim.reservePopulation[side] >= 4.0) {
        let role = -1;
        let index = -1;
        for (let i = 0; i < sim.recruitCount[side]; i++) {
          const candidate = sim.recruitQueue[side][i];
          const cost = sim._roleCost(side, candidate);
          if (
            active < getCommanderMaxTrainingSlots(sim, side, candidate) &&
            !sim.training[side][candidate].active &&
            cost <= free &&
            cost <= sim.reservePopulation[side] &&
            allyCount[candidate] < sim._roleLimit(candidate, popMax)
          ) {
            role = candidate;
            index = i;
            break;
          }
        }
        if (role < 0) break;
        for (let i = index + 1; i < sim.recruitCount[side]; i++) {
          sim.recruitQueue[side][i - 1] = sim.recruitQueue[side][i];
        }
        sim.recruitCount[side]--;
        const cost = sim._roleCost(side, role);
        sim.reservePopulation[side] -= cost;
        free -= cost;
        active++;
        allyCount[role]++;
        sim.training[side][role].active = true;
        sim.training[side][role].remaining = sim._trainingTime(side, role);
      }
      continue;
    }

    const chooseRole = (capacity, pool, counts, idleOnly) => {
      const eligible = Array(ROLE_COUNT).fill(0);
      let total = 0;
      for (let role = 0; role < ROLE_COUNT; role++) {
        const cost = sim._roleCost(side, role);
        if (
          (idleOnly && (sim.training[side][role].active || active >= getCommanderMaxTrainingSlots(sim, side, role))) ||
          cost > capacity ||
          cost > pool ||
          counts[role] >= sim._roleLimit(role, popMax)
        ) {
          continue;
        }
        eligible[role] = weights[role];
        total += eligible[role];
      }
      if (total === 0) return -1;
      let roll = sim._nextRand() % total;
      for (let role = 0; role < ROLE_COUNT; role++) {
        if (roll < eligible[role]) return role;
        roll -= eligible[role];
      }
      return -1;
    };

    const planQueue = () => {
      sim.recruitCount[side] = 0;
      const projected = allyCount.slice();
      let capacity = free;
      let pool = sim.reservePopulation[side];
      while (sim.recruitCount[side] < RECRUIT_QUEUE_SIZE) {
        const role = chooseRole(capacity, pool, projected, false);
        if (role < 0) break;
        sim.recruitQueue[side][sim.recruitCount[side]++] = role;
        projected[role]++;
        const cost = sim._roleCost(side, role);
        capacity -= cost;
        pool -= cost;
      }
      sim.queueReplanTimer[side] = 1.0;
    };

    if (sim.queueReplanTimer[side] <= 0.0 || sim.recruitCount[side] === 0) planQueue();

    while (active < maxSlotsCap && free >= 4 && sim.reservePopulation[side] >= 4.0) {
      let role = -1;
      let index = -1;
      for (let i = 0; i < sim.recruitCount[side]; i++) {
        const candidate = sim.recruitQueue[side][i];
        const cost = sim._roleCost(side, candidate);
        if (
          active < getCommanderMaxTrainingSlots(sim, side, candidate) &&
          !sim.training[side][candidate].active &&
          cost <= free &&
          cost <= sim.reservePopulation[side] &&
          allyCount[candidate] < sim._roleLimit(candidate, popMax)
        ) {
          role = candidate;
          index = i;
          break;
        }
      }
      if (role < 0) role = chooseRole(free, sim.reservePopulation[side], allyCount, true);
      if (role < 0) break;
      if (index >= 0) {
        for (let i = index + 1; i < sim.recruitCount[side]; i++) {
          sim.recruitQueue[side][i - 1] = sim.recruitQueue[side][i];
        }
        sim.recruitCount[side]--;
      }
      const cost = sim._roleCost(side, role);
      sim.reservePopulation[side] -= cost;
      free -= cost;
      active++;
      allyCount[role]++;
      sim.training[side][role].active = true;
      sim.training[side][role].remaining = sim._trainingTime(side, role);
    }

    if (sim.queueReplanTimer[side] <= 0.0 || sim.recruitCount[side] === 0) planQueue();
  }
}

export function updateCommanders(sim, dt) {
  for (let side = 0; side < 2; side++) {
    if (sim.manualOrder[side] !== 'auto') {
      sim._applyManualOrder(side);
      continue;
    }
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    const enemy = side === 0 ? sim.rightTeam : sim.leftTeam;
    let shield = false;
    let anyMobile = false;
    let diving = false;
    let rearExposed = false;

    for (let i = 0; i < TEAM_SIZE; i++) {
      if (team[i].alive && team[i].garrisonSlot < 0) {
        anyMobile = true;
        if (team[i].role === Role.Shield) shield = true;
        if (!rearExposed && (team[i].role === Role.Bow || team[i].role === Role.Mage)) {
          for (let j = 0; j < TEAM_SIZE; j++) {
            if (
              enemy[j].alive &&
              enemy[j].garrisonSlot < 0 &&
              enemy[j].role !== Role.DragonRider &&
              Math.abs(team[i].x - enemy[j].x) <= 60.0
            ) {
              rearExposed = true;
              break;
            }
          }
        }
      }
      if (
        enemy[i].alive &&
        enemy[i].role === Role.DragonRider &&
        (enemy[i].flightPhase === FlightPhase.Dive || enemy[i].flightPhase === FlightPhase.Breath)
      ) {
        diving = true;
      }
    }

    if (sim.commanders[side]) {
      const prevPosture = sim.posture[side];
      const prevRallying = sim.rallying[side];
      const macro = evaluateCommanderMacroAI(sim, side, dt);
      if (!anyMobile) {
        sim.rallying[side] = true;
        sim.posture[side] = Posture.Guard;
        sim.postureTimer[side] = 0.0;
      } else {
        sim.posture[side] = macro.order;
        sim.rallying[side] = macro.order === Posture.Guard;
        sim.postureTimer[side] = 0.0;
      }
      if (sim.posture[side] !== prevPosture || sim.rallying[side] !== prevRallying) {
        sim._updateRoleOrders(side);
      }
      sim.shieldPreviouslyPresent[side] = shield;
      sim.enemyPreviouslyDiving[side] = diving;
      continue;
    }

    if (!anyMobile) {
      sim.rallying[side] = true;
      sim.posture[side] = Posture.Guard;
      sim.postureTimer[side] = 0.0;
    } else if (sim.rallying[side]) {
      const target = Math.min(sim.populationBudget[side], sim.rallyThreshold[side] * 4);
      if (
        sim._usedPopulation(team) >= target ||
        (sim.battleTime >= FEVER_TIME + 30.0 && anyMobile)
      ) {
        sim.rallying[side] = false;
        sim.posture[side] = Posture.Attack;
      }
    } else {
      sim.postureTimer[side] = Math.max(0.0, sim.postureTimer[side] - dt);
      if (sim.postureTimer[side] <= 0.0) sim.posture[side] = Posture.Attack;
      if (sim.battleTime >= FEVER_TIME + 60.0) {
        sim.posture[side] = Posture.Attack;
        sim.postureTimer[side] = 0.0;
      } else if (sim.shieldPreviouslyPresent[side] && !shield && rearExposed) {
        sim.posture[side] = Posture.Retreat;
        sim.postureTimer[side] = 3.0;
      } else if (
        sim.posture[side] !== Posture.Retreat &&
        diving &&
        !sim.enemyPreviouslyDiving[side] &&
        sim._randUnit() < 0.5
      ) {
        sim.posture[side] = Posture.Guard;
        sim.postureTimer[side] = 2.5;
      }
    }
    sim.shieldPreviouslyPresent[side] = shield;
    sim.enemyPreviouslyDiving[side] = diving;
  }

  sim.roleOrderTimer -= dt;
  if (sim.roleOrderTimer <= 0) {
    sim.roleOrderTimer = 0.75;
    sim._updateRoleOrders(0);
    sim._updateRoleOrders(1);
  }
}

export function updateRoleOrders(sim, side) {
  const orders = sim.autoRoleOrders[side];
  orders.fill(sim.posture[side]);
  if (sim.manualOrder[side] !== 'auto' || sim.battleTime >= FEVER_TIME + 60) return;

  const team = side === 0 ? sim.leftTeam : sim.rightTeam;
  const enemies = side === 0 ? sim.rightTeam : sim.leftTeam;
  const direction = side === 0 ? 1 : -1;
  const gate = sim.getCastleX(side === 0) * direction;
  const front = Array(ROLE_COUNT).fill(-Infinity);
  const count = Array(ROLE_COUNT).fill(0);
  const wounded = Array(ROLE_COUNT).fill(0);
  let enemyFront = Infinity;
  let enemyAir = false;
  let marked = false;
  let trollFront = -Infinity;
  const formationOrders = sim.experimentalFormationRoleOrders && sim.battleTime < FEVER_TIME;

  for (const unit of enemies) {
    if (!unit.alive || unit.garrisonSlot >= 0) continue;
    if (unit.role === Role.DragonRider) enemyAir = true;
    else enemyFront = Math.min(enemyFront, unit.x * direction);
    if (formationOrders && unit.markKind === MARK_KIND.HuoquBreak && unit.markTimer > 0) marked = true;
  }
  for (const unit of team) {
    if (!unit.alive || unit.garrisonSlot >= 0 || unit.gateGuardTimer > 0) continue;
    if (unit.isTroll) {
      if (formationOrders) trollFront = Math.max(trollFront, unit.x * direction);
      continue;
    }
    front[unit.role] = Math.max(front[unit.role], unit.x * direction);
    count[unit.role]++;
    if (unit.hp < unit.maxHp * 0.4) wounded[unit.role]++;
  }

  // Before the rally ends, only the screen and interceptors respond immediately to threats.
  if (enemyFront - gate < 82) {
    orders[Role.Shield] = Posture.Attack;
    orders[Role.Infantry] = Posture.Attack;
    orders[Role.Cavalry] = Posture.Attack;
  }
  if (enemyAir) orders[Role.DragonRider] = Posture.Attack;
  if (sim.rallying[side]) return;

  if (sim.posture[side] === Posture.Retreat) {
    orders[Role.Shield] = Posture.Guard;
    orders[Role.Infantry] = Posture.Guard;
    orders[Role.Cavalry] = Posture.Guard;
  }
  const shieldFront = front[Role.Shield];
  const covered = (role) => shieldFront >= front[role] + 8 && shieldFront <= front[role] + 65;
  for (const role of [Role.Bow, Role.Mage, Role.Priest]) {
    if (!count[role]) continue;
    const distance = enemyFront - front[role];
    if (!covered(role) && (Math.abs(distance) < 34 || (Math.abs(distance) < 62 && wounded[role] * 2 > count[role]))) {
      orders[role] = Posture.Retreat;
    } else if (sim.posture[side] === Posture.Attack && covered(role) && distance >= 0 && distance <= BASE_RANGE[role] * 0.8) {
      orders[role] = Posture.Guard;
    }
  }

  const commander = sim.getCommander(side);
  const st = sim.commanderState[side];
  const cavDistance = enemyFront - front[Role.Cavalry];
  if (st.redHornTimer > 0 || st.blitzTimer > 0 || st.huoquWindowTimer > 0 || st.bloodRageTimer > 0) {
    orders[Role.Cavalry] = Posture.Attack;
  } else if (cavDistance > 16 && cavDistance < 85 && wounded[Role.Cavalry] * 2 > count[Role.Cavalry]) {
    orders[Role.Cavalry] = Posture.Retreat;
  } else if (commander === 'temur' && sim.getBattleWind() * direction < -0.15 && cavDistance > 25 && cavDistance < 80) {
    orders[Role.Cavalry] = Posture.Guard;
  } else if (commander === 'huoqu' && count[Role.Bow] && front[Role.Cavalry] - front[Role.Bow] > 65 && cavDistance > 24 && cavDistance < 90) {
    orders[Role.Cavalry] = Posture.Guard;
  }
  if (st.dormant && enemyFront - gate > 82) orders[Role.Shield] = Posture.Guard;
  if (st.holdShieldTimer > 0) orders[Role.Shield] = Posture.Guard;
  if (!enemyAir && Math.abs(enemyFront - front[Role.DragonRider]) < 75 &&
      wounded[Role.DragonRider] * 2 > count[Role.DragonRider]) orders[Role.DragonRider] = Posture.Retreat;
  if (formationOrders && Number.isFinite(enemyFront) && enemyFront - gate >= 82) {
    applyCommanderFormationRoleOrders(commander, { orders, front, count, wounded, enemyFront, st, trollFront, marked });
  }
}

export function unitRallyTargetX(sim, a, side) {
  if (sim.manualOrder[side] === 'auto' && sim.commanders[side]) {
    const st = sim.commanderState[side];
    if (st && typeof st.aiRallyX === 'number' && Number.isFinite(st.aiRallyX)) {
      const dir = side === 0 ? 1 : -1;
      const offset = RALLY_X[a.role] - 70.0;
      return Math.max(44.0, Math.min(GAME_WIDTH - 44.0, st.aiRallyX + dir * offset));
    }
  }
  return a.targetX;
}

export function updateRallyPosition(sim, a, isLeft, dt, retreat) {
  if (a.garrisonSlot >= 0) return;
  const side = isLeft ? 0 : 1;
  const target = retreat ? (isLeft ? 57.0 : 343.0) : sim._unitRallyTargetX(a, side);
  const distance = target - a.x;
  const oldX = a.x;
  if (Math.abs(distance) > 1.0) {
    const direction = distance > 0.0 ? 1 : -1;
    const speed = sim._terrainMoveSpeed(a, direction) * (retreat ? 1.15 : 1.0);
    sim._moveGroundUnit(a, a.x + direction * Math.min(Math.abs(distance), speed * dt));
    a.facing = direction;
  }
  a.vx = (a.x - oldX) / Math.max(0.001, dt);
  a.groundY = sim._unitGroundY(a);
  a.walkPhase += Math.abs(a.vx) * dt * 0.42;
  if (retreat) {
    a.drawing = false;
    a.chargeDistance = 0;
  }
}

import {
  CASTLE_GUARD_COUNT,
  FlightPhase,
  GAME_WIDTH,
  MagicElement,
  ROLE_COUNT,
  ROLE_META,
  Role,
  RunState,
  STRATEGY_META,
  Strategy,
  TEAM_SIZE,
  WeatherKind,
} from '../constants.js';
import {
  COMMANDER_SPECS,
  MARK_KIND,
  SHIELD_SOURCE,
  ZERO_COUNTER_TABLE,
  getCommanderById,
} from './runtime-specs.js';
import {
  applyPoisonStack,
  countAliveRole,
  findBrokkWoundedShields,
  findDensestClusterX,
  findFrontlineX,
  getCmdId,
  getEnemyTeam,
  getState,
  getTeam,
  isBowBehindShield,
  spawnFreeTrollAt,
  terrainYAt,
  triggerChainLightning,
} from './runtime-helpers.js';
import { getAttackRateMult } from './runtime-modifiers.js';
import { fireBonusArrowFromBow, onWeatherChanged } from './runtime-events.js';
import { updateHeroesRuntime } from './hero-ai.js';

// ============================================================================
// 6. Active Commander Skill Status & Casting (All 24 Commanders)
// ============================================================================

export function getCommanderSkillStatus(sim, side) {
  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  if (!cmd || !st) {
    return {
      commanderId: null,
      skillName: '',
      cooldown: 0,
      maxCooldown: 0,
      ready: false,
      active: false,
      activeRemaining: 0,
      disabledReason: '未选择统帅',
      color: '#64748b',
    };
  }

  const spec = COMMANDER_SPECS[id];
  const maxCooldown = spec.cooldown;
  const cooldown = Math.max(0, st.skillCooldown);
  const activeRemaining = Math.max(0, st.skillActiveTimer);
  const active = activeRemaining > 0;
  let disabledReason = '';

  if (sim.paused || sim.state !== RunState.Fighting || sim.castleHp[side] <= 0) {
    disabledReason = '当前无法释放';
  } else if (cooldown > 0) {
    disabledReason = `冷却 ${cooldown.toFixed(1)}s`;
  } else {
    const team = getTeam(sim, side);
    if (id === 'grom' && st.dormant) {
      disabledReason = '沉眠中（45秒或城堡≤60%苏醒）';
    } else if (id === 'draco' && countAliveRole(team, Role.DragonRider) === 0) {
      disabledReason = '需要至少 1 名龙骑在场';
    } else if (id === 'freya' && (countAliveRole(team, Role.DragonRider) === 0 || countAliveRole(team, Role.Cavalry) === 0)) {
      disabledReason = '需要龙骑与骑兵同时在场';
    } else if (id === 'brokk' && countAliveRole(team, Role.Shield, { excludeTroll: true }) === 0) {
      disabledReason = '需要至少 1 名盾兵在场';
    } else if (id === 'ares' && sim.castleHp[side] / Math.max(1, sim.castleMaxHp[side]) > spec.rageThreshold) {
      disabledReason = '城堡生命需 ≤ 30%';
    } else if (id === 'zero') {
      const canCopy =
        st.enemyLastStrategy >= 0 &&
        sim.battleTime - st.enemyLastStrategyAt <= spec.copyWindow &&
        !sim.isStrategyActive(side, st.enemyLastStrategy) &&
        sim.strategyPoints[side] >= Math.ceil(STRATEGY_META[st.enemyLastStrategy].cost * spec.copyCostRatio);
      const canFinishCounter = st.counterRole >= 0 && Boolean(sim.training[side]?.[st.counterRole]?.active);
      if (!canCopy && !canFinishCounter) {
        disabledReason = '无可复制策略或训练中的克制兵种';
      }
    }
  }

  return {
    commanderId: id,
    skillName: cmd.commanderSkill.name,
    cooldown,
    maxCooldown,
    ready: !disabledReason,
    active,
    activeRemaining,
    disabledReason,
    color: cmd.color,
  };
}

export function getCommanderHudState(sim, side) {
  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  if (!cmd || !st) {
    return {
      commanderId: null,
      name: '',
      title: '',
      fullName: '',
      color: '#64748b',
      accent: '#cbd5e1',
      faction: '',
      passiveName: '',
      passiveStatus: '',
      stacks: 0,
      activeSkillName: '',
      activeRemaining: 0,
      tacticLabel: '',
    };
  }

  let passiveStatus = cmd.passiveSkill.name;
  let stacks = 0;
  const team = getTeam(sim, side);

  if (id === 'barton') {
    stacks = Math.min(5, countAliveRole(team, Role.Shield, { excludeTroll: true }));
    passiveStatus = `铁壁 ${stacks}层 (-${stacks * 3}%)`;
  } else if (id === 'grom') {
    passiveStatus = st.dormant ? `沉眠中 (${Math.max(0, Math.ceil(45 - sim.battleTime))}s)` : '大地已苏醒';
  } else if (id === 'merlin') {
    stacks = st.starlightStacks;
    passiveStatus = `星辉 ${stacks}层 (+${stacks * 5}%)`;
  } else if (id === 'ares') {
    stacks = Math.floor(Math.max(0, (sim.castleMaxHp[side] - sim.castleHp[side]) / Math.max(1, sim.castleMaxHp[side])) * 10);
    passiveStatus = `怒意 ${stacks}层 (+${stacks * 5}%)`;
  } else if (id === 'zero') {
    passiveStatus = st.counterRole >= 0 ? `克制:${ROLE_META[st.counterRole].nameZh}` : '扫描中';
  } else if (id === 'jack') {
    const map = { speed: '加速', damage: '增伤', shield: '护盾' };
    passiveStatus = st.gambleBuffTimer > 0 && map[st.gambleBuff] ? `加注:${map[st.gambleBuff]}` : '待变天';
  } else if (id === 'temur') {
    const tw = sim.getBattleWind() * (side === 0 ? 1 : -1);
    passiveStatus = tw > 0.05 ? '顺风狼群' : tw < -0.05 ? '逆风拉扯' : '微风';
  } else if (id === 'leah') {
    passiveStatus = sim.battleTime < 45 ? `速推期 (${Math.ceil(45 - sim.battleTime)}s)` : '后继乏力';
  }

  return {
    commanderId: id,
    name: cmd.name,
    title: cmd.title,
    fullName: cmd.fullName,
    color: cmd.color,
    accent: cmd.accent,
    faction: cmd.faction,
    passiveName: cmd.passiveSkill.name,
    passiveStatus,
    stacks,
    activeSkillName: cmd.commanderSkill.name,
    activeRemaining: Math.max(0, st.skillActiveTimer),
    tacticLabel: st.aiTacticLabel || '',
  };
}

export function castCommanderSkill(sim, side, { freeBypass = false } = {}) {
  const status = getCommanderSkillStatus(sim, side);
  if (!freeBypass && !status.ready) return false;

  const id = getCmdId(sim, side);
  const cmd = getCommanderById(id);
  const st = getState(sim, side);
  const spec = COMMANDER_SPECS[id];
  if (!cmd || !st || !spec) return false;

  const team = getTeam(sim, side);
  const enemy = getEnemyTeam(sim, side);
  const isLeft = side === 0;
  let effectX = findFrontlineX(sim, side);
  let effectY = terrainYAt(sim, effectX) - 16;
  let effectRadius = 40;

  const skillCdMult = sim?._cmdMod?.(side)?.skillCooldownMult;
  st.skillCooldown = skillCdMult ? Math.max(4, spec.cooldown * skillCdMult) : spec.cooldown;
  st.skillActiveTimer = spec.skillDuration;

  switch (id) {
    case 'barton': {
      st.anvilWallTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Shield || u.isTroll) continue;
        u.protectionHp = Math.max(u.protectionHp, spec.anvilShieldHp);
        u.protectionTimer = Math.max(u.protectionTimer, spec.skillDuration);
        u.shieldSource = SHIELD_SOURCE.BartonAnvil;
      }
      break;
    }

    case 'clara': {
      st.sanctuaryX = effectX;
      st.sanctuaryTimer = spec.skillDuration;
      st.sanctuaryTick = 0.5;
      effectRadius = spec.sanctuaryRadius;
      for (let i = 0; i < TEAM_SIZE; i++) {
        team[i].sanctuarySaved = false;
      }
      break;
    }

    case 'hawke': {
      const gateX = sim.getCastleX(isLeft);
      effectX = gateX;
      effectY = terrainYAt(sim, gateX) - 24;
      sim.castleHp[side] = Math.min(sim.castleMaxHp[side], sim.castleHp[side] + spec.gateHealCastle);
      sim.strategyTimer[side][Strategy.Fortify] = Math.max(sim.strategyTimer[side][Strategy.Fortify], spec.gateFortifyDur);
      let spawned = 0;
      for (let i = CASTLE_GUARD_COUNT + 1; i < TEAM_SIZE && spawned < 2; i++) {
        if (!team[i].alive) {
          const sx = gateX + (isLeft ? 22 + spawned * 8 : -22 - spawned * 8);
          sim._initializeUnit(team[i], Role.Shield, isLeft, sx, { applyRoleMastery: false });
          team[i].gateGuardTimer = spec.gateGuardDur;
          team[i].deployDust = 0.5;
          spawned++;
        }
      }
      if (spawned > 0) st.skillActiveTimer = Math.max(st.skillActiveTimer, spec.gateGuardDur);
      break;
    }

    case 'grom': {
      const gateX = sim.getCastleX(isLeft) + (isLeft ? 30 : -30);
      effectX = gateX;
      effectY = terrainYAt(sim, gateX) - 24;
      st.earthAwakenTimer = spec.skillDuration;
      spawnFreeTrollAt(sim, side, gateX, spec.awakenTrollHpBonus);
      break;
    }

    case 'robin': {
      st.volleyMarkTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (e.alive && e.garrisonSlot < 0 && (e.role === Role.Bow || e.role === Role.Mage)) {
          e.markKind = MARK_KIND.RobinEagle;
          e.markTimer = spec.skillDuration;
        }
      }
      for (let i = 0; i < TEAM_SIZE; i++) {
        const b = team[i];
        if (b.alive && b.role === Role.Bow) {
          fireBonusArrowFromBow(sim, b, { sniper: true });
        }
      }
      break;
    }

    case 'ignis': {
      const isRain = sim.weather === WeatherKind.Rain || sim.weather === WeatherKind.Storm;
      const dur = spec.skillDuration * (isRain ? 1 - spec.rainDurPenalty : 1);
      st.fireWallTimer = dur;
      st.skillActiveTimer = dur;
      st.fireWallTick = 0.25;
      effectX = GAME_WIDTH / 2;
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.fireWallRadius;
      break;
    }

    case 'elsa': {
      effectX = findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 14;
      effectRadius = 58;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
        if (Math.abs(e.x - effectX) <= effectRadius) {
          e.freezeTimer = spec.absoluteZeroFreeze; // Ignores +30% freeze duration bonus
          e.absoluteZeroFreeze = true;
          e.drawing = false;
          e.chargeDistance = 0;
          e.vx = 0;
        }
      }
      break;
    }

    case 'vick': {
      effectX = findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 12;
      effectRadius = spec.cloudRadius;
      st.poisonCloudX = effectX;
      st.poisonCloudTimer = spec.skillDuration;
      st.poisonCloudTick = 0.3;
      break;
    }

    case 'lance': {
      st.redHornTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Cavalry) continue;
        u.chargeCooldown = 0;
        u.chargeDistance = 36;
        u.chargeRefresh = true;
      }
      break;
    }

    case 'kahn': {
      const gateX = sim.getCastleX(isLeft);
      effectX = gateX + (isLeft ? 28 : -28);
      effectY = terrainYAt(sim, effectX) - 14;
      const roles = [Role.Shield, Role.Cavalry, Role.Bow];
      for (const r of roles) {
        const order = sim.training[side][r];
        if (!order.active) continue;
        let slot = null;
        for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
          if (!team[i].alive) {
            slot = team[i];
            break;
          }
        }
        if (!slot) break;
        const spawnX = 44 + sim._randUnit() * 6;
        sim._initializeUnit(slot, r, isLeft, isLeft ? spawnX : GAME_WIDTH - spawnX);
        slot.deployDust = 0.35;
        slot.hasteTimer = spec.hasteDur;
        sim.recruited[side]++;
        sim._recordRoleProduction(side, r);
        order.active = false;
        order.remaining = 0;
      }
      break;
    }

    case 'leah': {
      st.blitzTimer = spec.skillDuration;
      const enemySt = getState(sim, 1 - side);
      if (enemySt) enemySt.blindWallTimer = spec.blitzBlindWallDur;
      break;
    }

    case 'temur': {
      st.windOverrideTimer = spec.skillDuration;
      const enemyFront = findFrontlineX(sim, 1 - side);
      effectX = enemyFront;
      effectY = terrainYAt(sim, enemyFront) - 16;
      const pushDir = isLeft ? 1 : -1;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const e = enemy[i];
        if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
        if (Math.abs(e.x - enemyFront) <= 64 && e.knockbackRecovery <= 0) {
          e.knockbackVelocity = pushDir * spec.gustPushKb * sim._shieldRecoil(e);
          e.knockbackTimer = 0.38;
          e.knockbackRecovery = 0.7;
          e.drawing = false;
          e.chargeDistance = 0;
        }
      }
      break;
    }

    case 'tesla': {
      const cluster = findDensestClusterX(enemy, spec.boltRadius);
      effectX = cluster.x >= 0 ? cluster.x : findFrontlineX(sim, 1 - side);
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.boltRadius;
      st.teslaTargetX = effectX;
      st.teslaBoltsRemaining = spec.boltsBase + (sim.weather === WeatherKind.Storm ? spec.boltsStormBonus : 0);
      st.teslaBoltTimer = 0;
      break;
    }

    case 'draco': {
      let leadDragon = null;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const d = team[i];
        if (!d.alive || d.role !== Role.DragonRider) continue;
        if (!leadDragon || (isLeft ? d.x > leadDragon.x : d.x < leadDragon.x)) leadDragon = d;
        d.forcedDive = true;
        d.flightPhase = FlightPhase.Dive;
        d.flightTimer = 0.45;
        d.flightStartY = d.flightY;
        d.flightTargetY = Math.max(108, d.groundY - 76);
        d.reloadTimer = 0;
      }
      if (leadDragon) {
        effectX = leadDragon.x;
        effectY = leadDragon.flightY;
        effectRadius = sim._breathRadius(leadDragon);
      }
      break;
    }

    case 'freya': {
      const enemyFront = findFrontlineX(sim, 1 - side);
      let nearestDragon = null;
      let bestDist = Infinity;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const d = team[i];
        if (!d.alive || d.role !== Role.DragonRider) continue;
        const dist = Math.abs(d.x - enemyFront);
        if (dist < bestDist) {
          bestDist = dist;
          nearestDragon = d;
        }
      }
      if (nearestDragon) {
        effectX = nearestDragon.x;
        effectY = nearestDragon.flightY;
        nearestDragon.forcedDive = true;
        nearestDragon.forcedDiveMark = true;
        nearestDragon.flightPhase = FlightPhase.Dive;
        nearestDragon.flightTimer = 0.45;
        nearestDragon.flightStartY = nearestDragon.flightY;
        nearestDragon.flightTargetY = Math.max(108, nearestDragon.groundY - 76);
        nearestDragon.reloadTimer = 0;
      }
      break;
    }

    case 'merlin': {
      effectX = GAME_WIDTH / 2;
      effectY = terrainYAt(sim, effectX) - 10;
      effectRadius = spec.circleRadius;
      st.starZoneX = effectX;
      st.starZoneTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        team[i].starZoneEntered = false;
        team[i].starZoneSlowUsed = false;
      }
      break;
    }

    case 'ug': {
      st.trollFrenzyTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive && team[i].isTroll) {
          team[i].trollGrabCooldown = 0;
          effectX = team[i].x;
          effectY = team[i].groundY - 24;
        }
      }
      break;
    }

    case 'jack': {
      const candidates = [
        WeatherKind.Storm,
        WeatherKind.MeteorShower,
        WeatherKind.Tornado,
      ].filter((w) => w !== sim.weather);
      const nextWeather = candidates[sim._nextRand() % candidates.length];
      if (st.weatherRestoreTimer <= 0) {
        st.weatherRestoreKind = sim.weather;
      }
      st.weatherRestoreTimer = spec.tempWeatherDur;
      sim.cycleWeather(nextWeather);
      onWeatherChanged(sim, nextWeather, true, side);
      // WeaponBonus: all currently alive allies' next attack applies random Fire/Ice/Poison
      const elems = [MagicElement.Fire, MagicElement.Ice, MagicElement.Poison];
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive) {
          team[i].gambleNextElement = elems[sim._nextRand() % 3];
        }
      }
      break;
    }

    case 'zero': {
      const canCopy =
        st.enemyLastStrategy >= 0 &&
        sim.battleTime - st.enemyLastStrategyAt <= spec.copyWindow &&
        !sim.isStrategyActive(side, st.enemyLastStrategy);
      const copyCost = canCopy ? Math.ceil(STRATEGY_META[st.enemyLastStrategy].cost * spec.copyCostRatio) : Infinity;
      if (canCopy && sim.strategyPoints[side] >= copyCost) {
        const stratId = st.enemyLastStrategy;
        const fullCost = STRATEGY_META[stratId].cost;
        const savedPts = sim.strategyPoints[side];
        // Temporarily ensure points suffice for _activateStrategy, then charge 50% ceil
        sim.strategyPoints[side] = Math.max(sim.strategyPoints[side], fullCost);
        const oldCd = sim.strategyCooldown[side];
        sim.strategyCooldown[side] = 0;
        const ok = sim._activateStrategy(side, stratId, true);
        if (ok) {
          sim.strategyPoints[side] = Math.max(0, savedPts - copyCost);
        } else {
          sim.strategyPoints[side] = savedPts;
          sim.strategyCooldown[side] = oldCd;
        }
      } else if (st.counterRole >= 0 && sim.training[side][st.counterRole]?.active) {
        const order = sim.training[side][st.counterRole];
        let slot = null;
        for (let i = CASTLE_GUARD_COUNT; i < TEAM_SIZE; i++) {
          if (!team[i].alive) {
            slot = team[i];
            break;
          }
        }
        if (slot) {
          const spawnX = 44 + sim._randUnit() * 6;
          sim._initializeUnit(slot, st.counterRole, isLeft, isLeft ? spawnX : GAME_WIDTH - spawnX);
          slot.deployDust = 0.35;
          sim.recruited[side]++;
          sim._recordRoleProduction(side, st.counterRole);
          order.active = false;
          order.remaining = 0;
        }
      }
      break;
    }

    case 'ares': {
      st.bloodRageTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        if (team[i].alive) team[i].slowTimer = 0;
      }
      break;
    }

    case 'brokk': {
      const tuning = sim.commanderSpecOverrides?.brokk;
      const shieldHeal = tuning?.skillHealShields ?? spec.skillHealShields;
      const wounded = tuning?.aiMinWoundedShields ? findBrokkWoundedShields(team, shieldHeal) : null;
      const cluster = wounded && wounded.count >= tuning.aiMinWoundedShields
        ? wounded
        : findDensestClusterX(team, spec.skillHealRadius, { roleFilter: Role.Shield });
      effectX = cluster.x >= 0 ? cluster.x : sim.getCastleX(isLeft) + (isLeft ? 48 : -48);
      effectY = terrainYAt(sim, effectX) - 18;
      spawnFreeTrollAt(sim, side, effectX, 0);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (u.alive && u.role === Role.Shield && !u.isTroll && Math.abs(u.x - effectX) <= spec.skillHealRadius) {
          sim._healUnit(u, shieldHeal);
          u.healFlash = 0.5;
        }
      }
      break;
    }

    case 'huoqu': {
      st.huoquWindowTimer = spec.skillDuration;
      st.huoquTriggered = false;
      break;
    }

    case 'liguang': {
      st.holdShieldTimer = spec.skillDuration;
      for (let i = 0; i < TEAM_SIZE; i++) {
        const b = team[i];
        if (b.alive && b.role === Role.Bow && isBowBehindShield(sim, b)) {
          fireBonusArrowFromBow(sim, b, { speedMult: 1.0 });
        }
      }
      break;
    }

    case 'gabriel': {
      st.arcaneCurtainTimer = spec.skillDuration;
      const shieldAmt = Math.round(spec.curtainBaseShield * (1 + spec.shieldBonus));
      sim.strategyTimer[side][Strategy.IronWall] = Math.max(sim.strategyTimer[side][Strategy.IronWall], spec.curtainIronWallDur);
      for (let i = 0; i < TEAM_SIZE; i++) {
        const u = team[i];
        if (!u.alive || u.role !== Role.Shield || u.isTroll) continue;
        u.protectionHp = Math.max(u.protectionHp, shieldAmt);
        u.protectionTimer = Math.max(u.protectionTimer, spec.skillDuration);
        u.shieldSource = SHIELD_SOURCE.GabrielCurtain;
      }
      break;
    }
  }

  sim._addPopup(effectX, effectY - 20, cmd.commanderSkill.name);
  sim._emit('commander_skill', {
    side,
    commanderId: id,
    skillName: cmd.commanderSkill.name,
    color: cmd.color,
    x: effectX,
    y: effectY,
    radius: effectRadius,
    kind: spec.skillKind,
    cast: true,
  });
  return true;
}

// ============================================================================
// 7. Per-Frame Commander Runtime Update & AI Auto-Cast
// ============================================================================

export function updateCommandersRuntime(sim, dt) {
  if (!sim.commanderState || sim.state !== RunState.Fighting) return;
  updateHeroesRuntime(sim, dt);

  // Update ground zones (Ignis scorch & Ug poison mud)
  if (sim.groundZones) {
    for (let i = 0; i < sim.groundZones.length; i++) {
      const z = sim.groundZones[i];
      if (!z.active) continue;
      z.timer -= dt;
      if (z.timer <= 0) {
        z.active = false;
        continue;
      }
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer += 1.0;
        const enemy = getEnemyTeam(sim, z.side);
        const ownerSt = getState(sim, z.side);
        for (let j = 0; j < TEAM_SIZE; j++) {
          const e = enemy[j];
          if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
          if (Math.abs(e.x - z.x) > z.radius) continue;
          if (z.kind === 'scorch') {
            // Non-stacking with Ignis Fire Wall (Fire Wall takes precedence if higher)
            const inFireWall =
              ownerSt &&
              ownerSt.id === 'ignis' &&
              ownerSt.fireWallTimer > 0 &&
              Math.abs(e.x - GAME_WIDTH / 2) <= COMMANDER_SPECS.ignis.fireWallRadius;
            if (inFireWall) continue;
            // Avoid double-ticking from overlapping scorch zones in same second
            if ((e._scorchTickedAt || -1) >= sim.battleTime - 0.85) continue;
            e._scorchTickedAt = sim.battleTime;
            const clearMult = sim.weather === WeatherKind.Clear ? 1 + COMMANDER_SPECS.ignis.clearDmgBonus : 1;
            sim._damageUnit(e, Math.round(z.dmg * clearMult), z.side === 0, false, false);
          } else if (z.kind === 'poisonMud') {
            applyPoisonStack(e, 1, 3.0, 2);
          }
        }
      }
    }
  }

  for (let side = 0; side < 2; side++) {
    const st = sim.commanderState[side];
    const id = st?.id;
    const team = getTeam(sim, side);
    const enemy = getEnemyTeam(sim, side);

    // Tick per-unit commander timers
    for (let i = 0; i < TEAM_SIZE; i++) {
      const u = team[i];
      if (!u.alive) continue;
      if (u.frostTimer > 0) {
        u.frostTimer = Math.max(0, u.frostTimer - dt);
        if (u.frostTimer <= 0) u.frostStacks = 0;
      }
      if (u.poisonExtendCd > 0) u.poisonExtendCd = Math.max(0, u.poisonExtendCd - dt);
      if (u.poisonTicks <= 0) u.poisonStacks = 0;
      if (u.markTimer > 0) {
        u.markTimer = Math.max(0, u.markTimer - dt);
        if (u.markTimer <= 0) u.markKind = MARK_KIND.None;
      }
      if (u.armorShredTimer > 0) u.armorShredTimer = Math.max(0, u.armorShredTimer - dt);
      if (u.paralyzeTimer > 0) u.paralyzeTimer = Math.max(0, u.paralyzeTimer - dt);
      if (u.wallInterceptCd > 0) u.wallInterceptCd = Math.max(0, u.wallInterceptCd - dt);
      if (u.coverFireCd > 0) u.coverFireCd = Math.max(0, u.coverFireCd - dt);
      if (u.hasteTimer > 0) u.hasteTimer = Math.max(0, u.hasteTimer - dt);
      if (u.gateGuardTimer > 0) {
        u.gateGuardTimer -= dt;
        if (u.gateGuardTimer <= 0) {
          u.alive = false;
        }
      }
    }

    if (!id) continue;

    st.skillCooldown = Math.max(0, st.skillCooldown - dt);
    st.skillActiveTimer = Math.max(0, st.skillActiveTimer - dt);
    st.blindWallTimer = Math.max(0, st.blindWallTimer - dt);
    st.windOverrideTimer = Math.max(0, st.windOverrideTimer - dt);
    st.gambleBuffTimer = Math.max(0, st.gambleBuffTimer - dt);
    st.volleyMarkTimer = Math.max(0, st.volleyMarkTimer - dt);
    st.huoquWindowTimer = Math.max(0, st.huoquWindowTimer - dt);
    st.trollFrenzyTimer = Math.max(0, st.trollFrenzyTimer - dt);
    st.bloodRageTimer = Math.max(0, st.bloodRageTimer - dt);
    st.holdShieldTimer = Math.max(0, st.holdShieldTimer - dt);
    st.anvilWallTimer = Math.max(0, st.anvilWallTimer - dt);
    st.arcaneCurtainTimer = Math.max(0, st.arcaneCurtainTimer - dt);
    st.redHornTimer = Math.max(0, st.redHornTimer - dt);
    st.blitzTimer = Math.max(0, st.blitzTimer - dt);
    st.earthAwakenTimer = Math.max(0, st.earthAwakenTimer - dt);

    // Deferred troll spawn (3-minute rule)
    if (st.pendingTrollSpawn && sim.battleTime >= 120) {
      const p = st.pendingTrollSpawn;
      st.pendingTrollSpawn = null;
      spawnFreeTrollAt(sim, side, p.x, p.hpBonus || 0);
    }

    // Grom: check awakening at 45s or castle <= 60% HP
    if (id === 'grom' && st.dormant) {
      const hpRatio = sim.castleHp[side] / Math.max(1, sim.castleMaxHp[side]);
      if (sim.battleTime >= COMMANDER_SPECS.grom.dormantTime || hpRatio <= COMMANDER_SPECS.grom.dormantCastleRatio) {
        st.dormant = false;
        st.awakeTriggered = true;
        castCommanderSkill(sim, side, { freeBypass: true });
      }
    }

    // Clara: Sanctuary healing tick
    if (id === 'clara' && st.sanctuaryTimer > 0) {
      st.sanctuaryTimer = Math.max(0, st.sanctuaryTimer - dt);
      st.sanctuaryTick -= dt;
      if (st.sanctuaryTick <= 0) {
        st.sanctuaryTick += 1.0;
        const spec = COMMANDER_SPECS.clara;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const u = team[i];
          if (u.alive && u.garrisonSlot < 0 && Math.abs(u.x - st.sanctuaryX) <= spec.sanctuaryRadius) {
            sim._healUnit(u, spec.sanctuaryHps);
            u.healFlash = 0.35;
          }
        }
      }
    }

    // Ignis: Fire Wall damage tick
    if (id === 'ignis' && st.fireWallTimer > 0) {
      st.fireWallTimer = Math.max(0, st.fireWallTimer - dt);
      st.fireWallTick -= dt;
      if (st.fireWallTick <= 0) {
        st.fireWallTick += 1.0;
        const spec = COMMANDER_SPECS.ignis;
        const clearMult = sim.weather === WeatherKind.Clear ? 1 + spec.clearDmgBonus : 1;
        const dmg = Math.round(spec.fireWallDps * clearMult);
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - GAME_WIDTH / 2) <= spec.fireWallRadius) {
            sim._damageUnit(e, dmg, side === 0, false, false);
          }
        }
      }
    }

    // Vick: Poison Cloud tick
    if (id === 'vick' && st.poisonCloudTimer > 0) {
      st.poisonCloudTimer = Math.max(0, st.poisonCloudTimer - dt);
      st.poisonCloudTick -= dt;
      if (st.poisonCloudTick <= 0) {
        st.poisonCloudTick += 1.0;
        const spec = COMMANDER_SPECS.vick;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (e.alive && e.garrisonSlot < 0 && e.role !== Role.DragonRider && Math.abs(e.x - st.poisonCloudX) <= spec.cloudRadius) {
            applyPoisonStack(e, 1, spec.poisonStackDur, spec.poisonDpsPerStack);
          }
        }
      }
    }

    // Tesla: multi-bolt storm column
    if (id === 'tesla' && st.teslaBoltsRemaining > 0) {
      st.teslaBoltTimer -= dt;
      if (st.teslaBoltTimer <= 0) {
        st.teslaBoltsRemaining--;
        st.teslaBoltTimer = 0.32;
        const spec = COMMANDER_SPECS.tesla;
        const bx = st.teslaTargetX + (sim._randUnit() - 0.5) * 16;
        const by = terrainYAt(sim, bx) - 4;
        const struck = [];
        for (let i = 0; i < TEAM_SIZE; i++) {
          const e = enemy[i];
          if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
          if (Math.abs(e.x - bx) <= spec.boltRadius) {
            sim._damageUnit(e, spec.boltDamage, side === 0, true, false);
            if (e.alive) e.paralyzeTimer = Math.max(e.paralyzeTimer || 0, spec.boltParalyze);
            struck.push(e);
          }
        }
        sim._spawnBlast(bx, by, spec.boltRadius);
        sim._emit('thunder', { side, x: bx, y: by, radius: spec.boltRadius });
        if (struck.length > 0) {
          triggerChainLightning(sim, side, struck[0], spec.boltDamage, new Set(struck), true);
        }
      }
    }

    // Merlin: Starlight stacks every 40s + Astral Circle shield entry/exit
    if (id === 'merlin') {
      const spec = COMMANDER_SPECS.merlin;
      if (st.starlightStacks < spec.starMaxStacks) {
        st.starlightTimer -= dt;
        if (st.starlightTimer <= 0) {
          st.starlightTimer += spec.starInterval;
          st.starlightStacks++;
          sim._addPopup(sim.getCastleX(side === 0), 150, `星辉 ${st.starlightStacks}层`);
        }
      }
      if (st.starZoneTimer > 0) {
        st.starZoneTimer = Math.max(0, st.starZoneTimer - dt);
        const shieldVal = spec.circleShieldBase + st.starlightStacks * spec.circleShieldPerStack;
        for (let i = 0; i < TEAM_SIZE; i++) {
          const u = team[i];
          if (!u.alive || (u.role !== Role.Mage && u.role !== Role.DragonRider)) continue;
          const inside = Math.abs(u.x - st.starZoneX) <= spec.circleRadius;
          if (inside && !u.starZoneEntered) {
            u.starZoneEntered = true;
            u.protectionHp = Math.max(u.protectionHp, shieldVal);
            u.protectionTimer = Math.max(u.protectionTimer, st.starZoneTimer);
            u.shieldSource = SHIELD_SOURCE.MerlinStar;
          } else if (!inside && u.shieldSource === SHIELD_SOURCE.MerlinStar) {
            u.protectionHp = 0;
            u.protectionTimer = 0;
            u.shieldSource = SHIELD_SOURCE.None;
          }
        }
      }
    }

    // Jack: weather stable timer + temporary weather restore
    if (id === 'jack') {
      st.weatherStableTimer += dt;
      if (st.weatherRestoreTimer > 0) {
        st.weatherRestoreTimer -= dt;
        if (st.weatherRestoreTimer <= 0 && st.weatherRestoreKind >= 0) {
          const prev = st.weatherRestoreKind;
          st.weatherRestoreKind = -1;
          sim.cycleWeather(prev); // Restoring weather does NOT re-trigger passive
        }
      }
    }

    // Zero: 15s tactical scan
    if (id === 'zero') {
      st.scanTimer -= dt;
      if (st.scanTimer <= 0) {
        st.scanTimer = COMMANDER_SPECS.zero.scanInterval;
        const counts = Array(ROLE_COUNT).fill(0);
        for (let i = 0; i < TEAM_SIZE; i++) {
          if (enemy[i].alive && enemy[i].garrisonSlot < 0) counts[enemy[i].role]++;
        }
        let maxCount = 0;
        let maxRole = -1;
        let tied = false;
        for (let r = 0; r < ROLE_COUNT; r++) {
          if (counts[r] > maxCount) {
            maxCount = counts[r];
            maxRole = r;
            tied = false;
          } else if (counts[r] === maxCount && maxCount > 0) {
            tied = true;
          }
        }
        if (maxRole >= 0 && !tied) {
          st.scannedEnemyRole = maxRole;
          const counter = ZERO_COUNTER_TABLE[maxRole];
          st.counterRole = counter.role;
          st.counterElement = counter.element;
          sim._addPopup(sim.getCastleX(side === 0), 155, `扫描:克制${ROLE_META[maxRole].nameZh}`);
        }
      }
    }

    // AI auto-cast commander skill when autoStrategy is enabled for this side
    if (sim.autoStrategy[side]) {
      st.aiSkillThinkTimer -= dt;
      if (st.aiSkillThinkTimer <= 0) {
        st.aiSkillThinkTimer = 1.6;
        if (shouldAiCastCommanderSkill(sim, side)) {
          castCommanderSkill(sim, side);
        }
      }
    }
  }
}

function shouldAiCastCommanderSkill(sim, side) {
  const status = getCommanderSkillStatus(sim, side);
  if (!status.ready) return false;
  const id = status.commanderId;
  const team = getTeam(sim, side);
  const enemy = getEnemyTeam(sim, side);

  let myMobile = 0;
  let enemyMobile = 0;
  for (let i = 0; i < TEAM_SIZE; i++) {
    if (team[i].alive && team[i].garrisonSlot < 0) myMobile++;
    if (enemy[i].alive && enemy[i].garrisonSlot < 0) enemyMobile++;
  }
  if (enemyMobile === 0 && id !== 'kahn' && id !== 'jack') return false;

  if (id === 'barton' || id === 'gabriel' || id === 'liguang') {
    return countAliveRole(team, Role.Shield, { excludeTroll: true }) >= 2 && enemyMobile >= 2;
  }
  if (id === 'hawke') {
    return sim.castleHp[side] < sim.castleMaxHp[side] * 0.85 || enemyMobile >= 3;
  }
  if (id === 'kahn') {
    let trainingSCB = 0;
    for (const r of [Role.Shield, Role.Cavalry, Role.Bow]) {
      if (sim.training[side][r].active) trainingSCB++;
    }
    return trainingSCB >= 2;
  }
  if (id === 'lance' || id === 'huoqu') {
    if (countAliveRole(team, Role.Cavalry) < 2) return false;
    const sync = sim.commanderSpecOverrides?.huoqu?.aiVolleySync;
    if (id !== 'huoqu' || !sync) return true;
    const cavalry = team.filter((u) => u.alive && u.garrisonSlot < 0 && u.role === Role.Cavalry);
    const bows = team.filter((u) => u.alive && u.garrisonSlot < 0 && u.role === Role.Bow && getAttackRateMult(sim, u) > 0);
    return enemy.some((target) => target.alive && target.garrisonSlot < 0 && target.role !== Role.DragonRider &&
      cavalry.some((unit) => Math.abs(unit.x - target.x) <= sync) &&
      bows.some((bow) => Math.abs(bow.x - target.x) <= sim._attackRange(bow, target.x >= bow.x ? 1 : -1)));
  }
  if (id === 'ug') {
    return team.some((u) => u.alive && u.isTroll);
  }
  const brokkTuning = sim.commanderSpecOverrides?.brokk;
  if (id === 'brokk' && brokkTuning?.aiMinWoundedShields) {
    const shieldHeal = brokkTuning.skillHealShields ?? COMMANDER_SPECS.brokk.skillHealShields;
    if (findBrokkWoundedShields(team, shieldHeal).count >= brokkTuning.aiMinWoundedShields) return true;
    const castleX = sim.getCastleX(side === 0);
    return !team.some((u) => u.alive && u.isTroll) && enemy.some((u) =>
      u.alive && u.garrisonSlot < 0 && Math.abs(u.x - castleX) <= brokkTuning.aiEmergencySummonRange
    );
  }
  return myMobile >= 2;
}

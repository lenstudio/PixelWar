import {
  TEAM_SIZE,
  POOL_CAP,
  FEVER_TIME,
  BOW_MIN_RANGE,
  WALL_ARCHER_RANGE,
  DRAGON_BREATH_RADIUS,
  Role,
  ROLE_COUNT,
  getRoleMasteryBonus,
  Doctrine,
  Posture,
  ArrowKind,
  MagicElement,
  ELEMENTAL_TERRAIN_CENTERS,
  ELEMENTAL_TERRAIN_RADIUS,
  WeatherKind,
  SNOW_ATTACK_RATE_MULT,
  Strategy,
} from '../constants.js';
import {
  getUnitTacticalMoveDecision,
  getFormationCombatModifiers,
} from '../commander-ai.js';
import {
  getAttackRangeMult,
  getAttackRateMult,
  getMoveSpeedMult,
  getDamageOutgoingMult,
  getDamageIncomingMult,
  getCastleDamageIncomingMult,
  getHealAmountMult,
  getShieldRecoilMult,
  getShieldArrowBlockChance,
  isCavalryIgnoringShields,
  getBreathRadiusMult,
  getCommanderTargetPriorityOffset,
  onShieldBrokenByDamage,
  onBeforeUnitDeath,
  onUnitDeath,
  onShieldBlockArrow,
  onMeleeDamageTaken,
  onBasicAttackHit,
  applyPoisonStack,
} from '../commander-runtime.js';
import {
  ATTACK_INTERVAL,
  BASE_DAMAGE,
  BASE_RANGE,
  DIFFICULTIES,
  LEVEL_ATTACK_BONUS,
  clampCol,
  getUnitRoleLevel,
  isOutsideField,
} from './state.js';
import {
  damageHero,
  getActiveHero,
  getActiveEnemyHero,
  getHeroAuraBonuses,
  getHeroTargetPriorityCost,
} from '../commanders/hero-ai.js';

export function resolveArrowKind(sim, a, forceFireArrow) {
  if (forceFireArrow) return ArrowKind.Fire;
  const side = a.leftSide ? 0 : 1;
  if (sim.isStrategyActive(side, Strategy.FireArrow)) return ArrowKind.Fire;
  if (sim.isStrategyActive(side, Strategy.IceArrow)) return ArrowKind.Ice;
  if (sim.isStrategyActive(side, Strategy.PoisonArrow)) return ArrowKind.Poison;
  if (sim.arrowElementOverride[side] >= 0) return sim.arrowElementOverride[side];
  return a.arrowElement ?? ArrowKind.Normal;
}

export function resolveMagicElement(sim, a) {
  const side = a.leftSide ? 0 : 1;
  if (sim.magicElementOverride[side] >= 0) return sim.magicElementOverride[side];
  if (sim.commanders[side] === 'tesla') return MagicElement.Thunder;
  return a.magicElement ?? MagicElement.Fire;
}

export function hasDebuff(_sim, u) {
  return u.freezeTimer > 0 || u.poisonTicks > 0 || u.burnTicks > 0 || u.slowTimer > 0 ||
    u.iceSlowTimer > 0 || u.attackSlowTimer > 0;
}

export function cleanseUnit(_sim, u) {
  u.burnTicks = 0;
  u.burnTickTimer = 0.0;
  u.poisonTicks = 0;
  u.poisonTickTimer = 0.0;
  u.poisonStacks = 0;
  u.poisonDmg = 0;
  u.slowTimer = 0.0;
  u.iceSlowTimer = 0.0;
  u.attackSlowTimer = 0.0;
  u.absoluteZeroFreeze = false;
  if (u.freezeTimer > 0) {
    u.freezeTimer = 0.0;
    u.freezeImmuneTimer = Math.max(u.freezeImmuneTimer, 1.5);
  }
  u.healFlash = Math.max(u.healFlash, 0.45);
}

export function applyIceHit(sim, unit) {
  unit.iceSlowTimer = 3.0;
  if (unit.freezeTimer > 0 || unit.freezeImmuneTimer > 0) return;
  unit.freezeTimer = 3.0;
  unit.drawing = false;
  unit.chargeDistance = 0.0;
  unit.vx = 0.0;
  sim._addPopup(unit.x, sim._hitY(unit) - 16.0, '冻结');
  sim._emit('ice_freeze', { x: unit.x, y: sim._hitY(unit) });
}

export function scaledDamage(sim, base) {
  const stages = sim.battleTime >= FEVER_TIME ? Math.floor((sim.battleTime - FEVER_TIME) / 15.0) : 0;
  return Math.max(1, Math.floor((base * (5 + stages) + 2) / 5));
}

export function attackRange(sim, a, direction) {
  let base;
  if (a.isTroll) {
    base = 28.0;
  } else {
    const formRangeMult = getFormationCombatModifiers(sim, a).rangeMult;
    if (a.role !== Role.Bow) {
      base = BASE_RANGE[a.role] * getAttackRangeMult(sim, a, direction) * formRangeMult;
    } else {
      let range = a.garrisonSlot >= 0 ? WALL_ARCHER_RANGE : BASE_RANGE[a.role];
      if (a.garrisonSlot < 0 && a.groundY < 225.0) range *= 1.1;
      const tailwind = sim.getBattleWind() * direction;
      if (tailwind > 0.1) range *= 1.2;
      else if (tailwind < -0.1) range *= 0.85;
      if (sim.isStrategyActive(a.leftSide ? 0 : 1, Strategy.StrongBow)) range *= 1.25;
      base = range * getAttackRangeMult(sim, a, direction) * formRangeMult;
    }
  }
  if (sim._reworkCfg && (a._bRangeBuffTimer || 0) > 0) {
    base *= sim._reworkCfg.priest.rangeMult;
  }
  if (!a.isTroll) {
    base *= getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).rangeMult ?? 1;
  }
  return base;
}

export function closeBowThreat(_sim, a, opponents) {
  if (a.garrisonSlot >= 0) return null;
  let nearest = null;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const enemy = opponents[i];
    if (!enemy.alive || enemy.garrisonSlot >= 0 || enemy.role === Role.DragonRider) continue;
    if (
      Math.abs(enemy.x - a.x) < BOW_MIN_RANGE &&
      (!nearest || Math.abs(enemy.x - a.x) < Math.abs(nearest.x - a.x))
    ) {
      nearest = enemy;
    }
  }
  return nearest;
}

export function attackRate(sim, a, againstCastle = false) {
  const side = a.leftSide ? 0 : 1;
  let rate = 1.0;
  if (sim._dragonSlayerActive(side)) rate *= 1.10;
  if (a.role === Role.Bow && sim.isStrategyActive(side, Strategy.StrongBow)) rate *= 1.3;
  if (a.garrisonSlot >= 0) {
    rate *= 1 + (sim.castleLevel[side] - 1) * 0.12;
    if (sim.isStrategyActive(side, Strategy.Fortify)) rate *= 1.25;
  }
  if (sim.commanderState[side].bloodRageTimer <= 0) {
    if (a.slowTimer > 0.0) rate *= 0.7;
    if (a.attackSlowTimer > 0.0) rate *= 0.65;
  }
  if (sim.weather === WeatherKind.Snow) rate *= SNOW_ATTACK_RATE_MULT;
  if (a.hasteTimer > 0) rate *= 1.15;
  rate *= getAttackRateMult(sim, a, againstCastle);
  rate *= getFormationCombatModifiers(sim, a).attackRateMult;
  rate *= getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).attackRateMult ?? 1;
  rate *= getHeroAuraBonuses(sim, a).rateMult;
  return rate;
}

export function moveMultiplier(sim, a) {
  const side = a.leftSide ? 0 : 1;
  let rate = sim.isStrategyActive(side, Strategy.AllAttack) ? 1.2 : 1.0;
  if (a.role === Role.Cavalry && sim.isStrategyActive(side, Strategy.IronCavalry)) rate *= 1.4;
  if (a.role === Role.DragonRider && sim.isStrategyActive(side, Strategy.AirControl)) rate *= 1.3;
  const slowImmune = sim.commanderState?.[side]?.id === 'ares' && sim.commanderState[side].bloodRageTimer > 0;
  if ((a.slowTimer > 0.0 || a.iceSlowTimer > 0.0) && !slowImmune) rate *= 0.5;
  const enemySide = 1 - side;
  if (!slowImmune && a.role !== Role.DragonRider && a.garrisonSlot < 0 && !a.tornado.lift &&
      sim.elementalTerrain[enemySide] === MagicElement.Ice &&
      Math.abs(a.x - ELEMENTAL_TERRAIN_CENTERS[enemySide]) <= ELEMENTAL_TERRAIN_RADIUS) rate *= 0.65;
  rate *= getMoveSpeedMult(sim, a);
  rate *= getFormationCombatModifiers(sim, a).moveSpeedMult;
  rate *= getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).moveSpeedMult ?? 1;
  return rate;
}

export function unitAttackDamage(sim, a, base, charge = false, target = null, opts = {}) {
  const side = a.leftSide ? 0 : 1;
  let multiplier = sim.isStrategyActive(side, Strategy.AllAttack) ? 1.2 : 1.0;
  multiplier *= 1 + (a.level - 1) * LEVEL_ATTACK_BONUS;
  if (a.garrisonSlot >= 0) multiplier *= 1 + (sim.castleLevel[side] - 1) * 0.15;
  if (side === 1 && !sim.sandboxConfig) multiplier *= DIFFICULTIES[sim.difficulty].attack;
  if (a.role === Role.Bow && sim.isStrategyActive(side, Strategy.FireArrow)) multiplier *= 1.5;
  if (a.role === Role.Cavalry && charge && sim.isStrategyActive(side, Strategy.IronCavalry)) {
    multiplier *= 1.3;
  }
  if (a.role === Role.DragonRider && sim.isStrategyActive(side, Strategy.DragonRage)) {
    multiplier *= 1.4;
  }
  if (a.role === Role.Mage && sim._resolveMagicElement(a) === MagicElement.Fire) {
    multiplier *= 1.25;
  }
  if (a.atkBuffTimer > 0.0) {
    multiplier *= 1.35;
  }
  if (sim._dragonSlayerActive(a.leftSide ? 0 : 1)) multiplier *= 1.15;
  multiplier *= getDamageOutgoingMult(sim, a, target, { charge, ...opts });
  const formMod = getFormationCombatModifiers(sim, a);
  multiplier *= formMod.outgoingDmgMult;
  const isRanged = Boolean(opts.arrow || a.role === Role.Bow || a.role === Role.Mage || a.role === Role.Priest);
  const isMelee = !isRanged && (a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry);
  if (isRanged) multiplier *= formMod.rangedDmgMult;
  if (isMelee) multiplier *= formMod.meleeDmgMult;
  if (charge) multiplier *= formMod.chargeDmgMult;
  const aRoleLv = getUnitRoleLevel(a);
  const masteryBonus = getRoleMasteryBonus(a.role, aRoleLv);
  multiplier *= masteryBonus.damageMult ?? 1;
  multiplier *= getHeroAuraBonuses(sim, a).dmgMult;
  if (charge && a.role === Role.Cavalry) {
    multiplier *= masteryBonus.chargeDamageMult ?? 1;
    // Cavalry Lv.3 capstone: first charge after spawn knocks back
    if (aRoleLv >= 3 && !a._masteryCavChargeUsed && target && target.alive && !target.isTroll &&
        target.garrisonSlot < 0 && target.role !== Role.DragonRider) {
      a._masteryCavChargeUsed = true;
      if (target.knockbackRecovery <= 0) {
        const kbMult = masteryBonus.chargeKnockbackMult ?? 1;
        target.knockbackVelocity = a.facing * 120.0 * kbMult * sim._shieldRecoil(target);
        target.knockbackTimer = 0.28;
        target.knockbackRecovery = 0.7;
        target.drawing = false;
        target.chargeDistance = 0.0;
      }
    }
  }
  // Bow Lv.3 elite skill: 穿云连珠 — every 5th shot deals +55% and pierces 1 enemy behind
  if (a.role === Role.Bow && opts.arrow && aRoleLv >= 3) {
    a._masteryBowShot = (a._masteryBowShot || 0) + 1;
    if (a._masteryBowShot % 5 === 0) {
      multiplier *= 1.55;
      sim._addPopup(a.x, sim._hitY(a) - 18.0, '穿云!');
      if (!sim._inEliteProc && target && target.alive) {
        const foes = a.leftSide ? sim.rightTeam : sim.leftTeam;
        const dir = a.facing || (a.leftSide ? 1 : -1);
        let behind = null;
        let bestDist = Infinity;
        for (let i = 0; i < foes.length; i++) {
          const e = foes[i];
          if (!e.alive || e === target || e.garrisonSlot >= 0) continue;
          const d = (e.x - target.x) * dir;
          if (d > 0 && d <= 48 && d < bestDist) {
            bestDist = d;
            behind = e;
          }
        }
        if (behind) {
          const pierceDmg = Math.max(1, Math.round(base * multiplier * 0.7));
          sim._inEliteProc = true;
          try {
            sim._damageUnit(behind, pierceDmg, a.leftSide, false, true, false, true, a);
          } finally {
            sim._inEliteProc = false;
          }
          sim._addParticles(behind.x, sim._hitY(behind), 6);
        }
      }
    }
  }
  // Infantry Lv.3 capstone: +10% damage when outnumbered
  if (a.role === Role.Infantry && !a.isTroll && aRoleLv >= 3) {
    const allyTeam = a.leftSide ? sim.leftTeam : sim.rightTeam;
    const foeTeam = a.leftSide ? sim.rightTeam : sim.leftTeam;
    let allyAlive = 0;
    let foeAlive = 0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (allyTeam[i].alive && allyTeam[i].garrisonSlot < 0) allyAlive++;
      if (foeTeam[i].alive && foeTeam[i].garrisonSlot < 0) foeAlive++;
    }
    if (allyAlive < foeAlive) multiplier *= 1.10;
  }
  return Math.max(1, Math.round(base * multiplier));
}

export function shieldRecoil(sim, a) {
  const base = a.isTroll
    ? 0.25
    : a.role === Role.Shield && sim.isStrategyActive(a.leftSide ? 0 : 1, Strategy.IronWall)
      ? 0.4
      : 1.0;
  const kbResist = getFormationCombatModifiers(sim, a).kbResist;
  const infMult = sim._reworkCfg && (a.role === Role.Infantry || a._shieldClass === 'infantry') ? (sim._reworkCfg.infantry?.recoilMult ?? 1) : 1;
  const masteryRecoil = getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).recoilMult ?? 1;
  return base * getShieldRecoilMult(sim, a) * Math.max(0.1, 1.0 - kbResist) * infMult * masteryRecoil;
}

export function breathRadius(sim, a) {
  return (
    DRAGON_BREATH_RADIUS *
    (sim.isStrategyActive(a.leftSide ? 0 : 1, Strategy.DragonRage) ? 1.2 : 1.0) *
    getBreathRadiusMult(sim, a) *
    (getRoleMasteryBonus(a.role, getUnitRoleLevel(a)).breathRadiusMult ?? 1)
  );
}

export function chooseTarget(sim, a, opponents, regroup, groundOnly = false) {
  const side = a.leftSide ? 0 : 1;
  const ironCavalry = a.role === Role.Cavalry && isCavalryIgnoringShields(sim, a);
  const isBow = a.role === Role.Bow;
  const isDragon = a.role === Role.DragonRider;
  const volleyFormation = isBow && sim.formation[side] === Doctrine.Volley;
  const bowRangeRight = isBow ? sim._attackRange(a, 1) : 0.0;
  const bowRangeLeft = isBow ? sim._attackRange(a, -1) : 0.0;
  const dragonRadius = isDragon ? sim._breathRadius(a) : 0.0;

  let nearestShieldRight = 1e8;
  let nearestShieldLeft = 1e8;
  let enemyDragon = false;

  if (a.role === Role.Cavalry && !ironCavalry) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      const guard = opponents[i];
      if (!guard.alive || guard.role !== Role.Shield) continue;
      const delta = guard.x - a.x;
      if (delta >= 0.0) nearestShieldRight = Math.min(nearestShieldRight, delta);
      if (delta <= 0.0) nearestShieldLeft = Math.min(nearestShieldLeft, -delta);
    }
  }

  if (isDragon && !groundOnly) {
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (opponents[i].alive && opponents[i].garrisonSlot < 0 && opponents[i].role === Role.DragonRider) {
        enemyDragon = true;
        break;
      }
    }
  }

  if (a.garrisonSlot >= 0) {
    let dragonTarget = null;
    let closest = 1e8;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const t = opponents[i];
      if (!t.alive || t.role !== Role.DragonRider || !sim._airExposed(t)) continue;
      const distance = Math.abs(t.x - a.x);
      if (distance <= (t.x >= a.x ? bowRangeRight : bowRangeLeft) && distance < closest) {
        closest = distance;
        dragonTarget = t;
      }
    }
    if (dragonTarget) return dragonTarget;
  }

  const myHero = getActiveHero(sim, side);
  let best = null;
  let bestCost = 1e8;
  for (let i = 0; i < TEAM_SIZE; i++) {
    const t = opponents[i];
    if (!t.alive || t.garrisonSlot >= 0) continue;
    if (t.tornado.lift > 0 && (a.isTroll || a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry)) continue;
    const airborne = t.role === Role.DragonRider;
    if (groundOnly && airborne) continue;
    if (isDragon && enemyDragon && !airborne) continue;
    if ((airborne || t.garrisonSlot >= 0) && (a.role === Role.Shield || a.role === Role.Cavalry || a.role === Role.Infantry)) {
      continue;
    }
    if (t.garrisonSlot >= 0 && a.role === Role.DragonRider) continue;
    if (airborne && a.role !== Role.DragonRider && (!sim._airExposed(t) || a.role === Role.Mage)) {
      continue;
    }

    const distance = Math.abs(t.x - a.x);
    const bowRange = t.x >= a.x ? bowRangeRight : bowRangeLeft;
    if (a.spectating && (isOutsideField(t) || distance > (isBow ? bowRange : sim._attackRange(a, t.x >= a.x ? 1 : -1)))) continue;
    let cost = distance;
    if (isBow && distance > bowRange) cost += 240.0;
    if (volleyFormation && distance <= bowRange) {
      if (t.role === Role.Mage || t.role === Role.Bow) cost -= 24.0;
      if (t.role === Role.Shield) cost += 15.0;
    }
    if (a.role === Role.Mage && distance > BASE_RANGE[Role.Mage]) cost += 80.0;
    if (a.role === Role.Cavalry && !regroup && (t.role === Role.Bow || t.role === Role.Mage)) {
      cost -= 75.0;
    }
    if (ironCavalry && t.role === Role.Shield) cost += 75.0;
    if (a.role === Role.Cavalry && !ironCavalry && t.role !== Role.Shield) {
      if ((t.x >= a.x ? nearestShieldRight : nearestShieldLeft) < distance) cost += 85.0;
    }
    if (a.role === Role.Mage && t.role === Role.Shield) cost -= 30.0;
    if (isBow && airborne && distance <= bowRange) cost -= 500.0;

    if (sim.manualOrder[side] === 'focus') {
      cost += (t.hp / Math.max(1, t.maxHp)) * 100;
    }
    // Proactively protect our commander when they are on the field (highest priority)!
    if (myHero && myHero.alive) {
      if (Math.abs(t.x - myHero.x) <= 56) {
        if (a.role === Role.Shield || a.role === Role.Infantry) cost -= 120.0;
        else if (a.role === Role.Cavalry) cost -= 90.0;
        else if (a.role === Role.Bow || a.role === Role.Mage) cost -= 70.0;
      }
      if ((a.role === Role.Bow || a.role === Role.Mage) && myHero.currentTarget === t) {
        cost -= 180.0;
      }
    }
    cost += getCommanderTargetPriorityOffset(sim, a, t);
    if (isDragon) {
      if (t.role === Role.Cavalry || t.role === Role.Mage) cost -= 75.0;
      if (t.role === Role.Bow) cost += 24.0;
      if (airborne) cost -= 1000.0;
      // At most three nearby targets yield a 24-point discount. Skip scans that cannot win.
      if (cost - 24 >= bestCost) continue;
      let nearby = 0;
      for (let j = 0; j < TEAM_SIZE && nearby < 3; j++) {
        const other = opponents[j];
        if (
          other !== t &&
          other.alive &&
          (other.role === Role.DragonRider) === airborne &&
          Math.abs(other.x - t.x) <= dragonRadius
        ) {
          nearby++;
        }
      }
      cost -= 8.0 * nearby;
    }

    if (cost < bestCost) {
      bestCost = cost;
      best = t;
    }
  }

  if (best && a.role === Role.Cavalry && !ironCavalry) {
    const distance = Math.abs(best.x - a.x);
    const direction = best.x >= a.x ? 1.0 : -1.0;
    let nearest = distance + 2.0;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const guard = opponents[i];
      if (!guard.alive || guard.role !== Role.Shield) continue;
      const ahead = (guard.x - a.x) * direction;
      if (ahead >= -2.0 && ahead <= nearest) {
        nearest = ahead;
        best = guard;
      }
    }
  }
  const enemyHero = getActiveEnemyHero(sim, side);
  if (enemyHero && !a.spectating) {
    const hDist = Math.abs(enemyHero.x - a.x);
    const heroAllowed = enemyHero.flightY > 40
      ? (isBow || a.role === Role.DragonRider)
      : true;
    if (heroAllowed) {
      let heroCost = hDist + getHeroTargetPriorityCost(sim, a, enemyHero);
      if (isBow && hDist > (enemyHero.x >= a.x ? bowRangeRight : bowRangeLeft)) heroCost += 240.0;
      if (heroCost < bestCost) {
        best = enemyHero;
      }
    }
  }
  return best;
}

export function loseUnit(sim, unit, creditEnemy = false) {
  if (!unit.alive) return;
  unit.alive = false;
  const side = unit.leftSide ? 0 : 1;
  sim.losses[side]++;
  sim._addStrategyPoints(side, 1.0);
  if (creditEnemy) {
    sim._addStrategyPoints(1 - side, 2.0);
    sim.roundStats[1 - side].kills++;
  }
  sim.reservePopulation[side] = Math.min(
    POOL_CAP,
    sim.reservePopulation[side] + sim._roleCost(side, unit.role) / 2.0
  );
  onUnitDeath(sim, unit, creditEnemy ? 1 - side : -1);
  sim._emit('unit_die', {
    side,
    role: unit.role,
    x: unit.x,
    y: sim._hitY(unit),
    creditEnemy,
  });
}

export function combatNumber(sim, unit, amount, kind) {
  if (amount <= 0) return;
  sim._emit('combat_number', { x: unit.x, y: sim._hitY(unit), laneOffset: unit.laneOffset + unit.tornado.drift, amount, kind });
}

export function damageObject(sim, target, damage, attackerSide, x, y) {
  const actualDamage = Math.min(target.hp, damage);
  target.hp -= actualDamage;
  if (attackerSide === 0 || attackerSide === 1) sim.roundStats[attackerSide].damage += actualDamage;
  if (actualDamage > 0) sim._emit('combat_number', { x, y, laneOffset: 0, amount: actualDamage, kind: 'damage' });
  return actualDamage;
}

export function healUnit(sim, unit, amount, healer = null) {
  if (amount <= 0) return;
  if (healer && healer.role === Role.Priest && unit === healer) return;
  const formHealMult = healer
    ? getFormationCombatModifiers(sim, healer).healMult
    : getFormationCombatModifiers(sim, unit).healMult;
  const healerMasteryMult = healer
    ? (getRoleMasteryBonus(healer.role, getUnitRoleLevel(healer)).healMult ?? 1)
    : 1;
  const scaled = Math.max(1, Math.round(amount * getHealAmountMult(sim, healer, unit) * formHealMult * healerMasteryMult));
  const healed = Math.min(scaled, unit.maxHp - unit.hp);
  if (healed <= 0) return;
  unit.hp += healed;
  // Priest Lv.3 capstone: heals also cleanse debuffs
  if (healer && healer.role === Role.Priest && getUnitRoleLevel(healer) >= 3 && sim._hasDebuff?.(unit)) {
    sim._cleanseUnit?.(unit);
  }
  sim.roundStats[unit.leftSide ? 0 : 1].healing += healed;
  sim._combatNumber(unit, healed, 'heal');
}

export function damageUnit(sim, t, damage, fromLeft, magic, arrow, headshot = false, creditKill = true, attacker = null) {
  if (!t || !t.alive || t.garrisonSlot >= 0) return;
  if (t.isHero) {
    damageHero(sim, t, damage, fromLeft, { magic, arrow, headshot, creditKill, attacker });
    return;
  }
  const auraDr = getHeroAuraBonuses(sim, t).drMult;
  if (auraDr !== 1) damage = Math.max(1, damage * auraDr);
  if (sim._reworkCfg) {
    if (sim._reworkCfg.disableShield) {
      t.protectionHp = 0;
      t.protectionTimer = 0;
    }
    let scaledDamage = damage;
    const attrSide = attacker && attacker.role >= 0 && attacker.role < ROLE_COUNT
      ? (attacker.leftSide ? 0 : 1)
      : (arrow && creditKill ? (fromLeft ? 0 : 1) : -1);
    const cc = sim._reworkCfg.counters;
    if (!magic) {
      if (t.role === Role.Cavalry) {
        scaledDamage *= cc.cavalryPhysVulnFix;
        if (arrow && (t.chargeDistance || 0) > 8) scaledDamage *= cc.cavalryChargeArrowMult;
      }
      if (t.role === Role.Infantry || (t.role === Role.Shield && !t.isTroll && t._shieldClass === 'infantry')) {
        if (attacker?.role === Role.DragonRider && sim._reworkCfg.infantry) {
          scaledDamage *= sim._reworkCfg.infantry.vsAoeDragonMult;
        }
      } else if (arrow && t.role === Role.Shield) {
        scaledDamage *= cc.shieldArrowMult;
      }
      if (arrow && t.role === Role.DragonRider) scaledDamage *= cc.bowVsDragonMult;
      if (arrow && (t.role === Role.Warlock || t.role === Role.Priest)) scaledDamage *= cc.bowVsWarlockPriestMult;
      if (!arrow && attacker?.role === Role.Cavalry &&
          (t.role === Role.Bow || t.role === Role.Warlock || t.role === Role.Priest)) {
        scaledDamage *= cc.cavalryVsBacklineMult;
      }
      if (!arrow && (attacker?.role === Role.Infantry || (attacker?.role === Role.Shield && !attacker.isTroll && attacker._shieldClass === 'infantry')) &&
          sim._reworkCfg.infantry && t.role === Role.Cavalry) {
        scaledDamage *= sim._reworkCfg.infantry.vsCavalryMult;
      }
    } else {
      if (t.role === Role.Infantry || (t.role === Role.Shield && !t.isTroll && t._shieldClass === 'infantry')) {
        scaledDamage *= (sim._reworkCfg.infantry?.vsAoeDragonMult ?? 1.0);
      } else if (t.role === Role.Shield) {
        scaledDamage *= cc.magicVsShieldMult;
      }
      if (t.role === Role.Bow) scaledDamage *= cc.magicVsBowMult;
      if (t.role === Role.Cavalry) scaledDamage *= cc.magicVsCavalryMult;
    }
    const atkCm = attrSide >= 0 ? sim._cmdMod(attrSide) : null;
    if (atkCm?.outgoingDmgMult) scaledDamage *= atkCm.outgoingDmgMult;
    const defCm = sim._cmdMod(t.leftSide ? 0 : 1);
    if (defCm?.incomingDmgMult) scaledDamage *= defCm.incomingDmgMult;

    if (magic && t.role === Role.DragonRider) {
      const mDmg = Math.max(1, Math.round(scaledDamage * cc.magicVsDragonDirectMult));
      const actual = Math.min(t.hp, mDmg);
      t.hp -= actual;
      if (creditKill) sim.roundStats[t.leftSide ? 1 : 0].damage += actual;
      sim._combatNumber(t, actual, 'magic');
      t.hurtFlash = 0.22;
      sim._addParticles(t.x, sim._hitY(t), 3);
      if (fromLeft) sim._addScore(t.hp > 0 ? 15 : 50);
      if (t.isCraftsman && t.hp > 0) {
        t.repairInterrupt = 1.0;
        sim._addPopup(t.x, sim._hitY(t) - 12.0, '中断');
      }
      if (t.hp === 0) {
        if (!onBeforeUnitDeath(sim, t)) {
          sim._loseUnit(t, creditKill);
          sim._addPopup(t.x, sim._hitY(t) - 14.0, '击杀!');
        }
      }
      if (sim.sfxHitCd <= 0.0) {
        sim._emit('hit', { x: t.x, y: sim._hitY(t), damage: mDmg, magic: true, arrow: false });
        sim.sfxHitCd = 0.11;
      }
      return;
    }
    damage = scaledDamage;
  }
  let dmg = sim._scaledDamage(damage);
  if (t.isTroll && arrow && !magic) {
    dmg = Math.max(1, Math.round(dmg * 0.55));
  }

  if (t.role === Role.Shield) {
    const tRoleLv = getUnitRoleLevel(t);
    const tMastery = getRoleMasteryBonus(t.role, tRoleLv);
    const canBlock = (arrow && !magic) || Boolean(tMastery.blockAllAttacks);
    if (canBlock && !sim._inEliteProc) {
      const baseChance = (arrow && !magic) ? getShieldArrowBlockChance(sim, t) : 0;
      const blockChance = Math.min(0.95, baseChance + (tMastery.arrowBlockBonus ?? 0));
      if (blockChance > 0 && sim._randUnit() < blockChance) {
        t.blockFlash = 0.2;
        if (arrow && !magic) onShieldBlockArrow(sim, t);
        if (sim.sfxHitCd <= 0.0) {
          sim._emit('shield_block', { x: t.x, y: sim._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: true });
          sim.sfxHitCd = 0.12;
        }
        // Shield Lv.3 elite skill: 震荡反击 — every 3 blocks shockwave knocks back & damages nearby foes
        if (tRoleLv >= 3) {
          t._masteryShieldBlocks = (t._masteryShieldBlocks || 0) + 1;
          if (t._masteryShieldBlocks % 3 === 0) {
            const foes = t.leftSide ? sim.rightTeam : sim.leftTeam;
            let hitCount = 0;
            sim._inEliteProc = true;
            try {
              for (let i = 0; i < foes.length && hitCount < 4; i++) {
                const e = foes[i];
                if (!e.alive || e.garrisonSlot >= 0 || e.role === Role.DragonRider) continue;
                if (Math.abs(e.x - t.x) > 28) continue;
                sim._damageUnit(e, 8, t.leftSide, false, false, false, true, t);
                if (e.alive && !e.isTroll && e.knockbackRecovery <= 0) {
                  const pushDir = Math.sign(e.x - t.x) || (t.leftSide ? 1 : -1);
                  e.knockbackVelocity = pushDir * 75 * sim._shieldRecoil(e);
                  e.knockbackTimer = 0.22;
                  e.knockbackRecovery = 0.6;
                }
                hitCount++;
              }
            } finally {
              sim._inEliteProc = false;
            }
            sim._addPopup(t.x, sim._hitY(t) - 22.0, '反震!');
            sim._addParticles(t.x, sim._hitY(t), 10);
          }
        }
        return;
      }
    }
  }

  if (magic) {
    if (t.role === Role.DragonRider) return;
    if (t.role === Role.Shield) dmg = Math.floor((dmg * 3) / 2);
    if (t.role === Role.Bow) dmg = Math.floor((dmg * 2) / 3);
    if (t.role === Role.Cavalry) dmg = Math.floor(dmg / 3);
  } else {
    if (t.role === Role.Shield) {
      if (arrow) {
        dmg =
          sim._unitPosture(t) === Posture.Guard
            ? Math.floor(dmg / 4)
            : Math.floor((dmg * 2) / 5);
      } else {
        dmg = Math.floor((dmg * 3) / 5);
      }
    }
    if (t.role === Role.Cavalry) dmg = Math.floor((dmg * 6) / 5);
    if (arrow && (t.role === Role.Mage || t.role === Role.Priest)) dmg = Math.floor((dmg * 3) / 2);
    if (t.role === Role.DragonRider) dmg = Math.max(1, dmg - 2);
  }

  if (arrow && t.role === Role.Shield) {
    t.blockFlash = 0.2;
    onShieldBlockArrow(sim, t);
  }
  if (arrow && t.role === Role.Shield && sim.sfxHitCd <= 0.0) {
    sim._emit('shield_block', { x: t.x, y: sim._hitY(t), laneOffset: t.laneOffset, facing: t.facing, ironWall: false });
    sim.sfxHitCd = 0.12;
  }

  const formMod = getFormationCombatModifiers(sim, t);
  let formIncoming = formMod.incomingDmgMult;
  if (arrow && !magic && formMod.rangedDr > 0) formIncoming *= Math.max(0.25, 1.0 - formMod.rangedDr);
  if (magic && formMod.magicDr > 0) formIncoming *= Math.max(0.25, 1.0 - formMod.magicDr);
  if (!arrow && !magic && attacker && attacker.role === Role.Cavalry && formMod.chargeDr > 0) {
    formIncoming *= Math.max(0.25, 1.0 - formMod.chargeDr);
  }
  dmg = Math.max(1, Math.round(dmg * getDamageIncomingMult(sim, t, { magic, arrow, fromLeft }) * formIncoming));
  // Shield Lv.3 capstone: nearby allies take -8% arrow damage
  if (arrow && !magic && t.garrisonSlot < 0 && t.role !== Role.DragonRider) {
    const allyTeam = t.leftSide ? sim.leftTeam : sim.rightTeam;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const guard = allyTeam[i];
      if (!guard.alive || guard.isTroll || guard.role !== Role.Shield || guard.garrisonSlot >= 0) continue;
      if (getUnitRoleLevel(guard) >= 3 && Math.abs(guard.x - t.x) <= 28) {
        dmg = Math.max(1, Math.round(dmg * 0.92));
        break;
      }
    }
  }
  // Dragon Lv.3 elite skill: 烈焰风暴 — +35% burst, 3s burn, ground fire & small knockback
  if (attacker && attacker.role === Role.DragonRider && !arrow && getUnitRoleLevel(attacker) >= 3 &&
      t.garrisonSlot < 0 && t.role !== Role.DragonRider && !sim._inEliteProc) {
    dmg = Math.max(1, Math.round(dmg * 1.35));
    if ((attacker._masteryFireAt ?? -10.0) <= sim.battleTime - 3.0) {
      attacker._masteryFireAt = sim.battleTime;
      sim._spawnDragonFire?.(t.x, t.laneOffset ?? 0, 22, 12, 3.0, 'fire');
      sim._addPopup(t.x, sim._hitY(t) - 24.0, '烈焰风暴!');
      sim._addParticles(t.x, sim._hitY(t), 12);
    }
    if (t.hp > dmg) {
      if (t.burnTicks === 0) t.burnTickTimer = 1.0;
      t.burnTicks = Math.max(t.burnTicks, 3);
      if (!t.isTroll && t.knockbackRecovery <= 0) {
        const pushDir = Math.sign(t.x - attacker.x) || (attacker.leftSide ? 1 : -1);
        t.knockbackVelocity = pushDir * 65 * sim._shieldRecoil(t);
        t.knockbackTimer = 0.2;
        t.knockbackRecovery = 0.6;
      }
    }
  }
  if (t.protectionTimer > 0 && t.protectionHp > 0) {
    const absorbed = Math.min(dmg, t.protectionHp);
    t.protectionHp -= absorbed;
    dmg -= absorbed;
    sim._combatNumber(t, absorbed, 'shield');
    sim._addParticles(t.x, sim._hitY(t), 2);
    if (t.protectionHp <= 0) {
      t.protectionHp = 0;
      t.protectionTimer = 0;
      onShieldBrokenByDamage(sim, t, fromLeft ? 0 : 1);
    }
    if (dmg === 0) {
      if (!magic && !arrow && attacker) onMeleeDamageTaken(sim, t, attacker, damage);
      return;
    }
  }

  const actualDamage = Math.min(t.hp, dmg);
  t.hp -= actualDamage;
  if (creditKill) sim.roundStats[t.leftSide ? 1 : 0].damage += actualDamage;
  sim._combatNumber(t, actualDamage, headshot ? 'critical' : magic ? 'magic' : 'damage');
  t.hurtFlash = 0.22;
  sim._addParticles(t.x, sim._hitY(t), 3);
  if (fromLeft) sim._addScore(t.hp > 0 ? 15 : headshot ? 100 : 50);
  if (t.isCraftsman && t.hp > 0) {
    t.repairInterrupt = 1.0;
    sim._addPopup(t.x, sim._hitY(t) - 12.0, '中断');
  }

  if (t.hp === 0) {
    if (!onBeforeUnitDeath(sim, t)) {
      sim._loseUnit(t, creditKill);
      sim._addPopup(t.x, sim._hitY(t) - 14.0, '击杀!');
    }
  }

  if (!magic && !arrow && attacker) {
    onMeleeDamageTaken(sim, t, attacker, damage);
  }

  if (sim.sfxHitCd <= 0.0) {
    sim._emit(headshot ? 'headshot' : 'hit', {
      x: t.x,
      y: sim._hitY(t),
      damage: dmg,
      magic,
      arrow,
    });
    sim.sfxHitCd = 0.11;
  }
}

export function damageCastle(sim, fromLeft, damage, creditAttack = true) {
  const side = fromLeft ? 1 : 0;
  if (sim.castleHp[side] <= 0) return;
  let dmg = sim._scaledDamage(damage);
  if (sim.isStrategyActive(side, Strategy.Fortify)) {
    dmg = Math.max(1, Math.floor((dmg * 60 + 50) / 100));
  }
  dmg = Math.max(1, Math.round(dmg * (1 - (sim.castleLevel[side] - 1) * 0.08)));
  dmg = Math.max(1, Math.round(dmg * getCastleDamageIncomingMult(sim, side)));
  const actualDamage = Math.min(sim.castleHp[side], dmg);
  sim.castleHp[side] -= actualDamage;
  if (creditAttack) sim.roundStats[1 - side].damage += actualDamage;
  const x = sim.getCastleX(side === 0);
  const y = sim.terrainY[clampCol(x)] - 16.0;
  sim._emit('combat_number', { x, y, laneOffset: 0, amount: actualDamage, kind: 'damage' });
  sim._addParticles(x, y, 5);
  if (fromLeft && creditAttack) sim._addScore(8);

  const destroyed = sim.castleHp[side] === 0;
  if (destroyed) {
    const defenders = side === 0 ? sim.leftTeam : sim.rightTeam;
    for (let i = 0; i < TEAM_SIZE; i++) {
      if (defenders[i].alive && defenders[i].garrisonSlot >= 0) {
        sim._loseUnit(defenders[i], creditAttack);
      }
    }
    sim._addPopup(x, y - 22.0, '堡垒陷落');
    const hero = sim.commanderState?.[side]?.hero;
    if (hero && (hero.phase === 'entering' || (hero.phase === 'active' && hero.alive && hero.hp > 0))) {
      sim._showBanner(`${side === 0 ? '蓝方' : '红方'}堡垒陷落！主帅背水一战！`, 2.8);
    }
    sim._emit('castle_hit', { side, fromLeft, damage: dmg, hp: 0, destroyed: true, x, y });
    sim._emit('explosion', { x, y, radius: 28 });
  } else if (sim.sfxHitCd <= 0.0) {
    sim._emit('castle_hit', {
      side,
      fromLeft,
      damage: dmg,
      hp: sim.castleHp[side],
      destroyed: false,
      x,
      y,
    });
    sim.sfxHitCd = 0.12;
  }
}

export function attackCastle(sim, a, isLeft, dt) {
  if (a.garrisonSlot >= 0) {
    a.vx = 0.0;
    a.groundY = sim._unitGroundY(a);
    a.drawing = false;
    return;
  }
  const x = isLeft ? 358.0 : 42.0;
  const dx = x - a.x;
  const distance = Math.abs(dx);
  a.facing = dx >= 0.0 ? 1 : -1;
  const role = a.role;
  const range = sim._attackRange(a, a.facing);
  const speed = sim._terrainMoveSpeed(a, a.facing);
  const side = isLeft ? 0 : 1;
  const oldX = a.x;
  const melee = role === Role.Shield || role === Role.Cavalry || role === Role.Infantry;
  const wallInWay = melee ? sim._earthWallBetween(a.x, x) : null;
  let contactedWall = null;
  if (distance > range || wallInWay) {
    let stepSpeed = speed;
    if (
      sim.manualOrder[side] === 'auto' &&
      sim.manualRoleOrders[side][a.role] < 0 &&
      sim.commanders[side]
    ) {
      const moveDecision = getUnitTacticalMoveDecision(sim, a);
      if (moveDecision.targetLaneOffset != null && distance >= 14.0) {
        a.laneOffset = Math.max(
          -14.0,
          Math.min(14.0, a.laneOffset + (moveDecision.targetLaneOffset - a.laneOffset) * Math.min(1.0, dt * 3.0))
        );
      }
      if (moveDecision.hold) {
        stepSpeed = 0.0;
      } else if (typeof moveDecision.speedMult === 'number' && moveDecision.speedMult !== 1.0) {
        stepSpeed *= Math.max(0.0, Math.min(1.25, moveDecision.speedMult));
      }
    }
    if (stepSpeed > 0.0) {
      contactedWall = sim._moveGroundUnit(a, Math.max(10.0, Math.min(390.0, a.x + a.facing * stepSpeed * dt)));
      a.drawing = false;
    }
  }
  a.vx = (a.x - oldX) / Math.max(0.001, dt);
  a.groundY = sim._unitGroundY(a);
  a.walkPhase += Math.abs(a.vx) * dt * 0.42;
  if (melee && (wallInWay || contactedWall)) {
    if (contactedWall) sim._attackEarthWall(a, contactedWall);
    return;
  }
  if (Math.abs(x - a.x) > range) return;

  const extraCastleRate = Math.max(0, sim._attackRate(a, true) - sim._attackRate(a, false));
  if (extraCastleRate > 0) a.reloadTimer -= dt * extraCastleRate;
  if (a.role === Role.Bow) {
    if (!a.drawing && a.reloadTimer <= 0.0) {
      a.drawing = true;
      a.drawTimer = 0.0;
      sim._computeShotFor(a, true);
    } else if (a.drawing) {
      a.drawTimer += dt * sim._attackRate(a, true);
      if (a.drawTimer >= a.drawDuration) {
        sim._fireFrom(a, false, true);
        a.drawing = false;
        a.reloadTimer = Math.max(0.1, ATTACK_INTERVAL[role] - a.drawDuration);
      }
    }
  } else {
    if (a.reloadTimer <= 0.0) {
      const damage = sim._unitAttackDamage(a, a.isTroll ? 28 : BASE_DAMAGE[role], false, null, { againstCastle: true });
      sim._damageCastle(isLeft, damage);
      a.effectX = x;
      a.effectY = sim.terrainY[clampCol(x)] - 15.0;
      if (a.isTroll) {
        a.attackFlash = 0.48;
        a.reloadTimer = 1.2;
        sim._emit('explosion', { x: a.effectX, y: a.effectY, radius: 18 });
      } else {
        a.attackFlash = 0.24;
        a.reloadTimer = ATTACK_INTERVAL[role];
      }
    }
  }
}

export function castMageAttack(sim, mage, target, opponents) {
  // boss 集火：boss 在射程内时术士直接轰击 boss
  if (mage.role === Role.Mage && sim._bossFocus(mage)) {
    const side = mage.leftSide ? 0 : 1;
    const boss = sim.dragon;
    mage.effectX = boss.x;
    mage.effectY = boss.y;
    mage.effectLaneOffset = boss.laneOffset;
    mage.chargeDistance = 0;
    mage.attackFlash = 0.24;
    mage.reloadTimer = ATTACK_INTERVAL[Role.Mage];
    sim._damageDragonBoss(sim._unitAttackDamage(mage, BASE_DAMAGE[Role.Mage], false, null), side, boss.x, boss.y);
    sim._emit('magic_cast', {
      element: sim._resolveMagicElement(mage),
      side,
      x: boss.x,
      y: boss.y,
      laneOffset: boss.laneOffset,
      fromX: mage.x,
      fromY: mage.groundY,
      fromLaneOffset: mage.laneOffset ?? 0,
      facing: mage.facing || (mage.leftSide ? 1 : -1),
      spectating: Boolean(mage.spectating),
      attack: true,
    });
    return;
  }
  if (sim._reworkCfg) {
    if (mage.role === Role.Priest || mage._mageClass === 'priest') {
      mage.reloadTimer = Math.max(mage.reloadTimer, sim._reworkCfg.priest.attackInterval * 0.5);
      return;
    }
    const side = mage.leftSide ? 0 : 1;
    const x = target.x;
    const y = sim._hitY(target);
    mage.effectX = x;
    mage.effectY = y;
    mage.effectLaneOffset = target.laneOffset + target.tornado.drift;
    mage.chargeDistance = 0;
    const wc = sim._reworkCfg.warlock;
    const elem = sim._resolveMagicElement(mage);
    const isAoe = wc.aoeElements.includes(elem);
    const baseDmg = wc.baseDamage ?? 14;
    const castInterval = wc.attackInterval ?? 1.5;
    const masteryBonus = getRoleMasteryBonus(mage.role, getUnitRoleLevel(mage));
    const mageLv = getUnitRoleLevel(mage);
    const dmgMult = masteryBonus.damageMult ?? 1;
    const aoeRadius = wc.aoeRadius * (masteryBonus.aoeRadiusMult ?? 1);
    mage.attackFlash = 0.24;
    mage.reloadTimer = castInterval;
    if (!isAoe) {
      const dmg = Math.max(1, Math.round(baseDmg * wc.singleMult * dmgMult));
      sim._damageUnit(target, dmg, mage.leftSide, true, false, false, true, mage);
      if (mageLv >= 3 && target.alive) {
        if (target.burnTicks === 0) target.burnTickTimer = 1.0;
        target.burnTicks = Math.max(target.burnTicks, 2);
      }
    } else {
      const dmg = Math.max(1, Math.round(baseDmg * wc.aoeMult * dmgMult));
      let hits = 0;
      for (let i = 0; i < opponents.length && hits < wc.aoeMaxTargets; i++) {
        const opp = opponents[i];
        if (!opp.alive || opp.garrisonSlot >= 0) continue;
        if (Math.abs(opp.x - target.x) <= aoeRadius) {
          sim._damageUnit(opp, dmg, mage.leftSide, true, false, false, true, mage);
          if (mageLv >= 3 && opp.alive) {
            if (opp.burnTicks === 0) opp.burnTickTimer = 1.0;
            opp.burnTicks = Math.max(opp.burnTicks, 2);
          }
          hits++;
        }
      }
    }
    // Warlock Lv.3 elite skill: 奥术连锁 — every 3rd cast triggers chain explosion
    if (mageLv >= 3 && !sim._inEliteProc) {
      mage._masteryCastCount = (mage._masteryCastCount || 0) + 1;
      if (mage._masteryCastCount % 3 === 0) {
        const chainDmg = Math.max(1, Math.round(baseDmg * wc.singleMult * dmgMult * 0.45));
        let chained = 0;
        sim._inEliteProc = true;
        try {
          for (let i = 0; i < opponents.length && chained < 3; i++) {
            const opp = opponents[i];
            if (!opp.alive || opp === target || opp.garrisonSlot >= 0) continue;
            if (Math.abs(opp.x - target.x) <= 40) {
              sim._damageUnit(opp, chainDmg, mage.leftSide, true, false, false, true, mage);
              if (opp.alive) {
                if (opp.burnTicks === 0) opp.burnTickTimer = 1.0;
                opp.burnTicks = Math.max(opp.burnTicks, 2);
              }
              chained++;
            }
          }
        } finally {
          sim._inEliteProc = false;
        }
        if (chained > 0) {
          sim._addPopup(x, y - 22.0, '连锁!');
          sim._addParticles(x, y, 10);
          sim._emit('element_impact', { element: elem, x, y, radius: 18 });
        }
      }
    }
    sim._emit('magic_cast', {
      element: elem,
      side,
      x,
      y,
      laneOffset: mage.effectLaneOffset,
      fromX: mage.x,
      fromY: mage.groundY,
      fromLaneOffset: mage.laneOffset ?? 0,
      facing: mage.facing || (mage.leftSide ? 1 : -1),
      spectating: Boolean(mage.spectating),
      attack: true,
    });
    return;
  }
  const side = mage.leftSide ? 0 : 1;
  const x = target.x;
  const y = sim._hitY(target);
  mage.effectX = x;
  mage.effectY = y;
  mage.effectLaneOffset = target.laneOffset + target.tornado.drift;
  mage.chargeDistance = 0;
  mage.attackFlash = 0.24;
  mage.reloadTimer = ATTACK_INTERVAL[Role.Mage];

  const previousHp = target.hp;
  const damage = sim._unitAttackDamage(mage, BASE_DAMAGE[Role.Mage], false, target);
  sim._damageUnit(target, damage, mage.leftSide, true, false, false, true, mage);
  onBasicAttackHit(sim, mage, target, Math.max(0, previousHp - target.hp), { magic: true });

  const element = sim._resolveMagicElement(mage);
  const mageLv = getUnitRoleLevel(mage);
  if (mageLv >= 3 && !sim._inEliteProc) {
    mage._masteryCastCount = (mage._masteryCastCount || 0) + 1;
    if (mage._masteryCastCount % 3 === 0) {
      const chainDmg = Math.max(1, Math.round(damage * 0.45));
      let chained = 0;
      sim._inEliteProc = true;
      try {
        for (let i = 0; i < opponents.length && chained < 3; i++) {
          const opp = opponents[i];
          if (!opp.alive || opp === target || opp.garrisonSlot >= 0) continue;
          if (Math.abs(opp.x - x) <= 40) {
            sim._damageUnit(opp, chainDmg, mage.leftSide, true, false, false, true, mage);
            if (opp.alive) {
              if (opp.burnTicks === 0) opp.burnTickTimer = 1.0;
              opp.burnTicks = Math.max(opp.burnTicks, 2);
            }
            chained++;
          }
        }
      } finally {
        sim._inEliteProc = false;
      }
      if (chained > 0) {
        sim._addPopup(x, y - 22.0, '连锁!');
        sim._addParticles(x, y, 10);
        sim._emit('element_impact', { element, x, y, radius: 18 });
      }
    }
  }
  if ((element === MagicElement.Fire || mageLv >= 3) && target.alive) {
    if (target.burnTicks === 0) target.burnTickTimer = 1.0;
    target.burnTicks = Math.max(target.burnTicks, 2);
  } else if (element === MagicElement.Poison) {
    applyPoisonStack(target, 1, 5.0, 2);
    let nearby = 0;
    for (const unit of opponents) {
      if (unit === target || !unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider || Math.abs(unit.x - x) > 14.0) continue;
      applyPoisonStack(unit, 1, 5.0, 2);
      if (++nearby === 2) break;
    }
    sim._addPopup(x, y - 16.0, '中毒');
    sim._emit('poison_apply', { x, y });
  } else if (element === MagicElement.Ice && target.alive) {
    sim._applyIceHit(target);
  } else if (element === MagicElement.Earth && target.alive) {
    target.attackSlowTimer = Math.max(target.attackSlowTimer, 3.0);
  } else if (element === MagicElement.Wind) {
    for (const unit of opponents) {
      if (!unit.alive || unit.garrisonSlot >= 0 || unit.role === Role.DragonRider ||
          Math.abs(unit.x - x) > 16.0 || unit.knockbackRecovery > 0) continue;
      unit.knockbackVelocity = mage.facing * 135.0 * sim._shieldRecoil(unit);
      unit.knockbackTimer = 0.38;
      unit.knockbackRecovery = 0.7;
      unit.blastLiftDuration = 0.28;
      unit.blastLiftTimer = 0.28;
      unit.blastLiftHeight = 5.0;
      unit.drawing = false;
      unit.chargeDistance = 0.0;
    }
    sim._addPopup(x, y - 16.0, '击退');
  }
  sim._emit('magic_cast', {
    element,
    side,
    x,
    y,
    laneOffset: mage.effectLaneOffset,
    fromX: mage.x,
    fromY: mage.groundY,
    fromLaneOffset: mage.laneOffset ?? 0,
    facing: mage.facing || (mage.leftSide ? 1 : -1),
    spectating: Boolean(mage.spectating),
    attack: true,
  });
}

export function updatePriestUnit(sim, p, team, _side, dt) {
  const pc = sim._reworkCfg.priest;
  p.protectionCooldown = 999;
  p.wallCooldown = 999;
  p.atkBuffCooldown = 999;
  p._bPriestAtkCd = Math.max(0, (p._bPriestAtkCd || 0) - dt);
  p._bPriestMoveCd = Math.max(0, (p._bPriestMoveCd || 0) - dt);
  p._bPriestRangeCd = Math.max(0, (p._bPriestRangeCd || 0) - dt);
  if (p.reloadTimer > 0) return;

  const priestBonus = getRoleMasteryBonus(p.role, getUnitRoleLevel(p));
  const supportRange = pc.supportRange * (priestBonus.supportRangeMult ?? 1);
  const maxTargets = pc.maxBuffTargets + (priestBonus.extraBuffTargets ?? 0);

  const allies = [];
  const myHero = getActiveHero(sim, _side);
  const heroInRange = Boolean(myHero && myHero.alive && Math.abs(myHero.x - p.x) <= supportRange);
  if (heroInRange) allies.push(myHero);
  for (let j = 0; j < TEAM_SIZE; j++) {
    const ally = team[j];
    if (!ally.alive || ally.garrisonSlot >= 0 || ally === p) continue;
    if (Math.abs(ally.x - p.x) <= supportRange) allies.push(ally);
  }
  if (allies.length === 0) return;

  if (p.cleanseCooldown <= 0) {
    const debuffed = allies.filter((a) => sim._hasDebuff && sim._hasDebuff(a));
    if (debuffed.length > 0) {
      const count = Math.min(maxTargets, debuffed.length);
      for (let i = 0; i < count; i++) sim._cleanseUnit(debuffed[i]);
      p.cleanseCooldown = pc.cleanseCooldown;
      p.reloadTimer = pc.attackInterval;
      return;
    }
  }
  if (p.healCooldown <= 0) {
    let wounded = null;
    if (heroInRange && (myHero.healLockout || 0) <= 0 && myHero.hp < myHero.maxHp * 0.92) {
      wounded = myHero;
    } else {
      for (const ally of allies) {
        if ((ally.healLockout || 0) > 0 || ally.hp >= ally.maxHp * 0.85) continue;
        if (!wounded || ally.hp / ally.maxHp < wounded.hp / wounded.maxHp) wounded = ally;
      }
    }
    if (wounded) {
      sim._healUnit(wounded, pc.healAmount, p);
      wounded.healLockout = pc.healLockout;
      wounded.healFlash = 0.4;
      // Priest Lv.3 elite skill: 净愈圣光波 — splash heal 45% + cleanse up to 2 nearby allies
      if (getUnitRoleLevel(p) >= 3 && !sim._inEliteProc) {
        const waveHeal = Math.max(1, Math.round(pc.healAmount * 0.45));
        let splashed = 0;
        sim._inEliteProc = true;
        try {
          for (const ally of allies) {
            if (splashed >= 2) break;
            if (ally === wounded) continue;
            if (Math.abs(ally.x - wounded.x) > 52) continue;
            const needsCleanse = sim._hasDebuff && sim._hasDebuff(ally);
            if (ally.hp >= ally.maxHp && !needsCleanse) continue;
            sim._healUnit(ally, waveHeal, p);
            ally.healFlash = 0.4;
            if (needsCleanse) sim._cleanseUnit(ally);
            splashed++;
          }
        } finally {
          sim._inEliteProc = false;
        }
        if (splashed > 0) sim._addPopup(wounded.x, sim._hitY(wounded) - 22.0, '圣光波!');
      }
      p.healCooldown = pc.healCooldown;
      p.reloadTimer = pc.attackInterval;
      return;
    }
  }
  if (p._bPriestAtkCd <= 0) {
    let buffed = 0;
    for (const ally of allies) {
      if (buffed >= maxTargets) break;
      ally._bAtkBuffTimer = Math.max(ally._bAtkBuffTimer || 0, pc.atkSpdDuration);
      buffed++;
    }
    if (buffed > 0) {
      p._bPriestAtkCd = pc.atkSpdCooldown;
      p.reloadTimer = pc.attackInterval;
      return;
    }
  }
  if (p._bPriestMoveCd <= 0) {
    let buffed = 0;
    for (const ally of allies) {
      if (buffed >= maxTargets) break;
      ally._bMoveBuffTimer = Math.max(ally._bMoveBuffTimer || 0, pc.moveSpdDuration);
      buffed++;
    }
    if (buffed > 0) {
      p._bPriestMoveCd = pc.moveSpdCooldown;
      p.reloadTimer = pc.attackInterval;
      return;
    }
  }
  if (p._bPriestRangeCd <= 0) {
    let buffed = 0;
    for (const ally of allies) {
      if (buffed >= maxTargets) break;
      ally._bRangeBuffTimer = Math.max(ally._bRangeBuffTimer || 0, pc.rangeDuration);
      buffed++;
    }
    if (buffed > 0) {
      p._bPriestRangeCd = pc.rangeCooldown;
      p.reloadTimer = pc.attackInterval;
    }
  }
}

export function updateReworkUnits(sim, dt) {
  if (!sim._reworkCfg) return;
  for (let side = 0; side < 2; side++) {
    const team = side === 0 ? sim.leftTeam : sim.rightTeam;
    for (let i = 0; i < TEAM_SIZE; i++) {
      const u = team[i];
      if (!u.alive) continue;
      if (sim._reworkCfg.disableShield) {
        u.protectionHp = 0;
        u.protectionTimer = 0;
        u.protectionCooldown = 999;
      }
      u._bAtkBuffTimer = Math.max(0, (u._bAtkBuffTimer || 0) - dt);
      u._bMoveBuffTimer = Math.max(0, (u._bMoveBuffTimer || 0) - dt);
      u._bRangeBuffTimer = Math.max(0, (u._bRangeBuffTimer || 0) - dt);
      if (u.role === Role.Priest || (u.role === Role.Mage && u._mageClass === 'priest')) {
        sim._updatePriestUnit(u, team, side, dt);
      } else if (u.role === Role.Warlock) {
        u.healCooldown = 999;
        u.cleanseCooldown = 999;
        u.wallCooldown = 999;
        u.atkBuffCooldown = 999;
      }
      const prev = sim._prevReload.get(u) ?? 0;
      const curr = u.reloadTimer || 0;
      if (curr > prev + 0.12 && !u.isTroll && (u._bAtkBuffTimer || 0) > 0) {
        u.reloadTimer = Math.max(0.08, curr * sim._reworkCfg.priest.atkSpdIntervalMult);
      }
      sim._prevReload.set(u, u.reloadTimer || 0);
    }
  }
  if (sim._reworkCfg.maxTornadoes && Array.isArray(sim.tornadoes)) {
    let activeCount = 0;
    for (let i = 0; i < sim.tornadoes.length; i++) {
      const tn = sim.tornadoes[i];
      if (!tn || !tn.active) continue;
      activeCount++;
      if (activeCount > sim._reworkCfg.maxTornadoes) {
        tn.active = false;
      } else if (sim._reworkCfg.tornadoExtraDecay) {
        tn.life = Math.max(0, (tn.life || 0) - sim._reworkCfg.tornadoExtraDecay * dt);
        if (tn.life <= 0) tn.active = false;
      }
    }
  }
}
